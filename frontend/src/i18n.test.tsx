import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "./I18nProvider";
import { DICTS, LANGS, setCurrentLang, translate, translateServerMessage, useI18n } from "./i18n";
import NotFoundPage from "./pages/NotFoundPage";

function Switcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <>
      <p>{t("nav.residents")}</p>
      <p>{t("shift.NIGHT")}</p>
      <p data-testid="lang">{lang}</p>
      <button onClick={() => setLang("en")}>en</button>
      <button onClick={() => setLang("vi")}>vi</button>
      <button onClick={() => setLang("id")}>id</button>
      <button onClick={() => setLang("ms")}>ms</button>
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  setCurrentLang("ja");
});
afterEach(() => vi.unstubAllGlobals());

describe("i18n", () => {
  it("初期値は日本語で、切り替えると表示が変わり、選んだ言語を残す", () => {
    render(
      <I18nProvider>
        <Switcher />
      </I18nProvider>,
    );
    expect(screen.getByText("利用者一覧")).toBeInTheDocument();
    expect(screen.getByText("夜勤")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "en" }));
    expect(screen.getByText("Residents")).toBeInTheDocument();
    expect(screen.getByText("Night shift")).toBeInTheDocument();
    expect(localStorage.getItem("lang")).toBe("en");
    expect(document.documentElement.lang).toBe("en");

    fireEvent.click(screen.getByRole("button", { name: "vi" }));
    expect(screen.getByText("Cư dân")).toBeInTheDocument();
    expect(screen.getByText("Ca đêm")).toBeInTheDocument();
  });

  it("インドネシア語とマレー語に切り替えられ、辞書のキーがすべてそろっている", () => {
    render(
      <I18nProvider>
        <Switcher />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "id" }));
    expect(screen.getByText("Penghuni")).toBeInTheDocument();
    expect(screen.getByText("Shift malam")).toBeInTheDocument();
    expect(localStorage.getItem("lang")).toBe("id");
    expect(document.documentElement.lang).toBe("id");

    fireEvent.click(screen.getByRole("button", { name: "ms" }));
    expect(screen.getByText("Syif malam")).toBeInTheDocument();
    expect(localStorage.getItem("lang")).toBe("ms");

    const jaKeys = Object.keys(DICTS.ja).sort();
    for (const l of LANGS) {
      expect(Object.keys(DICTS[l]).sort()).toEqual(jaKeys);
      for (const key of jaKeys) {
        expect(DICTS[l][key as keyof typeof DICTS.ja]).not.toBe("");
      }
    }
  });

  it("インドネシア語とマレー語でも、バックエンドのメッセージを訳す", () => {
    setCurrentLang("id");
    expect(translateServerMessage("氏名を入力してください。")).toBe("Silakan masukkan nama.");
    setCurrentLang("ms");
    expect(translateServerMessage("対象の記録がありません")).toBe(
      "Tiada rekod untuk tarikh dan syif yang dipilih.",
    );
  });

  it("残した言語で始まる", () => {
    localStorage.setItem("lang", "vi");
    render(
      <I18nProvider>
        <Switcher />
      </I18nProvider>,
    );
    expect(screen.getByTestId("lang")).toHaveTextContent("vi");
  });

  it("プロバイダーがなくても日本語で表示する", () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("見つかりません")).toBeInTheDocument();
  });

  it("バックエンドの日本語のメッセージを、今の言語にする。知らないメッセージはそのまま", () => {
    expect(translateServerMessage("氏名を入力してください。")).toBe("氏名を入力してください。");
    setCurrentLang("en");
    expect(translateServerMessage("氏名を入力してください。")).toBe("Please enter a name.");
    setCurrentLang("vi");
    expect(translateServerMessage("対象の記録がありません")).toBe(
      "Không có ghi chép cho ngày và ca đã chọn.",
    );
    expect(translateServerMessage("知らないメッセージ")).toBe("知らないメッセージ");
  });

  it("{name} のような埋め込みを置き換える", () => {
    setCurrentLang("en");
    expect(translate("home.loggedIn", { name: "Mai" })).toBe("Logged in as Mai.");
  });
});
