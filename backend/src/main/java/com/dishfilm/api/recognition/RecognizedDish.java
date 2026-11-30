package com.dishfilm.api.recognition;

import com.dishfilm.api.recipe.Nutrition;
import com.dishfilm.api.recipe.RecipeCatalog;
import java.util.List;

/**
 * A validated recognition result. Ingredient amounts are for baseServings people.
 * perServing nutrition is for one person and does not depend on servings.
 */
public record RecognizedDish(
    String dishName,
    double confidence,
    int baseServings,
    List<RecipeCatalog.Ingredient> ingredients,
    List<RecipeCatalog.Step> steps,
    Nutrition perServing) {}
