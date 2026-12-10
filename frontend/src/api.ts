// バックエンドの API を呼ぶ処理。
// ログインの状態は、バックエンドのセッション（Cookie）で持つ。画面はトークンを持たない。
// POST・PUT・PATCH・DELETE には、CSRF のトークン（XSRF-TOKEN の Cookie の値）を X-XSRF-TOKEN ヘッダーで付ける。

import { translate, translateServerMessage } from "./i18n";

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

export type Shift = "EARLY" | "DAY" | "LATE" | "NIGHT";
export const SHIFT_LABELS: Record<Shift, string> = {
  EARLY: "早番",
  DAY: "日勤",
  LATE: "遅番",
  NIGHT: "夜勤",
};
export const SHIFTS = Object.keys(SHIFT_LABELS) as Shift[];

export type Page<T> = { items: T[]; page: number; totalPages: number; totalItems: number };

export type Resident = {
  id: number;
  name: string;
  room: string | null;
  careLevel: number | null;
  notes: string | null;
};
export type ResidentOption = { id: number; name: string; room: string | null };
export type ResidentInput = {
  name: string;
  room: string;
  careLevel: number | null;
  notes: string;
};

export type CareRecord = {
  id: number;
  residentId: number;
  residentName: string;
  recordedAt: string;
  shift: Shift;
  content: string;
  createdByName: string;
};
export type CareRecordInput = {
  residentId: number | null;
  recordedAt: string;
  shift: Shift;
  content: string;
};

// 項目ごとのエラー（field → message）
export type FieldErrors = Record<string, string>;
export type SaveResult<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

async function toSaveResult<T>(response: Response): Promise<SaveResult<T>> {
  if (response.ok) return { ok: true, value: (await response.json()) as T };
  const errors: FieldErrors = {};
  try {
    const data = (await response.json()) as { errors?: { field: string; message: string }[] };
    for (const e of data.errors ?? []) errors[e.field] ??= translateServerMessage(e.message);
  } catch {
    // 本文が無いときは下の既定のメッセージを使う
  }
  if (Object.keys(errors).length === 0) errors.form = translate("common.saveFailed");
  return { ok: false, errors };
}

async function getJson<T>(path: string): Promise<T> {
  const response = await apiFetch(path);
  if (!response.ok) throw new Error(`GET ${path} failed: ${response.status}`);
  return (await response.json()) as T;
}

export function fetchResidents(page: number): Promise<Page<Resident>> {
  return getJson(`/api/residents?page=${page}`);
}

export function fetchAllResidents(): Promise<ResidentOption[]> {
  return getJson("/api/residents/all");
}

export async function createResident(input: ResidentInput): Promise<SaveResult<Resident>> {
  return toSaveResult(await postJson("/api/residents", input));
}

export function fetchCareRecords(
  page: number,
  date: string,
  shift: Shift | "",
): Promise<Page<CareRecord>> {
  const params = new URLSearchParams({ page: String(page) });
  if (date) params.set("date", date);
  if (shift) params.set("shift", shift);
  return getJson(`/api/care-records?${params.toString()}`);
}

export async function createCareRecord(input: CareRecordInput): Promise<SaveResult<CareRecord>> {
  return toSaveResult(await postJson("/api/care-records", input));
}

export type HandoverDraft = { body: string; missingItems: string[] };
export type HandoverInput = {
  date: string;
  shift: Shift;
  body: string;
  missingItems: string[];
};
export type Handover = {
  id: number;
  date: string;
  shift: Shift;
  body: string;
  missingItems: string[];
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

export type GenerateResult = { ok: true; value: HandoverDraft } | { ok: false; message: string };

// AI を呼ぶ API の共通の処理。失敗したときは、API が返したメッセージ（なければ既定の文）を返す
async function postAi<T>(
  path: string,
  body: unknown,
  fallback: string,
): Promise<{ ok: true; value: T } | { ok: false; message: string }> {
  try {
    const response = await postJson(path, body);
    if (response.ok) return { ok: true, value: (await response.json()) as T };
    let message = fallback;
    try {
      const data = (await response.json()) as {
        message?: string;
        errors?: { message: string }[];
      };
      message = translateServerMessage(data.message ?? data.errors?.[0]?.message ?? fallback);
    } catch {
      // 本文が無いときは既定の文を使う
    }
    return { ok: false, message };
  } catch {
    return { ok: false, message: fallback };
  }
}

// AI を呼ぶ API。何も保存しない
export function generateHandover(date: string, shift: Shift): Promise<GenerateResult> {
  return postAi("/api/handovers/generate", { date, shift }, translate("handoverNew.failed"));
}

export type TranslateLang = "en" | "vi";

export type TranslateTextsResult = { ok: true; value: string[] } | { ok: false; message: string };

// 履歴の一覧の抜粋（1ページ分）を、まとめて翻訳する。何も保存しない。入力と同じ件数・同じ順番で返る
export async function translateTexts(
  texts: string[],
  lang: TranslateLang,
): Promise<TranslateTextsResult> {
  const response = await postAi<{ texts: string[] }>(
    "/api/handovers/translate/texts",
    { texts, lang },
    translate("translate.failed"),
  );
  if (!response.ok) return response;
  if (response.value.texts.length !== texts.length) {
    return { ok: false, message: translate("translate.failed") };
  }
  return { ok: true, value: response.value.texts };
}

// 申し送りを、参考のために翻訳する。何も保存しない（原文が正式な記録）
export function translateHandover(
  draft: HandoverDraft,
  lang: TranslateLang,
): Promise<GenerateResult> {
  return postAi(
    "/api/handovers/translate",
    { body: draft.body, missingItems: draft.missingItems, lang },
    translate("translate.failed"),
  );
}

export async function createHandover(input: HandoverInput): Promise<SaveResult<Handover>> {
  return toSaveResult(await postJson("/api/handovers", input));
}

export type HandoverListItem = {
  id: number;
  date: string;
  shift: Shift;
  createdByName: string;
  createdAt: string;
  // 本文の先頭（改行を空白にして、長ければ「…」で切ったもの）
  excerpt: string;
};

export function fetchHandovers(page: number): Promise<Page<HandoverListItem>> {
  return getJson(`/api/handovers?page=${page}`);
}

// 詳細。存在しないときは null（画面は「見つかりません」を出す）
export async function fetchHandover(id: string): Promise<Handover | null> {
  const response = await apiFetch(`/api/handovers/${encodeURIComponent(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET /api/handovers/${id} failed: ${response.status}`);
  return (await response.json()) as Handover;
}

export async function updateHandoverBody(id: number, body: string): Promise<SaveResult<Handover>> {
  return toSaveResult(
    await apiFetch(`/api/handovers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    }),
  );
}

// 削除。失敗したときは例外を投げる（ConfirmDelete がエラーを出す）。すでに無い（404）ときは成功とみなす
export async function deleteHandover(id: number): Promise<void> {
  const response = await apiFetch(`/api/handovers/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error(`DELETE /api/handovers/${id} failed: ${response.status}`);
  }
}

export async function updateCareRecord(
  id: number,
  input: CareRecordInput,
): Promise<SaveResult<CareRecord>> {
  return toSaveResult(
    await apiFetch(`/api/care-records/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

// 削除。失敗したときは例外を投げる（ConfirmDelete がエラーを出す）。すでに無い（404）ときは成功とみなす
export async function deleteCareRecord(id: number): Promise<void> {
  const response = await apiFetch(`/api/care-records/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error(`DELETE /api/care-records/${id} failed: ${response.status}`);
  }
}

export async function updateResident(
  id: number,
  input: ResidentInput,
): Promise<SaveResult<Resident>> {
  return toSaveResult(
    await apiFetch(`/api/residents/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

// 削除。失敗したときは例外を投げる（ConfirmDelete がエラーを出す）。すでに無い（404）ときは成功とみなす
export async function deleteResident(id: number): Promise<void> {
  const response = await apiFetch(`/api/residents/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error(`DELETE /api/residents/${id} failed: ${response.status}`);
  }
}
