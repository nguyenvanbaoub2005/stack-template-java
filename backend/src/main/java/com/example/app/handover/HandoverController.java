package com.example.app.handover;

import com.example.app.ai.AiFeatureException;
import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.PageResponse;
import com.openai.errors.OpenAIIoException;
import com.openai.errors.OpenAIServiceException;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/handovers")
public class HandoverController {

  private static final Logger log = LoggerFactory.getLogger(HandoverController.class);

  public static final String NO_RECORDS_MESSAGE = "対象の記録がありません";
  public static final String AI_FAILED_MESSAGE = "申し送りを作れませんでした。しばらくしてから、もう一度お試しください。";
  public static final String AI_TIMEOUT_MESSAGE = "AI からの応答がありませんでした。しばらくしてから、もう一度お試しください。";

  public record MessageResponse(String message) {}

  private final HandoverService service;
  private final UserRepository users;

  public HandoverController(HandoverService service, UserRepository users) {
    this.service = service;
    this.users = users;
  }

  @PostMapping("/generate")
  public HandoverGenerateResponse generate(@Valid @RequestBody HandoverGenerateRequest request) {
    return service.generate(request.date(), request.shift());
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public HandoverResponse create(
      @Valid @RequestBody HandoverRequest request, Authentication authentication) {
    User user = users.findByEmail(authentication.getName()).orElseThrow();
    return service.create(request, user);
  }

  @GetMapping
  public PageResponse<HandoverListItem> list(@RequestParam(defaultValue = "0") int page) {
    return service.list(page);
  }

  @GetMapping("/{id}")
  public ResponseEntity<HandoverResponse> get(@PathVariable Long id) {
    return service.find(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
  }

  @PutMapping("/{id}")
  public ResponseEntity<HandoverResponse> update(
      @PathVariable Long id, @Valid @RequestBody HandoverUpdateRequest request) {
    return service
        .updateBody(id, request.body())
        .map(ResponseEntity::ok)
        .orElse(ResponseEntity.notFound().build());
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> delete(@PathVariable Long id) {
    return service.delete(id)
        ? ResponseEntity.noContent().build()
        : ResponseEntity.notFound().build();
  }

  @ExceptionHandler(NoCareRecordsException.class)
  public ResponseEntity<MessageResponse> noRecords() {
    return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
        .body(new MessageResponse(NO_RECORDS_MESSAGE));
  }

  @ExceptionHandler(OpenAIIoException.class)
  public ResponseEntity<MessageResponse> aiTimeout(OpenAIIoException e) {
    log.error("OpenAI との通信に失敗しました", e);
    return ResponseEntity.status(HttpStatus.GATEWAY_TIMEOUT)
        .body(new MessageResponse(AI_TIMEOUT_MESSAGE));
  }

  @ExceptionHandler({OpenAIServiceException.class, AiFeatureException.class})
  public ResponseEntity<MessageResponse> aiFailed(RuntimeException e) {
    log.error("AI の呼び出しに失敗しました", e);
    return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
        .body(new MessageResponse(AI_FAILED_MESSAGE));
  }
}
