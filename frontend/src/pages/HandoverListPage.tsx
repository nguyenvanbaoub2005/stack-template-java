import { useEffect, useState } from "react";
import { SHIFT_LABELS, fetchHandovers, type HandoverListItem } from "../api";
import Pager from "../components/Pager";
import { Card, ErrorText, LinkButton, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";

export default function HandoverListPage() {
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

  return (
    <>
      <PageHeader title="申し送り履歴" />
      <Card>
        {loadError && <ErrorText>読み込めませんでした。</ErrorText>}
        {data && data.items.length === 0 && <p className="muted">申し送りがありません。</p>}
        <ul className="list">
          {data?.items.map((h) => (
            <li key={h.id} className="list-item">
              <div className="list-title">
                {formatDate(h.date)}　{SHIFT_LABELS[h.shift]}
              </div>
              <div className="muted">
                作成した職員：{h.createdByName}　保存：{formatDateTime(h.createdAt)}
              </div>
              <LinkButton to={`/handovers/${h.id}`}>詳細</LinkButton>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} totalPages={data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
