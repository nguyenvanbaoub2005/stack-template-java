package com.example.app.translation;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.AiFeatureException;
import com.example.app.auth.SecurityConfig;
import com.example.app.auth.UserRepository;
import com.openai.errors.OpenAIIoException;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@WebMvcTest(TranslationController.class)
@Import(SecurityConfig.class)
class TranslationControllerTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private TranslationService service;
  @MockitoBean private UserRepository users;
  @MockitoBean private UserDetailsService userDetailsService;

  private ResultActions translate(String json) throws Exception {
    return mockMvc.perform(
        post("/api/translate/texts")
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void ログインしていないと401() throws Exception {
    translate("{\"texts\":[\"a\"],\"lang\":\"en\"}").andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 翻訳して返す() throws Exception {
    when(service.translate(List.of("一つ目", "二つ目"), "vi")).thenReturn(List.of("Một", "Hai"));
    translate("{\"texts\":[\"一つ目\",\"二つ目\"],\"lang\":\"vi\"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.texts[0]").value("Một"))
        .andExpect(jsonPath("$.texts[1]").value("Hai"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void インドネシア語とマレー語にも翻訳できる() throws Exception {
    when(service.translate(List.of("一つ目"), "id")).thenReturn(List.of("Pertama"));
    when(service.translate(List.of("一つ目"), "ms")).thenReturn(List.of("Pertama (ms)"));
    translate("{\"texts\":[\"一つ目\"],\"lang\":\"id\"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.texts[0]").value("Pertama"));
    translate("{\"texts\":[\"一つ目\"],\"lang\":\"ms\"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.texts[0]").value("Pertama (ms)"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 文が空_101件_空白_長すぎる_言語が不正だと400でサービスを呼ばない() throws Exception {
    translate("{\"texts\":[],\"lang\":\"en\"}").andExpect(status().isBadRequest());
    String many = "\"a\",".repeat(100) + "\"a\"";
    translate("{\"texts\":[" + many + "],\"lang\":\"en\"}").andExpect(status().isBadRequest());
    translate("{\"texts\":[\" \"],\"lang\":\"en\"}").andExpect(status().isBadRequest());
    translate("{\"texts\":[\"" + "あ".repeat(1001) + "\"],\"lang\":\"en\"}")
        .andExpect(status().isBadRequest());
    translate("{\"texts\":[\"a\"],\"lang\":\"fr\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("lang"));
    verifyNoInteractions(service);
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 上限ちょうどの100件と1000文字は通る() throws Exception {
    when(service.translate(any(), any())).thenReturn(List.of("x"));
    String hundred = "\"a\",".repeat(99) + "\"a\"";
    translate("{\"texts\":[" + hundred + "],\"lang\":\"en\"}").andExpect(status().isOk());
    translate("{\"texts\":[\"" + "あ".repeat(1000) + "\"],\"lang\":\"en\"}")
        .andExpect(status().isOk());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 出力の不正は502_タイムアウトは504で元のメッセージを返さない() throws Exception {
    when(service.translate(any(), any())).thenThrow(new AiFeatureException("翻訳した文の件数が入力と合いません。"));
    translate("{\"texts\":[\"a\"],\"lang\":\"en\"}")
        .andExpect(status().isBadGateway())
        .andExpect(jsonPath("$.message").value(TranslationController.TRANSLATE_FAILED_MESSAGE));

    doThrow(new OpenAIIoException("secret-detail", new RuntimeException()))
        .when(service)
        .translate(any(), any());
    translate("{\"texts\":[\"a\"],\"lang\":\"en\"}")
        .andExpect(status().isGatewayTimeout())
        .andExpect(jsonPath("$.message").value(TranslationController.AI_TIMEOUT_MESSAGE))
        .andExpect(content().string(Matchers.not(Matchers.containsString("secret-detail"))));
  }
}
