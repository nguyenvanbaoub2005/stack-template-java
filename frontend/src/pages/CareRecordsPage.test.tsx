import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import CareRecordsPage from "./CareRecordsPage";

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

describe("CareRecordsPage", () => {
  it("日時を日本時間で表示し、絞り込みでクエリを送る", async () => {
    const fetchMock = vi.fn((path: string) => {
      if (path.startsWith("/api/residents/all")) return Promise.resolve(json(200, []));
      return Promise.resolve(
        json(200, {
          items: [
            {
              id: 1,
              residentId: 1,
              residentName: "さとう",
              recordedAt: "2026-12-02T05:30:00Z",
              shift: "DAY",
              content: "昼食を全量食べた",
              createdByName: "職員A",
            },
          ],
          page: 0,
          totalPages: 1,
          totalItems: 1,
        }),
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter>
        <CareRecordsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/2026\/12\/02 14:30/)).toBeInTheDocument();
    expect(
      screen.getByText("実在の利用者の情報は入力せず、架空のデータだけを入力してください"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("日付"), { target: { value: "2026-12-02" } });
    fireEvent.change(screen.getByLabelText("シフトで絞り込む"), { target: { value: "DAY" } });
    fireEvent.click(screen.getByRole("button", { name: "絞り込み" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/care-records?page=0&date=2026-12-02&shift=DAY",
      expect.anything(),
    );
  });
});
