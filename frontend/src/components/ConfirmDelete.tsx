import { useState } from "react";
import { useI18n } from "../i18n";
import { Button, ErrorText } from "./ui";

// 削除の前に、同じページの中で確かめる（window.confirm は使わない）
// onConfirm が失敗したら（例外を投げたら）、エラーを出して確認を開いたままにする
export default function ConfirmDelete({
  message,
  onConfirm,
}: {
  message: string;
  onConfirm: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!asking) {
    return (
      <Button variant="danger" onClick={() => setAsking(true)}>
        {t("confirm.delete")}
      </Button>
    );
  }
  return (
    <div className="confirm" role="alertdialog" aria-label={t("confirm.label")}>
      <p>{message}</p>
      <div className="form-actions">
        <Button
          variant="danger"
          className="btn-danger-solid"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onConfirm();
            } catch {
              setError(t("confirm.failed"));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("confirm.yes")}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          autoFocus
          onClick={() => {
            setError(null);
            setAsking(false);
          }}
        >
          {t("confirm.no")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
