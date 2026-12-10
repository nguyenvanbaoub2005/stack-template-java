package com.example.app;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.app.ai.HandoverAiService;
import com.example.app.ai.HandoverResult;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.handover.HandoverRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Tag("integration")
@SpringBootTest
@AutoConfigureMockMvc
class HandoverIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private UserRepository users;
  @Autowired private HandoverRepository handovers;
  @MockitoBean private HandoverAiService ai;

  private void ensureUser() {
    if (!users.existsByEmail("handover-it@example.com")) {
      users.save(new User("申し送り職員", "handover-it@example.com", "hash"));
    }
  }

  private String createResident() throws Exception {
    String name = ("申送" + UUID.randomUUID()).substring(0, 20);
    String res =
        mockMvc
            .perform(
                post("/api/residents")
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"" + name + "\",\"room\":\"201号室\",\"careLevel\":3}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return res.replaceAll(".*\"id\":(\\d+).*", "$1");
  }

  @Test
  @WithMockUser(username = "handover-it@example.com")
  void 記録があるとAIの結果を返し保存はせず_保存すると本文と指摘が残る() throws Exception {
    ensureUser();
    String residentId = createResident();
    // 2031-03-04 のデータ（ほかのテストと重ならない日付）。夜勤の記録だけを入れる
    mockMvc
        .perform(
            post("/api/care-records")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":"
                        + residentId
                        + ",\"recordedAt\":\"2031-03-04T03:00:00Z\",\"shift\":\"NIGHT\",\"content\":\"夜中に1回起きた\"}"))
        .andExpect(status().isCreated());
    when(ai.generate(anyString()))
        .thenReturn(new HandoverResult("AIの本文", List.of("A：睡眠の記録がありません。")));
    long before = handovers.count();

    mockMvc
        .perform(
            post("/api/handovers/generate")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"2031-03-04\",\"shift\":\"NIGHT\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("AIの本文"))
        .andExpect(jsonPath("$.missingItems[0]").value("A：睡眠の記録がありません。"));
    ArgumentCaptor<String> input = ArgumentCaptor.forClass(String.class);
    verify(ai).generate(input.capture());
    org.assertj.core.api.Assertions.assertThat(input.getValue()).contains("夜中に1回起きた");
    org.assertj.core.api.Assertions.assertThat(handovers.count()).isEqualTo(before);

    mockMvc
        .perform(
            post("/api/handovers")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"date\":\"2031-03-04\",\"shift\":\"NIGHT\",\"body\":\"直した本文\",\"missingItems\":[\"A：睡眠の記録がありません。\",\"B：抜け漏れはありません。\"]}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.body").value("直した本文"))
        .andExpect(jsonPath("$.createdByName").value("申し送り職員"))
        .andExpect(jsonPath("$.missingItems[1]").value("B：抜け漏れはありません。"));
    org.assertj.core.api.Assertions.assertThat(handovers.count()).isEqualTo(before + 1);
  }

  @Test
  @WithMockUser(username = "handover-it@example.com")
  void 記録がないときはAIを呼ばず422() throws Exception {
    ensureUser();
    mockMvc
        .perform(
            post("/api/handovers/generate")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"2001-01-01\",\"shift\":\"EARLY\"}"))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.message").value("対象の記録がありません"));
    verify(ai, never()).generate(anyString());
  }

  @Test
  @WithMockUser(username = "handover-it@example.com")
  void 本文が801文字だと400で保存されない() throws Exception {
    ensureUser();
    long before = handovers.count();
    mockMvc
        .perform(
            post("/api/handovers")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"date\":\"2031-03-04\",\"shift\":\"DAY\",\"body\":\""
                        + "あ".repeat(801)
                        + "\"}"))
        .andExpect(status().isBadRequest());
    org.assertj.core.api.Assertions.assertThat(handovers.count()).isEqualTo(before);
  }

  private void ensureOtherUser() {
    if (!users.existsByEmail("handover-it-other@example.com")) {
      users.save(new User("別の職員", "handover-it-other@example.com", "hash"));
    }
  }

  @Test
  void 別の職員が保存した申し送りも履歴と詳細で見られ_無いidは404() throws Exception {
    ensureUser();
    ensureOtherUser();
    String res =
        mockMvc
            .perform(
                post("/api/handovers")
                    .with(SecurityMockMvcRequestPostProcessors.user("handover-it@example.com"))
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        "{\"date\":\"2099-01-01\",\"shift\":\"DAY\",\"body\":\"履歴の本文\",\"missingItems\":[\"指摘A\"]}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = res.replaceAll(".*\"id\":(\\d+).*", "$1");

    var other = SecurityMockMvcRequestPostProcessors.user("handover-it-other@example.com");
    mockMvc
        .perform(get("/api/handovers").with(other))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].id").value(Long.parseLong(id)))
        .andExpect(jsonPath("$.items[0].createdByName").value("申し送り職員"))
        .andExpect(jsonPath("$.items[0].excerpt").value("履歴の本文"));
    mockMvc
        .perform(get("/api/handovers/" + id).with(other))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("履歴の本文"))
        .andExpect(jsonPath("$.missingItems[0]").value("指摘A"));
    mockMvc.perform(get("/api/handovers/999999999").with(other)).andExpect(status().isNotFound());
  }

  @Test
  void 別の職員が本文を編集でき_指摘は変わらず_削除すると履歴から消える() throws Exception {
    ensureUser();
    ensureOtherUser();
    String res =
        mockMvc
            .perform(
                post("/api/handovers")
                    .with(SecurityMockMvcRequestPostProcessors.user("handover-it@example.com"))
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        "{\"date\":\"2099-01-02\",\"shift\":\"DAY\",\"body\":\"元の本文\",\"missingItems\":[\"指摘A\"]}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = res.replaceAll(".*\"id\":(\\d+).*", "$1");
    var other = SecurityMockMvcRequestPostProcessors.user("handover-it-other@example.com");

    mockMvc
        .perform(
            put("/api/handovers/" + id)
                .with(other)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"直した本文\",\"missingItems\":[\"書き換え\"]}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.body").value("直した本文"))
        .andExpect(jsonPath("$.missingItems[0]").value("指摘A"))
        .andExpect(jsonPath("$.createdByName").value("申し送り職員"));
    mockMvc
        .perform(
            put("/api/handovers/" + id)
                .with(other)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"" + "あ".repeat(801) + "\"}"))
        .andExpect(status().isBadRequest());
    mockMvc
        .perform(get("/api/handovers/" + id).with(other))
        .andExpect(jsonPath("$.body").value("直した本文"));

    mockMvc
        .perform(delete("/api/handovers/" + id).with(other).with(csrf()))
        .andExpect(status().isNoContent());
    mockMvc.perform(get("/api/handovers/" + id).with(other)).andExpect(status().isNotFound());
    mockMvc
        .perform(delete("/api/handovers/" + id).with(other).with(csrf()))
        .andExpect(status().isNotFound());
  }

  @Test
  @WithMockUser(username = "handover-it@example.com")
  void ケア記録を編集と削除したあとの申し送り作成に変更が反映される() throws Exception {
    ensureUser();
    String residentId = createResident();
    String created =
        mockMvc
            .perform(
                post("/api/care-records")
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        "{\"residentId\":"
                            + residentId
                            + ",\"recordedAt\":\"2031-03-06T03:00:00Z\",\"shift\":\"NIGHT\",\"content\":\"編集前の記録\"}"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String recordId = created.replaceAll(".*\"id\":(\\d+).*", "$1");
    when(ai.generate(anyString())).thenReturn(new HandoverResult("本文", List.of()));
    String generate = "{\"date\":\"2031-03-06\",\"shift\":\"NIGHT\"}";

    mockMvc
        .perform(
            put("/api/care-records/" + recordId)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"residentId\":"
                        + residentId
                        + ",\"recordedAt\":\"2031-03-06T03:00:00Z\",\"shift\":\"NIGHT\",\"content\":\"編集後の記録\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content").value("編集後の記録"));
    mockMvc
        .perform(
            post("/api/handovers/generate")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(generate))
        .andExpect(status().isOk());
    ArgumentCaptor<String> input = ArgumentCaptor.forClass(String.class);
    verify(ai).generate(input.capture());
    org.assertj.core.api.Assertions.assertThat(input.getValue())
        .contains("編集後の記録")
        .doesNotContain("編集前の記録");

    mockMvc
        .perform(delete("/api/care-records/" + recordId).with(csrf()))
        .andExpect(status().isNoContent());
    mockMvc
        .perform(
            post("/api/handovers/generate")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(generate))
        .andExpect(status().isUnprocessableEntity());
    mockMvc
        .perform(delete("/api/care-records/" + recordId).with(csrf()))
        .andExpect(status().isNotFound());
  }
}
