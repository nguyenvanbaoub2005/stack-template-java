import { Card, LinkButton } from "../components/ui";

// 知らないパスと、ほかの人のもの・無いもの（API が 404 を返したとき）に出す画面
export default function NotFoundPage() {
  return (
    <Card>
      <div className="empty">
        <h1 className="empty-title">見つかりません</h1>
        <p className="empty-text">
          消されたか、ほかの人のものか、URL が違います。URL を確かめてください。
        </p>
        <LinkButton to="/">ホームへ</LinkButton>
      </div>
    </Card>
  );
}
