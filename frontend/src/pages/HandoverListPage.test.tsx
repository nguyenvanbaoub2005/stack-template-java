import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  fetchMock.mock.calls.filter(([p]) => p === "/api/handovers/translate/texts");

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("HandoverListPage", () => {
  it("日本語のとき：日付・シフト・作成した職員・抜粋・詳細リンクを出し、翻訳は呼ばない", async () => {
    useLang("ja");
    const fetchMock = stubFetch(() => res(200, list));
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

  it("英語のとき：自動で抜粋をまとめて翻訳し、その場で入れ替える", async () => {
    useLang("en");
    const fetchMock = stubFetch((path) =>
      path === "/api/handovers/translate/texts"
        ? res(200, { texts: ["Start of A", "Start of B"] })
        : res(200, list),
    );
    renderPage();
    expect(await screen.findByText("Start of A")).toBeInTheDocument();
    expect(screen.getByText("Start of B")).toBeInTheDocument();
    expect(screen.queryByText("原文の先頭A")).not.toBeInTheDocument();
    expect(screen.getByText(/Automatic translation/)).toBeInTheDocument();
    const calls = translateCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(JSON.parse((calls[0][1] as RequestInit).body as string)).toEqual({
      texts: ["原文の先頭A", "原文の先頭B"],
      lang: "en",
    });
  });

  it("翻訳できなかったときは、エラーと原文を出し、「Translate again」で呼び直せる", async () => {
    useLang("vi");
    let fail = true;
    const fetchMock = stubFetch((path) => {
      if (path !== "/api/handovers/translate/texts") return res(200, list);
      return fail
        ? res(502, { message: "翻訳できませんでした。しばらくしてから、もう一度お試しください。" })
        : res(200, { texts: ["Đầu A", "Đầu B"] });
    });
    renderPage();
    expect(await screen.findByText("Không dịch được. Vui lòng thử lại sau.")).toBeInTheDocument();
    expect(screen.getByText("原文の先頭A")).toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Dịch lại" }));
    expect(await screen.findByText("Đầu A")).toBeInTheDocument();
    expect(translateCalls(fetchMock)).toHaveLength(2);
  });

  it("翻訳の件数が合わないときは失敗として扱い、原文を出す", async () => {
    useLang("en");
    stubFetch((path) =>
      path === "/api/handovers/translate/texts"
        ? res(200, { texts: ["only one"] })
        : res(200, list),
    );
    renderPage();
    expect(await screen.findByText("Could not translate. Please try again.")).toBeInTheDocument();
    expect(screen.getByText("原文の先頭B")).toBeInTheDocument();
  });

  it("申し送りが0件のときは、翻訳を呼ばない", async () => {
    useLang("en");
    const fetchMock = stubFetch(() =>
      res(200, { items: [], page: 0, totalPages: 1, totalItems: 0 }),
    );
    renderPage();
    expect(await screen.findByText("There are no handovers.")).toBeInTheDocument();
    await waitFor(() => expect(translateCalls(fetchMock)).toHaveLength(0));
  });
});
