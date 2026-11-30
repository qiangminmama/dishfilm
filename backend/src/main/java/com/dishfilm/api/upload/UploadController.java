package com.dishfilm.api.upload;

import com.dishfilm.api.auth.AuthInterceptor;
import com.dishfilm.api.auth.CurrentUser;
import com.dishfilm.api.common.ApiException;
import com.dishfilm.api.common.Ids;
import com.dishfilm.api.config.DishfilmProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Accepts one raw image in the request body. The file's magic bytes must match the declared
 * Content-Type, so a renamed non-image is rejected.
 */
@RestController
@RequestMapping("/v1/uploads")
public class UploadController {

  private static final Map<String, String> EXTENSIONS =
      Map.of("image/jpeg", "jpg", "image/png", "png", "image/webp", "webp");

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;

  public UploadController(JdbcTemplate jdbc, DishfilmProperties props) {
    this.jdbc = jdbc;
    this.props = props;
  }

  public record UploadResponse(String uploadId, String mime, long bytes) {}

  @PostMapping(consumes = {"image/jpeg", "image/png", "image/webp"})
  public ResponseEntity<UploadResponse> upload(
      @RequestAttribute(AuthInterceptor.ATTRIBUTE) CurrentUser user, HttpServletRequest request)
      throws IOException {
    long max = props.upload().maxBytes();
    if (request.getContentLengthLong() > max) {
      throw tooLarge(max);
    }
    byte[] data = request.getInputStream().readNBytes((int) Math.min(max + 1, Integer.MAX_VALUE));
    if (data.length == 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "empty_upload", "No image data received");
    }
    if (data.length > max) {
      throw tooLarge(max);
    }

    String declared = request.getContentType().split(";")[0].trim().toLowerCase();
    String detected = sniff(data);
    if (detected == null || !detected.equals(declared)) {
      throw new ApiException(
          HttpStatus.UNSUPPORTED_MEDIA_TYPE,
          "unsupported_media",
          "File content does not match an allowed image type");
    }

    String uploadId = Ids.newId("upl");
    String fileName = uploadId + "." + EXTENSIONS.get(detected);
    Path dir = Path.of(props.dataDir(), "uploads");
    Files.createDirectories(dir);
    Files.write(dir.resolve(fileName), data, StandardOpenOption.CREATE_NEW);

    jdbc.update(
        "INSERT INTO uploads (id, user_id, mime, bytes, file_name, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        uploadId,
        user.id(),
        detected,
        data.length,
        fileName,
        Ids.now());
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(new UploadResponse(uploadId, detected, data.length));
  }

  private static ApiException tooLarge(long max) {
    return new ApiException(
        HttpStatus.PAYLOAD_TOO_LARGE,
        "too_large",
        "Image must be smaller than " + (max / 1024 / 1024) + " MB");
  }

  static String sniff(byte[] b) {
    if (b.length < 12) return null;
    if ((b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xd8 && (b[2] & 0xff) == 0xff) return "image/jpeg";
    if ((b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
    if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
        && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
    return null;
  }
}
