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
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="ページ送り">
      <Button variant="secondary" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        前へ
      </Button>
      <span>
        {page + 1} / {totalPages}
      </span>
      <Button
        variant="secondary"
        disabled={page + 1 >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        次へ
      </Button>
    </nav>
  );
}
