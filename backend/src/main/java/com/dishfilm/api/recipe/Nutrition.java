package com.dishfilm.api.recipe;

/** Estimated nutrition. Values are approximate and come from a vision model, not a lab analysis. */
public record Nutrition(double kcal, double proteinG, double fatG, double carbsG) {

  /** Totals for a number of servings. */
  public Nutrition times(int servings) {
    return new Nutrition(
        Math.round(kcal * servings),
        RecipeCatalog.round1(proteinG * servings),
        RecipeCatalog.round1(fatG * servings),
        RecipeCatalog.round1(carbsG * servings));
  }
}
