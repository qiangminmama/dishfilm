package com.dishfilm.api.storyboard;

import com.dishfilm.api.common.ArkHttp;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.video.ProviderException;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Uses a Volcano Ark chat model (ARK_PLANNER_MODEL) to turn a recipe into a ProductionPlan:
 * scene breakdown, reference-image prompts for each scene, and the final video prompt.
 *
 * <p>The model's JSON is validated here. Invalid output fails the preview; it is never sent to
 * the video model.
 */
@Component
public class StoryboardPlanner {

  static final String SYSTEM_PROMPT =
      """
      You are a food-video director for a short vertical cooking video app.
      Plan a 9:16 cooking video of about 10 seconds made of 3 to 5 shots.
      Reply with ONLY one JSON object, no markdown, in exactly this shape:
      {
        "style_notes": "shared look: lighting, palette, camera, kitchen and host style (max 400 chars)",
        "video_prompt": "one complete prompt for a video model describing the whole sequence in order (max 1200 chars)",
        "scenes": [
          {
            "index": 1,
            "title": "short title (max 40 chars)",
            "action": "what happens in this shot (max 300 chars)",
            "reference_image_prompt": "prompt for a still image of this shot: subject, plating or ingredient state, camera angle, lighting (max 400 chars)",
            "duration_sec": 2 to 4,
            "overlay_text": "short caption for the app to show, no quotes (max 60 chars)"
          }
        ]
      }
      Rules: follow the recipe steps in order; show the real ingredients; keep food safe and realistic
      (cooked chicken fully cooked, no raw meat in the final shot); no people's faces; no brand names; no
      on-screen text in the prompts; the total duration must be about 10 seconds.
      """;

  private static final int MIN_SCENES = 3;
  private static final int MAX_SCENES = 6;

  private final DishfilmProperties props;
  private final JsonCodec json;
  private final ArkHttp ark;

  public StoryboardPlanner(DishfilmProperties props, JsonCodec json, ArkHttp ark) {
    this.props = props;
    this.json = json;
    this.ark = ark;
  }

  public ProductionPlan plan(RecipeCatalog.Snapshot recipe, boolean hasUserPhoto) {
    DishfilmProperties.Planner cfg = props.planner();
    if (cfg.provider().equals("mock")) {
      return mockPlan(recipe);
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", cfg.model());
    body.put("temperature", 0.4);
    body.put(
        "messages",
        List.of(
            Map.of("role", "system", "content", SYSTEM_PROMPT),
            Map.of("role", "user", "content", userMessage(recipe, hasUserPhoto))));

    JsonNode root =
        ark.postJson(
            ArkHttp.url(cfg.baseUrl(), "/chat/completions"),
            cfg.apiKey(),
            body,
            Duration.ofMillis(cfg.timeoutMs()));
    String content = root.path("choices").path(0).path("message").path("content").asText("");
    if (content.isBlank()) {
      throw new ProviderException("Storyboard planner returned an empty answer");
    }
    return parse(json.readTree(extractJson(content)));
  }

  private static String userMessage(RecipeCatalog.Snapshot recipe, boolean hasUserPhoto) {
    StringBuilder sb = new StringBuilder();
    sb.append("Dish: ").append(recipe.name()).append('\n');
    sb.append("Servings: ").append(recipe.servings()).append('\n');
    sb.append("Kitchen style: ").append(recipe.kitchen()).append('\n');
    sb.append("Host style: ").append(recipe.host()).append('\n');
    sb.append("Ingredients:\n");
    for (RecipeCatalog.Ingredient i : recipe.ingredients()) {
      sb.append("- ").append(i.name());
      if (i.amount() != null) sb.append(": ").append(i.amount()).append(' ').append(i.unit());
      sb.append('\n');
    }
    sb.append("Steps:\n");
    int n = 1;
    for (RecipeCatalog.Step s : recipe.steps()) {
      sb.append(n++).append(". ").append(s.title()).append(" - ").append(s.text()).append('\n');
    }
    if (hasUserPhoto) {
      sb.append("The user supplied a photo of the finished dish; match its plating and colours.\n");
    }
    return sb.toString();
  }

  /** Accepts a JSON object even if the model wraps it in a short preamble or a code fence. */
  static String extractJson(String raw) {
    int start = raw.indexOf('{');
    int end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) {
      throw new ProviderException("Storyboard planner did not return JSON");
    }
    return raw.substring(start, end + 1);
  }

  static ProductionPlan parse(JsonNode root) {
    String videoPrompt = text(root, "video_prompt", 1200);
    String styleNotes = text(root, "style_notes", 400);
    JsonNode scenesNode = root.path("scenes");
    if (!scenesNode.isArray() || scenesNode.size() < MIN_SCENES || scenesNode.size() > MAX_SCENES) {
      throw invalid("scenes");
    }
    List<ProductionPlan.Scene> scenes = new ArrayList<>();
    int total = 0;
    for (JsonNode s : scenesNode) {
      int duration = (int) number(s, "duration_sec", 2, 4);
      total += duration;
      scenes.add(
          new ProductionPlan.Scene(
              (int) number(s, "index", 1, MAX_SCENES),
              text(s, "title", 40),
              text(s, "action", 300),
              text(s, "reference_image_prompt", 400),
              duration,
              text(s, "overlay_text", 60)));
    }
    if (total < 6 || total > 15) {
      throw invalid("scenes.duration_sec");
    }
    return new ProductionPlan(videoPrompt, scenes, styleNotes);
  }

  /** Deterministic plan for local development. Built from the recipe steps; no network call. */
  static ProductionPlan mockPlan(RecipeCatalog.Snapshot recipe) {
    List<ProductionPlan.Scene> scenes = new ArrayList<>();
    List<RecipeCatalog.Step> steps = recipe.steps();
    for (int i = 0; i < steps.size(); i++) {
      RecipeCatalog.Step s = steps.get(i);
      scenes.add(
          new ProductionPlan.Scene(
              i + 1,
              s.title(),
              s.text(),
              "Close-up food photo of " + recipe.name() + ": " + s.title().toLowerCase() + ". " + s.text(),
              3,
              s.title()));
    }
    String video =
        "Vertical 9:16 cooking video, about 10 seconds, natural light. Dish: "
            + recipe.name()
            + ". "
            + String.join(" Then ", steps.stream().map(RecipeCatalog.Step::text).toList())
            + " No on-screen text.";
    return new ProductionPlan(video, scenes, "Warm natural light, neutral palette, slow push-in.");
  }

  private static String text(JsonNode node, String field, int max) {
    JsonNode v = node.path(field);
    if (!v.isTextual() || v.asText().isBlank() || v.asText().length() > max) {
      throw invalid(field);
    }
    return v.asText().trim();
  }

  private static double number(JsonNode node, String field, double min, double max) {
    JsonNode v = node.path(field);
    if (!v.isNumber()) {
      throw invalid(field);
    }
    double d = v.asDouble();
    if (Double.isNaN(d) || d < min || d > max) {
      throw invalid(field);
    }
    return d;
  }

  private static ProviderException invalid(String field) {
    return new ProviderException("Storyboard plan had an invalid field: " + field);
  }
}
