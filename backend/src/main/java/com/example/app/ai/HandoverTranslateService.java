package com.example.app.ai;

import com.openai.errors.OpenAIException;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import com.openai.models.responses.ResponseCreateParams;
import com.openai.models.responses.StructuredResponseCreateParams;
import java.text.Normalizer;
import java.util.List;
import org.springframework.stereotype.Service;

/** 画面に出す短い文や申し送り文を、参考のために AI でまとめて翻訳する。何も保存しない（覚えるのは TranslationService）。原文が正式な記録。 */
@Service
public class HandoverTranslateService {

  private final AiClient aiClient;

  public HandoverTranslateService(AiClient aiClient) {
    this.aiClient = aiClient;
  }

  /**
   * 短い文を、まとめて翻訳する（入力と同じ件数・同じ順番で返す）。何も保存しない（覚えるのは TranslationService）。
   *
   * @param lang 翻訳先。"en"・"vi"・"id"・"ms" のどれか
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
    sb.append("翻訳先：").append(languageName(lang)).append("\n\n");
    for (int i = 0; i < texts.size(); i++) {
      sb.append("=== ").append(i + 1).append(" ===\n").append(texts.get(i)).append("\n");
    }
    return sb.toString();
  }

  /** 翻訳先の言語コードを、プロンプトに書く日本語の言語名にする。 */
  static String languageName(String lang) {
    return switch (lang) {
      case "vi" -> "ベトナム語";
      case "id" -> "インドネシア語（Bahasa Indonesia）";
      case "ms" -> "マレー語（Bahasa Melayu。マレーシアで使われる言い方）";
      default -> "英語";
    };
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

  /** ベトナム語などの記号（声調）が文字から離れて表示されないように、記号つきの1文字にまとめる（NFC）。 */
  static String normalize(String text) {
    return Normalizer.normalize(text, Normalizer.Form.NFC).strip();
  }
}
