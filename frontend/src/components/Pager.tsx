import { useI18n } from "../i18n";
import { Button } from "./ui";

// ページ送り（page は 0 始まり）
export default function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const { t } = useI18n();
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label={t("common.pager")}>
      <Button variant="secondary" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        {t("common.prev")}
      </Button>
      <span>
        {page + 1} / {totalPages}
      </span>
      <Button
        variant="secondary"
        disabled={page + 1 >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        {t("common.next")}
      </Button>
    </nav>
  );
}
