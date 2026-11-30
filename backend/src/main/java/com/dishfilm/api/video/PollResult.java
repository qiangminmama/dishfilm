package com.dishfilm.api.video;

public record PollResult(Status status, PreviewResult result, String error) {

  public enum Status {
    RUNNING,
    SUCCEEDED,
    FAILED
  }

  public static PollResult running() {
    return new PollResult(Status.RUNNING, null, null);
  }

  public static PollResult succeeded(PreviewResult result) {
    return new PollResult(Status.SUCCEEDED, result, null);
  }

  public static PollResult failed(String error) {
    return new PollResult(Status.FAILED, null, error);
  }
}
