import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "./I18nProvider";
import { setCurrentLang, useI18n } from "./i18n";
import { useTranslated } from "./useTranslated";

const res = (status: number, body?: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
});

function Probe({ texts }: { texts: string[] }) {
  const tr = useTranslated(texts);
  const { setLang } = useI18n();
  return (
    <>
      <ul>
        {texts.map((x, i) => (
          <li key={i}>{tr(x).slice(0, 30)}</li>
        ))}
      </ul>
      <button onClick={() => setLang("vi")}>to-vi</button>
      <button onClick={() => setLang("ja")}>to-ja</button>
    </>
  );
}

function stubTranslate(prefix = "EN:") {
  const fetchMock = vi.fn((_path: string, init?: RequestInit) => {
    const { texts } = JSON.parse(init?.body as string) as { texts: string[] };
    return Promise.resolve(res(200, { texts: texts.map((x) => prefix + x) }));
  });
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "XSRF-TOKEN=token";
  return fetchMock;
}

function renderProbe(texts: string[]) {
  return render(
    <I18nProvider>
      <Probe texts={texts} />
    </I18nProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("lang", "en");
  setCurrentLang("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLang("ja");
});

describe("TranslationProvider / useTranslated", () => {
  it("重複・空・長すぎる文を除いて、まとめて1回だけ翻訳する", async () => {
    const fetchMock = stubTranslate();
    renderProbe(["あ", "い", "あ", " ", "う".repeat(1001)]);
    expect(await screen.findAllByText("EN:あ")).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)).toEqual({
      texts: ["あ", "い"],
      lang: "en",
    });
    // 長すぎる文は、翻訳せずに原文のまま
    expect(screen.getByText("う".repeat(30))).toBeInTheDocument();
  });

  it("覚えた文は、描き直しても、別の画面（同じ文）でも、API を呼ばない", async () => {
    const fetchMock = stubTranslate();
    const first = renderProbe(["あ"]);
    await screen.findByText("EN:あ");
    first.rerender(
      <I18nProvider>
        <Probe texts={["あ"]} />
      </I18nProvider>,
    );
    first.unmount();
    renderProbe(["あ"]);
    expect(await screen.findByText("EN:あ")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("翻訳は sessionStorage に残り、読み込み直しても（新しく作り直しても）すぐ出る", async () => {
    const fetchMock = stubTranslate();
    const first = renderProbe(["あ"]);
    await screen.findByText("EN:あ");
    await waitFor(() => expect(sessionStorage.getItem("translation-cache-v1")).toContain("EN:あ"));
    first.unmount();

    renderProbe(["あ"]);
    // API の返事を待たずに、最初の描画から翻訳が出る
    expect(screen.getByText("EN:あ")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("言語ごとに別に覚え、日本語に戻したら API を呼ばず原文を出す", async () => {
    const fetchMock = stubTranslate();
    renderProbe(["あ"]);
    await screen.findByText("EN:あ");

    fireEvent.click(screen.getByRole("button", { name: "to-vi" }));
    expect(await screen.findByText("EN:あ")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string).lang).toBe("vi");

    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    expect(screen.getByText("あ")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("100件を超えるときは、100件ずつに分けて呼ぶ", async () => {
    const fetchMock = stubTranslate();
    const texts = Array.from({ length: 150 }, (_, i) => `文${i}`);
    renderProbe(texts);
    await screen.findByText("EN:文149");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const sizes = fetchMock.mock.calls.map(
      ([, init]) =>
        (JSON.parse((init as RequestInit).body as string) as { texts: string[] }).texts.length,
    );
    expect(sizes).toEqual([100, 50]);
  });

  it("失敗したときは、自動では呼び直さず、原文を出し続ける", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(res(502, { message: "x" })));
    vi.stubGlobal("fetch", fetchMock);
    document.cookie = "XSRF-TOKEN=token";
    renderProbe(["あ"]);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.getByText("あ")).toBeInTheDocument();
    // 描き直しが続いても、呼び直さない
    fireEvent.click(screen.getByRole("button", { name: "to-ja" }));
    fireEvent.click(screen.getByRole("button", { name: "to-vi" }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(2));
  });
});
