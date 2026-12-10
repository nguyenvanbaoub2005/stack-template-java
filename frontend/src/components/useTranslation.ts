import { useState } from "react";
import { translateHandover, type HandoverDraft } from "../api";
import { useI18n } from "../i18n";

export type Translation = {
  // 翻訳を出すか（表示言語が日本語以外で、翻訳する申し送りがあるとき）
  available: boolean;
  busy: boolean;
  error: string;
  // 翻訳が出ているとき、その中身。出ていなければ null（原文を出す）
  result: HandoverDraft | null;
  translate: () => Promise<void>;
  showOriginal: () => void;
};

// 申し送りを参考のために翻訳して、同じ場所の文字を入れ替えて見せる（何も保存しない。原文が正式な記録）。
// 原文の本文・指摘・表示言語が変わると、翻訳は自動で消える（キーが合わなくなるため）。
export function useTranslation(draft: HandoverDraft | null): Translation {
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<{
    key: string;
    result?: HandoverDraft;
    error?: string;
  } | null>(null);

  const key = draft ? `${lang}\n${draft.body}\n${draft.missingItems.join("\n")}` : "";
  const current = state && state.key === key ? state : null;

  async function translate() {
    if (!draft || lang === "ja") return;
    setBusy(true);
    setState({ key });
    const response = await translateHandover(draft, lang);
    setBusy(false);
    setState(response.ok ? { key, result: response.value } : { key, error: response.message });
  }

  return {
    available: !!draft && lang !== "ja",
    busy,
    error: current?.error ?? "",
    result: current?.result ?? null,
    translate,
    showOriginal: () => setState(null),
  };
}
