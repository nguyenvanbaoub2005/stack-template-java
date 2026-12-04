import { useState } from "react";
import {
  FICTION_NOTICE,
  SHIFTS,
  SHIFT_LABELS,
  createHandover,
  generateHandover,
  type FieldErrors,
  type HandoverDraft,
  type Shift,
} from "../api";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";
import { todayInJapan } from "../format";

export default function HandoverNewPage() {
  const [date, setDate] = useState(todayInJapan());
  const [shift, setShift] = useState<Shift>("DAY");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  // AI が作った申し送り。保存するときに使う日付とシフトは、作ったときのもの
  const [draft, setDraft] = useState<(HandoverDraft & { date: string; shift: Shift }) | null>(null);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);

  async function onGenerate(event: React.FormEvent) {
    event.preventDefault();
    setGenerating(true);
    setGenerateError("");
    setSaved(false);
    setErrors({});
    const result = await generateHandover(date, shift);
    setGenerating(false);
    if (!result.ok) {
      setGenerateError(result.message);
      return;
    }
    setDraft({ ...result.value, date, shift });
    setBody(result.value.body);
  }

  async function onSave() {
    if (!draft) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await createHandover({
        date: draft.date,
        shift: draft.shift,
        body,
        missingItems: draft.missingItems,
      });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setDraft(null);
      setBody("");
      setSaved(true);
    } catch {
      setErrors({ form: "保存できませんでした。もう一度お試しください。" });
    } finally {
      setSaving(false);
    }
  }

  // 破棄は画面の中だけの操作。API は呼ばない
  function onDiscard() {
    setDraft(null);
    setBody("");
    setErrors({});
    setSaved(false);
  }

  return (
    <>
      <PageHeader title="申し送り作成" />
      <p className="notice">{FICTION_NOTICE}</p>
      <Card title="日付とシフトを選ぶ">
        <form className="filter-row" onSubmit={onGenerate}>
          <Field label="日付" htmlFor="handoverDate">
            <input
              id="handoverDate"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="シフト" htmlFor="handoverShift">
            <select
              id="handoverShift"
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
          <Button type="submit" variant="ai" disabled={generating || !date}>
            {generating ? "作成中" : "申し送りを作る"}
          </Button>
        </form>
        <ErrorText>{generateError}</ErrorText>
        {saved && <p role="status">申し送りを保存しました。</p>}
      </Card>
      {draft && (
        <>
          <Card title="申し送り文（確認して、必要なら直してください）">
            <Field label="申し送り文" htmlFor="handoverBody" error={errors.body}>
              <textarea
                id="handoverBody"
                className="input textarea handover-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-invalid={!!errors.body}
              />
            </Field>
          </Card>
          <Card title="記録の抜け漏れの指摘">
            {draft.missingItems.length === 0 ? (
              <p className="muted">指摘はありません。</p>
            ) : (
              <ul className="list" aria-label="抜け漏れの指摘">
                {draft.missingItems.map((item, i) => (
                  <li key={i} className="list-item">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <ErrorText>{errors.form ?? errors.date ?? errors.shift}</ErrorText>
          <div className="form-actions">
            <Button onClick={() => void onSave()} disabled={saving}>
              保存
            </Button>
            <Button variant="secondary" onClick={onDiscard} disabled={saving}>
              破棄
            </Button>
          </div>
        </>
      )}
    </>
  );
}
