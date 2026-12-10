package com.example.app.handover;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.AiFeatureException;
import com.example.app.ai.HandoverTranslateService;
import com.example.app.ai.HandoverTranslation;
import com.example.app.auth.SecurityConfig;
import com.example.app.auth.UserRepository;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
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

@WebMvcTest(HandoverTranslateController.class)
@Import(SecurityConfig.class)
class HandoverTranslateControllerTest {

  private static final String REQUEST =
      "{\"body\":\"本文\",\"missingItems\":[\"指摘1\"],\"lang\":\"en\"}";

  @Autowired private MockMvc mockMvc;
  @MockitoBean private HandoverTranslateService service;
  @MockitoBean private UserRepository users;
  @MockitoBean private UserDetailsService userDetailsService;

  private ResultActions translate(String json) throws Exception {
    return mockMvc.perform(
        post("/api/handovers/translate")
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void ログインしていないと401() throws Exception {
    translate(REQUEST).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 翻訳を返す() throws Exception {
    when(service.translate("本文", List.of("指摘1"), "en"))
        .thenReturn(new HandoverTranslation("Body", List.of("Item 1")));
    translate(REQUEST)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("Body"))
        .andExpect(jsonPath("$.missingItems[0]").value("Item 1"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 言語や本文が不正だと400でAIを呼ばない() throws Exception {
    translate("{\"body\":\"本文\",\"lang\":\"fr\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("lang"));
    translate("{\"body\":\"本文\"}").andExpect(status().isBadRequest());
    translate("{\"body\":\"\",\"lang\":\"en\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("body"));
    translate("{\"body\":\"" + "あ".repeat(801) + "\",\"lang\":\"vi\"}")
        .andExpect(status().isBadRequest());
    org.mockito.Mockito.verifyNoInteractions(service);
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 通信エラーとタイムアウトは504() throws Exception {
    when(service.translate(any(), any(), any()))
        .thenThrow(new OpenAIIoException("secret-detail", new RuntimeException()));
    translate(REQUEST)
        .andExpect(status().isGatewayTimeout())
        .andExpect(jsonPath("$.message").value(HandoverTranslateController.AI_TIMEOUT_MESSAGE))
        .andExpect(content().string(Matchers.not(Matchers.containsString("secret-detail"))));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void APIのエラーと出力の不正は502で元のメッセージを返さない() throws Exception {
    OpenAIServiceException error = mock(OpenAIServiceException.class);
    when(error.getMessage()).thenReturn("401 invalid api key sk-secret");
    when(service.translate(any(), any(), any())).thenThrow(error);
    translate(REQUEST)
        .andExpect(status().isBadGateway())
        .andExpect(
            jsonPath("$.message").value(HandoverTranslateController.TRANSLATE_FAILED_MESSAGE))
        .andExpect(content().string(Matchers.not(Matchers.containsString("sk-secret"))));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 出力の不正は502() throws Exception {
    when(service.translate(any(), any(), any())).thenThrow(new AiFeatureException("翻訳した本文が空です。"));
    translate(REQUEST)
        .andExpect(status().isBadGateway())
        .andExpect(
            jsonPath("$.message").value(HandoverTranslateController.TRANSLATE_FAILED_MESSAGE));
    verify(service).translate(any(), any(), any());
  }

  private ResultActions translateTexts(String json) throws Exception {
    return mockMvc.perform(
        post("/api/handovers/translate/texts")
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void 抜粋の翻訳はログインしていないと401() throws Exception {
    translateTexts("{\"texts\":[\"a\"],\"lang\":\"en\"}").andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 抜粋を翻訳して返す() throws Exception {
    when(service.translateTexts(List.of("一つ目", "二つ目"), "vi")).thenReturn(List.of("Một", "Hai"));
    translateTexts("{\"texts\":[\"一つ目\",\"二つ目\"],\"lang\":\"vi\"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.texts[0]").value("Một"))
        .andExpect(jsonPath("$.texts[1]").value("Hai"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 抜粋が空_21件_空白_長すぎる_言語が不正だと400でAIを呼ばない() throws Exception {
    translateTexts("{\"texts\":[],\"lang\":\"en\"}").andExpect(status().isBadRequest());
    String twentyOne = "\"a\",".repeat(20) + "\"a\"";
    translateTexts("{\"texts\":[" + twentyOne + "],\"lang\":\"en\"}")
        .andExpect(status().isBadRequest());
    translateTexts("{\"texts\":[\" \"],\"lang\":\"en\"}").andExpect(status().isBadRequest());
    translateTexts("{\"texts\":[\"" + "あ".repeat(301) + "\"],\"lang\":\"en\"}")
        .andExpect(status().isBadRequest());
    translateTexts("{\"texts\":[\"a\"],\"lang\":\"fr\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("lang"));
    org.mockito.Mockito.verifyNoInteractions(service);
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 抜粋の翻訳が失敗したら502_タイムアウトは504() throws Exception {
    when(service.translateTexts(any(), any()))
        .thenThrow(new AiFeatureException("翻訳した文の件数が入力と合いません。"));
    translateTexts("{\"texts\":[\"a\"],\"lang\":\"en\"}")
        .andExpect(status().isBadGateway())
        .andExpect(
            jsonPath("$.message").value(HandoverTranslateController.TRANSLATE_FAILED_MESSAGE));
    org.mockito.Mockito.doThrow(new OpenAIIoException("secret", new RuntimeException()))
        .when(service)
        .translateTexts(any(), any());
    translateTexts("{\"texts\":[\"a\"],\"lang\":\"en\"}").andExpect(status().isGatewayTimeout());
  }
}
