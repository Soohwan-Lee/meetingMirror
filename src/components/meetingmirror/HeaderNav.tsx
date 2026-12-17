"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon } from "./icons";
import { STEPS } from "./lib";
import type { MessageKey } from "@/i18n/messages";

/** Short nav labels so the header stays one row at 1440px in ko and en. */
const NAV_LABEL: Record<string, MessageKey> = {
  "/": "nav.setup",
  "/predict": "nav.predict",
  "/mirror": "nav.mirror",
  "/takeaway": "nav.takeaway",
};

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
    isResearchMode,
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

  const showResearchBadge = isResearchMode || studyCondition !== null;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0A0B0D]/85 backdrop-blur-xl supports-[backdrop-filter]:bg-[#0A0B0D]/75">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-0 px-4 sm:px-8 md:h-14 md:flex-nowrap lg:px-10">
        {/* Brand */}
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mm-focus group flex shrink-0 items-center gap-2.5 rounded-[8px] py-3 text-left md:py-0"
        >
          <BrandMark className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-[1.05]" />
          <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#F4F5F7]">
            MeetingMirror
          </span>
          {lang === "ko" ? (
            <span className="hidden text-[13px] text-zinc-500 xl:inline">
              회의 거울
            </span>
          ) : null}
        </button>

        {/* Steps */}
        <nav
          aria-label={lang === "ko" ? "진행 단계" : "Steps"}
          className="order-3 -mx-1 w-full overflow-x-auto border-t border-white/[0.06] md:order-2 md:mx-0 md:h-full md:w-auto md:overflow-visible md:border-t-0"
        >
          <ol className="flex items-stretch gap-1 md:h-full">
            {visibleSteps.map((step, index) => {
              const locked = isLocked(step.route);
              const isActive = index === activeIndex;
              const isDone = activeIndex > index && !locked;
              return (
                <li key={step.route} className="flex">
                  <button
                    type="button"
                    disabled={locked}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => router.push(step.route)}
                    title={locked ? t("nav.locked") : undefined}
                    className={`mm-focus relative inline-flex h-11 items-center gap-2 whitespace-nowrap border-b-2 px-2.5 text-[13px] transition-colors md:h-full ${
                      isActive
                        ? "border-[#F97316] font-semibold text-[#F4F5F7]"
                        : locked
                          ? "cursor-not-allowed border-transparent text-zinc-600"
                          : "border-transparent text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? "bg-[#F4F5F7] text-[#0A0B0D]"
                          : isDone
                            ? "bg-emerald-500/15 text-emerald-300"
                            : locked
                              ? "bg-white/[0.03] text-zinc-600"
                              : "bg-white/[0.06] text-zinc-400"
                      }`}
                    >
                      {isDone ? <CheckIcon className="h-3 w-3" /> : step.n}
                    </span>
                    <span title={t(step.labelKey)}>
                      {t(
                        step.labelKey === "study.c0StepLabel"
                          ? step.labelKey
                          : (NAV_LABEL[step.route] ?? step.labelKey),
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Right controls */}
        <div className="order-2 flex shrink-0 items-center gap-2 py-3 md:order-3 md:py-0">
          {showResearchBadge ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
              {t("research.badge")}
            </span>
          ) : null}

          {studyCondition === null ? (
            <div
              className="mm-seg"
              role="group"
              aria-label={t("setup.perspectiveMode")}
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
                  title={
                    modeKey === "solo" ? t("mode.soloHint") : t("mode.rashomonHint")
                  }
                  className="mm-focus whitespace-nowrap !text-xs"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mm-seg" role="group" aria-label="Language">
            {(["ko", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className="mm-focus !text-xs"
              >
                {code === "ko" ? "한국어" : "EN"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
