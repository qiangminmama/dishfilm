package com.dishfilm.api.video;

public record Submission(String taskId, PreviewResult result) {

  public static Submission pending(String taskId) {
    return new Submission(taskId, null);
  }

  public static Submission done(PreviewResult result) {
    return new Submission(null, result);
  }
}
