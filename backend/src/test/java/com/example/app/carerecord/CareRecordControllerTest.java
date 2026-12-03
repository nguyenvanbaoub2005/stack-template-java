package com.example.app.carerecord;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.auth.SecurityConfig;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.PageResponse;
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
}
