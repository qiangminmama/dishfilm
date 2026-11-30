package com.dishfilm.api.storyboard;

import com.dishfilm.api.common.ArkHttp;
import com.dishfilm.api.config.DishfilmProperties;
import com.dishfilm.api.video.ProviderException;
import com.dishfilm.api.video.ReferenceImage;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Generates one reference still per scene with a Volcano Ark Seedream image model
 * (ARK_IMAGE_MODEL). The stills are passed to the video model as reference_image inputs.
 *
 * <p>Request fields follow the Ark image-generation docs (model, prompt, size, response_format,
 * n). The response shape, data[].url, is confirmed. Verify the request fields against the
 * current docs before enabling IMAGE_PROVIDER=ark.
 */
@Component
public class ReferenceImageGenerator {

  private static final String STYLE_SUFFIX = " Vertical 9:16 framing. No text, no watermark, no people's faces.";

  private final DishfilmProperties props;
  private final ArkHttp ark;

  public ReferenceImageGenerator(DishfilmProperties props, ArkHttp ark) {
    this.props = props;
    this.ark = ark;
  }

  /** Returns one image per scene, in scene order. Throws ProviderException if any scene fails. */
  public List<ReferenceImage> generate(ProductionPlan plan) {
    DishfilmProperties.Images cfg = props.images();
    List<ReferenceImage> out = new ArrayList<>();
    if (cfg.provider().equals("mock")) {
      for (int i = 0; i < plan.scenes().size(); i++) {
        out.add(new ReferenceImage("image/png", MockImage.PNG));
      }
      return out;
    }
    for (ProductionPlan.Scene scene : plan.scenes()) {
      Map<String, Object> body = new LinkedHashMap<>();
      body.put("model", cfg.model());
      body.put("prompt", scene.referenceImagePrompt() + STYLE_SUFFIX + " " + plan.styleNotes());
      body.put("size", cfg.size());
      body.put("response_format", "url");
      body.put("n", 1);
      body.put("watermark", false);

      JsonNode root =
          ark.postJson(
              ArkHttp.url(cfg.baseUrl(), "/images/generations"),
              cfg.apiKey(),
              body,
              Duration.ofMillis(cfg.timeoutMs()));
      String url = root.path("data").path(0).path("url").asText("");
      if (url.isEmpty()) {
        throw new ProviderException("Image model returned no image for scene " + scene.index());
      }
      ArkHttp.Download file = ark.download(url, Duration.ofMillis(cfg.timeoutMs()));
      out.add(new ReferenceImage(file.contentType(), file.bytes()));
    }
    return out;
  }
}
