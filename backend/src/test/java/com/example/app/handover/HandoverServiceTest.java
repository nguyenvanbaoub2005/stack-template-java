package com.example.app.handover;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.app.ai.HandoverAiService;
import com.example.app.ai.HandoverResult;
import com.example.app.auth.User;
import com.example.app.carerecord.CareRecord;
import com.example.app.carerecord.CareRecordRepository;
import com.example.app.common.Shift;
import com.example.app.resident.Resident;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class HandoverServiceTest {

  private static final LocalDate DATE = LocalDate.of(2026, 12, 2);

  private final HandoverRepository handovers = mock(HandoverRepository.class);
  private final CareRecordRepository records = mock(CareRecordRepository.class);
  private final HandoverAiService ai = mock(HandoverAiService.class);
  private final HandoverService service = new HandoverService(handovers, records, ai);

  private static CareRecord record(Resident r, String content) {
    return new CareRecord(
        r,
        OffsetDateTime.parse("2026-12-02T01:00:00Z"),
        Shift.DAY,
        content,
        new User("職員", "s@example.com", "h"));
  }

  @Test
  void 記録が0件のときはAIを呼ばずに例外にする() {
    when(records.findForHandover(any(), any(), any())).thenReturn(List.of());
    assertThatThrownBy(() -> service.generate(DATE, Shift.DAY))
        .isInstanceOf(NoCareRecordsException.class)
        .hasMessage("対象の記録がありません");
    verify(ai, never()).generate(anyString());
    verify(handovers, never()).save(any());
  }

  @Test
  void 日本時間の1日の範囲で検索しAIの結果を保存せずに返す() {
    when(records.findForHandover(any(), any(), any()))
        .thenReturn(List.of(record(new Resident("佐藤 花子", "201号室", 4, "", null), "朝食は少し食べた。")));
    when(ai.generate(anyString())).thenReturn(new HandoverResult("本文", List.of("指摘")));

    HandoverGenerateResponse response = service.generate(DATE, Shift.DAY);

    assertThat(response.body()).isEqualTo("本文");
    assertThat(response.missingItems()).containsExactly("指摘");
    ArgumentCaptor<OffsetDateTime> from = ArgumentCaptor.forClass(OffsetDateTime.class);
    ArgumentCaptor<OffsetDateTime> to = ArgumentCaptor.forClass(OffsetDateTime.class);
    verify(records).findForHandover(from.capture(), to.capture(), any());
    assertThat(from.getValue().toInstant())
        .isEqualTo(OffsetDateTime.parse("2026-12-01T15:00:00Z").toInstant());
    assertThat(to.getValue().toInstant())
        .isEqualTo(OffsetDateTime.parse("2026-12-02T15:00:00Z").toInstant());
    verify(handovers, never()).save(any());
  }

  @Test
  void AIに送る文章は利用者ごとにまとまる() {
    Resident sato = new Resident("佐藤 花子", "201号室", 4, "", null);
    Resident tanaka = new Resident("田中 一郎", null, null, "", null);
    String text =
        HandoverService.toInputText(
            DATE,
            Shift.DAY,
            List.of(record(sato, "朝食は少し食べた。"), record(sato, "お茶を飲んだ。"), record(tanaka, "ふらついた。")));
    assertThat(text).contains("2026年12月2日（水）日勤");
    assertThat(text).contains("【佐藤 花子さん（仮名）／201号室／要介護4】\n朝食は少し食べた。\nお茶を飲んだ。\n");
    assertThat(text).contains("【田中 一郎さん（仮名）】\nふらついた。");
  }

  @Test
  void 指摘は改行でつないで保存し配列に戻す() {
    assertThat(HandoverService.joinMissingItems(List.of("A", " B\nC ", ""))).isEqualTo("A\nB C");
    assertThat(HandoverService.joinMissingItems(List.of())).isNull();
    assertThat(HandoverService.joinMissingItems(null)).isNull();
    assertThat(HandoverService.splitMissingItems("A\nB")).containsExactly("A", "B");
    assertThat(HandoverService.splitMissingItems(null)).isEmpty();
  }

  @Test
  void 一覧の抜粋は改行を空白にし_100文字を超えたら切って省略記号をつける() {
    assertThat(HandoverService.excerpt("一行目\n\n  二行目\n")).isEqualTo("一行目 二行目");
    assertThat(HandoverService.excerpt("あ".repeat(100))).isEqualTo("あ".repeat(100));
    assertThat(HandoverService.excerpt("あ".repeat(101))).isEqualTo("あ".repeat(100) + "…");
    // サロゲートペアの文字も、途中で切らない
    assertThat(HandoverService.excerpt("𠮷".repeat(101))).isEqualTo("𠮷".repeat(100) + "…");
  }
}
