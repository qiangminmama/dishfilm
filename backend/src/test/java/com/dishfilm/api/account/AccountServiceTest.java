package com.dishfilm.api.account;

import static org.assertj.core.api.Assertions.assertThat;

import com.dishfilm.api.TestDatabase;
import com.dishfilm.api.TestProperties;
import com.dishfilm.api.common.Ids;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AccountServiceTest {

  @TempDir Path dataDir;

  private TestDatabase database;
  private AccountService accounts;

  @BeforeEach
  void setUp() throws Exception {
    database = new TestDatabase();
    accounts =
        new AccountService(
            database.jdbc,
            TestProperties.of(
                dataDir.toString(),
                new com.dishfilm.api.config.DishfilmProperties.Billing(
                    "apple", false, "com.dishfilm.app", "/tmp/root.pem", List.of(), false)));
  }

  @AfterEach
  void tearDown() throws Exception {
    database.close();
  }

  @Test
  void deletingAnAccountRemovesRowsAndOwnedFiles() throws Exception {
    Path uploads = Files.createDirectories(dataDir.resolve("uploads"));
    Path upload = Files.writeString(uploads.resolve("upl_test.jpg"), "image");
    Path refs = Files.createDirectories(uploads.resolve("refs").resolve("prv_test"));
    Files.writeString(refs.resolve("ref-0.jpg"), "image");
    Path otherFile = Files.writeString(uploads.resolve("upl_other.jpg"), "image");

    String now = Ids.now();
    database.jdbc.update(
        "INSERT INTO users (id, plan, created_at) VALUES ('usr_test', 'free', ?)", now);
    database.jdbc.update(
        "INSERT INTO users (id, plan, created_at) VALUES ('usr_other', 'free', ?)", now);
    database.jdbc.update(
        "INSERT INTO sessions (token_hash, user_id, created_at) VALUES ('hash', 'usr_test', ?)", now);
    database.jdbc.update(
        "INSERT INTO uploads (id, user_id, mime, bytes, file_name, created_at)"
            + " VALUES ('upl_test', 'usr_test', 'image/jpeg', 5, 'upl_test.jpg', ?)",
        now);
    database.jdbc.update(
        "INSERT INTO previews (id, user_id, upload_id, status, progress, provider, input_json,"
            + " created_at, updated_at)"
            + " VALUES ('prv_test', 'usr_test', 'upl_test', 'succeeded', 100, 'demo', '{}', ?, ?)",
        now,
        now);

    accounts.deleteAccount("usr_test");

    assertThat(count("users", "id", "usr_test")).isZero();
    assertThat(count("users", "id", "usr_other")).isOne();
    assertThat(count("sessions", "user_id", "usr_test")).isZero();
    assertThat(count("uploads", "user_id", "usr_test")).isZero();
    assertThat(count("previews", "user_id", "usr_test")).isZero();
    assertThat(upload).doesNotExist();
    assertThat(refs).doesNotExist();
    assertThat(otherFile).exists();
  }

  private int count(String table, String column, String value) {
    Integer count =
        database.jdbc.queryForObject(
            "SELECT COUNT(*) FROM " + table + " WHERE " + column + " = ?", Integer.class, value);
    return count == null ? 0 : count;
  }
}
