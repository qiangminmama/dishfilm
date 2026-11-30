package com.dishfilm.api.preview;

import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.billing.BillingService;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.storyboard.ProductionPlan;
import com.dishfilm.api.video.PreviewResult;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PreviewService {

  private static final Logger log = LoggerFactory.getLogger(PreviewService.class);

  private final JdbcTemplate jdbc;
  private final TransactionTemplate tx;
  private final BillingService billing;
  private final DishfilmProperties props;
  private final JsonCodec json;

  public PreviewService(
      JdbcTemplate jdbc,
      TransactionTemplate tx,
      BillingService billing,
      DishfilmProperties props,
      JsonCodec json) {
    this.jdbc = jdbc;
    this.tx = tx;
    this.billing = billing;
    this.props = props;
    this.json = json;
  }

  /** Creates a preview from the sample recipe form. */
  public PreviewView create(CurrentUser user, PreviewRequest req) {
    List<String> errors =
        new ArrayList<>(
            RecipeCatalog.validateOptions(req.unit(), req.kitchen(), req.host(), req.voice()));
    if (req.uploadId() != null && !ownsUpload(user.id(), req.uploadId())) {
      errors.add("uploadId: not found");
    }
    if (!errors.isEmpty()) {
      throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY, "validation_failed", "Invalid preview request", errors);
    }
    List<String> items = req.items().stream().map(String::trim).toList();
    RecipeCatalog.Snapshot snapshot =
        RecipeCatalog.snapshot(
            req.name().trim(), items, req.servings(), req.unit(), req.kitchen(), req.host(), req.voice());
    return enqueue(user, snapshot, req.uploadId());
  }

  /**
   * Queues a preview for an already-validated recipe snapshot. The caller must have checked that
   * uploadId (if any) belongs to the user.
   */
  public PreviewView enqueue(CurrentUser user, RecipeCatalog.Snapshot snapshot, String uploadId) {
    String id = Ids.newId("prv");
    String now = Ids.now();
    String period = Ids.periodOf(now);
    int limit = billing.monthlyLimit(user);
    String inputJson = json.write(snapshot);
    String provider = props.provider();

    // Concurrency check, quota check, usage increment and insert happen in one transaction.
    tx.executeWithoutResult(
        txStatus -> {
          Integer active =
              jdbc.queryForObject(
                  "SELECT COUNT(*) FROM previews WHERE user_id = ? AND status IN ('queued','running')",
                  Integer.class,
                  user.id());
          if (active != null && active >= props.quota().maxActivePreviews()) {
            throw new ApiException(
                HttpStatus.TOO_MANY_REQUESTS,
                "too_many_active",
                "Wait for your current previews to finish first");
          }
          if (billing.usedInPeriod(user.id(), period) >= limit) {
            throw new ApiException(
                HttpStatus.PAYMENT_REQUIRED,
                "quota_exceeded",
                "Monthly preview allowance used. Upgrade to Pro for more previews.");
          }
          jdbc.update(
              "INSERT INTO usage (user_id, period, previews) VALUES (?, ?, 1) "
                  + "ON CONFLICT(user_id, period) DO UPDATE SET previews = previews + 1",
              user.id(),
              period);
          jdbc.update(
              """
              INSERT INTO previews (id, user_id, upload_id, status, progress, provider, input_json, created_at, updated_at)
              VALUES (?, ?, ?, 'queued', 0, ?, ?, ?, ?)
              """,
              id,
              user.id(),
              uploadId,
              provider,
              inputJson,
              now,
              now);
        });
    return get(user, id);
  }

  public List<PreviewView> list(CurrentUser user, boolean savedOnly) {
    String sql =
        "SELECT * FROM previews WHERE user_id = ?"
            + (savedOnly ? " AND saved = 1" : "")
            + " ORDER BY created_at DESC LIMIT 100";
    return jdbc.query(sql, PreviewRow.MAPPER, user.id()).stream().map(this::toView).toList();
  }

  public PreviewView get(CurrentUser user, String id) {
    return toView(findOwned(user.id(), id));
  }

  public PreviewView cancel(CurrentUser user, String id) {
    tx.executeWithoutResult(
        txStatus -> {
          PreviewRow row = findOwned(user.id(), id);
          if (!isActive(row.status())) {
            throw new ApiException(
                HttpStatus.CONFLICT, "not_cancellable", "Preview is already " + row.status());
          }
          jdbc.update(
              "UPDATE previews SET status = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('queued','running')",
              Ids.now(),
              id);
          // Refund only if no provider task was created yet. A running task may already be billed remotely.
          if ("queued".equals(row.status())) {
            billing.refundPreview(user.id(), row.createdAt());
          }
        });
    return get(user, id);
  }

  public PreviewView setSaved(CurrentUser user, String id, boolean saved) {
    PreviewRow row = findOwned(user.id(), id);
    if (!"succeeded".equals(row.status())) {
      throw new ApiException(HttpStatus.CONFLICT, "not_ready", "Only finished previews can be saved");
    }
    jdbc.update(
        "UPDATE previews SET saved = ?, updated_at = ? WHERE id = ?", saved ? 1 : 0, Ids.now(), id);
    return get(user, id);
  }

  public void delete(CurrentUser user, String id) {
    PreviewRow row = findOwned(user.id(), id);
    if (isActive(row.status())) {
      throw new ApiException(HttpStatus.CONFLICT, "in_progress", "Cancel the preview before deleting it");
    }
    // Usage is not reduced on delete, so deleting previews cannot be used to get more quota.
    jdbc.update("DELETE FROM previews WHERE id = ?", id);
    deleteReferenceFiles(id);
  }

  /** Removes the generated reference stills for a preview. Files are not needed after deletion. */
  private void deleteReferenceFiles(String previewId) {
    Path dir = Path.of(props.dataDir(), "uploads", "refs", previewId);
    if (!Files.isDirectory(dir)) {
      return;
    }
    try (Stream<Path> files = Files.walk(dir)) {
      files.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
    } catch (IOException e) {
      log.warn("Could not remove reference files for preview {}: {}", previewId, e.getMessage());
    }
  }

  private PreviewRow findOwned(String userId, String id) {
    List<PreviewRow> rows =
        jdbc.query(
            "SELECT * FROM previews WHERE id = ? AND user_id = ?", PreviewRow.MAPPER, id, userId);
    if (rows.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Preview not found");
    }
    return rows.get(0);
  }

  private boolean ownsUpload(String userId, String uploadId) {
    Integer count =
        jdbc.queryForObject(
            "SELECT COUNT(*) FROM uploads WHERE id = ? AND user_id = ?", Integer.class, uploadId, userId);
    return count != null && count > 0;
  }

  private static boolean isActive(String status) {
    return "queued".equals(status) || "running".equals(status);
  }

  private PreviewView toView(PreviewRow row) {
    return new PreviewView(
        row.id(),
        row.status(),
        row.progress(),
        row.saved(),
        row.error(),
        json.read(row.inputJson(), RecipeCatalog.Snapshot.class),
        findPlanJson(row.id()),
        row.resultJson() == null ? null : json.read(row.resultJson(), PreviewResult.class),
        row.createdAt(),
        row.updatedAt());
  }

  private ProductionPlan findPlanJson(String previewId) {
    List<String> rows =
        jdbc.query(
            "SELECT plan_json FROM preview_plans WHERE preview_id = ?",
            (rs, n) -> rs.getString("plan_json"),
            previewId);
    return rows.isEmpty() ? null : json.read(rows.get(0), ProductionPlan.class);
  }
}
