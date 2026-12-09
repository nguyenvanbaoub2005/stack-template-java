import { useCallback, useEffect, useState } from "react";
import {
  FICTION_NOTICE,
  createResident,
  deleteResident,
  fetchResidents,
  updateResident,
  type FieldErrors,
  type Resident,
} from "../api";
import ConfirmDelete from "../components/ConfirmDelete";
import Pager from "../components/Pager";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";

export default function ResidentsPage() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: Resident[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [room, setRoom] = useState("");
  const [careLevel, setCareLevel] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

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
      resetForm();
      await load(page);
    } catch {
      setErrors({ form: "保存できませんでした。もう一度お試しください。" });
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
      <PageHeader title="利用者一覧" />
      <p className="notice">{FICTION_NOTICE}</p>
      <Card title={editingId !== null ? "利用者を編集する" : "利用者を登録する"}>
        <form onSubmit={onSubmit} noValidate>
          <Field label="氏名（仮名）" htmlFor="name" error={errors.name}>
            <input
              id="name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!errors.name}
            />
          </Field>
          <Field label="居室" htmlFor="room" optional error={errors.room}>
            <input
              id="room"
              className="input"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              aria-invalid={!!errors.room}
            />
          </Field>
          <Field label="要介護度" htmlFor="careLevel" optional error={errors.careLevel}>
            <select
              id="careLevel"
              className="input"
              value={careLevel}
              onChange={(e) => setCareLevel(e.target.value)}
            >
              <option value="">未選択</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="注意事項" htmlFor="notes" optional error={errors.notes}>
            <textarea
              id="notes"
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-invalid={!!errors.notes}
            />
          </Field>
          <ErrorText>{errors.form ?? errors.body}</ErrorText>
          <div className="form-actions">
            <Button type="submit" disabled={busy}>
              {editingId !== null ? "保存する" : "登録する"}
            </Button>
            {editingId !== null && (
              <Button variant="secondary" onClick={resetForm} disabled={busy}>
                キャンセル
              </Button>
            )}
          </div>
        </form>
      </Card>
      <Card title="一覧">
        {loadError && <ErrorText>読み込めませんでした。</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">利用者がいません。</p>}
        <ul className="list">
          {data?.items.map((r) => (
            <li key={r.id} className="list-item">
              <div className="list-title">{r.name}</div>
              <div>
                居室：{r.room ?? "—"}　要介護度：{r.careLevel ?? "—"}
              </div>
              {r.notes && <div className="muted">注意事項：{r.notes}</div>}
              <div className="form-actions">
                <Button variant="secondary" onClick={() => startEdit(r)}>
                  編集
                </Button>
                <ConfirmDelete
                  message="この利用者を削除します。この利用者のケア記録も一緒に削除されます（保存済みの申し送りは残ります）。よろしいですか？"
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
