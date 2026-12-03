package com.example.app.resident;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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

@WebMvcTest(ResidentController.class)
@Import(SecurityConfig.class)
class ResidentControllerTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private ResidentService service;
  @MockitoBean private UserRepository users;
  @MockitoBean private UserDetailsService userDetailsService;

  @Test
  void ログインしていないと401() throws Exception {
    mockMvc.perform(get("/api/residents")).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 一覧を返す() throws Exception {
    when(service.list(0))
        .thenReturn(
            new PageResponse<>(List.of(new ResidentResponse(1L, "さとう", "201", 3, null)), 0, 1, 1));
    mockMvc
        .perform(get("/api/residents"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].name").value("さとう"))
        .andExpect(jsonPath("$.totalItems").value(1));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 氏名が空だと項目つきの400() throws Exception {
    mockMvc
        .perform(
            post("/api/residents")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("name"));
    verify(service, never()).create(any(), any());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 注意事項が201文字だと400() throws Exception {
    mockMvc
        .perform(
            post("/api/residents")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"a\",\"notes\":\"" + "あ".repeat(201) + "\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("notes"));
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void 登録できる() throws Exception {
    User user = new User("職員", "t@example.com", "h");
    when(users.findByEmail("t@example.com")).thenReturn(Optional.of(user));
    when(service.create(any(), any()))
        .thenReturn(new ResidentResponse(1L, "さとう", "201", 3, "memo"));
    mockMvc
        .perform(
            post("/api/residents")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"さとう\",\"room\":\"201\",\"careLevel\":3,\"notes\":\"memo\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.id").value(1));
  }
}
