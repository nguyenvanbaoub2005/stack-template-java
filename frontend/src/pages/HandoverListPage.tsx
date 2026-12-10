import { useEffect, useState } from "react";
import { fetchHandovers, type HandoverListItem } from "../api";
import Pager from "../components/Pager";
import TranslationStatus from "../components/TranslationStatus";
import { Card, ErrorText, LinkButton, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";
import { useI18n } from "../i18n";
import { useTranslated } from "../useTranslated";

export default function HandoverListPage() {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: HandoverListItem[]; totalPages: number } | null>(null);
  const [loadError, setLoadError] = useState(false);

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

  // 日本語以外のときは、本文の抜粋と作成した職員の名前を翻訳して出す
  const tr = useTranslated(data?.items.flatMap((h) => [h.excerpt, h.createdByName]) ?? []);

  return (
    <>
      <PageHeader title={t("handovers.title")} />
      <Card>
        {loadError && <ErrorText>{t("common.loadFailed")}</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">{t("handovers.empty")}</p>}
        {data && data.items.length > 0 && <TranslationStatus />}
        <ul className="list">
          {data?.items.map((h) => (
            <li key={h.id} className="list-item">
              <div className="list-title">
                {formatDate(h.date)}　{t(`shift.${h.shift}`)}
              </div>
              <div className="muted">
                {t("common.createdBy", { name: tr(h.createdByName) })}　
                {t("common.savedAt", { at: formatDateTime(h.createdAt) })}
              </div>
              <div className="handover-excerpt">{tr(h.excerpt)}</div>
              <LinkButton to={`/handovers/${h.id}`}>{t("common.detail")}</LinkButton>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} totalPages={data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
