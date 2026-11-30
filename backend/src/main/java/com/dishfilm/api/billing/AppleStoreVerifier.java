package com.dishfilm.api.billing;

import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.JsonCodec;
import com.dishfilm.api.config.DishfilmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Verifies StoreKit 2 signed JWS payloads from Apple (transactions and App Store Server Notifications V2).
 *
 * <p>A payload is accepted only when: the ES256 signature matches the leaf certificate in the x5c chain,
 * every certificate in the chain is currently valid, the chain ends at the Apple Root CA configured in
 * APPLE_ROOT_CERT_PATH, the bundle ID is ours, and the product is one of our Pro products.
 */
@Component
public class AppleStoreVerifier {

  /** Apple's private extension on the leaf certificate that StoreKit uses to sign transactions. */
  private static final String APPLE_LEAF_OID = "1.2.840.113635.100.6.11.1";

  /** Apple's private extension on the WWDR intermediate certificate. */
  private static final String APPLE_INTERMEDIATE_OID = "1.2.840.113635.100.6.2.1";

  /** The fields of a verified transaction that the billing rules need. */
  public record Transaction(
      String transactionId,
      String originalTransactionId,
      String productId,
      String environment,
      Instant expiresAt,
      Instant revokedAt,
      String appAccountToken) {}

  private final JsonCodec json;
  private final DishfilmProperties.Billing billing;
  private volatile X509Certificate root;

  public AppleStoreVerifier(JsonCodec json, DishfilmProperties props) {
    this.json = json;
    this.billing = props.billing();
  }

  public boolean configured() {
    return "apple".equalsIgnoreCase(billing.provider())
        && notBlank(billing.appleRootCertPath())
        && notBlank(billing.appleBundleId());
  }

  public String bundleId() {
    return billing.appleBundleId();
  }

  public Transaction verifyTransaction(String signedTransactionInfo) {
    return toTransaction(verifyJws(signedTransactionInfo));
  }

  /** Verifies a server notification envelope and returns its decoded JSON payload. */
  public JsonNode verifyNotification(String signedPayload) {
    return verifyJws(signedPayload);
  }

  private JsonNode verifyJws(String jws) {
    X509Certificate trustedRoot = trustedRoot();
    String[] parts = jws == null ? new String[0] : jws.split("\\.");
    if (parts.length != 3) {
      throw invalid("Malformed signed payload");
    }
    try {
      JsonNode header = json.readTree(new String(decode(parts[0]), StandardCharsets.UTF_8));
      if (!"ES256".equals(header.path("alg").asText())) {
        throw invalid("Unsupported signature algorithm");
      }
      JsonNode x5c = header.path("x5c");
      if (!x5c.isArray() || x5c.isEmpty()) {
        throw invalid("Missing certificate chain");
      }
      CertificateFactory factory = CertificateFactory.getInstance("X.509");
      List<X509Certificate> chain = new ArrayList<>();
      for (JsonNode cert : x5c) {
        byte[] der = Base64.getDecoder().decode(cert.asText());
        chain.add((X509Certificate) factory.generateCertificate(new ByteArrayInputStream(der)));
      }
      verifyAppleCertificateRoles(chain);
      verifyChain(chain, trustedRoot);

      Signature signature = Signature.getInstance("SHA256withECDSAinP1363Format");
      signature.initVerify(chain.get(0).getPublicKey());
      signature.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
      if (!signature.verify(decode(parts[2]))) {
        throw invalid("Signature check failed");
      }
      return json.readTree(new String(decode(parts[1]), StandardCharsets.UTF_8));
    } catch (GeneralSecurityException
        | IllegalArgumentException
        | ClassCastException
        | IllegalStateException e) {
      ApiException failure = invalid("Signed payload could not be verified");
      failure.initCause(e);
      throw failure;
    }
  }

  /**
   * Apple signs App Store payloads with a specific certificate chain: a non-CA leaf carrying Apple's
   * transaction-signing extension, issued by a CA intermediate carrying Apple's WWDR extension. Checking
   * both extensions prevents a look-alike certificate (or a different Apple certificate type) from being
   * accepted just because it happens to chain to the Apple Root CA.
   */
  private static void verifyAppleCertificateRoles(List<X509Certificate> chain) {
    X509Certificate leaf = chain.get(0);
    if (leaf.getExtensionValue(APPLE_LEAF_OID) == null) {
      throw invalid("Leaf certificate is not an Apple transaction-signing certificate");
    }
    if (leaf.getBasicConstraints() != -1) {
      throw invalid("Leaf certificate must not be a certificate authority");
    }
    if (chain.size() < 2) {
      throw invalid("Certificate chain is missing Apple's intermediate certificate");
    }
    X509Certificate intermediate = chain.get(1);
    if (intermediate.getExtensionValue(APPLE_INTERMEDIATE_OID) == null) {
      throw invalid("Intermediate certificate is not an Apple WWDR certificate");
    }
    if (intermediate.getBasicConstraints() < 0) {
      throw invalid("Intermediate certificate must be a certificate authority");
    }
  }

  /** Each certificate must be signed by the next one, and the top must be the trusted root or signed by it. */
  private static void verifyChain(List<X509Certificate> chain, X509Certificate trustedRoot)
      throws GeneralSecurityException {
    for (X509Certificate cert : chain) {
      cert.checkValidity();
    }
    for (int i = 0; i < chain.size() - 1; i++) {
      chain.get(i).verify(chain.get(i + 1).getPublicKey());
    }
    X509Certificate top = chain.get(chain.size() - 1);
    if (!Arrays.equals(top.getEncoded(), trustedRoot.getEncoded())) {
      top.verify(trustedRoot.getPublicKey());
    }
  }

  private X509Certificate trustedRoot() {
    if (!configured()) {
      throw new ApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "billing_not_configured",
          "Store receipt verification is not configured (BILLING_PROVIDER=apple, APPLE_BUNDLE_ID, APPLE_ROOT_CERT_PATH)");
    }
    if (root == null) {
      try (InputStream in = Files.newInputStream(Path.of(billing.appleRootCertPath()))) {
        root = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(in);
      } catch (IOException | GeneralSecurityException | ClassCastException e) {
        throw new ApiException(
            HttpStatus.SERVICE_UNAVAILABLE,
            "billing_not_configured",
            "Apple root certificate could not be loaded from APPLE_ROOT_CERT_PATH");
      }
    }
    return root;
  }

  private Transaction toTransaction(JsonNode payload) {
    if (!billing.appleBundleId().equals(text(payload, "bundleId"))) {
      throw invalid("Transaction belongs to a different app");
    }
    String productId = text(payload, "productId");
    if (productId == null || !billing.appleProProductIds().contains(productId)) {
      throw invalid("Unknown product");
    }
    String transactionId = text(payload, "transactionId");
    String originalTransactionId = text(payload, "originalTransactionId");
    if (transactionId == null || originalTransactionId == null) {
      throw invalid("Transaction is missing identifiers");
    }
    long expiresMs = payload.path("expiresDate").asLong(0);
    if (expiresMs <= 0) {
      throw invalid("Transaction has no expiry date");
    }
    long revokedMs = payload.path("revocationDate").asLong(0);
    String environment = valueOr(text(payload, "environment"), "unknown");
    if (isSandbox(environment) && !billing.appleAllowSandbox()) {
      throw invalid("Sandbox transactions are not accepted in this environment");
    }
    return new Transaction(
        transactionId,
        originalTransactionId,
        productId,
        environment,
        Instant.ofEpochMilli(expiresMs),
        revokedMs > 0 ? Instant.ofEpochMilli(revokedMs) : null,
        text(payload, "appAccountToken"));
  }

  private static byte[] decode(String base64Url) {
    return Base64.getUrlDecoder().decode(base64Url);
  }

  private static String text(JsonNode node, String field) {
    JsonNode value = node.get(field);
    return value == null || value.isNull() ? null : value.asText();
  }

  private static String valueOr(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }

  /** StoreKit reports "Sandbox" for App Store sandbox and "Xcode" for local StoreKit testing. */
  private static boolean isSandbox(String environment) {
    return "Sandbox".equalsIgnoreCase(environment) || "Xcode".equalsIgnoreCase(environment);
  }

  private static boolean notBlank(String value) {
    return value != null && !value.isBlank();
  }

  private static ApiException invalid(String message) {
    return new ApiException(HttpStatus.BAD_REQUEST, "invalid_receipt", message);
  }
}
