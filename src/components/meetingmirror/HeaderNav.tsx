"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon } from "./icons";
import { STEPS } from "./lib";

export function HeaderNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const {
    analysis,
    hasStartedSession,
    parsedTranscript,
    focusPerson,
  } = useMeetingMirror();

  const activeIndex = STEPS.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );
  const showFocusPill = Boolean((analysis || hasStartedSession) && focusPerson);

  function isLocked(route: string): boolean {
    if (route === "/") return false;
    if (route === "/predict") {
      return (
        parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis)
      );
    }
    return !analysis;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-8 md:flex-nowrap lg:px-10">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="group inline-flex items-center gap-2.5 text-left transition hover:opacity-85"
          >
            <BrandMark className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-[1.04]" />
            <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-zinc-950">
              MeetingMirror
            </span>
          </button>
          {!showFocusPill ? (
            <>
              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-zinc-200 lg:inline-block"
              />
              <span className="hidden text-xs font-medium text-zinc-500 lg:inline">
                {t("header.subtitle")}
              </span>
            </>
          ) : null}
        </div>

        {/* Center Segmented Step Rail */}
        <nav
          aria-label="Workflow steps"
          className="order-3 w-full shrink-0 md:order-2 md:w-auto"
        >
          <ol className="flex flex-wrap items-center gap-1 rounded-full bg-zinc-100/90 p-1 ring-1 ring-zinc-950/[0.06]">
            {STEPS.map((step, index) => {
              const locked = isLocked(step.route);
              const isActive = index === activeIndex;
              const isDone = activeIndex > index && !locked;

              return (
                <li key={step.route} className="flex-1 md:flex-initial">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => router.push(step.route)}
                    title={locked ? t("nav.locked") : t(step.labelKey)}
                    className={`studio-ease inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-200 md:w-auto ${
                      isActive
                        ? "bg-white text-zinc-950 shadow-[0_1px_2px_rgba(9,9,11,0.08)] ring-1 ring-zinc-950/[0.05]"
                        : locked
                          ? "cursor-not-allowed text-zinc-400"
                          : "text-zinc-600 hover:bg-white/60 hover:text-zinc-950 active:scale-[0.98]"
                    }`}
                  >
                    <span
                      className={`tabular-nums inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold transition ${
                        isActive
                          ? "bg-zinc-950 text-white"
                          : isDone
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : locked
                              ? "bg-zinc-200/70 text-zinc-400"
                              : "bg-zinc-200/80 text-zinc-600"
                      }`}
                    >
                      {isDone ? <CheckIcon className="h-2.5 w-2.5" /> : step.n}
                    </span>
                    <span className="truncate">{t(step.labelKey)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Right Controls */}
        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
          {showFocusPill ? (
            <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-800 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              <span className="text-zinc-500">{t("header.focus")}:</span>
              <span className="font-semibold text-zinc-950">
                {analysis?.focusPerson || focusPerson}
              </span>
              {analysis ? (
                <span className="font-mono text-[10px] text-zinc-500">
                  · {analysis.usedMock ? t("header.mock") : analysis.modelUsed}
                </span>
              ) : null}
            </span>
          ) : null}

          <div
            className="inline-flex rounded-full bg-zinc-100 p-0.5 ring-1 ring-zinc-950/[0.06]"
            role="group"
            aria-label="Language"
          >
            {(["ko", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
                  lang === code
                    ? "bg-white text-zinc-950 shadow-[0_1px_2px_rgba(9,9,11,0.08)]"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {code === "ko" ? "KOR" : "ENG"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
