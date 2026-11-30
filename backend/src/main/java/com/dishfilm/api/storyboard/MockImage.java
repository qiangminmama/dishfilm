package com.dishfilm.api.storyboard;

import java.util.Base64;

/** A 1x1 transparent PNG used as a placeholder reference image in mock mode. */
final class MockImage {

  static final byte[] PNG =
      Base64.getDecoder()
          .decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=");

  private MockImage() {}
}
