import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import HandoverListPage from "./HandoverListPage";

afterEach(() => vi.unstubAllGlobals());

describe("HandoverListPage", () => {
  it("日付・シフト・作成した職員と詳細リンクを出す", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            items: [
              {
                id: 7,
                date: "2026-12-02",
                shift: "DAY",
                createdByName: "別の職員",
                createdAt: "2026-12-02T10:00:00Z",
              },
            ],
            page: 0,
            totalPages: 1,
            totalItems: 1,
          }),
      }),
    );
    render(
      <MemoryRouter>
        <HandoverListPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/2026\/12\/02 日勤/)).toBeInTheDocument();
    expect(screen.getByText(/別の職員/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "詳細" })).toHaveAttribute("href", "/handovers/7");
  });
});
