package com.dishfilm.api.fridge;

import com.dishfilm.api.common.ArkHttp;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Volcano Ark vision model (ARK_FRIDGE_MODEL) through the chat endpoint. It reads the fridge
 * photo, and it also writes dish ideas from the item list. Keys are never logged or returned.
 */
@Component("fridgeArkVision")
public class ArkFridgeVision implements FridgeVision {

  static final String SCAN_PROMPT =
      """
      You look at the inside of a refrigerator photo and list the food you can clearly see.
      Reply with ONLY one JSON object, no markdown, in exactly this shape:
      {"items": [{"name": "short English name, max 50 chars", "category": "one of meat, seafood, dairy, produce, egg, condiment, grain, leftover, other", "quantity": "rough amount in words, max 30 chars"}]}
      Rules: list at most 40 items; only food you can actually see; do not guess items hidden behind others;
      skip drinks unless they are clearly food; if there is no visible food, return {"items": []}.
      """;

  static final String IDEAS_PROMPT =
      """
      You are a home-cooking assistant. Suggest 3 dinner ideas that mainly use the items the user has.
      Prioritise items that expire soonest. Reply with ONLY one JSON object, no markdown, in exactly this shape:
      {"ideas": [{"name": "max 70 chars", "why": "one sentence, max 200 chars", "uses_items": ["names from the list"],
        "extra_ingredients": ["common pantry items only, max 10"], "minutes": 5 to 120, "servings": 1 to 8}]}
      Use only the item names given. Assume common pantry staples (salt, pepper, oil, butter, garlic) are available.
      """;

  private final DishfilmProperties.Fridge cfg;
  private final JsonCodec json;
  private final ArkHttp ark;

  public ArkFridgeVision(DishfilmProperties props, JsonCodec json, ArkHttp ark) {
    this.cfg = props.fridge();
    this.json = json;
    this.ark = ark;
  }

  @Override
  public String scanItems(byte[] photo, String mime) {
    String dataUrl = "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(photo);
    Map<String, Object> body = chatBody(
        SCAN_PROMPT,
        List.of(
            Map.of("type", "image_url", "image_url", Map.of("url", dataUrl)),
            Map.of("type", "text", "text", "List the food in this fridge as JSON.")));
    return call(body);
  }

  @Override
  public String suggestDishes(List<String> items, List<String> expiringSoon) {
    String user =
        "Items in the fridge (name, category, quantity): " + String.join("; ", items)
            + "\nExpiring soonest: " + (expiringSoon.isEmpty() ? "none" : String.join(", ", expiringSoon))
            + "\nReturn the JSON object.";
    Map<String, Object> body = chatBody(IDEAS_PROMPT, List.of(Map.of("type", "text", "text", user)));
    return call(body);
  }

  private Map<String, Object> chatBody(String system, List<Map<String, Object>> userParts) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", cfg.model());
    body.put("temperature", 0.3);
    body.put(
        "messages",
        List.of(
            Map.of("role", "system", "content", system),
            Map.of("role", "user", "content", userParts)));
    return body;
  }

  private String call(Map<String, Object> body) {
    JsonNode root =
        ark.postJson(
            ArkHttp.url(cfg.baseUrl(), "/chat/completions"),
            cfg.apiKey(),
            body,
            Duration.ofMillis(cfg.timeoutMs()));
    return root.path("choices").path(0).path("message").path("content").asText("");
  }
}
