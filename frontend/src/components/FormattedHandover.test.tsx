import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FormattedHandover from "./FormattedHandover";

const text = [
  "【申し送り】2026年12月2日（水）日勤",
  "■ 緊急性が高い",
  "佐藤 花子さん（201号室）",
  "事実：昼食もあまり進まなかった。13:00 ふらついた。",
  "要観察：ぼんやりしている様子と、体温の変化。",
  "確認依頼：食事量を確認してください。",
  "",
  "■ 所感（職員の記述）",
  "佐藤 花子さん：「熱っぽい感じがした」",
].join("\n");

describe("FormattedHandover", () => {
  it("見出しとラベルだけを太字にし、文字はそのまま出す", () => {
    render(<FormattedHandover text={text} label="確認用の表示" />);
    const region = screen.getByRole("region", { name: "確認用の表示" });
    const bold = Array.from(region.querySelectorAll("strong")).map((e) => e.textContent);
    expect(bold).toEqual([
      "【申し送り】2026年12月2日（水）日勤",
      "■ 緊急性が高い",
      "事実：",
      "要観察：",
      "確認依頼：",
      "■ 所感（職員の記述）",
    ]);
    expect(region.textContent).toContain("事実：昼食もあまり進まなかった。13:00 ふらついた。");
    expect(region.textContent).toContain("佐藤 花子さん：「熱っぽい感じがした」");
  });

  it("HTML のような文字は、タグとして扱わず文字のまま出す", () => {
    render(<FormattedHandover text={"事実：<b>x</b><img src=x>"} label="確認用の表示" />);
    const region = screen.getByRole("region", { name: "確認用の表示" });
    expect(region.querySelector("img")).toBeNull();
    expect(region.textContent).toContain("<b>x</b><img src=x>");
  });
});
