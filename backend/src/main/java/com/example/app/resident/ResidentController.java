package com.example.app.resident;

import com.example.app.auth.User;
import com.example.app.auth.UserRepository;
import com.example.app.common.PageResponse;
import jakarta.validation.Valid;
import java.util.List;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/residents")
public class ResidentController {

  private final ResidentService service;
  private final UserRepository users;

  public ResidentController(ResidentService service, UserRepository users) {
    this.service = service;
    this.users = users;
  }

  @GetMapping
  public PageResponse<ResidentResponse> list(@RequestParam(defaultValue = "0") int page) {
    return service.list(page);
  }

  @GetMapping("/all")
  public List<ResidentOption> all() {
    return service.all();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ResidentResponse create(
      @Valid @RequestBody ResidentRequest request, Authentication authentication) {
    User user = users.findByEmail(authentication.getName()).orElseThrow();
    return service.create(request, user.getId());
  }

  @PutMapping("/{id}")
  public ResponseEntity<ResidentResponse> update(
      @PathVariable Long id, @Valid @RequestBody ResidentRequest request) {
    return service
        .update(id, request)
        .map(ResponseEntity::ok)
        .orElse(ResponseEntity.notFound().build());
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> delete(@PathVariable Long id) {
    return service.delete(id)
        ? ResponseEntity.noContent().build()
        : ResponseEntity.notFound().build();
  }
}
