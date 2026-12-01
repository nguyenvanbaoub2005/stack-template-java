package com.example.app.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 登録・ログイン・ログインしている人の API。ログアウト（POST /api/auth/logout）は Spring Security が受け持つ。 */
@RestController
public class AuthController {

  public record RegisterRequest(
      @NotBlank @Size(max = 100) String name,
      @NotBlank @Email String email,
      @Size(min = 8, max = 128) String password) {}

  public record LoginRequest(@NotBlank String email, @NotBlank String password) {}

  public record UserResponse(Long id, String name, String email) {
    static UserResponse from(User user) {
      return new UserResponse(user.getId(), user.getName(), user.getEmail());
    }
  }

  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;
  private final AuthenticationManager authenticationManager;
  private final SecurityContextRepository securityContextRepository;

  public AuthController(
      UserRepository users,
      PasswordEncoder passwordEncoder,
      AuthenticationManager authenticationManager,
      SecurityContextRepository securityContextRepository) {
    this.users = users;
    this.passwordEncoder = passwordEncoder;
    this.authenticationManager = authenticationManager;
    this.securityContextRepository = securityContextRepository;
  }

  /** CSRF のトークンを Cookie（XSRF-TOKEN）で受け取る。画面は、POST などの前に呼ぶ。 */
  @GetMapping("/api/csrf")
  public ResponseEntity<Void> csrf(CsrfToken token) {
    token.getToken();
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/api/auth/register")
  public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest body) {
    String email = body.email().toLowerCase();
    if (users.existsByEmail(email)) {
      return ResponseEntity.status(HttpStatus.CONFLICT).build();
    }
    User user = users.save(new User(body.name(), email, passwordEncoder.encode(body.password())));
    return ResponseEntity.status(HttpStatus.CREATED).body(UserResponse.from(user));
  }

  @PostMapping("/api/auth/login")
  public ResponseEntity<UserResponse> login(
      @Valid @RequestBody LoginRequest body,
      HttpServletRequest request,
      HttpServletResponse response) {
    Authentication authentication;
    try {
      authentication =
          authenticationManager.authenticate(
              UsernamePasswordAuthenticationToken.unauthenticated(
                  body.email().toLowerCase(), body.password()));
    } catch (AuthenticationException e) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    // 自分で作ったログインの API では、ログインの状態を自分でセッションに保存する
    SecurityContext context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(authentication);
    SecurityContextHolder.setContext(context);
    securityContextRepository.saveContext(context, request, response);
    return users
        .findByEmail(authentication.getName())
        .map(user -> ResponseEntity.ok(UserResponse.from(user)))
        .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
  }

  /** ログインしている人を返す。ログインが必要な API は、この形で Authentication を受け取る。 */
  @GetMapping("/api/auth/me")
  public ResponseEntity<UserResponse> me(Authentication authentication) {
    return users
        .findByEmail(authentication.getName())
        .map(user -> ResponseEntity.ok(UserResponse.from(user)))
        .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
  }
}
