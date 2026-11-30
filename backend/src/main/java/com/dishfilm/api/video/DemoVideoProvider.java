package com.dishfilm.api.video;

import com.dishfilm.api.storyboard.ProductionPlan;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * No AI video service. Returns the storyboard from the production plan so the app can show the
 * planned shots. Default for local development.
 */
@Component("demo")
public class DemoVideoProvider implements VideoProvider {

  @Override
  public Submission submit(GenerationRequest request) {
    List<PreviewResult.StoryFrame> frames = new ArrayList<>();
    for (ProductionPlan.Scene scene : request.plan().scenes()) {
      frames.add(
          new PreviewResult.StoryFrame(
              scene.index(), scene.title(), scene.overlayText(), scene.durationSec()));
    }
    return Submission.done(
        new PreviewResult(frames, null, "Demo storyboard. No AI video was generated."));
  }

  @Override
  public PollResult poll(String providerTaskId) {
    // Demo previews finish during submit(), so there is never a remote task to poll.
    return PollResult.failed("Demo previews have no remote task");
  }
}
