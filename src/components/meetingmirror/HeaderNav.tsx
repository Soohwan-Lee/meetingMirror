"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { CheckIcon, GearIcon, LockIcon, MoreIcon } from "./icons";
import { STEPS, writeClipboard, type StepDef } from "./lib";
import { Chip, Segmented } from "./primitives";
import { useSpeakerMask } from "./SummaryDocument";

/** The same mark as src/app/icon.svg, on the theme's brand fill (ink only under data-ink="plain"). */
function BrandTile() {
  return (
    <svg className="mm-brand-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="6" fill="var(--pen)" />
      <g fill="none" stroke="var(--on-pen)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 10h16M8 16h6" />
        <path d="m14 21.5 4 4 7.5-8" />
      </g>
    </svg>
  );
}

/**
 * One opaque 52px row at every width.
 *
 * General mode names the product and the open document, and nothing else: no
 * steps, no descriptor. A study session keeps its exact protocol steps, their
 * numbers and their locks.
 *
 * Light or dark is the reader's own system setting. Only a study condition
 * changes it: C0, C1 and C2 are always light, so participants see the same page.
 */
export function HeaderNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const {
    analysis,
    hasStartedSession,
    parsedTranscript,
    meetingBrief,
    recheckProbes,
    recheckStaleByRow,
    exportRecheckPacketCode,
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
    isNotesOnlySession,
  } = useMeetingMirror();

  const { mask } = useSpeakerMask();
  const [menuOpen, setMenuOpen] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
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
    (isStudy && pathname === "/mirror" && studyViewMode === "split" && activeMirrorLens === "personal");
  // The pre-paint study shield in layout.tsx hands over once the session is known.
  useLayoutEffect(() => {
    if (!isHydrated) return;
    delete document.documentElement.dataset.studyPending;
    delete document.documentElement.dataset.ink;
  }, [isHydrated]);
  useLayoutEffect(() => {
    if (!isHydrated) return;
    if (studyCondition !== null) document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
  }, [isHydrated, studyCondition]);
  const steps: StepDef[] =
    studyCondition === "C0"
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

  const docOpen =
    !isStudy &&
    isHydrated &&
    (Boolean(analysis) || (isNotesOnlySession && hasStartedSession)) &&
    (pathname === "/mirror" || pathname === "/takeaway");
  // /mirror prints the title in its own toolbar, right below.
  const docTitle = docOpen && pathname === "/takeaway" ? mask(meetingBrief.title) : null;
  // Copying is the only way anything leaves, so after a copy "not shared yet" could be untrue.
  const copiedOnce =
    telemetry.patchCopiedCount + telemetry.followUpCopiedCount + telemetry.ledgerCopiedCount > 0;
  const hasRecheckCode = Object.keys(recheckProbes).some((id) => !recheckStaleByRow[id]);

  function toggleMenu() {
    setCodeCopied(false);
    setMenuOpen((v) => !v);
  }

  async function copyRecheckCode() {
    if (await writeClipboard(exportRecheckPacketCode())) setCodeCopied(true);
  }

  return (
    <header className="mm-header" data-ink={plainInk ? "plain" : undefined}>
        <div className="mm-header-inner" data-mode={isStudy ? "study" : undefined}>
          <div className="mm-header-lead">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mm-brand"
              aria-label="MeetingMirror"
            >
              <BrandTile />
              <span className={docTitle || isStudy ? "hidden sm:inline" : undefined}>
                MeetingMirror
              </span>
            </button>
            {docOpen ? (
              <div className="mm-header-doc">
                {docTitle ? (
                  <span className="mm-header-doc-title" title={docTitle}>
                    {docTitle}
                  </span>
                ) : null}
                {copiedOnce ? null : (
                  <span className="mm-header-doc-state">
                    {t("header.notShared")}
                  </span>
                )}
              </div>
            ) : null}
          </div>

          {isStudy ? (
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
          ) : null}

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
                aria-label={isStudy ? t("settings.open") : t("header.more")}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                onClick={toggleMenu}
              >
                {isStudy ? <GearIcon className="h-5 w-5" /> : <MoreIcon className="h-5 w-5" />}
              </button>
              {menuOpen && !isStudy ? (
                <div
                  ref={menuRef}
                  id={menuId}
                  role="dialog"
                  aria-label={t("header.more")}
                  className="mm-popover mm-header-menu absolute right-0 top-[calc(100%+4px)] z-50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      router.push("/");
                    }}
                  >
                    {t("header.home")}
                  </button>
                  {hasRecheckCode ? (
                    <button type="button" onClick={copyRecheckCode}>
                      <span aria-live="polite">
                        {codeCopied ? t("header.codeCopied") : t("header.copyCode")}
                      </span>
                    </button>
                  ) : null}
                  {/* Phones have no room for the language switch in the row. */}
                  <button type="button" className="sm:hidden" onClick={() => setLang(lang === "ko" ? "en" : "ko")}>
                    {t("header.otherLang")}
                  </button>
                </div>
              ) : null}
              {menuOpen && isStudy ? (
                <div
                  ref={menuRef}
                  id={menuId}
                  role="dialog"
                  aria-label={t("settings.title")}
                  className="mm-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[min(320px,calc(100vw-24px))]"
                >
                  <div className="mm-menu-section">
                    <p className="text-base font-semibold text-ink">{t("settings.title")}</p>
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
                    <p className="flex items-start gap-2 text-xs text-ink-2">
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
