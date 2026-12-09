import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { SHIFT_LABELS, fetchHandover, type Handover } from "../api";
import { Card, ErrorText, PageHeader } from "../components/ui";
import { formatDate, formatDateTime } from "../format";
import NotFoundPage from "./NotFoundPage";

export default function HandoverDetailPage() {
  const { id = "" } = useParams();
  const [handover, setHandover] = useState<Handover | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setHandover(null);
    setNotFound(false);
    setLoadError(false);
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

  if (notFound) return <NotFoundPage />;
  if (loadError) return <ErrorText>読み込めませんでした。</ErrorText>;
  if (!handover) return <p>読み込み中…</p>;

  return (
    <>
      <PageHeader
        title={`${formatDate(handover.date)}　${SHIFT_LABELS[handover.shift]}の申し送り`}
        description={`作成した職員：${handover.createdByName}　保存：${formatDateTime(handover.createdAt)}`}
        back={{ to: "/handovers", label: "申し送り履歴" }}
      />
      <Card title="申し送り文">
        <p className="handover-text">{handover.body}</p>
      </Card>
      <Card title="記録の抜け漏れの指摘">
        {handover.missingItems.length === 0 ? (
          <p className="muted">指摘はありません。</p>
        ) : (
          <ul className="list" aria-label="抜け漏れの指摘">
            {handover.missingItems.map((item, i) => (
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
