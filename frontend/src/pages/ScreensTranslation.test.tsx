import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../I18nProvider";
import { setCurrentLang } from "../i18n";
import CareRecordsPage from "./CareRecordsPage";
import ResidentsPage from "./ResidentsPage";

const res = (status: number, body?: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

const dictionary: Record<string, string> = {
  "鈴木 良子": "Suzuki Yoshiko",
  "305号室": "Room 305",
  むせやすい: "Chokes easily",
  昼食を全量食べた: "Ate all of lunch",
  職員A: "Staff A",
};

function setup(handler: (path: string) => unknown) {
  localStorage.setItem("lang", "en");
  setCurrentLang("en");
  document.cookie = "XSRF-TOKEN=token";
  const fetchMock = vi.fn((path: string, init?: RequestInit) => {
    if (path === "/api/translate/texts") {
      const { texts } = JSON.parse(init?.body as string) as { texts: string[] };
      return Promise.resolve(res(200, { texts: texts.map((x) => dictionary[x] ?? x) }));
    }
    return Promise.resolve(handler(path));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const translateBody = (fetchMock: ReturnType<typeof setup>) =>
  JSON.parse(
    (fetchMock.mock.calls.find(([p]) => p === "/api/translate/texts")?.[1] as RequestInit)
      .body as string,
  ) as { texts: string[]; lang: string };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("画面ごとの自動翻訳", () => {
  it("利用者一覧：氏名・居室・注意事項を翻訳して出し、編集のフォームにはもとの文を入れる", async () => {
    const fetchMock = setup(() =>
      res(200, {
        items: [{ id: 1, name: "鈴木 良子", room: "305号室", careLevel: 5, notes: "むせやすい" }],
        page: 0,
        totalPages: 1,
        totalItems: 1,
      }),
    );
    render(
      <I18nProvider>
        <MemoryRouter>
          <ResidentsPage />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(await screen.findByText("Suzuki Yoshiko")).toBeInTheDocument();
    expect(screen.getByText(/Room 305/)).toBeInTheDocument();
    expect(screen.getByText(/Chokes easily/)).toBeInTheDocument();
    expect(translateBody(fetchMock)).toEqual({
      texts: ["鈴木 良子", "305号室", "むせやすい"],
      lang: "en",
    });

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Name (pseudonym)")).toHaveValue("鈴木 良子");
    expect(screen.getByLabelText(/Room/)).toHaveValue("305号室");
  });

  it("ケア記録：利用者名・居室・記録・職員名を翻訳して出し、編集のフォームにはもとの文を入れる", async () => {
    const fetchMock = setup((path) => {
      if (path.startsWith("/api/residents/all"))
        return res(200, [{ id: 5, name: "鈴木 良子", room: "305号室" }]);
      return res(200, {
        items: [
          {
            id: 1,
            residentId: 5,
            residentName: "鈴木 良子",
            recordedAt: "2026-12-02T05:30:00Z",
            shift: "DAY",
            content: "昼食を全量食べた",
            createdByName: "職員A",
          },
        ],
        page: 0,
        totalPages: 1,
        totalItems: 1,
      });
    });
    render(
      <I18nProvider>
        <MemoryRouter>
          <CareRecordsPage />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(await screen.findByText("Ate all of lunch")).toBeInTheDocument();
    expect(screen.getByText(/Staff A/)).toBeInTheDocument();
    // 利用者の選択肢も翻訳される
    expect(
      await screen.findByRole("option", { name: "Suzuki Yoshiko（Room 305）" }),
    ).toBeInTheDocument();
    // 重複（同じ利用者名・居室）は、1回だけ送る
    const texts = translateBody(fetchMock).texts;
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts).toContain("昼食を全量食べた");

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Record text")).toHaveValue("昼食を全量食べた");
  });
});
