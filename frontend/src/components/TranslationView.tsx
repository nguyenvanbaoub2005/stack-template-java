import { useState } from "react";
import { translateHandover, type HandoverDraft } from "../api";
import { useI18n } from "../i18n";
import { Button, Card, ErrorText } from "./ui";

// 申し送りを参考のために翻訳して、読むだけで見せる（保存も編集もできない。原文が正式な記録）。
// 表示言語が日本語のときは、何も出さない。本文・指摘・言語が変わったら、呼び出し側が key を変えて作り直す
export default function TranslationView({ draft }: { draft: HandoverDraft }) {
  const { lang, t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<HandoverDraft | null>(null);

  if (lang === "ja") return null;

  async function onTranslate() {
    if (lang === "ja") return;
    setBusy(true);
    setError("");
    const response = await translateHandover(draft, lang);
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult(response.value);
  }

  return (
    <>
      <div className="form-actions">
        <Button variant="ai" onClick={() => void onTranslate()} disabled={busy}>
          {busy ? t("translate.translating") : t("translate.button")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
      {result && (
        <Card title={t("translate.title")}>
          <p className="muted">{t("translate.note")}</p>
          <p className="handover-text">{result.body}</p>
          {result.missingItems.length > 0 && (
            <ul className="list" aria-label={t("handoverNew.missingLabel")}>
              {result.missingItems.map((item, i) => (
                <li key={i} className="list-item">
                  {item}
                </li>
              ))}
            </ul>
          )}
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setResult(null)}>
              {t("translate.hide")}
            </Button>
          </div>
        </Card>
      )}
    </>
  );
}
