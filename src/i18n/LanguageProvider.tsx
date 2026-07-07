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
  const { lang, setLang } = useLanguage();

  return (
    <div
      aria-label="Language"
      className="inline-flex rounded-full border border-neutral-300 bg-white p-1 text-sm text-neutral-700"
      role="group"
    >
      <button
        aria-pressed={lang === "en"}
        className={`rounded-full px-3 py-1 ${lang === "en" ? "bg-neutral-900 text-white" : "text-neutral-700"}`}
        onClick={() => setLang("en")}
        type="button"
      >
        EN
      </button>
      <button
        aria-pressed={lang === "ko"}
        className={`rounded-full px-3 py-1 ${lang === "ko" ? "bg-neutral-900 text-white" : "text-neutral-700"}`}
        onClick={() => setLang("ko")}
        type="button"
      >
        KO
      </button>
    </div>
  );
}
