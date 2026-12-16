"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { STEPS } from "./lib";

export function HeaderNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang } = useLang();
  const {
    analysis,
    hasStartedSession,
    parsedTranscript,
    focusPerson,
  } = useMeetingMirror();
  const { t } = useLang();

  const activeIndex = STEPS.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );

  function isLocked(route: string): boolean {
    if (route === "/") return false;
    if (route === "/predict") {
      return parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis);
    }
    return !analysis;
  }

  return (
    <header className="border-b border-[#E6E2D8] bg-[#FBF9F5]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-8 lg:px-10">
        <div className="flex items-baseline gap-3">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="font-editorial text-xl font-semibold tracking-tight text-[#1C1917] transition hover:opacity-75"
          >
            MeetingMirror
          </button>
          <span className="hidden text-xs text-[#6D6861] md:inline">
            {t("header.subtitle")}
          </span>
        </div>

        <nav aria-label="Workflow steps" className="order-3 w-full md:order-2 md:w-auto">
          <ol className="flex flex-wrap items-center gap-1.5">
            {STEPS.map((step, index) => {
              const locked = isLocked(step.route);
              const isActive = index === activeIndex;
              const isDone = activeIndex > index && !locked;

              return (
                <li key={step.route}>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => router.push(step.route)}
                    title={locked ? t("nav.locked") : t(step.labelKey)}
                    className={`inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition duration-200 ${
                      isActive
                        ? "border-[#1C1917] bg-[#1C1917] text-white"
                        : locked
                          ? "cursor-not-allowed border-transparent bg-transparent text-[#B5AFA5]"
                          : "border-[#E6E2D8] bg-white text-[#1C1917] hover:border-[#1C1917] active:scale-[0.98]"
                    }`}
                  >
                    <span
                      className={`tabular-nums inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold ${
                        isActive
                          ? "bg-white text-[#1C1917]"
                          : isDone
                            ? "bg-[#EBF4EC] text-[#2B5C35]"
                            : locked
                              ? "bg-[#ECE8E0] text-[#A29C92]"
                              : "bg-[#F7F5F0] text-[#6D6861]"
                      }`}
                    >
                      {step.n}
                    </span>
                    <span>{t(step.labelKey)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="order-2 flex items-center gap-2 md:order-3">
          {(analysis || hasStartedSession) && focusPerson ? (
            <span className="hidden items-center gap-1.5 rounded-[4px] border border-[#E6E2D8] bg-white px-2.5 py-1 text-xs text-[#1C1917] sm:inline-flex">
              <span className="text-[#6D6861]">{t("header.focus")}:</span>
              <span className="font-medium">{analysis?.focusPerson || focusPerson}</span>
              {analysis ? (
                <span className="font-mono text-[10px] text-[#6D6861]">
                  · {analysis.usedMock ? t("header.mock") : analysis.modelUsed}
                </span>
              ) : null}
            </span>
          ) : null}

          <div
            className="inline-flex overflow-hidden rounded-[4px] border border-[#E6E2D8] bg-white"
            role="group"
            aria-label="Language"
          >
            {(["ko", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
                  lang === code
                    ? "bg-[#1C1917] text-white"
                    : "text-[#6D6861] hover:text-[#1C1917]"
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
