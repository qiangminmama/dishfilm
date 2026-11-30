package com.dishfilm.api.auth;

import com.dishfilm.api.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuthInterceptor implements HandlerInterceptor {

  public static final String ATTRIBUTE = "dishfilm.currentUser";
  private static final Pattern BEARER = Pattern.compile("^Bearer ([A-Za-z0-9_-]{32,})$");

  private final AuthService auth;

  public AuthInterceptor(AuthService auth) {
    this.auth = auth;
  }

  @Override
  public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
    String header = request.getHeader("Authorization");
    Matcher matcher = BEARER.matcher(header == null ? "" : header);
    if (!matcher.matches()) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Missing or malformed bearer token");
    }
    CurrentUser user =
        auth.findByToken(matcher.group(1))
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.UNAUTHORIZED, "unauthorized", "Session is invalid or was deleted"));
    request.setAttribute(ATTRIBUTE, user);
    return true;
  }
}
