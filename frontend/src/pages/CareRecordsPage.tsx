import { useCallback, useEffect, useState } from "react";
import {
  FICTION_NOTICE,
  SHIFTS,
  SHIFT_LABELS,
  createCareRecord,
  fetchAllResidents,
  fetchCareRecords,
  type CareRecord,
  type FieldErrors,
  type ResidentOption,
  type Shift,
} from "../api";
import Pager from "../components/Pager";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";
import { formatDateTime, japanInputToIso, nowInJapanInput } from "../format";

export default function CareRecordsPage() {
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [residentId, setResidentId] = useState("");
  const [recordedAt, setRecordedAt] = useState(nowInJapanInput());
  const [shift, setShift] = useState<Shift>("DAY");
  const [content, setContent] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const [filterDate, setFilterDate] = useState("");
  const [filterShift, setFilterShift] = useState<Shift | "">("");
  const [applied, setApplied] = useState<{ date: string; shift: Shift | "" }>({
    date: "",
    shift: "",
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: CareRecord[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);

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
      .catch(() => setErrors({ form: "利用者を読み込めませんでした。" }));
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const result = await createCareRecord({
        residentId: residentId ? Number(residentId) : null,
        recordedAt: recordedAt ? japanInputToIso(recordedAt) : "",
        shift,
        content,
      });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setContent("");
      setApplied({ date: "", shift: "" });
      setFilterDate("");
      setFilterShift("");
      if (page === 0) await load(0, { date: "", shift: "" });
      else setPage(0);
    } catch {
      setErrors({ form: "保存できませんでした。もう一度お試しください。" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="ケア記録" />
      <p className="notice">{FICTION_NOTICE}</p>
      <Card title="記録を登録する">
        <form onSubmit={onSubmit} noValidate>
          <Field label="利用者" htmlFor="resident" error={errors.residentId}>
            <select
              id="resident"
              className="input"
              value={residentId}
              onChange={(e) => setResidentId(e.target.value)}
              aria-invalid={!!errors.residentId}
            >
              <option value="">選んでください</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.room ? `（${r.room}）` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="日時（日本時間）" htmlFor="recordedAt" error={errors.recordedAt}>
            <input
              id="recordedAt"
              type="datetime-local"
              className="input"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
              aria-invalid={!!errors.recordedAt}
            />
          </Field>
          <Field label="シフト" htmlFor="shift" error={errors.shift}>
            <select
              id="shift"
              className="input"
              value={shift}
              onChange={(e) => setShift(e.target.value as Shift)}
            >
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {SHIFT_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="記録テキスト" htmlFor="content" error={errors.content}>
            <textarea
              id="content"
              className="input"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              aria-invalid={!!errors.content}
            />
          </Field>
          <ErrorText>{errors.form ?? errors.body}</ErrorText>
          <Button type="submit" disabled={busy}>
            登録する
          </Button>
        </form>
      </Card>
      <Card title="記録の一覧">
        <form
          className="filter-row"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setApplied({ date: filterDate, shift: filterShift });
          }}
        >
          <Field label="日付" htmlFor="filterDate">
            <input
              id="filterDate"
              type="date"
              className="input"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
            />
          </Field>
          <Field label="シフトで絞り込む" htmlFor="filterShift">
            <select
              id="filterShift"
              className="input"
              value={filterShift}
              onChange={(e) => setFilterShift(e.target.value as Shift | "")}
            >
              <option value="">すべて</option>
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {SHIFT_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" variant="secondary">
            絞り込み
          </Button>
        </form>
        {loadError && <ErrorText>読み込めませんでした。</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">記録がありません。</p>}
        <ul className="list">
          {data?.items.map((r) => (
            <li key={r.id} className="list-item">
              <div className="list-title">
                {r.residentName}　{formatDateTime(r.recordedAt)}　{SHIFT_LABELS[r.shift]}
              </div>
              <div>{r.content}</div>
              <div className="muted">記録した職員：{r.createdByName}</div>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} totalPages={data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
