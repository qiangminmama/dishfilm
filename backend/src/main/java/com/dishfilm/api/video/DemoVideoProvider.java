package com.dishfilm.api.video;

import com.dishfilm.api.recipe.RecipeCatalog;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** No AI service: returns a storyboard built from the recipe steps. Default for local development. */
@Component("demo")
public class DemoVideoProvider implements VideoProvider {

  @Override
  public Submission submit(GenerationRequest request) {
    List<PreviewResult.StoryFrame> frames = new ArrayList<>();
    List<RecipeCatalog.Step> steps = request.recipe().steps();
    for (int i = 0; i < steps.size(); i++) {
      RecipeCatalog.Step step = steps.get(i);
      frames.add(new PreviewResult.StoryFrame(i + 1, step.title(), step.text(), 4));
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
