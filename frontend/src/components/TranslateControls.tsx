import { useI18n } from "../i18n";
import type { Translation } from "./useTranslation";
import { Button, ErrorText } from "./ui";

// 作成画面の翻訳のボタン。ほかのボタンと同じ行に置く（翻訳が出ているときは、原文に戻すボタン）
export function TranslateButton({ translation }: { translation: Translation }) {
  const { t } = useI18n();
  if (!translation.available) return null;
  if (translation.result) {
    return (
      <Button variant="secondary" onClick={translation.showOriginal}>
        {t("translate.original")}
      </Button>
    );
  }
  return (
    <Button variant="ai" onClick={() => void translation.translate()} disabled={translation.busy}>
      {translation.busy ? t("translate.translating") : t("translate.button")}
    </Button>
  );
}

// 翻訳が出ているときの「自動翻訳」の注意書きと、翻訳に失敗したときのエラー
export function TranslateNotice({ translation }: { translation: Translation }) {
  const { t } = useI18n();
  if (!translation.available) return null;
  return (
    <>
      {translation.result && (
        <p className="muted" role="status">
          {t("translate.note")}
        </p>
      )}
      <ErrorText>{translation.error}</ErrorText>
    </>
  );
}
