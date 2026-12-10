import { useEffect, useRef, useState } from "react";
import { translateHandover, type HandoverDraft } from "../api";
import { useI18n } from "../i18n";

export type Translation = {
  // 翻訳を出すか（表示言語が日本語以外で、翻訳する申し送りがあるとき）
  available: boolean;
  busy: boolean;
  error: string;
  // 翻訳が出ているとき、その中身。出ていなければ null（原文を出す）
  result: HandoverDraft | null;
  // 覚えている翻訳があるか（「原文を見る」で隠しているときも true）
  cached: boolean;
  translate: () => Promise<void>;
  showOriginal: () => void;
};

type Entry = { result?: HandoverDraft; error?: string };

// 申し送りを参考のために翻訳して、同じ場所の文字を入れ替えて見せる（何も保存しない。原文が正式な記録）。
// 結果は「言語＋原文」ごとに覚える。原文や言語が変わると、別の結果になる（古い翻訳は出ない）。
// auto が true のときは、表示言語が日本語以外になったら、自動で翻訳する（原文を見るを押したあとは、自動では翻訳しない）。
export function useTranslation(draft: HandoverDraft | null, auto = false): Translation {
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Record<string, Entry>>({});
  const [dismissed, setDismissed] = useState<string | null>(null);
  const inFlight = useRef<Set<string>>(new Set());

  const key = draft ? `${lang}\n${draft.body}\n${draft.missingItems.join("\n")}` : "";
  const entry = results[key];

  async function translate() {
    if (!draft || lang === "ja") return;
    setDismissed(null);
    // すでに翻訳があるときは、API を呼ばずに、翻訳を出すだけ
    if (entry?.result || inFlight.current.has(key)) return;
    inFlight.current.add(key);
    setBusy(true);
    setResults((r) => {
      const next = { ...r };
      delete next[key];
      return next;
    });
    const response = await translateHandover(draft, lang);
    inFlight.current.delete(key);
    setBusy(inFlight.current.size > 0);
    setResults((r) => ({
      ...r,
      [key]: response.ok ? { result: response.value } : { error: response.message },
    }));
  }

  // 自動で翻訳する。結果（失敗も）があるか、翻訳中か、「原文を見る」を押したあとなら、呼ばない
  useEffect(() => {
    if (!auto || !draft || lang === "ja") return;
    if (entry || dismissed === key || inFlight.current.has(key)) return;
    void translate();
  });

  const hidden = dismissed === key;
  return {
    available: !!draft && lang !== "ja",
    busy,
    error: hidden ? "" : (entry?.error ?? ""),
    result: hidden ? null : (entry?.result ?? null),
    cached: !!entry?.result,
    translate,
    showOriginal: () => setDismissed(key),
  };
}
