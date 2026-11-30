package com.dishfilm.api.recognition;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.preview.PreviewView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/recognitions")
public class RecognitionController {

  private final RecognitionService recognition;

  public RecognitionController(RecognitionService recognition) {
    this.recognition = recognition;
  }

  public record CreateRequest(@NotBlank String uploadId) {}

  public record ConfirmBody(
      @Size(max = 70) String name,
      @Size(max = 30) List<@NotBlank @Size(max = 50) String> ingredientNames,
      @Min(1) @Max(12) int servings,
      @NotBlank String unit,
      @NotBlank String kitchen,
      @NotBlank String host,
      @NotBlank String voice) {}

  /**
   * Analyses an uploaded photo. Returns 201 even when recognition fails: check "status" ("succeeded" or "failed").
   * The call is synchronous and can take several seconds.
   */
  @PostMapping
  public ResponseEntity<RecognitionService.RecognitionView> create(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody CreateRequest body) {
    RecognitionService.RecognitionView view = recognition.recognize(user, body.uploadId());
    return ResponseEntity.status(HttpStatus.CREATED)
        .location(URI.create("/v1/recognitions/" + view.id()))
        .body(view);
  }

  @GetMapping("/{id}")
  public RecognitionService.RecognitionView get(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    return recognition.get(user, id);
  }

  /** Starts a video preview from a recognised dish, with servings and optional renames. */
  @PostMapping("/{id}/preview")
  public ResponseEntity<PreviewView> preview(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @PathVariable String id,
      @Valid @RequestBody ConfirmBody body) {
    PreviewView view =
        recognition.confirm(
            user,
            id,
            new RecognitionService.ConfirmRequest(
                body.name(),
                body.ingredientNames(),
                body.servings(),
                body.unit(),
                body.kitchen(),
                body.host(),
                body.voice()));
    return ResponseEntity.status(HttpStatus.ACCEPTED)
        .location(URI.create("/v1/previews/" + view.id()))
        .body(view);
  }
}
