package com.dishfilm.api.video;

import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.storyboard.ProductionPlan;
import java.util.List;

/**
 * Everything a video provider needs: the recipe, the production plan written by the storyboard
 * planner, and the reference images (the user's photo first, then generated stills).
 */
public record GenerationRequest(
    RecipeCatalog.Snapshot recipe, ProductionPlan plan, List<ReferenceImage> references) {

  public String prompt() {
    return plan.videoPrompt();
  }
}
