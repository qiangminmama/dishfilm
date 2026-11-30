# Test certificates

These certificates exist only for `AppleStoreVerifierTest`. They copy Apple's private OIDs so the
verifier can be tested without Apple's production chain:

- leaf OID `1.2.840.113635.100.6.11.1`
- WWDR intermediate OID `1.2.840.113635.100.6.2.1`

They are **not** Apple certificates and must never be used outside tests. The private keys are
test-only and are intentionally committed so the test can sign JWS payloads at runtime.

Regenerate everything with Git Bash / WSL and OpenSSL:

```bash
./generate.sh
```
