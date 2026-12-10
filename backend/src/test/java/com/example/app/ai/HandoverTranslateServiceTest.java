package com.example.app.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class HandoverTranslateServiceTest {

  @Test
  void モックのときは決まった翻訳を返しOpenAIを呼ばない() {
    // API キーもモデルも無い設定。本物を呼ぶと失敗するので、呼ばれていないことが分かる
    var service = new HandoverTranslateService(new AiClient("", "", true));
    HandoverTranslation en = service.translate("本文", List.of("指摘1", "指摘2"), "en");
    assertThat(en.body()).isEqualTo(HandoverTranslateMock.EN_BODY);
    assertThat(en.missingItems()).hasSize(2);
    HandoverTranslation vi = service.translate("本文", List.of("指摘1"), "vi");
    assertThat(vi.body()).isEqualTo(HandoverTranslateMock.VI_BODY);
    assertThat(vi.missingItems()).hasSize(1);
  }

  @Test
  void モデルが無いときはAiFeatureExceptionにする() {
    var service = new HandoverTranslateService(new AiClient("key", "", false));
    assertThatThrownBy(() -> service.translate("本文", List.of(), "en"))
        .isInstanceOf(AiFeatureException.class);
  }

  @Test
  void 本文が空か長すぎるか指摘が無いと失敗にする() {
    assertThatThrownBy(
            () -> HandoverTranslateService.validate(new HandoverTranslation(" ", List.of())))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(
            () ->
                HandoverTranslateService.validate(
                    new HandoverTranslation(
                        "a".repeat(HandoverTranslateService.BODY_MAX + 1), List.of())))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(
            () -> HandoverTranslateService.validate(new HandoverTranslation("text", null)))
        .isInstanceOf(AiFeatureException.class);
  }

  @Test
  void 指摘の空行を除いて返す() {
    HandoverTranslation result =
        HandoverTranslateService.validate(
            new HandoverTranslation("text", Arrays.asList(" a ", "", null, "b")));
    assertThat(result.missingItems()).containsExactly("a", "b");
  }

  @Test
  void 入力に翻訳先と本文と指摘を入れる() {
    String input = HandoverTranslateService.toInputText("本文です", List.of("指摘A"), "vi");
    assertThat(input).contains("ベトナム語").contains("本文です").contains("指摘A");
    assertThat(HandoverTranslateService.toInputText("x", List.of(), "en")).contains("英語");
  }

  @Test
  void プロンプトに翻訳の決まりが入っている() {
    assertThat(HandoverTranslatePrompts.INSTRUCTIONS)
        .contains("足さない")
        .contains("曖昧なまま")
        .contains("同じ件数")
        .contains("職員")
        .contains("利用者")
        .contains("日本語の文字")
        .contains("ローマ字")
        .contains("号室")
        .contains("10時");
  }

  @Test
  void ベトナム語の記号が文字から離れた形で返ってきたら1文字にまとめる() {
    // "ê" + 結合記号（グレイブ）の形 → "ề" の1文字
    String decomposed = "vê\u0300 gia\u0302\u0301c";
    HandoverTranslation result =
        HandoverTranslateService.validate(new HandoverTranslation(decomposed, List.of(decomposed)));
    assertThat(result.body()).isEqualTo("v\u1EC1 gi\u1EA5c");
    assertThat(result.missingItems().get(0)).isEqualTo("v\u1EC1 gi\u1EA5c");
  }
}
