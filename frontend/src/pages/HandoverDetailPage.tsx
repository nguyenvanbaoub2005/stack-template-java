import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  SHIFT_LABELS,
  deleteHandover,
  fetchHandover,
  updateHandoverBody,
  type FieldErrors,
  type Handover,
} from "../api";
import ConfirmDelete from "../components/ConfirmDelete";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";
import NotFoundPage from "./NotFoundPage";

export default function HandoverDetailPage() {
  const { id = "" } = useParams();
  const [handover, setHandover] = useState<Handover | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draftBody, setDraftBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    let cancelled = false;
    setHandover(null);
    setNotFound(false);
    setLoadError(false);
    setEditing(false);
    fetchHandover(id)
      .then((h) => {
        if (cancelled) return;
        if (h) setHandover(h);
        else setNotFound(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound) return <NotFoundPage />;
  if (loadError) return <ErrorText>読み込めませんでした。</ErrorText>;
  if (!handover) return <p>読み込み中…</p>;

  function startEdit() {
    if (!handover) return;
    setDraftBody(handover.body);
    setErrors({});
    setEditing(true);
  }

  async function onSave() {
    if (!handover) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await updateHandoverBody(handover.id, draftBody);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setHandover(result.value);
      setEditing(false);
    } catch {
      setErrors({ form: "保存できませんでした。もう一度お試しください。" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={`${formatDate(handover.date)}　${SHIFT_LABELS[handover.shift]}の申し送り`}
        description={`作成した職員：${handover.createdByName}　保存：${formatDateTime(handover.createdAt)}`}
        back={{ to: "/handovers", label: "申し送り履歴" }}
      />
      <Card title="申し送り文">
        {editing ? (
          <>
            <Field label="申し送り文" htmlFor="handoverBody" error={errors.body}>
              <textarea
                id="handoverBody"
                className="input textarea handover-body"
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                aria-invalid={!!errors.body}
              />
            </Field>
            <ErrorText>{errors.form}</ErrorText>
            <div className="form-actions">
              <Button onClick={() => void onSave()} disabled={saving}>
                保存
              </Button>
              <Button variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
                キャンセル
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="handover-text">{handover.body}</p>
            <div className="form-actions">
              <Button variant="secondary" onClick={startEdit}>
                編集
              </Button>
              <ConfirmDelete
                message="この申し送りを削除します。よろしいですか？"
                onConfirm={async () => {
                  await deleteHandover(handover.id);
                  void navigate("/handovers");
                }}
              />
            </div>
          </>
        )}
      </Card>
      <Card title="記録の抜け漏れの指摘">
        {handover.missingItems.length === 0 ? (
          <p className="muted">指摘はありません。</p>
        ) : (
          <ul className="list" aria-label="抜け漏れの指摘">
            {handover.missingItems.map((item, i) => (
              <li key={i} className="list-item">
                {item}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
