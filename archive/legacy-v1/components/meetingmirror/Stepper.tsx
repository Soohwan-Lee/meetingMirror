"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { STEPS } from "./lib";

function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="inline-flex rounded-md bg-sunken p-0.5">
      {(["en", "ko"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          className={`rounded-[7px] px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
            lang === l
              ? "bg-raised text-ink shadow-xs"
              : "text-muted hover:text-secondary"
          }`}
        >
          {l === "en" ? "EN" : "KO"}
        </button>
      ))}
    </div>
  );
}

/** Light/dark toggle — stamps data-theme on <html> and remembers the choice. */
function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    // Reading persisted/system theme on mount is a legitimate external-sync effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const saved = localStorage.getItem("meetingmirror:theme");
      const initial =
        saved === "dark" || saved === "light"
          ? (saved as "light" | "dark")
          : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
      setTheme(initial);
      document.documentElement.setAttribute("data-theme", initial);
    } catch {
      setTheme("light");
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("meetingmirror:theme", next);
    } catch {
      // ignore
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-sunken text-secondary transition-colors duration-150 hover:text-ink"
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );
}

export function AppHeader() {
  const { analysis, focusPerson } = useMeetingMirror();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-base/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-[13px] font-bold text-on-accent">
            M
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-ink">
            MeetingMirror
          </span>
          {analysis ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-medium text-secondary sm:inline-flex">
              {focusPerson || analysis.focusPerson}
              <span className="text-muted">
                · {analysis.usedMock ? "mock" : analysis.modelUsed}
              </span>
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function Stepper() {
  const pathname = usePathname();
  const router = useRouter();
  const { analysis } = useMeetingMirror();
  const { t } = useLang();

  const activeIndex = STEPS.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );

  return (
    <nav className="border-b border-line bg-base">
      <ol className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-5 py-2.5 sm:px-8 lg:px-10">
        {STEPS.map((step, index) => {
          const locked = step.needsAnalysis && !analysis;
          const isActive = index === activeIndex;
          const isDone = activeIndex > -1 && index < activeIndex && !locked;
          return (
            <li key={step.route} className="flex items-center">
              {index > 0 && (
                <span
                  aria-hidden
                  className={`mx-1 h-px w-3 shrink-0 sm:w-4 ${
                    isDone || isActive ? "bg-line-strong" : "bg-line"
                  }`}
                />
              )}
              <button
                type="button"
                disabled={locked}
                onClick={() => router.push(step.route)}
                title={
                  locked
                    ? t("stepper.locked")
                    : `${t(step.plainKey)} (${t(step.conceptKey)})`
                }
                className={`group flex shrink-0 items-center gap-2 rounded-full px-2.5 py-1.5 text-sm transition-colors duration-150 ${
                  isActive
                    ? "bg-accent-soft text-accent-ink"
                    : locked
                      ? "cursor-not-allowed text-muted/60"
                      : "text-secondary hover:bg-sunken hover:text-ink"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-150 ${
                    isActive
                      ? "bg-accent text-on-accent"
                      : isDone
                        ? "bg-supported text-on-accent"
                        : locked
                          ? "bg-sunken text-muted"
                          : "bg-sunken text-secondary group-hover:bg-line-strong"
                  }`}
                >
                  {isDone ? "✓" : step.n}
                </span>
                <span
                  className={`whitespace-nowrap font-medium ${
                    isActive ? "" : "hidden sm:inline"
                  }`}
                >
                  {t(step.plainKey)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
