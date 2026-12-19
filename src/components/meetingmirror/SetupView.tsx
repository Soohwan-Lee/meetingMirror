"use client";

import type { ChangeEvent, KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror, type StudyCondition } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { detectTranscriptFormat, normalizeTranscript } from "@/lib/cadence";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { ShowcaseWindow } from "./ShowcaseWindow";
import { ScenarioBento } from "./ScenarioBento";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  DocLineIcon,
  LockIcon,
  RotateCcwIcon,
  SlidersIcon,
  UploadIcon,
} from "./icons";
import { Avatar, Button, Eyebrow, RoleTag, Segmented } from "./primitives";
import { isSameName, whoTone } from "./lib";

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
/* Seat picker — "which one is you?" Horizontal, radio semantics.       */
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
  const roster = seats.map((s) => s.name);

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
                <Avatar name={seat.name} who={selected ? "me" : whoTone(seat.name, roster)} size="sm" />
                <span className="max-w-[140px] truncate">{seat.name}</span>
                {seat.roleTag ? <RoleTag tag={seat.roleTag} /> : null}
                {selected ? <CheckIcon className="h-3.5 w-3.5 text-accent" /> : null}
              </button>
            );
          })}
          {allowOther ? (
            <button
              type="button"
              aria-expanded={showOther}
              onClick={() => setShowOther((v) => !v)}
              className="mm-textlink px-1 text-[13px]"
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
      <summary className="flex h-12 cursor-pointer items-center justify-between gap-3 rounded-[18px] px-5 text-[14px] font-medium text-ink">
        <span className="inline-flex items-center gap-2">
          <SlidersIcon className="h-4 w-4 text-accent" />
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
            className="mm-field font-mono text-sm"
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
    studyCondition,
    isResearchMode,
    participantId,
    setParticipantId,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
    presetId,
    startSession,
    startDirectAudit,
    hasResumableSession,
    resumeRoute,
    resetSession,
  } = useMeetingMirror();

  const startMine = useSyncExternalStore(noopSubscribe, readStartMine, () => false);
  const urlHasPid = useSyncExternalStore(noopSubscribe, readUrlHasPid, () => false);
  const [confirmReset, setConfirmReset] = useState(false);
  const ownRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const researchOn = isResearchMode || studyCondition !== null;
  const isBlindCondition = studyCondition === "C1" || studyCondition === "C2";
  const showParticipantEntry = isBlindCondition && !facilitatorUnlocked;
  const exampleRoute = isBlindCondition ? "/predict" : "/mirror";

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

  function handleStartExample(id: string, seat: string) {
    startDirectAudit(id, seat);
    router.push(exampleRoute);
  }

  /** Own notes, straight to the gaps (or the C0 summary baseline). */
  function handleMineSkip() {
    if (mineBlocked) return;
    if (studyCondition === "C0") {
      startSession();
      router.push("/mirror");
      return;
    }
    startDirectAudit(undefined, focusPerson);
    router.push("/mirror");
  }

  /** Own notes, 30-second read check first. */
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
                  className="mm-field font-mono text-sm"
                />
              </label>
            ) : null}
            <Button size="lg" orb disabled={!ready} onClick={handleParticipantStart} className="w-full">
              {t("common.start")}
            </Button>
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="mm-t-ts">
            {t("home.research.meta", {
              hash: transcriptHash,
              turns: parsedTranscript.turns.length,
              speakers: parsedTranscript.speakers.length,
            })}
          </span>
          <button
            type="button"
            onClick={() => setFacilitatorUnlocked(true)}
            className="inline-flex items-center gap-1.5 rounded-[6px] text-[12px] text-muted hover:text-ink"
          >
            <SlidersIcon className="h-3.5 w-3.5" />
            {t("study.settings")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- regular home ---------- */

  const mineSeats: Seat[] = mineSpeakers.map((sp) => ({
    name: sp.name,
    roleTag: customAttendeeRoles[sp.name]?.roleTag || undefined,
  }));

  return (
    <div className="mx-auto max-w-[1120px] space-y-14 pb-24 sm:space-y-20">
      {hasResumableSession && resumeRoute ? (
        <div className="mm-home-resume mm-surface" role="status">
          {confirmReset ? (
            <>
              <span className="text-[14px] text-ink">{t("home.resetConfirm")}</span>
              <span className="flex gap-1.5">
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="dark"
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
              <span className="flex min-w-0 items-center gap-2 text-[14px] text-ink-2">
                <RotateCcwIcon className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">
                  {resumeTitle ? t("home.resume", { title: resumeTitle }) : t("home.resumeGeneric")}
                </span>
              </span>
              <span className="flex gap-1.5">
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(true)}>
                  {t("home.new")}
                </Button>
                <Button variant="primary" size="sm" orb onClick={() => router.push(resumeRoute)}>
                  {t("home.continue")}
                </Button>
              </span>
            </>
          )}
        </div>
      ) : null}

      {researchOn ? <ResearcherSettings defaultOpen={studyCondition !== null} /> : null}

      {!researchOn ? (
        <section className="mm-home-hero" aria-labelledby="home-title">
          <div className="mm-home-hero-copy">
            <Eyebrow className="mm-rise">{t("home.eyebrow")}</Eyebrow>
            <h1 id="home-title" className="mm-t-display mm-home-h1 mm-rise" style={{ ["--i" as string]: 1 }}>
              <span className="block">{t("home.h1a")}</span>
              <span className="block text-ink-3">{t("home.h1b")}</span>
            </h1>
            <p className="mm-home-lede mm-rise" style={{ ["--i" as string]: 2 }}>
              {t("home.lede")}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mm-rise" style={{ ["--i" as string]: 3 }}>
              <Button size="lg" orb onClick={() => handleStartExample(heroPreset.id, heroFocus)}>
                {t("home.ctaExample")}
              </Button>
              <button type="button" className="mm-textlink text-[15px]" onClick={goToOwn}>
                {t("home.ctaOwn")}
              </button>
            </div>
            <ol className="mm-home-rail mm-rise" style={{ ["--i" as string]: 4 }}>
              {(["home.rail1", "home.rail2", "home.rail3"] as const).map((key, idx) => (
                <li key={key}>
                  <span className="mm-home-rail-num" aria-hidden="true">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ol>
          </div>
          <ShowcaseWindow presetId={heroPreset.id} focus={heroFocus} />
        </section>
      ) : null}

      <ScenarioBento onStart={handleStartExample} />

      <section
        id="own"
        ref={ownRef}
        className="mm-shell scroll-mt-20"
        aria-labelledby="own-title"
      >
        <div className="mm-core mm-home-own-core">
          <div className="mm-home-own-intro">
            <span className="mm-home-own-icon" aria-hidden="true">
              <DocLineIcon className="h-5 w-5" />
            </span>
            <h2 id="own-title" className="mm-t-h2">
              {t("own.title")}
            </h2>
            <p className="mm-t-body">{t("own.body")}</p>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="mine-transcript" className="mm-label">
                  {t("home.pasteLabel")}
                </label>
                <label className="mm-btn cursor-pointer" data-variant="secondary" data-size="sm">
                  <UploadIcon className="h-3.5 w-3.5" />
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
                className="mm-field score-scroll h-48 resize-y font-mono !text-[13px] leading-6"
              />
              <p className="min-h-5 text-[13px]" aria-live="polite">
                {mineTranscript.trim().length === 0 ? null : mineTurns > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-added">
                    <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                    {t("home.found", { speakers: mineSpeakers.length, turns: mineTurns })}
                    {formatNote ? <span className="text-muted"> · {formatNote}</span> : null}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-gap">
                    <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
                    {t("home.unreadable")}
                  </span>
                )}
              </p>
            </div>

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
              <summary className="flex h-11 cursor-pointer items-center justify-between gap-3 text-[14px] text-ink-2">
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
                            <span className="flex min-w-0 items-center gap-2 text-[14px] text-ink">
                              <Avatar
                                name={sp.name}
                                who={isMe ? "me" : whoTone(sp.name, mineSpeakers.map((s) => s.name))}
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
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>

            <div className="flex flex-wrap items-center gap-3">
              {studyCondition === "C0" ? (
                <Button orb disabled={mineBlocked !== null} onClick={handleMineSkip}>
                  {t("home.startC0")}
                </Button>
              ) : isBlindCondition ? (
                <Button orb disabled={mineBlocked !== null} onClick={handleMineCheck}>
                  {t("common.start")}
                </Button>
              ) : (
                <>
                  <Button orb disabled={mineBlocked !== null} onClick={handleMineCheck}>
                    {t("own.ctaCheck")}
                  </Button>
                  <Button
                    variant="secondary"
                    orb={<ArrowRightIcon className="h-4 w-4" />}
                    disabled={mineBlocked !== null}
                    onClick={handleMineSkip}
                  >
                    {t("own.ctaSkip")}
                  </Button>
                </>
              )}
              {mineBlocked ? <span className="mm-help">{mineBlocked}</span> : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
