package com.dishfilm.api.common;

import java.util.List;

/** Every error body has this shape: {"error": {"code", "message", "details"}}. */
public record ErrorResponse(Body error) {

  public record Body(String code, String message, List<String> details) {}
}
