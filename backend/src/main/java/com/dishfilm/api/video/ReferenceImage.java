package com.dishfilm.api.video;

/** An image sent to the video model as a reference: either the user's photo or a generated still. */
public record ReferenceImage(String mime, byte[] bytes) {}
