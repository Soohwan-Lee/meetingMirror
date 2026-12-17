"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon, XIcon } from "./icons";
import { STEPS } from "./lib";

export function HeaderNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const {
    analysis,
    hasStartedSession,
    parsedTranscript,
    mirrorMode,
    setMirrorMode,
    studyCondition,
    participantId,
    setStudyCondition,
  } = useMeetingMirror();

  const visibleSteps =
    studyCondition === "C0"
      ? STEPS.filter((s) => s.route !== "/predict").map((s, idx) => ({
          ...s,
          n: idx + 1,
          labelKey:
            s.route === "/mirror" ? ("study.c0StepLabel" as const) : s.labelKey,
        }))
      : STEPS;

  const activeIndex = visibleSteps.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );

  function isLocked(route: string): boolean {
    if (route === "/") return false;
    if (route === "/predict") {
      return (
        parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis)
      );
    }
    if (route === "/mirror" && studyCondition === "C0") {
      return !hasStartedSession && !analysis;
    }
    return !analysis;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0A0B0D]/85 backdrop-blur-xl supports-[backdrop-filter]:bg-[#0A0B0D]/75">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 sm:px-8 md:h-14 md:flex-nowrap lg:px-10">
        {/* Brand Lockup */}
        <div className="flex shrink-0 items-center gap-2.5 py-2.5 md:py-0">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mm-focus group inline-flex items-center gap-2.5 rounded-[6px] text-left transition hover:opacity-90"
          >
            <BrandMark className="h-[22px] w-[22px] shrink-0 transition-transform duration-200 group-hover:scale-[1.05]" />
            <span className="font-display text-[17px] tracking-[-0.03em] text-[#F4F5F7]">
              <span className="font-medium text-zinc-300">Meeting</span>
              <span className="font-bold text-[#F4F5F7]">Mirror</span>
            </span>
          </button>
          <span className="hidden font-mono text-[10px] text-zinc-500 lg:inline">
            v12
          </span>
        </div>

        {/* Center Hairline Workflow Indicator */}
        <nav
          aria-label="Workflow steps"
          className="order-3 w-full shrink-0 border-t border-white/[0.06] md:order-2 md:h-full md:w-auto md:border-t-0"
        >
          <ol className="flex items-stretch justify-between gap-1 md:h-full md:gap-2">
            {visibleSteps.map((step, index) => {
              const locked = isLocked(step.route);
              const isActive = index === activeIndex;
              const isDone = activeIndex > index && !locked;

              return (
                <li key={step.route} className="flex items-center">
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className="mr-2 hidden h-px w-4 bg-white/[0.12] xl:block"
                    />
                  ) : null}
                  <button
                    type="button"
                    disabled={locked}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => router.push(step.route)}
                    title={locked ? t("nav.locked") : t(step.labelKey)}
                    className={`mm-focus studio-ease relative inline-flex h-10 items-center gap-1.5 border-b-2 px-2 text-xs font-medium transition-colors duration-200 md:h-full md:px-2.5 ${
                      isActive
                        ? "border-[#F4F5F7] text-[#F4F5F7]"
                        : locked
                          ? "cursor-not-allowed border-transparent text-zinc-600"
                          : "border-transparent text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <span
                      className={`tabular-nums inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold transition ${
                        isActive
                          ? "bg-[#F4F5F7] text-[#0A0B0D]"
                          : isDone
                            ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                            : locked
                              ? "border border-white/[0.08] bg-white/[0.03] text-zinc-600"
                              : "border border-white/[0.14] bg-white/[0.04] text-zinc-400"
                      }`}
                    >
                      {isDone ? <CheckIcon className="h-2.5 w-2.5" /> : step.n}
                    </span>
                    <span className="truncate whitespace-nowrap">
                      {t(step.labelKey)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Right Compact Controls */}
        <div className="order-2 flex shrink-0 items-center gap-2 py-2.5 md:order-3 md:py-0">
          {/* Study Condition Lock Badge OR Solo / Multi-Party Rashomon Mode Switch */}
          {studyCondition !== null ? (
            <div className="inline-flex items-center gap-1.5 rounded-[7px] border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              <span className="whitespace-nowrap">
                STUDY · {studyCondition}
                {participantId ? ` · ${participantId}` : ""}
              </span>
              <button
                type="button"
                onClick={() => setStudyCondition(null)}
                title={t("study.exitMode")}
                aria-label={t("study.exitMode")}
                className="mm-focus ml-0.5 rounded-[4px] p-0.5 text-sky-300/75 transition hover:bg-sky-400/20 hover:text-white"
              >
                <XIcon className="h-2.5 w-2.5" />
              </button>
            </div>
          ) : (
            <div
              className="inline-flex rounded-[7px] border border-white/[0.08] bg-[#11141B] p-0.5"
              role="group"
              aria-label="Mirror mode"
            >
              {(
                [
                  ["solo", t("mode.solo")],
                  ["rashomon", t("mode.rashomon")],
                ] as const
              ).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  aria-pressed={mirrorMode === modeKey}
                  onClick={() => setMirrorMode(modeKey)}
                  className={`mm-focus whitespace-nowrap rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition ${
                    mirrorMode === modeKey
                      ? "bg-[#222735] text-[#F4F5F7] shadow-2xs ring-1 ring-white/10"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* KOR / ENG Switch */}
          <div
            className="inline-flex rounded-[7px] border border-white/[0.08] bg-[#11141B] p-0.5"
            role="group"
            aria-label="Language"
          >
            {(["ko", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`mm-focus rounded-[5px] px-2 py-1 font-mono text-[10px] font-semibold tracking-wider transition ${
                  lang === code
                    ? "bg-[#F4F5F7] text-[#0A0B0D]"
                    : "text-zinc-400 hover:text-zinc-200"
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
