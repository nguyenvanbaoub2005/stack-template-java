package com.example.app.handover;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.AiFeatureException;
import com.example.app.auth.SecurityConfig;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.PageResponse;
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

  @Test
  void 履歴と詳細はログインしていないと401() throws Exception {
    mockMvc.perform(get("/api/handovers")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/handovers/1")).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 履歴を返す() throws Exception {
    when(service.list(0))
        .thenReturn(
            new PageResponse<>(
                List.of(
                    new HandoverListItem(
                        1L,
                        LocalDate.of(2026, 12, 2),
                        Shift.DAY,
                        "職員",
                        OffsetDateTime.parse("2026-12-02T10:00:00Z"),
                        "本文の先頭")),
                0,
                1,
                1));
    mockMvc
        .perform(get("/api/handovers"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].createdByName").value("職員"))
        .andExpect(jsonPath("$.totalPages").value(1));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 詳細を返し_無ければ404() throws Exception {
    when(service.find(1L))
        .thenReturn(
            Optional.of(
                new HandoverResponse(
                    1L,
                    LocalDate.of(2026, 12, 2),
                    Shift.DAY,
                    "本文",
                    List.of("指摘"),
                    "職員",
                    OffsetDateTime.parse("2026-12-02T10:00:00Z"),
                    OffsetDateTime.parse("2026-12-02T10:00:00Z"))));
    when(service.find(2L)).thenReturn(Optional.empty());
    mockMvc
        .perform(get("/api/handovers/1"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("本文"));
    mockMvc.perform(get("/api/handovers/2")).andExpect(status().isNotFound());
  }

  private ResultActions update(long id, String json) throws Exception {
    return mockMvc.perform(
        put("/api/handovers/" + id)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void 編集と削除はログインしていないと401() throws Exception {
    update(1, "{\"body\":\"本文\"}").andExpect(status().isUnauthorized());
    mockMvc.perform(delete("/api/handovers/1").with(csrf())).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 本文を編集すると200() throws Exception {
    when(service.updateBody(1L, "直した本文"))
        .thenReturn(
            Optional.of(
                new HandoverResponse(
                    1L,
                    LocalDate.of(2026, 12, 2),
                    Shift.DAY,
                    "直した本文",
                    List.of("指摘"),
                    "職員",
                    OffsetDateTime.parse("2026-12-02T10:00:00Z"),
                    OffsetDateTime.parse("2026-12-03T10:00:00Z"))));
    update(1, "{\"body\":\"直した本文\"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("直した本文"))
        .andExpect(jsonPath("$.missingItems[0]").value("指摘"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 編集で本文が空か801文字だと400_無いidは404() throws Exception {
    update(1, "{\"body\":\"\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("body"));
    update(1, "{\"body\":\"" + "あ".repeat(801) + "\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("body"));
    when(service.updateBody(2L, "本文")).thenReturn(Optional.empty());
    update(2, "{\"body\":\"本文\"}").andExpect(status().isNotFound());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 削除すると204_無いidは404() throws Exception {
    when(service.delete(1L)).thenReturn(true);
    when(service.delete(2L)).thenReturn(false);
    mockMvc.perform(delete("/api/handovers/1").with(csrf())).andExpect(status().isNoContent());
    mockMvc.perform(delete("/api/handovers/2").with(csrf())).andExpect(status().isNotFound());
  }
}
