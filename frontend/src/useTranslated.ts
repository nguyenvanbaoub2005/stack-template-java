import { useCallback, useEffect } from "react";
import { useI18n } from "./i18n";
import { cacheKey, useTranslationContext } from "./translationContext";

const SEPARATOR = "\u0002";

// 画面に出す文を翻訳して、同じ場所に出せるようにする。
// 使い方：const tr = useTranslated([...この画面に出す文]); 画面では tr(文) を出す（まだ翻訳がないときや日本語のときは、原文が返る）。
// 編集のフォームの初期値など、保存するもとのデータには、tr を使わない。
export function useTranslated(texts: (string | null | undefined)[]): (text: string) => string {
  const { lang } = useI18n();
  const { cache, showOriginal, ensure, tick } = useTranslationContext();
  const joined = texts.filter((t): t is string => !!t).join(SEPARATOR);

  useEffect(() => {
    // 「原文を見る」のあいだは翻訳しない（下書きを直している途中などで、AI を何度も呼ばないため）
    if (lang === "ja" || !joined || showOriginal) return;
    ensure(lang, joined.split(SEPARATOR));
  }, [lang, joined, showOriginal, ensure, tick]);

  return useCallback(
    (text: string) =>
      lang === "ja" || showOriginal ? text : (cache[cacheKey(lang, text)] ?? text),
    [lang, showOriginal, cache],
  );
}
