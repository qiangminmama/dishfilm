package com.dishfilm.api;

import java.sql.Connection;
import java.sql.DriverManager;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

/**
 * One SQLite in-memory database for a test. A single connection is kept open because SQLite would
 * otherwise create a brand-new empty database for every pooled connection.
 */
public final class TestDatabase implements AutoCloseable {

  private final Connection connection;
  public final JdbcTemplate jdbc;

  public TestDatabase() throws Exception {
    connection = DriverManager.getConnection("jdbc:sqlite::memory:?foreign_keys=true");
    jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
    ScriptUtils.executeSqlScript(connection, new ClassPathResource("schema.sql"));
  }

  @Override
  public void close() throws Exception {
    connection.close();
  }
}
