"use client";

import type { ChangeEvent, DragEvent, KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror, type StudyCondition } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { detectTranscriptFormat, normalizeTranscript } from "@/lib/cadence";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { ShowcaseWindow } from "./ShowcaseWindow";
import { HowItWorks } from "./HowItWorks";
import { ScenarioBento } from "./ScenarioBento";
import {
  CheckIcon,
  ChevronDownIcon,
  LockIcon,
  SlidersIcon,
  UploadIcon,
} from "./icons";
import { Avatar, Button, RoleTag, Segmented } from "./primitives";
import { isSameName } from "./lib";

const noopSubscribe = () => () => {};

/* The seam wipe is an entrance, so it plays once per page load and never again on the way back. */
let stageEntered = false;
const readStageFresh = () => !stageEntered;
const readStageFreshOnServer = () => true;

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

/**
 * Two short sentences mirrored about the seam: the shared half on daylight,
 * the private half on obsidian. One heading, two fields.
 */
function Headline() {
  const { t } = useLang();
  return (
    <h1 id="home-title" className="mm-split-h1">
      <span>{t("home.h1a")}</span> <span data-surface="obsidian">{t("home.h1b")}</span>
    </h1>
  );
}

/* ------------------------------------------------------------------ */
/* Seat picker: "which one is you?" Horizontal, radio semantics.       */
/* ------------------------------------------------------------------ */

type Seat = { name: string; roleTag?: string };

function SeatPicker({
  seats,
  value,
  onChange,
  labelId,
  allowOther = false,
}: {
  seats: Seat[];
  value: string;
  onChange: (name: string) => void;
  labelId: string;
  allowOther?: boolean;
}) {
  const { t } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [showOther, setShowOther] = useState(false);
  const known = seats.some((s) => isSameName(s.name, value));

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (seats.length <= 1) return;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (idx + 1) % seats.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (idx - 1 + seats.length) % seats.length;
    if (next === null) return;
    event.preventDefault();
    onChange(seats[next].name);
    refs.current[next]?.focus();
  }

  return (
    <div className="space-y-2">
      {seats.length > 0 ? (
        <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
          {seats.map((seat, idx) => {
            const selected = isSameName(seat.name, value);
            return (
              <button
                key={seat.name}
                ref={(el) => {
                  refs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected || (!known && idx === 0) ? 0 : -1}
                onClick={() => onChange(seat.name)}
                onKeyDown={(e) => handleKey(e, idx)}
                className="mm-home-seatchip"
              >
                <Avatar name={seat.name} who={selected ? "me" : "1"} size="sm" />
                <span className="max-w-[140px] truncate">{seat.name}</span>
                {seat.roleTag ? <RoleTag tag={seat.roleTag} /> : null}
              </button>
            );
          })}
          {allowOther ? (
            <button
              type="button"
              aria-expanded={showOther}
              onClick={() => setShowOther((v) => !v)}
              className="mm-textlink px-1"
            >
              {t("home.otherName")}
            </button>
          ) : null}
        </div>
      ) : null}
      {seats.length === 0 || (allowOther && showOther) ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("home.namePlaceholder")}
          aria-labelledby={labelId}
          className="mm-field max-w-xs"
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Researcher settings (research mode only)                            */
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
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";
  const descKey =
    studyCondition === "C0"
      ? "study.c0Desc"
      : studyCondition === "C1"
        ? "study.c1Desc"
        : studyCondition === "C2"
          ? "study.c2Desc"
          : null;

  return (
    <details open={defaultOpen} className="group mm-surface [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex h-12 cursor-pointer items-center justify-between gap-3 px-5 text-[0.9375rem] font-bold text-ink">
        <span className="inline-flex items-center gap-2">
          <SlidersIcon className="h-4 w-4" />
          {t("study.drawerTitle")}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-5 border-t border-hair px-5 py-5">
        <div className="space-y-2">
          <p className="mm-label">{t("study.conditionLabel")}</p>
          <Segmented<"free" | "C0" | "C1" | "C2">
            label={t("study.conditionLabel")}
            value={studyCondition ?? "free"}
            onChange={(v) => setStudyCondition(v === "free" ? null : (v as StudyCondition))}
            options={[
              { value: "free", label: t("study.free") },
              { value: "C0", label: "C0" },
              { value: "C1", label: "C1" },
              { value: "C2", label: "C2" },
            ]}
          />
          {descKey ? <p className="mm-help">{t(descKey)}</p> : null}
        </div>
        <label className="block max-w-xs space-y-1.5">
          <span className="mm-label">{t("study.pidLabel")}</span>
          <input
            type="text"
            value={participantId}
            onChange={(e) => setParticipantId(e.target.value)}
            placeholder={t("study.pidPlaceholder")}
            className="mm-field"
          />
        </label>
        <TeamPacketPanel compact />
        {(isBlindCondition && facilitatorUnlocked) || studyCondition !== null ? (
          <div className="flex flex-wrap gap-2 border-t border-hair pt-4">
            {isBlindCondition && facilitatorUnlocked ? (
              <Button
                variant="secondary"
                size="sm"
                leading={<LockIcon className="h-3.5 w-3.5" />}
                onClick={() => setFacilitatorUnlocked(false)}
              >
                {t("study.lock")}
              </Button>
            ) : null}
            {studyCondition !== null ? (
              <Button variant="quiet" size="sm" onClick={() => setStudyCondition(null)}>
                {t("study.exit")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1: Home                                                        */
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
    studyCondition,
    isResearchMode,
    participantId,
    setParticipantId,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
    presetId,
    actualMinutes,
    setActualMinutes,
    startSession,
    startDirectAudit,
    hasResumableSession,
    resumeRoute,
    resetSession,
    setActiveMirrorLens,
  } = useMeetingMirror();

  const startMine = useSyncExternalStore(noopSubscribe, readStartMine, () => false);
  const urlHasPid = useSyncExternalStore(noopSubscribe, readUrlHasPid, () => false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dragging, setDragging] = useState(false);
  /* Narrow screens show one half of the split object at a time. Wide ones show both and ignore this. */
  const [half, setHalf] = useState<"group" | "personal">("group");
  const stageFresh = useSyncExternalStore(noopSubscribe, readStageFresh, readStageFreshOnServer);
  const [stageSettled, setStageSettled] = useState(false);
  const ownRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const researchOn = isResearchMode || studyCondition !== null;
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";
  const showParticipantEntry = isBlindCondition && !facilitatorUnlocked;
  // General mode guesses first; an unlocked facilitator or a C0 baseline goes straight to the results.
  const exampleRoute = !researchOn || (isBlindCondition && !facilitatorUnlocked) ? "/predict" : "/mirror";

  const heroPreset = TRANSCRIPT_PRESETS[0];
  const heroFocus = useMemo(() => getPresetBriefBundle(heroPreset.id, lang).defaultFocus, [heroPreset.id, lang]);

  const holdsSampleText = useMemo(
    () => TRANSCRIPT_PRESETS.some((p) => transcript === p.transcriptKo || transcript === p.transcriptEn),
    [transcript],
  );
  const mineTranscript = holdsSampleText ? "" : transcript;
  const mineSpeakers = holdsSampleText ? [] : parsedTranscript.speakers;
  const mineTurns = holdsSampleText ? 0 : parsedTranscript.turns.length;

  const detectedFormat = useMemo(() => detectTranscriptFormat(mineTranscript), [mineTranscript]);
  const normalizedMeta = useMemo(() => {
    if (detectedFormat === "standard" || detectedFormat === "unknown") return null;
    return normalizeTranscript(mineTranscript, detectedFormat);
  }, [mineTranscript, detectedFormat]);
  const formatNote =
    normalizedMeta && normalizedMeta.cueCount > 0 ? t(`home.format.${detectedFormat as "zoom-vtt"}`) : null;

  const mineBlocked =
    mineTurns === 0 ? t("home.blockedTranscript") : !focusPerson.trim() ? t("home.blockedMe") : null;

  const resumeTitle = useMemo(() => {
    const preset = TRANSCRIPT_PRESETS.find((p) => p.id === presetId);
    if (!preset || !holdsSampleText) return null;
    return getPresetCardSummary(preset.id, lang).title;
  }, [presetId, holdsSampleText, lang]);

  // The entrance has a second to play, then it is spent for this page load.
  useEffect(() => {
    if (!stageFresh || researchOn) return;
    const id = window.setTimeout(() => {
      stageEntered = true;
      setStageSettled(true);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [stageFresh, researchOn]);

  // `?start=mine` (e.g. from the header) lands on the own-notes panel.
  useEffect(() => {
    if (!startMine || showParticipantEntry) return;
    ownRef.current?.scrollIntoView({ block: "start" });
  }, [startMine, showParticipantEntry]);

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

  async function handleDrop(event: DragEvent<HTMLElement>) {
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    // Dropped text goes to the textarea as usual; only files are read here.
    if (!file) return;
    event.preventDefault();
    if (/\.(txt|vtt|srt)$/i.test(file.name)) handleMineChange(await file.text());
  }

  /* A new session locks the study again; an unlocked facilitator going straight to the results stays unlocked. */
  function startAudit(id: string | undefined, seat: string) {
    startDirectAudit(id, seat);
    if (isBlindCondition && facilitatorUnlocked) setFacilitatorUnlocked(true);
  }

  function handleStartExample(id: string, seat: string) {
    startAudit(id, seat);
    router.push(exampleRoute);
  }

  /** The hero example, guess first. */
  function handleTryRead() {
    startDirectAudit(heroPreset.id, heroFocus);
    router.push("/predict");
  }

  /** The hero example, straight to the shared results. */
  function handleExampleResults() {
    startDirectAudit(heroPreset.id, heroFocus);
    setActiveMirrorLens("group");
    router.push("/mirror");
  }

  /** Own notes, straight to the gaps (or the C0 summary baseline). */
  function handleMineSkip() {
    if (mineBlocked) return;
    if (studyCondition === "C0") {
      startSession();
      router.push("/mirror");
      return;
    }
    startAudit(undefined, focusPerson);
    router.push("/mirror");
  }

  /** Own notes, 30-second guess first. */
  function handleMineCheck() {
    if (mineBlocked) return;
    startSession();
    router.push("/predict");
  }

  function handleParticipantStart() {
    if (parsedTranscript.turns.length === 0 || !focusPerson.trim()) return;
    startSession();
    router.push(studyCondition === "C0" ? "/mirror" : "/predict");
  }

  function goToOwn() {
    ownRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    textareaRef.current?.focus({ preventScroll: true });
  }

  /* ---------- research participant entry (C1 / C2) ---------- */

  if (showParticipantEntry) {
    const ready = parsedTranscript.turns.length > 0 && focusPerson.trim().length > 0;
    const seats: Seat[] = parsedTranscript.speakers.map((sp) => ({
      name: sp.name,
      roleTag: attendeeProfiles.find((p) => isSameName(p.name, sp.name))?.roleTag,
    }));
    return (
      <div className="mm-page" data-ink="plain">
        <div className="mx-auto max-w-[560px] space-y-4 py-8 sm:py-14">
        <section className="mm-shell">
          <div className="mm-core space-y-6 p-6 sm:p-8">
            <div className="space-y-2">
              <h1 id="participant-who" className="mm-t-h1">
                {t("home.research.title")}
              </h1>
              <p className="mm-t-body">{t("home.research.desc")}</p>
            </div>
            <SeatPicker seats={seats} value={focusPerson} onChange={setFocusPerson} labelId="participant-who" />
            {!urlHasPid ? (
              <label className="block max-w-xs space-y-1.5">
                <span className="mm-label">{t("study.pidLabel")}</span>
                <input
                  type="text"
                  value={participantId}
                  onChange={(e) => setParticipantId(e.target.value)}
                  placeholder={t("study.pidPlaceholder")}
                  className="mm-field"
                />
              </label>
            ) : null}
            <Button size="lg" orb disabled={!ready} onClick={handleParticipantStart} className="w-full">
              {t("common.start")}
            </Button>
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="mm-count">
            {t("home.research.meta", {
              hash: transcriptHash,
              turns: parsedTranscript.turns.length,
              speakers: parsedTranscript.speakers.length,
            })}
          </span>
          <button
            type="button"
            onClick={() => setFacilitatorUnlocked(true)}
            className="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-ink-2 hover:text-ink"
          >
            <SlidersIcon className="h-3.5 w-3.5" />
            {t("study.settings")}
          </button>
        </div>
        </div>
      </div>
    );
  }

  /* ---------- regular home ---------- */

  const mineSeats: Seat[] = mineSpeakers.map((sp) => ({
    name: sp.name,
    roleTag: customAttendeeRoles[sp.name]?.roleTag || undefined,
  }));

  /* The three first actions. Drawn once across the seam on wide screens and once
     under the headline on narrow ones; only one of the two is ever displayed. */
  const stageActions = (at: "seam" | "top") => (
    <div className="mm-split-actions" data-at={at}>
      <Button size="lg" variant="secondary" onClick={goToOwn}>
        {t("home.ctaOwn")}
      </Button>
      <Button size="lg" orb onClick={handleTryRead}>
        {t("home.ctaExample")}
      </Button>
      <button
        type="button"
        className="mm-textlink"
        // Across the seam this link stands on the obsidian side; under the headline it is on daylight.
        data-surface={at === "seam" ? "obsidian" : undefined}
        onClick={handleExampleResults}
      >
        {t("home.ctaDirect")}
      </button>
    </div>
  );

  return (
    <div className="mm-home" data-ink={researchOn ? "plain" : undefined}>
      {hasResumableSession && resumeRoute ? (
        <div className="mm-home-resume" role="status">
          {confirmReset ? (
            <>
              <span className="font-bold">{t("home.resetConfirm")}</span>
              <span className="flex gap-1.5">
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    resetSession();
                    setConfirmReset(false);
                  }}
                >
                  {t("home.resetYes")}
                </Button>
              </span>
            </>
          ) : (
            <>
              <span className="min-w-0 font-bold">
                {resumeTitle ? t("home.resume", { title: resumeTitle }) : t("home.resumeGeneric")}
              </span>
              <span className="flex gap-1.5">
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(true)}>
                  {t("home.new")}
                </Button>
                <Button variant="primary" size="sm" onClick={() => router.push(resumeRoute)}>
                  {t("home.continue")}
                </Button>
              </span>
            </>
          )}
        </div>
      ) : null}

      {researchOn ? (
        <div className="mm-home-wrap mm-home-settings">
          <ResearcherSettings defaultOpen={studyCondition !== null} />
        </div>
      ) : null}

      {/* The page itself is the split mirror: daylight for what the team shares,
          obsidian for what only you see. General mode only. */}
      {!researchOn ? (
        <section
          className="mm-split"
          aria-labelledby="home-title"
          data-enter={stageFresh && !stageSettled ? "true" : undefined}
        >
          <div className="mm-split-ground" data-surface="obsidian" aria-hidden="true" />
          <div className="mm-split-inner" data-show={half}>
            <Headline />
            {stageActions("top")}
            <div className="mm-split-switch">
              <Segmented<"group" | "personal">
                label={t("lens.aria")}
                value={half}
                onChange={setHalf}
                options={[
                  { value: "group", label: t("lens.group") },
                  { value: "personal", label: t("lens.personal") },
                ]}
              />
            </div>
            <p className="mm-split-lede" data-side="day">
              {t("home.lede")}
            </p>
            <p className="mm-split-lede" data-side="night" data-surface="obsidian">
              {t("personal.gPrivacy")}
            </p>
            <ShowcaseWindow presetId={heroPreset.id} focus={heroFocus} onTryRead={handleTryRead} />
            {stageActions("seam")}
          </div>
        </section>
      ) : null}

      {!researchOn ? (
        <div className="mm-home-wrap">
          <HowItWorks presetId={heroPreset.id} focus={heroFocus} />
        </div>
      ) : null}

      <div className="mm-home-wrap">
        <ScenarioBento onStart={handleStartExample} plain={researchOn} />
      </div>

      <section
        id="own"
        ref={ownRef}
        className="mm-home-own"
        aria-labelledby="own-title"
      >
        <div className="mm-home-desk">
          <div className="mm-home-own-intro">
            <h2 id="own-title" className="mm-home-h2">
              {t("own.title")}
            </h2>
            <p>{t("own.body")}</p>
            {/* Study sessions keep the page exactly as it was; elsewhere the field's own placeholder shows the shape. */}
            {researchOn ? (
              <p className="mm-home-format" aria-hidden="true">
                <span className="mm-t-ts">{t("home.pastePlaceholder").split(" ")[0]}</span>
                <span>{t("home.pastePlaceholder").split(" ").slice(1).join(" ")}</span>
              </p>
            ) : null}
          </div>

          <div
            className="mm-home-page"
            data-dragging={dragging ? "true" : undefined}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={(e) => void handleDrop(e)}
          >
            <div>
              <div className="mm-home-page-head">
                <label htmlFor="mine-transcript" className="mm-label">
                  {t("home.pasteLabel")}
                </label>
                <label className="mm-btn mm-home-upload" data-variant="secondary" data-size="sm">
                  <UploadIcon className="h-4 w-4" />
                  <span>{t("home.upload")}</span>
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
                ref={textareaRef}
                value={mineTranscript}
                onChange={(e) => handleMineChange(e.target.value)}
                placeholder={t("home.pastePlaceholder")}
                spellCheck={false}
                className="mm-field mm-home-paste score-scroll"
              />
              <p className="mm-count min-h-5 pt-2" aria-live="polite">
                {mineTranscript.trim().length === 0 ? null : mineTurns > 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                    <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                    {t("home.found", { speakers: mineSpeakers.length, turns: mineTurns })}
                    {formatNote ? <span className="font-medium"> · {formatNote}</span> : null}
                  </span>
                ) : (
                  <span className="font-bold text-ink">{t("home.unreadable")}</span>
                )}
              </p>
            </div>

            {studyCondition === null ? (
              <details className="group mm-home-context [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-[0.9375rem] font-bold text-ink">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    {t("own.actual")}
                    {actualMinutes.trim() ? <span className="mm-help">{t("own.actualOn")}</span> : null}
                  </span>
                  <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-2 pb-4">
                  <textarea
                    value={actualMinutes}
                    onChange={(e) => setActualMinutes(e.target.value)}
                    rows={5}
                    placeholder={t("own.actualPh")}
                    aria-label={t("own.actual")}
                    aria-describedby="mine-actual-help"
                    className="mm-field"
                  />
                  <p id="mine-actual-help" className="mm-help">
                    {t("own.actualHelp")}
                  </p>
                </div>
              </details>
            ) : null}

            {mineTurns > 0 ? (
              <div className="space-y-2">
                <p id="mine-who" className="mm-label">
                  {t("own.whoAmI")}
                </p>
                <SeatPicker
                  seats={mineSeats}
                  value={focusPerson}
                  onChange={setFocusPerson}
                  labelId="mine-who"
                  allowOther
                />
              </div>
            ) : null}

            <details className="group mm-home-context [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex h-11 cursor-pointer items-center justify-between gap-3 text-[0.9375rem] font-bold text-ink">
                {t("home.addContext")}
                <ChevronDownIcon className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-4 pb-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="mm-label">{t("home.goal")}</span>
                    <input
                      type="text"
                      value={meetingGoal}
                      onChange={(e) => setMeetingGoal(e.target.value)}
                      className="mm-field"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="mm-label">{t("home.decision")}</span>
                    <input
                      type="text"
                      value={decisionNeeded}
                      onChange={(e) => setDecisionNeeded(e.target.value)}
                      className="mm-field"
                    />
                  </label>
                </div>
                {mineTurns > 0 ? (
                  <div className="space-y-2">
                    <p className="mm-label">{t("home.roles")}</p>
                    <ul className="space-y-2">
                      {mineSpeakers.map((sp) => {
                        const custom = customAttendeeRoles[sp.name];
                        const suggestion = attendeeProfiles.find((p) => isSameName(p.name, sp.name));
                        const isMe = isSameName(sp.name, focusPerson);
                        return (
                          <li
                            key={sp.name}
                            className="grid items-center gap-2 sm:grid-cols-[minmax(0,140px)_minmax(0,1fr)_minmax(0,1.4fr)]"
                          >
                            <span className="flex min-w-0 items-center gap-2 text-[0.9375rem] text-ink">
                              <Avatar
                                name={sp.name}
                                who={isMe ? "me" : "1"}
                                size="sm"
                              />
                              <span className="truncate">{sp.name}</span>
                            </span>
                            <input
                              type="text"
                              aria-label={`${sp.name} · ${t("home.roleTag")}`}
                              value={custom?.roleTag ?? ""}
                              onChange={(e) => {
                                setCustomAttendeeRole(sp.name, {
                                  roleTag: e.target.value,
                                  stake: custom?.stake ?? "",
                                  roleType: custom?.roleType,
                                });
                                if (isMe) setRole(e.target.value);
                              }}
                              placeholder={suggestion?.roleTag || t("home.roleTag")}
                              className="mm-field"
                            />
                            <input
                              type="text"
                              aria-label={`${sp.name} · ${t("home.stake")}`}
                              value={custom?.stake ?? ""}
                              onChange={(e) =>
                                setCustomAttendeeRole(sp.name, {
                                  roleTag: custom?.roleTag ?? "",
                                  stake: e.target.value,
                                  roleType: custom?.roleType,
                                })
                              }
                              placeholder={suggestion?.stake || t("home.stake")}
                              className="mm-field"
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>

            <div className="flex flex-wrap items-center gap-3">
              {studyCondition === "C0" ? (
                <Button disabled={mineBlocked !== null} onClick={handleMineSkip}>
                  {t("home.startC0")}
                </Button>
              ) : isBlindCondition ? (
                <Button disabled={mineBlocked !== null} onClick={handleMineCheck}>
                  {t("common.start")}
                </Button>
              ) : researchOn ? (
                <>
                  <Button disabled={mineBlocked !== null} onClick={handleMineSkip}>
                    {t("own.ctaSkip")}
                  </Button>
                  <Button variant="quiet" disabled={mineBlocked !== null} onClick={handleMineCheck}>
                    {t("own.ctaCheck")}
                  </Button>
                </>
              ) : (
                <>
                  <Button disabled={mineBlocked !== null} onClick={handleMineCheck}>
                    {t("own.ctaCheck")}
                  </Button>
                  <Button variant="quiet" disabled={mineBlocked !== null} onClick={handleMineSkip}>
                    {t("own.ctaSkip")}
                  </Button>
                </>
              )}
              {mineBlocked ? <span className="mm-help">{mineBlocked}</span> : null}
            </div>
          </div>
        </div>
      </section>

      {/* The page ends on its one action. General mode only. */}
      {!researchOn ? (
        <section className="mm-close" data-surface="klein" aria-labelledby="close-title">
          <h2 id="close-title" className="mm-close-h">
            {t("how.end")}
          </h2>
          <div className="mm-close-actions">
            <Button variant="light" size="lg" orb onClick={handleTryRead}>
              {t("home.ctaExample")}
            </Button>
            <Button variant="secondary" size="lg" onClick={goToOwn}>
              {t("home.ctaOwn")}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
