# Apple Root CA certificate

Store receipt verification needs Apple's **root** certificate, not the WWDR intermediate.

1. Open <https://www.apple.com/certificateauthority/>.
2. Download **Apple Root CA - G3 Root** (`AppleRootCA-G3.cer`). For older receipts, also download
   **Apple Root CA** (`AppleIncRootCertificate.cer`).
3. Put the file(s) in this directory:

   ```
   backend/certs/AppleRootCA-G3.cer
   ```

4. Set the container path in `backend/.env`:

   ```
   APPLE_ROOT_CERT_PATH=/app/certs/AppleRootCA-G3.cer
   ```

Docker Compose mounts this directory read-only at `/app/certs`. When running the JAR directly, use a
local path instead, for example `APPLE_ROOT_CERT_PATH=./certs/AppleRootCA-G3.cer`.

The certificate is public and safe to distribute, but it is intentionally ignored by git so each
deployment downloads it from Apple. Verify the fingerprint printed on Apple's page before using it.
