import { Link } from "react-router";
import { useSession } from "../session";
import { Card, PageHeader } from "../components/ui";
import { useI18n } from "../i18n";

// ログインした人の最初の画面。アプリの紹介と、使い方（各画面へのリンク）を出す
export default function HomePage() {
  const { user } = useSession();
  const { t } = useI18n();
  const steps = [
    { to: "/residents", label: t("nav.residents"), text: t("home.step1") },
    { to: "/care-records", label: t("nav.careRecords"), text: t("home.step2") },
    { to: "/handovers/new", label: t("nav.handoverNew"), text: t("home.step3") },
    { to: "/handovers", label: t("nav.handovers"), text: t("home.step4") },
  ];
  return (
    <>
      <PageHeader title={t("home.title")} />
      <Card>
        <p>{t("home.loggedIn", { name: user?.name ?? "" })}</p>
        <p>{t("home.intro")}</p>
      </Card>
      <Card title={t("home.stepsTitle")}>
        <ol className="list home-steps">
          {steps.map((s) => (
            <li key={s.to} className="list-item">
              <Link to={s.to} className="text-link">
                {s.label}
              </Link>
              <div className="muted">{s.text}</div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
