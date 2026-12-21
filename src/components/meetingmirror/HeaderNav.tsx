"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon, GearIcon, LockIcon } from "./icons";
import { STEPS, type StepDef } from "./lib";
import { Chip, Segmented } from "./primitives";
import type { MessageKey } from "@/i18n/messages";

const GENERAL_LABELS: Record<string, MessageKey> = {
  "/": "nav.gSetup",
  "/mirror": "nav.gMirror",
  "/takeaway": "nav.gTakeaway",
};

/**
 * Clear Glass header — one 56px row at every width.
 * Brand · centred pill stepper · language + "view settings" popover.
 * Turns to frosted glass once the page scrolls (observer, no scroll handler).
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
    facilitatorUnlocked,
    telemetry,
    isResearchMode,
    topicActionChoices,
  } = useMeetingMirror();

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || gearRef.current?.contains(target)) return;
      setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        gearRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const isStudy = isResearchMode || studyCondition !== null;
  // General mode: a crisp 3-step flow (the optional read check stays reachable, just not as a ghost step).
  const simpleFlow = !isStudy && pathname !== "/predict";
  const steps: StepDef[] = simpleFlow
    ? STEPS.filter((s) => s.route !== "/predict").map((s, i) => ({
        ...s,
        n: i + 1,
        labelKey: GENERAL_LABELS[s.route] ?? s.labelKey,
      }))
    : studyCondition === "C0"
      ? STEPS.filter((s) => s.route !== "/predict").map((s, i) => ({ ...s, n: i + 1 }))
      : STEPS;

  const activeIndex = steps.findIndex((s) => (s.route === "/" ? pathname === "/" : pathname.startsWith(s.route)));
  const blindProtocol = studyCondition === "C1" || studyCondition === "C2";
  const hasOwnRead = Object.keys(topicActionChoices ?? {}).length > 0;

  function isLocked(route: string): boolean {
    if (route === "/") return false;
    if (route === "/predict") {
      return parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis);
    }
    if (blindProtocol && !facilitatorUnlocked && !telemetry.blindRecallCompletedAt) {
      return true;
    }
    if (route === "/mirror" && studyCondition === "C0") return !hasStartedSession && !analysis;
    return !analysis;
  }

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-2 w-px" />
      <header className="mm-header" data-scrolled={scrolled ? "true" : "false"}>
        <div className="mm-header-inner">
          <button type="button" onClick={() => router.push("/")} className="mm-brand" aria-label="MeetingMirror">
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="hidden sm:inline">MeetingMirror</span>
          </button>

          <nav aria-label={t("nav.aria")} className="min-w-0 justify-self-center">
            <ol className="mm-stepper">
              {steps.map((step, index) => {
                const locked = isLocked(step.route);
                const active = index === activeIndex;
                const passed = activeIndex > index && !locked;
                const skipped = passed && Boolean(step.optional) && !hasOwnRead && !blindProtocol;
                const state = active ? "current" : skipped ? "skipped" : passed ? "done" : "todo";
                const label = t(step.labelKey);
                const stateNote = skipped ? ` · ${t("nav.skipped")}` : step.optional && !blindProtocol ? ` · ${t("nav.optional")}` : "";
                return (
                  <li key={step.route} className="flex">
                    <button
                      type="button"
                      className="mm-step"
                      data-state={state}
                      disabled={locked}
                      aria-current={active ? "step" : undefined}
                      aria-label={`${step.n}. ${label}${stateNote}`}
                      title={locked ? t("nav.locked") : skipped ? t("nav.skippedHint") : undefined}
                      onClick={() => router.push(step.route)}
                    >
                      <span className="mm-step-num" aria-hidden="true">
                        {state === "done" ? <CheckIcon className="h-3 w-3" /> : state === "skipped" ? "–" : step.n}
                      </span>
                      <span className="mm-step-text">
                        {label}
                        {step.optional && !blindProtocol ? (
                          <span className="mm-step-opt"> {skipped ? t("nav.skipped") : t("nav.optional")}</span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="mm-header-tools">
            {isStudy ? (
              <Chip tone="accent" className="hidden lg:inline-flex">
                {studyCondition ? t("settings.researchSession", { cond: studyCondition }) : t("research.badge")}
              </Chip>
            ) : null}
            <Segmented
              label={t("settings.language")}
              value={lang}
              onChange={setLang}
              size="sm"
              className="hidden sm:inline-flex"
              options={[
                { value: "ko", label: "한국어" },
                { value: "en", label: "EN" },
              ]}
            />
            <div className="relative">
              <button
                ref={gearRef}
                type="button"
                className="mm-icon-btn"
                aria-label={t("settings.open")}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <GearIcon className="h-[18px] w-[18px]" />
              </button>
              {menuOpen ? (
                <div
                  ref={menuRef}
                  id={menuId}
                  role="dialog"
                  aria-label={t("settings.title")}
                  className="mm-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[min(320px,calc(100vw-24px))] overflow-hidden"
                >
                  <div className="mm-menu-section">
                    <p className="text-[15px] font-semibold text-ink">{t("settings.title")}</p>
                  </div>

                  {studyCondition === null ? (
                    <div className="mm-menu-section">
                      <span className="mm-menu-label" id={`${menuId}-mode`}>
                        {t("settings.compare")}
                      </span>
                      <Segmented
                        label={t("settings.compare")}
                        value={mirrorMode}
                        onChange={setMirrorMode}
                        options={[
                          { value: "solo", label: t("mode.solo") },
                          { value: "rashomon", label: t("mode.team") },
                        ]}
                      />
                      <p className="mm-help">{mirrorMode === "solo" ? t("mode.soloHint") : t("mode.teamHint")}</p>
                    </div>
                  ) : null}

                  <div className="mm-menu-section sm:hidden">
                    <span className="mm-menu-label">{t("settings.language")}</span>
                    <Segmented
                      label={t("settings.language")}
                      value={lang}
                      onChange={setLang}
                      options={[
                        { value: "ko", label: "한국어" },
                        { value: "en", label: "English" },
                      ]}
                    />
                  </div>

                  <div className="mm-menu-section">
                    <span className="mm-menu-label">{t("settings.privacyTitle")}</span>
                    <p className="flex items-start gap-2 text-[13px] leading-5 text-ink-2">
                      <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                      <span>{t("settings.privacyBody")}</span>
                    </p>
                  </div>

                  {isStudy ? (
                    <div className="mm-menu-section">
                      <span className="mm-menu-label">{t("research.badge")}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Chip tone="accent">
                          {studyCondition
                            ? t("settings.researchSession", { cond: studyCondition })
                            : t("research.badge")}
                        </Chip>
                      </div>
                      <p className="mm-help">{t("settings.researchNote")}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
