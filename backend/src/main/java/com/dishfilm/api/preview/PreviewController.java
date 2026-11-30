package com.dishfilm.api.preview;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/previews")
public class PreviewController {

  private final PreviewService previews;

  public PreviewController(PreviewService previews) {
    this.previews = previews;
  }

  public record SavedRequest(@NotNull Boolean saved) {}

  /** Starts an asynchronous preview. Returns 202; poll GET /v1/previews/{id} for progress. */
  @PostMapping
  public ResponseEntity<PreviewView> create(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody PreviewRequest body) {
    PreviewView view = previews.create(user, body);
    return ResponseEntity.status(HttpStatus.ACCEPTED)
        .location(URI.create("/v1/previews/" + view.id()))
        .body(view);
  }

  @GetMapping
  public Map<String, Object> list(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @RequestParam(defaultValue = "false") boolean saved) {
    return Map.of("items", previews.list(user, saved));
  }

  @GetMapping("/{id}")
  public PreviewView get(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    return previews.get(user, id);
  }

  @PostMapping("/{id}/cancel")
  public PreviewView cancel(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    return previews.cancel(user, id);
  }

  @PutMapping("/{id}/saved")
  public PreviewView setSaved(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @PathVariable String id,
      @Valid @RequestBody SavedRequest body) {
    return previews.setSaved(user, id, body.saved());
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> delete(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    previews.delete(user, id);
    return ResponseEntity.noContent().build();
  }
}
