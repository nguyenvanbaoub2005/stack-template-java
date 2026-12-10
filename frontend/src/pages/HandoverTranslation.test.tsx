import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../I18nProvider";
import { setCurrentLang } from "../i18n";
import HandoverDetailPage from "./HandoverDetailPage";
import HandoverNewPage from "./HandoverNewPage";

const res = (status: number, body?: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

const detail = {
  id: 3,
  date: "2026-12-02",
  shift: "DAY",
  body: "原文の本文",
  missingItems: ["佐藤さん：睡眠の記録がありません。"],
  createdByName: "職員",
  createdAt: "2026-12-02T10:00:00Z",
  updatedAt: "2026-12-02T10:00:00Z",
};
const translated = { body: "Translated body", missingItems: ["Mr. Sato: no sleep record."] };

function useLang(lang: "ja" | "en" | "vi") {
  localStorage.setItem("lang", lang);
  setCurrentLang(lang);
  document.cookie = "XSRF-TOKEN=token";
}

function stubFetch(handler: (path: string, init?: RequestInit) => unknown) {
  const fetchMock = vi.fn((path: string, init?: RequestInit) =>
    Promise.resolve(handler(path, init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderDetail() {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={["/handovers/3"]}>
        <Routes>
          <Route path="/handovers/:id" element={<HandoverDetailPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("申し送りの翻訳（同じ場所の文字を入れ替える）", () => {
  it("日本語のときは、翻訳のボタンが出ず、翻訳も呼ばない", async () => {
    useLang("ja");
    const fetchMock = stubFetch(() => res(200, detail));
    renderDetail();
    expect(await screen.findByText("原文の本文")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Translate|翻訳する/ })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([p]) => p === "/api/handovers/translate")).toBe(false);
  });

  it("詳細画面：日本語以外のとき、開くと自動で翻訳され、本文と指摘がその場で入れ替わる", async () => {
    useLang("en");
    const fetchMock = stubFetch((path) =>
      path === "/api/handovers/translate" ? res(200, translated) : res(200, detail),
    );
    renderDetail();

    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(screen.getByText("Mr. Sato: no sleep record.")).toBeInTheDocument();
    expect(screen.queryByText("原文の本文")).not.toBeInTheDocument();
    expect(screen.queryByText("佐藤さん：睡眠の記録がありません。")).not.toBeInTheDocument();
    expect(screen.getByText(/Automatic translation/)).toBeInTheDocument();

    const calls = fetchMock.mock.calls.filter(([p]) => p === "/api/handovers/translate");
    expect(calls).toHaveLength(1);
    expect(JSON.parse((calls[0][1] as RequestInit).body as string)).toEqual({
      body: "原文の本文",
      missingItems: ["佐藤さん：睡眠の記録がありません。"],
      lang: "en",
    });
  });

  it("詳細画面：原文に戻したあとは自動で翻訳し直さず、もう一度押しても API は呼ばない", async () => {
    useLang("en");
    const fetchMock = stubFetch((path) =>
      path === "/api/handovers/translate" ? res(200, translated) : res(200, detail),
    );
    renderDetail();
    await screen.findByText("Translated body");

    fireEvent.click(screen.getByRole("button", { name: "Show the original" }));
    expect(screen.getByText("原文の本文")).toBeInTheDocument();
    expect(screen.queryByText("Translated body")).not.toBeInTheDocument();

    // 自動で翻訳するので、「Translate to English」のボタンは出ない。「翻訳を見る」で、覚えている翻訳を出す
    expect(screen.queryByRole("button", { name: "Translate to English" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show the translation" }));
    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([p]) => p === "/api/handovers/translate")).toHaveLength(1);
  });

  it("詳細画面：失敗したときは、エラーと原文を出し（自動では呼び直さず）、押すと呼び直せる", async () => {
    useLang("vi");
    let fail = true;
    const fetchMock = stubFetch((path) => {
      if (path !== "/api/handovers/translate") return res(200, detail);
      return fail
        ? res(502, { message: "翻訳できませんでした。しばらくしてから、もう一度お試しください。" })
        : res(200, { body: "Nội dung dịch", missingItems: [] });
    });
    renderDetail();
    expect(await screen.findByText("Không dịch được. Vui lòng thử lại sau.")).toBeInTheDocument();
    expect(screen.getByText("原文の本文")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Dịch lại" })).toBeEnabled());
    expect(screen.queryByRole("button", { name: "Dịch sang tiếng Việt" })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([p]) => p === "/api/handovers/translate")).toHaveLength(1);

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Dịch lại" }));
    expect(await screen.findByText("Nội dung dịch")).toBeInTheDocument();
    expect(screen.queryByText("Không dịch được. Vui lòng thử lại sau.")).not.toBeInTheDocument();
  });

  it("作成画面：翻訳が入力欄に入って読むだけになり、保存するのは原文", async () => {
    useLang("en");
    const fetchMock = stubFetch((path, init) => {
      if (path === "/api/handovers/generate")
        return res(200, { body: "AIの原文", missingItems: ["指摘A"] });
      if (path === "/api/handovers/translate") return res(200, translated);
      if (path === "/api/handovers" && init?.method === "POST") return res(201, detail);
      return res(404);
    });
    render(
      <I18nProvider>
        <MemoryRouter>
          <HandoverNewPage />
        </MemoryRouter>
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Create handover" }));
    const box = (await screen.findByLabelText("Handover text")) as HTMLTextAreaElement;
    expect(box.value).toBe("AIの原文");

    fireEvent.click(screen.getByRole("button", { name: "Translate to English" }));
    await waitFor(() => expect(box.value).toBe("Translated body"));
    expect(box.readOnly).toBe(true);
    expect(screen.getByText("Mr. Sato: no sleep record.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([p, i]) => p === "/api/handovers" && i?.method === "POST"),
      ).toBe(true),
    );
    const save = fetchMock.mock.calls.find(
      ([p, i]) => p === "/api/handovers" && i?.method === "POST",
    );
    expect(JSON.parse((save?.[1] as RequestInit).body as string)).toMatchObject({
      body: "AIの原文",
      missingItems: ["指摘A"],
    });
  });

  it("作成画面：原文に戻すと、また直せる", async () => {
    useLang("en");
    stubFetch((path) => {
      if (path === "/api/handovers/generate")
        return res(200, { body: "AIの原文", missingItems: [] });
      return res(200, translated);
    });
    render(
      <I18nProvider>
        <MemoryRouter>
          <HandoverNewPage />
        </MemoryRouter>
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Create handover" }));
    const box = (await screen.findByLabelText("Handover text")) as HTMLTextAreaElement;
    fireEvent.click(screen.getByRole("button", { name: "Translate to English" }));
    await waitFor(() => expect(box.readOnly).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Show the original" }));
    expect(box.value).toBe("AIの原文");
    expect(box.readOnly).toBe(false);
  });
});
