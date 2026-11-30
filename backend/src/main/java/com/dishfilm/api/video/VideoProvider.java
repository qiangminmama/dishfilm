package com.dishfilm.api.video;

/**
 * A video backend. submit() either returns a finished result right away (demo) or a remote task id
 * that the worker polls with poll() until it finishes (Seedance).
 */
public interface VideoProvider {

  Submission submit(GenerationRequest request);

  PollResult poll(String providerTaskId);
}
