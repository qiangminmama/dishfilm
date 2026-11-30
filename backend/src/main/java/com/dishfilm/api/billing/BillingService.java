package com.dishfilm.api.billing;

import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.billing.AppleStoreVerifier.Transaction;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.config.DishfilmProperties;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Quota and plan rules. A user's Pro plan comes only from verified store transactions (or the local dev grant).
 * The client never sends a plan value that the server trusts.
 */
@Service
public class BillingService {

  /** The plan a user currently has, as stored and checked against the clock. */
  public record PlanState(String plan, String planExpiresAt) {}

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;

  public BillingService(JdbcTemplate jdbc, DishfilmProperties props) {
    this.jdbc = jdbc;
    this.props = props;
  }

  /**
   * The appAccountToken the iOS app must pass to StoreKit when buying, so Apple records which
   * account the purchase belongs to. Derived from the user id, so the server can recompute it.
   */
  public static String appAccountToken(String userId) {
    return UUID.nameUUIDFromBytes(("dishfilm:" + userId).getBytes(StandardCharsets.UTF_8)).toString();
  }

  public PlanState planState(String userId) {
    List<PlanState> rows =
        jdbc.query(
            "SELECT plan, plan_expires_at FROM users WHERE id = ?",
            (rs, n) -> new PlanState(rs.getString(1), rs.getString(2)),
            userId);
    return rows.isEmpty() ? new PlanState("free", null) : rows.get(0);
  }

  /** Stores a transaction Apple has signed for this user, then recomputes the plan. */
  public void recordTransaction(String userId, Transaction transaction) {
    assertNotOwnedByOther(userId, transaction.originalTransactionId());
    upsertTransaction(userId, transaction);
    refreshPlan(userId);
  }

  /**
   * Applies a server notification (renewal, expiry, refund, revoke). Unknown subscriptions are ignored:
   * the app verifies every purchase itself, so the row already exists for real users.
   */
  public boolean applyNotification(Transaction transaction) {
    List<String> owners =
        jdbc.queryForList(
            "SELECT user_id FROM subscriptions WHERE original_transaction_id = ? LIMIT 1",
            String.class,
            transaction.originalTransactionId());
    if (owners.isEmpty()) {
      return false;
    }
    upsertTransaction(owners.get(0), transaction);
    refreshPlan(owners.get(0));
    return true;
  }

  /**
   * Pro while an unrevoked subscription runs past now. A user with no store history keeps whatever plan
   * they have (so a local dev grant is not wiped); a user with store history who has no active
   * subscription goes back to Free.
   */
  private void refreshPlan(String userId) {
    String latestExpiry =
        jdbc.queryForObject(
            "SELECT MAX(expires_at) FROM subscriptions"
                + " WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?",
            String.class,
            userId,
            Ids.now());
    if (latestExpiry != null) {
      jdbc.update(
          "UPDATE users SET plan = 'pro', plan_expires_at = ? WHERE id = ?", latestExpiry, userId);
      return;
    }
    Integer history =
        jdbc.queryForObject(
            "SELECT COUNT(*) FROM subscriptions WHERE user_id = ?", Integer.class, userId);
    if (history != null && history > 0) {
      jdbc.update("UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = ?", userId);
    }
  }

  /** True when another DishFilm account already claimed this App Store subscription. */
  public boolean ownedByOther(String userId, String originalTransactionId) {
    Integer others =
        jdbc.queryForObject(
            "SELECT COUNT(*) FROM subscriptions WHERE original_transaction_id = ? AND user_id <> ?",
            Integer.class,
            originalTransactionId,
            userId);
    return others != null && others > 0;
  }

  private void assertNotOwnedByOther(String userId, String originalTransactionId) {
    if (ownedByOther(userId, originalTransactionId)) {
      throw new ApiException(
          HttpStatus.CONFLICT,
          "subscription_owned_by_other_account",
          "This subscription is already linked to another account");
    }
  }

  /** Stores or refreshes one transaction. An existing transaction id can only be refreshed by the same account. */
  private void upsertTransaction(String userId, Transaction t) {
    String owner =
        jdbc.query(
            "SELECT user_id FROM subscriptions WHERE transaction_id = ?",
            (rs, n) -> rs.getString(1),
            t.transactionId()).stream().findFirst().orElse(null);
    if (owner != null && !owner.equals(userId)) {
      throw new ApiException(
          HttpStatus.CONFLICT,
          "subscription_owned_by_other_account",
          "This subscription is already linked to another account");
    }
    String now = Ids.now();
    jdbc.update(
        "INSERT INTO subscriptions (transaction_id, original_transaction_id, user_id, product_id,"
            + " environment, expires_at, revoked_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            + " ON CONFLICT(transaction_id) DO UPDATE SET original_transaction_id = excluded.original_transaction_id,"
            + " product_id = excluded.product_id, environment = excluded.environment,"
            + " expires_at = excluded.expires_at, revoked_at = excluded.revoked_at,"
            + " updated_at = excluded.updated_at",
        t.transactionId(),
        t.originalTransactionId(),
        userId,
        t.productId(),
        t.environment(),
        Ids.format(t.expiresAt()),
        t.revokedAt() == null ? null : Ids.format(t.revokedAt()),
        now);
  }

  public int monthlyLimit(CurrentUser user) {
    return user.isPro() ? props.quota().proMonthlyPreviews() : props.quota().freeMonthlyPreviews();
  }

  public int usedInPeriod(String userId, String period) {
    List<Integer> rows =
        jdbc.query(
            "SELECT previews FROM usage WHERE user_id = ? AND period = ?",
            (rs, n) -> rs.getInt(1),
            userId,
            period);
    return rows.isEmpty() ? 0 : rows.get(0);
  }

  /** Gives back one preview from the month it was charged in. Used when a job fails or is cancelled before it starts. */
  public void refundPreview(String userId, String createdAt) {
    jdbc.update(
        "UPDATE usage SET previews = MAX(previews - 1, 0) WHERE user_id = ? AND period = ?",
        userId,
        Ids.periodOf(createdAt));
  }

  public void grantPro(String userId, int days) {
    String expires = Ids.format(Instant.now().plus(Duration.ofDays(days)));
    jdbc.update("UPDATE users SET plan = 'pro', plan_expires_at = ? WHERE id = ?", expires, userId);
  }
}
