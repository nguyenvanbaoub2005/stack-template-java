import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../I18nProvider";
import { setCurrentLang } from "../i18n";
import TranslationView from "./TranslationView";

const draft = { body: "原文の本文", missingItems: ["佐藤さん：睡眠の記録がありません。"] };

const json = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

function renderWith(lang: string) {
  localStorage.setItem("lang", lang);
  setCurrentLang(lang as "ja" | "en" | "vi");
  document.cookie = "XSRF-TOKEN=token";
  render(
    <I18nProvider>
      <TranslationView draft={draft} />
    </I18nProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("TranslationView", () => {
  it("日本語のときは何も出さない", () => {
    renderWith("ja");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("押すと翻訳を読むだけで出し、「自動翻訳」の注意書きと閉じるボタンがある", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      json(200, {
        body: "Translated body",
        missingItems: ["Mr. Sato: no sleep record."],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: "Translate to English" }));
    expect(await screen.findByText("Translated body")).toBeInTheDocument();
    expect(screen.getByText("Mr. Sato: no sleep record.")).toBeInTheDocument();
    expect(screen.getByText(/automatic translation/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/api/handovers/translate");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ ...draft, lang: "en" });

    fireEvent.click(screen.getByRole("button", { name: "Hide translation" }));
    expect(screen.queryByText("Translated body")).not.toBeInTheDocument();
  });

  it("ベトナム語のときは vi を送る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { body: "Bản dịch", missingItems: [] }));
    vi.stubGlobal("fetch", fetchMock);
    renderWith("vi");
    fireEvent.click(screen.getByRole("button", { name: "Dịch sang tiếng Việt" }));
    expect(await screen.findByText("Bản dịch")).toBeInTheDocument();
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string).lang).toBe("vi");
  });

  it("翻訳中はボタンを押せない。失敗したらエラーを出してもう一度押せる", async () => {
    let resolve: (v: unknown) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise((r) => {
          resolve = r;
        }),
      ),
    );
    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: "Translate to English" }));
    expect(screen.getByRole("button", { name: "Translating…" })).toBeDisabled();
    resolve(
      json(502, { message: "翻訳できませんでした。しばらくしてから、もう一度お試しください。" }),
    );
    expect(
      await screen.findByText("Could not translate. Please try again later."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Translate to English" })).toBeEnabled(),
    );
  });
});
