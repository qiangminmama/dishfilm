package com.dishfilm.api.auth;

import com.dishfilm.api.common.Ids;

/** The authenticated user for one request. Set by AuthInterceptor. */
public record CurrentUser(String id, String plan, String planExpiresAt) {

  /** Pro only while the expiry is in the future (a null expiry means no end date). */
  public boolean isPro() {
    return "pro".equals(plan) && (planExpiresAt == null || planExpiresAt.compareTo(Ids.now()) > 0);
  }

  public String effectivePlan() {
    return isPro() ? "pro" : "free";
  }
}
