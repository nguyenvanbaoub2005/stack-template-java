import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    expect(
      screen.getByText("記録は日本語で入力してください。保存されるのは入力した日本語の文章です。"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("日付"), { target: { value: "2026-12-02" } });
    fireEvent.change(screen.getByLabelText("シフトで絞り込む"), { target: { value: "DAY" } });
    fireEvent.click(screen.getByRole("button", { name: "絞り込み" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/care-records?page=0&date=2026-12-02&shift=DAY",
      expect.anything(),
    );
  });

  const record = {
    id: 1,
    residentId: 5,
    residentName: "さとう",
    recordedAt: "2026-12-02T05:30:00Z",
    shift: "DAY",
    content: "昼食を全量食べた",
    createdByName: "職員A",
  };
  const list = (items: unknown[]) => ({ items, page: 0, totalPages: 1, totalItems: items.length });

  function setup(handler: (path: string, init?: RequestInit) => unknown) {
    const fetchMock = vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve(handler(path, init)),
    );
    vi.stubGlobal("fetch", fetchMock);
    document.cookie = "XSRF-TOKEN=token";
    render(
      <MemoryRouter>
        <CareRecordsPage />
      </MemoryRouter>,
    );
    return fetchMock;
  }

  const residents = [{ id: 5, name: "さとう", room: "201号室" }];

  it("登録に成功すると「ケア記録を登録しました。」が出る（編集のときは出ない）", async () => {
    let items: unknown[] = [];
    setup((path, init) => {
      if (path.startsWith("/api/residents/all")) return json(200, residents);
      if (init?.method === "POST") {
        items = [record];
        return json(201, record);
      }
      return json(200, list(items));
    });
    await screen.findByRole("button", { name: "登録する" });
    expect(screen.queryByText("ケア記録を登録しました。")).not.toBeInTheDocument();
    await screen.findByRole("option", { name: /さとう/ });
    fireEvent.change(screen.getByLabelText("利用者"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("記録テキスト"), {
      target: { value: "昼食を全量食べた" },
    });
    fireEvent.click(screen.getByRole("button", { name: "登録する" }));
    expect(await screen.findByText("ケア記録を登録しました。")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    expect(screen.queryByText("ケア記録を登録しました。")).not.toBeInTheDocument();
  });

  it("編集ボタンで現在の値がフォームに入り、保存すると PUT で送る", async () => {
    let current = record;
    const fetchMock = setup((path, init) => {
      if (path.startsWith("/api/residents/all")) return json(200, residents);
      if (init?.method === "PUT") {
        current = { ...record, content: "夕食も全量食べた" };
        return json(200, current);
      }
      return json(200, list([current]));
    });
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    expect(screen.getByLabelText("記録テキスト")).toHaveValue("昼食を全量食べた");
    expect(screen.getByLabelText("日時（日本時間）")).toHaveValue("2026-12-02T14:30");
    fireEvent.change(screen.getByLabelText("記録テキスト"), {
      target: { value: "夕食も全量食べた" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "登録する" })).toBeEnabled());
    expect(await screen.findByText("夕食も全量食べた", { selector: "div" })).toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(put?.[0]).toBe("/api/care-records/1");
    expect(JSON.parse(put?.[1]?.body as string)).toMatchObject({
      residentId: 5,
      recordedAt: "2026-12-02T05:30:00.000Z",
      shift: "DAY",
      content: "夕食も全量食べた",
    });
  });

  it("編集で記録テキストが空だと、保存されずエラーが出る", async () => {
    setup((path, init) => {
      if (path.startsWith("/api/residents/all")) return json(200, residents);
      if (init?.method === "PUT")
        return json(400, {
          errors: [{ field: "content", message: "記録テキストを入力してください。" }],
        });
      return json(200, list([record]));
    });
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    fireEvent.change(screen.getByLabelText("記録テキスト"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    expect(await screen.findByText("記録テキストを入力してください。")).toBeInTheDocument();
  });

  it("削除は「はい」を押したときだけ行い、一覧から消える", async () => {
    let items = [record];
    const fetchMock = setup((path, init) => {
      if (path.startsWith("/api/residents/all")) return json(200, residents);
      if (init?.method === "DELETE") {
        items = [];
        return json(204, undefined);
      }
      return json(200, list(items));
    });
    fireEvent.click(await screen.findByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    expect(await screen.findByText("記録がありません。")).toBeInTheDocument();
    const del = fetchMock.mock.calls.find(([, init]) => init?.method === "DELETE");
    expect(del?.[0]).toBe("/api/care-records/1");
  });
});
