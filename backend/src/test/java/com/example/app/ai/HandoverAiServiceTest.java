package com.example.app.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.app.common.Limits;
import com.openai.models.responses.ResponseCreateParams;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class HandoverAiServiceTest {

  @Test
  void モックのときは決まった出力を返しOpenAIを呼ばない() {
    // API キーもモデルも無い設定。本物を呼ぶと失敗するので、呼ばれていないことが分かる
    HandoverResult result = new HandoverAiService(new AiClient("", "", true)).generate("記録");
    assertThat(result).isEqualTo(HandoverMock.result());
    assertThat(result.missingItems()).hasSize(3);
  }

  @Test
  void モックの本文は文字数の上限に収まり見出しの順に並ぶ() {
    String body = HandoverMock.BODY;
    assertThat(body.length()).isLessThanOrEqualTo(Limits.HANDOVER_BODY_MAX);
    assertThat(body.indexOf("■ 緊急性が高い"))
        .isLessThan(body.indexOf("■ 重要"))
        .isLessThan(body.indexOf("■ 変化・その他"));
    assertThat(body).doesNotContain("睡眠、服薬の記録がありません");
  }

  @Test
  void モデルが無いときはAiFeatureExceptionにする() {
    HandoverAiService service = new HandoverAiService(new AiClient("key", "", false));
    assertThatThrownBy(() -> service.generate("記録")).isInstanceOf(AiFeatureException.class);
  }

  @Test
  void 本文が空だと失敗にする() {
    assertThatThrownBy(() -> HandoverAiService.validate(new HandoverResult(" ", List.of())))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(() -> HandoverAiService.validate(new HandoverResult(null, List.of())))
        .isInstanceOf(AiFeatureException.class);
  }

  @Test
  void 本文が801文字だと失敗にし800文字なら通す() {
    assertThatThrownBy(
            () ->
                HandoverAiService.validate(
                    new HandoverResult("あ".repeat(Limits.HANDOVER_BODY_MAX + 1), List.of())))
        .isInstanceOf(AiFeatureException.class);
    assertThat(
            HandoverAiService.validate(
                    new HandoverResult("あ".repeat(Limits.HANDOVER_BODY_MAX), List.of()))
                .body())
        .hasSize(Limits.HANDOVER_BODY_MAX);
  }

  @Test
  void 指摘の形式が不正だと失敗にし空行は除く() {
    assertThatThrownBy(() -> HandoverAiService.validate(new HandoverResult("本文", null)))
        .isInstanceOf(AiFeatureException.class);
    assertThat(
            HandoverAiService.validate(
                    new HandoverResult("本文", Arrays.asList("A：睡眠の記録がありません。", " ", null)))
                .missingItems())
        .containsExactly("A：睡眠の記録がありません。");
  }

  @Test
  void プロンプトに規約の項目が入っている() {
    String p = HandoverPrompts.INSTRUCTIONS;
    assertThat(p).contains("食事・水分・排泄・睡眠・服薬");
    assertThat(p.indexOf("■ 緊急性が高い"))
        .isLessThan(p.indexOf("■ 重要"))
        .isLessThan(p.indexOf("■ 変化・その他"));
    assertThat(p).contains("■ 所感", "要観察", "食事量を確認してください", "問題なし", "800");
  }

  @Test
  void プロンプトに要観察を必ず書く決まりと見出しの書き方が入っている() {
    String p = HandoverPrompts.INSTRUCTIONS;
    assertThat(p).contains("発熱の疑い", "必ず「要観察：」の行を書く", "「（仮名）」と要介護度は", "空行を1行");
  }

  @Test
  void プロンプトに言い換えない決まり_引用を変えない決まり_形の例が入っている() {
    String p = HandoverPrompts.INSTRUCTIONS;
    assertThat(p).contains("同じ意味の別の言葉に言い換えない", "1文字も変えない", "やさしい日本語（N3以下）", "【本文（body）の形の例】");
  }

  @Test
  void プロンプトに英語やベトナム語の記録を日本語にする決まりが入っている() {
    String p = HandoverPrompts.INSTRUCTIONS;
    assertThat(p).contains("英語やベトナム語", "必ず日本語だけ", "足さない", "刻みではなく", "居室を省かない");
  }

  @Test
  void 出力の形からStructuredOutputsのスキーマを作れる() {
    var params =
        ResponseCreateParams.builder()
            .model("test-model")
            .input("x")
            .text(HandoverResult.class)
            .build();
    assertThat(params.rawParams().text()).isPresent();
  }
}
