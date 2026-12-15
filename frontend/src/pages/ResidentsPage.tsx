import { useCallback, useEffect, useState } from "react";
import {
  createResident,
  deleteResident,
  fetchResidents,
  updateResident,
  type FieldErrors,
  type Resident,
} from "../api";
import ConfirmDelete from "../components/ConfirmDelete";
import Pager from "../components/Pager";
import TranslationStatus from "../components/TranslationStatus";
import { useI18n } from "../i18n";
import { useTranslated } from "../useTranslated";
import {
  AutoGrowTextarea,
  Button,
  Card,
  ErrorText,
  Field,
  PageHeader,
  SuccessText,
} from "../components/ui";

export default function ResidentsPage() {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: Resident[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [room, setRoom] = useState("");
  const [careLevel, setCareLevel] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // 日本語以外のときは、一覧の文を翻訳して出す（編集のフォームには、もとの文を入れる）
  const tr = useTranslated(data?.items.flatMap((r) => [r.name, r.room, r.notes]) ?? []);

  const load = useCallback(async (p: number) => {
    try {
      const result = await fetchResidents(p);
      setData(result);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void load(page);
  }, [load, page]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setRoom("");
    setCareLevel("");
    setNotes("");
    setErrors({});
  }

  function startEdit(r: Resident) {
    setCreated(false);
    setEditingId(r.id);
    setName(r.name);
    setRoom(r.room ?? "");
    setCareLevel(r.careLevel ? String(r.careLevel) : "");
    setNotes(r.notes ?? "");
    setErrors({});
    window.scrollTo({ top: 0 });
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setCreated(false);
    try {
      const input = {
        name,
        room,
        careLevel: careLevel ? Number(careLevel) : null,
        notes,
      };
      const result =
        editingId !== null ? await updateResident(editingId, input) : await createResident(input);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      const wasNew = editingId === null;
      resetForm();
      await load(page);
      setCreated(wasNew);
    } catch {
      setErrors({ form: t("common.saveFailed") });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: number) {
    await deleteResident(id);
    if (editingId === id) resetForm();
    // 最後のページの最後の1件を消したときは、ひとつ前のページに戻る
    if (data && data.items.length === 1 && page > 0) setPage(page - 1);
    else await load(page);
  }

  return (
    <>
      <PageHeader title={t("residents.title")} />
      <p className="notice">{t("notice.fiction")}</p>
      <Card title={editingId !== null ? t("residents.formEdit") : t("residents.formNew")}>
        <form onSubmit={onSubmit} noValidate>
          <Field label={t("residents.name")} htmlFor="name" error={errors.name}>
            <input
              id="name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!errors.name}
            />
          </Field>
          <Field label={t("residents.room")} htmlFor="room" optional error={errors.room}>
            <input
              id="room"
              className="input"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              aria-invalid={!!errors.room}
            />
          </Field>
          <Field
            label={t("residents.careLevel")}
            htmlFor="careLevel"
            optional
            error={errors.careLevel}
          >
            <select
              id="careLevel"
              className="input"
              value={careLevel}
              onChange={(e) => setCareLevel(e.target.value)}
            >
              <option value="">{t("residents.unselected")}</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label={t("residents.notes")}
            htmlFor="notes"
            optional
            hint={t("common.japaneseHint")}
            error={errors.notes}
          >
            <AutoGrowTextarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-invalid={!!errors.notes}
            />
          </Field>
          <ErrorText>{errors.form ?? errors.body}</ErrorText>
          {created && <SuccessText>{t("residents.created")}</SuccessText>}
          <div className="form-actions">
            <Button type="submit" disabled={busy}>
              {editingId !== null ? t("common.saveDo") : t("common.register")}
            </Button>
            {editingId !== null && (
              <Button variant="secondary" onClick={resetForm} disabled={busy}>
                {t("common.cancel")}
              </Button>
            )}
          </div>
        </form>
      </Card>
      <Card title={t("common.list")}>
        <TranslationStatus />
        {loadError && <ErrorText>{t("common.loadFailed")}</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">{t("residents.empty")}</p>}
        <ul className="list">
          {data?.items.map((r) => (
            <li key={r.id} className="list-item">
              <div className="list-title">{tr(r.name)}</div>
              <div>
                {t("residents.roomLine", {
                  room: r.room ? tr(r.room) : "—",
                  level: r.careLevel ?? "—",
                })}
              </div>
              {r.notes && (
                <div className="muted">{t("residents.notesLine", { notes: tr(r.notes) })}</div>
              )}
              <div className="form-actions">
                <Button variant="secondary" onClick={() => startEdit(r)}>
                  {t("common.edit")}
                </Button>
                <ConfirmDelete
                  message={t("residents.confirmDelete")}
                  onConfirm={() => onDelete(r.id)}
                />
              </div>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} totalPages={data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
