package com.dishfilm.api.billing;

import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.config.DishfilmProperties;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Quota and plan rules. Store receipt verification is intentionally not implemented yet:
 * entitlements must come from a verified App Store / Google Play receipt, never from the client.
 */
@Service
public class BillingService {

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;

  public BillingService(JdbcTemplate jdbc, DishfilmProperties props) {
    this.jdbc = jdbc;
    this.props = props;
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
