package com.example.app.carerecord;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.auth.SecurityConfig;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.PageResponse;
import com.example.app.common.Shift;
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

@WebMvcTest(CareRecordController.class)
@Import(SecurityConfig.class)
class CareRecordControllerTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private CareRecordService service;
  @MockitoBean private UserRepository users;
  @MockitoBean private UserDetailsService userDetailsService;

  @Test
  @WithMockUser(username = "t@example.com")
  void シフトが不正だと400() throws Exception {
    mockMvc
        .perform(get("/api/care-records").param("shift", "MORNING"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("shift"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 一覧を返す() throws Exception {
    when(service.list(0, null, null))
        .thenReturn(new PageResponse<CareRecordResponse>(List.of(), 0, 0, 0));
    mockMvc.perform(get("/api/care-records")).andExpect(status().isOk());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 記録テキストが空だと400() throws Exception {
    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":1,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\"\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("content"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 記録テキストが1001文字だと400() throws Exception {
    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":1,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\""
                        + "あ".repeat(1001)
                        + "\"}"))
        .andExpect(status().isBadRequest());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 利用者がいないと400() throws Exception {
    when(users.findByEmail("t@example.com"))
        .thenReturn(Optional.of(new User("職員", "t@example.com", "h")));
    when(service.create(any(), any())).thenReturn(Optional.empty());
    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":99,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\"x\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("residentId"));
  }

  private static final String BODY =
      "{\"residentId\":1,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\"x\"}";

  private org.springframework.test.web.servlet.ResultActions update(long id, String json)
      throws Exception {
    return mockMvc.perform(
        put("/api/care-records/" + id)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void 編集と削除はログインしていないと401() throws Exception {
    update(1, BODY).andExpect(status().isUnauthorized());
    mockMvc
        .perform(delete("/api/care-records/1").with(csrf()))
        .andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 編集すると200() throws Exception {
    var record =
        new CareRecordResponse(
            1L, 1L, "さとう", OffsetDateTime.parse("2026-12-02T01:00:00Z"), Shift.DAY, "x", "職員");
    when(service.update(any(), any()))
        .thenReturn(
            new CareRecordService.UpdateOutcome(CareRecordService.UpdateResult.UPDATED, record));
    update(1, BODY)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content").value("x"))
        .andExpect(jsonPath("$.residentName").value("さとう"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 編集で記録テキストが空か1001文字だと400() throws Exception {
    update(
            1,
            "{\"residentId\":1,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\"\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("content"));
    update(
            1,
            "{\"residentId\":1,\"recordedAt\":\"2026-12-02T01:00:00Z\",\"shift\":\"DAY\",\"content\":\""
                + "あ".repeat(1001)
                + "\"}")
        .andExpect(status().isBadRequest());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 編集で記録や利用者が無いとき() throws Exception {
    when(service.update(any(), any()))
        .thenReturn(
            new CareRecordService.UpdateOutcome(
                CareRecordService.UpdateResult.RECORD_NOT_FOUND, null));
    update(2, BODY).andExpect(status().isNotFound());
    when(service.update(any(), any()))
        .thenReturn(
            new CareRecordService.UpdateOutcome(
                CareRecordService.UpdateResult.RESIDENT_NOT_FOUND, null));
    update(1, BODY)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("residentId"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 削除すると204_無いidは404() throws Exception {
    when(service.delete(1L)).thenReturn(true);
    when(service.delete(2L)).thenReturn(false);
    mockMvc.perform(delete("/api/care-records/1").with(csrf())).andExpect(status().isNoContent());
    mockMvc.perform(delete("/api/care-records/2").with(csrf())).andExpect(status().isNotFound());
  }
}
