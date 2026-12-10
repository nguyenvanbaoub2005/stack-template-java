import { useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from "react-router";
import AuthForm from "./AuthForm";
import { fetchMe, logout, onUnauthorized, type User } from "./api";
import { Button } from "./components/ui";
import CareRecordsPage from "./pages/CareRecordsPage";
import HandoverDetailPage from "./pages/HandoverDetailPage";
import HandoverListPage from "./pages/HandoverListPage";
import HandoverNewPage from "./pages/HandoverNewPage";
import HomePage from "./pages/HomePage";
import ResidentsPage from "./pages/ResidentsPage";
import NotFoundPage from "./pages/NotFoundPage";
import { I18nProvider } from "./I18nProvider";
import { LANGS, LANG_LABELS, translate, useI18n, type Lang } from "./i18n";
import { SessionContext, useSession } from "./session";

// ログインが必要な画面。ログインしていなければ、ログインの画面を出す（ログインしたら、その画面になる）
function RequireLogin({ children }: { children: ReactNode }) {
  const { user, setUser } = useSession();
  if (!user) return <AuthForm onLoggedIn={async () => setUser(await fetchMe())} />;
  return <>{children}</>;
}

function GuestOnly({ mode }: { mode: "login" | "signup" }) {
  const { user, setUser } = useSession();
  if (user) return <Navigate to="/residents" replace />;
  return <AuthForm initialMode={mode} onLoggedIn={async () => setUser(await fetchMe())} />;
}

function LanguageSelect() {
  const { lang, setLang, t } = useI18n();
  return (
    <select
      className="input lang-select"
      aria-label={t("lang.label")}
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {LANG_LABELS[l]}
        </option>
      ))}
    </select>
  );
}

function Header() {
  const { user, setUser } = useSession();
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark" aria-hidden>
            申
          </span>
          <span className="logo-name">{t("app.name")}</span>
        </Link>
        {user && <span className="header-user">{t("app.staffSuffix", { name: user.name })}</span>}
        <LanguageSelect />
        {user && (
          <>
            <Button
              variant="ghost"
              onClick={async () => {
                await logout();
                setUser(null);
                void navigate("/");
              }}
            >
              {t("nav.logout")}
            </Button>
          </>
        )}
      </div>
      {user && (
        <nav className="nav-menu" aria-label={t("nav.menu")}>
          <Link to="/residents">{t("nav.residents")}</Link>
          <Link to="/care-records">{t("nav.careRecords")}</Link>
          <Link to="/handovers/new">{t("nav.handoverNew")}</Link>
          <Link to="/handovers">{t("nav.handovers")}</Link>
        </nav>
      )}
    </header>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // ログインしている人を、バックエンドの /api/auth/me で確かめる
  useEffect(() => {
    let cancelled = false;
    void fetchMe().then((me) => {
      if (cancelled) return;
      setUser(me);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // ログインが切れたら（API が 401 を返したら）、ログインの画面に戻す
  useEffect(() => {
    onUnauthorized(() => setUser(null));
    return () => onUnauthorized(null);
  }, []);

  if (loading) return <main>{translate("app.loading")}</main>;

  // 画面を足すときは、pages/ に作って、ここに Route を足す
  const page = (element: ReactNode) => <RequireLogin>{element}</RequireLogin>;

  return (
    <I18nProvider>
      <SessionContext.Provider value={{ user, setUser }}>
        <BrowserRouter>
          <Header />
          <main>
            <Routes>
              <Route path="/login" element={<GuestOnly mode="login" />} />
              <Route path="/register" element={<GuestOnly mode="signup" />} />
              <Route path="/residents" element={page(<ResidentsPage />)} />
              <Route path="/care-records" element={page(<CareRecordsPage />)} />
              <Route path="/handovers/new" element={page(<HandoverNewPage />)} />
              <Route path="/handovers" element={page(<HandoverListPage />)} />
              <Route path="/handovers/:id" element={page(<HandoverDetailPage />)} />
              <Route path="/" element={page(<HomePage />)} />
              <Route path="*" element={page(<NotFoundPage />)} />
            </Routes>
          </main>
        </BrowserRouter>
      </SessionContext.Provider>
    </I18nProvider>
  );
}
