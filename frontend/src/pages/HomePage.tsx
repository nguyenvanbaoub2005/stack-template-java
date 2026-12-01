import { useSession } from "../session";
import { Card, PageHeader } from "../components/ui";

// ログインした人の最初の画面。工程3で、docs/design.md の画面に置き換えていく
export default function HomePage() {
  const { user } = useSession();
  return (
    <>
      <PageHeader title="ホーム" />
      <Card>
        <p>{user?.name} さんがログインしています。</p>
        <p className="muted">工程3で、docs/design.md の画面を作っていきます。</p>
      </Card>
    </>
  );
}
