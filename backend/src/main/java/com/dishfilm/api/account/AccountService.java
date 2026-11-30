package com.dishfilm.api.account;

import com.dishfilm.api.config.DishfilmProperties;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Account lifecycle operations that must clean up both SQLite rows and files on disk. */
@Service
public class AccountService {

  private static final Logger log = LoggerFactory.getLogger(AccountService.class);

  private final JdbcTemplate jdbc;
  private final DishfilmProperties props;

  public AccountService(JdbcTemplate jdbc, DishfilmProperties props) {
    this.jdbc = jdbc;
    this.props = props;
  }

  /**
   * Permanently deletes the account and everything owned by it. Foreign keys cascade through sessions,
   * uploads, previews, recognitions, fridge items, usage and subscriptions; files are removed on a
   * best-effort basis after the database commit.
   */
  public void deleteAccount(String userId) {
    List<String> uploadFiles =
        jdbc.queryForList("SELECT file_name FROM uploads WHERE user_id = ?", String.class, userId);
    List<String> previewIds =
        jdbc.queryForList("SELECT id FROM previews WHERE user_id = ?", String.class, userId);

    jdbc.update("DELETE FROM users WHERE id = ?", userId);

    Path uploadDir = Path.of(props.dataDir(), "uploads");
    for (String fileName : uploadFiles) {
      deleteQuietly(uploadDir.resolve(fileName));
    }
    for (String previewId : previewIds) {
      deleteTree(uploadDir.resolve("refs").resolve(previewId));
    }
  }

  private static void deleteQuietly(Path file) {
    try {
      Files.deleteIfExists(file);
    } catch (IOException e) {
      log.warn("Could not remove account file {}: {}", file, e.getMessage());
    }
  }

  private static void deleteTree(Path dir) {
    if (!Files.isDirectory(dir)) {
      return;
    }
    try (Stream<Path> files = Files.walk(dir)) {
      files.sorted(Comparator.reverseOrder()).forEach(AccountService::deleteQuietly);
    } catch (IOException e) {
      log.warn("Could not remove account directory {}: {}", dir, e.getMessage());
    }
  }
}
