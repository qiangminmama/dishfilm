package com.dishfilm.api.fridge;

import java.util.List;

/** Shared types for the fridge feature. */
public final class FridgeModels {

  private FridgeModels() {}

  public static final List<String> CATEGORIES =
      List.of("meat", "seafood", "dairy", "produce", "egg", "condiment", "grain", "leftover", "other");

  /** One food item as read from a fridge photo. quantity is free text, e.g. "about 3" or "half a bag". */
  public record ScannedItem(String name, String category, String quantity) {}

  /** A validated scan result. Items are suggestions until the user confirms them. */
  public record ScanResult(List<ScannedItem> items) {}

  /** A dish idea built from the fridge contents. Nutrition is an estimate per serving. */
  public record DishIdea(
      String name,
      String why,
      List<String> usesItems,
      List<String> extraIngredients,
      int minutes,
      int servings) {}

  public record RecipeIdeas(List<DishIdea> ideas) {}

  /** Estimated refrigerated shelf life, in days, by category. Planning defaults, not food-safety advice. */
  public static int shelfLifeDays(String category) {
    return switch (category) {
      case "seafood" -> 2;
      case "meat" -> 3;
      case "leftover" -> 3;
      case "dairy" -> 7;
      case "produce" -> 7;
      case "egg" -> 21;
      case "condiment" -> 60;
      case "grain" -> 14;
      default -> 7;
    };
  }
}
