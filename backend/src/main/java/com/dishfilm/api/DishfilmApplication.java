package com.dishfilm.api;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@ConfigurationPropertiesScan
public class DishfilmApplication {

  public static void main(String[] args) throws IOException {
    // SQLite will not create missing parent directories, so make sure the data folder exists first.
    Files.createDirectories(Path.of(System.getenv().getOrDefault("DATA_DIR", "./data")));
    SpringApplication.run(DishfilmApplication.class, args);
  }
}
