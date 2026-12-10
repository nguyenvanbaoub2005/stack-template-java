import { useI18n } from "../i18n";
import type { Translation } from "./useTranslation";
import { Button, ErrorText } from "./ui";

// 翻訳のボタン。ほかのボタンと同じ行に置く。
// auto のとき（詳細画面。自動で翻訳する）は、「翻訳する」ボタンは出さない：
// 翻訳が出ている間は「原文を見る」、原文を見ているときは「翻訳を見る」、失敗したときは「もう一度翻訳する」だけを出す。
export function TranslateButton({
  translation,
  auto = false,
}: {
  translation: Translation;
  auto?: boolean;
}) {
  const { t } = useI18n();
  if (!translation.available) return null;
  if (translation.result) {
    return (
      <Button variant="secondary" onClick={translation.showOriginal}>
        {t("translate.original")}
      </Button>
    );
  }
  const run = () => void translation.translate();
  if (auto) {
    if (translation.busy) {
      return (
        <Button variant="ai" disabled>
          {t("translate.translating")}
        </Button>
      );
    }
    if (translation.cached) {
      return (
        <Button variant="secondary" onClick={run}>
          {t("translate.show")}
        </Button>
      );
    }
    if (translation.error) {
      return (
        <Button variant="ai" onClick={run}>
          {t("translate.retry")}
        </Button>
      );
    }
    return null;
  }
  return (
    <Button variant="ai" onClick={run} disabled={translation.busy}>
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
