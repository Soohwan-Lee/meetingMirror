"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { BrandMark, CheckIcon, GearIcon, LockIcon } from "./icons";
import { STEPS, type StepDef } from "./lib";
import { Chip, Segmented } from "./primitives";
import type { MessageKey } from "@/i18n/messages";

const GENERAL_LABELS: Record<string, MessageKey> = {
  "/": "nav.gSetup",
  "/predict": "nav.gPredict",
  "/mirror": "nav.gMirror",
  "/takeaway": "nav.gTakeaway",
};

/**
 * One opaque 56px row at every width: brand and descriptor, steps,
 * language and settings. Always the same four steps in general mode, so a
 * step keeps its number on every page; the study protocol keeps its own.
 *
 * The header also owns the field of the whole page: Personal View turns
 * <html> to obsidian, everything else is daylight.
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
    activeMirrorLens,
    studyViewMode,
    isHydrated,
  } = useMeetingMirror();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Keep <html lang> in step with the toggle: screen readers and the Korean font weights both rely on it.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
  // The header sits outside each page's own data-ink. The read check, Personal View, C0 and
  // study entry are ink only, so the pen is switched off up here as well.
  const plainInk =
    pathname === "/predict" ||
    studyCondition === "C0" ||
    (isStudy && pathname === "/") ||
    (pathname === "/mirror" && studyViewMode === "split" && activeMirrorLens === "personal");
  // Private means dark. The C0 baseline has no lenses, so it never leaves daylight.
  const obsidian =
    pathname === "/mirror" &&
    studyViewMode === "split" &&
    activeMirrorLens === "personal" &&
    studyCondition !== "C0";
  // Set before paint, so the field and the browser chrome change with the view in one frame.
  useLayoutEffect(() => {
    document.documentElement.dataset.surface = obsidian ? "obsidian" : "daylight";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", obsidian ? "#0B0E14" : "#FFFFFF");
    if (isHydrated) {
      delete document.documentElement.dataset.studyPending;
      delete document.documentElement.dataset.ink;
    }
  }, [obsidian, isHydrated]);
  const steps: StepDef[] =
    studyCondition === "C0"
      ? STEPS.filter((s) => s.route !== "/predict").map((s, i) => ({ ...s, n: i + 1 }))
      : isStudy
        ? STEPS
        : STEPS.map((s) => ({ ...s, labelKey: GENERAL_LABELS[s.route] ?? s.labelKey }));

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
    <header className="mm-header" data-ink={plainInk ? "plain" : undefined}>
        {/* Four steps beside the descriptor need more than a third each until the window is wide. */}
        <div className={`mm-header-inner ${isStudy ? "" : "min-[900px]:max-[1280px]:grid-cols-[auto_minmax(0,1fr)_auto]"}`}>
          {/* Study sessions get the bare name: a descriptor would tell participants what to expect. */}
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mm-brand"
            aria-label={isStudy ? "MeetingMirror" : `MeetingMirror · ${t("nav.descriptor")}`}
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="hidden sm:inline">MeetingMirror</span>
            {isStudy ? null : <span className="mm-brand-desc">{t("nav.descriptor")}</span>}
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
                        {/* General mode says "optional" only to screen readers. */}
                        {step.optional && !blindProtocol && (isStudy || skipped) ? (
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
            {/* General mode only: in a study the answers go to the study record, so "only you" would be untrue. */}
            {obsidian && !isStudy ? (
              <Chip icon={<LockIcon className="h-3.5 w-3.5" />} className="hidden md:inline-flex">
                {t("lens.personalSub")}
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
                  className="mm-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[min(320px,calc(100vw-24px))]"
                >
                  <div className="mm-menu-section">
                    <p className="text-[1.0625rem] font-bold text-ink">{t("settings.title")}</p>
                  </div>

                  {studyCondition === null ? (
                    <div className="mm-menu-section">
                      <span className="mm-menu-label" id={`${menuId}-mode`}>
                        {t("settings.compare")}
                      </span>
                      <Segmented
                        label={t("settings.compare")}
                        size="sm"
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
                    <p className="flex items-start gap-2 text-[0.8125rem] leading-5 text-ink-2">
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
  );
}
