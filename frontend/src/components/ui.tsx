// 画面の共通の部品。画面はこの部品と index.css のクラスだけで作る（規約の「Screens and their look」）
import { useLayoutEffect, useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { Link } from "react-router";
import { useI18n } from "../i18n";

// primary: 保存・作成、ai: AI を呼ぶもの、danger: 削除だけ
type Variant = "primary" | "secondary" | "ai" | "danger" | "ghost";

// type の既定は "button"（押してもフォームを送らない）。フォームの送信ボタンには type="submit" を付ける（AuthForm.tsx を参照）
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`btn btn-${variant} ${className}`.trim()} {...props} />;
}

// ボタンの見た目のリンク（別の画面へ移るとき）
export function LinkButton({
  to,
  variant = "secondary",
  children,
}: {
  to: string;
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`btn btn-${variant}`}>
      {children}
    </Link>
  );
}

export function Card({
  children,
  className = "",
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <section className={`card ${className}`.trim()}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

// 画面の見出し。戻るリンク・説明・右側のボタンを付けられる
export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string;
  description?: string;
  back?: { to: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <>
      {back && (
        <Link to={back.to} className="back-link">
          ← {back.label}
        </Link>
      )}
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
    </>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="error-text">{children}</p>;
}

// 登録などが成功したときの知らせ（緑）。何も渡さなければ何も出さない
export function SuccessText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="success-text" role="status">
      {children}
    </p>
  );
}

// ラベル・入力欄・説明・エラーをまとめる。入力欄は children に渡す（入力欄の id は htmlFor と合わせる）
export function Field({
  label,
  htmlFor,
  optional,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="field">
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="optional">{t("common.optional")}</span>}
      </label>
      {children}
      {hint && <div className="field-hint">{hint}</div>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

// 文字が増えると高さが伸びるテキストエリア。上限の高さ（index.css の .textarea-auto の max-height）を超えたら、中でスクロールする
export function AutoGrowTextarea({
  className = "",
  value,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
  }, [value]);
  return (
    <textarea ref={ref} className={`input textarea-auto ${className}`} value={value} {...rest} />
  );
}
