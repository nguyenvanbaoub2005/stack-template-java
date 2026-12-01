package com.example.app;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

// 統合テスト: アプリ全体を起動し、Neon の test ブランチ（backend/.env.test）に接続する
// ./gradlew integrationTest（./gradlew check にも含まれる）で実行する
@Tag("integration")
@SpringBootTest
@AutoConfigureMockMvc
class HealthIntegrationTest {

  @Autowired private MockMvc mockMvc;

  @Test
  void テスト用ブランチのデータベースにつながる() throws Exception {
    mockMvc
        .perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.database").value("ok"));
  }
}
