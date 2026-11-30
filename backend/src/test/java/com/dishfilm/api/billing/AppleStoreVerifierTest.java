package com.dishfilm.api.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.dishfilm.api.TestProperties;
import com.dishfilm.api.billing.AppleStoreVerifier.Transaction;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.JsonCodec;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import org.junit.jupiter.api.Test;

/**
 * The fixtures under src/test/resources/apple are self-signed test certificates that copy Apple's
 * private OIDs. They are test material only and are not Apple's real production certificates.
 */
class AppleStoreVerifierTest {

  private static final String BUNDLE = "com.dishfilm.app";
  private static final String PRODUCT = "com.dishfilm.pro.monthly";
  private static final List<String> PRODUCTS = List.of(PRODUCT);
  private static final ObjectMapper MAPPER = new ObjectMapper();

  @Test
  void acceptsAValidProductionTransaction() {
    String jws = sign(payload(BUNDLE, PRODUCT, "Production", "token-1"), chain("leaf.pem"), "leaf.key");

    Transaction transaction = verifier(false).verifyTransaction(jws);

    assertThat(transaction.transactionId()).isEqualTo("tx-1");
    assertThat(transaction.originalTransactionId()).isEqualTo("otx-1");
    assertThat(transaction.productId()).isEqualTo(PRODUCT);
    assertThat(transaction.environment()).isEqualTo("Production");
    assertThat(transaction.appAccountToken()).isEqualTo("token-1");
  }

  @Test
  void rejectsALeafCertificateWithoutApplesLeafOid() {
    String jws =
        sign(
            payload(BUNDLE, PRODUCT, "Production", "token-1"),
            chain("leaf-no-oid.pem"),
            "leaf-no-oid.key");

    assertInvalid(jws);
  }

  @Test
  void rejectsAnIntermediateCertificateWithoutApplesWwdrOid() {
    String jws =
        sign(
            payload(BUNDLE, PRODUCT, "Production", "token-1"),
            chain("leaf-bad-intermediate.pem", "intermediate-no-oid.pem"),
            "leaf.key");

    assertInvalid(jws);
  }

  @Test
  void rejectsASandboxTransactionUnlessExplicitlyAllowed() {
    String jws = sign(payload(BUNDLE, PRODUCT, "Sandbox", "token-1"), chain("leaf.pem"), "leaf.key");

    assertInvalid(jws);
    assertThat(verifier(true).verifyTransaction(jws).environment()).isEqualTo("Sandbox");
  }

  @Test
  void rejectsAnXcodeTransactionUnlessExplicitlyAllowed() {
    String jws = sign(payload(BUNDLE, PRODUCT, "Xcode", "token-1"), chain("leaf.pem"), "leaf.key");

    assertInvalid(jws);
    assertThat(verifier(true).verifyTransaction(jws).environment()).isEqualTo("Xcode");
  }

  @Test
  void rejectsATransactionForAnotherBundle() {
    String jws =
        sign(
            payload("com.example.other", PRODUCT, "Production", "token-1"),
            chain("leaf.pem"),
            "leaf.key");

    assertInvalid(jws);
  }

  @Test
  void rejectsAnUnknownProduct() {
    String jws =
        sign(
            payload(BUNDLE, "com.example.other.product", "Production", "token-1"),
            chain("leaf.pem"),
            "leaf.key");

    assertInvalid(jws);
  }

  @Test
  void rejectsATamperedSignature() {
    String jws = sign(payload(BUNDLE, PRODUCT, "Production", "token-1"), chain("leaf.pem"), "leaf.key");
    int signatureStart = jws.lastIndexOf('.') + 1;
    byte[] signature = Base64.getUrlDecoder().decode(jws.substring(signatureStart));
    signature[10] ^= 0x01;
    String tampered = jws.substring(0, signatureStart) + base64Url(signature);

    assertInvalid(tampered);
  }

  @Test
  void rejectsATransactionWithoutAnExpiryDate() {
    ObjectNode payload = MAPPER.createObjectNode();
    payload.put("bundleId", BUNDLE);
    payload.put("productId", PRODUCT);
    payload.put("transactionId", "tx-1");
    payload.put("originalTransactionId", "otx-1");
    payload.put("environment", "Production");
    String jws = sign(payload.toString(), chain("leaf.pem"), "leaf.key");

    assertInvalid(jws);
  }

  private static AppleStoreVerifier verifier(boolean allowSandbox) {
    return new AppleStoreVerifier(
        new JsonCodec(MAPPER),
        TestProperties.billing(BUNDLE, resource("apple/root.pem").toString(), allowSandbox, PRODUCTS));
  }

  private static void assertInvalid(String jws) {
    ApiException error =
        catchThrowableOfType(() -> verifier(false).verifyTransaction(jws), ApiException.class);
    assertThat(error).isNotNull();
    assertThat(error.code()).isEqualTo("invalid_receipt");
  }

  private static String payload(
      String bundleId, String productId, String environment, String appAccountToken) {
    ObjectNode payload = MAPPER.createObjectNode();
    payload.put("bundleId", bundleId);
    payload.put("productId", productId);
    payload.put("transactionId", "tx-1");
    payload.put("originalTransactionId", "otx-1");
    payload.put("environment", environment);
    payload.put("expiresDate", Instant.now().plusSeconds(86_400).toEpochMilli());
    payload.put("appAccountToken", appAccountToken);
    return payload.toString();
  }

  /** Builds a compact JWS with the given leaf certificate and the shared test chain. */
  private static String sign(String payloadJson, List<String> chain, String leafKeyFile) {
    try {
      ObjectNode header = MAPPER.createObjectNode();
      header.put("alg", "ES256");
      ArrayNode x5c = header.putArray("x5c");
      for (String certificate : chain) {
        x5c.add(pemBase64(certificate));
      }
      String signingInput =
          base64Url(MAPPER.writeValueAsBytes(header))
              + "."
              + base64Url(payloadJson.getBytes(StandardCharsets.UTF_8));

      Signature signature = Signature.getInstance("SHA256withECDSAinP1363Format");
      signature.initSign(privateKey(leafKeyFile));
      signature.update(signingInput.getBytes(StandardCharsets.US_ASCII));
      return signingInput + "." + base64Url(signature.sign());
    } catch (Exception e) {
      throw new IllegalStateException("Could not sign test payload", e);
    }
  }

  private static List<String> chain(String leaf, String... intermediateOverride) {
    String intermediate =
        intermediateOverride.length > 0 ? intermediateOverride[0] : "intermediate.pem";
    return List.of(leaf, intermediate, "root.pem");
  }

  private static String pemBase64(String fileName) {
    String pem = readResource("apple/" + fileName);
    return pem.replaceAll("-----[^-]+-----", "").replaceAll("\\s", "");
  }

  private static PrivateKey privateKey(String fileName) throws Exception {
    byte[] der =
        Base64.getDecoder()
            .decode(readResource("apple/" + fileName).replaceAll("-----[^-]+-----", "").replaceAll("\\s", ""));
    return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(der));
  }

  private static String readResource(String name) {
    try {
      return Files.readString(resource(name));
    } catch (java.io.IOException e) {
      throw new IllegalStateException("Missing test fixture " + name, e);
    }
  }

  private static Path resource(String name) {
    try {
      return Path.of(
          Objects.requireNonNull(AppleStoreVerifierTest.class.getClassLoader().getResource(name))
              .toURI());
    } catch (URISyntaxException e) {
      throw new IllegalStateException("Invalid test fixture path " + name, e);
    }
  }

  private static String base64Url(byte[] bytes) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }
}
