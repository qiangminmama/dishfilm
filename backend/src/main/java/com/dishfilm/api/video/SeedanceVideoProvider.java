package com.dishfilm.api.video;

import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Volcano Ark (Doubao) Seedance video generation.
 *
 * <p>Create: POST {base}/contents/generations/tasks  -> {"id": "..."}
 * <p>Query:  GET  {base}/contents/generations/tasks/{id}
 *            -> {"status": "queued|running|succeeded|failed|...", "content": {"video_url": "..."}, "error": ...}
 *
 * <p>The API key is read from ARK_API_KEY and is never logged or returned to clients.
 */
@Component("seedance")
public class SeedanceVideoProvider implements VideoProvider {

  private final DishfilmProperties.Seedance cfg;
  private final JsonCodec json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

  public SeedanceVideoProvider(DishfilmProperties props, JsonCodec json) {
    this.cfg = props.seedance();
    this.json = json;
  }

  @Override
  public Submission submit(GenerationRequest request) {
    requireApiKey();

    List<Map<String, Object>> content = new ArrayList<>();
    content.add(Map.<String, Object>of("type", "text", "text", request.prompt()));
    if (request.photo() != null) {
      String dataUrl =
          "data:"
              + request.photo().mime()
              + ";base64,"
              + Base64.getEncoder().encodeToString(request.photo().bytes());
      content.add(
          Map.<String, Object>of(
              "type", "image_url",
              "image_url", Map.of("url", dataUrl),
              "role", "reference_image"));
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", cfg.model());
    body.put("content", content);
    body.put("ratio", cfg.ratio());
    body.put("duration", cfg.duration());
    body.put("generate_audio", true);

    HttpResponse<String> res =
        send(
            HttpRequest.newBuilder(URI.create(baseUrl() + "/contents/generations/tasks"))
                .timeout(Duration.ofSeconds(60))
                .header("Authorization", "Bearer " + cfg.apiKey())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.write(body)))
                .build());
    if (res.statusCode() / 100 != 2) {
      throw new ProviderException("Seedance rejected the request (HTTP " + res.statusCode() + ")");
    }
    String taskId = json.readTree(res.body()).path("id").asText("");
    if (taskId.isEmpty()) {
      throw new ProviderException("Seedance did not return a task id");
    }
    return Submission.pending(taskId);
  }

  @Override
  public PollResult poll(String taskId) {
    requireApiKey();
    HttpResponse<String> res =
        send(
            HttpRequest.newBuilder(
                    URI.create(
                        baseUrl()
                            + "/contents/generations/tasks/"
                            + URLEncoder.encode(taskId, StandardCharsets.UTF_8)))
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + cfg.apiKey())
                .GET()
                .build());
    // A non-2xx status here is transient: throw a plain exception so the worker retries on the next tick.
    if (res.statusCode() / 100 != 2) {
      throw new IllegalStateException("Seedance status check returned HTTP " + res.statusCode());
    }

    JsonNode task = json.readTree(res.body());
    String status = task.path("status").asText("");
    return switch (status) {
      case "succeeded" -> {
        String url = task.path("content").path("video_url").asText("");
        yield url.isEmpty()
            ? PollResult.failed("Seedance finished without a video")
            : PollResult.succeeded(new PreviewResult(List.of(), url, null));
      }
      case "failed" -> PollResult.failed(errorMessage(task.path("error")));
      case "cancelled", "expired" -> PollResult.failed("Seedance task " + status);
      default -> PollResult.running();
    };
  }

  private static String errorMessage(JsonNode error) {
    if (error.isObject()) return error.path("message").asText("Seedance task failed");
    String text = error.asText("");
    return text.isEmpty() ? "Seedance task failed" : text;
  }

  private void requireApiKey() {
    if (cfg.apiKey() == null || cfg.apiKey().isBlank()) {
      throw new ProviderException("Seedance is not configured on the server (ARK_API_KEY is missing)");
    }
  }

  private String baseUrl() {
    String base = cfg.baseUrl();
    return base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
  }

  private HttpResponse<String> send(HttpRequest request) {
    try {
      return http.send(request, HttpResponse.BodyHandlers.ofString());
    } catch (IOException e) {
      throw new IllegalStateException("Seedance network error: " + e.getMessage(), e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("Interrupted while calling Seedance", e);
    }
  }
}
