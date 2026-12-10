package com.example.app.ai;

import com.openai.errors.OpenAIException;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import com.openai.models.responses.ResponseCreateParams;
import com.openai.models.responses.StructuredResponseCreateParams;
import java.text.Normalizer;
import java.util.List;
import org.springframework.stereotype.Service;

/** 保存済みの申し送り（または確認前の下書き）を、参考のために翻訳する。何も保存しない。原文が正式な記録。 */
@Service
public class HandoverTranslateService {

  /** 翻訳の本文の上限。画面に出すだけなので、申し送りの800文字より余裕を持たせる。 */
  static final int BODY_MAX = 4000;

  private final AiClient aiClient;

  public HandoverTranslateService(AiClient aiClient) {
    this.aiClient = aiClient;
  }

  /**
   * @param lang 翻訳先。"en" か "vi"
   * @throws OpenAIIoException 通信エラー・タイムアウト（コントローラーが 504 にする）
   * @throws OpenAIServiceException API が返したエラー（502）
   * @throws AiFeatureException 設定がない、出力が決まりを守っていない、など（502）
   */
  public HandoverTranslation translate(String body, List<String> missingItems, String lang) {
    List<String> items = missingItems == null ? List.of() : missingItems;
    if (aiClient.isMock()) {
      return HandoverTranslateMock.result(lang, items.size());
    }
    try {
      StructuredResponseCreateParams<HandoverTranslation> params =
          ResponseCreateParams.builder()
              .model(aiClient.model())
              .instructions(HandoverTranslatePrompts.INSTRUCTIONS)
              .input(toInputText(body, items, lang))
              .text(HandoverTranslation.class)
              .build();
      HandoverTranslation result =
          aiClient.client().responses().create(params).output().stream()
              .flatMap(item -> item.message().stream())
              .flatMap(message -> message.content().stream())
              .flatMap(content -> content.outputText().stream())
              .findFirst()
              .orElseThrow(() -> new AiFeatureException("AI の出力がありません。"));
      return validate(result);
    } catch (OpenAIIoException | OpenAIServiceException | AiFeatureException e) {
      throw e;
    } catch (OpenAIException | IllegalStateException e) {
      throw new AiFeatureException("AI の呼び出しを完了できませんでした。", e);
    }
  }

  /**
   * 短い文を、まとめて翻訳する（入力と同じ件数・同じ順番で返す）。何も保存しない（覚えるのは TranslationService）。
   *
   * @param lang 翻訳先。"en" か "vi"
   */
  public List<String> translateTexts(List<String> texts, String lang) {
    if (aiClient.isMock()) {
      return HandoverTranslateMock.texts(lang, texts.size()).texts();
    }
    try {
      StructuredResponseCreateParams<TextsTranslation> params =
          ResponseCreateParams.builder()
              .model(aiClient.model())
              .instructions(HandoverTranslatePrompts.TEXTS_INSTRUCTIONS)
              .input(toTextsInput(texts, lang))
              .text(TextsTranslation.class)
              .build();
      TextsTranslation result =
          aiClient.client().responses().create(params).output().stream()
              .flatMap(item -> item.message().stream())
              .flatMap(message -> message.content().stream())
              .flatMap(content -> content.outputText().stream())
              .findFirst()
              .orElseThrow(() -> new AiFeatureException("AI の出力がありません。"));
      return validateTexts(result, texts.size());
    } catch (OpenAIIoException | OpenAIServiceException | AiFeatureException e) {
      throw e;
    } catch (OpenAIException | IllegalStateException e) {
      throw new AiFeatureException("AI の呼び出しを完了できませんでした。", e);
    }
  }

  static String toTextsInput(List<String> texts, String lang) {
    StringBuilder sb = new StringBuilder();
    sb.append("翻訳先：").append("vi".equals(lang) ? "ベトナム語" : "英語").append("\n\n");
    for (int i = 0; i < texts.size(); i++) {
      sb.append("=== ").append(i + 1).append(" ===\n").append(texts.get(i)).append("\n");
    }
    return sb.toString();
  }

  /** 件数が入力と同じで、空の文がないことを確かめる。順番は件数と番号で守らせている。 */
  static List<String> validateTexts(TextsTranslation result, int expectedCount) {
    if (result == null || result.texts() == null || result.texts().size() != expectedCount) {
      throw new AiFeatureException("翻訳した文の件数が入力と合いません。");
    }
    List<String> normalized =
        result.texts().stream().map(t -> t == null ? "" : normalize(t)).toList();
    if (normalized.stream().anyMatch(String::isEmpty)) {
      throw new AiFeatureException("翻訳した文に空のものがあります。");
    }
    return normalized;
  }

  static String toInputText(String body, List<String> missingItems, String lang) {
    StringBuilder sb = new StringBuilder();
    sb.append("翻訳先：").append("vi".equals(lang) ? "ベトナム語" : "英語").append("\n\n");
    sb.append("【本文】\n").append(body).append("\n\n【抜け漏れの指摘】\n");
    for (String item : missingItems) {
      sb.append("・").append(item).append("\n");
    }
    return sb.toString();
  }

  /** ベトナム語などの記号（声調）が文字から離れて表示されないように、記号つきの1文字にまとめる（NFC）。 */
  static String normalize(String text) {
    return Normalizer.normalize(text, Normalizer.Form.NFC).strip();
  }

  /** 出力が決まりを守っているかを確かめ、指摘の空行を除いて返す。 */
  static HandoverTranslation validate(HandoverTranslation result) {
    if (result == null || result.body() == null || result.body().isBlank()) {
      throw new AiFeatureException("翻訳した本文が空です。");
    }
    if (result.body().length() > BODY_MAX) {
      throw new AiFeatureException("翻訳した本文が " + BODY_MAX + " 文字を超えています。");
    }
    if (result.missingItems() == null) {
      throw new AiFeatureException("翻訳した指摘の形式が正しくありません。");
    }
    List<String> items =
        result.missingItems().stream()
            .filter(s -> s != null && !s.isBlank())
            .map(HandoverTranslateService::normalize)
            .toList();
    return new HandoverTranslation(normalize(result.body()), items);
  }
}
