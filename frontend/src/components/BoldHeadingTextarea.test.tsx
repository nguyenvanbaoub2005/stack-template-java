import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import BoldHeadingTextarea from "./BoldHeadingTextarea";

const text = [
  "【申し送り】2026年12月2日（水）日勤",
  "■ 緊急性が高い",
  "佐藤 花子さん（201号室）",
  "事実：昼食もあまり進まなかった。",
  "要観察：体温の変化。",
  "確認依頼：食事量を確認してください。",
  "",
  "■ 所感（職員の記述）",
  "佐藤 花子さん：「熱っぽい感じがした」",
].join("\n");

function Sample({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <BoldHeadingTextarea
      aria-label="本文"
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  );
}

function strongTexts(container: HTMLElement) {
  return Array.from(container.querySelectorAll(".bold-textarea-strong")).map((e) => e.textContent);
}

describe("BoldHeadingTextarea", () => {
  it("入力欄の文字は変えず、見出しとラベルだけを太く見せる層を重ねる", () => {
    const { container } = render(<Sample initial={text} />);
    expect(screen.getByLabelText("本文")).toHaveValue(text);
    expect(strongTexts(container)).toEqual([
      "【申し送り】2026年12月2日（水）日勤",
      "■ 緊急性が高い",
      "事実：",
      "要観察：",
      "確認依頼：",
      "■ 所感（職員の記述）",
    ]);
    const overlay = container.querySelector(".bold-textarea-overlay");
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay?.textContent).toBe(text + "\n");
  });

  it("文字を直すと、層も同じ文字になる。HTML のような文字はタグにならない", () => {
    const { container } = render(<Sample initial={text} />);
    fireEvent.change(screen.getByLabelText("本文"), {
      target: { value: "■ 重要\n事実：<img src=x>" },
    });
    expect(strongTexts(container)).toEqual(["■ 重要", "事実："]);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByLabelText("本文")).toHaveValue("■ 重要\n事実：<img src=x>");
  });
});
