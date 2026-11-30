package com.dishfilm.api.common;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;

public final class Ids {

  private static final SecureRandom RANDOM = new SecureRandom();
  // Fixed-width UTC format, so string order equals time order.
  private static final DateTimeFormatter TIMESTAMP =
      DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);

  private Ids() {}

  public static String newId(String prefix) {
    byte[] bytes = new byte[12];
    RANDOM.nextBytes(bytes);
    return prefix + "_" + HexFormat.of().formatHex(bytes);
  }

  public static String format(Instant instant) {
    return TIMESTAMP.format(instant);
  }

  public static String now() {
    return format(Instant.now());
  }

  /** Quota period (UTC, "yyyy-MM") for a stored timestamp. */
  public static String periodOf(String timestamp) {
    return timestamp.substring(0, 7);
  }
}
