package com.dishfilm.api.recognition;

import org.springframework.stereotype.Component;

/** Fixed answer for local development and tests. It does not look at the image. */
@Component("mock")
public class MockRecognitionProvider implements RecognitionProvider {

  static final String SAMPLE =
      """
      {"is_food": true, "dish_name": "Lemon herb chicken", "confidence": 0.9, "base_servings": 2,
       "ingredients": [
         {"name": "Chicken breast", "amount": 300, "unit": "g"},
         {"name": "Lemon", "amount": 1, "unit": "whole"},
         {"name": "Olive oil", "amount": 30, "unit": "ml"},
         {"name": "Garlic", "amount": 4, "unit": "clove"},
         {"name": "Fresh thyme", "amount": null, "unit": ""}
       ],
       "steps": [
         {"title": "Season the chicken", "text": "Pat dry and rub with olive oil, garlic and salt."},
         {"title": "Sear", "text": "Sear in a hot pan for 5 minutes per side until golden."},
         {"title": "Finish with lemon", "text": "Squeeze lemon over and rest for 3 minutes before serving."}
       ],
       "nutrition_per_serving": {"kcal": 310, "protein_g": 42, "fat_g": 13, "carbs_g": 2}}
      """;

  @Override
  public String analyze(byte[] image, String mime) {
    return SAMPLE;
  }
}
