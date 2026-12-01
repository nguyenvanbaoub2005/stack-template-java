// バックエンドの API を呼ぶ処理。
// ログインの状態は、バックエンドのセッション（Cookie）で持つ。画面はトークンを持たない。
// POST・PUT・PATCH・DELETE には、CSRF のトークン（XSRF-TOKEN の Cookie の値）を X-XSRF-TOKEN ヘッダーで付ける。

export type User = { id: number; name: string; email: string };

function readCsrfCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

// CSRF のトークンの Cookie が無ければ、/api/csrf を呼んで受け取る（ログインやログアウトのあとは消えるため）
async function csrfToken(): Promise<string | null> {
  if (!readCsrfCookie()) await fetch("/api/csrf");
  return readCsrfCookie();
}

// ログインが切れた（API が 401 を返した）ときに呼ぶ関数。App.tsx が、ログインの画面に戻す関数を登録する
let unauthorizedCallback: (() => void) | null = null;

export function onUnauthorized(callback: (() => void) | null): void {
  unauthorizedCallback = callback;
}

// API は、この関数で呼ぶ。データを変えるリクエストには CSRF のトークンを付ける
// 401 が返ったら、onUnauthorized で登録した関数を呼ぶ（ログインの API の 401 は除く）
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const token = await csrfToken();
    if (token) headers.set("X-XSRF-TOKEN", token);
  }
  const response = await fetch(path, { ...init, headers });
  if (response.status === 401 && !path.startsWith("/api/auth/")) unauthorizedCallback?.();
  return response;
}

function postJson(path: string, body: unknown): Promise<Response> {
  return apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function register(name: string, email: string, password: string): Promise<boolean> {
  const response = await postJson("/api/auth/register", { name, email, password });
  return response.ok;
}

export async function login(email: string, password: string): Promise<boolean> {
  const response = await postJson("/api/auth/login", { email, password });
  return response.ok;
}

export async function logout(): Promise<void> {
  await apiFetch("/api/auth/logout", { method: "POST" });
}

export async function fetchMe(): Promise<User | null> {
  const response = await apiFetch("/api/auth/me");
  if (!response.ok) return null;
  return (await response.json()) as User;
}
