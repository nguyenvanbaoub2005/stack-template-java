import { useEffect, useMemo, useState, type ReactNode } from "react";
import { TranslationProvider } from "./TranslationProvider";
import { DICTS, I18nContext, format, loadLang, setCurrentLang, type I18n, type Lang } from "./i18n";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(loadLang);

  useEffect(() => {
    setCurrentLang(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang: (next) => {
        setCurrentLang(next);
        try {
          localStorage.setItem("lang", next);
        } catch {
          // 保存できなくても、この画面の間は切り替わる
        }
        setLangState(next);
      },
      t: (key, params) => format(DICTS[lang][key], params),
    }),
    [lang],
  );

  return (
    <I18nContext.Provider value={value}>
      <TranslationProvider>{children}</TranslationProvider>
    </I18nContext.Provider>
  );
}
