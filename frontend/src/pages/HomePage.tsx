import { useSession } from "../session";
import { Card, PageHeader } from "../components/ui";
import { useI18n } from "../i18n";

// ログインした人の最初の画面。工程3で、docs/design.md の画面に置き換えていく
export default function HomePage() {
  const { user } = useSession();
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t("home.title")} />
      <Card>
        <p>{t("home.loggedIn", { name: user?.name ?? "" })}</p>
        <p className="muted">工程3で、docs/design.md の画面を作っていきます。</p>
      </Card>
    </>
  );
}
