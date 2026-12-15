package com.example.app;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.HandoverTranslateService;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Tag("integration")
// テスト用の設定は AI_MOCK=true で、モックのときは表を使わないので、ここでは false にして、表を使う道を試す
@SpringBootTest(properties = "AI_MOCK=false")
@AutoConfigureMockMvc
class TranslationIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private HandoverTranslateService ai;

  @Test
  @WithMockUser(username = "translate-it@example.com")
  void 同じ文は2回目から表から返し_AIを呼ばない() throws Exception {
    // ほかのテストや実行と重ならない文にする
    String text = "翻訳の表のテスト" + UUID.randomUUID();
    when(ai.translateTexts(List.of(text), "en")).thenReturn(List.of("Cache test"));
    String body = "{\"texts\":[\"" + text + "\"],\"lang\":\"en\"}";

    for (int i = 0; i < 2; i++) {
      mockMvc
          .perform(
              post("/api/translate/texts")
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(body))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.texts[0]").value("Cache test"));
    }
    verify(ai, times(1)).translateTexts(any(), any());

    // 言語が違えば、別に翻訳する
    when(ai.translateTexts(List.of(text), "vi")).thenReturn(List.of("Thử bảng nhớ"));
    mockMvc
        .perform(
            post("/api/translate/texts")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"texts\":[\"" + text + "\"],\"lang\":\"vi\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.texts[0]").value("Thử bảng nhớ"));
    verify(ai, times(2)).translateTexts(any(), any());
  }

  @Test
  @WithMockUser(username = "translate-it@example.com")
  void インドネシア語とマレー語の翻訳も表に覚えられる() throws Exception {
    String text = "言語追加のテスト" + UUID.randomUUID();
    when(ai.translateTexts(List.of(text), "id")).thenReturn(List.of("Tes id"));
    when(ai.translateTexts(List.of(text), "ms")).thenReturn(List.of("Ujian ms"));

    for (String lang : List.of("id", "ms", "id", "ms")) {
      mockMvc
          .perform(
              post("/api/translate/texts")
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content("{\"texts\":[\"" + text + "\"],\"lang\":\"" + lang + "\"}"))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.texts[0]").value("id".equals(lang) ? "Tes id" : "Ujian ms"));
    }
    // 2回目は表から返すので、AI は言語ごとに1回だけ
    verify(ai, times(2)).translateTexts(any(), any());
  }
}
