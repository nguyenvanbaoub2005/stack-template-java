package com.example.app.ai;

import com.example.app.common.Limits;
import com.openai.errors.OpenAIException;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import com.openai.models.responses.ResponseCreateParams;
import com.openai.models.responses.StructuredResponseCreateParams;
import java.util.List;
import org.springframework.stereotype.Service;

/** ケア記録（利用者ごとにまとめた文章）から、申し送り文と抜け漏れの指摘を AI に作らせる。何も保存しない。 */
@Service
public class HandoverAiService {

  private final AiClient aiClient;

  public HandoverAiService(AiClient aiClient) {
    this.aiClient = aiClient;
  }

  /**
   * @throws OpenAIIoException 通信エラー・タイムアウト（コントローラーが 504 にする）
   * @throws OpenAIServiceException API が返したエラー（502）
   * @throws AiFeatureException 設定がない、出力が決まりを守っていない、など（502）
   */
  public HandoverResult generate(String careRecordText) {
    if (aiClient.isMock()) {
      return HandoverMock.result();
    }
    try {
      StructuredResponseCreateParams<HandoverResult> params =
          ResponseCreateParams.builder()
              .model(aiClient.model())
              .instructions(HandoverPrompts.INSTRUCTIONS)
              .input(careRecordText)
              .text(HandoverResult.class)
              .build();
      HandoverResult result =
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

  /** 出力が決まりを守っているかを確かめ、指摘の空行を除いて返す。 */
  static HandoverResult validate(HandoverResult result) {
    if (result == null || result.body() == null || result.body().isBlank()) {
      throw new AiFeatureException("申し送り文が空です。");
    }
    if (result.body().length() > Limits.HANDOVER_BODY_MAX) {
      throw new AiFeatureException("申し送り文が " + Limits.HANDOVER_BODY_MAX + " 文字を超えています。");
    }
    if (result.missingItems() == null) {
      throw new AiFeatureException("抜け漏れの指摘の形式が正しくありません。");
    }
    List<String> items =
        result.missingItems().stream()
            .filter(s -> s != null && !s.isBlank())
            .map(String::strip)
            .toList();
    return new HandoverResult(result.body(), items);
  }
}
