package com.dishfilm.api.recipe;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/recipes")
public class RecipeController {

  public record SampleResponse(Sample recipe, Options options) {}

  public record Sample(String name, List<String> items, List<RecipeCatalog.Step> steps) {}

  public record Options(
      List<String> kitchens,
      List<String> hosts,
      List<String> voices,
      List<String> units,
      ServingRange servings) {}

  public record ServingRange(int min, int max, int defaultValue) {}

  @GetMapping("/sample")
  public SampleResponse sample() {
    return new SampleResponse(
        new Sample(RecipeCatalog.SAMPLE_NAME, RecipeCatalog.SAMPLE_ITEMS, RecipeCatalog.SAMPLE_STEPS),
        new Options(
            RecipeCatalog.KITCHENS,
            RecipeCatalog.HOSTS,
            RecipeCatalog.VOICES,
            RecipeCatalog.UNITS,
            new ServingRange(1, 12, 2)));
  }
}
