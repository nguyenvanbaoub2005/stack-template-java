package com.example.app.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class NeonUrlTest {

  @Test
  void Neonの接続文字列をJDBCの形とロール名とパスワードに分ける() {
    NeonUrl neon =
        NeonUrl.parse(
            "postgresql://app_owner:p%40ss@ep-x-pooler.example.neon.tech/neondb"
                + "?sslmode=require&channel_binding=require");

    assertThat(neon.jdbcUrl())
        .isEqualTo(
            "jdbc:postgresql://ep-x-pooler.example.neon.tech/neondb"
                + "?sslmode=require&channelBinding=require");
    assertThat(neon.username()).isEqualTo("app_owner");
    assertThat(neon.password()).isEqualTo("p@ss");
  }

  @Test
  void ポート番号があれば残す() {
    NeonUrl neon = NeonUrl.parse("postgresql://app:secret@localhost:5433/app_dev");

    assertThat(neon.jdbcUrl()).isEqualTo("jdbc:postgresql://localhost:5433/app_dev");
    assertThat(neon.username()).isEqualTo("app");
    assertThat(neon.password()).isEqualTo("secret");
  }

  @Test
  void ポート番号とクエリの両方を残す() {
    NeonUrl neon = NeonUrl.parse("postgresql://app:secret@localhost:5433/app_dev?sslmode=disable");

    assertThat(neon.jdbcUrl())
        .isEqualTo("jdbc:postgresql://localhost:5433/app_dev?sslmode=disable");
  }

  @Test
  void ロール名が無いとわかるエラーにする() {
    assertThatThrownBy(() -> NeonUrl.parse("postgresql://localhost:5432/app_dev"))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("ロール名");
  }

  @Test
  void 接続文字列が無いとエラーにする() {
    assertThatThrownBy(() -> NeonUrl.parse("")).hasMessageContaining("backend/.env");
  }
}
