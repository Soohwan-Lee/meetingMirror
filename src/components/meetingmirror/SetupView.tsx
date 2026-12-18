"use client";

import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror, type StudyCondition } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import { detectTranscriptFormat, normalizeTranscript } from "@/lib/cadence";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetDemoXray, type PresetBriefBundle } from "@/lib/ledger";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { XrayDemo } from "./XrayDemo";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import { QuoteList } from "./SummaryDocument";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  LockIcon,
  RotateCcwIcon,
  SlidersIcon,
  UploadIcon,
} from "./icons";
import { Dialog, PersonAvatar, RoleTag, Segmented } from "./primitives";
import { isSameName, shortMeetingMeta } from "./lib";

const MINE = "mine";

/** Short tab labels per sample meeting (the preset titles are sentences). */
const TAB_KEY: Record<string, MessageKey> = {
  "pilot-direction": "tab.pilot",
  "design-critique": "tab.design",
  "advisor-scope": "tab.advisor",
  "incident-retro": "tab.incident",
};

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
/* Seat chips — "which one is you?" Horizontal, radio semantics.        */
/* ------------------------------------------------------------------ */

type Seat = { name: string; roleTag?: string; seatHint?: string };

function SeatChips({
  seats,
  value,
  onChange,
  labelId,
  describedBy,
  allowOther = false,
}: {
  seats: Seat[];
  value: string;
  onChange: (name: string) => void;
  labelId: string;
  describedBy?: string;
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
        <div role="radiogroup" aria-labelledby={labelId} aria-describedby={describedBy} className="flex flex-wrap gap-2">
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
                className={`inline-flex h-10 items-center gap-2 rounded-[6px] border pl-1.5 pr-2.5 text-[14px] transition-colors ${
                  selected
                    ? "border-ink bg-sheet text-ink shadow-[inset_0_0_0_1px_var(--ink)]"
                    : "border-line-strong bg-sheet text-ink-2 hover:border-stone"
                }`}
              >
                <PersonAvatar name={seat.name} isMe={selected} size="sm" />
                <span className="max-w-[120px] truncate font-medium">{seat.name}</span>
                {seat.roleTag ? <RoleTag tag={seat.roleTag} /> : null}
              </button>
            );
          })}
          {allowOther ? (
            <button type="button" onClick={() => setShowOther((v) => !v)} className="mm-link px-1 text-[13px]">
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
/* 30-second scene skim (examples only, never in C1/C2 participant run) */
/* ------------------------------------------------------------------ */

function SceneSkim({
  bundle,
  focus,
  onClose,
  onStart,
}: {
  bundle: PresetBriefBundle;
  focus: string;
  onClose: () => void;
  onStart: () => void;
}) {
  const { t, lang } = useLang();
  const demo = useMemo(() => getPresetDemoXray(bundle.presetId, lang, focus || undefined), [bundle.presetId, lang, focus]);
  const quotes = demo.crack.quotes;
  const roleTags = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of bundle.attendees) if (a.roleTag?.trim()) map[a.name] = a.roleTag;
    return map;
  }, [bundle.attendees]);
  const [lit, setLit] = useState<string | null>(null);
  const litIds = lit ? [lit] : quotes.map((q) => q.turnId);
  return (
    <Dialog
      title={bundle.brief.title}
      labelledBy="scene-skim-title"
      onClose={onClose}
      footer={
        <button type="button" onClick={onStart} className="mm-cta">
          {t("home.startAsPlain", { name: focus })}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      }
    >
      <div className="space-y-4">
        <p className="text-[15px] font-medium leading-6 text-ink">{bundle.brief.hookLine}</p>
        <MeetingScoreTimeline
          density="thin"
          turns={bundle.sampleTurns}
          focusPerson={focus}
          roleTags={roleTags}
          litTurnIds={litIds}
          onTurnHover={setLit}
          onTurnClick={(turn) => setLit(turn.id)}
        />
        <div onMouseLeave={() => setLit(null)}>
          <QuoteList
            items={quotes}
            anchor={lit ? { turnIds: [lit] } : null}
            onAnchor={(next) => setLit(next?.turnIds[0] ?? null)}
          />
        </div>
        {bundle.brief.sceneSynopsis.length > 0 ? (
          <ol className="space-y-1 border-t border-line pt-3 text-[14px] leading-6 text-ink-2">
            {bundle.brief.sceneSynopsis.slice(0, 3).map((line, idx) => (
              <li key={idx} className="grid grid-cols-[20px_minmax(0,1fr)]">
                <span className="tabular-nums text-stone">{idx + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </Dialog>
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
    studyCondition === "C0" ? "study.c0Desc" : studyCondition === "C1" ? "study.c1Desc" : studyCondition === "C2" ? "study.c2Desc" : null;

  return (
    <details open={defaultOpen} className="group mm-card [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex h-12 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-4 text-[14px] font-medium text-ink">
        <span className="inline-flex items-center gap-2">
          <SlidersIcon className="h-4 w-4 text-pencil" />
          {t("study.drawerTitle")}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-stone transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-5 border-t border-line px-4 py-5">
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
            className="mm-field font-mono text-sm"
          />
        </label>
        <TeamPacketPanel compact />
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {isBlindCondition && facilitatorUnlocked ? (
            <button type="button" onClick={() => setFacilitatorUnlocked(false)} className="mm-cta-ghost !min-h-9 !text-[13px]">
              <LockIcon className="h-3.5 w-3.5" />
              {t("study.lock")}
            </button>
          ) : null}
          {studyCondition !== null ? (
            <button type="button" onClick={() => setStudyCondition(null)} className="mm-cta-ghost !min-h-9 !text-[13px]">
              {t("study.exit")}
            </button>
          ) : null}
        </div>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1 — Home                                                        */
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
  const [tabChoice, setTabChoice] = useState<string | null>(null);
  const tab = tabChoice ?? (startMine ? MINE : TRANSCRIPT_PRESETS[0].id);
  const [lastPresetTab, setLastPresetTab] = useState<string>(TRANSCRIPT_PRESETS[0].id);
  function chooseTab(id: string) {
    setTabChoice(id);
    if (id !== MINE) setLastPresetTab(id);
  }
  const [confirmReset, setConfirmReset] = useState(false);
  const [pickedByPreset, setPickedByPreset] = useState<Record<string, string>>({});
  const [skimId, setSkimId] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const researchOn = isResearchMode || studyCondition !== null;
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";
  const showParticipantEntry = isBlindCondition && !facilitatorUnlocked;
  const allowSkim = !showParticipantEntry;
  const nextRoute = studyCondition === "C0" ? "/mirror" : "/predict";

  const bundles = useMemo(
    () => TRANSCRIPT_PRESETS.map((preset) => getPresetBriefBundle(preset.id, lang)),
    [lang],
  );
  const tabIds = [...bundles.map((b) => b.presetId), MINE];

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

  const mineBlocked =
    mineTurns === 0 ? t("home.blockedTranscript") : !focusPerson.trim() ? t("home.blockedMe") : null;

  const resumeTitle = useMemo(() => {
    const preset = TRANSCRIPT_PRESETS.find((p) => p.id === presetId);
    if (!preset || !holdsSampleText) return null;
    return TAB_KEY[preset.id] ? t(TAB_KEY[preset.id]) : lang === "ko" ? preset.labelKo : preset.labelEn;
  }, [presetId, holdsSampleText, lang, t]);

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

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (idx + 1) % tabIds.length;
    else if (event.key === "ArrowLeft") next = (idx - 1 + tabIds.length) % tabIds.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabIds.length - 1;
    if (next === null) return;
    event.preventDefault();
    chooseTab(tabIds[next]);
    tabRefs.current[next]?.focus();
  }

  /* ---------- research participant entry (C1 / C2) ---------- */

  if (showParticipantEntry) {
    const ready = parsedTranscript.turns.length > 0 && focusPerson.trim().length > 0;
    const seats: Seat[] = parsedTranscript.speakers.map((sp) => ({
      name: sp.name,
      roleTag: attendeeProfiles.find((p) => isSameName(p.name, sp.name))?.roleTag,
    }));
    return (
      <div className="mx-auto max-w-[560px] space-y-4 py-8 sm:py-14">
        <section className="mm-card space-y-6 p-6 sm:p-8">
          <div className="space-y-2">
            <h1 id="participant-who" className="mm-t-display !text-[26px]">
              {t("home.research.title")}
            </h1>
            <p className="mm-t-body">{t("home.research.desc")}</p>
          </div>
          <SeatChips seats={seats} value={focusPerson} onChange={setFocusPerson} labelId="participant-who" />
          {!urlHasPid ? (
            <label className="block max-w-xs space-y-1.5">
              <span className="mm-label">{t("study.pidLabel")}</span>
              <input
                type="text"
                value={participantId}
                onChange={(e) => setParticipantId(e.target.value)}
                placeholder={t("study.pidPlaceholder")}
                className="mm-field font-mono text-sm"
              />
            </label>
          ) : null}
          <button type="button" disabled={!ready} onClick={handleParticipantStart} className="mm-cta w-full">
            {t("common.start")}
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-stone">
          <span className="font-mono tabular-nums">
            {t("home.research.meta", {
              hash: transcriptHash,
              turns: parsedTranscript.turns.length,
              speakers: parsedTranscript.speakers.length,
            })}
          </span>
          <button
            type="button"
            onClick={() => setFacilitatorUnlocked(true)}
            className="inline-flex items-center gap-1.5 rounded-[4px] hover:text-ink"
          >
            <SlidersIcon className="h-3.5 w-3.5" />
            {t("study.settings")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- regular home ---------- */

  const activeBundle = bundles.find((b) => b.presetId === tab) ?? null;
  const picked = activeBundle ? (pickedByPreset[activeBundle.presetId] ?? activeBundle.defaultFocus) : "";
  const skimBundle = skimId ? bundles.find((b) => b.presetId === skimId) ?? null : null;
  const demoPresetId = activeBundle?.presetId ?? lastPresetTab;
  const demoBundle = bundles.find((b) => b.presetId === demoPresetId) ?? null;
  const demoFocus = demoBundle ? (pickedByPreset[demoBundle.presetId] ?? demoBundle.defaultFocus) : undefined;
  const pickedSeat = activeBundle?.attendees.find((a) => isSameName(a.name, picked)) ?? null;

  return (
    <div className="mx-auto max-w-[1040px] space-y-10 pb-20 sm:space-y-12">
      {hasResumableSession && resumeRoute ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[8px] border border-line bg-sheet py-1 pl-4 pr-1.5 text-[14px]">
          {confirmReset ? (
            <>
              <span className="text-ink">{t("home.resetConfirm")}</span>
              <span className="flex gap-1">
                <button type="button" onClick={() => setConfirmReset(false)} className="mm-cta-ghost !min-h-8 !px-3 !text-[13px]">
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetSession();
                    setConfirmReset(false);
                  }}
                  className="mm-cta !min-h-8 !border-brick !bg-brick !px-3 !text-[13px]"
                >
                  {t("home.resetYes")}
                </button>
              </span>
            </>
          ) : (
            <>
              <span className="flex min-w-0 items-center gap-2 text-ink-2">
                <RotateCcwIcon className="h-4 w-4 shrink-0 text-stone" />
                <span className="truncate">
                  {resumeTitle ? t("home.resume", { title: resumeTitle }) : t("home.resumeGeneric")}
                </span>
              </span>
              <span className="flex gap-1">
                <button type="button" onClick={() => setConfirmReset(true)} className="mm-cta-ghost !min-h-8 !px-3 !text-[13px]">
                  {t("home.new")}
                </button>
                <button type="button" onClick={() => router.push(resumeRoute)} className="mm-cta !min-h-8 !px-3 !text-[13px]">
                  {t("home.continue")}
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              </span>
            </>
          )}
        </div>
      ) : null}

      {researchOn ? <ResearcherSettings defaultOpen={studyCondition !== null} /> : null}

      {!researchOn ? (
        <section className="grid items-center gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-14 lg:pt-10">
          <div className="space-y-5">
            <h1 className="font-display text-[34px] font-semibold leading-[1.18] tracking-[-0.03em] text-ink sm:text-[44px]">
              {t("home.h1a")}
              <br />
              <span className="text-graphite">{t("home.h1b")}</span>
            </h1>
            <p className="max-w-[460px] text-[16px] leading-7 text-ink-2">{t("home.lede")}</p>
            <ol className="mm-flow-steps" aria-label={t("home.flowAria")}>
              {(["home.flow1", "home.flow2", "home.flow3"] as const).map((key, idx) => (
                <li key={key} className="mm-flow-step">
                  <span className="mm-flow-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ol>
          </div>
          <XrayDemo presetId={demoPresetId} focus={demoFocus} />
        </section>
      ) : null}

      <section className="space-y-5" aria-labelledby="try-heading">
        <h2 id="try-heading" className="text-[20px] font-semibold tracking-[-0.01em] text-ink">
          {t("home.tryHeading")}
        </h2>
        <div
          role="tablist"
          aria-label={t("home.tabsAria")}
          className="score-scroll -mx-4 flex items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-4 sm:mx-0 sm:px-0"
        >
          {tabIds.map((id, idx) => {
            const active = tab === id;
            const preset = TRANSCRIPT_PRESETS.find((p) => p.id === id);
            const label = preset
              ? TAB_KEY[id]
                ? t(TAB_KEY[id])
                : lang === "ko"
                  ? preset.labelKo
                  : preset.labelEn
              : t("home.tabMine");
            return (
              <span key={id} className="flex shrink-0 items-end">
                {id === MINE ? <span aria-hidden="true" className="mx-2 mb-3 h-4 w-px bg-line-strong" /> : null}
                <button
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`start-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="start-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => chooseTab(id)}
                  onKeyDown={(e) => handleTabKey(e, idx)}
                  className={`-mb-px h-11 whitespace-nowrap border-b-2 px-3 text-[14px] transition-colors ${
                    active ? "border-ink font-semibold text-ink" : "border-transparent text-graphite hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              </span>
            );
          })}
        </div>

        <div id="start-panel" role="tabpanel" aria-labelledby={`start-tab-${tab}`}>
          {activeBundle ? (
            <div className="space-y-5">
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[16px] font-medium leading-6 text-ink">{activeBundle.brief.hookLine}</span>
                <span className="mm-t-meta">{shortMeetingMeta(activeBundle.brief)}</span>
              </p>
              <p id="seat-label" className="text-[15px] font-semibold text-ink">
                {t("home.whoAreYou")}
              </p>
              <SeatChips
                seats={activeBundle.attendees.map((a) => ({ name: a.name, roleTag: a.roleTag, seatHint: a.seatHint }))}
                value={picked}
                onChange={(name) => setPickedByPreset((cur) => ({ ...cur, [activeBundle.presetId]: name }))}
                labelId="seat-label"
                describedBy="seat-hint"
              />
              <p id="seat-hint" className="-mt-2 min-h-5 text-[13px] leading-5 text-graphite" aria-live="polite">
                {pickedSeat?.seatHint ?? ""}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => handleStartExample(activeBundle.presetId, picked)}
                  className="mm-cta"
                >
                  {pickedSeat?.roleTag
                    ? t("home.startAsRole", { name: picked, role: pickedSeat.roleTag })
                    : t("home.startAsPlain", { name: picked })}
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
                {allowSkim ? (
                  <button
                    type="button"
                    onClick={() => {
                      recordExampleSkimOpened();
                      setSkimId(activeBundle.presetId);
                    }}
                    className="mm-link text-[14px]"
                  >
                    {t("home.skim")}
                  </button>
                ) : null}
              </div>
              {allowSkim ? <p className="-mt-2 text-[13px] text-stone">{t("home.skimNote")}</p> : null}
            </div>
          ) : (
            <MinePanel
              mineTranscript={mineTranscript}
              onChange={handleMineChange}
              onUpload={handleFileUpload}
              mineTurns={mineTurns}
              speakerCount={mineSpeakers.length}
              formatNote={normalizedMeta && normalizedMeta.cueCount > 0 ? t(`home.format.${detectedFormat as "zoom-vtt"}`) : null}
              seats={mineSpeakers.map((sp) => ({
                name: sp.name,
                roleTag: customAttendeeRoles[sp.name]?.roleTag || undefined,
              }))}
              focusPerson={focusPerson}
              setFocusPerson={setFocusPerson}
              meetingGoal={meetingGoal}
              setMeetingGoal={setMeetingGoal}
              decisionNeeded={decisionNeeded}
              setDecisionNeeded={setDecisionNeeded}
              renderRoles={() =>
                mineSpeakers.map((sp) => {
                  const custom = customAttendeeRoles[sp.name];
                  const suggestion = attendeeProfiles.find((p) => isSameName(p.name, sp.name));
                  const isMe = isSameName(sp.name, focusPerson);
                  return (
                    <li
                      key={sp.name}
                      className="grid items-center gap-2 sm:grid-cols-[minmax(0,140px)_minmax(0,1fr)_minmax(0,1.4fr)]"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[14px] text-ink">
                        <PersonAvatar name={sp.name} isMe={isMe} size="sm" />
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
                        className="mm-field !min-h-9 !text-[14px]"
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
                        className="mm-field !min-h-9 !text-[14px]"
                      />
                    </li>
                  );
                })
              }
              blocked={mineBlocked}
              ctaLabel={studyCondition === "C0" ? t("home.startC0") : t("common.start")}
              onStart={handleStartMine}
            />
          )}
        </div>
      </section>

      {skimBundle ? (
        <SceneSkim
          bundle={skimBundle}
          focus={pickedByPreset[skimBundle.presetId] ?? skimBundle.defaultFocus}
          onClose={() => setSkimId(null)}
          onStart={() => {
            const name = pickedByPreset[skimBundle.presetId] ?? skimBundle.defaultFocus;
            setSkimId(null);
            handleStartExample(skimBundle.presetId, name);
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* "My notes" tab                                                       */
/* ------------------------------------------------------------------ */

function MinePanel(props: {
  mineTranscript: string;
  onChange: (v: string) => void;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  mineTurns: number;
  speakerCount: number;
  formatNote: string | null;
  seats: Seat[];
  focusPerson: string;
  setFocusPerson: (v: string) => void;
  meetingGoal: string;
  setMeetingGoal: (v: string) => void;
  decisionNeeded: string;
  setDecisionNeeded: (v: string) => void;
  renderRoles: () => ReactNode;
  blocked: string | null;
  ctaLabel: string;
  onStart: () => void;
}) {
  const { t } = useLang();
  const {
    mineTranscript,
    onChange,
    onUpload,
    mineTurns,
    speakerCount,
    formatNote,
    seats,
    focusPerson,
    setFocusPerson,
  } = props;

  return (
    <div className="max-w-[760px] space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="mine-transcript" className="mm-label">
            {t("home.pasteLabel")}
          </label>
          <label className="mm-cta-ghost !min-h-8 cursor-pointer !px-3 !text-[13px]">
            <UploadIcon className="h-3.5 w-3.5" />
            {t("home.upload")}
            <input type="file" accept=".txt,.vtt,.srt,text/plain,text/vtt" className="sr-only" onChange={onUpload} />
          </label>
        </div>
        <textarea
          id="mine-transcript"
          value={mineTranscript}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("home.pastePlaceholder")}
          className="mm-field score-scroll h-52 resize-y font-mono !text-[13px] leading-6"
        />
        <p className="min-h-5 text-[13px]">
          {mineTranscript.trim().length === 0 ? null : mineTurns > 0 ? (
            <span className="text-forest">
              {t("home.found", { speakers: speakerCount, turns: mineTurns })}
              {formatNote ? <span className="text-graphite"> · {formatNote}</span> : null}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-ochre">
              <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
              {t("home.unreadable")}
            </span>
          )}
        </p>
      </div>

      {mineTurns > 0 ? (
        <div className="space-y-2">
          <p id="mine-who" className="mm-label">
            {t("home.whoAreYou")}
          </p>
          <SeatChips seats={seats} value={focusPerson} onChange={setFocusPerson} labelId="mine-who" allowOther />
        </div>
      ) : null}

      <details className="group border-y border-line [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex h-12 cursor-pointer items-center justify-between gap-3 text-[14px] text-ink">
          {t("home.addContext")}
          <ChevronDownIcon className="h-4 w-4 text-stone transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-4 pb-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="mm-label">{t("home.goal")}</span>
              <input
                type="text"
                value={props.meetingGoal}
                onChange={(e) => props.setMeetingGoal(e.target.value)}
                className="mm-field"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="mm-label">{t("home.decision")}</span>
              <input
                type="text"
                value={props.decisionNeeded}
                onChange={(e) => props.setDecisionNeeded(e.target.value)}
                className="mm-field"
              />
            </label>
          </div>
          {mineTurns > 0 ? (
            <div className="space-y-2">
              <p className="mm-label">{t("home.roles")}</p>
              <ul className="space-y-2">{props.renderRoles()}</ul>
            </div>
          ) : null}
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={props.blocked !== null} onClick={props.onStart} className="mm-cta">
          {props.ctaLabel}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
        {props.blocked ? <span className="mm-help">{props.blocked}</span> : null}
      </div>
    </div>
  );
}
