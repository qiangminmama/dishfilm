package com.dishfilm.api.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.dishfilm.api.TestDatabase;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AuthServiceTest {

  private TestDatabase database;
  private AuthService auth;

  @BeforeEach
  void setUp() throws Exception {
    database = new TestDatabase();
    auth = new AuthService(database.jdbc);
  }

  @AfterEach
  void tearDown() throws Exception {
    database.close();
  }

  @Test
  void aRecoveryCodeCreatesANewSessionForTheSameUser() {
    AuthService.NewSession first = auth.createAnonymousUser();
    AuthService.RecoveryCode code = auth.createRecoveryCode(first.userId());

    Optional<AuthService.NewSession> restored = auth.recover(code.code());

    assertThat(restored).isPresent();
    assertThat(restored.get().userId()).isEqualTo(first.userId());
    assertThat(restored.get().token()).isNotEqualTo(first.token());
    assertThat(auth.findByToken(restored.get().token())).isPresent();
  }

  @Test
  void recoveryCodesAreCaseAndDashInsensitive() {
    AuthService.NewSession first = auth.createAnonymousUser();
    AuthService.RecoveryCode code = auth.createRecoveryCode(first.userId());
    String messy = " " + code.code().replace("-", " ").toLowerCase();

    assertThat(auth.recover(messy)).isPresent();
  }

  @Test
  void aRecoveryCodeCanOnlyBeUsedOnce() {
    AuthService.NewSession first = auth.createAnonymousUser();
    AuthService.RecoveryCode code = auth.createRecoveryCode(first.userId());

    assertThat(auth.recover(code.code())).isPresent();
    assertThat(auth.recover(code.code())).isEmpty();
  }

  @Test
  void generatingANewCodeInvalidatesTheOldOne() {
    AuthService.NewSession first = auth.createAnonymousUser();
    AuthService.RecoveryCode oldCode = auth.createRecoveryCode(first.userId());
    AuthService.RecoveryCode newCode = auth.createRecoveryCode(first.userId());

    assertThat(auth.recover(oldCode.code())).isEmpty();
    assertThat(auth.recover(newCode.code())).isPresent();
  }

  @Test
  void unknownAndMalformedCodesAreRejected() {
    assertThat(auth.recover(null)).isEmpty();
    assertThat(auth.recover("")).isEmpty();
    assertThat(auth.recover("too-short")).isEmpty();
    assertThat(auth.recover("AAAA-BBBB-CCCC-DDDD")).isEmpty();
  }
}
