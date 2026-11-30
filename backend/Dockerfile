# syntax=docker/dockerfile:1
# Stage 1: build the Spring Boot jar with Maven + JDK 21
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q -DskipTests package

# Stage 2: small runtime image (JRE 21 only)
FROM eclipse-temurin:21-jre
RUN groupadd --system dishfilm && useradd --system --gid dishfilm --home /app dishfilm \
    && mkdir -p /app/data && chown -R dishfilm:dishfilm /app
WORKDIR /app
COPY --from=build /src/target/dishfilm-api.jar /app/dishfilm-api.jar

ENV HOST=0.0.0.0 \
    PORT=8787 \
    DATA_DIR=/app/data \
    JAVA_OPTS="-Xms256m -Xmx512m"

USER dishfilm
VOLUME ["/app/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8787/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/dishfilm-api.jar"]
