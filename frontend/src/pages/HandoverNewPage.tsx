import { useState } from "react";
import {
  SHIFTS,
  createHandover,
  generateHandover,
  type FieldErrors,
  type HandoverDraft,
  type Shift,
} from "../api";
import { Button, Card, ErrorText, Field, PageHeader } from "../components/ui";
import FormattedHandover from "../components/FormattedHandover";
import TranslationStatus from "../components/TranslationStatus";
import { useI18n } from "../i18n";
import { useTranslated } from "../useTranslated";
import { todayInJapan } from "../format";

export default function HandoverNewPage() {
  const { t } = useI18n();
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
  // 日本語以外のときは、下書きと指摘を自動で翻訳して出す。翻訳を出している間、入力欄は読むだけ（保存するのは原文）。
  // 直したいときは「原文を見る」を押す（そのあいだは翻訳しない）
  const tr = useTranslated(draft ? [body, ...draft.missingItems] : []);
  const shownBody = tr(body);
  const showingTranslation = !!draft && shownBody !== body;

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
      setErrors({ form: t("common.saveFailed") });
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
      <PageHeader title={t("handoverNew.title")} />
      <p className="notice">{t("notice.fiction")}</p>
      <Card title={t("handoverNew.pick")}>
        <form className="filter-row" onSubmit={onGenerate}>
          <Field label={t("common.date")} htmlFor="handoverDate">
            <input
              id="handoverDate"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label={t("common.shift")} htmlFor="handoverShift">
            <select
              id="handoverShift"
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
          <Button type="submit" variant="ai" disabled={generating || !date}>
            {generating ? t("handoverNew.generating") : t("handoverNew.generate")}
          </Button>
        </form>
        <ErrorText>{generateError}</ErrorText>
        {saved && <p role="status">{t("handoverNew.saved")}</p>}
      </Card>
      {draft && (
        <>
          <Card title={t("handoverNew.bodyCard")}>
            <Field label={t("handoverNew.body")} htmlFor="handoverBody" error={errors.body}>
              <textarea
                id="handoverBody"
                className="input textarea handover-body"
                value={shownBody}
                readOnly={showingTranslation}
                onChange={(e) => setBody(e.target.value)}
                aria-invalid={!!errors.body}
              />
            </Field>
            <TranslationStatus />
            <p className="muted">{t("handoverNew.preview")}</p>
            <FormattedHandover text={shownBody} label={t("handoverNew.preview")} />
          </Card>
          <Card title={t("handoverNew.missingCard")}>
            {draft.missingItems.length === 0 ? (
              <p className="muted">{t("handoverNew.noMissing")}</p>
            ) : (
              <ul className="list" aria-label={t("handoverNew.missingLabel")}>
                {draft.missingItems.map((item, i) => (
                  <li key={i} className="list-item">
                    {tr(item)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <ErrorText>{errors.form ?? errors.date ?? errors.shift}</ErrorText>
          <div className="form-actions">
            <Button onClick={() => void onSave()} disabled={saving}>
              {t("common.save")}
            </Button>
            <Button variant="secondary" onClick={onDiscard} disabled={saving}>
              {t("handoverNew.discard")}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
