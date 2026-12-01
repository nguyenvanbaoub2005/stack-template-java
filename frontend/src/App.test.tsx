import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { apiFetch } from "./api";

const loggedIn = {
  ok: true,
  status: 200,
  json: () => Promise.resolve({ id: 1, name: "テスト", email: "t@example.com" }),
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState({}, "", "/");
});

describe("App", () => {
  it("ログインしていないと、ログインのフォームを表示する", async () => {
    // ユニットテストではバックエンドを呼ばず、fetch を偽物に置き換える
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));

    render(<App />);

    expect(await screen.findByRole("heading", { name: "ログイン" })).toBeInTheDocument();
  });

  it("ログインしていると、名前を表示する", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(loggedIn));

    render(<App />);

    expect(await screen.findByText("テスト さんがログインしています。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ログアウト" })).toBeInTheDocument();
  });

  it("ログインが切れたら（API が 401 を返したら）、ログインのフォームに戻る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(loggedIn);
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    await screen.findByText("テスト さんがログインしています。");

    fetchMock.mockResolvedValue({ ok: false, status: 401 });
    await act(() => apiFetch("/api/items"));

    expect(await screen.findByRole("heading", { name: "ログイン" })).toBeInTheDocument();
  });

  it("知らないパスでは、「見つかりません」を表示する", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(loggedIn));
    window.history.pushState({}, "", "/no-such-page");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "見つかりません" })).toBeInTheDocument();
  });
});
