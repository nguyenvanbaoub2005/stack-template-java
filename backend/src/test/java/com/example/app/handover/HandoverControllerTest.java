package com.example.app.handover;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.AiFeatureException;
import com.example.app.auth.SecurityConfig;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.Shift;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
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

@WebMvcTest(HandoverController.class)
@Import(SecurityConfig.class)
class HandoverControllerTest {

  private static final String GENERATE = "{\"date\":\"2026-12-02\",\"shift\":\"DAY\"}";

  @Autowired private MockMvc mockMvc;
  @MockitoBean private HandoverService service;
  @MockitoBean private UserRepository users;
  @MockitoBean private UserDetailsService userDetailsService;

  private ResultActions generate(String json) throws Exception {
    return mockMvc.perform(
        post("/api/handovers/generate")
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void ログインしていないと401() throws Exception {
    generate(GENERATE).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 本文と指摘を返す() throws Exception {
    when(service.generate(LocalDate.of(2026, 12, 2), Shift.DAY))
        .thenReturn(new HandoverGenerateResponse("本文", List.of("指摘1")));
    generate(GENERATE)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("本文"))
        .andExpect(jsonPath("$.missingItems[0]").value("指摘1"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void シフトが不正だと400() throws Exception {
    generate("{\"date\":\"2026-12-02\",\"shift\":\"MORNING\"}").andExpect(status().isBadRequest());
    generate("{\"shift\":\"DAY\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("date"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 記録がないと422() throws Exception {
    when(service.generate(any(), any())).thenThrow(new NoCareRecordsException());
    generate(GENERATE)
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.message").value("対象の記録がありません"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 通信エラーとタイムアウトは504() throws Exception {
    when(service.generate(any(), any()))
        .thenThrow(new OpenAIIoException("secret-detail", new RuntimeException()));
    generate(GENERATE)
        .andExpect(status().isGatewayTimeout())
        .andExpect(jsonPath("$.message").value(HandoverController.AI_TIMEOUT_MESSAGE))
        .andExpect(
            content()
                .string(
                    org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsString("secret-detail"))));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void APIが返したエラーは502で元のメッセージを返さない() throws Exception {
    OpenAIServiceException error = mock(OpenAIServiceException.class);
    when(error.getMessage()).thenReturn("401 invalid api key sk-secret");
    when(service.generate(any(), any())).thenThrow(error);
    generate(GENERATE)
        .andExpect(status().isBadGateway())
        .andExpect(jsonPath("$.message").value(HandoverController.AI_FAILED_MESSAGE))
        .andExpect(
            content()
                .string(
                    org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("sk-secret"))));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 設定の不足や出力の不正は502() throws Exception {
    when(service.generate(any(), any()))
        .thenThrow(new AiFeatureException("OPENAI_MODEL が設定されていません"));
    generate(GENERATE)
        .andExpect(status().isBadGateway())
        .andExpect(jsonPath("$.message").value(HandoverController.AI_FAILED_MESSAGE));
  }

  private ResultActions save(String json) throws Exception {
    return mockMvc.perform(
        post("/api/handovers").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 本文が801文字だと400で保存しない() throws Exception {
    save("{\"date\":\"2026-12-02\",\"shift\":\"DAY\",\"body\":\"" + "あ".repeat(801) + "\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("body"));
    save("{\"date\":\"2026-12-02\",\"shift\":\"DAY\",\"body\":\"\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("body"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 保存すると201() throws Exception {
    User user = new User("職員", "t@example.com", "h");
    when(users.findByEmail("t@example.com")).thenReturn(Optional.of(user));
    when(service.create(any(), any()))
        .thenReturn(
            new HandoverResponse(
                1L,
                LocalDate.of(2026, 12, 2),
                Shift.DAY,
                "本文",
                List.of("指摘"),
                "職員",
                OffsetDateTime.parse("2026-12-02T10:00:00Z"),
                OffsetDateTime.parse("2026-12-02T10:00:00Z")));
    save("{\"date\":\"2026-12-02\",\"shift\":\"DAY\",\"body\":\"本文\",\"missingItems\":[\"指摘\"]}")
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.id").value(1))
        .andExpect(jsonPath("$.createdByName").value("職員"))
        .andExpect(jsonPath("$.missingItems[0]").value("指摘"));
  }
}
