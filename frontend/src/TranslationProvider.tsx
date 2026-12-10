import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { translateTexts } from "./api";
import { useI18n, type Lang } from "./i18n";
import { TranslationContext, cacheKey, type TranslationContextValue } from "./translationContext";

const STORAGE_KEY = "translation-cache-v1";
// 1回の API で送る文の最大数と、1文の最大の長さ（バックエンドの上限と同じ）
const CHUNK_SIZE = 100;
const TEXT_MAX = 1000;
// 覚えておく文の最大数。多いときは、古いものから捨てる
const CACHE_MAX = 600;

// 翻訳の結果は、このタブの間だけ sessionStorage に残す。ページを読み込み直しても、すぐに出せる
function loadCache(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, string>) {
  try {
    const entries = Object.entries(cache);
    const kept = entries.length > CACHE_MAX ? entries.slice(entries.length - CACHE_MAX) : entries;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // 保存できなくても、この画面の間は覚えている
  }
}

// 言語を日本語以外にしたとき、画面が出す文を翻訳して覚える。翻訳は表示のためだけで、元のデータは変えない
export function TranslationProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const [cache, setCache] = useState<Record<string, string>>(loadCache);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<{ lang: Lang; message: string } | null>(null);
  // 「原文を見る」を選んだ言語。ほかの言語に変えたら、また翻訳を出す
  const [originalLang, setOriginalLang] = useState<Lang | null>(null);
  const showOriginal = originalLang === lang;
  const setShowOriginal = useCallback(
    (value: boolean) => setOriginalLang(value ? lang : null),
    [lang],
  );
  const [tick, setTick] = useState(0);

  const cacheRef = useRef(cache);
  const inFlight = useRef<Set<string>>(new Set());
  const failed = useRef<Set<string>>(new Set());

  useEffect(() => {
    cacheRef.current = cache;
    saveCache(cache);
  }, [cache]);

  const ensure = useCallback((target: Lang, texts: string[]) => {
    if (target === "ja") return;
    const wanted: string[] = [];
    const seen = new Set<string>();
    for (const text of texts) {
      if (!text || !text.trim() || text.length > TEXT_MAX || seen.has(text)) continue;
      seen.add(text);
      const key = cacheKey(target, text);
      if (key in cacheRef.current || inFlight.current.has(key) || failed.current.has(key)) continue;
      wanted.push(text);
    }
    for (let i = 0; i < wanted.length; i += CHUNK_SIZE) {
      const chunk = wanted.slice(i, i + CHUNK_SIZE);
      const keys = chunk.map((text) => cacheKey(target, text));
      keys.forEach((k) => inFlight.current.add(k));
      setPending((n) => n + 1);
      void translateTexts(chunk, target).then((response) => {
        keys.forEach((k) => inFlight.current.delete(k));
        setPending((n) => n - 1);
        if (response.ok) {
          setCache((c) => {
            const next = { ...c };
            keys.forEach((k, j) => {
              next[k] = response.value[j];
            });
            return next;
          });
        } else {
          keys.forEach((k) => failed.current.add(k));
          setError({ lang: target, message: response.message });
        }
      });
    }
  }, []);

  const retry = useCallback(() => {
    failed.current.clear();
    setError(null);
    setTick((t) => t + 1);
  }, []);

  const value = useMemo<TranslationContextValue>(
    () => ({ cache, pending, error, showOriginal, setShowOriginal, ensure, retry, tick }),
    [cache, pending, error, showOriginal, setShowOriginal, ensure, retry, tick],
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}
