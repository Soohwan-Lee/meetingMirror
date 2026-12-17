"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useMeetingMirror,
  type LikertValue,
  type ModeProbeRating,
} from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import { getTurnsForMoment, type TranscriptTurn } from "@/lib/transcript";
import {
  extractCitationTimestamps,
  isLowEffortRationale,
  stripCitationTokens,
  type MomentStance,
} from "@/lib/meetingmirror";
import {
  getHotspotCounts,
  isHotspotRevisit,
  isHotspotSplit,
  type DivergenceType,
  type MediationMode,
  type ReactionFeel,
} from "@/lib/rashomon";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { InteractionDynamicsPanel, StanceDot } from "./primitives";
import { getInitials, getSpeakerTone, SIGNAL_LABEL_KEY } from "./lib";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CarryIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CitationIcon,
  CutoffIcon,
  EyeIcon,
  NoteIcon,
  PinIcon,
  PrismIcon,
  QuoteIcon,
  RefreshIcon,
  ShieldIcon,
  UsersIcon,
  XIcon,
} from "./icons";

const DIV_TYPE_KEY: Record<DivergenceType, MessageKey> = {
  "false-consensus": "mirror.divType.false-consensus",
  "silent-dissent": "mirror.divType.silent-dissent",
  "salience-split": "mirror.divType.salience-split",
  "aligned-anchor": "mirror.divType.aligned-anchor",
};

const LIKERT_VALUES: readonly LikertValue[] = [1, 2, 3, 4, 5, 6, 7];
const MODE_PROBE_KEYS = ["W1", "W2", "W3"] as const;

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function removeCitationToken(text: string, ts: string): string {
  const re = new RegExp(`\\[${escapeRegExp(ts)}\\]`, "g");
  return text
    .replace(re, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim();
}

function insertCitationToken(
  text: string,
  ts: string,
  cursor?: { start: number; end: number } | null,
): string {
  const token = `[${ts}]`;
  if (!text) return `${token} `;
  if (
    cursor &&
    cursor.start >= 0 &&
    cursor.start <= text.length &&
    cursor.end >= cursor.start &&
    cursor.end <= text.length
  ) {
    const before = text.slice(0, cursor.start);
    const after = text.slice(cursor.end);
    const needSpaceBefore = before.length > 0 && !/\s$/.test(before);
    const needSpaceAfter = after.length === 0 || !/^\s/.test(after);
    return `${before}${needSpaceBefore ? " " : ""}${token}${needSpaceAfter ? " " : ""}${after}`;
  }
  const trailingSpace = /\s$/.test(text) ? "" : " ";
  return `${text}${trailingSpace}${token} `;
}

function ReactionShapeDot({ feel }: { feel: ReactionFeel }) {
  if (feel === "aligned") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400"
      />
    );
  }
  if (feel === "unresolved") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-orange-500"
      />
    );
  }
  if (feel === "cutoff") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 shrink-0 rotate-45 rounded-[1.5px] bg-orange-500"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block h-0.5 w-2.5 shrink-0 rounded-full bg-zinc-500"
    />
  );
}

function ModeProbeBody({
  mediationMode,
  rating,
  onSelect,
  lockedIndexLabel,
  isTargetMismatch = false,
  onJumpToTarget,
}: {
  mediationMode: MediationMode;
  rating: ModeProbeRating;
  onSelect: (key: "W1" | "W2" | "W3", value: LikertValue) => void;
  lockedIndexLabel?: string;
  isTargetMismatch?: boolean;
  onJumpToTarget?: () => void;
}) {
  const { t } = useLang();
  const itemRefs = useRef<Record<string, Array<HTMLButtonElement | null>>>({});
  const modeLabel =
    mediationMode === "mediated"
      ? t("mediation.mediatedBtn")
      : t("mediation.rawBtn");
  const unansweredCount = MODE_PROBE_KEYS.filter(
    (k) => rating[k] === null,
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="mm-eyebrow text-sky-300">
          {t("probe.modeTitle", { mode: modeLabel })}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-zinc-400">
          {unansweredCount > 0
            ? t("probe.unanswered", { n: unansweredCount })
            : "3/3"}
        </span>
      </div>

      {isTargetMismatch && lockedIndexLabel ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-5 text-amber-100"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              {t("probe.targetLockedHint", { index: lockedIndexLabel })}
            </span>
          </div>
          {onJumpToTarget ? (
            <button
              type="button"
              onClick={onJumpToTarget}
              className="mm-focus inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] border border-amber-400/50 bg-[#0D1016] px-2.5 text-[11px] font-semibold text-amber-200 transition hover:border-amber-300 hover:text-white max-md:h-9"
            >
              <span>{t("probe.jumpTarget", { index: lockedIndexLabel })}</span>
              <ArrowRightIcon className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        className={`grid gap-4 lg:grid-cols-3 ${
          isTargetMismatch ? "opacity-55" : ""
        }`}
      >
        {MODE_PROBE_KEYS.map((itemKey) => {
          const labelId = `mm-mode-probe-${mediationMode}-${itemKey}`;
          const selectedVal = rating[itemKey];
          return (
            <div
              key={itemKey}
              className="flex flex-col justify-between rounded-[8px] border border-white/[0.07] bg-[#0D1016] p-3.5"
            >
              <p
                id={labelId}
                className="text-xs leading-5 text-zinc-200"
              >
                <span className="mr-1.5 font-mono text-[10px] font-semibold text-sky-300">
                  {itemKey}
                </span>
                {t(`probe.${itemKey}` as MessageKey)}
              </p>

              <div className="mt-3">
                <div
                  role="radiogroup"
                  aria-labelledby={labelId}
                  className="grid grid-cols-7 gap-1"
                >
                  {LIKERT_VALUES.map((val, idx) => {
                    const isSelected = selectedVal === val;
                    return (
                      <button
                        key={val}
                        ref={(el) => {
                          if (!itemRefs.current[itemKey]) {
                            itemRefs.current[itemKey] = [];
                          }
                          itemRefs.current[itemKey][idx] = el;
                        }}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isTargetMismatch}
                        onClick={() => {
                          if (!isTargetMismatch) onSelect(itemKey, val);
                        }}
                        onKeyDown={(e) => {
                          if (isTargetMismatch) return;
                          if (
                            e.key === "ArrowRight" ||
                            e.key === "ArrowDown"
                          ) {
                            e.preventDefault();
                            const nextIdx = (idx + 1) % LIKERT_VALUES.length;
                            onSelect(itemKey, LIKERT_VALUES[nextIdx]);
                            itemRefs.current[itemKey]?.[nextIdx]?.focus();
                          } else if (
                            e.key === "ArrowLeft" ||
                            e.key === "ArrowUp"
                          ) {
                            e.preventDefault();
                            const prevIdx =
                              (idx - 1 + LIKERT_VALUES.length) %
                              LIKERT_VALUES.length;
                            onSelect(itemKey, LIKERT_VALUES[prevIdx]);
                            itemRefs.current[itemKey]?.[prevIdx]?.focus();
                          }
                        }}
                        className={`mm-focus-recall h-9 rounded-[6px] border font-mono text-xs tabular-nums transition disabled:cursor-not-allowed ${
                          isSelected
                            ? "border-sky-400 bg-sky-500/20 font-semibold text-[#F4F5F7]"
                            : "border-white/[0.08] bg-[#0B0D12] text-zinc-300 hover:border-white/25"
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-400">
                  <span>{t("probe.low")}</span>
                  <span>{t("probe.high")}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MirrorView() {
  const router = useRouter();
  const { t, lang } = useLang();
  const {
    parsedTranscript,
    prediction,
    analysis,
    calibration,
    hasStartedSession,
    isAnalyzing,
    mirrorMode,
    mediationMode,
    setMediationMode,
    rawRevealConsented,
    setRawRevealConsented,
    studyCondition,
    participantId,
    facilitatorUnlocked,
    validTeamPackets,
    expectedPeerCount,
    isMediating,
    refreshMediation,
    recordContestedBlocked,
    recordKeyboardScrubUsed,
    rashomonPack,
    rashomonSummary,
    setActiveMomentId,
    activeMoment,
    activeTurnId,
    setActiveTurnId,
    reflections,
    updateReflection,
    selfFlaggedNotes,
    setSelfFlaggedNote,
    pinJots,
    carriedBridges,
    toggleCarriedBridge,
    withinModeProbe,
    setWithinModeProbeItem,
    setUiFlag,
    isRefining,
    refineMoment,
  } = useMeetingMirror();

  const [layerFilter, setLayerFilter] = useState<
    "both" | "predict" | "evidence"
  >("both");
  const [selectedSelfTurnId, setSelectedSelfTurnId] = useState<string | null>(
    null,
  );
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    null,
  );
  const [showPacketPanel, setShowPacketPanel] = useState(false);
  const [pendingRawConsent, setPendingRawConsent] = useState(false);
  const [antiCollusionFlash, setAntiCollusionFlash] = useState(false);

  const c2ScopeKey = `${studyCondition ?? "free"}:${participantId.trim()}`;
  const [c2PreviewBypass, setC2PreviewBypass] = useState(false);
  const [prevC2ScopeKey, setPrevC2ScopeKey] = useState(c2ScopeKey);
  if (prevC2ScopeKey !== c2ScopeKey) {
    setPrevC2ScopeKey(c2ScopeKey);
    if (c2PreviewBypass) {
      setC2PreviewBypass(false);
    }
  }

  const contextTextareaRef = useRef<HTMLTextAreaElement>(null);
  const lastCursorRef = useRef<{
    momentId: string;
    start: number;
    end: number;
  } | null>(null);
  const mediationSwitchRef = useRef<HTMLDivElement>(null);
  const scoreContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!analysis && !isAnalyzing && !hasStartedSession) {
      router.replace("/");
    }
  }, [analysis, isAnalyzing, hasStartedSession, router]);

  const speakerIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    const order: string[] = [];
    for (const turn of parsedTranscript.turns) {
      if (!order.includes(turn.speaker)) order.push(turn.speaker);
    }
    const focusName = analysis?.focusPerson ?? "";
    const focusIdx = order.findIndex((s) => isSameName(s, focusName));
    if (focusIdx > 0) {
      const [focus] = order.splice(focusIdx, 1);
      order.unshift(focus);
    }
    order.forEach((s, idx) => map.set(s, idx));
    return map;
  }, [parsedTranscript.turns, analysis?.focusPerson]);

  const turnById = useMemo(() => {
    const map = new Map<string, TranscriptTurn>();
    for (const tr of parsedTranscript.turns) {
      map.set(tr.id, tr);
    }
    return map;
  }, [parsedTranscript.turns]);

  const activeHotspot = useMemo(() => {
    if (mirrorMode !== "rashomon" || rashomonPack.hotspots.length === 0) {
      return null;
    }
    if (selectedHotspotId) {
      const explicit = rashomonPack.hotspots.find(
        (h) => h.id === selectedHotspotId,
      );
      if (explicit) return explicit;
    }
    if (activeMoment) {
      const linked = rashomonPack.hotspots.find(
        (h) => h.linkedMomentId === activeMoment.id,
      );
      if (linked) return linked;
    }
    return rashomonPack.hotspots[0] ?? null;
  }, [mirrorMode, rashomonPack.hotspots, selectedHotspotId, activeMoment]);

  const activeHotspotIndex = useMemo(() => {
    if (!activeHotspot) return 0;
    return Math.max(
      0,
      rashomonPack.hotspots.findIndex((h) => h.id === activeHotspot.id),
    );
  }, [activeHotspot, rashomonPack.hotspots]);

  const activeMomentIndex = useMemo(() => {
    if (!analysis || !activeMoment) return 0;
    return Math.max(
      0,
      analysis.moments.findIndex((m) => m.id === activeMoment.id),
    );
  }, [analysis, activeMoment]);

  const activeThreadTurns = useMemo(() => {
    if (mirrorMode === "rashomon" && activeHotspot) {
      return getTurnsForMoment(
        parsedTranscript.turns,
        activeHotspot.turnIds,
        activeHotspot.timestampStart,
        activeHotspot.timestampEnd,
      );
    }
    if (!activeMoment) return [];
    return getTurnsForMoment(
      parsedTranscript.turns,
      activeMoment.turnIds,
      activeMoment.timestampStart,
      activeMoment.timestampEnd,
    );
  }, [mirrorMode, activeHotspot, parsedTranscript.turns, activeMoment]);

  const threadTurnByTimestamp = useMemo(() => {
    const map = new Map<string, TranscriptTurn>();
    for (const tr of activeThreadTurns) {
      if (!map.has(tr.timestamp)) {
        map.set(tr.timestamp, tr);
      }
    }
    return map;
  }, [activeThreadTurns]);

  const selfTurnThread = useMemo(() => {
    if (!selectedSelfTurnId) return [];
    const idx = parsedTranscript.turns.findIndex(
      (tr) => tr.id === selectedSelfTurnId,
    );
    if (idx < 0) return [];
    const start = Math.max(0, idx - 1);
    const end = Math.min(parsedTranscript.turns.length - 1, idx + 1);
    return parsedTranscript.turns.slice(start, end + 1);
  }, [parsedTranscript.turns, selectedSelfTurnId]);

  if (!analysis || !calibration) {
    if (isAnalyzing || hasStartedSession) {
      return (
        <div className="mx-auto max-w-lg py-16">
          <div className="obsidian-panel space-y-3 rounded-[12px] p-8 text-center">
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-sky-400/35 bg-sky-500/15">
              <RefreshIcon className="h-4 w-4 animate-spin text-sky-300" />
            </div>
            <p className="font-display text-lg font-bold text-[#F4F5F7]">
              {studyCondition === "C0"
                ? t("study.c0Loading")
                : t("predict.waiting")}
            </p>
            <p className="font-mono text-xs text-zinc-400">
              {parsedTranscript.turns.length}T ·{" "}
              {parsedTranscript.speakers.length}P
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  // Condition C0: Single AI Summary Baseline (preserved structure; tokens, .mm-focus, >=10px typography polish only)
  if (studyCondition === "C0") {
    const c0ThreadTurns = activeMoment
      ? getTurnsForMoment(
          parsedTranscript.turns,
          activeMoment.turnIds,
          activeMoment.timestampStart,
          activeMoment.timestampEnd,
        )
      : [];
    const c0Note = activeMoment
      ? reflections[activeMoment.id]?.context ?? ""
      : "";

    return (
      <div className="space-y-6">
        {/* C0 Header */}
        <section className="obsidian-panel flex flex-wrap items-end justify-between gap-4 rounded-[10px] p-5">
          <div className="space-y-1">
            <p className="mm-eyebrow text-sky-300">
              STUDY · C0 BASELINE
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7]">
              {t("study.c0Heading")}
            </h1>
            <p className="text-xs leading-5 text-zinc-400">
              {t("study.c0DescBanner")}
            </p>
          </div>
          <p className="font-mono text-xs text-zinc-400">
            {analysis.meetingTitle} · {analysis.focusPerson}
          </p>
        </section>

        {/* Expanded Single AI Summary (OneLineMirror) */}
        <section className="obsidian-panel overflow-hidden rounded-[12px]">
          <div className="border-b border-white/[0.08] bg-[#0D1016] px-5 py-4">
            <p className="mm-eyebrow text-zinc-400">
              {t("mirror.tradeoffToggle")}
            </p>
            <p className="font-display mt-1.5 text-lg font-semibold text-[#F4F5F7]">
              {analysis.oneLineMirror.tradeoffSummary}
            </p>
          </div>
          <div className="grid divide-y divide-white/[0.08] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-4">
              <p className="text-xs font-semibold text-emerald-300">
                {t("mirror.strengthLabel")}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-zinc-300">
                {analysis.oneLineMirror.strengthSide}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-orange-300">
                {t("mirror.costLabel")}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-zinc-300">
                {analysis.oneLineMirror.costSide}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-zinc-200">
                {t("mirror.gapVoice")}: {analysis.constrainedVoice.speaker}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-zinc-400">
                {analysis.constrainedVoice.evidence}
              </p>
            </div>
          </div>
        </section>

        {/* Moments Selector + Thread */}
        {activeMoment ? (
          <section className="obsidian-panel space-y-5 rounded-[12px] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div>
                <p className="mm-eyebrow text-zinc-400">
                  {t(SIGNAL_LABEL_KEY[activeMoment.signalType])} ·{" "}
                  {activeMoment.timestampStart}–{activeMoment.timestampEnd}
                </p>
                <h2 className="font-display mt-1 text-lg font-bold text-[#F4F5F7]">
                  {activeMoment.title}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {analysis.moments.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMomentId(m.id)}
                    className={`mm-focus tabular-nums rounded-[6px] border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                      activeMoment.id === m.id
                        ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D]"
                        : "border-white/[0.1] bg-[#0D1016] text-zinc-300 hover:border-white/30"
                    }`}
                  >
                    #{idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.25fr_0.95fr]">
              <div className="space-y-3">
                <p className="mm-eyebrow text-zinc-400">
                  {t("inspector.threadTitle")}
                </p>
                <div className="space-y-2">
                  {c0ThreadTurns.map((turn) => {
                    const isFocus = isSameName(
                      turn.speaker,
                      analysis.focusPerson,
                    );
                    const spIdx = speakerIndexMap.get(turn.speaker) ?? 0;
                    const tone = getSpeakerTone(spIdx, isFocus);
                    return (
                      <div
                        key={turn.id}
                        className="rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3.5 py-3"
                      >
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                          >
                            {getInitials(turn.speaker)}
                          </span>
                          <span className="font-semibold text-[#F4F5F7]">
                            {turn.speaker}
                          </span>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                            {turn.timestamp}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-zinc-200">
                          “{turn.text}”
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 border-t border-white/[0.08] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div className="rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3.5">
                  <p className="text-xs font-semibold text-[#F4F5F7]">
                    {t("inspector.observation")}
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-300">
                    {activeMoment.observation}
                  </p>
                </div>
                <div className="rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3.5">
                  <p className="text-xs font-semibold text-[#F4F5F7]">
                    {t("inspector.shift")}
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-300">
                    {activeMoment.otherSpeakerShift}
                  </p>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-zinc-300">
                    {t("study.c0NoteLabel")}
                  </span>
                  <textarea
                    value={c0Note}
                    onChange={(e) =>
                      updateReflection(activeMoment.id, {
                        stance: "confirmed",
                        context: e.target.value,
                        refined: Boolean(e.target.value.trim()),
                      })
                    }
                    placeholder={t("study.c0NotePlaceholder")}
                    className="mm-focus mt-1.5 h-24 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
                  />
                </label>
              </div>
            </div>
          </section>
        ) : null}

        {/* C0 Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>{t("predict.back")}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/takeaway")}
            className="mm-focus studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98]"
          >
            <span>{t("mirror.next")}</span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>
    );
  }

  const isRashomonView = mirrorMode === "rashomon" && Boolean(activeHotspot);
  const alignedSet = new Set(calibration.alignedMomentIds);
  const selfFlaggedTurns = calibration.selfFlaggedTurnIds
    .map((id) => parsedTranscript.turns.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const alignedCount = isRashomonView
    ? rashomonSummary.alignedHotspotCount
    : calibration.alignedMomentIds.length;
  const splitCount = isRashomonView
    ? rashomonSummary.splitHotspotCount
    : calibration.blindSpotMomentIds.length;
  const selfCount = calibration.selfFlaggedTurnIds.length;
  const soloTotalSegments = Math.max(
    1,
    calibration.alignedMomentIds.length +
      calibration.blindSpotMomentIds.length +
      selfCount,
  );
  const rashomonTotalSegments = Math.max(1, alignedCount + splitCount);

  const currentReflection = activeMoment
    ? reflections[activeMoment.id] ?? {
        stance: "unset" as const,
        intent: "",
        context: "",
        refined: false,
      }
    : null;

  const isCurrentRefining = activeMoment
    ? isRefining[activeMoment.id] ?? false
    : false;

  const citedTokens = currentReflection
    ? extractCitationTimestamps(currentReflection.context)
    : [];
  const citedSet = new Set(citedTokens);
  const substantiveLen = currentReflection
    ? stripCitationTokens(currentReflection.context).length
    : 0;
  const isLowEffort =
    Boolean(currentReflection) &&
    substantiveLen >= 8 &&
    isLowEffortRationale(currentReflection!.context);

  const contestedHardBlocked = Boolean(
    currentReflection &&
      currentReflection.stance === "contested" &&
      substantiveLen < 8,
  );

  const canApply = Boolean(
    currentReflection &&
      (currentReflection.stance === "confirmed" ||
        (currentReflection.stance === "contested" && substantiveLen >= 8) ||
        (currentReflection.stance === "intent-gap" &&
          (currentReflection.intent.trim().length > 0 ||
            currentReflection.context.trim().length > 0))),
  );

  const stanceButtons: {
    value: Exclude<MomentStance, "unset">;
    label: string;
    activeClass: string;
  }[] = [
    {
      value: "confirmed",
      label: t("inspector.stanceConfirmed"),
      activeClass: "border-emerald-400/70 bg-emerald-500/20 text-emerald-100",
    },
    {
      value: "intent-gap",
      label: t("inspector.stanceIntentGap"),
      activeClass: "border-sky-400/70 bg-sky-500/20 text-sky-100",
    },
    {
      value: "contested",
      label: t("inspector.stanceContested"),
      activeClass: "border-amber-400/70 bg-amber-500/20 text-amber-100",
    },
  ];

  const totalPagerCount = isRashomonView
    ? rashomonPack.hotspots.length
    : analysis.moments.length;
  const currentPagerIndex = isRashomonView
    ? activeHotspotIndex
    : activeMomentIndex;

  function stepPager(delta: -1 | 1) {
    if (totalPagerCount <= 1) return;
    const nextIdx =
      (currentPagerIndex + delta + totalPagerCount) % totalPagerCount;
    setSelectedSelfTurnId(null);
    if (isRashomonView) {
      const nextHs = rashomonPack.hotspots[nextIdx];
      if (!nextHs) return;
      const linked =
        analysis?.moments.find((m) => m.id === nextHs.linkedMomentId) ??
        analysis?.moments[0];
      setSelectedHotspotId(nextHs.id);
      setActiveTurnId(nextHs.anchorTurnId);
      setActiveMomentId(linked?.id ?? nextHs.linkedMomentId);
    } else if (analysis) {
      const nextMom = analysis.moments[nextIdx];
      if (!nextMom) return;
      setSelectedHotspotId(null);
      setActiveTurnId(null);
      setActiveMomentId(nextMom.id);
    }
  }

  function handleMediationRequest(target: MediationMode) {
    if (target === "mediated") {
      setPendingRawConsent(false);
      setMediationMode("mediated");
      return;
    }
    if (mediationMode === "raw" || rawRevealConsented) {
      setPendingRawConsent(false);
      setMediationMode("raw");
      return;
    }
    setPendingRawConsent(true);
  }

  function handleConfirmRawConsent() {
    setRawRevealConsented(true);
    setPendingRawConsent(false);
    setUiFlag("rawWarningSeen", true);
    setMediationMode("raw");
  }

  function handleToggleCite(ts: string) {
    if (!activeMoment || !currentReflection) return;
    const curContext = currentReflection.context;
    let nextContext: string;
    if (citedSet.has(ts)) {
      nextContext = removeCitationToken(curContext, ts);
    } else {
      const cursor =
        lastCursorRef.current?.momentId === activeMoment.id
          ? {
              start: lastCursorRef.current.start,
              end: lastCursorRef.current.end,
            }
          : null;
      nextContext = insertCitationToken(curContext, ts, cursor);
      lastCursorRef.current = null;
    }
    if (stripCitationTokens(nextContext).length >= 8) {
      setAntiCollusionFlash(false);
    }
    updateReflection(activeMoment.id, {
      context: nextContext,
      refined: false,
    });
  }

  function syncTextareaCursor() {
    const el = contextTextareaRef.current;
    if (!el || !activeMoment) return;
    lastCursorRef.current = {
      momentId: activeMoment.id,
      start: el.selectionStart ?? el.value.length,
      end: el.selectionEnd ?? el.value.length,
    };
  }

  const activeAnchorTurn = activeHotspot
    ? turnById.get(activeHotspot.anchorTurnId)
    : undefined;
  const activeHotspotSplit = activeHotspot
    ? isHotspotSplit(activeHotspot)
    : false;
  const activeHotspotRevisit = activeHotspot
    ? isHotspotRevisit(activeHotspot)
    : false;
  const activeHotspotCounts = activeHotspot
    ? getHotspotCounts(activeHotspot)
    : null;
  const isCurrentCarried = activeHotspot
    ? carriedBridges.some((b) => b.hotspotId === activeHotspot.id)
    : false;
  const isCarryFull = carriedBridges.length >= 3 && !isCurrentCarried;

  const packOrigin = rashomonPack.origin ?? "preset";
  const isRealMerged = packOrigin === "real-merged";
  const isLiveMerged =
    packOrigin === "real-merged" || packOrigin === "simulated-merged";
  const isProtectedView =
    mediationMode === "mediated" ||
    ((studyCondition === "C1" || studyCondition === "C2") &&
      !facilitatorUnlocked);
  const c2PacketsSatisfied =
    packOrigin === "real-merged" &&
    validTeamPackets.length >= expectedPeerCount;
  const needsC2PacketGate =
    studyCondition === "C2" &&
    !c2PacketsSatisfied &&
    !(facilitatorUnlocked && c2PreviewBypass);

  const originBadgeLabel =
    packOrigin === "real-merged"
      ? isProtectedView
        ? t("packet.originRealMerged")
        : t("packet.sourceMergedTag", { n: rashomonPack.participantCount })
      : packOrigin === "simulated-merged"
        ? t("packet.originSimulatedMerged")
        : packOrigin === "fallback"
          ? t("packet.originFallback")
          : t("packet.originPreset");

  const lockedHotspotIdx = withinModeProbe.targetHotspotId
    ? rashomonPack.hotspots.findIndex(
        (h) => h.id === withinModeProbe.targetHotspotId,
      )
    : -1;
  const lockedHotspot =
    lockedHotspotIdx >= 0
      ? rashomonPack.hotspots[lockedHotspotIdx]
      : rashomonPack.hotspots[0] ?? null;
  const lockedHotspotIndexLabel =
    lockedHotspotIdx >= 0
      ? String(lockedHotspotIdx + 1).padStart(2, "0")
      : "01";
  const isProbeTargetMismatch = Boolean(
    withinModeProbe.targetHotspotId &&
      activeHotspot?.id !== withinModeProbe.targetHotspotId,
  );

  function handleJumpToLockedHotspot() {
    if (!lockedHotspot) return;
    const linked =
      analysis?.moments.find((m) => m.id === lockedHotspot.linkedMomentId) ??
      analysis?.moments[0];
    setSelectedSelfTurnId(null);
    setSelectedHotspotId(lockedHotspot.id);
    setActiveTurnId(lockedHotspot.anchorTurnId);
    setActiveMomentId(linked?.id ?? lockedHotspot.linkedMomentId);
  }

  if (needsC2PacketGate) {
    return (
      <div className="space-y-5">
        <section
          aria-labelledby="mm-c2-gate-title"
          className="obsidian-panel space-y-5 rounded-[12px] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-sky-400/35 bg-sky-500/15">
                <ShieldIcon className="h-4 w-4 text-sky-300" />
              </div>
              <div className="space-y-1">
                <h1
                  id="mm-c2-gate-title"
                  className="font-display text-lg font-bold tracking-tight text-[#F4F5F7]"
                >
                  {t("mirror.c2GateTitle")}
                </h1>
                <p className="max-w-2xl text-xs leading-5 text-zinc-400">
                  {t("mirror.c2GateDesc")}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-[4px] border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
              {originBadgeLabel}
            </span>
          </div>

          <TeamPacketPanel />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <p className="text-xs text-zinc-400">
              {t("mirror.c2GateWaitingParticipant")}
            </p>
            {facilitatorUnlocked ? (
              <button
                type="button"
                onClick={() => setC2PreviewBypass(true)}
                className="mm-focus inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-amber-400/35 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-200 transition hover:border-amber-400/60 hover:bg-amber-500/20"
              >
                <EyeIcon className="h-3.5 w-3.5 text-amber-300" />
                <span>{t("mirror.c2GatePreviewBtn")}</span>
              </button>
            ) : null}
          </div>
        </section>

        {/* Bottom Step Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
          <button
            type="button"
            onClick={() => router.push("/predict")}
            className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>{t("mirror.back")}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/takeaway")}
            className="mm-focus studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98]"
          >
            <span>{t("mirror.next")}</span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* F5: C2 Facilitator Preview Bypass Banner */}
      {studyCondition === "C2" &&
      facilitatorUnlocked &&
      c2PreviewBypass &&
      !c2PacketsSatisfied ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-[10px] border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs leading-5 text-amber-200"
        >
          <AlertTriangleIcon className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            {t("mirror.c2GatePreviewActive", {
              origin: rashomonPack.origin ?? "preset",
            })}
          </span>
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* TIER A: Split-Prism Confrontation Card                                */}
      {/* ===================================================================== */}
      <section
        onKeyDown={(e) => {
          const target = e.target as HTMLElement | null;
          if (
            target &&
            (target.tagName === "TEXTAREA" ||
              target.tagName === "INPUT" ||
              target.isContentEditable)
          ) {
            return;
          }
          if (e.key === "[") {
            e.preventDefault();
            stepPager(-1);
          } else if (e.key === "]") {
            e.preventDefault();
            stepPager(1);
          }
        }}
        className="obsidian-panel overflow-hidden rounded-[12px]"
      >
        {/* A-Header */}
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] px-4 py-3 sm:px-5">
          {/* Pager */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={totalPagerCount <= 1}
              onClick={() => stepPager(-1)}
              aria-label={lang === "ko" ? "이전 지점" : "Previous moment"}
              className="mm-focus inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-white/[0.10] bg-[#0D1016] text-zinc-300 transition hover:border-white/30 hover:text-[#F4F5F7] disabled:cursor-not-allowed disabled:opacity-40 max-md:h-9 max-md:w-9"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-mono text-xs tabular-nums text-zinc-300">
              {String(currentPagerIndex + 1).padStart(2, "0")} /{" "}
              {String(Math.max(1, totalPagerCount)).padStart(2, "0")}
            </span>
            <button
              type="button"
              disabled={totalPagerCount <= 1}
              onClick={() => stepPager(1)}
              aria-label={lang === "ko" ? "다음 지점" : "Next moment"}
              className="mm-focus inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-white/[0.10] bg-[#0D1016] text-zinc-300 transition hover:border-white/30 hover:text-[#F4F5F7] disabled:cursor-not-allowed disabled:opacity-40 max-md:h-9 max-md:w-9"
            >
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Title Block */}
          <div className="min-w-0 flex-1">
            {isRashomonView && activeHotspot ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mm-eyebrow text-zinc-400">
                    HOTSPOT {String(activeHotspotIndex + 1).padStart(2, "0")} ·{" "}
                    {activeHotspot.timestampStart}–{activeHotspot.timestampEnd}
                  </span>
                  <span
                    className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      activeHotspotSplit
                        ? "border-orange-400/35 bg-orange-500/15 text-orange-200"
                        : activeHotspotRevisit
                          ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                          : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                    }`}
                  >
                    {t(DIV_TYPE_KEY[activeHotspot.divergenceType])}
                  </span>
                </div>
                <h1 className="font-display mt-1 truncate text-lg font-bold tracking-tight text-[#F4F5F7]">
                  {activeHotspot.title}
                </h1>
              </>
            ) : activeMoment ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mm-eyebrow text-zinc-400">
                    {t(SIGNAL_LABEL_KEY[activeMoment.signalType])} ·{" "}
                    {activeMoment.timestampStart}–{activeMoment.timestampEnd}
                  </span>
                  <span
                    className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      alignedSet.has(activeMoment.id)
                        ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                        : "border-orange-400/35 bg-orange-500/15 text-orange-200"
                    }`}
                  >
                    {alignedSet.has(activeMoment.id)
                      ? t("inspector.badgeAligned")
                      : t("inspector.badgeBlindSpot")}
                  </span>
                </div>
                <h1 className="font-display mt-1 truncate text-lg font-bold tracking-tight text-[#F4F5F7]">
                  {activeMoment.title}
                </h1>
              </>
            ) : null}
          </div>

          {/* Right: Source Tag + Resynth + Mediation Switch */}
          {isRashomonView ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  isRealMerged
                    ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                    : packOrigin === "simulated-merged"
                      ? "border-sky-400/35 bg-sky-500/15 text-sky-200"
                      : packOrigin === "fallback"
                        ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
                        : "border-white/[0.10] bg-white/[0.04] text-zinc-300"
                }`}
              >
                {originBadgeLabel}
              </span>
              {isLiveMerged ? (
                <button
                  type="button"
                  disabled={isMediating}
                  onClick={() => void refreshMediation()}
                  title={t("packet.resynthBtn")}
                  aria-label={t("packet.resynthBtn")}
                  className="mm-focus inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/[0.10] bg-[#0D1016] text-zinc-300 transition hover:border-white/30 hover:text-white disabled:opacity-50 max-md:h-9 max-md:w-9"
                >
                  <RefreshIcon
                    className={`h-3.5 w-3.5 ${isMediating ? "animate-spin" : ""}`}
                  />
                </button>
              ) : null}

              <div
                ref={mediationSwitchRef}
                role="group"
                aria-label={t("mediation.label")}
                className="mm-seg"
              >
                <button
                  type="button"
                  aria-pressed={mediationMode === "mediated"}
                  onClick={() => handleMediationRequest("mediated")}
                  className="mm-focus inline-flex items-center gap-1.5"
                >
                  <ShieldIcon className="h-3.5 w-3.5" />
                  <span>{t("mediation.mediatedBtn")}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={mediationMode === "raw"}
                  onClick={() => handleMediationRequest("raw")}
                  className={`mm-focus inline-flex items-center gap-1.5 ${
                    mediationMode === "raw"
                      ? "!bg-amber-500/15 !text-amber-100 ring-1 ring-amber-400/30"
                      : ""
                  }`}
                >
                  <EyeIcon className="h-3.5 w-3.5" />
                  <span>{t("mediation.rawBtn")}</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="truncate font-mono text-[11px] text-zinc-400">
              {analysis.meetingTitle} · {analysis.focusPerson}
            </p>
          )}
        </div>

        {/* P0-2 Inline Raw Consent Gate */}
        {isRashomonView &&
        pendingRawConsent &&
        mediationMode === "mediated" &&
        !rawRevealConsented ? (
          <div
            role="region"
            aria-labelledby="mm-raw-consent-title"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/30 bg-amber-500/[0.08] px-4 py-3 sm:px-5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div className="space-y-0.5">
                <p
                  id="mm-raw-consent-title"
                  className="text-xs font-semibold text-amber-100"
                >
                  {t("mirror.rawConsentTitle")}
                </p>
                <p className="text-xs leading-5 text-amber-200/90">
                  {t("mirror.rawConsentBody")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingRawConsent(false)}
                className="mm-focus inline-flex h-8 items-center rounded-full border border-white/[0.14] bg-[#0D1016] px-3 text-[11px] font-semibold text-zinc-200 transition hover:border-white/30 max-md:h-9"
              >
                {t("mirror.rawConsentCancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmRawConsent}
                className="mm-focus inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-500/20 px-3.5 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/30 max-md:h-9"
              >
                <EyeIcon className="h-3.5 w-3.5" />
                <span>{t("mirror.rawConsentConfirm")}</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* A-Body */}
        {isRashomonView && activeHotspot ? (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)]">
            {/* Left: SURFACE · WHAT WAS SAID */}
            <div className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <p className="mm-eyebrow text-zinc-300">
                  {t("mirror.surface")}
                </p>
                <div className="mt-3 flex items-start gap-2.5">
                  <QuoteIcon className="mt-1 h-4 w-4 shrink-0 text-zinc-400" />
                  <blockquote className="font-display text-[20px] font-medium leading-[1.4] text-[#F4F5F7] sm:text-[22px]">
                    “{activeHotspot.falseConsensusQuote}”
                  </blockquote>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-mono text-[11px] text-zinc-400">
                  <span>
                    — {activeHotspot.falseConsensusSpeaker} ·{" "}
                    {activeAnchorTurn?.timestamp ?? activeHotspot.timestampEnd}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSelfTurnId(null);
                      setActiveTurnId(activeHotspot.anchorTurnId);
                      scoreContainerRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                    }}
                    className="mm-focus inline-flex items-center gap-1 rounded-[4px] border border-white/[0.10] bg-[#0D1016] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 transition hover:border-white/30 hover:text-[#F4F5F7] max-md:min-h-[36px] max-md:px-2.5"
                  >
                    <span>{t("mirror.jumpTurn")}</span>
                    <ArrowRightIcon className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <p className="mt-4 border-t border-white/[0.06] pt-3 text-xs leading-5 text-zinc-400">
                <span className="font-semibold text-zinc-300">
                  {t("mirror.roomRead")}:
                </span>{" "}
                {rashomonPack.roomConsensusIllusion}
              </p>
            </div>

            {/* Center: Split-Prism Divider */}
            <div
              aria-hidden="true"
              className="relative flex h-10 items-center justify-center lg:h-auto"
            >
              <div className="absolute inset-x-5 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-white/0 via-white/15 to-white/0 lg:hidden" />
              <div className="absolute inset-y-6 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-white/0 via-white/15 to-white/0 lg:block" />
              <div className="relative z-10 rounded-full border border-white/[0.10] bg-[#11141B] p-1.5">
                <PrismIcon className="h-5 w-5 lg:h-6 lg:w-6" />
              </div>
            </div>

            {/* Right: RECALL · DIVERGENT READS */}
            <div
              className={`flex flex-col justify-between p-5 sm:p-6 ${
                activeHotspotRevisit
                  ? "bg-[linear-gradient(90deg,rgba(249,115,22,0.035),transparent_60%)]"
                  : "bg-[linear-gradient(90deg,rgba(16,185,129,0.035),transparent_60%)]"
              }`}
            >
              <div>
                <p
                  className={`mm-eyebrow ${
                    activeHotspotRevisit ? "text-orange-300" : "text-emerald-300"
                  }`}
                >
                  {t("mirror.underneath")}
                </p>

                {mediationMode === "mediated" ? (
                  <div className="mt-3 space-y-3.5">
                    <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-emerald-400/25 bg-emerald-500/[0.08] px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-200">
                      <ShieldIcon className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{t("mirror.protectedHeader")}</span>
                    </div>
                    <p className="text-sm leading-6 text-zinc-200">
                      {activeHotspot.mediatedSummary}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="flex items-start gap-2 rounded-[6px] border border-amber-400/30 bg-amber-500/[0.08] px-3 py-2 text-[11px] leading-4 text-amber-200">
                      <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>{t("mirror.rawWarn")}</span>
                    </div>

                    {activeHotspotCounts ? (
                      <div>
                        <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-white/[0.06]">
                          {activeHotspotCounts.aligned > 0 ? (
                            <div
                              className="bg-emerald-400"
                              style={{
                                width: `${
                                  (activeHotspotCounts.aligned /
                                    Math.max(1, activeHotspotCounts.total)) *
                                  100
                                }%`,
                              }}
                            />
                          ) : null}
                          {activeHotspotCounts.unresolved > 0 ? (
                            <div
                              className="bg-orange-500"
                              style={{
                                width: `${
                                  (activeHotspotCounts.unresolved /
                                    Math.max(1, activeHotspotCounts.total)) *
                                  100
                                }%`,
                              }}
                            />
                          ) : null}
                          {activeHotspotCounts.cutoff > 0 ? (
                            <div
                              className="bg-orange-500 bg-[repeating-linear-gradient(135deg,rgba(0,0,0,0.45)_0_3px,transparent_3px_6px)]"
                              style={{
                                width: `${
                                  (activeHotspotCounts.cutoff /
                                    Math.max(1, activeHotspotCounts.total)) *
                                  100
                                }%`,
                              }}
                            />
                          ) : null}
                          {activeHotspotCounts.unmarked > 0 ? (
                            <div
                              className="bg-zinc-600"
                              style={{
                                width: `${
                                  (activeHotspotCounts.unmarked /
                                    Math.max(1, activeHotspotCounts.total)) *
                                  100
                                }%`,
                              }}
                            />
                          ) : null}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[11px] tabular-nums text-zinc-300">
                          {activeHotspotCounts.aligned > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <ReactionShapeDot feel="aligned" />
                              <span>
                                {t("timeline.overlapBadge")}{" "}
                                {activeHotspotCounts.aligned}
                              </span>
                            </span>
                          ) : null}
                          {activeHotspotCounts.unresolved > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <ReactionShapeDot feel="unresolved" />
                              <span>
                                {t("predict.feelUnresolved")}{" "}
                                {activeHotspotCounts.unresolved}
                              </span>
                            </span>
                          ) : null}
                          {activeHotspotCounts.cutoff > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <ReactionShapeDot feel="cutoff" />
                              <span>
                                {t("timeline.cutoffTag")}{" "}
                                {activeHotspotCounts.cutoff}
                              </span>
                            </span>
                          ) : null}
                          {activeHotspotCounts.unmarked > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <ReactionShapeDot feel="unmarked" />
                              <span>
                                {t("mirror.unmarkedTag")}{" "}
                                {activeHotspotCounts.unmarked}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    <div className="space-y-2">
                      {activeHotspot.reactions.map((rx) => (
                        <div
                          key={rx.speaker}
                          className="flex flex-col gap-1 rounded-[7px] border border-white/[0.07] bg-[#12151E] px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                        >
                          <div className="flex shrink-0 items-center gap-2">
                            <ReactionShapeDot feel={rx.feel} />
                            <span className="text-xs font-semibold text-[#F4F5F7]">
                              {rx.speaker}
                            </span>
                            <span
                              className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                                rx.feel === "aligned"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : rx.feel === "unmarked"
                                    ? "border border-white/[0.10] bg-white/[0.04] text-zinc-400"
                                    : "bg-orange-500/15 text-orange-300"
                              }`}
                            >
                              {rx.feel === "aligned"
                                ? t("timeline.overlapBadge")
                                : rx.feel === "cutoff"
                                  ? t("timeline.cutoffTag")
                                  : rx.feel === "unmarked"
                                    ? t("mirror.unmarkedTag")
                                    : t("predict.feelUnresolved")}
                            </span>
                          </div>
                          <p className="text-xs leading-5 text-zinc-300 sm:text-right">
                            {rx.privateRead}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bridge Question Card */}
              <div
                className={`mt-4 rounded-[9px] border p-3.5 ${
                  activeHotspotRevisit
                    ? "border-orange-400/25 bg-[#15110D]"
                    : "border-emerald-400/25 bg-[#0E1513]"
                }`}
              >
                <p
                  className={`mm-eyebrow ${
                    activeHotspotRevisit ? "text-orange-300" : "text-emerald-300"
                  }`}
                >
                  {t("mediation.bridgeLabel")}
                </p>
                <p className="mt-1.5 text-sm leading-6 text-zinc-100">
                  “{activeHotspot.bridgeQuestion}”
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  {isCurrentCarried ? (
                    <>
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 text-[11px] font-semibold text-emerald-100 max-md:h-9">
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-300" />
                        <span>{t("mirror.carried")}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          toggleCarriedBridge(
                            activeHotspot.id,
                            activeHotspot.bridgeQuestion,
                          )
                        }
                        className="mm-focus rounded-[4px] px-1.5 py-1 text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-200 hover:underline max-md:min-h-[36px]"
                      >
                        {t("mirror.carryUndo")}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isCarryFull}
                      title={isCarryFull ? t("mirror.carryFull") : undefined}
                      onClick={() =>
                        toggleCarriedBridge(
                          activeHotspot.id,
                          activeHotspot.bridgeQuestion,
                        )
                      }
                      className={`mm-focus inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 max-md:h-9 ${
                        activeHotspotRevisit
                          ? "border-orange-400/40 bg-orange-500/10 text-orange-100 hover:border-orange-400/70"
                          : "border-emerald-400/40 bg-emerald-500/10 text-emerald-100 hover:border-emerald-400/70"
                      }`}
                    >
                      <CarryIcon
                        className={`h-3.5 w-3.5 ${
                          activeHotspotRevisit
                            ? "text-orange-300"
                            : "text-emerald-300"
                        }`}
                      />
                      <span>{t("mirror.carry")}</span>
                    </button>
                  )}
                  <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                    {isCarryFull
                      ? t("mirror.carryFull")
                      : t("mirror.carryCount", { n: carriedBridges.length })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Solo Confrontation Card Body */
          <div className="grid lg:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)]">
            {/* Left: YOU PREDICTED */}
            <div className="space-y-3 p-5 sm:p-6">
              <p className="mm-eyebrow text-sky-300">
                {lang === "ko"
                  ? "사전 회상 · 내가 기억한 것"
                  : "YOU PREDICTED"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums rounded-[5px] border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-sky-200">
                  {t("mirror.gapDissentPred", {
                    val:
                      prediction.predictedDissentClosed ??
                      t("mirror.gapDissentUnset"),
                  })}
                </span>
                <span className="rounded-[5px] border border-white/[0.10] bg-[#0D1016] px-2.5 py-1 font-mono text-xs text-zinc-200">
                  {t("predict.check.q2")}:{" "}
                  {prediction.predictedQuietSpeaker ||
                    t("mirror.gapDissentUnset")}
                </span>
                <span className="rounded-[5px] border border-white/[0.10] bg-[#0D1016] px-2.5 py-1 font-mono text-xs text-zinc-300">
                  {t("predict.pinnedCount", {
                    n: prediction.markedTurnIds.length,
                  })}
                </span>
              </div>
              {prediction.intendedStance ? (
                <p className="text-xs leading-5 text-zinc-300">
                  {prediction.intendedStance}
                </p>
              ) : null}
              {prediction.intendedNote.trim() ? (
                <p className="rounded-[7px] border border-white/[0.07] bg-[#0D1016] px-3 py-2 text-xs leading-5 text-zinc-400">
                  {prediction.intendedNote}
                </p>
              ) : null}
            </div>

            {/* Center: Split-Prism Divider */}
            <div
              aria-hidden="true"
              className="relative flex h-10 items-center justify-center lg:h-auto"
            >
              <div className="absolute inset-x-5 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-white/0 via-white/15 to-white/0 lg:hidden" />
              <div className="absolute inset-y-6 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-white/0 via-white/15 to-white/0 lg:block" />
              <div className="relative z-10 rounded-full border border-white/[0.10] bg-[#11141B] p-1.5">
                <PrismIcon className="h-5 w-5 lg:h-6 lg:w-6" />
              </div>
            </div>

            {/* Right: THE TRANSCRIPT SHOWS */}
            <div className="space-y-3 bg-[linear-gradient(90deg,rgba(249,115,22,0.035),transparent_60%)] p-5 sm:p-6">
              <p className="mm-eyebrow text-orange-300">
                {lang === "ko"
                  ? "전사 기록 · 실제 나타난 신호"
                  : "THE TRANSCRIPT SHOWS"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`tabular-nums rounded-[5px] border px-2.5 py-1 font-mono text-xs font-semibold ${
                    calibration.dissentDelta === 0
                      ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                      : "border-orange-400/30 bg-orange-500/15 text-orange-300"
                  }`}
                >
                  {t("mirror.gapDissentObs", {
                    val: calibration.observedDissentCount,
                  })}
                </span>
                <span className="text-xs font-semibold text-[#F4F5F7]">
                  {analysis.constrainedVoice.speaker}
                </span>
                {calibration.quietSpeakerMatched ? (
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    <CheckIcon className="h-2.5 w-2.5" />
                    {t("mirror.gapVoiceMatch")}
                  </span>
                ) : null}
              </div>
              <p className="text-xs leading-5 text-zinc-300">
                {analysis.constrainedVoice.evidence}
              </p>
              <div>
                <p className="font-mono text-[11px] tabular-nums text-zinc-400">
                  {t("mirror.gapOverlapCounts", {
                    aligned: calibration.alignedMomentIds.length,
                    blind: calibration.blindSpotMomentIds.length,
                    self: selfCount,
                  })}
                </p>
                <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  {calibration.alignedMomentIds.length > 0 ? (
                    <div
                      className="bg-emerald-400"
                      style={{
                        width: `${
                          (calibration.alignedMomentIds.length /
                            soloTotalSegments) *
                          100
                        }%`,
                      }}
                    />
                  ) : null}
                  {calibration.blindSpotMomentIds.length > 0 ? (
                    <div
                      className="bg-orange-500"
                      style={{
                        width: `${
                          (calibration.blindSpotMomentIds.length /
                            soloTotalSegments) *
                          100
                        }%`,
                      }}
                    />
                  ) : null}
                  {selfCount > 0 ? (
                    <div
                      className="bg-sky-400"
                      style={{
                        width: `${(selfCount / soloTotalSegments) * 100}%`,
                      }}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* A-Footer Telemetry Strip (4-column; L4 fix applied) */}
        {isRashomonView ? (
          <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.06] border-t border-white/[0.08] bg-[#0D1016] sm:grid-cols-4 sm:divide-y-0">
            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">{t("mirror.telemetryHotspots")}</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {String(rashomonSummary.hotspotCount).padStart(2, "0")}
              </p>
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">{t("mirror.telemetryDissent")}</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {t("mirror.momentsUnit", {
                  n: String(rashomonSummary.hiddenDissentCount).padStart(2, "0"),
                })}
              </p>
              {mediationMode === "raw" ? (
                <p className="mt-0.5 truncate text-[11px] text-orange-300">
                  {analysis.constrainedVoice.speaker}
                </p>
              ) : null}
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">{t("mirror.telemetryOverlap")}</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {t("mirror.hotspotAlignedSplit", {
                  aligned: rashomonSummary.alignedHotspotCount,
                  split: rashomonSummary.splitHotspotCount,
                })}
              </p>
              <div className="mt-1.5 flex h-1 w-20 overflow-hidden rounded-full bg-white/[0.08]">
                {rashomonSummary.alignedHotspotCount > 0 ? (
                  <div
                    className="bg-emerald-400"
                    style={{
                      width: `${
                        (rashomonSummary.alignedHotspotCount /
                          rashomonTotalSegments) *
                        100
                      }%`,
                    }}
                  />
                ) : null}
                {rashomonSummary.splitHotspotCount > 0 ? (
                  <div
                    className="bg-orange-500"
                    style={{
                      width: `${
                        (rashomonSummary.splitHotspotCount /
                          rashomonTotalSegments) *
                        100
                      }%`,
                    }}
                  />
                ) : null}
              </div>
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">{t("mirror.recallHit")}</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {rashomonSummary.alignedHotspotCount}/
                {rashomonSummary.hotspotCount}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.06] border-t border-white/[0.08] bg-[#0D1016] sm:grid-cols-4 sm:divide-y-0">
            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">
                {lang === "ko" ? "예상 → 실제" : "PREDICTED → OBSERVED"}
              </p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {prediction.predictedDissentClosed ??
                  t("mirror.gapDissentUnset")}{" "}
                → {calibration.observedDissentCount}
              </p>
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">
                {lang === "ko" ? "적은 발언" : "QUIET VOICE"}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="truncate font-mono text-sm font-medium text-[#F4F5F7]">
                  {analysis.constrainedVoice.speaker}
                </span>
                {calibration.quietSpeakerMatched ? (
                  <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                ) : null}
              </div>
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">{t("mirror.telemetryOverlap")}</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {calibration.alignedMomentIds.length}A /{" "}
                {calibration.blindSpotMomentIds.length}M
              </p>
            </div>

            <div className="px-4 py-2.5">
              <p className="mm-eyebrow">
                {lang === "ko" ? "내가 찍은 핀" : "SELF-FLAGGED"}
              </p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#F4F5F7]">
                {String(selfCount).padStart(2, "0")}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* §3.3 C2 In-Context Mode Probe (always expanded in C2; collapsible toggle in free Rashomon mode) */}
      {isRashomonView ? (
        studyCondition === "C2" ? (
          <section className="obsidian-panel rounded-[10px] p-4 sm:p-5">
            <ModeProbeBody
              mediationMode={mediationMode}
              rating={withinModeProbe[mediationMode]}
              lockedIndexLabel={lockedHotspotIndexLabel}
              isTargetMismatch={isProbeTargetMismatch}
              onJumpToTarget={handleJumpToLockedHotspot}
              onSelect={(key, val) =>
                setWithinModeProbeItem(
                  mediationMode,
                  key,
                  val,
                  activeHotspot?.id ?? null,
                )
              }
            />
          </section>
        ) : (
          <details className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden">
            <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[10px] px-4 py-3 text-xs font-medium text-zinc-300 transition hover:text-[#F4F5F7]">
              <span className="inline-flex items-center gap-2">
                <span className="mm-eyebrow text-sky-300">
                  {t("probe.modeToggle")}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  (
                  {mediationMode === "mediated"
                    ? t("mediation.mediatedBtn")
                    : t("mediation.rawBtn")}
                  )
                </span>
              </span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="border-t border-white/[0.08] p-4 sm:p-5">
              <ModeProbeBody
                mediationMode={mediationMode}
                rating={withinModeProbe[mediationMode]}
                lockedIndexLabel={lockedHotspotIndexLabel}
                isTargetMismatch={isProbeTargetMismatch}
                onJumpToTarget={handleJumpToLockedHotspot}
                onSelect={(key, val) =>
                  setWithinModeProbeItem(
                    mediationMode,
                    key,
                    val,
                    activeHotspot?.id ?? null,
                  )
                }
              />
            </div>
          </details>
        )
      ) : null}

      {/* ===================================================================== */}
      {/* TIER B: Conversation Score Panel                                      */}
      {/* ===================================================================== */}
      <section
        ref={scoreContainerRef}
        className="obsidian-panel space-y-3 rounded-[12px] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 mm-eyebrow text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
              {t("mirror.timelineHeader")}
            </span>

            {/* Layer Filter Segmented Control */}
            <div
              role="group"
              aria-label="Timeline layers"
              className="mm-seg"
            >
              {(
                [
                  ["both", t("mirror.layerBoth")],
                  ["predict", t("mirror.layerPredict")],
                  ["evidence", t("mirror.layerEvidence")],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={layerFilter === key}
                  onClick={() => setLayerFilter(key)}
                  className="mm-focus"
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Read-only Lens Chip */}
            <span className="inline-flex h-7 items-center rounded-[6px] border border-white/[0.10] bg-[#0B0D12] px-2.5 font-mono text-[10px] font-semibold text-zinc-300">
              {t("lens.chip", { name: analysis.focusPerson })}
            </span>

            {/* Protected Status Chip (rashomon) */}
            {mirrorMode === "rashomon" ? (
              <button
                type="button"
                aria-live="polite"
                onClick={() => {
                  mediationSwitchRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  });
                  const firstBtn =
                    mediationSwitchRef.current?.querySelector("button");
                  firstBtn?.focus();
                }}
                className={`mm-focus inline-flex h-7 items-center gap-1.5 rounded-[6px] border px-2.5 font-mono text-[10px] font-semibold transition max-md:h-9 ${
                  mediationMode === "mediated"
                    ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/55"
                    : "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:border-amber-400/60"
                }`}
              >
                {mediationMode === "mediated" ? (
                  <>
                    <ShieldIcon className="h-3 w-3 text-emerald-300" />
                    <span>{t("score.sealedChip")}</span>
                  </>
                ) : (
                  <>
                    <EyeIcon className="h-3 w-3 text-amber-300" />
                    <span>{t("score.rawChip")}</span>
                  </>
                )}
              </button>
            ) : null}

            {/* TeamPacketPanel Toggle */}
            {mirrorMode === "rashomon" ? (
              <button
                type="button"
                aria-expanded={showPacketPanel}
                onClick={() => setShowPacketPanel((v) => !v)}
                className={`mm-focus inline-flex h-7 items-center gap-1.5 rounded-[6px] border px-2.5 text-[11px] font-medium transition max-md:h-9 ${
                  showPacketPanel || isLiveMerged
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                    : "border-white/[0.08] bg-[#0B0D12] text-zinc-300 hover:border-white/25"
                }`}
              >
                {isLiveMerged ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                ) : (
                  <UsersIcon className="h-3 w-3 text-zinc-400" />
                )}
                <span>
                  {isProtectedView
                    ? t("packet.mirrorToggleSealed")
                    : t("packet.mirrorToggle", { n: validTeamPackets.length })}
                </span>
              </button>
            ) : null}
          </div>

          {/* Self-Flagged Pin Chips */}
          {selfFlaggedTurns.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {selfFlaggedTurns.map((turn, idx) => {
                const isSelected = selectedSelfTurnId === turn.id;
                return (
                  <button
                    key={`self-${turn.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedSelfTurnId(turn.id);
                      setActiveTurnId(turn.id);
                    }}
                    className={`mm-focus inline-flex h-7 items-center gap-1 rounded-[6px] border px-2.5 font-mono text-[11px] font-semibold transition max-md:h-9 ${
                      isSelected
                        ? "border-sky-400 bg-sky-400 text-[#0A0B0D]"
                        : "border-sky-400/35 bg-sky-500/10 text-sky-300 hover:border-sky-400/60"
                    }`}
                  >
                    <PinIcon className="h-3 w-3" />
                    <span>{t("mirror.selfFlaggedBtn", { n: idx + 1 })}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {mirrorMode === "rashomon" && showPacketPanel ? (
          <TeamPacketPanel compact />
        ) : null}

        <MeetingScoreTimeline
          turns={parsedTranscript.turns}
          focusPerson={analysis.focusPerson}
          mode="mirror"
          mirrorMode={mirrorMode}
          mediationMode={mediationMode}
          markedTurnIds={prediction.markedTurnIds}
          pinFeels={prediction.pinFeels}
          pinJots={pinJots}
          moments={analysis.moments}
          hotspots={rashomonPack.hotspots}
          alignedMomentIds={calibration.alignedMomentIds}
          activeMomentId={selectedSelfTurnId ? null : activeMoment?.id ?? null}
          activeTurnId={activeTurnId}
          layerFilter={layerFilter}
          onMomentSelect={(momentId) => {
            setSelectedSelfTurnId(null);
            setSelectedHotspotId(null);
            setActiveTurnId(null);
            setActiveMomentId(momentId);
          }}
          onTurnClick={(turn, linkedMoment) => {
            setActiveTurnId(turn.id);
            if (linkedMoment) {
              setSelectedSelfTurnId(null);
              const matchingHs = rashomonPack.hotspots.find(
                (h) =>
                  h.anchorTurnId === turn.id || h.turnIds.includes(turn.id),
              );
              setSelectedHotspotId(matchingHs?.id ?? null);
              setActiveMomentId(linkedMoment.id);
            } else if (prediction.markedTurnIds.includes(turn.id)) {
              setSelectedSelfTurnId(turn.id);
            }
          }}
          onKeyboardScrub={recordKeyboardScrubUsed}
        />
      </section>

      {/* ===================================================================== */}
      {/* TIER C: 60/40 Asymmetric Workbench                                    */}
      {/* ===================================================================== */}
      {selectedSelfTurnId && selfTurnThread.length > 0 ? (
        <section className="obsidian-panel grid gap-6 rounded-[12px] p-5 sm:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.95fr)]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300">
                <PinIcon className="h-3.5 w-3.5" />
                {t("inspector.badgeSelfFlagged")}
              </span>
              <button
                type="button"
                onClick={() => setSelectedSelfTurnId(null)}
                className="mm-focus inline-flex h-7 items-center gap-1 rounded-[6px] border border-white/[0.10] bg-[#0D1016] px-2.5 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-[#F4F5F7] max-md:h-9"
              >
                <XIcon className="h-3 w-3" />
                <span>{t("mirror.momentNav")}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {selfTurnThread.map((turn) => {
                const isTarget = turn.id === selectedSelfTurnId;
                const isPinned = prediction.markedTurnIds.includes(turn.id);
                const jotText = pinJots[turn.id]?.trim() ?? "";
                const spIdx = speakerIndexMap.get(turn.speaker) ?? 0;
                const isFocus = isSameName(turn.speaker, analysis.focusPerson);
                const tone = getSpeakerTone(spIdx, isFocus);
                return (
                  <div
                    key={turn.id}
                    className={`rounded-[8px] border border-l-2 p-3.5 ${
                      isTarget
                        ? "border-sky-400/40 border-l-sky-400 bg-sky-500/10"
                        : "border-white/[0.08] border-l-zinc-600 bg-[#0D1016]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                        >
                          {getInitials(turn.speaker)}
                        </span>
                        <span className="font-semibold text-[#F4F5F7]">
                          {turn.speaker}
                        </span>
                        <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                          {turn.timestamp}
                        </span>
                      </div>
                      {isPinned ? (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                          <PinIcon className="h-2.5 w-2.5" />
                          {t("timeline.pinBadge")}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm font-medium leading-6 text-zinc-200">
                      “{turn.text}”
                    </p>
                    {isPinned && jotText ? (
                      <div className="mt-2.5 flex items-start gap-1.5 rounded-[6px] border border-sky-400/20 bg-sky-500/[0.06] px-2.5 py-1.5 text-[11px] leading-4 text-sky-200/90">
                        <NoteIcon className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                            {t("predict.jotYourNote")}:{" "}
                          </span>
                          <span>{jotText}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-white/[0.08] pt-4 lg:sticky lg:top-[72px] lg:self-start lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <h2 className="mm-eyebrow">
              {t("inspector.constructTitle")}
            </h2>
            <p className="text-sm leading-6 text-zinc-300">
              {t("inspector.selfFlaggedPrompt")}
            </p>
            <textarea
              value={selfFlaggedNotes[selectedSelfTurnId] ?? ""}
              onChange={(e) =>
                setSelfFlaggedNote(selectedSelfTurnId, e.target.value)
              }
              placeholder={t("inspector.contextPlaceholder")}
              className="mm-focus h-28 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3.5 text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/70"
            />
            {selfFlaggedNotes[selectedSelfTurnId]?.trim() ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("inspector.selfFlaggedSaved")}
              </p>
            ) : null}
          </div>
        </section>
      ) : activeMoment && currentReflection ? (
        <section className="obsidian-panel grid gap-6 rounded-[12px] p-5 sm:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.95fr)]">
          {/* C1: Evidence Thread (Citable) */}
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mm-eyebrow text-zinc-400">
                    {isRashomonView && activeHotspot
                      ? `HOTSPOT ${String(activeHotspotIndex + 1).padStart(2, "0")}`
                      : t(SIGNAL_LABEL_KEY[activeMoment.signalType])}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="tabular-nums font-mono text-xs text-zinc-400">
                    {activeHotspot?.timestampStart ?? activeMoment.timestampStart}–
                    {activeHotspot?.timestampEnd ?? activeMoment.timestampEnd}
                  </span>
                </div>
                <h2 className="font-display mt-1.5 text-lg font-bold tracking-tight text-[#F4F5F7]">
                  {isRashomonView && activeHotspot
                    ? activeHotspot.title
                    : activeMoment.title}
                </h2>
              </div>

              <span
                className={`rounded-[4px] border px-2.5 py-1 font-mono text-[10px] font-semibold ${
                  alignedSet.has(activeMoment.id)
                    ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                    : "border-orange-400/35 bg-orange-500/15 text-orange-300"
                }`}
              >
                {alignedSet.has(activeMoment.id)
                  ? t("inspector.badgeAligned")
                  : t("inspector.badgeBlindSpot")}
              </span>
            </div>

            {/* Citable Verbatim Dialogue Thread */}
            <div className="space-y-2.5">
              <p className="mm-eyebrow text-zinc-400">
                {t("inspector.threadTitle")}
              </p>
              <div className="space-y-2">
                {activeThreadTurns.map((turn) => {
                  const isFocus = isSameName(
                    turn.speaker,
                    analysis.focusPerson,
                  );
                  const isPinned = prediction.markedTurnIds.includes(turn.id);
                  const jotText = pinJots[turn.id]?.trim() ?? "";
                  const isCited = citedSet.has(turn.timestamp);
                  const spIdx = speakerIndexMap.get(turn.speaker) ?? 0;
                  const tone = getSpeakerTone(spIdx, isFocus);
                  const turnReaction = activeHotspot?.reactions.find((r) =>
                    isSameName(r.speaker, turn.speaker),
                  );

                  return (
                    <div
                      key={turn.id}
                      className={`group rounded-[8px] border border-l-2 px-3.5 py-3 transition ${
                        isCited
                          ? turn.id === activeTurnId
                            ? "border-amber-400/50 border-l-amber-400 bg-amber-500/[0.06]"
                            : "border-amber-400/35 border-l-amber-400 bg-[#141310]"
                          : turn.id === activeTurnId
                            ? "border-white/35 border-l-[#F4F5F7] bg-[#161B26]"
                            : turn.isCutoffCandidate
                              ? "border-white/[0.08] border-l-orange-500 bg-[#12141B]"
                              : isFocus
                                ? "border-white/[0.08] border-l-zinc-500 bg-[#11151E]"
                                : "border-white/[0.07] border-l-white/[0.14] bg-[#0D1016]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                          >
                            {getInitials(turn.speaker)}
                          </span>
                          <span className="font-semibold text-[#F4F5F7]">
                            {turn.speaker}
                          </span>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                            {turn.timestamp}
                          </span>
                          {turn.isCutoffCandidate ? (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-orange-400/35 bg-orange-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-orange-300">
                              <CutoffIcon className="h-2.5 w-2.5" />
                              {turn.gapFromPrevSec !== null
                                ? `+${turn.gapFromPrevSec}s`
                                : t("timeline.cutoffTag")}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* Raw-only per-speaker reaction badge (NEVER rendered in mediated mode) */}
                          {isRashomonView &&
                          mediationMode === "raw" &&
                          turnReaction ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] ${
                                turnReaction.feel === "aligned"
                                  ? "bg-emerald-500/10 text-emerald-300"
                                  : turnReaction.feel === "unmarked"
                                    ? "bg-white/[0.04] text-zinc-400"
                                    : "bg-orange-500/10 text-orange-300"
                              }`}
                            >
                              <ReactionShapeDot feel={turnReaction.feel} />
                              <span>
                                {turnReaction.feel === "aligned"
                                  ? t("timeline.overlapBadge")
                                  : turnReaction.feel === "unmarked"
                                    ? t("mirror.unmarkedTag")
                                    : turnReaction.feel === "cutoff"
                                      ? t("timeline.cutoffTag")
                                      : t("timeline.signalBadge")}
                              </span>
                            </span>
                          ) : null}

                          {isPinned ? (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                              <PinIcon className="h-2.5 w-2.5" />
                              {t("timeline.pinBadge")}
                            </span>
                          ) : null}

                          <button
                            type="button"
                            aria-pressed={isCited}
                            onClick={() => handleToggleCite(turn.timestamp)}
                            className={`mm-focus inline-flex h-6 items-center gap-1 rounded-[4px] border px-2 font-mono text-[10px] font-semibold transition max-md:h-9 max-md:px-2.5 ${
                              isCited
                                ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                                : "border-white/[0.10] bg-white/[0.03] text-zinc-300 hover:border-amber-400/50 hover:text-amber-200"
                            }`}
                          >
                            {isCited ? (
                              <>
                                <CheckIcon className="h-3 w-3 text-amber-300" />
                                <span>
                                  {t("mirror.cited", { ts: turn.timestamp })}
                                </span>
                              </>
                            ) : (
                              <>
                                <CitationIcon className="h-3 w-3" />
                                <span>
                                  {t("mirror.cite", { ts: turn.timestamp })}
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 text-sm font-medium leading-6 text-zinc-200">
                        “{turn.text}”
                      </p>

                      {isPinned && jotText ? (
                        <div className="mt-2.5 flex items-start gap-1.5 rounded-[6px] border border-sky-400/20 bg-sky-500/[0.06] px-2.5 py-1.5 text-[11px] leading-4 text-sky-200/90">
                          <NoteIcon className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                          <div>
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                              {t("predict.jotYourNote")}:{" "}
                            </span>
                            <span>{jotText}</span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Observation & Shift Cards */}
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3.5">
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  {t("inspector.observation")}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-zinc-400">
                  {activeMoment.observation}
                </p>
              </div>
              <div className="rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3.5">
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  {t("inspector.shift")}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-zinc-400">
                  {activeMoment.otherSpeakerShift}
                </p>
              </div>
            </div>

            {/* Collapsible One-Line Tradeoff Read + Collapsed Interaction Dynamics */}
            <div className="space-y-3">
              <details className="group rounded-[8px] border border-white/[0.08] bg-[#0D1016] [&_summary::-webkit-details-marker]:hidden">
                <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[8px] px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="rounded-[4px] border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                      {t("mirror.tradeoffToggle")}
                    </span>
                    <span className="text-xs font-medium text-zinc-200">
                      {analysis.oneLineMirror.tradeoffSummary}
                    </span>
                  </div>
                  <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="grid gap-3 rounded-b-[8px] border-t border-white/[0.08] bg-[#0A0C10] p-3.5 text-xs leading-5 sm:grid-cols-2">
                  <div className="rounded-[7px] border border-emerald-400/25 bg-[#101518] p-3">
                    <p className="font-semibold text-emerald-300">
                      {t("mirror.strengthLabel")}
                    </p>
                    <p className="mt-1 text-zinc-300">
                      {analysis.oneLineMirror.strengthSide}
                    </p>
                  </div>
                  <div className="rounded-[7px] border border-orange-400/25 bg-[#151110] p-3">
                    <p className="font-semibold text-orange-300">
                      {t("mirror.costLabel")}
                    </p>
                    <p className="mt-1 text-zinc-300">
                      {analysis.oneLineMirror.costSide}
                    </p>
                  </div>
                </div>
              </details>

              <InteractionDynamicsPanel moment={activeMoment} />
            </div>
          </div>

          {/* C2: Sticky Calibration Form + Anti-Collusion */}
          <div className="min-w-0 space-y-5 border-t border-white/[0.08] pt-5 lg:sticky lg:top-[72px] lg:self-start lg:max-h-[calc(100dvh-88px)] lg:overflow-y-auto score-scroll lg:border-l lg:border-t-0 lg:pl-6 lg:pr-1 lg:pt-0">
            <div>
              <p className="mm-eyebrow">{t("inspector.constructTitle")}</p>
              <p className="font-display mt-2 text-lg font-bold leading-7 text-[#F4F5F7]">
                {activeMoment.reflectionPrompt}
              </p>
            </div>

            {/* 3-way Stance Radiogroup */}
            <div
              role="radiogroup"
              aria-label={t("inspector.constructTitle")}
              className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
            >
              {stanceButtons.map((btn) => {
                const selected = currentReflection.stance === btn.value;
                return (
                  <button
                    key={btn.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setAntiCollusionFlash(false);
                      updateReflection(activeMoment.id, {
                        stance: btn.value,
                        refined: false,
                      });
                    }}
                    className={`mm-focus studio-ease inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border px-3 py-2.5 text-left text-xs font-semibold transition-all duration-150 ${
                      selected
                        ? btn.activeClass
                        : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <StanceDot stance={btn.value} />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Starter Intent Chips */}
            {activeMoment.starterIntents.length > 0 ? (
              <div className="space-y-2">
                <p className="mm-eyebrow text-zinc-400">
                  {t("inspector.starterLabel")}
                </p>
                <div className="space-y-1.5">
                  {activeMoment.starterIntents.map((intentText) => {
                    const selected = currentReflection.intent === intentText;
                    return (
                      <button
                        key={intentText}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          updateReflection(activeMoment.id, {
                            intent: selected ? "" : intentText,
                            stance:
                              currentReflection.stance === "unset"
                                ? "intent-gap"
                                : currentReflection.stance,
                            refined: false,
                          })
                        }
                        className={`mm-focus min-h-[40px] w-full rounded-[8px] border px-3.5 py-2 text-left text-xs leading-5 transition ${
                          selected
                            ? "border-sky-400/70 bg-sky-500/15 font-semibold text-sky-100"
                            : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                        }`}
                      >
                        {intentText}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Counter-Read Field with Citation Chips & §3.1 Quality Checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mm-counter-read-input"
                  className="text-xs font-semibold text-zinc-300"
                >
                  {t("inspector.contextLabel")}
                </label>
                {currentReflection.stance === "contested" ? (
                  <span
                    className={`font-mono text-[10px] font-semibold tabular-nums ${
                      substantiveLen < 8
                        ? "text-amber-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {substantiveLen} / 8+
                  </span>
                ) : null}
              </div>

              {/* Citation Token Chips Row */}
              {citedTokens.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {citedTokens.map((ts) => {
                    const matchedTurn = threadTurnByTimestamp.get(ts);
                    return (
                      <span
                        key={ts}
                        className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 font-mono text-[10px] ${
                          matchedTurn
                            ? "border-amber-400/35 bg-amber-500/10 text-amber-200"
                            : "border-white/15 bg-white/[0.04] text-zinc-400"
                        }`}
                      >
                        <span>
                          {ts} ·{" "}
                          {matchedTurn
                            ? getInitials(matchedTurn.speaker)
                            : t("mirror.citeMissing")}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleCite(ts)}
                          aria-label={`${ts} ${t("mirror.carryUndo")}`}
                          className="mm-focus rounded-full p-0.5 transition hover:bg-white/10 hover:text-white"
                        >
                          <XIcon className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : null}

              <textarea
                id="mm-counter-read-input"
                ref={contextTextareaRef}
                value={currentReflection.context}
                onSelect={syncTextareaCursor}
                onClick={syncTextareaCursor}
                onKeyUp={syncTextareaCursor}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  lastCursorRef.current = {
                    momentId: activeMoment.id,
                    start: e.target.selectionStart ?? nextVal.length,
                    end: e.target.selectionEnd ?? nextVal.length,
                  };
                  if (stripCitationTokens(nextVal).length >= 8) {
                    setAntiCollusionFlash(false);
                  }
                  updateReflection(activeMoment.id, {
                    context: nextVal,
                    refined: false,
                  });
                }}
                placeholder={t("inspector.contextPlaceholder")}
                className={`mm-focus h-28 w-full resize-none rounded-[8px] border bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] placeholder:text-zinc-500 transition ${
                  contestedHardBlocked
                    ? antiCollusionFlash
                      ? "border-amber-400 ring-2 ring-amber-400/40 focus:border-amber-400"
                      : "border-amber-400/60 focus:border-amber-400"
                    : "border-white/[0.1] focus:border-white/40"
                }`}
              />

              {/* §3.1 3-Row Quality Checklist & Non-Blocking Filler Warning */}
              {currentReflection.stance === "contested" ? (
                <div className="space-y-1.5 rounded-[8px] border border-white/[0.07] bg-[#0B0D12] px-3 py-2.5 text-[11px]">
                  {/* Row 1: Substantive length >= 8 (Hard block) */}
                  <div className="flex items-center gap-2">
                    {substantiveLen >= 8 ? (
                      <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    ) : (
                      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full border ${
                            antiCollusionFlash
                              ? "border-amber-300 bg-amber-400/40"
                              : "border-zinc-500"
                          }`}
                        />
                      </span>
                    )}
                    <span
                      className={
                        substantiveLen >= 8
                          ? "text-emerald-200"
                          : antiCollusionFlash
                            ? "font-semibold text-amber-200"
                            : "text-zinc-400"
                      }
                    >
                      {t("mirror.q.len")}
                    </span>
                  </div>

                  {/* Row 2: Substantive context (Non-blocking warning) */}
                  <div className="flex items-center gap-2">
                    {isLowEffort ? (
                      <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    ) : substantiveLen >= 8 ? (
                      <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    ) : (
                      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full border border-zinc-500"
                        />
                      </span>
                    )}
                    <span
                      className={
                        isLowEffort
                          ? "text-amber-200"
                          : substantiveLen >= 8
                            ? "text-emerald-200"
                            : "text-zinc-400"
                      }
                    >
                      {t("mirror.q.filler")}
                    </span>
                  </div>

                  {/* Row 3: Cites a turn (Recommended, non-blocking) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {citedTokens.length > 0 ? (
                        <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      ) : (
                        <CitationIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span
                        className={
                          citedTokens.length > 0
                            ? "text-emerald-200"
                            : "text-zinc-400"
                        }
                      >
                        {t("mirror.q.cite")}
                      </span>
                    </div>
                    {citedTokens.length === 0 ? (
                      <span className="rounded-[4px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {t("mirror.q.recommended")}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Non-blocking low-effort filler quality warning */}
            {currentReflection.stance === "contested" && isLowEffort ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-[8px] border border-amber-400/45 bg-amber-500/15 p-3 text-[11px] leading-5 text-amber-100"
              >
                <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{t("mirror.q.fillerHint")}</span>
              </div>
            ) : null}

            {/* Anti-Collusion Explicit Warning when Disputing */}
            {currentReflection.stance === "contested" ? (
              <div
                aria-live={
                  antiCollusionFlash && contestedHardBlocked
                    ? "assertive"
                    : "off"
                }
                className={`flex items-start gap-2 rounded-[8px] border p-3 text-[11px] leading-5 transition ${
                  antiCollusionFlash && contestedHardBlocked
                    ? "border-amber-400 bg-amber-500/20 text-amber-100"
                    : "border-amber-400/35 bg-amber-500/10 text-amber-200"
                }`}
              >
                <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{t("inspector.antiCollusionWarn")}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={
                  isCurrentRefining ||
                  (!canApply && currentReflection.stance !== "contested")
                }
                onClick={() => {
                  if (
                    currentReflection.stance === "contested" &&
                    substantiveLen < 8
                  ) {
                    recordContestedBlocked();
                    setAntiCollusionFlash(true);
                    contextTextareaRef.current?.focus();
                    return;
                  }
                  setAntiCollusionFlash(false);
                  void refineMoment(activeMoment.id);
                }}
                className={`mm-focus inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold transition active:scale-[0.98] ${
                  contestedHardBlocked
                    ? "border border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    : "bg-[#F4F5F7] text-[#0A0B0D] hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                }`}
              >
                <span>
                  {isCurrentRefining
                    ? t("inspector.applying")
                    : t("inspector.apply")}
                </span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
              {currentReflection.refined && !isCurrentRefining ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                  <CheckIcon className="h-3.5 w-3.5" />
                  {t("inspector.applied")}
                </span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* ===================================================================== */}
      {/* Bottom Step Navigation                                                */}
      {/* ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          onClick={() => router.push("/predict")}
          className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("mirror.back")}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push("/takeaway")}
          className="mm-focus studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98]"
        >
          <span>{t("mirror.next")}</span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
