"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { messages, type Lang, type Messages } from "./messages";

const STORAGE_KEY = "rm-lang";

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Messages;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "ko") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLangState(saved);
      }
    } catch {
      // Ignore storage failures; language still works in memory.
    }
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures; language still works in memory.
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => ({ lang, setLang, t: messages[lang] }), [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }

  return context;
}

export function LanguageToggle() {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      aria-label={t.controls.language}
      className="inline-flex rounded-lg border border-line bg-raised/82 p-1 text-xs font-medium text-secondary shadow-xs"
      role="group"
    >
      <button
        aria-pressed={lang === "en"}
        className={`rounded-md px-2.5 py-1.5 transition-colors duration-150 ease-rm ${
          lang === "en" ? "bg-accent text-on-accent shadow-xs" : "hover:bg-sunken hover:text-ink"
        }`}
        onClick={() => setLang("en")}
        type="button"
      >
        EN
      </button>
      <button
        aria-pressed={lang === "ko"}
        className={`rounded-md px-2.5 py-1.5 transition-colors duration-150 ease-rm ${
          lang === "ko" ? "bg-accent text-on-accent shadow-xs" : "hover:bg-sunken hover:text-ink"
        }`}
        onClick={() => setLang("ko")}
        type="button"
      >
        KO
      </button>
    </div>
  );
}
