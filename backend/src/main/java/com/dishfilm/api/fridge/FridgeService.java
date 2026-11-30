package com.dishfilm.api.fridge;

import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.video.ProviderException;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class FridgeService {

  private static final Logger log = LoggerFactory.getLogger(FridgeService.class);

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;
  private final JsonCodec json;
  private final Map<String, FridgeVision> vision;

  public FridgeService(
      JdbcTemplate jdbc, DishfilmProperties props, JsonCodec json, Map<String, FridgeVision> vision) {
    this.jdbc = jdbc;
    this.props = props;
    this.json = json;
    this.vision = vision;
  }

  // ---- view types ----------------------------------------------------------

  public record ScanView(
      String id, String status, String error, List<FridgeModels.ScannedItem> items, String createdAt) {}

  public record ItemView(
      String id,
      String name,
      String category,
      String quantity,
      String addedAt,
      String expiresOn,
      int daysInFridge,
      int daysLeft,
      boolean expired) {}

  public record ConfirmItem(String name, String category, String quantity) {}

  // ---- scanning ------------------------------------------------------------

  public int scansLimit(CurrentUser user) {
    return user.isPro() ? props.fridge().proMonthlyScans() : props.fridge().freeMonthlyScans();
  }

  public int scansUsed(String userId, String period) {
    List<Integer> rows =
        jdbc.query(
            "SELECT scans FROM fridge_usage WHERE user_id = ? AND period = ?",
            (rs, n) -> rs.getInt("scans"),
            userId,
            period);
    return rows.isEmpty() ? 0 : rows.get(0);
  }

  /**
   * Reads an uploaded fridge photo. Returns the suggested items; nothing enters the inventory until
   * the user confirms them. Failed scans are stored and count toward the quota, because each one calls the model.
   */
  public ScanView scan(CurrentUser user, String uploadId) {
    List<String[]> uploads =
        jdbc.query(
            "SELECT mime, file_name FROM uploads WHERE id = ? AND user_id = ?",
            (rs, n) -> new String[] {rs.getString("mime"), rs.getString("file_name")},
            uploadId,
            user.id());
    if (uploads.isEmpty()) {
      throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY, "validation_failed", "Invalid request", List.of("uploadId: not found"));
    }
    String now = Ids.now();
    String period = Ids.periodOf(now);
    if (scansUsed(user.id(), period) >= scansLimit(user)) {
      throw new ApiException(
          HttpStatus.PAYMENT_REQUIRED,
          "fridge_quota_exceeded",
          "Monthly fridge scan allowance used. Upgrade to Pro for more.");
    }
    // Count the attempt before calling the model, so parallel requests cannot exceed the limit.
    jdbc.update(
        "INSERT INTO fridge_usage (user_id, period, scans) VALUES (?, ?, 1) "
            + "ON CONFLICT(user_id, period) DO UPDATE SET scans = scans + 1",
        user.id(),
        period);

    String id = Ids.newId("frs");
    String status;
    String error = null;
    String resultJson = null;
    try {
      String[] up = uploads.get(0);
      byte[] bytes = Files.readAllBytes(Path.of(props.dataDir(), "uploads", up[1]));
      String raw = provider().scanItems(bytes, up[0]);
      List<FridgeModels.ScannedItem> items = parseScan(json.readTree(extractJson(raw)));
      resultJson = json.write(new FridgeModels.ScanResult(items));
      status = "succeeded";
    } catch (ProviderException e) {
      status = "failed";
      error = e.getMessage();
    } catch (IOException | RuntimeException e) {
      log.warn("Fridge scan {} failed: {}", id, e.toString());
      status = "failed";
      error = "Could not read this photo. Try a brighter, closer photo of the fridge shelves.";
    }
    jdbc.update(
        "INSERT INTO fridge_scans (id, user_id, upload_id, status, result_json, error, created_at) "
            + "VALUES (?, ?, ?, ?, ?, ?, ?)",
        id,
        user.id(),
        uploadId,
        status,
        resultJson,
        error,
        now);
    return getScan(user, id);
  }

  public ScanView getScan(CurrentUser user, String id) {
    List<ScanView> rows =
        jdbc.query(
            "SELECT id, status, error, result_json, created_at FROM fridge_scans WHERE id = ? AND user_id = ?",
            (rs, n) -> {
              String resultJson = rs.getString("result_json");
              List<FridgeModels.ScannedItem> items =
                  resultJson == null ? List.of() : json.read(resultJson, FridgeModels.ScanResult.class).items();
              return new ScanView(
                  rs.getString("id"),
                  rs.getString("status"),
                  rs.getString("error"),
                  items,
                  rs.getString("created_at"));
            },
            id,
            user.id());
    if (rows.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Scan not found");
    }
    return rows.get(0);
  }

  // ---- inventory -----------------------------------------------------------

  /**
   * Adds the confirmed items to the fridge. added_at is "now" (the user confirms when they put
   * the food in or scan it); expires_on comes from the category's shelf-life estimate.
   */
  public List<ItemView> confirm(CurrentUser user, String scanId, List<ConfirmItem> items) {
    if (scanId != null) {
      getScan(user, scanId);
    }
    List<String> errors = new ArrayList<>();
    for (int i = 0; i < items.size(); i++) {
      ConfirmItem it = items.get(i);
      if (it.name() == null || it.name().isBlank()) errors.add("items[" + i + "].name: required");
      if (!FridgeModels.CATEGORIES.contains(it.category())) {
        errors.add("items[" + i + "].category: must be one of " + FridgeModels.CATEGORIES);
      }
    }
    if (!errors.isEmpty()) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "validation_failed", "Invalid request", errors);
    }
    String now = Ids.now();
    LocalDate today = LocalDate.now(ZoneOffset.UTC);
    List<String> ids = new ArrayList<>();
    for (ConfirmItem it : items) {
      String id = Ids.newId("fit");
      String expires = today.plusDays(FridgeModels.shelfLifeDays(it.category())).toString();
      jdbc.update(
          "INSERT INTO fridge_items (id, user_id, scan_id, name, category, quantity, added_at, expires_on, created_at, updated_at) "
              + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          id,
          user.id(),
          scanId,
          it.name().trim(),
          it.category(),
          it.quantity(),
          now,
          expires,
          now,
          now);
      ids.add(id);
    }
    return ids.stream().map(id -> getItem(user, id)).toList();
  }

  /** Items still in the fridge, soonest expiry first. */
  public List<ItemView> listItems(CurrentUser user) {
    return jdbc.query(
            "SELECT * FROM fridge_items WHERE user_id = ? AND used_at IS NULL ORDER BY expires_on, added_at LIMIT 200",
            (rs, n) -> toView(rs.getString("id"), rs.getString("name"), rs.getString("category"),
                rs.getString("quantity"), rs.getString("added_at"), rs.getString("expires_on")),
            user.id());
  }

  /** Marks an item as used up or thrown away. The row is kept so history is not lost. */
  public void markUsed(CurrentUser user, String id) {
    String now = Ids.now();
    int changed =
        jdbc.update(
            "UPDATE fridge_items SET used_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND used_at IS NULL",
            now,
            now,
            id,
            user.id());
    if (changed == 0) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Item not found or already used");
    }
  }

  public ItemView getItem(CurrentUser user, String id) {
    List<ItemView> rows =
        jdbc.query(
            "SELECT * FROM fridge_items WHERE id = ? AND user_id = ?",
            (rs, n) -> toView(rs.getString("id"), rs.getString("name"), rs.getString("category"),
                rs.getString("quantity"), rs.getString("added_at"), rs.getString("expires_on")),
            id,
            user.id());
    if (rows.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Item not found");
    }
    return rows.get(0);
  }

  // ---- dish ideas ----------------------------------------------------------

  public FridgeModels.RecipeIdeas suggestDishes(CurrentUser user) {
    List<ItemView> items = listItems(user);
    if (items.isEmpty()) {
      throw new ApiException(
          HttpStatus.CONFLICT, "fridge_empty", "Add some items to the fridge before asking for ideas");
    }
    List<String> lines = new ArrayList<>();
    for (ItemView it : items) {
      lines.add(it.name() + " (" + it.category() + ", " + (it.quantity() == null ? "unknown amount" : it.quantity())
          + ", " + it.daysInFridge() + " days in fridge)");
    }
    List<String> expiring =
        items.stream().filter(it -> it.daysLeft() <= 2).map(ItemView::name).toList();
    String raw = provider().suggestDishes(lines, expiring);
    return parseIdeas(json.readTree(extractJson(raw)), items);
  }

  // ---- helpers -------------------------------------------------------------

  private FridgeVision provider() {
    String key = switch (props.fridge().provider()) {
      case "mock" -> "fridgeMockVision";
      case "ark" -> "fridgeArkVision";
      default -> props.fridge().provider();
    };
    FridgeVision v = vision.get(key);
    if (v == null) {
      throw new ProviderException("Unknown fridge provider: " + props.fridge().provider());
    }
    return v;
  }

  private static ItemView toView(
      String id, String name, String category, String quantity, String addedAt, String expiresOn) {
    LocalDate today = LocalDate.now(ZoneOffset.UTC);
    LocalDate added = Instant.parse(addedAt).atZone(ZoneOffset.UTC).toLocalDate();
    LocalDate expires = LocalDate.parse(expiresOn);
    int daysIn = (int) java.time.temporal.ChronoUnit.DAYS.between(added, today);
    int daysLeft = (int) java.time.temporal.ChronoUnit.DAYS.between(today, expires);
    return new ItemView(id, name, category, quantity, addedAt, expiresOn, Math.max(0, daysIn),
        daysLeft, daysLeft < 0);
  }

  /** Takes the first {...} block so a short preamble or code fence from the model is tolerated. */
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

  static List<FridgeModels.ScannedItem> parseScan(JsonNode root) {
    JsonNode arr = root.path("items");
    if (!arr.isArray() || arr.size() > 40) {
      throw invalid("items");
    }
    List<FridgeModels.ScannedItem> out = new ArrayList<>();
    for (JsonNode n : arr) {
      String name = text(n, "name", 50);
      String category = n.path("category").asText("other");
      if (!FridgeModels.CATEGORIES.contains(category)) {
        category = "other";
      }
      String quantity = n.path("quantity").isTextual() ? clip(n.path("quantity").asText(), 30) : null;
      out.add(new FridgeModels.ScannedItem(name, category, quantity));
    }
    return out;
  }

  static FridgeModels.RecipeIdeas parseIdeas(JsonNode root, List<ItemView> inFridge) {
    JsonNode arr = root.path("ideas");
    if (!arr.isArray() || arr.isEmpty() || arr.size() > 5) {
      throw invalid("ideas");
    }
    List<FridgeModels.DishIdea> out = new ArrayList<>();
    for (JsonNode n : arr) {
      List<String> uses = stringList(n.path("uses_items"), 10, 50);
      // Keep only items that are really in the fridge, so the app never shows an invented item.
      List<String> valid = uses.stream()
          .filter(u -> inFridge.stream().anyMatch(it -> it.name().equalsIgnoreCase(u)))
          .toList();
      if (valid.isEmpty()) {
        continue;
      }
      int minutes = (int) bounded(n.path("minutes"), "minutes", 5, 120);
      int servings = (int) bounded(n.path("servings"), "servings", 1, 8);
      out.add(new FridgeModels.DishIdea(
          text(n, "name", 70),
          clip(n.path("why").asText(""), 200),
          valid,
          stringList(n.path("extra_ingredients"), 10, 50),
          minutes,
          servings));
    }
    if (out.isEmpty()) {
      throw new ProviderException("No dish idea used items from the fridge. Try again.");
    }
    return new FridgeModels.RecipeIdeas(out);
  }

  private static List<String> stringList(JsonNode node, int max, int maxLen) {
    List<String> out = new ArrayList<>();
    if (node.isArray()) {
      for (JsonNode v : node) {
        if (out.size() >= max) break;
        if (v.isTextual() && !v.asText().isBlank()) out.add(clip(v.asText().trim(), maxLen));
      }
    }
    return out;
  }

  private static String text(JsonNode node, String field, int max) {
    JsonNode v = node.path(field);
    if (!v.isTextual() || v.asText().isBlank()) {
      throw invalid(field);
    }
    return clip(v.asText().trim(), max);
  }

  private static String clip(String s, int max) {
    return s.length() > max ? s.substring(0, max) : s;
  }

  private static double bounded(JsonNode v, String field, double min, double max) {
    if (!v.isNumber()) throw invalid(field);
    double d = v.asDouble();
    if (Double.isNaN(d) || d < min || d > max) throw invalid(field);
    return d;
  }

  private static ProviderException invalid(String field) {
    return new ProviderException("Fridge model result had an invalid field: " + field);
  }
}
