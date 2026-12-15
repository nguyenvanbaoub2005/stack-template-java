// 申し送り文を、見出しを太字にして見せる（表示だけ。文字は変えない）。HTML は使わず、React の文字として出す
const BOLD_LINE = /^[■【]/;
const LABEL = /^(事実|要観察|確認依頼)：/;

export default function FormattedHandover({ text, label }: { text: string; label: string }) {
  return (
    <div className="handover-preview" role="region" aria-label={label}>
      {text.split("\n").map((line, i) => {
        if (line === "") return <br key={i} />;
        if (BOLD_LINE.test(line)) {
          return (
            <div key={i}>
              <strong>{line}</strong>
            </div>
          );
        }
        const m = LABEL.exec(line);
        if (m) {
          return (
            <div key={i}>
              <strong>{m[0]}</strong>
              {line.slice(m[0].length)}
            </div>
          );
        }
        return <div key={i}>{line}</div>;
      })}
    </div>
  );
}
