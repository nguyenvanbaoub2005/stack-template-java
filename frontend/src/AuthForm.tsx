import { useState } from "react";
import { login, register } from "./api";
import { Button, Card, ErrorText, Field } from "./components/ui";

// 登録とログインのフォーム
export default function AuthForm({
  onLoggedIn,
  initialMode = "login",
}: {
  onLoggedIn: () => void;
  initialMode?: "login" | "signup";
}) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    try {
      if (mode === "signup") {
        const ok = await register(String(form.get("name")), email, password);
        if (!ok) {
          setError("登録できませんでした。入力を確かめてください。");
          return;
        }
      }
      if (!(await login(email, password))) {
        setError("メールアドレスかパスワードが違います。");
        return;
      }
      onLoggedIn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <Card>
        <form onSubmit={onSubmit}>
          <h2>{mode === "signup" ? "登録" : "ログイン"}</h2>
          {mode === "signup" && (
            <Field label="名前" htmlFor="name">
              <input id="name" name="name" className="input" required autoComplete="name" />
            </Field>
          )}
          <Field label="メールアドレス" htmlFor="email">
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              required
              autoComplete="email"
            />
          </Field>
          <Field label="パスワード（8文字以上）" htmlFor="password">
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              required
              minLength={8}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </Field>
          {error && (
            <div role="alert">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          <Button type="submit" disabled={busy} className="btn-block">
            {mode === "signup" ? "登録する" : "ログインする"}
          </Button>
        </form>
      </Card>
      <div className="switch">
        <Button
          variant="ghost"
          onClick={() => {
            setError(null);
            setMode(mode === "signup" ? "login" : "signup");
          }}
        >
          {mode === "signup" ? "登録済みの人は、ログインへ" : "はじめての人は、登録へ"}
        </Button>
      </div>
    </div>
  );
}
