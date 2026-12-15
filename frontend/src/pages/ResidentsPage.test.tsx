import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    expect(
      screen.getByText("記録は日本語で入力してください。保存されるのは入力した日本語の文章です。"),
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
    expect(screen.queryByText("利用者を登録しました。")).not.toBeInTheDocument();
  });

  it("登録に成功すると「利用者を登録しました。」が出る（編集のときは出ない）", async () => {
    document.cookie = "XSRF-TOKEN=t";
    let items: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((_path: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          items = [{ id: 1, name: "さとう", room: null, careLevel: null, notes: null }];
          return Promise.resolve(json(201, items[0]));
        }
        return Promise.resolve(json(200, { ...empty, items, totalItems: items.length }));
      }),
    );
    render(
      <MemoryRouter>
        <ResidentsPage />
      </MemoryRouter>,
    );
    await screen.findByRole("button", { name: "登録する" });
    expect(screen.queryByText("利用者を登録しました。")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("氏名（仮名）"), { target: { value: "さとう" } });
    fireEvent.click(screen.getByRole("button", { name: "登録する" }));
    expect(await screen.findByText("利用者を登録しました。")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    expect(screen.queryByText("利用者を登録しました。")).not.toBeInTheDocument();
  });

  const resident = { id: 1, name: "さとう", room: "201号室", careLevel: 3, notes: "むせやすい" };
  const page = (items: unknown[]) => ({ items, page: 0, totalPages: 1, totalItems: items.length });

  function setup(handler: (path: string, init?: RequestInit) => unknown) {
    const fetchMock = vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve(handler(path, init)),
    );
    vi.stubGlobal("fetch", fetchMock);
    document.cookie = "XSRF-TOKEN=t";
    render(
      <MemoryRouter>
        <ResidentsPage />
      </MemoryRouter>,
    );
    return fetchMock;
  }

  it("編集ボタンで現在の値が入り、保存すると PUT で送って一覧に反映される", async () => {
    let current = resident;
    const fetchMock = setup((_path, init) => {
      if (init?.method === "PUT") {
        current = { ...resident, name: "さとう 花子", careLevel: 4 };
        return json(200, current);
      }
      return json(200, page([current]));
    });
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    expect(screen.getByLabelText("氏名（仮名）")).toHaveValue("さとう");
    expect(screen.getByLabelText(/居室/)).toHaveValue("201号室");
    expect(screen.getByLabelText(/要介護度/)).toHaveValue("3");
    fireEvent.change(screen.getByLabelText("氏名（仮名）"), { target: { value: "さとう 花子" } });
    fireEvent.change(screen.getByLabelText(/要介護度/), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    expect(await screen.findByText("さとう 花子", { selector: "div" })).toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(put?.[0]).toBe("/api/residents/1");
    expect(JSON.parse(put?.[1]?.body as string)).toMatchObject({
      name: "さとう 花子",
      careLevel: 4,
    });
  });

  it("編集で氏名が空だと、保存されずエラーが出る", async () => {
    setup((_path, init) =>
      init?.method === "PUT"
        ? json(400, { errors: [{ field: "name", message: "氏名を入力してください。" }] })
        : json(200, page([resident])),
    );
    fireEvent.click(await screen.findByRole("button", { name: "編集" }));
    fireEvent.change(screen.getByLabelText("氏名（仮名）"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    expect(await screen.findByText("氏名を入力してください。")).toBeInTheDocument();
  });

  it("削除の確認にケア記録も消える旨が出て、「はい」のときだけ削除する", async () => {
    let items = [resident];
    const fetchMock = setup((_path, init) => {
      if (init?.method === "DELETE") {
        items = [];
        return json(204, undefined);
      }
      return json(200, page(items));
    });
    fireEvent.click(await screen.findByRole("button", { name: "削除する" }));
    expect(screen.getByText(/ケア記録も一緒に削除されます/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    await waitFor(() => expect(screen.getByText("利用者がいません。")).toBeInTheDocument());
    const del = fetchMock.mock.calls.find(([, init]) => init?.method === "DELETE");
    expect(del?.[0]).toBe("/api/residents/1");
  });
});
