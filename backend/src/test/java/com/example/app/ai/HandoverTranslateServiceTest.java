package com.example.app.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class HandoverTranslateServiceTest {

  @Test
  void 抜粋をまとめて翻訳するとき_モックは入力と同じ件数を返す() {
    var service = new HandoverTranslateService(new AiClient("", "", true));
    assertThat(service.translateTexts(List.of("a", "b", "c"), "en"))
        .containsExactly("Mock translation 1", "Mock translation 2", "Mock translation 3");
    assertThat(service.translateTexts(List.of("a"), "vi")).containsExactly("Bản dịch mẫu 1");
    assertThat(service.translateTexts(List.of("a"), "id")).containsExactly("Terjemahan contoh 1");
    assertThat(service.translateTexts(List.of("a"), "ms")).containsExactly("Contoh terjemahan 1");
  }

  @Test
  void 翻訳先の言語名はインドネシア語とマレー語を区別する() {
    assertThat(HandoverTranslateService.languageName("en")).isEqualTo("英語");
    assertThat(HandoverTranslateService.languageName("vi")).isEqualTo("ベトナム語");
    assertThat(HandoverTranslateService.languageName("id")).contains("インドネシア語");
    assertThat(HandoverTranslateService.languageName("ms")).contains("マレー語");
    assertThat(HandoverTranslatePrompts.TEXTS_INSTRUCTIONS).contains("インドネシア語とマレー語は別の言語として訳す");
  }

  @Test
  void 抜粋の翻訳でモデルが無いときはAiFeatureExceptionにする() {
    var service = new HandoverTranslateService(new AiClient("key", "", false));
    assertThatThrownBy(() -> service.translateTexts(List.of("a"), "en"))
        .isInstanceOf(AiFeatureException.class);
  }

  @Test
  void 抜粋の翻訳は件数が合わないか空があると失敗にし_記号をNFCにそろえる() {
    assertThatThrownBy(
            () -> HandoverTranslateService.validateTexts(new TextsTranslation(List.of("a")), 2))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(() -> HandoverTranslateService.validateTexts(null, 1))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(
            () ->
                HandoverTranslateService.validateTexts(
                    new TextsTranslation(Arrays.asList("a", " ")), 2))
        .isInstanceOf(AiFeatureException.class);
    assertThatThrownBy(
            () ->
                HandoverTranslateService.validateTexts(
                    new TextsTranslation(Arrays.asList("a", null)), 2))
        .isInstanceOf(AiFeatureException.class);
    assertThat(
            HandoverTranslateService.validateTexts(
                new TextsTranslation(List.of("v\u00EA\u0300")), 1))
        .containsExactly("v\u1EC1");
  }

  @Test
  void 抜粋の入力に番号と翻訳先が入り_プロンプトに決まりが入っている() {
    String input = HandoverTranslateService.toTextsInput(List.of("一つ目", "二つ目"), "vi");
    assertThat(input).contains("ベトナム語").contains("=== 1 ===\n一つ目").contains("=== 2 ===\n二つ目");
    assertThat(HandoverTranslatePrompts.TEXTS_INSTRUCTIONS)
        .contains("同じ件数・同じ順番", "足さない", "日本語の文字", "ローマ字", "切れたまま訳す", "Sato Ryoko-san", "長音記号");
  }
}
