package com.dishfilm.api.billing;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.billing.AppleStoreVerifier.Transaction;
import com.dishfilm.api.billing.BillingService.PlanState;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.config.DishfilmProperties;
import com.fasterxml.jackson.databind.JsonNode;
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
  private final AppleStoreVerifier apple;
  private final DishfilmProperties props;

  public BillingController(
      BillingService billing, AppleStoreVerifier apple, DishfilmProperties props) {
    this.billing = billing;
    this.apple = apple;
    this.props = props;
  }

  /** appAccountToken is what the iOS app must pass to StoreKit when purchasing. */
  public record Status(String plan, String planExpiresAt, String provider, String appAccountToken) {}

  public record VerifyRequest(@NotBlank String platform, @NotBlank String signedTransactionInfo) {}

  public record NotificationRequest(@NotBlank String signedPayload) {}

  public record DevGrantRequest(@Min(1) @Max(365) int days) {}

  @GetMapping("/status")
  public Status status(@RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    return statusFor(user.id());
  }

  /**
   * Verifies an iOS StoreKit 2 transaction (JWS from Transaction.jwsRepresentation) and grants Pro
   * until its expiry date. Returns 503 until APPLE_BUNDLE_ID and APPLE_ROOT_CERT_PATH are set.
   */
  @PostMapping("/verify")
  public Status verify(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user,
      @Valid @RequestBody VerifyRequest body) {
    if (!"ios".equals(body.platform())) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "unsupported_platform", "Only iOS purchases are supported right now");
    }
    Transaction transaction = apple.verifyTransaction(body.signedTransactionInfo());
    // The token normally proves the purchase belongs to this account. It is also allowed to differ
    // when no account has claimed the subscription yet: that is the reinstall / Restore Purchases
    // case, where the device has a fresh anonymous account. A subscription already claimed by
    // another account stays locked to it (recordTransaction re-checks this too).
    if (!BillingService.appAccountToken(user.id()).equals(transaction.appAccountToken())
        && billing.ownedByOther(user.id(), transaction.originalTransactionId())) {
      throw new ApiException(
          HttpStatus.FORBIDDEN, "app_account_mismatch", "This purchase was not made by this account");
    }
    billing.recordTransaction(user.id(), transaction);
    return statusFor(user.id());
  }

  /**
   * App Store Server Notifications V2 endpoint (set as the production and sandbox URL in App Store Connect).
   * Apple authenticates by signature, not by bearer token, so this path is public.
   */
  @PostMapping("/apple/notifications")
  public ResponseEntity<Void> appleNotification(@Valid @RequestBody NotificationRequest body) {
    JsonNode envelope = apple.verifyNotification(body.signedPayload());
    JsonNode data = envelope.path("data");
    if (!apple.bundleId().equals(data.path("bundleId").asText(""))) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_receipt", "Notification is for another app");
    }
    String transactionJws = data.path("signedTransactionInfo").asText("");
    if (!transactionJws.isBlank()) {
      billing.applyNotification(apple.verifyTransaction(transactionJws));
    }
    return ResponseEntity.ok().build();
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

  private Status statusFor(String userId) {
    PlanState state = billing.planState(userId);
    boolean pro =
        "pro".equals(state.plan())
            && (state.planExpiresAt() == null || state.planExpiresAt().compareTo(Ids.now()) > 0);
    return new Status(
        pro ? "pro" : "free",
        pro ? state.planExpiresAt() : null,
        props.billing().provider(),
        BillingService.appAccountToken(userId));
  }
}
