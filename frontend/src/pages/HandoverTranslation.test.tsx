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
// 詳細画面は、画面に出す文（本文・指摘・職員名）をまとめて、共通の翻訳の API で翻訳する
const dictionary: Record<string, string> = {
  原文の本文: "Translated body",
  "佐藤さん：睡眠の記録がありません。": "Mr. Sato: no sleep record.",
  職員: "Staff",
};
const textsReply = (init?: RequestInit) => {
  const { texts } = JSON.parse(init?.body as string) as { texts: string[] };
  return res(200, { texts: texts.map((x) => dictionary[x] ?? x) });
};
const textsCalls = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.filter(([p]) => p === "/api/translate/texts");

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

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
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
    expect(
      screen.queryByRole("button", { name: /Translate|翻訳する|原文を見る/ }),
    ).not.toBeInTheDocument();
    expect(textsCalls(fetchMock)).toHaveLength(0);
  });

  it("詳細画面：日本語以外のとき、開くと自動で翻訳され、本文・指摘・職員名がその場で入れ替わる", async () => {
    useLang("en");
    const fetchMock = stubFetch((path, init) =>
      path === "/api/translate/texts" ? textsReply(init) : res(200, detail),
    );
    renderDetail();

    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(screen.getByText("Mr. Sato: no sleep record.")).toBeInTheDocument();
    expect(screen.getByText(/Staff/)).toBeInTheDocument();
    expect(screen.queryByText("原文の本文")).not.toBeInTheDocument();
    expect(screen.queryByText("佐藤さん：睡眠の記録がありません。")).not.toBeInTheDocument();
    expect(screen.getByText(/Automatic translation/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Translate to English" })).not.toBeInTheDocument();

    const calls = textsCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(JSON.parse((calls[0][1] as RequestInit).body as string)).toEqual({
      texts: ["原文の本文", "佐藤さん：睡眠の記録がありません。", "職員"],
      lang: "en",
    });
  });

  it("詳細画面：原文に戻し、翻訳に戻しても、API は呼び直さない", async () => {
    useLang("en");
    const fetchMock = stubFetch((path, init) =>
      path === "/api/translate/texts" ? textsReply(init) : res(200, detail),
    );
    renderDetail();
    await screen.findByText("Translated body");

    fireEvent.click(screen.getByRole("button", { name: "Show the original" }));
    expect(screen.getByText("原文の本文")).toBeInTheDocument();
    expect(screen.queryByText("Translated body")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show the translation" }));
    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(textsCalls(fetchMock)).toHaveLength(1);
  });

  it("詳細画面：失敗したときは、エラーと原文を出し（自動では呼び直さず）、押すと呼び直せる", async () => {
    useLang("vi");
    let fail = true;
    const fetchMock = stubFetch((path, init) => {
      if (path !== "/api/translate/texts") return res(200, detail);
      return fail
        ? res(502, { message: "翻訳できませんでした。しばらくしてから、もう一度お試しください。" })
        : textsReply(init);
    });
    renderDetail();
    expect(await screen.findByText("Không dịch được. Vui lòng thử lại sau.")).toBeInTheDocument();
    expect(screen.getByText("原文の本文")).toBeInTheDocument();
    expect(textsCalls(fetchMock)).toHaveLength(1);

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Dịch lại" }));
    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(screen.queryByText("Không dịch được. Vui lòng thử lại sau.")).not.toBeInTheDocument();
  });

  const draftDictionary: Record<string, string> = {
    AIの原文: "Translated draft",
    指摘A: "Item A",
    AIの原文を直した: "Translated edited draft",
  };

  function renderNew() {
    render(
      <I18nProvider>
        <MemoryRouter>
          <HandoverNewPage />
        </MemoryRouter>
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Create handover" }));
  }

  function newPageFetch() {
    return stubFetch((path, init) => {
      if (path === "/api/handovers/generate")
        return res(200, { body: "AIの原文", missingItems: ["指摘A"] });
      if (path === "/api/translate/texts") {
        const { texts } = JSON.parse(init?.body as string) as { texts: string[] };
        return res(200, { texts: texts.map((x) => draftDictionary[x] ?? x) });
      }
      if (path === "/api/handovers" && init?.method === "POST") return res(201, detail);
      return res(404);
    });
  }

  it("作成画面：日本語以外のとき、下書きが自動で翻訳されて入力欄に入り、読むだけになる。保存するのは原文", async () => {
    useLang("en");
    const fetchMock = newPageFetch();
    renderNew();
    const box = (await screen.findByLabelText("Handover text")) as HTMLTextAreaElement;
    await waitFor(() => expect(box.value).toBe("Translated draft"));
    expect(box.readOnly).toBe(true);
    expect(screen.getByText("Item A")).toBeInTheDocument();
    expect(screen.getByText(/Automatic translation/)).toBeInTheDocument();
    const call = textsCalls(fetchMock)[0];
    expect(JSON.parse((call[1] as RequestInit).body as string)).toEqual({
      texts: ["AIの原文", "指摘A"],
      lang: "en",
    });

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

  it("作成画面：「Show the original」で原文を直せ、直している間は翻訳せず、「Show the translation」で直した本文が翻訳される", async () => {
    useLang("en");
    const fetchMock = newPageFetch();
    renderNew();
    const box = (await screen.findByLabelText("Handover text")) as HTMLTextAreaElement;
    await waitFor(() => expect(box.readOnly).toBe(true));

    fireEvent.click(screen.getByRole("button", { name: "Show the original" }));
    expect(box.value).toBe("AIの原文");
    expect(box.readOnly).toBe(false);

    fireEvent.change(box, { target: { value: "AIの原文を直した" } });
    expect(textsCalls(fetchMock)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Show the translation" }));
    await waitFor(() => expect(box.value).toBe("Translated edited draft"));
    expect(box.readOnly).toBe(true);
    expect(textsCalls(fetchMock)).toHaveLength(2);
  });
});
