package com.dishfilm.api.recipe;

import java.util.ArrayList;
import java.util.List;

/** Sample recipe, option values and quantity scaling. The mobile app must send only these values. */
public final class RecipeCatalog {

  public static final List<String> KITCHENS = List.of("Warm & natural", "Modern studio");
  public static final List<String> HOSTS = List.of("Hands only", "Virtual chef");
  public static final List<String> VOICES = List.of("English (US)", "English (UK)");
  public static final List<String> UNITS = List.of("US", "Metric");

  /** Units allowed for ingredient amounts. Recognition returns metric; US display converts g and ml. */
  public static final List<String> INGREDIENT_UNITS =
      List.of("g", "oz", "ml", "fl oz", "piece", "whole", "clove", "tbsp", "tsp", "slice", "sprig", "pinch");

  public static final String SAMPLE_NAME = "Lemon herb chicken";
  public static final List<String> SAMPLE_ITEMS =
      List.of("Chicken breast", "Lemon", "Olive oil", "Garlic");
  public static final List<Step> SAMPLE_STEPS =
      List.of(
          new Step(
              "Season the chicken",
              "Pat dry. Coat with olive oil, garlic and your preferred seasoning."),
          new Step(
              "Sear, then finish with lemon",
              "Sear in a heated pan, then finish cooking with lemon."),
          new Step(
              "Plate & enjoy",
              "Check the chicken is fully cooked before serving. Add herbs to finish."));

  public record Step(String title, String text) {}

  /** A null amount means "to taste". */
  public record Ingredient(String name, Double amount, String unit) {}

  /** A recipe as it was when a preview was requested. Stored with the preview. */
  public record Snapshot(
      String name,
      int servings,
      String unit,
      String kitchen,
      String host,
      String voice,
      List<Ingredient> ingredients,
      List<Step> steps,
      Nutrition nutrition) {}

  private RecipeCatalog() {}

  public static List<String> validateOptions(String unit, String kitchen, String host, String voice) {
    List<String> errors = new ArrayList<>();
    if (!UNITS.contains(unit)) errors.add("unit: must be one of " + UNITS);
    if (!KITCHENS.contains(kitchen)) errors.add("kitchen: must be one of " + KITCHENS);
    if (!HOSTS.contains(host)) errors.add("host: must be one of " + HOSTS);
    if (!VOICES.contains(voice)) errors.add("voice: must be one of " + VOICES);
    return errors;
  }

  public static Snapshot snapshot(
      String name,
      List<String> items,
      int servings,
      String unit,
      String kitchen,
      String host,
      String voice) {
    return new Snapshot(
        name, servings, unit, kitchen, host, voice, scale(items, servings, unit), SAMPLE_STEPS, null);
  }

  /** Scales the sample quantities. Same rules as the prototype in app.js. */
  public static List<Ingredient> scale(List<String> items, int servings, String unit) {
    double f = servings / 2.0;
    record Qty(double amount, String unit) {}
    List<Qty> plan =
        "Metric".equals(unit)
            ? List.of(
                new Qty(400 * f, "g"), new Qty(120 * f, "g"), new Qty(30 * f, "ml"), new Qty(6 * f, "g"))
            : List.of(
                new Qty(servings, "pieces"),
                new Qty(f, "whole"),
                new Qty(2 * f, "tbsp"),
                new Qty(2 * f, "cloves"));

    List<Ingredient> out = new ArrayList<>();
    for (int i = 0; i < items.size(); i++) {
      if (i < plan.size()) {
        Qty q = plan.get(i);
        out.add(new Ingredient(items.get(i), round1(q.amount()), q.unit()));
      } else {
        out.add(new Ingredient(items.get(i), null, null));
      }
    }
    return out;
  }

  /**
   * Scales a recognised recipe from its base servings to the requested servings.
   * With unit "US", grams become ounces and millilitres become fluid ounces (approximate).
   */
  public static List<Ingredient> scaleRecognized(
      List<Ingredient> base, int baseServings, int servings, String unit) {
    double factor = servings / (double) baseServings;
    List<Ingredient> out = new ArrayList<>();
    for (Ingredient ing : base) {
      if (ing.amount() == null) {
        out.add(new Ingredient(ing.name(), null, null));
        continue;
      }
      double value = ing.amount() * factor;
      String u = ing.unit();
      if ("US".equals(unit)) {
        if ("g".equals(u)) {
          value = value / 28.3495;
          u = "oz";
        } else if ("ml".equals(u)) {
          value = value / 29.5735;
          u = "fl oz";
        }
      }
      out.add(new Ingredient(ing.name(), round1(value), u));
    }
    return out;
  }

  public static double round1(double value) {
    return Math.round(value * 10) / 10.0;
  }
}
