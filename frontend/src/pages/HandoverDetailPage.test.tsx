import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import HandoverDetailPage from "./HandoverDetailPage";

afterEach(() => vi.unstubAllGlobals());

function renderAt(response: { ok: boolean; status: number; body?: unknown }) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: response.ok,
      status: response.status,
      json: () => Promise.resolve(response.body),
    }),
  );
  render(
    <MemoryRouter initialEntries={["/handovers/3"]}>
      <Routes>
        <Route path="/handovers/:id" element={<HandoverDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("HandoverDetailPage", () => {
  it("本文と抜け漏れの指摘を出す", async () => {
    renderAt({
      ok: true,
      status: 200,
      body: {
        id: 3,
        date: "2026-12-02",
        shift: "DAY",
        body: "本文です",
        missingItems: ["佐藤さん：睡眠の記録がありません。"],
        createdByName: "職員",
        createdAt: "2026-12-02T10:00:00Z",
        updatedAt: "2026-12-02T10:00:00Z",
      },
    });
    expect(await screen.findByText("本文です")).toBeInTheDocument();
    expect(screen.getByText("佐藤さん：睡眠の記録がありません。")).toBeInTheDocument();
  });

  it("存在しないときは「見つかりません」を出す", async () => {
    renderAt({ ok: false, status: 404 });
    expect(await screen.findByText("見つかりません")).toBeInTheDocument();
  });

  const detail = {
    id: 3,
    date: "2026-12-02",
    shift: "DAY",
    body: "本文です",
    missingItems: ["指摘A"],
    createdByName: "職員",
    createdAt: "2026-12-02T10:00:00Z",
    updatedAt: "2026-12-02T10:00:00Z",
  };

  function setup(handler: (path: string, init?: RequestInit) => unknown) {
    const fetchMock = vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve(handler(path, init)),
    );
    vi.stubGlobal("fetch", fetchMock);
    document.cookie = "XSRF-TOKEN=token";
    render(
      <MemoryRouter initialEntries={["/handovers/3"]}>
        <Routes>
          <Route path="/handovers/:id" element={<HandoverDetailPage />} />
          <Route path="/handovers" element={<p>履歴の画面</p>} />
        </Routes>
      </MemoryRouter>,
    );
    return fetchMock;
  }

  const res = (status: number, body?: unknown) => ({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  });

  it("編集して保存すると、本文が変わり、指摘はそのまま", async () => {
    const fetchMock = setup((_path, init) =>
      init?.method === "PUT" ? res(200, { ...detail, body: "直した本文" }) : res(200, detail),
    );
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    fireEvent.change(screen.getByLabelText("申し送り文"), { target: { value: "直した本文" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(screen.queryByLabelText("申し送り文")).not.toBeInTheDocument());
    expect(screen.getByText("直した本文")).toBeInTheDocument();
    expect(screen.getByText("指摘A")).toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(put?.[0]).toBe("/api/handovers/3");
    expect(JSON.parse(put?.[1]?.body as string)).toEqual({ body: "直した本文" });
  });

  it("保存できないときは、エラーを出して編集を続けられる", async () => {
    setup((_path, init) =>
      init?.method === "PUT"
        ? res(400, { errors: [{ field: "body", message: "申し送り文を入力してください。" }] })
        : res(200, detail),
    );
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    fireEvent.change(screen.getByLabelText("申し送り文"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("申し送り文を入力してください。")).toBeInTheDocument();
    expect(screen.getByLabelText("申し送り文")).toBeInTheDocument();
  });

  it("削除は「はい」を押したときだけ行い、履歴に戻る", async () => {
    const fetchMock = setup((_path, init) =>
      init?.method === "DELETE" ? res(204) : res(200, detail),
    );
    fireEvent.click(await screen.findByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    await waitFor(() => expect(screen.getByText("履歴の画面")).toBeInTheDocument());
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true);
  });
});
