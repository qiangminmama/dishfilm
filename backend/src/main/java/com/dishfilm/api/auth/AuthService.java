package com.dishfilm.api.auth;

import com.dishfilm.api.common.Ids;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Anonymous device accounts. Tokens are random 256-bit values; only their SHA-256 hash is stored. */
@Service
public class AuthService {

  private static final SecureRandom RANDOM = new SecureRandom();
  private final JdbcTemplate jdbc;

  public AuthService(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public record NewSession(String userId, String token) {}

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
