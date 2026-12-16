"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LanguageToggle, useLanguage } from "@/i18n/LanguageProvider";

const THEME_STORAGE_KEY = "rm-theme";
const themeOptions = ["light", "dark", "system"] as const;

type ThemeMode = (typeof themeOptions)[number];

export function AppHeader() {
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-base/78 backdrop-blur-xl">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link
          className="min-w-0 rounded-md outline-none transition-opacity duration-150 ease-rm hover:opacity-80 focus-visible:ring-2 focus-visible:ring-accent"
          href="/"
        >
          {/* Fixed brand wordmark — never translated. */}
          <p className="truncate font-serif text-xl leading-tight font-semibold tracking-normal text-ink">
            Meeting Mirror
          </p>
          <p className="mt-0.5 hidden max-w-md truncate text-xs leading-5 text-secondary sm:block">
            {t.tagline}
          </p>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </div>
    </header>
  );
}

function ThemeToggle() {
  const { t } = useLanguage();
  const [theme, setTheme] = useState<ThemeMode>("system");

  useEffect(() => {
    const savedTheme = readSavedTheme();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(savedTheme);
    applyTheme(savedTheme);
  }, []);

  const chooseTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    applyTheme(nextTheme);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Theme still works for this page session.
    }
  };

  return (
    <div
      aria-label={t.controls.theme}
      className="inline-flex rounded-lg border border-line bg-raised/82 p-1 text-xs font-medium text-secondary shadow-xs"
      role="group"
    >
      {themeOptions.map((option) => (
        <button
          aria-pressed={theme === option}
          className={`rounded-md px-2.5 py-1.5 transition-colors duration-150 ease-rm ${
            theme === option ? "bg-accent text-on-accent shadow-xs" : "hover:bg-sunken hover:text-ink"
          }`}
          key={option}
          onClick={() => chooseTheme(option)}
          type="button"
        >
          {t.controls.themes[option]}
        </button>
      ))}
    </div>
  );
}

function readSavedTheme(): ThemeMode {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
      return savedTheme;
    }
  } catch {
    // Fall through to system.
  }

  return "system";
}

function applyTheme(theme: ThemeMode) {
  if (theme === "system") {
    document.documentElement.removeAttribute("data-theme");
    return;
  }

  document.documentElement.dataset.theme = theme;
}
