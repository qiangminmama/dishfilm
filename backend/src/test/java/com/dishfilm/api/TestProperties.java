package com.dishfilm.api;

import com.dishfilm.api.config.DishfilmProperties;
import java.util.List;

/** Builds a complete DishfilmProperties record for unit tests. */
public final class TestProperties {

  private TestProperties() {}

  public static DishfilmProperties billing(
      String bundleId, String rootCertPath, boolean allowSandbox, List<String> productIds) {
    return of(
        new DishfilmProperties.Billing(
            "apple", false, bundleId, rootCertPath, productIds, allowSandbox));
  }

  public static DishfilmProperties of(DishfilmProperties.Billing billing) {
    return of("./data", billing);
  }

  public static DishfilmProperties of(String dataDir, DishfilmProperties.Billing billing) {
    return new DishfilmProperties(
        dataDir,
        "demo",
        new DishfilmProperties.Upload(10_485_760),
        new DishfilmProperties.Quota(3, 60, 2),
        new DishfilmProperties.Worker(2_000, 2),
        new DishfilmProperties.Seedance("", "https://example.invalid", "demo", "9:16", 10, 10_000, 180),
        billing,
        new DishfilmProperties.Recognition("mock", "", "", "", 10, 200, 60_000),
        new DishfilmProperties.Planner("mock", "", "", "", 60_000),
        new DishfilmProperties.Images("mock", "", "", "", "1024x1792", 120_000),
        new DishfilmProperties.Fridge("mock", "", "", "", 10, 100, 60_000));
  }
}
