import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import ResidentsPage from "./ResidentsPage";

afterEach(() => vi.unstubAllGlobals());

const empty = { items: [], page: 0, totalPages: 1, totalItems: 0 };
const json = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

describe("ResidentsPage", () => {
  it("注意書きと一覧を表示する", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        json(200, {
          ...empty,
          items: [{ id: 1, name: "さとう", room: "201", careLevel: 3, notes: null }],
        }),
      ),
    );
    render(
      <MemoryRouter>
        <ResidentsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("さとう")).toBeInTheDocument();
    expect(
      screen.getByText("実在の利用者の情報は入力せず、架空のデータだけを入力してください"),
    ).toBeInTheDocument();
  });

  it("サーバーの入力エラーを項目ごとに表示する", async () => {
    document.cookie = "XSRF-TOKEN=t";
    const fetchMock = vi.fn((_path: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === "POST"
          ? json(400, { errors: [{ field: "name", message: "氏名を入力してください。" }] })
          : json(200, empty),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter>
        <ResidentsPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "登録する" }));
    expect(await screen.findByText("氏名を入力してください。")).toBeInTheDocument();
  });
});
