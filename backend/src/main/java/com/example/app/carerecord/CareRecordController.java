package com.example.app.carerecord;

import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.ApiExceptionHandler.ErrorResponse;
import com.example.app.common.ApiExceptionHandler.FieldError;
import com.example.app.common.PageResponse;
import com.example.app.common.Shift;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/care-records")
public class CareRecordController {

  private final CareRecordService service;
  private final UserRepository users;

  public CareRecordController(CareRecordService service, UserRepository users) {
    this.service = service;
    this.users = users;
  }

  @GetMapping
  public PageResponse<CareRecordResponse> list(
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
      @RequestParam(required = false) Shift shift) {
    return service.list(page, date, shift);
  }

  @PostMapping
  public ResponseEntity<?> create(
      @Valid @RequestBody CareRecordRequest request, Authentication authentication) {
    User user = users.findByEmail(authentication.getName()).orElseThrow();
    return service
        .create(request, user)
        .<ResponseEntity<?>>map(r -> ResponseEntity.status(HttpStatus.CREATED).body(r))
        .orElseGet(
            () ->
                ResponseEntity.badRequest()
                    .body(
                        new ErrorResponse(List.of(new FieldError("residentId", "利用者が見つかりません。")))));
  }

  @PutMapping("/{id}")
  public ResponseEntity<?> update(
      @PathVariable Long id, @Valid @RequestBody CareRecordRequest request) {
    var outcome = service.update(id, request);
    return switch (outcome.result()) {
      case UPDATED -> ResponseEntity.ok(outcome.record());
      case RECORD_NOT_FOUND -> ResponseEntity.notFound().build();
      case RESIDENT_NOT_FOUND ->
          ResponseEntity.badRequest()
              .body(new ErrorResponse(List.of(new FieldError("residentId", "利用者が見つかりません。"))));
    };
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> delete(@PathVariable Long id) {
    return service.delete(id)
        ? ResponseEntity.noContent().build()
        : ResponseEntity.notFound().build();
  }
}
