import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../I18nProvider";
import { setCurrentLang } from "../i18n";
import HandoverListPage from "./HandoverListPage";

const res = (status: number, body?: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

const item = (id: number, excerpt: string) => ({
  id,
  date: "2026-12-02",
  shift: "DAY",
  createdByName: "別の職員",
  createdAt: "2026-12-02T10:00:00Z",
  excerpt,
});

const list = {
  items: [item(7, "原文の先頭A"), item(8, "原文の先頭B")],
  page: 0,
  totalPages: 1,
  totalItems: 2,
};

const dictionary: Record<string, string> = {
  原文の先頭A: "Start of A",
  原文の先頭B: "Start of B",
  別の職員: "Other staff",
};

function useLang(lang: "ja" | "en" | "vi") {
  localStorage.setItem("lang", lang);
  setCurrentLang(lang);
  document.cookie = "XSRF-TOKEN=token";
}

function stubFetch(handler?: (texts: string[]) => unknown) {
  const fetchMock = vi.fn((path: string, init?: RequestInit) => {
    if (path !== "/api/translate/texts") return Promise.resolve(res(200, list));
    const { texts } = JSON.parse(init?.body as string) as { texts: string[] };
    return Promise.resolve(
      handler ? handler(texts) : res(200, { texts: texts.map((x) => dictionary[x] ?? x) }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage() {
  render(
    <I18nProvider>
      <MemoryRouter>
        <HandoverListPage />
      </MemoryRouter>
    </I18nProvider>,
  );
}

const translateCalls = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.filter(([p]) => p === "/api/translate/texts");

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("HandoverListPage", () => {
  it("日本語のとき：日付・シフト・作成した職員・抜粋・詳細リンクを出し、翻訳は呼ばない", async () => {
    useLang("ja");
    const fetchMock = stubFetch();
    renderPage();
    expect(await screen.findAllByText(/2026\/12\/02 日勤/)).toHaveLength(2);
    expect(screen.getAllByText(/別の職員/)).toHaveLength(2);
    expect(screen.getByText("原文の先頭A")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "詳細" })[0]).toHaveAttribute(
      "href",
      "/handovers/7",
    );
    expect(translateCalls(fetchMock)).toHaveLength(0);
  });

  it("英語のとき：抜粋と職員名を、重複なしで1回にまとめて自動で翻訳し、その場で入れ替える", async () => {
    useLang("en");
    const fetchMock = stubFetch();
    renderPage();
    expect(await screen.findByText("Start of A")).toBeInTheDocument();
    expect(screen.getByText("Start of B")).toBeInTheDocument();
    expect(screen.getAllByText(/Other staff/)).toHaveLength(2);
    expect(screen.queryByText("原文の先頭A")).not.toBeInTheDocument();
    expect(screen.getByText(/Automatic translation/)).toBeInTheDocument();
    const calls = translateCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(JSON.parse((calls[0][1] as RequestInit).body as string)).toEqual({
      texts: ["原文の先頭A", "別の職員", "原文の先頭B"],
      lang: "en",
    });
  });

  it("「原文を見る」で原文に戻し、「翻訳を見る」で戻す。どちらも API は呼ばない", async () => {
    useLang("en");
    const fetchMock = stubFetch();
    renderPage();
    await screen.findByText("Start of A");
    fireEvent.click(screen.getByRole("button", { name: "Show the original" }));
    expect(screen.getByText("原文の先頭A")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show the translation" }));
    expect(screen.getByText("Start of A")).toBeInTheDocument();
    expect(translateCalls(fetchMock)).toHaveLength(1);
  });

  it("翻訳できなかったとき（件数が合わないときも）は、エラーと原文を出し、「Dịch lại」で呼び直せる", async () => {
    useLang("vi");
    let mode: "bad" | "ok" = "bad";
    const fetchMock = stubFetch((texts) =>
      mode === "bad"
        ? res(200, { texts: ["only one"] })
        : res(200, { texts: texts.map((x) => `vi:${x}`) }),
    );
    renderPage();
    expect(await screen.findByText("Không dịch được. Vui lòng thử lại.")).toBeInTheDocument();
    expect(screen.getByText("原文の先頭A")).toBeInTheDocument();
    expect(translateCalls(fetchMock)).toHaveLength(1);

    mode = "ok";
    fireEvent.click(screen.getByRole("button", { name: "Dịch lại" }));
    expect(await screen.findByText("vi:原文の先頭A")).toBeInTheDocument();
    expect(translateCalls(fetchMock)).toHaveLength(2);
  });

  it("申し送りが0件のときは、翻訳を呼ばない", async () => {
    useLang("en");
    const fetchMock = vi.fn((_path: string) =>
      Promise.resolve(res(200, { items: [], page: 0, totalPages: 1, totalItems: 0 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    expect(await screen.findByText("There are no handovers.")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([p]) => p === "/api/translate/texts")).toBe(false);
  });
});
