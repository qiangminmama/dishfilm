package com.dishfilm.api.preview;

import com.dishfilm.api.recipe.RecipeCatalog;
import com.dishfilm.api.video.PreviewResult;

/** The API representation of a preview. Never exposes provider keys or task internals. */
public record PreviewView(
    String id,
    String status,
    int progress,
    boolean saved,
    String error,
    RecipeCatalog.Snapshot recipe,
    PreviewResult result,
    String createdAt,
    String updatedAt) {}
