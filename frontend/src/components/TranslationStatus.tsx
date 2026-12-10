import { useI18n } from "../i18n";
import { useTranslationContext } from "../translationContext";
import { Button, ErrorText } from "./ui";

// 画面の上に置く、翻訳の状態。「翻訳中」、「自動翻訳」の注意書きと原文・翻訳の切り替え、失敗したときのエラーと再試行
export default function TranslationStatus() {
  const { lang, t } = useI18n();
  const { pending, error, showOriginal, setShowOriginal, retry } = useTranslationContext();
  if (lang === "ja") return null;
  const message = error && error.lang === lang ? error.message : "";

  return (
    <div className="translation-status">
      {pending > 0 && (
        <p className="muted" role="status">
          {t("translate.translating")}
        </p>
      )}
      {pending === 0 && !message && (
        <>
          <p className="muted" role="status">
            {t("translate.note")}
          </p>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setShowOriginal(!showOriginal)}>
              {showOriginal ? t("translate.show") : t("translate.original")}
            </Button>
          </div>
        </>
      )}
      {pending === 0 && message && (
        <>
          <ErrorText>{message}</ErrorText>
          <div className="form-actions">
            <Button variant="ai" onClick={retry}>
              {t("translate.retry")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
