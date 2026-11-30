package com.dishfilm.api.common;

import com.dishfilm.api.video.ProviderException;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.springframework.stereotype.Component;

/**
 * Small HTTP helper for Volcano Ark calls. Error messages never include the API key or the
 * response body, so they are safe to show to users.
 */
@Component
public class ArkHttp {

  private static final int MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;

  public record Download(String contentType, byte[] bytes) {}

  private final JsonCodec json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

  public ArkHttp(JsonCodec json) {
    this.json = json;
  }

  /** Joins a base URL and a path without doubling the slash. */
  public static String url(String base, String path) {
    String b = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    return b + path;
  }

  public JsonNode postJson(String url, String apiKey, Object body, Duration timeout) {
    if (apiKey == null || apiKey.isBlank()) {
      throw new ProviderException("Ark API key is not configured (ARK_API_KEY)");
    }
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(url))
            .timeout(timeout)
            .header("Authorization", "Bearer " + apiKey)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.write(body)))
            .build();
    HttpResponse<String> res = send(request, HttpResponse.BodyHandlers.ofString());
    if (res.statusCode() / 100 != 2) {
      throw new ProviderException("Ark request failed (HTTP " + res.statusCode() + ")");
    }
    return json.readTree(res.body());
  }

  /** Downloads a generated image. Only HTTPS and image/* responses up to 10 MB are accepted. */
  public Download download(String url, Duration timeout) {
    if (!url.startsWith("https://")) {
      throw new ProviderException("Refusing to download an image over a non-HTTPS URL");
    }
    HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(timeout).GET().build();
    HttpResponse<byte[]> res = send(request, HttpResponse.BodyHandlers.ofByteArray());
    if (res.statusCode() / 100 != 2) {
      throw new ProviderException("Image download failed (HTTP " + res.statusCode() + ")");
    }
    if (res.body().length == 0 || res.body().length > MAX_DOWNLOAD_BYTES) {
      throw new ProviderException("Downloaded image has an unexpected size");
    }
    String type = res.headers().firstValue("Content-Type").orElse("image/jpeg").split(";")[0].trim();
    if (!type.startsWith("image/")) {
      throw new ProviderException("Downloaded file is not an image");
    }
    return new Download(type, res.body());
  }

  private <T> HttpResponse<T> send(HttpRequest request, HttpResponse.BodyHandler<T> handler) {
    try {
      return http.send(request, handler);
    } catch (IOException e) {
      throw new ProviderException("Network error while calling Ark");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ProviderException("Interrupted while calling Ark");
    }
  }
}
