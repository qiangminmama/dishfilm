package com.dishfilm.api.video;

/** A failure that is final for this preview. Its message may be shown to the user. */
public class ProviderException extends RuntimeException {

  public ProviderException(String message) {
    super(message);
  }
}
