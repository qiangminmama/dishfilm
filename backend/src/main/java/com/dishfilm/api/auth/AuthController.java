package com.dishfilm.api.auth;

import com.dishfilm.api.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/auth")
public class AuthController {

  private final AuthService auth;

  public AuthController(AuthService auth) {
    this.auth = auth;
  }

  /** Creates an anonymous user and returns a bearer token. Keep the token in secure storage on the device. */
  @PostMapping("/anonymous")
  public ResponseEntity<Map<String, String>> anonymous() {
    AuthService.NewSession session = auth.createAnonymousUser();
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(Map.of("token", session.token(), "userId", session.userId()));
  }

  @DeleteMapping("/session")
  public ResponseEntity<Void> logout(HttpServletRequest request) {
    // The interceptor has already checked that the header is a valid bearer token.
    String token = request.getHeader("Authorization").substring("Bearer ".length());
    auth.deleteSession(token);
    return ResponseEntity.noContent().build();
  }

  public record RecoveryCodeResponse(String code, String createdAt) {}

  public record RecoverRequest(@NotBlank String code) {}

  public record RecoverResponse(String token, String userId, String recoveryCode) {}

  /** Generates (or rotates) a recovery code for the signed-in user. Shown once, then only its hash is kept. */
  @PostMapping("/recovery")
  public RecoveryCodeResponse createRecoveryCode(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user) {
    AuthService.RecoveryCode code = auth.createRecoveryCode(user.id());
    return new RecoveryCodeResponse(code.code(), code.createdAt());
  }

  /**
   * Public: signs in on a new device with a recovery code. The code is single-use, so a new one is
   * generated and returned for the next device or for safekeeping.
   */
  @PostMapping("/recover")
  public RecoverResponse recover(@Valid @RequestBody RecoverRequest body) {
    AuthService.NewSession session =
        auth.recover(body.code())
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "invalid_recovery_code",
                        "Recovery code is invalid or has already been used"));
    AuthService.RecoveryCode next = auth.createRecoveryCode(session.userId());
    return new RecoverResponse(session.token(), session.userId(), next.code());
  }
}
