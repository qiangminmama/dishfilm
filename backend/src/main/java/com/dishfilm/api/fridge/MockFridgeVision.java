package com.dishfilm.api.fridge;

import java.util.List;
import org.springframework.stereotype.Component;

/** Fixed answers for local development. They do not look at the photo. */
@Component("fridgeMockVision")
public class MockFridgeVision implements FridgeVision {

  static final String SCAN =
      """
      {"items": [
        {"name": "Eggs", "category": "egg", "quantity": "about 6"},
        {"name": "Whole milk", "category": "dairy", "quantity": "1 carton"},
        {"name": "Spinach", "category": "produce", "quantity": "half a bag"},
        {"name": "Chicken thighs", "category": "meat", "quantity": "about 4"},
        {"name": "Cheddar cheese", "category": "dairy", "quantity": "a block"}
      ]}
      """;

  static final String IDEAS =
      """
      {"ideas": [
        {"name": "Spinach and cheddar omelette", "why": "Uses the eggs and spinach before they go off.",
         "uses_items": ["Eggs", "Spinach", "Cheddar cheese"], "extra_ingredients": ["butter", "salt", "pepper"],
         "minutes": 10, "servings": 2},
        {"name": "Crispy chicken thighs with spinach", "why": "Cooks the chicken soon, while it is fresh.",
         "uses_items": ["Chicken thighs", "Spinach"], "extra_ingredients": ["olive oil", "garlic", "salt"],
         "minutes": 35, "servings": 3}
      ]}
      """;

  @Override
  public String scanItems(byte[] photo, String mime) {
    return SCAN;
  }

  @Override
  public String suggestDishes(List<String> items, List<String> expiringSoon) {
    return IDEAS;
  }
}
