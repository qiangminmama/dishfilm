package com.dishfilm.api.preview;

import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.storyboard.ProductionPlan;
import com.dishfilm.api.video.PreviewResult;

/**
 * The API representation of a preview. Never exposes provider keys or task internals.
 * plan is the LLM production brief (null until planning finishes).
 */
public record PreviewView(
    String id,
    String status,
    int progress,
    boolean saved,
    String error,
    RecipeCatalog.Snapshot recipe,
    ProductionPlan plan,
    PreviewResult result,
    String createdAt,
    String updatedAt) {}
