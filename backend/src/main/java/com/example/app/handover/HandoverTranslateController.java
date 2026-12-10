package com.example.app.handover;

import com.example.app.ai.AiFeatureException;
import com.example.app.ai.HandoverTranslateService;
import com.example.app.ai.HandoverTranslation;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 申し送りを参考のために翻訳する。何も保存しない。原文が正式な記録。 */
@RestController
@RequestMapping("/api/handovers/translate")
public class HandoverTranslateController {

  private static final Logger log = LoggerFactory.getLogger(HandoverTranslateController.class);

  public static final String TRANSLATE_FAILED_MESSAGE = "翻訳できませんでした。しばらくしてから、もう一度お試しください。";
  public static final String AI_TIMEOUT_MESSAGE = "AI からの応答がありませんでした。しばらくしてから、もう一度お試しください。";

  public record MessageResponse(String message) {}

  private final HandoverTranslateService service;

  public HandoverTranslateController(HandoverTranslateService service) {
    this.service = service;
  }

  @PostMapping
  public HandoverTranslateResponse translate(@Valid @RequestBody HandoverTranslateRequest request) {
    HandoverTranslation result =
        service.translate(request.body(), request.missingItems(), request.lang());
    return new HandoverTranslateResponse(result.body(), result.missingItems());
  }

  @PostMapping("/texts")
  public HandoverTranslateTextsResponse translateTexts(
      @Valid @RequestBody HandoverTranslateTextsRequest request) {
    return new HandoverTranslateTextsResponse(
        service.translateTexts(request.texts(), request.lang()));
  }

  @ExceptionHandler(OpenAIIoException.class)
  public ResponseEntity<MessageResponse> aiTimeout(OpenAIIoException e) {
    log.error("OpenAI との通信に失敗しました", e);
    return ResponseEntity.status(HttpStatus.GATEWAY_TIMEOUT)
        .body(new MessageResponse(AI_TIMEOUT_MESSAGE));
  }

  @ExceptionHandler({OpenAIServiceException.class, AiFeatureException.class})
  public ResponseEntity<MessageResponse> aiFailed(RuntimeException e) {
    log.error("翻訳の呼び出しに失敗しました", e);
    return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
        .body(new MessageResponse(TRANSLATE_FAILED_MESSAGE));
  }
}
