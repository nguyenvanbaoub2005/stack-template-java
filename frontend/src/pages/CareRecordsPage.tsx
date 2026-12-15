import { useCallback, useEffect, useState } from "react";
import {
  SHIFTS,
  createCareRecord,
  deleteCareRecord,
  fetchAllResidents,
  fetchCareRecords,
  updateCareRecord,
  type CareRecord,
  type FieldErrors,
  type ResidentOption,
  type Shift,
} from "../api";
import ConfirmDelete from "../components/ConfirmDelete";
import Pager from "../components/Pager";
import TranslationStatus from "../components/TranslationStatus";
import { translate, useI18n } from "../i18n";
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
import { formatDateTime, isoToJapanInput, japanInputToIso, nowInJapanInput } from "../format";

export default function CareRecordsPage() {
  const { t } = useI18n();
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [residentId, setResidentId] = useState("");
  const [recordedAt, setRecordedAt] = useState(nowInJapanInput());
  const [shift, setShift] = useState<Shift>("DAY");
  const [content, setContent] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [filterDate, setFilterDate] = useState("");
  const [filterShift, setFilterShift] = useState<Shift | "">("");
  const [applied, setApplied] = useState<{ date: string; shift: Shift | "" }>({
    date: "",
    shift: "",
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: CareRecord[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);

  // 日本語以外のときは、画面に出す文（利用者名・居室・記録・職員名）を翻訳して出す。登録・編集のフォームには、もとの文を使う
  const tr = useTranslated([
    ...residents.flatMap((r) => [r.name, r.room]),
    ...(data?.items.flatMap((r) => [r.residentName, r.content, r.createdByName]) ?? []),
  ]);

  const load = useCallback(async (p: number, f: { date: string; shift: Shift | "" }) => {
    try {
      setData(await fetchCareRecords(p, f.date, f.shift));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void load(page, applied);
  }, [load, page, applied]);

  useEffect(() => {
    void fetchAllResidents()
      .then(setResidents)
      .catch(() => setErrors({ form: translate("records.residentsFailed") }));
  }, []);

  function startEdit(r: CareRecord) {
    setCreated(false);
    setEditingId(r.id);
    setResidentId(String(r.residentId));
    setRecordedAt(isoToJapanInput(r.recordedAt));
    setShift(r.shift);
    setContent(r.content);
    setErrors({});
    window.scrollTo({ top: 0 });
  }

  function cancelEdit() {
    setEditingId(null);
    setResidentId("");
    setRecordedAt(nowInJapanInput());
    setShift("DAY");
    setContent("");
    setErrors({});
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setCreated(false);
    try {
      const input = {
        residentId: residentId ? Number(residentId) : null,
        recordedAt: recordedAt ? japanInputToIso(recordedAt) : "",
        shift,
        content,
      };
      if (editingId !== null) {
        const result = await updateCareRecord(editingId, input);
        if (!result.ok) {
          setErrors(result.errors);
          return;
        }
        cancelEdit();
        await load(page, applied);
        return;
      }
      const result = await createCareRecord(input);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setContent("");
      setCreated(true);
      setApplied({ date: "", shift: "" });
      setFilterDate("");
      setFilterShift("");
      if (page === 0) await load(0, { date: "", shift: "" });
      else setPage(0);
    } catch {
      setErrors({ form: t("common.saveFailed") });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: number) {
    await deleteCareRecord(id);
    if (editingId === id) cancelEdit();
    // 最後のページの最後の1件を消したときは、ひとつ前のページに戻る
    if (data && data.items.length === 1 && page > 0) setPage(page - 1);
    else await load(page, applied);
  }

  return (
    <>
      <PageHeader title={t("records.title")} />
      <p className="notice">{t("notice.fiction")}</p>
      <Card title={editingId !== null ? t("records.formEdit") : t("records.formNew")}>
        <form onSubmit={onSubmit} noValidate>
          <Field label={t("records.resident")} htmlFor="resident" error={errors.residentId}>
            <select
              id="resident"
              className="input"
              value={residentId}
              onChange={(e) => setResidentId(e.target.value)}
              aria-invalid={!!errors.residentId}
            >
              <option value="">{t("records.choose")}</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {tr(r.name)}
                  {r.room ? `（${tr(r.room)}）` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("records.recordedAt")} htmlFor="recordedAt" error={errors.recordedAt}>
            <input
              id="recordedAt"
              type="datetime-local"
              className="input"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
              aria-invalid={!!errors.recordedAt}
            />
          </Field>
          <Field label={t("common.shift")} htmlFor="shift" error={errors.shift}>
            <select
              id="shift"
              className="input"
              value={shift}
              onChange={(e) => setShift(e.target.value as Shift)}
            >
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {t(`shift.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label={t("records.content")}
            htmlFor="content"
            hint={t("common.japaneseHint")}
            error={errors.content}
          >
            <AutoGrowTextarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              aria-invalid={!!errors.content}
            />
          </Field>
          <ErrorText>{errors.form ?? errors.body}</ErrorText>
          {created && <SuccessText>{t("records.created")}</SuccessText>}
          <div className="form-actions">
            <Button type="submit" disabled={busy}>
              {editingId !== null ? t("common.saveDo") : t("common.register")}
            </Button>
            {editingId !== null && (
              <Button variant="secondary" onClick={cancelEdit} disabled={busy}>
                {t("common.cancel")}
              </Button>
            )}
          </div>
        </form>
      </Card>
      <Card title={t("records.list")}>
        <TranslationStatus />
        <form
          className="filter-row"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setApplied({ date: filterDate, shift: filterShift });
          }}
        >
          <Field label={t("common.date")} htmlFor="filterDate">
            <input
              id="filterDate"
              type="date"
              className="input"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
            />
          </Field>
          <Field label={t("records.filterShift")} htmlFor="filterShift">
            <select
              id="filterShift"
              className="input"
              value={filterShift}
              onChange={(e) => setFilterShift(e.target.value as Shift | "")}
            >
              <option value="">{t("common.all")}</option>
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {t(`shift.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" variant="secondary">
            {t("records.filter")}
          </Button>
        </form>
        {loadError && <ErrorText>{t("common.loadFailed")}</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">{t("records.empty")}</p>}
        <ul className="list">
          {data?.items.map((r) => (
            <li key={r.id} className="list-item">
              <div className="list-title">
                {tr(r.residentName)}　{formatDateTime(r.recordedAt)}　{t(`shift.${r.shift}`)}
              </div>
              <div>{tr(r.content)}</div>
              <div className="muted">{t("records.createdBy", { name: tr(r.createdByName) })}</div>
              <div className="form-actions">
                <Button variant="secondary" onClick={() => startEdit(r)}>
                  {t("common.edit")}
                </Button>
                <ConfirmDelete
                  message={t("records.confirmDelete")}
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
