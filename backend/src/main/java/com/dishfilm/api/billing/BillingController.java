package com.dishfilm.api.billing;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.config.DishfilmProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/billing")
public class BillingController {

  private final BillingService billing;
  private final DishfilmProperties props;

  public BillingController(BillingService billing, DishfilmProperties props) {
    this.billing = billing;
    this.props = props;
  }

  public record Status(String plan, String planExpiresAt, String provider) {}

  public record VerifyRequest(@NotBlank String platform, @NotBlank String receipt) {}

  public record DevGrantRequest(@Min(1) @Max(365) int days) {}

  @GetMapping("/status")
  public Status status(@RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    return new Status(user.effectivePlan(), user.planExpiresAt(), props.billing().provider());
  }

  /** Receipt verification endpoint. Returns 501 until App Store / Google Play verification is implemented. */
  @PostMapping("/verify")
  public ResponseEntity<Void> verify(@Valid @RequestBody VerifyRequest body) {
    throw new ApiException(
        HttpStatus.NOT_IMPLEMENTED,
        "billing_not_configured",
        "Store receipt verification is not configured yet");
  }

  /** Local development only: grants Pro without a store. Disabled unless BILLING_DEV_GRANT=true. */
  @PostMapping("/dev-grant")
  public ResponseEntity<Void> devGrant(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody DevGrantRequest body) {
    if (!props.billing().devGrantEnabled()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Route not found");
    }
    billing.grantPro(user.id(), body.days());
    return ResponseEntity.noContent().build();
  }
}
