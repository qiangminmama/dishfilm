package com.dishfilm.api.fridge;

/**
 * Vision and text model calls for the fridge feature. Implementations return raw model text;
 * FridgeService validates it before anything is stored.
 */
public interface FridgeVision {

  /** Returns model text with one JSON object listing the visible food items. */
  String scanItems(byte[] photo, String mime);

  /** Returns model text with one JSON object of dish ideas for the given items. */
  String suggestDishes(java.util.List<String> items, java.util.List<String> expiringSoon);
}
