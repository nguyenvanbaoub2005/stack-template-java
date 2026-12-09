import { render, screen } from "@testing-library/react";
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
});
