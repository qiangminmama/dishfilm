package com.dishfilm.api.storyboard;

import java.util.List;

/**
 * Structured production brief produced by the LLM planner. It is validated before use and then
 * turned into reference-image prompts and one video prompt.
 *
 * @param videoPrompt   full text prompt for the video model (9:16, about 10 seconds)
 * @param scenes        ordered shots, 3 to 6
 * @param styleNotes    shared look: lighting, palette, camera, host style
 */
public record ProductionPlan(String videoPrompt, List<Scene> scenes, String styleNotes) {

  /**
   * One shot. referenceImagePrompt is used to generate a still that anchors the video model's
   * look for this shot. overlayText is for the app to show, not for the video model to draw.
   */
  public record Scene(
      int index,
      String title,
      String action,
      String referenceImagePrompt,
      int durationSec,
      String overlayText) {}
}
