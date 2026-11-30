package com.dishfilm.api.account;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.billing.BillingService;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.recognition.RecognitionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1")
public class AccountController {

  private final BillingService billing;
  private final RecognitionService recognition;
  private final AccountService accounts;

  public AccountController(
      BillingService billing, RecognitionService recognition, AccountService accounts) {
    this.billing = billing;
    this.recognition = recognition;
    this.accounts = accounts;
  }

  public record Usage(String period, int used, int limit) {}

  public record Me(String userId, String plan, String planExpiresAt, Usage previews, Usage recognitions) {}

  @GetMapping("/me")
  public Me me(@RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    String period = Ids.periodOf(Ids.now());
    return new Me(
        user.id(),
        user.effectivePlan(),
        user.planExpiresAt(),
        new Usage(period, billing.usedInPeriod(user.id(), period), billing.monthlyLimit(user)),
        new Usage(period, recognition.usedThisMonth(user.id()), recognition.monthlyLimit(user)));
  }

  /**
   * App Store requirement: users can delete their account from inside the app. Deletes every row and
   * file owned by the user and invalidates all sessions (including the caller's token).
   */
  @DeleteMapping("/me")
  public ResponseEntity<Void> deleteAccount(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    accounts.deleteAccount(user.id());
    return ResponseEntity.noContent().build();
  }
}
