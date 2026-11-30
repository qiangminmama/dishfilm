package com.dishfilm.api.preview;

import com.dishfilm.api.billing.BillingService;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.video.GenerationRequest;
import com.dishfilm.api.video.PollResult;
import com.dishfilm.api.video.PreviewResult;
import com.dishfilm.api.video.ProviderException;
import com.dishfilm.api.video.Submission;
import com.dishfilm.api.video.VideoProvider;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Background worker. Job state lives in SQLite, so a restart resumes work:
 * queued jobs are started, and running jobs with a remote task id are polled until they finish.
 *
 * <p>Single-instance design. Run one API process per database file.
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

  public PreviewWorker(
      JdbcTemplate jdbc,
      DishfilmProperties props,
      Map<String, VideoProvider> providers,
      BillingService billing,
      JsonCodec json) {
    this.jdbc = jdbc;
    this.props = props;
    this.providers = providers;
    this.billing = billing;
    this.json = json;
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
      if (claimed == 1) {
        submit(row);
      }
    }
  }

  private void submit(PreviewRow row) {
    try {
      RecipeCatalog.Snapshot recipe = json.read(row.inputJson(), RecipeCatalog.Snapshot.class);
      GenerationRequest.Photo photo = loadPhoto(row.uploadId());
      Submission submission = provider(row.provider()).submit(new GenerationRequest(recipe, photo));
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

  private GenerationRequest.Photo loadPhoto(String uploadId) throws IOException {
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
    return new GenerationRequest.Photo(upload.mime(), bytes);
  }
}
