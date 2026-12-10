import { useEffect, useRef, useState } from "react";
import { fetchHandovers, translateTexts, type HandoverListItem } from "../api";
import Pager from "../components/Pager";
import { Button, Card, ErrorText, LinkButton, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";
import { useI18n } from "../i18n";

type Result = { texts?: string[]; error?: string };

export default function HandoverListPage() {
  const { lang, t } = useI18n();
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: HandoverListItem[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  // 翻訳の結果。「言語:このページの申し送りの id」ごとに持つので、前に見たページに戻っても、また呼ばない
  const [results, setResults] = useState<Record<string, Result>>({});
  const inFlight = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetchHandovers(page)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoadError(false);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  // 表示言語が日本語以外のとき、このページの抜粋を自動で翻訳する（日本語に戻したら、原文を出すだけ）
  const key = data && lang !== "ja" ? `${lang}:${data.items.map((h) => h.id).join(",")}` : "";
  useEffect(() => {
    if (!data || lang === "ja" || data.items.length === 0 || !key) return;
    if (results[key] || inFlight.current.has(key)) return;
    inFlight.current.add(key);
    void translateTexts(
      data.items.map((h) => h.excerpt),
      lang,
    ).then((response) => {
      inFlight.current.delete(key);
      setResults((r) => ({
        ...r,
        [key]: response.ok ? { texts: response.value } : { error: response.message },
      }));
    });
  }, [data, lang, key, results]);

  const result = key ? results[key] : undefined;
  const translating = !!key && data !== null && data.items.length > 0 && !result;

  function retry() {
    setResults((r) => {
      const next = { ...r };
      delete next[key];
      return next;
    });
  }

  return (
    <>
      <PageHeader title={t("handovers.title")} />
      <Card>
        {loadError && <ErrorText>{t("common.loadFailed")}</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">{t("handovers.empty")}</p>}
        {translating && (
          <p className="muted" role="status">
            {t("translate.translating")}
          </p>
        )}
        {result?.texts && (
          <p className="muted" role="status">
            {t("translate.note")}
          </p>
        )}
        {result?.error && (
          <>
            <ErrorText>{result.error}</ErrorText>
            <div className="form-actions">
              <Button variant="ai" onClick={retry}>
                {t("translate.retry")}
              </Button>
            </div>
          </>
        )}
        <ul className="list">
          {data?.items.map((h, i) => (
            <li key={h.id} className="list-item">
              <div className="list-title">
                {formatDate(h.date)}　{t(`shift.${h.shift}`)}
              </div>
              <div className="muted">
                {t("common.createdBy", { name: h.createdByName })}　
                {t("common.savedAt", { at: formatDateTime(h.createdAt) })}
              </div>
              <div className="handover-excerpt">{result?.texts?.[i] ?? h.excerpt}</div>
              <LinkButton to={`/handovers/${h.id}`}>{t("common.detail")}</LinkButton>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} totalPages={data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
