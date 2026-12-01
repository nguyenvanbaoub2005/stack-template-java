import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch, onUnauthorized } from "./api";

afterEach(() => {
  onUnauthorized(null);
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("API が 401 を返したら、登録した関数を呼ぶ（ログインが切れたとき）", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    const callback = vi.fn();
    onUnauthorized(callback);

    await apiFetch("/api/items");

    expect(callback).toHaveBeenCalledOnce();
  });

  it("ログインの API の 401（パスワードが違う）では呼ばない", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    const callback = vi.fn();
    onUnauthorized(callback);

    await apiFetch("/api/auth/login");

    expect(callback).not.toHaveBeenCalled();
  });

  it("401 でなければ呼ばない", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    const callback = vi.fn();
    onUnauthorized(callback);

    await apiFetch("/api/items");

    expect(callback).not.toHaveBeenCalled();
  });
});
