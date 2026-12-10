package com.example.app.translation;

import com.example.app.ai.AiFeatureException;
import com.example.app.handover.HandoverTranslateController;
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

/** 画面に出す文を、参考のために翻訳する。何も元のデータは変えない。原文（日本語）が正式な記録。 */
@RestController
@RequestMapping("/api/translate")
public class TranslationController {

  private static final Logger log = LoggerFactory.getLogger(TranslationController.class);

  private final TranslationService service;

  public TranslationController(TranslationService service) {
    this.service = service;
  }

  @PostMapping("/texts")
  public TranslateTextsResponse translateTexts(@Valid @RequestBody TranslateTextsRequest request) {
    return new TranslateTextsResponse(service.translate(request.texts(), request.lang()));
  }

  @ExceptionHandler(OpenAIIoException.class)
  public ResponseEntity<HandoverTranslateController.MessageResponse> aiTimeout(
      OpenAIIoException e) {
    log.error("OpenAI との通信に失敗しました", e);
    return ResponseEntity.status(HttpStatus.GATEWAY_TIMEOUT)
        .body(
            new HandoverTranslateController.MessageResponse(
                HandoverTranslateController.AI_TIMEOUT_MESSAGE));
  }

  @ExceptionHandler({OpenAIServiceException.class, AiFeatureException.class})
  public ResponseEntity<HandoverTranslateController.MessageResponse> aiFailed(RuntimeException e) {
    log.error("翻訳の呼び出しに失敗しました", e);
    return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
        .body(
            new HandoverTranslateController.MessageResponse(
                HandoverTranslateController.TRANSLATE_FAILED_MESSAGE));
  }
}
