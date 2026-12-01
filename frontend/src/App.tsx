import { useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router";
import AuthForm from "./AuthForm";
import { fetchMe, logout, onUnauthorized, type User } from "./api";
import { Button } from "./components/ui";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";
import { SessionContext, useSession } from "./session";

// ログインが必要な画面。ログインしていなければ、ログインの画面を出す（ログインしたら、その画面になる）
function RequireLogin({ children }: { children: ReactNode }) {
  const { user, setUser } = useSession();
  if (!user) return <AuthForm onLoggedIn={async () => setUser(await fetchMe())} />;
  return <>{children}</>;
}

function Header() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark" aria-hidden>
            ア
          </span>
          <span className="logo-name">（アプリの名前）</span>
        </Link>
        {user && (
          <>
            <span className="header-user">{user.name} さん</span>
            <Button
              variant="ghost"
              onClick={async () => {
                await logout();
                setUser(null);
                void navigate("/");
              }}
            >
              ログアウト
            </Button>
          </>
        )}
      </div>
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

  if (loading) return <main>読み込み中…</main>;

  // 画面を足すときは、pages/ に作って、ここに Route を足す
  const page = (element: ReactNode) => <RequireLogin>{element}</RequireLogin>;

  return (
    <SessionContext.Provider value={{ user, setUser }}>
      <BrowserRouter>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={page(<HomePage />)} />
            <Route path="*" element={page(<NotFoundPage />)} />
          </Routes>
        </main>
      </BrowserRouter>
    </SessionContext.Provider>
  );
}
