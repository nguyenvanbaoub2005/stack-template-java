package com.example.app.health;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.auth.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.CannotGetJdbcConnectionException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

// ユニットテストではデータベースにつながず、JdbcTemplate を偽物に置き換える
@WebMvcTest(HealthController.class)
@Import(SecurityConfig.class)
class HealthControllerTest {

  @Autowired private MockMvc mockMvc;

  @MockitoBean private JdbcTemplate jdbcTemplate;

  @MockitoBean private UserDetailsService userDetailsService;

  @Test
  void データベースにつながると200とokを返す() throws Exception {
    when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class))).thenReturn(1);

    mockMvc
        .perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ok"))
        .andExpect(jsonPath("$.database").value("ok"));
  }

  @Test
  void データベースにつながらないと503を返す() throws Exception {
    when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class)))
        .thenThrow(new CannotGetJdbcConnectionException("connection failed"));

    mockMvc
        .perform(get("/api/health"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.database").value("error"));
  }
}
