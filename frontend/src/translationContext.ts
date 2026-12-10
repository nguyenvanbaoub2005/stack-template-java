import { createContext, useContext } from "react";
import type { Lang } from "./i18n";

// 翻訳した文を覚える入れ物（キーは「言語＋元の文」）。画面を行き来しても、同じ文は2回目から API を呼ばない
export type TranslationContextValue = {
  cache: Record<string, string>;
  // 翻訳の API を呼んでいる最中の数
  pending: number;
  // 失敗したときのメッセージ。失敗した言語と一緒に持つ（言語を変えたら出さない）
  error: { lang: Lang; message: string } | null;
  // true のとき、翻訳せずに原文を出す
  showOriginal: boolean;
  setShowOriginal: (value: boolean) => void;
  // 言語に訳されていない文を、まとめて翻訳する
  ensure: (lang: Lang, texts: string[]) => void;
  // 失敗した文を、もう一度翻訳する。tick が変わるので、画面は ensure をもう一度呼ぶ
  retry: () => void;
  tick: number;
};

export function cacheKey(lang: Lang, text: string): string {
  return `${lang}\u0001${text}`;
}

// プロバイダーが無いとき（テストなど）は、何も翻訳しない
export const TranslationContext = createContext<TranslationContextValue>({
  cache: {},
  pending: 0,
  error: null,
  showOriginal: false,
  setShowOriginal: () => {},
  ensure: () => {},
  retry: () => {},
  tick: 0,
});

export function useTranslationContext(): TranslationContextValue {
  return useContext(TranslationContext);
}
