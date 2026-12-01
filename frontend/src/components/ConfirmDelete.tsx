import { useState } from "react";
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
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!asking) {
    return (
      <Button variant="danger" onClick={() => setAsking(true)}>
        削除する
      </Button>
    );
  }
  return (
    <div className="confirm" role="alertdialog" aria-label="削除の確認">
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
              setError("削除できませんでした。もう一度お試しください。");
            } finally {
              setBusy(false);
            }
          }}
        >
          はい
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
          いいえ
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
