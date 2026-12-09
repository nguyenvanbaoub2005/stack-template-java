import { Card, LinkButton } from "../components/ui";
import { useI18n } from "../i18n";

// 知らないパスと、ほかの人のもの・無いもの（API が 404 を返したとき）に出す画面
export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <Card>
      <div className="empty">
        <h1 className="empty-title">{t("notFound.title")}</h1>
        <p className="empty-text">{t("notFound.text")}</p>
        <LinkButton to="/">{t("common.home")}</LinkButton>
      </div>
    </Card>
  );
}
