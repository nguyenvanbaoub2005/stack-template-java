package com.example.app.config;

import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.flyway.autoconfigure.FlywayDataSource;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/** Neon への接続。アプリはプール接続、マイグレーション（Flyway）は直接接続を使う。 */
@Configuration
public class DatabaseConfig {

  /** アプリからの接続（ホスト名に -pooler が付く DATABASE_URL）。 */
  @Bean
  @Primary
  public DataSource dataSource(@Value("${DATABASE_URL:}") String url) {
    return build(NeonUrl.parse(url));
  }

  /** マイグレーション用の接続（ホスト名に -pooler が付かない DATABASE_URL_UNPOOLED）。 */
  @Bean
  @FlywayDataSource
  public DataSource flywayDataSource(@Value("${DATABASE_URL_UNPOOLED:}") String url) {
    return build(NeonUrl.parse(url));
  }

  private static DataSource build(NeonUrl neon) {
    return DataSourceBuilder.create()
        .url(neon.jdbcUrl())
        .username(neon.username())
        .password(neon.password())
        .build();
  }
}
