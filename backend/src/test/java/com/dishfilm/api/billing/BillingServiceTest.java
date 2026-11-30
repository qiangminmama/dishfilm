package com.dishfilm.api.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.dishfilm.api.TestDatabase;
import com.dishfilm.api.TestProperties;
import com.dishfilm.api.billing.AppleStoreVerifier.Transaction;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class BillingServiceTest {

  private TestDatabase database;
  private BillingService billing;

  @BeforeEach
  void setUp() throws Exception {
    database = new TestDatabase();
    billing =
        new BillingService(
            database.jdbc,
            TestProperties.billing(
                "com.dishfilm.app", "/tmp/root.pem", false, List.of("com.dishfilm.pro.monthly")));
    insertUser("usr_1");
    insertUser("usr_2");
  }

  @AfterEach
  void tearDown() throws Exception {
    database.close();
  }

  @Test
  void appAccountTokenIsAStableUuidPerUser() {
    String token = BillingService.appAccountToken("usr_1");

    assertThat(token).isEqualTo(BillingService.appAccountToken("usr_1"));
    assertThat(token).isNotEqualTo(BillingService.appAccountToken("usr_2"));
    assertThat(UUID.fromString(token)).isNotNull();
  }

  @Test
  void aVerifiedTransactionGrantsProUntilItsExpiry() {
    Instant expiry = Instant.now().plusSeconds(86_400);

    billing.recordTransaction("usr_1", transaction("tx-1", "otx-1", expiry));

    BillingService.PlanState state = billing.planState("usr_1");
    assertThat(state.plan()).isEqualTo("pro");
    assertThat(state.planExpiresAt()).isEqualTo(Ids.format(expiry));
  }

  @Test
  void anExpiredTransactionWithStoreHistoryKeepsTheUserFree() {
    billing.recordTransaction(
        "usr_1", transaction("tx-1", "otx-1", Instant.now().minusSeconds(60)));

    BillingService.PlanState state = billing.planState("usr_1");
    assertThat(state.plan()).isEqualTo("free");
    assertThat(state.planExpiresAt()).isNull();
  }

  @Test
  void anotherAccountCannotClaimTheSameSubscription() {
    billing.recordTransaction(
        "usr_1", transaction("tx-1", "otx-1", Instant.now().plusSeconds(86_400)));

    ApiException error =
        catchThrowableOfType(
            () ->
                billing.recordTransaction(
                    "usr_2", transaction("tx-2", "otx-1", Instant.now().plusSeconds(86_400))),
            ApiException.class);

    assertThat(error).isNotNull();
    assertThat(error.code()).isEqualTo("subscription_owned_by_other_account");
    assertThat(billing.planState("usr_2").plan()).isEqualTo("free");
  }

  @Test
  void aServerNotificationUpdatesTheOwnerAndUnknownSubscriptionsAreIgnored() {
    billing.recordTransaction(
        "usr_1", transaction("tx-1", "otx-1", Instant.now().plusSeconds(60)));

    Instant renewed = Instant.now().plusSeconds(172_800);
    boolean applied = billing.applyNotification(transaction("tx-2", "otx-1", renewed));
    boolean unknown = billing.applyNotification(transaction("tx-3", "otx-unknown", renewed));

    assertThat(applied).isTrue();
    assertThat(unknown).isFalse();
    assertThat(billing.planState("usr_1").planExpiresAt()).isEqualTo(Ids.format(renewed));
  }

  @Test
  void aRevokedSubscriptionDoesNotKeepPro() {
    billing.recordTransaction(
        "usr_1", transaction("tx-1", "otx-1", Instant.now().plusSeconds(86_400)));
    Transaction revoked =
        new Transaction(
            "tx-1",
            "otx-1",
            "com.dishfilm.pro.monthly",
            "Production",
            Instant.now().plusSeconds(86_400),
            Instant.now().minusSeconds(1),
            BillingService.appAccountToken("usr_1"));

    billing.applyNotification(revoked);

    assertThat(billing.planState("usr_1").plan()).isEqualTo("free");
  }

  private void insertUser(String id) {
    database.jdbc.update(
        "INSERT INTO users (id, plan, created_at) VALUES (?, 'free', ?)", id, Ids.now());
  }

  private static Transaction transaction(String transactionId, String originalId, Instant expiry) {
    return new Transaction(
        transactionId,
        originalId,
        "com.dishfilm.pro.monthly",
        "Production",
        expiry,
        null,
        BillingService.appAccountToken("usr_1"));
  }
}
