package com.dishfilm.api.auth;

import com.dishfilm.api.common.Ids;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Anonymous device accounts. Tokens are random 256-bit values; only their SHA-256 hash is stored. */
@Service
public class AuthService {

  private static final SecureRandom RANDOM = new SecureRandom();
  // No 0/O/1/I, so a recovery code can be read aloud or typed from a screenshot.
  private static final char[] RECOVERY_ALPHABET =
      "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
  private static final int RECOVERY_CODE_LENGTH = 16;

  private final JdbcTemplate jdbc;

  public AuthService(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public record NewSession(String userId, String token) {}

  /** A freshly generated recovery code. Only this response ever holds the plaintext code. */
  public record RecoveryCode(String code, String createdAt) {}

  public NewSession createAnonymousUser() {
    String userId = Ids.newId("usr");
    String token = newToken();
    String now = Ids.now();
    jdbc.update("INSERT INTO users (id, plan, created_at) VALUES (?, 'free', ?)", userId, now);
    jdbc.update(
        "INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)",
        hash(token),
        userId,
        now);
    return new NewSession(userId, token);
  }

  public Optional<CurrentUser> findByToken(String token) {
    List<CurrentUser> rows =
        jdbc.query(
            """
            SELECT u.id, u.plan, u.plan_expires_at
              FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ?
            """,
            (rs, rowNum) ->
                new CurrentUser(
                    rs.getString("id"), rs.getString("plan"), rs.getString("plan_expires_at")),
            hash(token));
    return rows.stream().findFirst();
  }

  public void deleteSession(String token) {
    jdbc.update("DELETE FROM sessions WHERE token_hash = ?", hash(token));
  }

  /**
   * Replaces the caller's recovery code with a new one. The code is shown once; only its hash is stored.
   */
  public RecoveryCode createRecoveryCode(String userId) {
    byte[] bytes = new byte[RECOVERY_CODE_LENGTH];
    RANDOM.nextBytes(bytes);
    StringBuilder raw = new StringBuilder(RECOVERY_CODE_LENGTH);
    for (byte b : bytes) {
      raw.append(RECOVERY_ALPHABET[(b & 0xff) & 31]);
    }
    String code = formatRecoveryCode(raw.toString());
    String now = Ids.now();
    jdbc.update("DELETE FROM recovery_codes WHERE user_id = ?", userId);
    jdbc.update(
        "INSERT INTO recovery_codes (code_hash, user_id, created_at) VALUES (?, ?, ?)",
        hash(normalizeRecoveryCode(code)),
        userId,
        now);
    return new RecoveryCode(code, now);
  }

  /**
   * Signs in with a one-time recovery code and returns a new session for the same user. The code is
   * marked used, so it cannot be replayed. Empty when the code is malformed, unknown, or already used.
   */
  public Optional<NewSession> recover(String code) {
    String normalized = normalizeRecoveryCode(code);
    if (normalized.length() != RECOVERY_CODE_LENGTH) {
      return Optional.empty();
    }
    String codeHash = hash(normalized);
    List<String> owners =
        jdbc.queryForList(
            "SELECT user_id FROM recovery_codes WHERE code_hash = ? AND used_at IS NULL",
            String.class,
            codeHash);
    if (owners.isEmpty()) {
      return Optional.empty();
    }
    String userId = owners.get(0);
    String now = Ids.now();
    // Claim the code atomically: two devices racing with the same code must not both get a session.
    int claimed =
        jdbc.update(
            "UPDATE recovery_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL",
            now,
            codeHash);
    if (claimed == 0) {
      return Optional.empty();
    }

    String token = newToken();
    jdbc.update(
        "INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)",
        hash(token),
        userId,
        now);
    return Optional.of(new NewSession(userId, token));
  }

  static String normalizeRecoveryCode(String code) {
    return code == null ? "" : code.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
  }

  static String formatRecoveryCode(String raw) {
    return raw.substring(0, 4)
        + "-"
        + raw.substring(4, 8)
        + "-"
        + raw.substring(8, 12)
        + "-"
        + raw.substring(12, 16);
  }

  static String newToken() {
    byte[] bytes = new byte[32];
    RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  static String hash(String token) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      return HexFormat.of().formatHex(digest.digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
