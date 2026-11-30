package com.dishfilm.api.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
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
}
