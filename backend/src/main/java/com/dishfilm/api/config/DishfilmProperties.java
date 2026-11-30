package com.dishfilm.api.config;

import java.util.List;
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
    Recognition recognition,
    Planner planner,
    Images images,
    Fridge fridge) {

  /**
   * Fridge scanning and idea generation. provider "ark" calls a vision model (needs apiKey and model);
   * "mock" returns a fixed sample. freeMonthlyScans and proMonthlyScans cap vision calls per month.
   */
  public record Fridge(
      String provider,
      String apiKey,
      String baseUrl,
      String model,
      int freeMonthlyScans,
      int proMonthlyScans,
      long timeoutMs) {}

  /**
   * LLM storyboard planner. provider "ark" calls a chat model (needs apiKey and model);
   * provider "mock" builds the plan from the recipe steps with no network call.
   */
  public record Planner(String provider, String apiKey, String baseUrl, String model, long timeoutMs) {}

  /**
   * Reference-image generator. provider "ark" calls a Seedream image model; "mock" uses a placeholder
   * PNG for each scene. size is a Seedream size string such as "1024x1792".
   */
  public record Images(
      String provider, String apiKey, String baseUrl, String model, String size, long timeoutMs) {}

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

  /**
   * Store billing. Apple: appleBundleId must match the app; appleRootCertPath points to the Apple Root CA
   * (DER or PEM file, from apple.com/certificateauthority); appleProProductIds lists the Pro product IDs.
   * appleAllowSandbox must stay false in production so sandbox receipts cannot unlock Pro.
   */
  public record Billing(
      String provider,
      boolean devGrantEnabled,
      String appleBundleId,
      String appleRootCertPath,
      List<String> appleProProductIds,
      boolean appleAllowSandbox) {}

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
