import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  deleteHandover,
  fetchHandover,
  updateHandoverBody,
  type FieldErrors,
  type Handover,
} from "../api";
import ConfirmDelete from "../components/ConfirmDelete";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";
import { TranslateButton, TranslateNotice } from "../components/TranslateControls";
import { useTranslation } from "../components/useTranslation";
import { useI18n } from "../i18n";
import NotFoundPage from "./NotFoundPage";

export default function HandoverDetailPage() {
  const { t } = useI18n();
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

  // 表示言語が日本語以外のときは、開いたとき・言語を変えたときに、自動で翻訳する
  const translation = useTranslation(
    handover ? { body: handover.body, missingItems: handover.missingItems } : null,
    true,
  );

  if (notFound) return <NotFoundPage />;
  if (loadError) return <ErrorText>{t("common.loadFailed")}</ErrorText>;
  if (!handover) return <p>{t("app.loading")}</p>;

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
      setErrors({ form: t("common.saveFailed") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={t("handovers.detailTitle", {
          date: formatDate(handover.date),
          shift: t(`shift.${handover.shift}`),
        })}
        description={`${t("common.createdBy", { name: handover.createdByName })}　${t("common.savedAt", { at: formatDateTime(handover.createdAt) })}`}
        back={{ to: "/handovers", label: t("handovers.title") }}
      />
      <Card title={t("handoverNew.body")}>
        {editing ? (
          <>
            <Field label={t("handoverNew.body")} htmlFor="handoverBody" error={errors.body}>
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
                {t("common.save")}
              </Button>
              <Button variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
                {t("common.cancel")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="handover-text">{translation.result?.body ?? handover.body}</p>
            <TranslateNotice translation={translation} />
            <div className="form-actions form-actions-compact">
              <Button variant="secondary" onClick={startEdit}>
                {t("common.edit")}
              </Button>
              <ConfirmDelete
                message={t("handovers.confirmDelete")}
                onConfirm={async () => {
                  await deleteHandover(handover.id);
                  void navigate("/handovers");
                }}
              />
              <TranslateButton translation={translation} auto />
            </div>
          </>
        )}
      </Card>
      <Card title={t("handoverNew.missingCard")}>
        {(translation.result?.missingItems ?? handover.missingItems).length === 0 ? (
          <p className="muted">{t("handoverNew.noMissing")}</p>
        ) : (
          <ul className="list" aria-label={t("handoverNew.missingLabel")}>
            {(translation.result?.missingItems ?? handover.missingItems).map((item, i) => (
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
