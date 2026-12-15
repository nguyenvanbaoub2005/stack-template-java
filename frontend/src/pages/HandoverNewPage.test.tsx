import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import HandoverNewPage from "./HandoverNewPage";

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

const draft = {
  body: "AIの申し送り文",
  missingItems: ["佐藤 花子さん：睡眠、服薬の記録がありません。"],
};

function setup(handler: (path: string, init?: RequestInit) => unknown) {
  const fetchMock = vi.fn((path: string, init?: RequestInit) =>
    Promise.resolve(handler(path, init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "XSRF-TOKEN=token";
  render(
    <MemoryRouter>
      <HandoverNewPage />
    </MemoryRouter>,
  );
  return fetchMock;
}

function generate() {
  fireEvent.change(screen.getByLabelText("日付"), { target: { value: "2026-12-02" } });
  fireEvent.change(screen.getByLabelText("シフト"), { target: { value: "DAY" } });
  fireEvent.click(screen.getByRole("button", { name: "申し送りを作る" }));
}

describe("HandoverNewPage", () => {
  it("注意書きを出し、作成中はボタンを押せず、結果を本文と指摘に分けて出す", async () => {
    let resolve: (v: unknown) => void = () => {};
    const fetchMock = setup(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    expect(
      screen.getByText("実在の利用者の情報は入力せず、架空のデータだけを入力してください"),
    ).toBeInTheDocument();

    generate();
    const busy = await screen.findByRole("button", { name: "作成中" });
    expect(busy).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/handovers/generate",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ date: "2026-12-02", shift: "DAY" }),
      }),
    );

    resolve(json(200, draft));
    expect(await screen.findByDisplayValue("AIの申し送り文")).toBeInTheDocument();
    expect(screen.getByText("佐藤 花子さん：睡眠、服薬の記録がありません。")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "確認用の表示（見出しを太字にしています）" }),
    ).toHaveTextContent("AIの申し送り文");
    expect(screen.getByRole("button", { name: "申し送りを作る" })).toBeEnabled();
  });

  it("記録が0件（422）のときはメッセージを出し、日付とシフトは残る", async () => {
    setup(() => json(422, { message: "対象の記録がありません" }));
    generate();
    expect(await screen.findByText("対象の記録がありません")).toBeInTheDocument();
    expect(screen.getByLabelText("日付")).toHaveValue("2026-12-02");
    expect(screen.queryByLabelText("申し送り文")).not.toBeInTheDocument();
  });

  it("AI の失敗はメッセージを出し、日付とシフトが残り、もう一度押せる", async () => {
    const fetchMock = setup(() =>
      json(502, {
        message: "申し送りを作れませんでした。しばらくしてから、もう一度お試しください。",
      }),
    );
    generate();
    expect(await screen.findByText(/申し送りを作れませんでした。しばらく/)).toBeInTheDocument();
    expect(screen.getByLabelText("日付")).toHaveValue("2026-12-02");
    expect(screen.getByRole("button", { name: "申し送りを作る" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "申し送りを作る" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("書き換えた本文と指摘を保存する。保存を押すまでは保存 API を呼ばない", async () => {
    const fetchMock = setup((path) =>
      path === "/api/handovers/generate" ? json(200, draft) : json(201, { id: 1 }),
    );
    generate();
    const textarea = await screen.findByLabelText("申し送り文");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(textarea, { target: { value: "直した本文" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await screen.findByText("申し送りを保存しました。");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/handovers",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          date: "2026-12-02",
          shift: "DAY",
          body: "直した本文",
          missingItems: draft.missingItems,
        }),
      }),
    );
    expect(screen.queryByLabelText("申し送り文")).not.toBeInTheDocument();
  });

  it("本文が長すぎて保存できないときはエラーを出し、本文は残る", async () => {
    setup((path) =>
      path === "/api/handovers/generate"
        ? json(200, draft)
        : json(400, {
            errors: [{ field: "body", message: "申し送り文は800文字以内で入力してください。" }],
          }),
    );
    generate();
    await screen.findByLabelText("申し送り文");
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(
      await screen.findByText("申し送り文は800文字以内で入力してください。"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("申し送り文")).toHaveValue("AIの申し送り文");
  });

  it("破棄すると結果が消え、API は呼ばない", async () => {
    const fetchMock = setup(() => json(200, draft));
    generate();
    await screen.findByLabelText("申し送り文");
    fireEvent.click(screen.getByRole("button", { name: "破棄" }));
    expect(screen.queryByLabelText("申し送り文")).not.toBeInTheDocument();
    expect(
      screen.queryByText("佐藤 花子さん：睡眠、服薬の記録がありません。"),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
