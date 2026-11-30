package com.dishfilm.api.recognition;

import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.video.ProviderException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Volcano Ark vision model via the OpenAI-compatible chat endpoint:
 * POST {base}/chat/completions with an image_url content part. The model name is read from ARK_VISION_MODEL.
 * The API key is never logged or returned to clients.
 */
@Component("ark")
public class ArkRecognitionProvider implements RecognitionProvider {

  static final String PROMPT =
      """
      You are a culinary assistant. Look at the photo and identify the single main dish.
      Reply with ONLY one JSON object, no markdown, in exactly this shape:
      {
        "is_food": true,
        "dish_name": "short English name, max 70 characters",
        "confidence": 0.0 to 1.0,
        "base_servings": integer 1-12 (the number of people the ingredient amounts below feed),
        "ingredients": [
          {"name": "max 50 characters", "amount": number or null, "unit": "g | oz | ml | fl oz | piece | whole | clove | tbsp | tsp | slice | sprig | pinch"}
        ],
        "steps": [ {"title": "short title", "text": "max 400 characters"} ],
        "nutrition_per_serving": {"kcal": number, "protein_g": number, "fat_g": number, "carbs_g": number}
      }
      Rules: 1-30 ingredients; use metric units (g, ml) where possible; use unit "" and amount null for
      "to taste" items; 3-12 steps. Values are estimates for one serving. If the photo does not show food,
      reply with {"is_food": false} and nothing else.
      """;

  private final DishfilmProperties.Recognition cfg;
  private final JsonCodec json;
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

  public ArkRecognitionProvider(DishfilmProperties props, JsonCodec json) {
    this.cfg = props.recognition();
    this.json = json;
  }

  @Override
  public String analyze(byte[] image, String mime) {
    if (cfg.apiKey() == null || cfg.apiKey().isBlank() || cfg.model() == null || cfg.model().isBlank()) {
      throw new ProviderException("Photo recognition is not configured on the server");
    }
    String dataUrl = "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(image);

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", cfg.model());
    body.put("temperature", 0.2);
    body.put(
        "messages",
        List.of(
            Map.of("role", "system", "content", PROMPT),
            Map.of(
                "role",
                "user",
                "content",
                List.of(
                    Map.of("type", "image_url", "image_url", Map.of("url", dataUrl)),
                    Map.of("type", "text", "text", "Identify the dish and return the JSON object.")))));

    HttpResponse<String> res = send(body);
    if (res.statusCode() / 100 != 2) {
      throw new ProviderException("Vision model rejected the photo (HTTP " + res.statusCode() + ")");
    }
    String content = json.readTree(res.body()).path("choices").path(0).path("message").path("content").asText("");
    if (content.isBlank()) {
      throw new ProviderException("Vision model returned an empty answer");
    }
    return content;
  }

  private HttpResponse<String> send(Map<String, Object> body) {
    String base = cfg.baseUrl().endsWith("/") ? cfg.baseUrl().substring(0, cfg.baseUrl().length() - 1) : cfg.baseUrl();
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(base + "/chat/completions"))
            .timeout(Duration.ofMillis(cfg.timeoutMs()))
            .header("Authorization", "Bearer " + cfg.apiKey())
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.write(body)))
            .build();
    try {
      return http.send(request, HttpResponse.BodyHandlers.ofString());
    } catch (IOException e) {
      throw new ProviderException("Vision model network error");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ProviderException("Photo recognition was interrupted");
    }
  }
}
