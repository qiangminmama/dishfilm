package com.dishfilm.api.config;

import com.dishfilm.api.auth.AuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

  private final AuthInterceptor authInterceptor;

  public WebConfig(AuthInterceptor authInterceptor) {
    this.authInterceptor = authInterceptor;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    // Only these endpoints are public. Everything else under /v1 needs a bearer token.
    registry.addInterceptor(authInterceptor)
        .addPathPatterns("/v1/**")
        .excludePathPatterns(
            "/v1/auth/anonymous",
            "/v1/auth/recover",
            "/v1/recipes/sample",
            "/v1/billing/apple/notifications");
  }
}
