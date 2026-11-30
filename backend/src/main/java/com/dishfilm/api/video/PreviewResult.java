package com.dishfilm.api.video;

import java.util.List;

/** What a finished preview contains. videoUrl is null for the demo provider. */
public record PreviewResult(List<StoryFrame> storyboard, String videoUrl, String note) {

  public record StoryFrame(int index, String caption, String detail, int durationSec) {}
}
