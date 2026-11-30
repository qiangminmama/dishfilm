package com.dishfilm.api.fridge;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Fridge inventory. Typical flow: POST /v1/fridge/scans (photo already uploaded) → review the
 * suggested items → POST /v1/fridge/items to save them → GET /v1/fridge/items to see how long
 * each has been there → POST /v1/fridge/ideas for dishes.
 */
@RestController
@RequestMapping("/v1/fridge")
public class FridgeController {

  private final FridgeService fridge;

  public FridgeController(FridgeService fridge) {
    this.fridge = fridge;
  }

  public record ScanRequest(@NotBlank String uploadId) {}

  public record ConfirmItemBody(
      @NotBlank @Size(max = 50) String name,
      @NotBlank String category,
      @Size(max = 30) String quantity) {}

  public record ConfirmBody(
      String scanId,
      @NotEmpty @Size(max = 40) List<@Valid ConfirmItemBody> items) {}

  /** Reads a fridge photo. Returns 201 even when the read fails: check "status". */
  @PostMapping("/scans")
  public ResponseEntity<FridgeService.ScanView> scan(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody ScanRequest body) {
    FridgeService.ScanView view = fridge.scan(user, body.uploadId());
    return ResponseEntity.status(HttpStatus.CREATED)
        .location(URI.create("/v1/fridge/scans/" + view.id()))
        .body(view);
  }

  @GetMapping("/scans/{id}")
  public FridgeService.ScanView getScan(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    return fridge.getScan(user, id);
  }

  /** Saves the items the user confirmed. Each item's shelf-life date is set here. */
  @PostMapping("/items")
  public ResponseEntity<List<FridgeService.ItemView>> confirm(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody ConfirmBody body) {
    List<FridgeService.ConfirmItem> items =
        body.items().stream()
            .map(i -> new FridgeService.ConfirmItem(i.name(), i.category(), i.quantity()))
            .toList();
    return ResponseEntity.status(HttpStatus.CREATED).body(fridge.confirm(user, body.scanId(), items));
  }

  /** Items still in the fridge, soonest to expire first. Includes days in fridge. */
  @GetMapping("/items")
  public List<FridgeService.ItemView> items(@RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    return fridge.listItems(user);
  }

  /** Marks an item as used up or thrown away. The row is kept. */
  @DeleteMapping("/items/{id}")
  public ResponseEntity<Void> markUsed(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, @PathVariable String id) {
    fridge.markUsed(user, id);
    return ResponseEntity.noContent().build();
  }

  /** Dish ideas that use the items currently in the fridge. Items nearest expiry are prioritised. */
  @PostMapping("/ideas")
  public FridgeModels.RecipeIdeas ideas(@RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    return fridge.suggestDishes(user);
  }
}
