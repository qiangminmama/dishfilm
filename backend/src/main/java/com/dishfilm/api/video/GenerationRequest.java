package com.dishfilm.api.video;

import com.dishfilm.api.recipe.RecipeCatalog;
import java.util.stream.Collectors;

public record GenerationRequest(RecipeCatalog.Snapshot recipe, Photo photo) {

  public record Photo(String mime, byte[] bytes) {}

  public String prompt() {
    String ingredients =
        recipe.ingredients().stream()
            .map(RecipeCatalog.Ingredient::name)
            .collect(Collectors.joining(", "));
    String steps =
        recipe.steps().stream().map(RecipeCatalog.Step::title).collect(Collectors.joining("; "));
    return "Vertical 9:16 cooking storyboard, about 40 seconds, editorial food photography, natural light. "
        + "Dish: " + recipe.name() + ". "
        + "Kitchen: " + recipe.kitchen() + ". Host: " + recipe.host() + ". "
        + "Ingredients: " + ingredients + ". "
        + "Show these steps in order: " + steps + ". "
        + "No on-screen text.";
  }
}
