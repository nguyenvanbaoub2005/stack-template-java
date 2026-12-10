import { useState } from "react";
import { login, register } from "./api";
import { Button, Card, ErrorText, Field } from "./components/ui";
import { useI18n } from "./i18n";

// 登録とログインのフォーム
export default function AuthForm({
  onLoggedIn,
  initialMode = "login",
}: {
  onLoggedIn: () => void;
  initialMode?: "login" | "signup";
}) {
  const { t } = useI18n();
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
          setError(t("auth.signupFailed"));
          return;
        }
      }
      if (!(await login(email, password))) {
        setError(t("auth.loginFailed"));
        return;
      }
      onLoggedIn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-bg" aria-hidden />
      <Card>
        <form onSubmit={onSubmit}>
          <h2>{mode === "signup" ? t("auth.signup") : t("auth.login")}</h2>
          {mode === "signup" && (
            <Field label={t("auth.name")} htmlFor="name">
              <input id="name" name="name" className="input" required autoComplete="name" />
            </Field>
          )}
          <Field label={t("auth.email")} htmlFor="email">
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              required
              autoComplete="email"
            />
          </Field>
          <Field label={t("auth.password")} htmlFor="password">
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
            {mode === "signup" ? t("common.register") : t("auth.loginDo")}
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
          {mode === "signup" ? t("auth.toLogin") : t("auth.toSignup")}
        </Button>
      </div>
    </div>
  );
}
