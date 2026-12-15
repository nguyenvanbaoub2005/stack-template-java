import { useRef } from "react";
import type { TextareaHTMLAttributes } from "react";

// 見出しの行（「■」「【」で始まる行）と、「事実：」「要観察：」「確認依頼：」のラベルを太く見せるテキストエリア。
// 入力欄は本物の textarea のまま。その上に、押せない（マウスを通す）見せるだけの層を重ねて、見出しの文字だけに縁取りを足す。
// 文字の太さ（font-weight）は変えないので、文字の幅が変わらず、改行の位置やカーソルがずれない。文字は一切書き換えない。
const HEADING_LINE = /^[■【]/;
const LABEL = /^(事実|要観察|確認依頼)：/;

function overlayParts(text: string) {
  return text.split("\n").map((line, i) => {
    if (HEADING_LINE.test(line)) return { key: i, bold: line, rest: "" };
    const m = LABEL.exec(line);
    if (m) return { key: i, bold: m[0], rest: line.slice(m[0].length) };
    return { key: i, bold: "", rest: line };
  });
}

export default function BoldHeadingTextarea({
  className = "",
  value,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const parts = overlayParts(value);
  return (
    <div className="bold-textarea">
      <textarea
        className={`input ${className}`}
        value={value}
        onScroll={(e) => {
          if (overlayRef.current) overlayRef.current.scrollTop = e.currentTarget.scrollTop;
        }}
        {...rest}
      />
      <div className="bold-textarea-overlay" ref={overlayRef} aria-hidden="true">
        {parts.map((p) => (
          <span key={p.key}>
            {p.bold && <span className="bold-textarea-strong">{p.bold}</span>}
            <span className="bold-textarea-clear">{p.rest}</span>
            {"\n"}
          </span>
        ))}
      </div>
    </div>
  );
}
