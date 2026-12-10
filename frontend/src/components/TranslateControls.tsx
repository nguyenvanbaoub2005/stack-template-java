import { useI18n } from "../i18n";
import type { Translation } from "./useTranslation";
import { Button, ErrorText } from "./ui";

// 翻訳するボタンと、原文に戻すボタン。翻訳が出ているときは「自動翻訳」の注意書きを出す
export default function TranslateControls({ translation }: { translation: Translation }) {
  const { t } = useI18n();
  if (!translation.available) return null;
  return (
    <>
      {translation.result ? (
        <>
          <p className="muted" role="status">
            {t("translate.note")}
          </p>
          <div className="form-actions">
            <Button variant="secondary" onClick={translation.showOriginal}>
              {t("translate.original")}
            </Button>
          </div>
        </>
      ) : (
        <div className="form-actions">
          <Button
            variant="ai"
            onClick={() => void translation.translate()}
            disabled={translation.busy}
          >
            {translation.busy ? t("translate.translating") : t("translate.button")}
          </Button>
        </div>
      )}
      <ErrorText>{translation.error}</ErrorText>
    </>
  );
}
