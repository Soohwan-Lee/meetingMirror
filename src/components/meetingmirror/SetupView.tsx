"use client";

import type { ChangeEvent, KeyboardEvent } from "react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  useMeetingMirror,
  type StudyCondition,
} from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { detectTranscriptFormat, normalizeTranscript } from "@/lib/cadence";
import { TRANSCRIPT_PRESETS, type ParsedSpeaker } from "@/lib/transcript";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { getPresetBriefBundle } from "@/lib/ledger";
import { MeetingBriefHomeCard } from "./MeetingBriefCard";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BeforeAfterSummaryArt,
  ChevronDownIcon,
  HeroBrandMark,
  LockIcon,
  OnboardingCompareArt,
  OnboardingPrepareArt,
  OnboardingRecallArt,
  RotateCcwIcon,
  SlidersIcon,
  UploadIcon,
} from "./icons";
import { PersonAvatar, RoleTag } from "./primitives";

type StartTab = "examples" | "mine";

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

const noopSubscribe = () => () => {};

function readStartMine(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("start") === "mine";
  } catch {
    return false;
  }
}

function readUrlHasPid(): boolean {
  try {
    return Boolean(new URLSearchParams(window.location.search).get("pid")?.trim());
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* "Which one is you?" — avatar picker shared by every entry path       */
/* ------------------------------------------------------------------ */

function PersonPicker({
  speakers,
  value,
  onChange,
  labelId,
}: {
  speakers: ParsedSpeaker[];
  value: string;
  onChange: (name: string) => void;
  labelId: string;
}) {
  const { t } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [showCustom, setShowCustom] = useState(false);
  const known = speakers.some((sp) => isSameName(sp.name, value));

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (speakers.length <= 1) return;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = (idx + 1) % speakers.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = (idx - 1 + speakers.length) % speakers.length;
    }
    if (next !== null) {
      event.preventDefault();
      onChange(speakers[next].name);
      refs.current[next]?.focus();
    }
  }

  return (
    <div className="space-y-3">
      {speakers.length > 0 ? (
        <div
          role="radiogroup"
          aria-labelledby={labelId}
          className="flex flex-wrap gap-2"
        >
          {speakers.map((sp, idx) => {
            const selected = isSameName(sp.name, value);
            return (
              <button
                key={sp.name}
                ref={(el) => {
                  refs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected || (!known && idx === 0) ? 0 : -1}
                onClick={() => onChange(sp.name)}
                onKeyDown={(e) => handleKey(e, idx)}
                className={`mm-focus flex min-h-[64px] min-w-[88px] flex-col items-center justify-center gap-1.5 rounded-[14px] border px-3 py-2.5 transition-colors ${
                  selected
                    ? "border-[#F4F5F7]/70 bg-white/[0.06] text-[#F4F5F7]"
                    : "border-white/[0.08] text-zinc-300 hover:border-white/20 hover:bg-white/[0.03]"
                }`}
              >
                <PersonAvatar name={sp.name} index={idx} isMe={selected} />
                <span className="max-w-[120px] truncate text-[13px] font-medium">
                  {sp.name}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {speakers.length > 0 ? (
        <button
          type="button"
          onClick={() => setShowCustom((v) => !v)}
          className="mm-focus rounded-[6px] text-[13px] text-zinc-500 underline-offset-4 transition hover:text-zinc-300 hover:underline"
        >
          {t("setup.otherName")}
        </button>
      ) : null}

      {speakers.length === 0 || showCustom ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("setup.focusPlaceholder")}
          aria-labelledby={labelId}
          className="mm-focus h-11 w-full max-w-sm rounded-[12px] border border-white/[0.08] bg-[#0D1016] px-3.5 text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/30"
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Researcher settings (only in research mode)                          */
/* ------------------------------------------------------------------ */

function ResearcherSettings({ defaultOpen }: { defaultOpen: boolean }) {
  const { t } = useLang();
  const {
    studyCondition,
    setStudyCondition,
    participantId,
    setParticipantId,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
  } = useMeetingMirror();

  const options: { value: StudyCondition; label: string; desc?: string }[] = [
    { value: null, label: t("study.free") },
    { value: "C0", label: t("study.c0"), desc: t("study.c0Desc") },
    { value: "C1", label: t("study.c1"), desc: t("study.c1Desc") },
    { value: "C2", label: t("study.c2"), desc: t("study.c2Desc") },
  ];
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";

  return (
    <details
      open={defaultOpen}
      className="group mm-card [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 text-sm font-medium text-zinc-300 transition hover:text-[#F4F5F7]">
        <span className="inline-flex items-center gap-2">
          <SlidersIcon className="h-4 w-4 text-sky-300" />
          {t("study.drawerTitle")}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-5 border-t border-white/[0.06] px-5 py-5">
        <div className="space-y-2">
          <p className="mm-label">{t("study.conditionLabel")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {options.map((opt) => {
              const active = studyCondition === opt.value;
              return (
                <button
                  key={opt.value ?? "free"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStudyCondition(opt.value)}
                  className={`mm-focus rounded-[12px] border px-3 py-2.5 text-left text-[13px] font-medium transition ${
                    active
                      ? "border-sky-400/70 bg-sky-500/10 text-[#F4F5F7]"
                      : "border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {studyCondition ? (
            <p className="mm-help text-sky-200/80">
              {options.find((o) => o.value === studyCondition)?.desc}
            </p>
          ) : null}
        </div>

        <label className="block max-w-xs space-y-1.5">
          <span className="mm-label">{t("study.pidLabel")}</span>
          <input
            type="text"
            value={participantId}
            onChange={(e) => setParticipantId(e.target.value)}
            placeholder={t("study.pidPlaceholder")}
            className="mm-focus h-10 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 font-mono text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
          />
        </label>

        <TeamPacketPanel compact />

        <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
          {isBlindCondition && facilitatorUnlocked ? (
            <button
              type="button"
              onClick={() => setFacilitatorUnlocked(false)}
              className="mm-cta-ghost mm-focus !min-h-10 !text-[13px]"
            >
              <LockIcon className="h-3.5 w-3.5" />
              {t("setup.blindShield.facilitatorLock")}
            </button>
          ) : null}
          {studyCondition !== null ? (
            <button
              type="button"
              onClick={() => setStudyCondition(null)}
              className="mm-cta-ghost mm-focus !min-h-10 !text-[13px]"
            >
              {t("study.exitMode")}
            </button>
          ) : null}
        </div>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1 — Add meeting                                                 */
/* ------------------------------------------------------------------ */

export function SetupView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    parsedTranscript,
    transcriptHash,
    meetingGoal,
    setMeetingGoal,
    decisionNeeded,
    setDecisionNeeded,
    setRole,
    customAttendeeRoles,
    setCustomAttendeeRole,
    attendeeProfiles,
    recordExampleSkimOpened,
    mirrorMode,
    setMirrorMode,
    studyCondition,
    isResearchMode,
    participantId,
    setParticipantId,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
    presetId,
    startSession,
    startExample,
    hasResumableSession,
    resumeRoute,
    resetSession,
  } = useMeetingMirror();

  const startMine = useSyncExternalStore(noopSubscribe, readStartMine, () => false);
  const urlHasPid = useSyncExternalStore(noopSubscribe, readUrlHasPid, () => false);
  const [tabChoice, setTabChoice] = useState<StartTab | null>(null);
  const tab: StartTab = tabChoice ?? (startMine ? "mine" : "examples");
  const [confirmReset, setConfirmReset] = useState(false);
  const [pickedByPreset, setPickedByPreset] = useState<Record<string, string>>({});
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const researchOn = isResearchMode || studyCondition !== null;
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";
  const showParticipantEntry = isBlindCondition && !facilitatorUnlocked;
  const nextRoute = studyCondition === "C0" ? "/mirror" : "/predict";

  /* Per-preset briefs (goal, decision needed, attendees + roles) */
  const bundles = useMemo(
    () => TRANSCRIPT_PRESETS.map((preset) => getPresetBriefBundle(preset.id, lang)),
    [lang],
  );
  /* The 30s scene skim is example-only; never inside C1/C2 participant runs. */
  const allowSkim =
    !((studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked);

  /** True when the editor still holds one of the sample transcripts. */
  const holdsSampleText = useMemo(() => {
    for (const preset of TRANSCRIPT_PRESETS) {
      if (transcript === preset.transcriptKo || transcript === preset.transcriptEn) {
        return true;
      }
    }
    return false;
  }, [transcript]);

  const mineTranscript = holdsSampleText ? "" : transcript;
  const mineSpeakers = holdsSampleText ? [] : parsedTranscript.speakers;
  const mineTurns = holdsSampleText ? 0 : parsedTranscript.turns.length;

  const detectedFormat = useMemo(
    () => detectTranscriptFormat(mineTranscript),
    [mineTranscript],
  );
  const normalizedMeta = useMemo(() => {
    if (detectedFormat === "standard" || detectedFormat === "unknown") return null;
    return normalizeTranscript(mineTranscript, detectedFormat);
  }, [mineTranscript, detectedFormat]);

  const mineFocusValid = focusPerson.trim().length > 0;
  const mineBlocked =
    mineTurns === 0
      ? t("home.mine.blockedTranscript")
      : !mineFocusValid
        ? t("home.mine.blockedMe")
        : null;

  const resumeTitle = useMemo(() => {
    const preset = TRANSCRIPT_PRESETS.find((p) => p.id === presetId);
    if (preset && holdsSampleText) {
      return lang === "ko" ? preset.labelKo : preset.labelEn;
    }
    return null;
  }, [presetId, holdsSampleText, lang]);

  /* ---------- actions ---------- */

  function handleMineChange(next: string) {
    if (holdsSampleText) setFocusPerson("");
    setTranscript(next);
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    handleMineChange(await file.text());
    event.target.value = "";
  }

  function handleStartMine() {
    if (mineBlocked) return;
    startSession();
    router.push(nextRoute);
  }

  function handleStartExample(id: string, name: string) {
    startExample(id, name);
    router.push(nextRoute);
  }

  function handleParticipantStart() {
    if (parsedTranscript.turns.length === 0 || !focusPerson.trim()) return;
    startSession();
    router.push(nextRoute);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next: StartTab = tab === "examples" ? "mine" : "examples";
    setTabChoice(next);
    tabRefs.current[next === "examples" ? 0 : 1]?.focus();
  }

  /* ---------- research participant entry (C1 / C2) ---------- */

  if (showParticipantEntry) {
    const ready = parsedTranscript.turns.length > 0 && focusPerson.trim().length > 0;
    return (
      <div className="mx-auto max-w-[640px] space-y-6 py-6 sm:py-12">
        <section className="mm-card space-y-7 p-6 sm:p-9">
          <div className="space-y-3">
            <p className="mm-label text-sky-300">{t("setup.blindShield.eyebrow")}</p>
            <h1 className="font-display text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#F4F5F7] sm:text-[32px]">
              {t("home.research.title")}
            </h1>
            <p className="text-[15px] leading-7 text-zinc-400">
              {t("setup.blindShield.desc")}
            </p>
          </div>

          <PersonPicker
            speakers={parsedTranscript.speakers}
            value={focusPerson}
            onChange={setFocusPerson}
            labelId="participant-who"
          />
          <span id="participant-who" className="sr-only">
            {t("home.research.title")}
          </span>

          {!urlHasPid ? (
            <label className="block max-w-xs space-y-1.5">
              <span className="mm-label">{t("study.pidLabel")}</span>
              <input
                type="text"
                value={participantId}
                onChange={(e) => setParticipantId(e.target.value)}
                placeholder={t("study.pidPlaceholder")}
                className="mm-focus h-10 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 font-mono text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
              />
            </label>
          ) : null}

          <div className="space-y-2">
            <button
              type="button"
              disabled={!ready}
              onClick={handleParticipantStart}
              className="mm-cta mm-focus w-full"
            >
              {t("setup.cta")}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
            {!ready ? (
              <p className="mm-help text-center">{t("home.mine.blockedMe")}</p>
            ) : null}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-zinc-500">
          <span className="font-mono tabular-nums">
            {t("setup.blindShield.sessionMeta", {
              hash: transcriptHash,
              turns: parsedTranscript.turns.length,
              speakers: parsedTranscript.speakers.length,
            })}
          </span>
          <button
            type="button"
            onClick={() => setFacilitatorUnlocked(true)}
            className="mm-focus inline-flex items-center gap-1.5 rounded-[6px] underline-offset-4 transition hover:text-zinc-300 hover:underline"
          >
            <SlidersIcon className="h-3.5 w-3.5" />
            {t("research.settingsLink")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- regular home ---------- */

  return (
    <div className="mx-auto max-w-[1120px] space-y-14 pb-20 pt-2 sm:pt-6">
      {/* Resume banner */}
      {hasResumableSession && resumeRoute ? (
        <div className="mm-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          {confirmReset ? (
            <>
              <p className="text-sm text-zinc-200">{t("home.resumeConfirm")}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
                >
                  {t("home.resumeConfirmNo")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetSession();
                    setConfirmReset(false);
                  }}
                  className="mm-focus inline-flex min-h-10 items-center rounded-[12px] border border-orange-400/40 bg-orange-500/10 px-4 text-sm font-medium text-orange-100 transition hover:bg-orange-500/20"
                >
                  {t("home.resumeConfirmYes")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2.5 text-sm text-zinc-200">
                <RotateCcwIcon className="h-4 w-4 shrink-0 text-zinc-400" />
                {resumeTitle
                  ? t("home.resumeTitle", { title: resumeTitle })
                  : t("home.resumeTitleGeneric")}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
                >
                  {t("home.resumeNew")}
                </button>
                <button
                  type="button"
                  onClick={() => router.push(resumeRoute)}
                  className="mm-cta mm-focus !min-h-10 !text-sm"
                >
                  {t("home.resumeContinue")}
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {researchOn ? (
        <ResearcherSettings defaultOpen={studyCondition !== null} />
      ) : null}

      {/* Hero */}
      {!researchOn ? (
        <section className="mm-hero-glow space-y-12 pt-6 sm:pt-10">
          <div className="text-center">
            <HeroBrandMark className="mx-auto h-[72px] w-[72px]" />
            <h1 className="mx-auto mt-7 max-w-[760px] font-display text-[30px] font-semibold leading-[1.25] tracking-[-0.025em] text-[#F4F5F7] sm:text-[40px]">
              {t("home.heroTitle")}
            </h1>
            <p className="mx-auto mt-4 max-w-[600px] text-base leading-7 text-zinc-300">
              {t("home.heroDesc")}
            </p>
          </div>

          {/* Before / After */}
          <div className="mm-card space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-[17px] font-semibold text-[#F4F5F7]">{t("home.baTitle")}</h2>
                <p className="mm-help">{t("ba.caption")}</p>
              </div>
              <BeforeAfterSummaryArt className="hidden h-20 w-[180px] shrink-0 md:block" />
            </div>
            <div className="mm-ba-grid">
              <div className="mm-ba-before">
                <p className="mm-ba-title">{t("ba.beforeTitle")}</p>
                <p className="text-[15px] leading-7">{t("home.baBeforeBody")}</p>
              </div>
              <div className="mm-ba-after">
                <p className="mm-ba-title">{t("ba.afterTitle")}</p>
                <p className="text-[15px] leading-7 text-[#F4F5F7]">{t("home.baAfterBody")}</p>
                <dl className="mt-3">
                  <div className="mm-ba-row">
                    <dt>{t("ledger.colRecorded")}</dt>
                    <dd className="text-zinc-300">{t("ba.afterRecorded")}</dd>
                  </div>
                  <div className="mm-ba-row">
                    <dt>{t("ledger.colOpen")}</dt>
                    <dd className="space-y-0.5 text-orange-100">
                      <span className="block">{t("ba.afterOpen1")}</span>
                      <span className="block">{t("ba.afterOpen2")}</span>
                    </dd>
                  </div>
                  <div className="mm-ba-row">
                    <dt>{t("ledger.colAction")}</dt>
                    <dd className="text-emerald-200">{t("ba.afterAction")}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <p className="text-center text-[13px] text-zinc-500">{t("ba.ledgerPreview")}</p>
          </div>

          {/* How the ledger fills in */}
          <div className="space-y-4">
            <h2 className="text-[17px] font-semibold text-[#F4F5F7]">{t("home.howTitle")}</h2>
            <ol className="grid gap-4 text-left sm:grid-cols-3">
              {(
                [
                  [OnboardingRecallArt, "home.step1Title", "home.step1Desc", "home.howFills1"],
                  [OnboardingCompareArt, "home.step2Title", "home.step2Desc", "home.howFills2"],
                  [OnboardingPrepareArt, "home.step3Title", "home.step3Desc", "home.howFills3"],
                ] as const
              ).map(([Art, titleKey, descKey, fillsKey], idx) => (
                <li
                  key={titleKey}
                  className="mm-card flex items-center gap-4 p-5 sm:flex-col sm:items-start sm:p-6"
                >
                  <Art className="h-16 w-24 shrink-0 sm:h-[104px] sm:w-[148px]" />
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-2 text-[15px] font-semibold text-[#F4F5F7]">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-xs tabular-nums text-zinc-300">
                        {idx + 2}
                      </span>
                      {t(titleKey)}
                    </p>
                    <p className="text-sm leading-6 text-zinc-400">{t(descKey)}</p>
                    <p className="text-xs font-medium text-orange-200/90">{t(fillsKey)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {/* Start area */}
      <section className="space-y-6">
        <div
          role="tablist"
          aria-label={t("setup.presets")}
          className="grid grid-cols-2 gap-1 rounded-[14px] border border-white/[0.06] bg-[#0D1016] p-1"
        >
          {(
            [
              ["examples", t("home.tabExamples"), t("home.tabExamplesHint")],
              ["mine", t("home.tabMine"), null],
            ] as const
          ).map(([key, label, hint], idx) => {
            const active = tab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`start-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`start-panel-${key}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTabChoice(key)}
                onKeyDown={handleTabKey}
                className={`mm-focus flex min-h-11 flex-wrap items-center justify-center gap-x-2 rounded-[10px] px-3 py-2 text-[15px] font-medium transition ${
                  active
                    ? "bg-[#1D2230] text-[#F4F5F7]"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {label}
                {hint ? (
                  <span className="text-xs font-normal text-orange-300/90">{hint}</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {tab === "examples" ? (
          <div
            id="start-panel-examples"
            role="tabpanel"
            aria-labelledby="start-tab-examples"
            className="space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-[17px] font-semibold text-[#F4F5F7]">{t("home.examplesTitle")}</h2>
              <p className="mm-help">{t("home.examplesHint")}</p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {bundles.map((bundle) => {
                const picked = pickedByPreset[bundle.presetId] ?? bundle.defaultFocus;
                return (
                  <MeetingBriefHomeCard
                    key={bundle.presetId}
                    bundle={bundle}
                    selected={picked}
                    onSelect={(name) =>
                      setPickedByPreset((cur) => ({ ...cur, [bundle.presetId]: name }))
                    }
                    onStart={(name) => handleStartExample(bundle.presetId, name)}
                    allowSkim={allowSkim}
                    onSkimOpened={recordExampleSkimOpened}
                    footnote={
                      studyCondition !== "C1" && studyCondition !== "C0"
                        ? t("home.exampleTeamNote")
                        : null
                    }
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div
            id="start-panel-mine"
            role="tabpanel"
            aria-labelledby="start-tab-mine"
            className="mm-card divide-y divide-white/[0.06]"
          >
            {/* 1. Paste */}
            <div className="space-y-3 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2.5 text-[17px] font-semibold text-[#F4F5F7]">
                  <StepNumber n={1} />
                  <label htmlFor="mine-transcript">{t("home.mine.pasteTitle")}</label>
                </h3>
                <label className="mm-cta-ghost mm-focus !min-h-10 cursor-pointer !text-[13px]">
                  <UploadIcon className="h-3.5 w-3.5" />
                  {t("setup.upload")}
                  <input
                    type="file"
                    accept=".txt,.vtt,.srt,text/plain,text/vtt"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
              <textarea
                id="mine-transcript"
                value={mineTranscript}
                onChange={(e) => handleMineChange(e.target.value)}
                placeholder={t("home.mine.placeholder")}
                className="mm-focus score-scroll h-56 w-full resize-y rounded-[12px] border border-white/[0.06] bg-[#0D1016] p-4 text-sm leading-7 text-zinc-200 placeholder:text-zinc-600 focus:border-white/25"
              />
              <div className="min-h-5 text-[13px]">
                {mineTranscript.trim().length === 0 ? (
                  <p className="text-zinc-500">{t("home.mine.pasteHint")}</p>
                ) : mineTurns > 0 ? (
                  <p className="text-emerald-300/90">
                    {t("home.mine.found", {
                      speakers: mineSpeakers.length,
                      turns: mineTurns,
                    })}
                    {normalizedMeta && normalizedMeta.cueCount > 0 ? (
                      <span className="text-zinc-500">
                        {" · "}
                        {t(`setup.format.${detectedFormat}`)}
                      </span>
                    ) : null}
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 text-amber-200">
                    <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
                    {t("home.mine.unreadable")}
                  </p>
                )}
              </div>
            </div>

            {/* 2. Who */}
            <div className="space-y-4 p-6">
              <h3
                id="mine-who"
                className="flex items-center gap-2.5 text-[17px] font-semibold text-[#F4F5F7]"
              >
                <StepNumber n={2} />
                {t("home.mine.whoTitle")}
              </h3>
              {mineTurns > 0 ? (
                <PersonPicker
                  speakers={mineSpeakers}
                  value={focusPerson}
                  onChange={setFocusPerson}
                  labelId="mine-who"
                />
              ) : (
                <p className="mm-help">{t("home.mine.blockedTranscript")}</p>
              )}
            </div>

            {/* 3. Compare with */}
            <div className="space-y-4 p-6">
              <h3 className="flex items-center gap-2.5 text-[17px] font-semibold text-[#F4F5F7]">
                <StepNumber n={3} />
                {t("home.mine.compareTitle")}
              </h3>
              <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["solo", "home.mine.soloTitle", "home.mine.soloDesc"],
                    ["rashomon", "home.mine.teamTitle", "home.mine.teamDesc"],
                  ] as const
                ).map(([modeKey, titleKey, descKey]) => {
                  const active = mirrorMode === modeKey;
                  const locked = studyCondition !== null;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={locked}
                      onClick={() => setMirrorMode(modeKey)}
                      data-selected={active}
                      className="mm-card mm-card-interactive mm-focus p-4 text-left disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="flex items-center gap-2 text-[15px] font-semibold text-[#F4F5F7]">
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                            active ? "border-orange-400" : "border-white/25"
                          }`}
                        >
                          {active ? (
                            <span className="h-2 w-2 rounded-full bg-orange-400" />
                          ) : null}
                        </span>
                        {t(titleKey)}
                      </span>
                      <span className="mt-1 block pl-6 text-[13px] text-zinc-400">
                        {t(descKey)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {studyCondition !== null ? (
                <p className="mm-help text-sky-200/80">
                  {t("study.lockedHint", { cond: studyCondition })}
                </p>
              ) : null}
            </div>

            {/* 4. Optional context: background + attendee roles */}
            <details className="group [&_summary::-webkit-details-marker]:hidden">
              <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm text-zinc-300 transition hover:text-[#F4F5F7]">
                <span className="space-y-0.5">
                  <span className="block font-medium">{t("home.mine.contextTitle")}</span>
                  <span className="block text-xs text-zinc-500">{t("home.mine.contextHint")}</span>
                </span>
                <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-5 px-6 pb-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["brief.mine.goal", "brief.mine.goalPlaceholder", meetingGoal, setMeetingGoal],
                      [
                        "brief.mine.decision",
                        "brief.mine.decisionPlaceholder",
                        decisionNeeded,
                        setDecisionNeeded,
                      ],
                    ] as const
                  ).map(([labelKey, phKey, value, setter]) => (
                    <label key={labelKey} className="block space-y-1.5">
                      <span className="mm-label">{t(labelKey)}</span>
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => setter(e.target.value)}
                        placeholder={t(phKey)}
                        className="mm-focus h-10 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 text-sm text-[#F4F5F7] placeholder:text-zinc-600 focus:border-white/30"
                      />
                    </label>
                  ))}
                </div>

                {mineSpeakers.length > 0 ? (
                  <div className="space-y-2">
                    <p className="mm-label">{t("brief.mine.roles")}</p>
                    <ul className="space-y-2">
                      {mineSpeakers.map((sp, idx) => {
                        const custom = customAttendeeRoles[sp.name];
                        const suggestion = attendeeProfiles.find((p) => isSameName(p.name, sp.name));
                        const isMe = isSameName(sp.name, focusPerson);
                        return (
                          <li
                            key={sp.name}
                            className="grid items-center gap-2 rounded-[12px] border border-white/[0.06] p-2.5 sm:grid-cols-[minmax(0,140px)_minmax(0,1fr)_minmax(0,1.4fr)]"
                          >
                            <span className="flex min-w-0 items-center gap-2 text-[13px] text-zinc-200">
                              <PersonAvatar name={sp.name} index={idx} isMe={isMe} size="sm" />
                              <span className="truncate">{sp.name}</span>
                            </span>
                            <input
                              type="text"
                              aria-label={`${sp.name} · ${t("home.mine.roleTag")}`}
                              value={custom?.roleTag ?? ""}
                              onChange={(e) => {
                                setCustomAttendeeRole(sp.name, {
                                  roleTag: e.target.value,
                                  stake: custom?.stake ?? "",
                                  roleType: custom?.roleType,
                                });
                                if (isMe) setRole(e.target.value);
                              }}
                              placeholder={suggestion?.roleTag || t("home.mine.roleTagPlaceholder")}
                              className="mm-focus h-9 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 text-[13px] text-[#F4F5F7] placeholder:text-zinc-600 focus:border-white/30"
                            />
                            <input
                              type="text"
                              aria-label={`${sp.name} · ${t("home.mine.stake")}`}
                              value={custom?.stake ?? ""}
                              onChange={(e) =>
                                setCustomAttendeeRole(sp.name, {
                                  roleTag: custom?.roleTag ?? "",
                                  stake: e.target.value,
                                  roleType: custom?.roleType,
                                })
                              }
                              placeholder={suggestion?.stake || t("home.mine.stakePlaceholder")}
                              className="mm-focus h-9 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 text-[13px] text-[#F4F5F7] placeholder:text-zinc-600 focus:border-white/30"
                            />
                          </li>
                        );
                      })}
                    </ul>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                      <RoleTag tag={t("home.mine.roleTag")} />
                      {t("brief.mine.suggested")}
                    </p>
                  </div>
                ) : null}
              </div>
            </details>

            {/* CTA */}
            <div className="space-y-2 p-6">
              <button
                type="button"
                disabled={mineBlocked !== null}
                onClick={handleStartMine}
                className="mm-cta mm-focus w-full"
              >
                {studyCondition === "C0" ? t("study.c0Cta") : t("home.mine.cta")}
                <ArrowRightIcon className="h-4 w-4" />
              </button>
              {mineBlocked ? (
                <p className="mm-help text-center">{mineBlocked}</p>
              ) : null}
            </div>
          </div>
        )}

        <p className="flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <LockIcon className="h-3.5 w-3.5" />
          {t("home.privacy")}
        </p>
      </section>
    </div>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-xs font-semibold tabular-nums text-zinc-300"
    >
      {n}
    </span>
  );
}
