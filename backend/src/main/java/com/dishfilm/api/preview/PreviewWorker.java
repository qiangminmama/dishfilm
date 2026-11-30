package com.dishfilm.api.preview;

import com.dishfilm.api.billing.BillingService;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.storyboard.ProductionPlan;
import com.dishfilm.api.storyboard.ReferenceImageGenerator;
import com.dishfilm.api.storyboard.StoryboardPlanner;
import com.dishfilm.api.video.GenerationRequest;
import com.dishfilm.api.video.PollResult;
import com.dishfilm.api.video.PreviewResult;
import com.dishfilm.api.video.ProviderException;
import com.dishfilm.api.video.ReferenceImage;
import com.dishfilm.api.video.Submission;
import com.dishfilm.api.video.VideoProvider;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Background worker. Job state lives in SQLite, so a restart resumes work.
 *
 * <p>Stages for a queued preview:
 * <ol>
 *   <li>Planning (background pool): LLM production plan, then reference stills. Saved to preview_plans.</li>
 *   <li>Submit: the video provider receives the plan and references and returns a task id or a result.</li>
 *   <li>Poll: running jobs with a task id are polled until they finish.</li>
 * </ol>
 * Planning runs off the scheduler thread so slow LLM calls never block polling.
 * Single-instance design. Run one API process per database file.
 */
@Component
public class PreviewWorker {

  private static final Logger log = LoggerFactory.getLogger(PreviewWorker.class);
  private static final int RUNNING_PROGRESS_CAP = 90;

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;
  private final Map<String, VideoProvider> providers;
  private final BillingService billing;
  private final JsonCodec json;
  private final StoryboardPlanner planner;
  private final ReferenceImageGenerator images;
  private final ExecutorService planningPool =
      Executors.newFixedThreadPool(2, r -> new Thread(r, "preview-planner"));
  private final Set<String> inFlight = ConcurrentHashMap.newKeySet();

  public PreviewWorker(
      JdbcTemplate jdbc,
      DishfilmProperties props,
      Map<String, VideoProvider> providers,
      BillingService billing,
      JsonCodec json,
      StoryboardPlanner planner,
      ReferenceImageGenerator images) {
    this.jdbc = jdbc;
    this.props = props;
    this.providers = providers;
    this.billing = billing;
    this.json = json;
    this.planner = planner;
    this.images = images;
  }

  private record StoredUpload(String mime, String fileName) {}

  /** Jobs that were running without a remote task when the process stopped are started again. */
  @EventListener(ApplicationReadyEvent.class)
  public void recoverInterruptedJobs() {
    int n =
        jdbc.update(
            "UPDATE previews SET status = 'queued', progress = 0, updated_at = ? "
                + "WHERE status = 'running' AND provider_task_id IS NULL",
            Ids.now());
    if (n > 0) {
      log.info("Re-queued {} interrupted preview(s)", n);
    }
  }

  @Scheduled(fixedDelayString = "${dishfilm.worker.poll-interval-ms:2000}")
  public void tick() {
    try {
      startQueued();
      pollRunning();
    } catch (RuntimeException e) {
      log.error("Preview worker tick failed", e);
    }
  }

  private void startQueued() {
    List<PreviewRow> queued =
        jdbc.query(
            "SELECT * FROM previews WHERE status = 'queued' ORDER BY created_at LIMIT ?",
            PreviewRow.MAPPER,
            props.worker().concurrency());
    for (PreviewRow row : queued) {
      // Claim the row first so that a concurrent cancel cannot be overwritten.
      int claimed =
          jdbc.update(
              "UPDATE previews SET status = 'running', updated_at = ? WHERE id = ? AND status = 'queued'",
              Ids.now(),
              row.id());
      if (claimed == 1 && inFlight.add(row.id())) {
        planningPool.submit(
            () -> {
              try {
                prepareAndSubmit(row);
              } finally {
                inFlight.remove(row.id());
              }
            });
      }
    }
  }

  /**
   * Plans, generates reference stills (only on the first attempt), then submits the video job.
   * Any failure ends the preview as failed and refunds the quota.
   */
  private void prepareAndSubmit(PreviewRow row) {
    try {
      RecipeCatalog.Snapshot recipe = json.read(row.inputJson(), RecipeCatalog.Snapshot.class);
      ReferenceImage photo = loadPhoto(row.uploadId());
      ProductionPlan plan = findPlan(row.id());
      List<ReferenceImage> refs;
      if (plan == null) {
        plan = planner.plan(recipe, photo != null);
        List<ReferenceImage> stills = images.generate(plan);
        refs = new ArrayList<>();
        if (photo != null) {
          refs.add(photo);
        }
        refs.addAll(stills);
        savePlan(row.id(), plan, refs);
      } else {
        refs = loadReferences(row.id());
      }

      Submission submission =
          provider(row.provider()).submit(new GenerationRequest(recipe, plan, refs));
      if (submission.result() != null) {
        succeed(row, submission.result());
      } else {
        jdbc.update(
            "UPDATE previews SET provider_task_id = ?, progress = 10, updated_at = ? "
                + "WHERE id = ? AND status = 'running'",
            submission.taskId(),
            Ids.now(),
            row.id());
      }
    } catch (ProviderException e) {
      fail(row, e.getMessage());
    } catch (IOException | RuntimeException e) {
      log.error("Preview {} could not be started", row.id(), e);
      fail(row, "Preview generation failed");
    }
  }

  private void pollRunning() {
    long intervalMs = props.seedance().pollIntervalMs();
    String cutoff = Ids.format(Instant.now().minusMillis(intervalMs));
    List<PreviewRow> rows =
        jdbc.query(
            "SELECT * FROM previews WHERE status = 'running' AND provider_task_id IS NOT NULL "
                + "AND updated_at <= ? ORDER BY updated_at LIMIT 50",
            PreviewRow.MAPPER,
            cutoff);
    for (PreviewRow row : rows) {
      pollOne(row);
    }
  }

  private void pollOne(PreviewRow row) {
    long timeoutMs = (long) props.seedance().maxPolls() * props.seedance().pollIntervalMs();
    if (Duration.between(Instant.parse(row.createdAt()), Instant.now()).toMillis() > timeoutMs) {
      fail(row, "Preview timed out");
      return;
    }
    try {
      PollResult result = provider(row.provider()).poll(row.providerTaskId());
      switch (result.status()) {
        case SUCCEEDED -> succeed(row, result.result());
        case FAILED -> fail(row, result.error());
        case RUNNING ->
            jdbc.update(
                "UPDATE previews SET progress = ?, updated_at = ? WHERE id = ? AND status = 'running'",
                Math.min(RUNNING_PROGRESS_CAP, row.progress() + 5),
                Ids.now(),
                row.id());
      }
    } catch (ProviderException e) {
      fail(row, e.getMessage());
    } catch (RuntimeException e) {
      // Transient (network or 5xx): leave the job running and try again on the next tick.
      log.warn("Poll for preview {} failed, will retry: {}", row.id(), e.getMessage());
    }
  }

  private void succeed(PreviewRow row, PreviewResult result) {
    jdbc.update(
        "UPDATE previews SET status = 'succeeded', progress = 100, result_json = ?, error = NULL, updated_at = ? "
            + "WHERE id = ? AND status = 'running'",
        json.write(result),
        Ids.now(),
        row.id());
    log.info("Preview {} succeeded", row.id());
  }

  private void fail(PreviewRow row, String message) {
    String safeMessage = message == null || message.isBlank() ? "Preview generation failed" : message;
    int changed =
        jdbc.update(
            "UPDATE previews SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status = 'running'",
            safeMessage,
            Ids.now(),
            row.id());
    if (changed == 1) {
      billing.refundPreview(row.userId(), row.createdAt());
      log.info("Preview {} failed: {}", row.id(), safeMessage);
    }
  }

  private VideoProvider provider(String name) {
    VideoProvider provider = providers.get(name);
    if (provider == null) {
      throw new ProviderException("Unknown video provider: " + name);
    }
    return provider;
  }

  private ProductionPlan findPlan(String previewId) {
    List<String> rows =
        jdbc.query(
            "SELECT plan_json FROM preview_plans WHERE preview_id = ?",
            (rs, n) -> rs.getString("plan_json"),
            previewId);
    return rows.isEmpty() ? null : json.read(rows.get(0), ProductionPlan.class);
  }

  /** Writes reference images under data/uploads/refs/{previewId} and records their file names. */
  private void savePlan(String previewId, ProductionPlan plan, List<ReferenceImage> refs)
      throws IOException {
    Path dir = refDir(previewId);
    Files.createDirectories(dir);
    List<String> names = new ArrayList<>();
    for (int i = 0; i < refs.size(); i++) {
      String name = "ref-" + i + extensionFor(refs.get(i).mime());
      Files.write(dir.resolve(name), refs.get(i).bytes());
      names.add(name);
    }
    jdbc.update(
        "INSERT OR REPLACE INTO preview_plans (preview_id, plan_json, reference_files, created_at) "
            + "VALUES (?, ?, ?, ?)",
        previewId,
        json.write(plan),
        json.write(names),
        Ids.now());
  }

  private List<ReferenceImage> loadReferences(String previewId) throws IOException {
    String namesJson =
        jdbc.queryForObject(
            "SELECT reference_files FROM preview_plans WHERE preview_id = ?", String.class, previewId);
    List<String> names = List.of(json.read(namesJson, String[].class));
    Path dir = refDir(previewId);
    List<ReferenceImage> out = new ArrayList<>();
    for (String file : names) {
      out.add(new ReferenceImage(mimeFor(file), Files.readAllBytes(dir.resolve(file))));
    }
    return out;
  }

  private Path refDir(String previewId) {
    return Path.of(props.dataDir(), "uploads", "refs", previewId);
  }

  private static String extensionFor(String mime) {
    return switch (mime) {
      case "image/jpeg" -> ".jpg";
      case "image/webp" -> ".webp";
      default -> ".png";
    };
  }

  private static String mimeFor(String file) {
    if (file.endsWith(".jpg")) return "image/jpeg";
    if (file.endsWith(".webp")) return "image/webp";
    return "image/png";
  }

  private ReferenceImage loadPhoto(String uploadId) throws IOException {
    if (uploadId == null) {
      return null;
    }
    List<StoredUpload> rows =
        jdbc.query(
            "SELECT mime, file_name FROM uploads WHERE id = ?",
            (rs, rowNum) -> new StoredUpload(rs.getString("mime"), rs.getString("file_name")),
            uploadId);
    if (rows.isEmpty()) {
      return null;
    }
    StoredUpload upload = rows.get(0);
    byte[] bytes = Files.readAllBytes(Path.of(props.dataDir(), "uploads", upload.fileName()));
    return new ReferenceImage(upload.mime(), bytes);
  }
}
