package com.dishfilm.api.preview;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record PreviewRequest(
    @NotBlank @Size(max = 70) String name,
    @NotEmpty @Size(max = 8) List<@NotBlank @Size(max = 50) String> items,
    @Min(1) @Max(12) int servings,
    @NotBlank String unit,
    @NotBlank String kitchen,
    @NotBlank String host,
    @NotBlank String voice,
    String uploadId) {}
