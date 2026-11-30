package com.dishfilm.api.recognition;

/** A vision model that looks at a food photo. Implementations return the model's raw text. */
public interface RecognitionProvider {

  /** Returns text that should contain one JSON object. The caller validates it. */
  String analyze(byte[] image, String mime);
}
