package com.example.app.auth;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

// ユニットテストではデータベースにつながず、UserRepository を偽物に置き換える
@WebMvcTest(AuthController.class)
@Import(SecurityConfig.class)
class AuthControllerTest {

  @Autowired private MockMvc mockMvc;

  @MockitoBean private UserRepository users;

  @MockitoBean private UserDetailsService userDetailsService;

  @Test
  void ログインしていないと401を返す() throws Exception {
    mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(username = "t@example.com")
  void ログインしていると自分の情報を返す() throws Exception {
    when(users.findByEmail("t@example.com"))
        .thenReturn(Optional.of(new User("テスト", "t@example.com", "hash")));

    mockMvc
        .perform(get("/api/auth/me"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("テスト"))
        .andExpect(jsonPath("$.email").value("t@example.com"));
  }

  @Test
  void 登録できる() throws Exception {
    when(users.existsByEmail("t@example.com")).thenReturn(false);
    when(users.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

    mockMvc
        .perform(
            post("/api/auth/register")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"name\":\"テスト\",\"email\":\"T@example.com\",\"password\":\"password-1234\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.email").value("t@example.com"));
  }

  @Test
  void CSRFのトークンが無いと登録できない() throws Exception {
    mockMvc
        .perform(
            post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"name\":\"テスト\",\"email\":\"t@example.com\",\"password\":\"password-1234\"}"))
        .andExpect(status().isForbidden());
  }

  @Test
  void 同じメールアドレスでは登録できない() throws Exception {
    when(users.existsByEmail("t@example.com")).thenReturn(true);

    mockMvc
        .perform(
            post("/api/auth/register")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"name\":\"テスト\",\"email\":\"t@example.com\",\"password\":\"password-1234\"}"))
        .andExpect(status().isConflict());
  }
}
