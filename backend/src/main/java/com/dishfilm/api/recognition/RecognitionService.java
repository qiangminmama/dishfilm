package com.dishfilm.api.recognition;

import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.preview.PreviewService;
import com.dishfilm.api.preview.PreviewView;
import com.dishfilm.api.recipe.Nutrition;
import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.video.ProviderException;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class RecognitionService {

  private static final Logger log = LoggerFactory.getLogger(RecognitionService.class);

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;
  private final JsonCodec json;
  private final Map<String, RecognitionProvider> providers;
  private final PreviewService previews;

  public RecognitionService(
      JdbcTemplate jdbc,
      DishfilmProperties props,
      JsonCodec json,
      Map<String, RecognitionProvider> providers,
      PreviewService previews) {
    this.jdbc = jdbc;
    this.props = props;
    this.json = json;
    this.providers = providers;
    this.previews = previews;
  }

  public record RecognitionView(
      String id, String status, String error, String uploadId, RecognizedDish dish, String createdAt) {}

  public record ConfirmRequest(
      String name,
      List<String> ingredientNames,
      int servings,
      String unit,
      String kitchen,
      String host,
      String voice) {}

  private record Photo(String mime, String fileName) {}

  private record Row(
      String id, String uploadId, String status, String error, String resultJson, String createdAt) {}

  public int monthlyLimit(CurrentUser user) {
    return user.isPro() ? props.recognition().proMonthly() : props.recognition().freeMonthly();
  }

  public int usedThisMonth(String userId) {
    Integer n =
        jdbc.queryForObject(
            "SELECT COUNT(*) FROM recognitions WHERE user_id = ? AND substr(created_at,1,7) = ?",
            Integer.class,
            userId,
            Ids.periodOf(Ids.now()));
    return n == null ? 0 : n;
  }

  /** Runs the vision model on an uploaded photo and stores a validated result. Failed attempts are stored too. */
  public RecognitionView recognize(CurrentUser user, String uploadId) {
    List<Photo> photos =
        jdbc.query(
            "SELECT mime, file_name FROM uploads WHERE id = ? AND user_id = ?",
            (rs, n) -> new Photo(rs.getString("mime"), rs.getString("file_name")),
            uploadId,
            user.id());
    if (photos.isEmpty()) {
      throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY, "validation_failed", "Invalid request", List.of("uploadId: not found"));
    }
    if (usedThisMonth(user.id()) >= monthlyLimit(user)) {
      throw new ApiException(
          HttpStatus.PAYMENT_REQUIRED,
          "recognition_quota_exceeded",
          "Monthly photo recognition allowance used. Upgrade to Pro for more.");
    }

    Photo photo = photos.get(0);
    String id = Ids.newId("rec");
    String status;
    String error = null;
    String resultJson = null;
    try {
      byte[] bytes = Files.readAllBytes(Path.of(props.dataDir(), "uploads", photo.fileName()));
      RecognitionProvider provider = providers.get(props.recognition().provider());
      if (provider == null) {
        throw new ProviderException("Unknown recognition provider: " + props.recognition().provider());
      }
      RecognizedDish dish = parse(json.readTree(extractJson(provider.analyze(bytes, photo.mime()))));
      resultJson = json.write(dish);
      status = "succeeded";
    } catch (ProviderException e) {
      status = "failed";
      error = e.getMessage();
    } catch (IOException | RuntimeException e) {
      log.warn("Recognition {} failed: {}", id, e.toString());
      status = "failed";
      error = "Could not analyse this photo. Try again, or enter the recipe manually.";
    }

    String now = Ids.now();
    jdbc.update(
        "INSERT INTO recognitions (id, user_id, upload_id, status, provider, result_json, error, created_at, updated_at) "
            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        id,
        user.id(),
        uploadId,
        status,
        props.recognition().provider(),
        resultJson,
        error,
        now,
        now);
    return get(user, id);
  }

  public RecognitionView get(CurrentUser user, String id) {
    Row row = findOwned(user.id(), id);
    RecognizedDish dish = row.resultJson() == null ? null : json.read(row.resultJson(), RecognizedDish.class);
    return new RecognitionView(row.id(), row.status(), row.error(), row.uploadId(), dish, row.createdAt());
  }

  /**
   * Turns a recognised dish into a video preview. Amounts are scaled to the requested servings,
   * and nutrition is multiplied by servings. Optional name and ingredient renames come from the user.
   */
  public PreviewView confirm(CurrentUser user, String id, ConfirmRequest req) {
    Row row = findOwned(user.id(), id);
    if (!"succeeded".equals(row.status())) {
      throw new ApiException(HttpStatus.CONFLICT, "not_ready", "Only successful recognitions can be used");
    }
    List<String> optionErrors =
        RecipeCatalog.validateOptions(req.unit(), req.kitchen(), req.host(), req.voice());
    if (req.servings() < 1 || req.servings() > 12) {
      optionErrors = new ArrayList<>(optionErrors);
      optionErrors.add("servings: must be between 1 and 12");
    }
    RecognizedDish dish = json.read(row.resultJson(), RecognizedDish.class);
    if (req.ingredientNames() != null && req.ingredientNames().size() != dish.ingredients().size()) {
      optionErrors = new ArrayList<>(optionErrors);
      optionErrors.add("ingredientNames: must have " + dish.ingredients().size() + " items");
    }
    if (!optionErrors.isEmpty()) {
      throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY, "validation_failed", "Invalid request", optionErrors);
    }

    List<RecipeCatalog.Ingredient> renamed = new ArrayList<>();
    for (int i = 0; i < dish.ingredients().size(); i++) {
      RecipeCatalog.Ingredient base = dish.ingredients().get(i);
      String name =
          req.ingredientNames() == null ? base.name() : req.ingredientNames().get(i).trim();
      renamed.add(new RecipeCatalog.Ingredient(name, base.amount(), base.unit()));
    }
    String name = req.name() == null || req.name().isBlank() ? dish.dishName() : req.name().trim();

    RecipeCatalog.Snapshot snapshot =
        new RecipeCatalog.Snapshot(
            name,
            req.servings(),
            req.unit(),
            req.kitchen(),
            req.host(),
            req.voice(),
            RecipeCatalog.scaleRecognized(renamed, dish.baseServings(), req.servings(), req.unit()),
            dish.steps(),
            dish.perServing().times(req.servings()));
    return previews.enqueue(user, snapshot, row.uploadId());
  }

  private Row findOwned(String userId, String id) {
    List<Row> rows =
        jdbc.query(
            "SELECT id, upload_id, status, error, result_json, created_at FROM recognitions WHERE id = ? AND user_id = ?",
            (rs, n) ->
                new Row(
                    rs.getString("id"),
                    rs.getString("upload_id"),
                    rs.getString("status"),
                    rs.getString("error"),
                    rs.getString("result_json"),
                    rs.getString("created_at")),
            id,
            userId);
    if (rows.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Recognition not found");
    }
    return rows.get(0);
  }

  // ---- parsing and validation of the model's answer -------------------------

  /** Takes the first {...} block, so markdown fences or a short preamble from the model are tolerated. */
  static String extractJson(String raw) {
    if (raw == null) {
      throw new ProviderException("Vision model returned no text");
    }
    int start = raw.indexOf('{');
    int end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) {
      throw new ProviderException("Vision model did not return JSON");
    }
    return raw.substring(start, end + 1);
  }

  static RecognizedDish parse(JsonNode root) {
    if (!root.path("is_food").asBoolean(false)) {
      throw new ProviderException("No dish was recognised in this photo. Try a closer, well-lit photo of the food.");
    }
    String dishName = text(root, "dish_name", 70);
    double confidence = number(root, "confidence", 0, 1);
    int baseServings = (int) number(root, "base_servings", 1, 12);

    List<RecipeCatalog.Ingredient> ingredients = new ArrayList<>();
    for (JsonNode n : array(root, "ingredients", 1, 30)) {
      String name = text(n, "name", 50);
      JsonNode amount = n.path("amount");
      if (amount.isMissingNode() || amount.isNull()) {
        ingredients.add(new RecipeCatalog.Ingredient(name, null, null));
        continue;
      }
      if (!amount.isNumber()) {
        throw invalid("ingredients.amount");
      }
      double value = amount.asDouble();
      if (Double.isNaN(value) || value < 0 || value > 5000) {
        throw invalid("ingredients.amount");
      }
      String unit = n.path("unit").asText("");
      if (!RecipeCatalog.INGREDIENT_UNITS.contains(unit)) {
        throw invalid("ingredients.unit");
      }
      ingredients.add(new RecipeCatalog.Ingredient(name, RecipeCatalog.round1(value), unit));
    }

    List<RecipeCatalog.Step> steps = new ArrayList<>();
    for (JsonNode s : array(root, "steps", 1, 15)) {
      steps.add(new RecipeCatalog.Step(text(s, "title", 60), text(s, "text", 400)));
    }

    JsonNode nut = root.path("nutrition_per_serving");
    if (!nut.isObject()) {
      throw invalid("nutrition_per_serving");
    }
    Nutrition perServing =
        new Nutrition(
            number(nut, "kcal", 0, 3000),
            number(nut, "protein_g", 0, 300),
            number(nut, "fat_g", 0, 300),
            number(nut, "carbs_g", 0, 300));

    return new RecognizedDish(dishName, confidence, baseServings, ingredients, steps, perServing);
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

  private static JsonNode array(JsonNode node, String field, int min, int max) {
    JsonNode v = node.path(field);
    if (!v.isArray() || v.size() < min || v.size() > max) {
      throw invalid(field);
    }
    return v;
  }

  private static ProviderException invalid(String field) {
    return new ProviderException("Recognition result had an invalid field: " + field);
  }
}
