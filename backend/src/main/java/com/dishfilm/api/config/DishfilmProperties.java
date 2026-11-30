package com.dishfilm.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "dishfilm")
public record DishfilmProperties(
    String dataDir,
    String provider,
    Upload upload,
    Quota quota,
    Worker worker,
    Seedance seedance,
    Billing billing,
    Recognition recognition) {

  public record Upload(long maxBytes) {}

  public record Quota(int freeMonthlyPreviews, int proMonthlyPreviews, int maxActivePreviews) {}

  public record Worker(long pollIntervalMs, int concurrency) {}

  public record Seedance(
      String apiKey,
      String baseUrl,
      String model,
      String ratio,
      int duration,
      long pollIntervalMs,
      int maxPolls) {}

  public record Billing(String provider, boolean devGrantEnabled) {}

  /**
   * Photo recognition. provider "ark" calls a Volcano Ark vision model (needs apiKey and model);
   * provider "mock" returns a fixed sample for local development.
   */
  public record Recognition(
      String provider,
      String apiKey,
      String baseUrl,
      String model,
      int freeMonthly,
      int proMonthly,
      long timeoutMs) {}
}
