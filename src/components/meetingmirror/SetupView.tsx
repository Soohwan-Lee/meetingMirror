"use client";

import type { ChangeEvent, KeyboardEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useMeetingMirror,
  type StudyCondition,
} from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  computeCadencePhases,
  computeSpeakerShares,
  detectTranscriptFormat,
  normalizeTranscript,
  type TranscriptFormat,
} from "@/lib/cadence";
import {
  parseTranscript,
  TRANSCRIPT_PRESETS,
  type TranscriptTurn,
} from "@/lib/transcript";
import { TeamPacketPanel } from "./TeamPacketPanel";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CutoffIcon,
  FileCodeIcon,
  LockIcon,
  MessageIcon,
  SlidersIcon,
  SplitIcon,
  UploadIcon,
} from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

type StudioTab = "raw" | "preview";

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function formatDuration(turns: TranscriptTurn[]): string {
  const withSec = turns.filter((tr) => tr.seconds !== null);
  if (withSec.length === 0) return "—";
  if (withSec.length === 1) return withSec[0].timestamp || "00:00";
  const first = withSec[0].seconds ?? 0;
  const last = withSec[withSec.length - 1].seconds ?? first;
  const span = Math.max(0, last - first);
  const hours = Math.floor(span / 3600);
  const mins = Math.floor((span % 3600) / 60);
  const secs = span % 60;
  const pad2 = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
  }
  return `${pad2(mins)}:${pad2(secs)}`;
}

function formatBadgeClass(fmt: TranscriptFormat): string {
  if (fmt === "standard") {
    return "border-white/[0.12] bg-white/[0.04] text-zinc-300";
  }
  if (fmt === "unknown") {
    return "border-amber-400/40 bg-amber-500/10 text-amber-200";
  }
  return "border-sky-400/35 bg-sky-500/10 text-sky-200";
}

export function SetupView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    presetId,
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    parsedTranscript,
    transcriptHash,
    meetingGoal,
    setMeetingGoal,
    role,
    setRole,
    hierarchy,
    setHierarchy,
    mirrorMode,
    setMirrorMode,
    studyCondition,
    setStudyCondition,
    participantId,
    setParticipantId,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
    teamPackets,
    loadPreset,
    startSession,
  } = useMeetingMirror();

  const [studioTab, setStudioTab] = useState<StudioTab>("raw");
  const [showCustomFocusInput, setShowCustomFocusInput] = useState(false);

  const rawTabRef = useRef<HTMLButtonElement>(null);
  const previewTabRef = useRef<HTMLButtonElement>(null);
  const lensButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shieldLensButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isStudyBlindCondition =
    studyCondition === "C1" || studyCondition === "C2";
  const showBlindEntryShield = isStudyBlindCondition && !facilitatorUnlocked;

  const canProceed =
    parsedTranscript.turns.length > 0 && focusPerson.trim().length > 0;

  const ctaBlockedReason = useMemo(() => {
    if (parsedTranscript.turns.length === 0) {
      return t("setup.ctaBlockedTranscript");
    }
    if (focusPerson.trim().length === 0) {
      return t("setup.ctaBlockedSpeaker");
    }
    return null;
  }, [parsedTranscript.turns.length, focusPerson, t]);

  const scenarioMeta = useMemo(() => {
    const map = new Map<string, { speakers: number; turns: number }>();
    for (const preset of TRANSCRIPT_PRESETS) {
      const text = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
      const parsed = parseTranscript(text);
      map.set(preset.id, {
        speakers: parsed.speakers.length,
        turns: parsed.turns.length,
      });
    }
    return map;
  }, [lang]);

  const detectedFormat = useMemo(
    () => detectTranscriptFormat(transcript),
    [transcript],
  );

  const normalizedMeta = useMemo(() => {
    if (detectedFormat === "standard" || detectedFormat === "unknown") {
      return null;
    }
    return normalizeTranscript(transcript, detectedFormat);
  }, [transcript, detectedFormat]);

  const parsedMetrics = useMemo(() => {
    const cutoffs = parsedTranscript.turns.filter(
      (tr) => tr.isCutoffCandidate,
    ).length;
    const minimals = parsedTranscript.turns.filter(
      (tr) => tr.isMinimalResponse,
    ).length;
    const duration = formatDuration(parsedTranscript.turns);
    return { cutoffs, minimals, duration };
  }, [parsedTranscript.turns]);

  const cadencePhases = useMemo(
    () => computeCadencePhases(parsedTranscript.turns),
    [parsedTranscript.turns],
  );

  const phaseByStartIdx = useMemo(() => {
    const map = new Map<number, (typeof cadencePhases)[number]>();
    for (const phase of cadencePhases) {
      map.set(phase.startIdx, phase);
    }
    return map;
  }, [cadencePhases]);

  const speakerShares = useMemo(
    () => computeSpeakerShares(parsedTranscript.turns),
    [parsedTranscript.turns],
  );

  const speakerIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    parsedTranscript.speakers.forEach((sp, idx) => {
      map.set(sp.name.trim().toLowerCase(), idx);
    });
    return map;
  }, [parsedTranscript.speakers]);

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setTranscript(await file.text());
    event.target.value = "";
  }

  function handleStart() {
    if (!canProceed) return;
    startSession();
    router.push(studyCondition === "C0" ? "/mirror" : "/predict");
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next: StudioTab = studioTab === "raw" ? "preview" : "raw";
      setStudioTab(next);
      if (next === "raw") {
        rawTabRef.current?.focus();
      } else {
        previewTabRef.current?.focus();
      }
    }
  }

  function handleLensKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    idx: number,
    refsArray: Array<HTMLButtonElement | null>,
  ) {
    const speakers = parsedTranscript.speakers;
    if (speakers.length <= 1) return;
    let targetIdx: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      targetIdx = (idx + 1) % speakers.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      targetIdx = (idx - 1 + speakers.length) % speakers.length;
    }
    if (targetIdx !== null) {
      event.preventDefault();
      setFocusPerson(speakers[targetIdx].name);
      refsArray[targetIdx]?.focus();
    }
  }

  const studyOptions: { value: StudyCondition; label: string; desc?: string }[] = [
    { value: null, label: t("study.free") },
    { value: "C0", label: t("study.c0"), desc: t("study.c0Desc") },
    { value: "C1", label: t("study.c1"), desc: t("study.c1Desc") },
    { value: "C2", label: t("study.c2"), desc: t("study.c2Desc") },
  ];

  // P0-3: Strict Study Participant Blind Entry Shield for C1/C2 when facilitator is locked.
  // Never renders raw transcript textarea, Cadence Preview text, cutoff/minimal counts, or simulated peer packets.
  if (showBlindEntryShield) {
    const showShieldCustomInput =
      parsedTranscript.speakers.length === 0 || showCustomFocusInput;

    return (
      <div className="mx-auto max-w-2xl py-4 sm:py-8">
        <section className="obsidian-panel relative space-y-6 rounded-[12px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-200">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                STUDY · {studyCondition}
              </span>
              <span className="mm-eyebrow text-sky-300">
                {t("setup.blindShield.eyebrow")}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFacilitatorUnlocked(true)}
              className="mm-focus inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-white/[0.1] bg-[#0D1016] px-2.5 text-[11px] font-medium text-zinc-400 transition hover:border-white/25 hover:text-zinc-200"
            >
              <SlidersIcon className="h-3 w-3" />
              <span>{t("setup.blindShield.facilitatorToggle")}</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-[26px] leading-[1.12] font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px]">
              {t("setup.blindShield.title")}
            </h1>
            <p className="text-sm leading-6 text-[#8B92A2]">
              {t("setup.blindShield.desc")}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-[8px] border border-white/[0.08] bg-[#0B0D12] px-3 py-2 font-mono text-[11px] tabular-nums text-zinc-300">
            <LockIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>
              {t("setup.blindShield.sessionMeta", {
                hash: transcriptHash,
                turns: parsedTranscript.turns.length,
                speakers: parsedTranscript.speakers.length,
              })}
            </span>
          </div>

          {/* Blind-safe Speaker Selection (Avatar + Name ONLY — zero word/stat leakage) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SplitIcon className="h-3.5 w-3.5 text-zinc-400" />
                <span
                  id="shield-lens-label"
                  className="mm-eyebrow"
                >
                  {t("setup.lensTitle")}
                </span>
              </div>
              {parsedTranscript.speakers.length > 0 ? (
                <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                  {t("setup.lensActive", {
                    n: parsedTranscript.speakers.length,
                  })}
                </span>
              ) : null}
            </div>

            {parsedTranscript.speakers.length > 0 ? (
              <div
                role="radiogroup"
                aria-labelledby="shield-lens-label"
                className={
                  parsedTranscript.speakers.length >= 5
                    ? "score-scroll flex gap-1.5 overflow-x-auto pb-1"
                    : "grid grid-cols-2 gap-2 sm:grid-cols-4"
                }
              >
                {parsedTranscript.speakers.map((sp, idx) => {
                  const selected = isSameName(sp.name, focusPerson);
                  const tone = getSpeakerTone(idx, selected);
                  return (
                    <button
                      key={sp.name}
                      ref={(el) => {
                        shieldLensButtonRefs.current[idx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setFocusPerson(sp.name)}
                      onKeyDown={(e) =>
                        handleLensKeyDown(e, idx, shieldLensButtonRefs.current)
                      }
                      className={`mm-focus studio-ease flex min-h-[64px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-[8px] border px-2 py-2.5 transition-colors duration-150 ${
                        selected
                          ? "border-white/50 bg-[#171B26] text-[#F4F5F7]"
                          : "border-white/[0.07] bg-[#0D1016] text-zinc-300 hover:border-white/20"
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-xs font-bold ${tone.avatar}`}
                      >
                        {getInitials(sp.name)}
                      </span>
                      <span className="max-w-full truncate text-[11px] font-semibold">
                        {sp.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {parsedTranscript.speakers.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowCustomFocusInput((v) => !v)}
                className="mm-focus rounded-[4px] text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-200 hover:underline"
              >
                {t("setup.otherName")}
              </button>
            ) : null}

            {showShieldCustomInput ? (
              <input
                id="shield-focus-person-input"
                type="text"
                value={focusPerson}
                onChange={(e) => setFocusPerson(e.target.value)}
                placeholder={t("setup.focusPlaceholder")}
                className="mm-focus h-9 w-full rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
              />
            ) : null}
          </div>

          {/* Optional Participant ID */}
          <div className="space-y-1.5">
            <label
              htmlFor="shield-pid-input"
              className="mm-eyebrow block"
            >
              {t("study.pidLabel")}
            </label>
            <input
              id="shield-pid-input"
              type="text"
              value={participantId}
              onChange={(e) => setParticipantId(e.target.value)}
              placeholder={t("study.pidPlaceholder")}
              className="mm-focus h-9 w-full max-w-xs rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 font-mono text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
            />
          </div>

          {/* Primary CTA */}
          <div className="space-y-2 border-t border-white/[0.08] pt-5">
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleStart}
              className="mm-focus studio-ease group inline-flex h-12 w-full items-center justify-between rounded-full bg-[#F4F5F7] pl-6 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
            >
              <span>{t("setup.cta")}</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
                <ArrowRightIcon className="h-4 w-4" />
              </span>
            </button>
            {ctaBlockedReason ? (
              <p className="px-1 text-[11px] text-amber-200/90">
                {ctaBlockedReason}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    );
  }

  const showAsideCustomInput =
    parsedTranscript.speakers.length === 0 || showCustomFocusInput;

  return (
    <div className="space-y-6">
      {/* Facilitator Unlocked Banner (C1/C2 only) */}
      {isStudyBlindCondition && facilitatorUnlocked ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-sky-400/30 bg-sky-500/[0.07] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-200">
              STUDY · {studyCondition}
            </span>
            <span className="text-xs text-zinc-200">
              {t("study.lockedHint", { cond: studyCondition })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFacilitatorUnlocked(false)}
            className="mm-focus inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-sky-400/40 bg-[#0D1016] px-3 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400/70 hover:text-white"
          >
            <LockIcon className="h-3 w-3" />
            <span>{t("setup.blindShield.facilitatorLock")}</span>
          </button>
        </div>
      ) : null}

      {/* Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-[26px] leading-[1.12] font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px]">
            {t("setup.title")}
          </h1>
          <p className="text-sm leading-6 text-[#8B92A2]">{t("setup.desc")}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-[6px] border border-white/[0.08] bg-[#11141B] px-3 py-1.5 font-mono text-[11px] text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>{t("setup.localReady")}</span>
        </div>
      </div>

      {/* Main Asymmetric Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)]">
        {/* Left Column */}
        <div className="min-w-0 space-y-4">
          {/* Scenario Rail (4-up on xl, 2x2 below) */}
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {TRANSCRIPT_PRESETS.map((preset, idx) => {
              const isActive = presetId === preset.id;
              const numLabel = String(idx + 1).padStart(2, "0");
              const meta = scenarioMeta.get(preset.id) ?? {
                speakers: 0,
                turns: 0,
              };
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => loadPreset(preset.id)}
                  className={`mm-focus studio-ease group relative overflow-hidden rounded-[10px] border p-3.5 text-left transition-all duration-150 active:scale-[0.99] ${
                    isActive
                      ? "border-white/60 bg-[#151822] shadow-[inset_2px_0_0_#F97316]"
                      : "border-white/[0.08] bg-[#101218] hover:border-white/25 hover:bg-[#13161E]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`tabular-nums font-mono text-xl font-medium tracking-tight ${
                        isActive ? "text-[#F4F5F7]" : "text-zinc-400"
                      }`}
                    >
                      {numLabel}
                    </span>
                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F4F5F7]" />
                        {t("setup.activeScenario")}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                        {lang === "ko" ? preset.categoryKo : preset.categoryEn}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-2.5 text-sm font-semibold ${
                      isActive ? "text-[#F4F5F7]" : "text-zinc-200"
                    }`}
                  >
                    {lang === "ko" ? preset.labelKo : preset.labelEn}
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-[#8B92A2]">
                    {lang === "ko" ? preset.descKo : preset.descEn}
                  </p>
                  <p className="mt-2 font-mono text-[10px] tabular-nums text-zinc-400">
                    {meta.speakers}P · {meta.turns}T
                  </p>
                </button>
              );
            })}
          </div>

          {/* Discourse Studio Panel */}
          <section className="overflow-hidden rounded-[10px] border border-white/[0.08] bg-[#0D1016]">
            {/* Studio Header */}
            <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] bg-[#10131A] px-3 py-2">
              <div
                role="tablist"
                aria-label={t("setup.transcript")}
                className="mm-seg"
              >
                <button
                  ref={rawTabRef}
                  id="setup-tab-raw"
                  type="button"
                  role="tab"
                  aria-selected={studioTab === "raw"}
                  aria-controls="setup-panel-raw"
                  tabIndex={studioTab === "raw" ? 0 : -1}
                  onClick={() => setStudioTab("raw")}
                  onKeyDown={handleTabKeyDown}
                  className="mm-focus"
                >
                  {t("setup.tabRaw")}
                </button>
                <button
                  ref={previewTabRef}
                  id="setup-tab-preview"
                  type="button"
                  role="tab"
                  aria-selected={studioTab === "preview"}
                  aria-controls="setup-panel-preview"
                  tabIndex={studioTab === "preview" ? 0 : -1}
                  onClick={() => setStudioTab("preview")}
                  onKeyDown={handleTabKeyDown}
                  className="mm-focus"
                >
                  {t("setup.tabPreview")}
                </button>
              </div>

              {/* Format Badge */}
              <span
                className={`ml-1 inline-flex h-6 items-center gap-1.5 rounded-[4px] border px-2 font-mono text-[10px] font-semibold ${formatBadgeClass(detectedFormat)}`}
              >
                {detectedFormat === "unknown" ? (
                  <AlertTriangleIcon className="h-3 w-3 shrink-0" />
                ) : detectedFormat !== "standard" ? (
                  <FileCodeIcon className="h-3 w-3 shrink-0" />
                ) : null}
                <span>{t(`setup.format.${detectedFormat}`)}</span>
              </span>

              {normalizedMeta && normalizedMeta.cueCount > 0 ? (
                <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                  ·{" "}
                  {t("setup.normalized", {
                    cues: normalizedMeta.cueCount,
                    turns: parsedTranscript.turns.length,
                  })}
                </span>
              ) : null}

              {/* Multi-Format Upload Button */}
              <label className="mm-focus ml-auto inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] border border-white/[0.1] bg-[#161A23] px-2.5 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-[#F4F5F7] max-md:h-9">
                <UploadIcon className="h-3 w-3 text-zinc-400" />
                <span>+ {t("setup.uploadMulti")}</span>
                <input
                  type="file"
                  accept=".txt,.vtt,.srt,text/plain,text/vtt"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            {/* Studio Body */}
            {studioTab === "raw" ? (
              <div
                id="setup-panel-raw"
                role="tabpanel"
                aria-labelledby="setup-tab-raw"
              >
                <label htmlFor="transcript-input" className="sr-only">
                  {t("setup.transcript")}
                </label>
                <textarea
                  id="transcript-input"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={
                    "[04:10] Speaker: Line one...\nWEBVTT / <v Speaker>Line two</v>\nSpeaker 04:12 + Clova multiline"
                  }
                  className="score-scroll h-[300px] w-full resize-y bg-transparent p-4 font-mono text-xs leading-6 text-zinc-300 outline-none placeholder:text-zinc-500 focus:text-[#F4F5F7]"
                />
              </div>
            ) : (
              <div
                id="setup-panel-preview"
                role="tabpanel"
                aria-labelledby="setup-tab-preview"
                className="score-scroll h-[300px] overflow-y-auto"
              >
                {parsedTranscript.turns.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-xs text-zinc-400">
                    <MessageIcon className="h-4 w-4 text-zinc-400" />
                    <span>{t("setup.noTurns")}</span>
                  </div>
                ) : (
                  <div>
                    {/* Mini Cadence Strip */}
                    <div className="border-b border-white/[0.06] bg-[#0B0D12] px-4 pb-2.5 pt-3">
                      <div className="flex h-8 items-end gap-[2px]">
                        {parsedTranscript.turns.map((turn, idx) => {
                          const phaseStart = phaseByStartIdx.get(idx);
                          const spIdx =
                            speakerIndexMap.get(
                              turn.speaker.trim().toLowerCase(),
                            ) ?? 0;
                          const isFocus = isSameName(turn.speaker, focusPerson);
                          const tone = getSpeakerTone(spIdx, isFocus);
                          const barH = Math.max(
                            4,
                            Math.min(
                              24,
                              Math.round(4 + (turn.charCount / 160) * 20),
                            ),
                          );
                          return (
                            <div
                              key={turn.id}
                              className="relative flex flex-1 items-end justify-center self-stretch"
                            >
                              {phaseStart && idx > 0 ? (
                                <span
                                  aria-hidden="true"
                                  className="absolute inset-y-0 left-0 w-px bg-white/25"
                                />
                              ) : null}
                              {phaseStart ? (
                                <span className="mm-eyebrow absolute left-0.5 top-0 leading-none">
                                  {phaseStart.code}
                                </span>
                              ) : null}
                              <span
                                className={`w-full max-w-[8px] rounded-t-[1.5px] ${tone.bar}`}
                                style={{ height: `${barH}px` }}
                                title={`${turn.timestamp} ${turn.speaker}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Turn List with Neutral Phase Dividers */}
                    <div className="divide-y divide-white/[0.05]">
                      {parsedTranscript.turns.map((turn, idx) => {
                        const phaseStart = phaseByStartIdx.get(idx);
                        const spIdx =
                          speakerIndexMap.get(
                            turn.speaker.trim().toLowerCase(),
                          ) ?? 0;
                        const isFocus = isSameName(turn.speaker, focusPerson);
                        const tone = getSpeakerTone(spIdx, isFocus);

                        return (
                          <div key={turn.id}>
                            {phaseStart ? (
                              <div className="mm-eyebrow border-b border-white/[0.05] bg-[#0C0E13] px-4 py-1">
                                {phaseStart.code} · {phaseStart.startTs}–
                                {phaseStart.endTs}
                              </div>
                            ) : null}
                            <div className="grid grid-cols-[56px_24px_minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-1.5">
                              <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                                {turn.timestamp}
                              </span>
                              <span
                                title={turn.speaker}
                                className={`inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                              >
                                {getInitials(turn.speaker)}
                              </span>
                              <p className="truncate text-xs text-zinc-300">
                                <span className="mr-1.5 font-semibold text-zinc-200">
                                  {turn.speaker}
                                </span>
                                {turn.text}
                              </p>
                              <div className="flex items-center gap-1">
                                {turn.isCutoffCandidate ? (
                                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-orange-400/35 bg-orange-500/10 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">
                                    <CutoffIcon className="h-2.5 w-2.5" />
                                    <span>
                                      {turn.gapFromPrevSec !== null
                                        ? `+${turn.gapFromPrevSec}s`
                                        : t("timeline.cutoffTag")}
                                    </span>
                                  </span>
                                ) : null}
                                {turn.isMinimalResponse ? (
                                  <span className="inline-flex items-center rounded-[4px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                                    {t("timeline.minimalTag")}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5-Column Footer Metrics Strip */}
            <div className="grid grid-cols-2 divide-y divide-white/[0.06] border-t border-white/[0.07] bg-[#0B0D12] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              <div className="px-3 py-2">
                <p className="mm-eyebrow">{t("setup.metric.turns")}</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F5F7]">
                  {parsedTranscript.turns.length}
                </p>
              </div>
              <div className="px-3 py-2">
                <p className="mm-eyebrow">{t("setup.metric.speakers")}</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F5F7]">
                  {parsedTranscript.speakers.length}
                </p>
              </div>
              <div className="px-3 py-2">
                <p className="mm-eyebrow">{t("setup.metric.duration")}</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F5F7]">
                  {parsedMetrics.duration}
                </p>
              </div>
              <div className="px-3 py-2">
                <p className="mm-eyebrow">{t("setup.metric.cutoffs")}</p>
                <p
                  className={`mt-0.5 font-mono text-sm tabular-nums ${
                    parsedMetrics.cutoffs > 0
                      ? "text-orange-300"
                      : "text-[#F4F5F7]"
                  }`}
                >
                  {parsedMetrics.cutoffs}
                </p>
              </div>
              <div className="col-span-2 px-3 py-2 sm:col-span-1">
                <p className="mm-eyebrow">{t("setup.metric.brief")}</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F5F7]">
                  {parsedMetrics.minimals}
                </p>
              </div>
            </div>
          </section>

          {/* Collapsible Multi-Party Team Packets & Study Mode */}
          <details
            open={teamPackets.length > 0 || studyCondition !== null}
            className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[10px] px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:text-[#F4F5F7]">
              <span className="inline-flex items-center gap-2">
                <SlidersIcon className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t("study.drawerTitle")}</span>
                {teamPackets.length > 0 ? (
                  <span className="rounded-[4px] border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                    {teamPackets.length}P
                  </span>
                ) : null}
                {studyCondition ? (
                  <span className="rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    {studyCondition}
                  </span>
                ) : null}
              </span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
            </summary>

            <div className="space-y-4 rounded-b-[10px] border-t border-white/[0.08] bg-[#0B0D12] p-4">
              <TeamPacketPanel compact />

              {/* Researcher Study Condition Controls */}
              <div className="space-y-3 rounded-[8px] border border-white/[0.08] bg-[#0C0E14] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="mm-eyebrow">
                    {t("study.conditionLabel")}
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="study-pid-input"
                      className="mm-eyebrow"
                    >
                      {t("study.pidLabel")}
                    </label>
                    <input
                      id="study-pid-input"
                      type="text"
                      value={participantId}
                      onChange={(e) => setParticipantId(e.target.value)}
                      placeholder={t("study.pidPlaceholder")}
                      className="mm-focus h-7 w-24 rounded-[6px] border border-white/[0.1] bg-[#090B0F] px-2 font-mono text-[11px] text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {studyOptions.map((opt) => {
                    const active = studyCondition === opt.value;
                    return (
                      <button
                        key={opt.value ?? "free"}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStudyCondition(opt.value)}
                        className={`mm-focus rounded-[6px] border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                          active
                            ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                            : "border-white/[0.08] bg-[#12151E] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {studyCondition ? (
                  <p className="font-mono text-[11px] leading-5 text-sky-300/90">
                    {studyOptions.find((o) => o.value === studyCondition)?.desc}
                  </p>
                ) : null}
              </div>
            </div>
          </details>
        </div>

        {/* Right Column: Sticky Instrument Panel */}
        <aside className="obsidian-panel flex flex-col justify-between gap-5 rounded-[12px] p-5 lg:sticky lg:top-[72px] lg:self-start">
          <div className="space-y-5">
            {/* Focus Speaker Lens Switcher */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                <div className="flex items-center gap-2">
                  <SplitIcon className="h-3.5 w-3.5 text-zinc-400" />
                  <span id="aside-lens-label" className="mm-eyebrow">
                    {t("setup.lensTitle")}
                  </span>
                </div>
                <span className="tabular-nums font-mono text-[10px] text-zinc-400">
                  {t("setup.lensActive", {
                    n: parsedTranscript.speakers.length,
                  })}
                </span>
              </div>

              {parsedTranscript.speakers.length > 0 ? (
                <div
                  role="radiogroup"
                  aria-labelledby="aside-lens-label"
                  className={
                    parsedTranscript.speakers.length >= 5
                      ? "score-scroll flex gap-1.5 overflow-x-auto pb-1"
                      : "grid grid-cols-4 gap-1.5"
                  }
                >
                  {parsedTranscript.speakers.map((sp, idx) => {
                    const selected = isSameName(sp.name, focusPerson);
                    const tone = getSpeakerTone(idx, selected);
                    return (
                      <button
                        key={sp.name}
                        ref={(el) => {
                          lensButtonRefs.current[idx] = el;
                        }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setFocusPerson(sp.name)}
                        onKeyDown={(e) =>
                          handleLensKeyDown(e, idx, lensButtonRefs.current)
                        }
                        className={`mm-focus studio-ease flex min-h-[64px] shrink-0 flex-col items-center justify-center gap-1 rounded-[8px] border px-1.5 py-2 transition-colors duration-150 ${
                          selected
                            ? "border-white/50 bg-[#171B26] text-[#F4F5F7]"
                            : "border-white/[0.07] bg-[#0D1016] text-zinc-300 hover:border-white/20"
                        }`}
                      >
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-xs font-bold ${tone.avatar}`}
                        >
                          {getInitials(sp.name)}
                        </span>
                        <span className="max-w-full truncate text-[11px] font-semibold">
                          {sp.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {focusPerson.trim() ? (
                <p
                  key={focusPerson.trim()}
                  className="text-[11px] text-zinc-400 transition-opacity duration-150"
                >
                  {t("setup.lensPreview", { name: focusPerson.trim() })}
                </p>
              ) : null}

              {parsedTranscript.speakers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowCustomFocusInput((v) => !v)}
                  className="mm-focus rounded-[4px] text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-200 hover:underline"
                >
                  {t("setup.otherName")}
                </button>
              ) : null}

              {showAsideCustomInput ? (
                <input
                  id="focus-person-input"
                  type="text"
                  value={focusPerson}
                  onChange={(e) => setFocusPerson(e.target.value)}
                  placeholder={t("setup.focusPlaceholder")}
                  className="mm-focus h-9 w-full rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
                />
              ) : null}
            </div>

            {/* Speaker Share & Rhythm Bars */}
            {speakerShares.length > 0 ? (
              <div className="space-y-2 border-t border-white/[0.07] pt-4">
                <div className="flex items-center justify-between">
                  <span className="mm-eyebrow">{t("setup.focusLabel")}</span>
                </div>
                <div className="space-y-2">
                  {speakerShares.map((sp) => {
                    const spIdx =
                      speakerIndexMap.get(sp.name.trim().toLowerCase()) ?? 0;
                    const selected = isSameName(sp.name, focusPerson);
                    const tone = getSpeakerTone(spIdx, selected);
                    const talkPct = Math.round(sp.charShare * 100);
                    const turnPct = Math.round(sp.turnShare * 100);

                    return (
                      <div
                        key={sp.name}
                        className={`rounded-[8px] border px-3 py-2.5 ${
                          selected
                            ? "border-white/25 bg-[#131722]"
                            : "border-white/[0.07] bg-[#0D1016]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                            >
                              {getInitials(sp.name)}
                            </span>
                            <span
                              className={`truncate text-xs font-semibold ${
                                selected ? "text-[#F4F5F7]" : "text-zinc-300"
                              }`}
                            >
                              {sp.name}
                            </span>
                          </div>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                            {t("setup.turnsCount", { n: sp.turnCount })} ·{" "}
                            {talkPct}%
                          </span>
                        </div>

                        <div className="mt-2 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="mm-eyebrow w-11 shrink-0">
                              {t("setup.share.talk")}
                            </span>
                            <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                              <div
                                className={`h-full rounded-full transition-all duration-200 ${
                                  selected ? "bg-[#F4F5F7]" : "bg-white/40"
                                }`}
                                style={{ width: `${Math.max(4, talkPct)}%` }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="mm-eyebrow w-11 shrink-0">
                              {t("setup.share.turns")}
                            </span>
                            <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                              <div
                                className="h-full rounded-full bg-sky-400/60 transition-all duration-200"
                                style={{ width: `${Math.max(4, turnPct)}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {sp.quickEntries > 0 ? (
                          <div className="mt-2 inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
                            <CutoffIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                            <span>
                              {t("setup.quickEntries", { n: sp.quickEntries })}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Perspective Mode Card */}
            <div className="space-y-2 border-t border-white/[0.07] pt-4">
              <span className="mm-eyebrow block">
                {t("setup.perspectiveMode")}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-white/[0.08] bg-[#0B0D12] p-1">
                {(
                  [
                    ["rashomon", t("mode.rashomon")],
                    ["solo", t("mode.solo")],
                  ] as const
                ).map(([modeKey, label]) => {
                  const active = mirrorMode === modeKey;
                  const disabled = studyCondition !== null;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => setMirrorMode(modeKey)}
                      className={`mm-focus rounded-[6px] px-2.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[#1C212E] text-[#F4F5F7] ring-1 ring-white/15"
                          : "text-zinc-400 hover:text-zinc-200"
                      } ${disabled ? "cursor-not-allowed opacity-65" : ""}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {studyCondition ? (
                <p className="font-mono text-[11px] leading-5 text-sky-300/90">
                  {t("study.lockedHint", { cond: studyCondition })}
                </p>
              ) : (
                <p className="text-[11px] leading-5 text-zinc-400">
                  {mirrorMode === "rashomon"
                    ? t("mode.rashomonHint")
                    : t("mode.soloHint")}
                </p>
              )}
            </div>

            {/* Collapsible Context */}
            <details className="group border-t border-white/[0.07] pt-3.5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="mm-focus flex cursor-pointer items-center justify-between rounded-[6px] text-xs font-medium text-zinc-400 transition hover:text-zinc-200">
                <span>{t("setup.contextToggle")}</span>
                <ChevronDownIcon className="h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-2.5">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.goalLabel")}
                  </span>
                  <input
                    type="text"
                    value={meetingGoal}
                    onChange={(e) => setMeetingGoal(e.target.value)}
                    placeholder={t("setup.goalPlaceholder")}
                    className="mm-focus mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.roleLabel")}
                  </span>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder={t("setup.rolePlaceholder")}
                    className="mm-focus mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.hierarchyLabel")}
                  </span>
                  <input
                    type="text"
                    value={hierarchy}
                    onChange={(e) => setHierarchy(e.target.value)}
                    placeholder={t("setup.hierarchyPlaceholder")}
                    className="mm-focus mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
                  />
                </label>
              </div>
            </details>
          </div>

          {/* Primary CTA */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleStart}
              className="mm-focus studio-ease group inline-flex h-12 w-full items-center justify-between rounded-full bg-[#F4F5F7] pl-6 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
            >
              <span>
                {studyCondition === "C0" ? t("study.c0Cta") : t("setup.cta")}
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
                <ArrowRightIcon className="h-4 w-4" />
              </span>
            </button>
            {ctaBlockedReason ? (
              <p className="px-1 text-[11px] text-amber-200/90">
                {ctaBlockedReason}
              </p>
            ) : null}
            <p className="px-1 text-[11px] leading-4 text-zinc-400">
              {t("setup.mockHint")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
