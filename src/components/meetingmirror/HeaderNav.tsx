"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon } from "./icons";
import { STEPS } from "./lib";
import { Segmented } from "./primitives";

/**
 * One 56px row at ≥768px: brand · four step tabs · mode + language.
 * Below 768px the step tabs drop to a second scrollable row.
 */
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

  const steps =
    studyCondition === "C0"
      ? STEPS.filter((s) => s.route !== "/predict").map((s, i) => ({ ...s, n: i + 1 }))
      : STEPS;

  const activeIndex = steps.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );

  function isLocked(route: string): boolean {
    if (route === "/") return false;
    if (route === "/predict") {
      return parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis);
    }
    if (route === "/mirror" && studyCondition === "C0") return !hasStartedSession && !analysis;
    return !analysis;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-4 px-4 sm:px-8 md:h-[55px] md:flex-nowrap lg:px-10">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="flex h-[55px] shrink-0 items-center gap-2 rounded-[6px] text-left"
        >
          <BrandMark className="h-6 w-6 shrink-0" />
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink">MeetingMirror</span>
        </button>

        <nav
          aria-label={t("nav.aria")}
          className="order-3 -mx-4 w-[calc(100%+2rem)] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-t border-line px-2 sm:-mx-8 sm:w-[calc(100%+4rem)] sm:px-6 md:order-2 md:mx-0 md:h-full md:w-auto md:overflow-visible md:border-t-0 md:px-0"
        >
          <ol className="flex h-11 items-stretch md:h-full">
            {steps.map((step, index) => {
              const locked = isLocked(step.route);
              const active = index === activeIndex;
              const done = activeIndex > index && !locked;
              return (
                <li key={step.route} className="flex">
                  <button
                    type="button"
                    disabled={locked}
                    aria-current={active ? "step" : undefined}
                    title={locked ? t("nav.locked") : undefined}
                    onClick={() => router.push(step.route)}
                    aria-label={`${step.n}. ${t(step.labelKey)}`}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-[13px] transition-colors sm:gap-2 sm:px-3 ${
                      active
                        ? "border-ink font-semibold text-ink"
                        : locked
                          ? "cursor-not-allowed border-transparent text-stone"
                          : "border-transparent text-graphite hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                        active
                          ? "bg-ink text-white"
                          : done
                            ? "text-forest shadow-[inset_0_0_0_1px_var(--forest-line)]"
                            : "shadow-[inset_0_0_0_1px_var(--line-strong)]"
                      }`}
                    >
                      {done ? <CheckIcon className="h-3 w-3" /> : step.n}
                    </span>
                    <span className={active ? "" : "hidden sm:inline"}>{t(step.labelKey)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="order-2 flex h-[55px] shrink-0 items-center gap-2 md:order-3">
          {isResearchMode || studyCondition !== null ? (
            <span className="mm-mark" data-tone="pencil">
              {t("research.badge")}
            </span>
          ) : null}
          {studyCondition === null ? (
            <Segmented
              label={t("mode.label")}
              value={mirrorMode}
              onChange={setMirrorMode}
              size="sm"
              options={[
                { value: "solo", label: t("mode.solo"), title: t("mode.soloHint") },
                { value: "rashomon", label: t("mode.team"), title: t("mode.teamHint") },
              ]}
            />
          ) : null}
          <Segmented
            label="Language"
            value={lang}
            onChange={setLang}
            size="sm"
            options={[
              { value: "ko", label: "한국어" },
              { value: "en", label: "EN" },
            ]}
          />
        </div>
      </div>
    </header>
  );
}
