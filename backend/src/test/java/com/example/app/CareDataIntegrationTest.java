package com.example.app;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.handover.HandoverRepository;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

@Tag("integration")
@SpringBootTest
@AutoConfigureMockMvc
class CareDataIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private UserRepository users;
  @Autowired private HandoverRepository handovers;

  @Test
  @WithMockUser(username = "care-it@example.com")
  void 利用者とケア記録を登録して絞り込める() throws Exception {
    if (!users.existsByEmail("care-it@example.com")) {
      users.save(new User("統合職員", "care-it@example.com", "hash"));
    }
    String name = ("テスト" + UUID.randomUUID()).substring(0, 20);
    String res =
        mockMvc
            .perform(
                post("/api/residents")
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"" + name + "\",\"careLevel\":2}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = res.replaceAll(".*\"id\":(\\d+).*", "$1");

    // 2026-12-02 23:30 JST = 2026-12-02T14:30Z
    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":"
                        + id
                        + ",\"recordedAt\":\"2026-12-02T14:30:00Z\",\"shift\":\"NIGHT\",\"content\":\"よく眠った\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.createdByName").value("統合職員"));

    mockMvc
        .perform(get("/api/care-records").param("date", "2026-12-02").param("shift", "NIGHT"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].content").value("よく眠った"));
    mockMvc
        .perform(get("/api/care-records").param("date", "2026-12-03").param("shift", "NIGHT"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[?(@.residentId==" + id + ")]").isEmpty());
  }

  @Test
  @WithMockUser(username = "care-it@example.com")
  void 利用者を編集でき_削除するとケア記録も消えるが申し送りは残る() throws Exception {
    if (!users.existsByEmail("care-it@example.com")) {
      users.save(new User("統合職員", "care-it@example.com", "hash"));
    }
    String name = ("編集" + UUID.randomUUID()).substring(0, 20);
    String res =
        mockMvc
            .perform(
                post("/api/residents")
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"" + name + "\",\"careLevel\":2}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = res.replaceAll(".*\"id\":(\\d+).*", "$1");

    mockMvc
        .perform(
            put("/api/residents/" + id)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "改\",\"room\":\"305号室\",\"careLevel\":4}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value(name + "改"))
        .andExpect(jsonPath("$.room").value("305号室"))
        .andExpect(jsonPath("$.careLevel").value(4));
    mockMvc
        .perform(
            put("/api/residents/" + id)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\"}"))
        .andExpect(status().isBadRequest());
    mockMvc
        .perform(
            put("/api/residents/999999999")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"x\"}"))
        .andExpect(status().isNotFound());

    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":"
                        + id
                        + ",\"recordedAt\":\"2031-04-05T03:00:00Z\",\"shift\":\"NIGHT\",\"content\":\"削除される記録\"}"))
        .andExpect(status().isCreated());
    mockMvc
        .perform(
            post("/api/handovers")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"date\":\"2031-04-05\",\"shift\":\"NIGHT\",\"body\":\"残る申し送り\",\"missingItems\":[]}"))
        .andExpect(status().isCreated());
    long handoversBefore = handovers.count();

    mockMvc.perform(delete("/api/residents/" + id).with(csrf())).andExpect(status().isNoContent());
    mockMvc
        .perform(get("/api/care-records").param("date", "2031-04-05").param("shift", "NIGHT"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[?(@.residentId==" + id + ")]").isEmpty());
    org.assertj.core.api.Assertions.assertThat(handovers.count()).isEqualTo(handoversBefore);
    mockMvc.perform(delete("/api/residents/" + id).with(csrf())).andExpect(status().isNotFound());
  }
}
