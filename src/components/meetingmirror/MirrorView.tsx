"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  isHotspotRevisit,
  isHotspotSplit,
  type DivergenceHotspot,
  type DivergenceType,
  type MediationMode,
  type ReactionFeel,
} from "@/lib/rashomon";
import type { DecisionLedgerRow } from "@/lib/ledger";
import {
  MeetingScoreTimeline,
  type FlowMarker,
  type FlowReaction,
} from "./MeetingScoreTimeline";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { DecisionLedgerRail, LedgerStatusChip } from "./DecisionLedgerRail";
import { Chip, InteractionDynamicsPanel, PageIntro, PersonAvatar, RoleTag } from "./primitives";
import { SIGNAL_LABEL_KEY } from "./lib";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CitationIcon,
  EyeIcon,
  EyeOffIcon,
  PerceptionArt,
  RefreshIcon,
  ScissorsIcon,
  ShieldIcon,
  UsersIcon,
  WaitingPairArt,
  type PerceptionKind,
} from "./icons";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const DIV_TYPE_KEY: Record<DivergenceType, MessageKey> = {
  "false-consensus": "mirror.divType.false-consensus",
  "silent-dissent": "mirror.divType.silent-dissent",
  "salience-split": "mirror.divType.salience-split",
  "aligned-anchor": "mirror.divType.aligned-anchor",
};

const LIKERT_VALUES: readonly LikertValue[] = [1, 2, 3, 4, 5, 6, 7];
const MODE_PROBE_KEYS = ["W1", "W2", "W3"] as const;
const MIN_REASON = 8;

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

function hotspotKind(h: DivergenceHotspot): PerceptionKind {
  if (isHotspotSplit(h)) return "split";
  if (isHotspotRevisit(h)) return "revisit";
  return "matched";
}

const FEEL_DOT: Record<ReactionFeel, string> = {
  aligned: "h-2.5 w-2.5 rounded-full bg-emerald-400",
  unresolved: "h-2.5 w-2.5 rounded-full ring-2 ring-orange-400",
  cutoff: "h-2 w-2 rotate-45 rounded-[2px] bg-orange-400",
  unmarked: "h-0.5 w-2.5 rounded-full bg-zinc-500",
};

/** One item the user steps through: a hotspot (with team) or a moment (solo). */
type CompareItem = {
  id: string;
  momentId: string | null;
  anchorTurnId: string | null;
  title: string;
  kind: PerceptionKind;
  hotspot: DivergenceHotspot | null;
  turns: TranscriptTurn[];
};

/* ------------------------------------------------------------------ */
/* Research-only probe (W1–W3)                                         */
/* ------------------------------------------------------------------ */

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
    mediationMode === "mediated" ? t("mediation.mediatedBtn") : t("mediation.rawBtn");
  const unansweredCount = MODE_PROBE_KEYS.filter((k) => rating[k] === null).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-zinc-200">
          {t("probe.modeTitle", { mode: modeLabel })}
        </span>
        <span className="text-[13px] tabular-nums text-zinc-500">
          {unansweredCount > 0 ? t("probe.unanswered", { n: unansweredCount }) : "3 / 3"}
        </span>
      </div>

      {isTargetMismatch && lockedIndexLabel ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-[13px] leading-5 text-amber-100"
        >
          <span className="flex min-w-0 flex-1 items-start gap-2">
            <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            {t("probe.targetLockedHint", { index: lockedIndexLabel })}
          </span>
          {onJumpToTarget ? (
            <button
              type="button"
              onClick={onJumpToTarget}
              className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
            >
              {t("probe.jumpTarget", { index: lockedIndexLabel })}
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className={`grid gap-3 ${isTargetMismatch ? "opacity-55" : ""}`}>
        {MODE_PROBE_KEYS.map((itemKey) => {
          const labelId = `mm-mode-probe-${mediationMode}-${itemKey}`;
          const selectedVal = rating[itemKey];
          return (
            <div
              key={itemKey}
              className="space-y-3 rounded-[12px] border border-white/[0.07] bg-[#0D1016] p-4"
            >
              <p id={labelId} className="text-sm leading-6 text-zinc-200">
                {t(`probe.${itemKey}` as MessageKey)}
              </p>
              <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-7 gap-1.5">
                {LIKERT_VALUES.map((val, idx) => {
                  const isSelected = selectedVal === val;
                  return (
                    <button
                      key={val}
                      ref={(el) => {
                        if (!itemRefs.current[itemKey]) itemRefs.current[itemKey] = [];
                        itemRefs.current[itemKey][idx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected || (selectedVal === null && idx === 0) ? 0 : -1}
                      disabled={isTargetMismatch}
                      onClick={() => {
                        if (!isTargetMismatch) onSelect(itemKey, val);
                      }}
                      onKeyDown={(e) => {
                        if (isTargetMismatch) return;
                        let next = -1;
                        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                          next = (idx + 1) % LIKERT_VALUES.length;
                        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                          next = (idx - 1 + LIKERT_VALUES.length) % LIKERT_VALUES.length;
                        }
                        if (next >= 0) {
                          e.preventDefault();
                          onSelect(itemKey, LIKERT_VALUES[next]);
                          itemRefs.current[itemKey]?.[next]?.focus();
                        }
                      }}
                      className={`mm-focus-recall h-10 rounded-[10px] border text-sm tabular-nums transition disabled:cursor-not-allowed ${
                        isSelected
                          ? "border-sky-400 bg-sky-500/20 font-semibold text-[#F4F5F7]"
                          : "border-white/[0.08] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{t("probe.low")}</span>
                <span>{t("probe.high")}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

type PaneTab = "moment" | "chat";

export function MirrorView() {
  const router = useRouter();
  const { t } = useLang();
  const {
    parsedTranscript,
    prediction,
    analysis,
    calibration,
    hasStartedSession,
    isHydrated,
    isAnalyzing,
    error,
    retryAnalyze,
    mirrorMode,
    mediationMode,
    setMediationMode,
    rawRevealConsented,
    setRawRevealConsented,
    studyCondition,
    isResearchMode,
    participantId,
    facilitatorUnlocked,
    validTeamPackets,
    expectedPeerCount,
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
    uiFlags,
    setUiFlag,
    isRefining,
    refineMoment,
    attendeeProfiles,
    topics,
    decisionLedger,
  } = useMeetingMirror();

  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [selectedSelfTurnId, setSelectedSelfTurnId] = useState<string | null>(null);
  const [showTeamPanel, setShowTeamPanel] = useState(false);
  const [pendingRawConsent, setPendingRawConsent] = useState(false);
  const [reasonFlash, setReasonFlash] = useState(false);
  const [paneTab, setPaneTab] = useState<PaneTab>("moment");
  const [rowFocus, setRowFocus] = useState<{ rowId: string; standalone: boolean } | null>(null);
  const [scrollTarget, setScrollTarget] = useState<{ turnId: string; nonce: number } | null>(null);

  const c2ScopeKey = `${studyCondition ?? "free"}:${participantId.trim()}`;
  const [c2PreviewBypass, setC2PreviewBypass] = useState(false);
  const [prevC2ScopeKey, setPrevC2ScopeKey] = useState(c2ScopeKey);
  if (prevC2ScopeKey !== c2ScopeKey) {
    setPrevC2ScopeKey(c2ScopeKey);
    if (c2PreviewBypass) setC2PreviewBypass(false);
  }

  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const lastCursorRef = useRef<{ momentId: string; start: number; end: number } | null>(null);
  const chatBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isHydrated) return;
    if (!analysis && !isAnalyzing && !hasStartedSession) {
      router.replace("/");
      return;
    }
    if (hasStartedSession && !analysis && !isAnalyzing && !error) {
      void retryAnalyze();
    }
  }, [isHydrated, analysis, isAnalyzing, hasStartedSession, error, retryAnalyze, router]);

  const turns = parsedTranscript.turns;
  const turnById = useMemo(() => {
    const map = new Map<string, TranscriptTurn>();
    for (const tr of turns) map.set(tr.id, tr);
    return map;
  }, [turns]);

  const speakerIndex = useMemo(() => {
    const order: string[] = [];
    for (const tr of turns) if (!order.includes(tr.speaker)) order.push(tr.speaker);
    const focusName = analysis?.focusPerson ?? "";
    const fi = order.findIndex((s) => isSameName(s, focusName));
    if (fi > 0) order.unshift(order.splice(fi, 1)[0]);
    return new Map(order.map((s, i) => [s, i] as const));
  }, [turns, analysis?.focusPerson]);

  /* Public role tags (speaker contexts only: map tracks + chat bubbles). */
  const roleTags = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of attendeeProfiles) if (a.roleTag?.trim()) map[a.name] = a.roleTag;
    return map;
  }, [attendeeProfiles]);

  const isTeamView = mirrorMode === "rashomon" && rashomonPack.hotspots.length > 0;

  const items: CompareItem[] = useMemo(() => {
    if (!analysis) return [];
    if (isTeamView) {
      return rashomonPack.hotspots.map((h) => ({
        id: h.id,
        momentId: analysis.moments.some((m) => m.id === h.linkedMomentId)
          ? h.linkedMomentId
          : analysis.moments[0]?.id ?? null,
        anchorTurnId: h.anchorTurnId,
        title: h.title,
        kind: hotspotKind(h),
        hotspot: h,
        turns: getTurnsForMoment(turns, h.turnIds, h.timestampStart, h.timestampEnd),
      }));
    }
    return analysis.moments.map((m) => {
      const mt = getTurnsForMoment(turns, m.turnIds, m.timestampStart, m.timestampEnd);
      return {
        id: m.id,
        momentId: m.id,
        anchorTurnId: mt[0]?.id ?? null,
        title: m.title,
        kind: (calibration?.alignedMomentIds.includes(m.id) ? "matched" : "split") as PerceptionKind,
        hotspot: null,
        turns: mt,
      };
    });
  }, [analysis, calibration?.alignedMomentIds, isTeamView, rashomonPack.hotspots, turns]);

  const activeItem: CompareItem | null = useMemo(() => {
    if (items.length === 0) return null;
    if (isTeamView && selectedHotspotId) {
      const hit = items.find((it) => it.id === selectedHotspotId);
      if (hit) return hit;
    }
    if (activeMoment) {
      const linked = items.find((it) => it.momentId === activeMoment.id);
      if (linked) return linked;
    }
    return items[0];
  }, [items, isTeamView, selectedHotspotId, activeMoment]);

  /* Keep the chat pane scrolled to the remark being discussed. */
  const activeAnchorId = activeItem?.anchorTurnId ?? null;
  useEffect(() => {
    const box = chatBoxRef.current;
    const targetId = scrollTarget?.turnId ?? activeAnchorId;
    if (!box || !targetId) return;
    const el = box.querySelector<HTMLElement>(`[data-chat-turn="${targetId}"]`);
    if (!el) return;
    box.scrollTop = Math.max(0, el.offsetTop - box.clientHeight / 3);
  }, [scrollTarget, activeAnchorId, paneTab]);

  const activeIndex = activeItem ? Math.max(0, items.findIndex((it) => it.id === activeItem.id)) : 0;
  const itemMoment =
    analysis && activeItem?.momentId
      ? analysis.moments.find((m) => m.id === activeItem.momentId) ?? null
      : null;

  /* ---------------- loading ---------------- */
  if (!isHydrated) return null;
  if (!analysis || !calibration) {
    if (isAnalyzing || hasStartedSession) {
      if (error && !isAnalyzing) {
        return (
          <div className="mx-auto flex max-w-[480px] flex-col items-center gap-4 py-24 text-center">
            <WaitingPairArt className="h-20 w-32" />
            <p className="text-[15px] leading-7 text-zinc-300">{t("predict.error")}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void retryAnalyze()}
                className="mm-cta mm-focus !min-h-10 px-5 !text-sm"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>{t("predict.retry")}</span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mm-cta-ghost mm-focus !min-h-10 px-4 !text-sm"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" />
                <span>{t("predict.back")}</span>
              </button>
            </div>
          </div>
        );
      }
      return (
        <div className="mx-auto flex max-w-[480px] flex-col items-center gap-4 py-24 text-center">
          <WaitingPairArt className="h-20 w-32" />
          <p className="text-lg font-semibold text-[#F4F5F7]">
            {studyCondition === "C0" ? t("study.c0Loading") : t("predict.waiting")}
          </p>
          <RefreshIcon className="h-4 w-4 animate-spin text-zinc-500" />
        </div>
      );
    }
    return null;
  }

  /* ---------------- shared selection ---------------- */
  function selectItem(it: CompareItem) {
    setSelectedSelfTurnId(null);
    setPendingRawConsent(false);
    setReasonFlash(false);
    setRowFocus(null);
    setScrollTarget(null);
    if (it.hotspot) {
      setSelectedHotspotId(it.id);
      setActiveTurnId(it.anchorTurnId);
    } else {
      setSelectedHotspotId(null);
      setActiveTurnId(null);
    }
    if (it.momentId) setActiveMomentId(it.momentId);
  }

  function stepItem(delta: -1 | 1) {
    if (items.length <= 1) return;
    selectItem(items[(activeIndex + delta + items.length) % items.length]);
  }

  function scrollChatTo(turnId: string) {
    setActiveTurnId(turnId);
    setScrollTarget((prev) => ({ turnId, nonce: (prev?.nonce ?? 0) + 1 }));
  }

  /* ---------------- C0: summary-only baseline ---------------- */
  if (studyCondition === "C0") {
    const c0Turns = activeMoment
      ? getTurnsForMoment(turns, activeMoment.turnIds, activeMoment.timestampStart, activeMoment.timestampEnd)
      : [];
    const c0Note = activeMoment ? reflections[activeMoment.id]?.context ?? "" : "";
    return (
      <div className="mx-auto max-w-[880px] space-y-8 pb-28 pt-2 sm:pt-4">
        <PageIntro step={t("study.c0StepLabel")} title={t("study.c0Heading")} desc={t("study.c0DescBanner")} />

        <section className="mm-minutes-card space-y-4" aria-labelledby="mm-c0-summary">
          <div className="space-y-1">
            <h2 id="mm-c0-summary" className="text-[13px] font-semibold text-zinc-300">
              {t("ws.summaryView")}
            </h2>
            <p className="text-xs text-zinc-500">{t("mirror.r3.c0Note")}</p>
          </div>
          <p className="text-base leading-7 text-zinc-200">{analysis.oneLineMirror.tradeoffSummary}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[12px] border border-white/[0.05] bg-black/10 p-4">
              <p className="mm-label">{t("mirror.strengthLabel")}</p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-400">{analysis.oneLineMirror.strengthSide}</p>
            </div>
            <div className="rounded-[12px] border border-white/[0.05] bg-black/10 p-4">
              <p className="mm-label">{t("mirror.costLabel")}</p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-400">{analysis.oneLineMirror.costSide}</p>
            </div>
          </div>
          <p className="text-sm leading-6 text-zinc-400">
            <span className="text-zinc-300">{t("mirror.gapVoice")}: {analysis.constrainedVoice.speaker}</span>
            {" · "}
            {analysis.constrainedVoice.evidence}
          </p>
        </section>

        {analysis.moments.length > 0 ? (
          <MomentChips
            label={t("compare.chipsLabel")}
            items={analysis.moments.map((m, i) => ({
              id: m.id,
              label: t("compare.momentLabel", { n: i + 1 }),
              title: m.title,
              tone: "neutral" as const,
              done: Boolean(reflections[m.id]?.refined),
              active: activeMoment?.id === m.id,
            }))}
            onSelect={(id) => setActiveMomentId(id)}
          />
        ) : null}

        {activeMoment ? (
          <section className="mm-card space-y-5 p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-[#F4F5F7]">{activeMoment.title}</h2>
            <ChatList
              turns={c0Turns}
              focusPerson={analysis.focusPerson}
              speakerIndex={speakerIndex}
              roleTags={roleTags}
              meLabel={t("compare.chatMe")}
              cutLabel={t("compare.chatCut")}
              shortLabel={t("compare.chatShort")}
            />
            <div className="space-y-3 border-t border-white/[0.06] pt-4">
              <p className="text-sm leading-6 text-zinc-300">
                <span className="mm-label mr-2">{t("inspector.observation")}</span>
                {activeMoment.observation}
              </p>
              <p className="text-sm leading-6 text-zinc-400">
                <span className="mm-label mr-2">{t("inspector.shift")}</span>
                {activeMoment.otherSpeakerShift}
              </p>
            </div>
            <label className="block space-y-2">
              <span className="text-sm font-medium text-zinc-200">{t("study.c0NoteLabel")}</span>
              <textarea
                value={c0Note}
                onChange={(e) =>
                  updateReflection(activeMoment.id, {
                    stance: "confirmed",
                    context: e.target.value,
                    refined: Boolean(e.target.value.trim()),
                  })
                }
                rows={3}
                placeholder={t("study.c0NotePlaceholder")}
                className="mm-focus w-full resize-y rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3.5 text-sm leading-6 text-[#F4F5F7] placeholder:text-zinc-500"
              />
            </label>
          </section>
        ) : null}

        <BottomBar
          backLabel={t("mirror.back")}
          onBack={() => router.push("/")}
          nextLabel={t("mirror.next")}
          onNext={() => router.push("/takeaway")}
        />
      </div>
    );
  }

  /* ---------------- protection / research gates ---------------- */
  const packOrigin = rashomonPack.origin ?? "preset";
  const namesLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const isProtectedView = mediationMode === "mediated" || namesLocked;
  const c2PacketsSatisfied =
    packOrigin === "real-merged" && validTeamPackets.length >= expectedPeerCount;
  const needsC2PacketGate =
    isResearchMode &&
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

  if (needsC2PacketGate) {
    return (
      <div className="mx-auto max-w-[880px] space-y-8 pb-16 pt-2 sm:pt-4">
        <section aria-labelledby="mm-c2-gate-title" className="mm-card space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <WaitingPairArt className="h-20 w-32" />
            <h1 id="mm-c2-gate-title" className="text-2xl font-semibold text-[#F4F5F7]">
              {t("mirror.c2GateTitle")}
            </h1>
            <p className="max-w-[520px] text-sm leading-6 text-zinc-400">{t("mirror.c2GateDesc")}</p>
            <p className="text-[13px] text-zinc-500">{t("mirror.c2GateWaitingParticipant")}</p>
          </div>
          {facilitatorUnlocked ? (
            <div className="space-y-4 border-t border-white/[0.06] pt-5">
              <TeamPacketPanel />
              <button
                type="button"
                onClick={() => setC2PreviewBypass(true)}
                className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
              >
                <EyeIcon className="h-4 w-4" />
                {t("mirror.c2GatePreviewBtn")}
              </button>
            </div>
          ) : null}
        </section>
        <BottomBar backLabel={t("mirror.back")} onBack={() => router.push("/predict")} />
      </div>
    );
  }

  /* ---------------- ledger row ↔ compare item ---------------- */
  const topicById = new Map(topics.map((tp) => [tp.id, tp] as const));
  function rowForItem(it: CompareItem): DecisionLedgerRow | null {
    if (it.hotspot) {
      const byHotspot = decisionLedger.find((r) => r.linkedHotspotId === it.hotspot?.id);
      if (byHotspot) return byHotspot;
    }
    if (it.momentId) {
      const byMoment = decisionLedger.find((r) => r.linkedMomentId === it.momentId);
      if (byMoment) return byMoment;
    }
    if (it.anchorTurnId) {
      const anchorId = it.anchorTurnId;
      return (
        decisionLedger.find((r) => topicById.get(r.topicId)?.turnIds.includes(anchorId)) ?? null
      );
    }
    return null;
  }

  function itemForRow(row: DecisionLedgerRow): CompareItem | null {
    if (row.linkedHotspotId) {
      const hit = items.find((it) => it.hotspot?.id === row.linkedHotspotId);
      if (hit) return hit;
    }
    return items.find((it) => rowForItem(it)?.id === row.id) ?? null;
  }

  function selectRow(row: DecisionLedgerRow) {
    const it = itemForRow(row);
    if (it) {
      selectItem(it);
      setRowFocus({ rowId: row.id, standalone: false });
      return;
    }
    setPendingRawConsent(false);
    setRowFocus({ rowId: row.id, standalone: true });
    const firstTurn = topicById.get(row.topicId)?.turnIds[0];
    if (firstTurn) scrollChatTo(firstTurn);
  }

  const activeRow: DecisionLedgerRow | null = rowFocus
    ? decisionLedger.find((r) => r.id === rowFocus.rowId) ?? null
    : activeItem
      ? rowForItem(activeItem)
      : null;
  const standalone = Boolean(rowFocus?.standalone && activeRow);
  const showItem = Boolean(activeItem) && !standalone;

  function jumpToEvidence(turnId: string | undefined, ts: string) {
    const target = (turnId && turnById.get(turnId)) || turns.find((tr) => tr.timestamp === ts);
    if (!target) return;
    setPaneTab("chat");
    scrollChatTo(target.id);
  }

  /* ---------------- reflection state ---------------- */
  const momentId = showItem ? itemMoment?.id ?? null : null;
  const reflection = momentId
    ? reflections[momentId] ?? { stance: "unset" as const, intent: "", context: "", refined: false }
    : null;
  const isSaving = momentId ? isRefining[momentId] ?? false : false;
  const citedSet = new Set(reflection ? extractCitationTimestamps(reflection.context) : []);
  const substantiveLen = reflection ? stripCitationTokens(reflection.context).length : 0;
  const isLowEffort =
    Boolean(reflection) && substantiveLen >= MIN_REASON && isLowEffortRationale(reflection!.context);
  const contestedBlocked = Boolean(
    reflection && reflection.stance === "contested" && substantiveLen < MIN_REASON,
  );
  const canSave = Boolean(
    reflection &&
      (reflection.stance === "confirmed" ||
        reflection.stance === "contested" ||
        (reflection.stance === "intent-gap" &&
          (reflection.intent.trim().length > 0 || reflection.context.trim().length > 0))),
  );

  const doneCount = items.filter((it) => it.momentId && reflections[it.momentId]?.refined).length;

  function handleSave() {
    if (!momentId || !reflection) return;
    if (reflection.stance === "contested" && substantiveLen < MIN_REASON) {
      recordContestedBlocked();
      setReasonFlash(true);
      reasonRef.current?.focus();
      return;
    }
    setReasonFlash(false);
    void refineMoment(momentId);
  }

  function handleToggleCite(ts: string) {
    if (!momentId || !reflection) return;
    let next: string;
    if (citedSet.has(ts)) {
      next = removeCitationToken(reflection.context, ts);
    } else {
      const cursor =
        lastCursorRef.current?.momentId === momentId
          ? { start: lastCursorRef.current.start, end: lastCursorRef.current.end }
          : null;
      next = insertCitationToken(reflection.context, ts, cursor);
      lastCursorRef.current = null;
    }
    if (stripCitationTokens(next).length >= MIN_REASON) setReasonFlash(false);
    updateReflection(momentId, { context: next, refined: false });
  }

  function syncCursor() {
    const el = reasonRef.current;
    if (!el || !momentId) return;
    lastCursorRef.current = {
      momentId,
      start: el.selectionStart ?? el.value.length,
      end: el.selectionEnd ?? el.value.length,
    };
  }

  function requestNames(show: boolean) {
    if (!show) {
      setPendingRawConsent(false);
      setMediationMode("mediated");
      return;
    }
    if (namesLocked) return;
    if (mediationMode === "raw" || rawRevealConsented) {
      setPendingRawConsent(false);
      setMediationMode("raw");
      return;
    }
    setPendingRawConsent(true);
  }

  function confirmNames() {
    setRawRevealConsented(true);
    setPendingRawConsent(false);
    setUiFlag("rawWarningSeen", true);
    setMediationMode("raw");
  }

  /* ---------------- probe target lock ---------------- */
  const lockedIdx = withinModeProbe.targetHotspotId
    ? rashomonPack.hotspots.findIndex((h) => h.id === withinModeProbe.targetHotspotId)
    : -1;
  const lockedIndexLabel = lockedIdx >= 0 ? String(lockedIdx + 1) : "1";
  const isProbeTargetMismatch = Boolean(
    withinModeProbe.targetHotspotId && activeItem?.hotspot?.id !== withinModeProbe.targetHotspotId,
  );
  function jumpToLocked() {
    const target = items.find((it) => it.id === withinModeProbe.targetHotspotId);
    if (target) selectItem(target);
  }

  /* ---------------- derived for the card ---------------- */
  const hotspot = showItem ? activeItem?.hotspot ?? null : null;
  const markedSet = new Set(prediction.markedTurnIds);
  const youCaught = activeItem
    ? activeItem.hotspot
      ? activeItem.hotspot.turnIds.some((id) => markedSet.has(id))
      : calibration.alignedMomentIds.includes(activeItem.id)
    : false;
  const isCarried = hotspot ? carriedBridges.some((b) => b.hotspotId === hotspot.id) : false;
  const carryFull = carriedBridges.length >= 3 && !isCarried;
  const anchorTurn =
    showItem && activeItem?.anchorTurnId ? turnById.get(activeItem.anchorTurnId) : undefined;
  const activeTopic = activeRow ? topicById.get(activeRow.topicId) : undefined;

  const summaryLine = isTeamView
    ? t("compare.summaryTeam", { total: items.length, split: rashomonSummary.splitHotspotCount })
    : t("compare.summarySolo", { total: items.length, hit: calibration.alignedMomentIds.length });

  const statusKey: Record<PerceptionKind, MessageKey> = {
    split: "compare.statusSplit",
    matched: "compare.statusMatched",
    revisit: "compare.statusRevisit",
  };
  const chipTone: Record<PerceptionKind, "orange" | "emerald" | "amber"> = {
    split: "orange",
    matched: "emerald",
    revisit: "amber",
  };

  const markers: FlowMarker[] = items
    .filter((it) => it.anchorTurnId)
    .map((it, i) => ({
      id: it.id,
      turnId: it.anchorTurnId as string,
      label: String(i + 1),
      tone: it.kind,
      active: !standalone && it.id === activeItem?.id,
    }));

  /* Per-person reactions only ever reach the DOM in the names-shown view. */
  const reactions: FlowReaction[] =
    isTeamView && !isProtectedView
      ? rashomonPack.hotspots.flatMap((h) =>
          h.reactions.map((r) => ({ turnId: h.anchorTurnId, speaker: r.speaker, feel: r.feel })),
        )
      : [];

  const momentTurnIds = new Set(
    standalone ? activeTopic?.turnIds ?? [] : activeItem?.turns.map((tr) => tr.id) ?? [],
  );

  const selfFlaggedTurns = calibration.selfFlaggedTurnIds
    .map((id) => turnById.get(id))
    .filter((tr): tr is TranscriptTurn => Boolean(tr));
  const selfThread = (() => {
    if (!selectedSelfTurnId) return [];
    const idx = turns.findIndex((tr) => tr.id === selectedSelfTurnId);
    if (idx < 0) return [];
    return turns.slice(Math.max(0, idx - 1), Math.min(turns.length, idx + 2));
  })();

  const feelText: Record<ReactionFeel, string> = {
    aligned: t("predict.feelAligned"),
    unresolved: t("predict.feelUnresolved"),
    cutoff: t("predict.feelCutoff"),
    unmarked: t("mirror.unmarkedTag"),
  };

  const stanceCards: { value: Exclude<MomentStance, "unset">; title: string; sub: string; tone: string }[] = [
    {
      value: "confirmed",
      title: t("inspector.stanceConfirmed"),
      sub: t("compare.stanceMissedSub"),
      tone: "border-emerald-400/70 bg-emerald-500/10",
    },
    {
      value: "intent-gap",
      title: t("inspector.stanceIntentGap"),
      sub: t("compare.stanceMeantSub"),
      tone: "border-sky-400/70 bg-sky-500/10",
    },
    {
      value: "contested",
      title: t("inspector.stanceContested"),
      sub: t("compare.stanceDifferSub"),
      tone: "border-amber-400/70 bg-amber-500/10",
    },
  ];

  const dissentPredLabel =
    prediction.predictedDissentClosed === null
      ? t("mirror.gapDissentUnset")
      : prediction.predictedDissentClosed;

  const minutesHeading =
    activeRow?.recordedSource === "custom-notes" ? t("ws.minutesView") : t("ws.summaryView");
  const surfaceQuote = hotspot ? hotspot.falseConsensusQuote : anchorTurn?.text ?? "";
  const openConditions = activeRow?.openConditions ?? [];

  /* ---------------- render ---------------- */
  return (
    <div className="w-full space-y-6 pb-28 pt-2 sm:pt-4">
      {/* ① Header */}
      <PageIntro
        step={t("mirror.r3.eyebrow")}
        title={t("mirror.r3.title")}
        desc={items.length > 0 ? summaryLine : t("compare.noMoments")}
        aside={
          mirrorMode === "rashomon" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Chip>{originBadgeLabel}</Chip>
              <button
                type="button"
                aria-expanded={showTeamPanel}
                onClick={() => setShowTeamPanel((v) => !v)}
                className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
              >
                <UsersIcon className="h-3.5 w-3.5" />
                {isProtectedView
                  ? t("packet.mirrorToggleSealed")
                  : t("packet.mirrorToggle", { n: validTeamPackets.length })}
              </button>
            </div>
          ) : null
        }
      />

      {showTeamPanel && mirrorMode === "rashomon" ? (
        <section className="mm-card p-5 sm:p-6">
          <TeamPacketPanel />
        </section>
      ) : null}

      {/* ② Conversation map (always visible) */}
      <section aria-labelledby="mm-map-title" className="mm-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="mm-map-title" className="mm-rail-title">
              {t("ws.mapTitle")}
            </h2>
            <p className="mm-rail-purpose">{t("ws.mapPurpose")}</p>
          </div>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400" aria-label={t("ws.mapTitle")}>
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-orange-500 text-[10px] font-semibold text-[#0A0B0D]">
                1
              </span>
              {t("ws.legendSplit")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              {t("ws.legendMine")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ScissorsIcon className="h-3 w-3 text-orange-300" />
              {t("ws.legendCut")}
            </li>
            {isTeamView ? (
              <li className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                {t("ws.legendMatched")}
              </li>
            ) : null}
          </ul>
        </div>

        {!uiFlags.coachCompareSeen && items.length > 0 ? (
          <div className="mm-coach flex items-center justify-between gap-3">
            <span>{t("mirror.r3.mapCoach")}</span>
            <button
              type="button"
              onClick={() => setUiFlag("coachCompareSeen", true)}
              className="mm-focus shrink-0 rounded-[8px] px-2 py-1 text-[13px] font-medium text-sky-100 hover:bg-sky-400/10"
            >
              {t("recall.coachDismiss")}
            </button>
          </div>
        ) : null}

        <MeetingScoreTimeline
          turns={turns}
          focusPerson={analysis.focusPerson}
          mode="mirror"
          compact
          topics={topics}
          roleTags={roleTags}
          showCutIcons
          markedTurnIds={prediction.markedTurnIds}
          pinFeels={prediction.pinFeels}
          pinJots={pinJots}
          markers={markers}
          reactions={reactions}
          activeTurnId={activeTurnId}
          onTurnClick={(turn) => {
            const owner = items.find((it) => it.turns.some((tr) => tr.id === turn.id));
            if (owner && (owner.id !== activeItem?.id || standalone)) selectItem(owner);
            else if (!owner && calibration.selfFlaggedTurnIds.includes(turn.id)) {
              setSelectedSelfTurnId(turn.id);
            }
            scrollChatTo(turn.id);
          }}
          onMarkerClick={(id) => {
            const it = items.find((x) => x.id === id);
            if (it) selectItem(it);
          }}
          onKeyboardScrub={recordKeyboardScrubUsed}
        />
      </section>

      {/* Pane switch below 1280px */}
      <div
        role="tablist"
        aria-label={t("mirror.r3.tabsLabel")}
        className="grid grid-cols-2 gap-1 rounded-[14px] border border-white/[0.06] bg-[#0D1016] p-1 xl:hidden"
      >
        {(
          [
            ["moment", t("mirror.r3.tabMoment")],
            ["chat", t("mirror.r3.tabChat")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`mm-pane-tab-${key}`}
            aria-selected={paneTab === key}
            aria-controls={`mm-pane-${key}`}
            onClick={() => setPaneTab(key)}
            className={`mm-focus min-h-10 rounded-[10px] px-3 text-sm font-medium transition ${
              paneTab === key ? "bg-[#1D2230] text-[#F4F5F7]" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ③ Workspace: conversation · this moment · ledger */}
      <div className="mm-mirror-grid">
        {/* Left: actual conversation */}
        <section
          id="mm-pane-chat"
          aria-labelledby="mm-chat-title"
          className={`mm-mirror-chat-pane mm-card flex min-w-0 flex-col overflow-hidden ${
            paneTab !== "chat" ? "max-xl:hidden" : ""
          }`}
        >
          <header className="space-y-1 border-b border-white/[0.06] px-4 py-3">
            <h2 id="mm-chat-title" className="mm-rail-title">
              {t("ws.convTitle")}
            </h2>
            <p className="mm-rail-purpose">{t("mirror.r3.convPurpose")}</p>
          </header>
          <div ref={chatBoxRef} className="mm-mirror-chat score-scroll relative p-4">
            <ChatList
              turns={turns}
              focusPerson={analysis.focusPerson}
              speakerIndex={speakerIndex}
              roleTags={roleTags}
              meLabel={t("compare.chatMe")}
              cutLabel={t("compare.chatCut")}
              shortLabel={t("compare.chatShort")}
              momentTurnIds={momentTurnIds}
              activeTurnId={activeTurnId}
              markedSet={markedSet}
              jots={pinJots}
              myNoteLabel={t("compare.chatMyNote")}
              dividerBeforeId={
                isTeamView && isProtectedView && showItem ? activeItem?.anchorTurnId ?? null : null
              }
              dividerLabel={t("compare.chatDivider")}
              citedSet={citedSet}
              onCite={reflection ? handleToggleCite : undefined}
              citeLabel={t("compare.useEvidence")}
              citedLabel={t("compare.evidenceAdded")}
            />
          </div>
        </section>

        {/* Center: this moment */}
        <section
          id="mm-pane-moment"
          aria-labelledby="mm-moment-title"
          className={`mm-work-pane @container min-w-0 space-y-4 ${paneTab !== "moment" ? "max-xl:hidden" : ""}`}
        >
          {items.length > 0 ? (
            <MomentChips
              label={t("compare.chipsLabel")}
              items={items.map((it, i) => ({
                id: it.id,
                label: t("compare.momentLabel", { n: i + 1 }),
                title: it.title,
                tone: it.kind === "split" ? "orange" : it.kind === "revisit" ? "amber" : "emerald",
                done: Boolean(it.momentId && reflections[it.momentId]?.refined),
                active: !standalone && it.id === activeItem?.id,
              }))}
              onSelect={(id) => {
                const it = items.find((x) => x.id === id);
                if (it) selectItem(it);
              }}
            />
          ) : null}

          {!activeRow && !showItem ? (
            <div className="mm-card flex flex-col items-center gap-3 p-10 text-center">
              <PerceptionArt kind="matched" className="h-16 w-24" />
              <p className="max-w-[460px] text-sm leading-6 text-zinc-300">{t("compare.noMoments")}</p>
            </div>
          ) : (
            <>
              {/* heading */}
              <header className="space-y-2">
                <p className="mm-label">
                  {showItem ? t("compare.momentOf", { i: activeIndex + 1, n: items.length }) : t("mirror.r3.momentTitle")}
                  {anchorTurn ? <span className="ml-2 font-mono tabular-nums">{anchorTurn.timestamp}</span> : null}
                </p>
                <h2 id="mm-moment-title" className="text-xl font-semibold leading-snug text-[#F4F5F7]">
                  {showItem && activeItem ? activeItem.title : activeRow?.topicTitle}
                </h2>
                {activeRow ? (
                  <p className="text-[13px] text-zinc-500">
                    {t("mirror.r3.topicLine", {
                      n: activeRow.order,
                      title: activeRow.topicTitle,
                      range: activeRow.timestampRange,
                    })}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {activeRow ? <LedgerStatusChip status={activeRow.ledgerStatus} /> : null}
                  {showItem && hotspot ? (
                    <Chip tone={chipTone[activeItem!.kind]}>{t(DIV_TYPE_KEY[hotspot.divergenceType])}</Chip>
                  ) : showItem && itemMoment ? (
                    <Chip>{t(SIGNAL_LABEL_KEY[itemMoment.signalType])}</Chip>
                  ) : null}
                  {showItem ? (
                    <Chip tone={youCaught ? "sky" : "neutral"}>
                      {youCaught ? t("compare.youCaught") : t("compare.youMissed")}
                    </Chip>
                  ) : null}
                </div>
                <p className="mm-help">{t("mirror.r3.momentPurpose")}</p>
              </header>

              {/* Minutes (smooth grey) */}
              <div className="mm-minutes-card space-y-3">
                <p className="text-[13px] font-semibold text-zinc-300">{minutesHeading}</p>
                <p className="text-[15px] leading-7 text-zinc-300">
                  {activeRow?.recordedAs || itemMoment?.observation || ""}
                </p>
                {showItem && surfaceQuote ? (
                  <div className="space-y-1.5 border-t border-white/[0.05] pt-3">
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                      {t("mirror.r3.surfaceQuote")}
                      {anchorTurn ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-400">
                            {isSameName(anchorTurn.speaker, analysis.focusPerson)
                              ? t("compare.chatMe")
                              : anchorTurn.speaker}
                          </span>
                          <RoleTag tag={roleTags[anchorTurn.speaker]} />
                          <span className="font-mono tabular-nums">{anchorTurn.timestamp}</span>
                        </>
                      ) : null}
                    </p>
                    <p className="text-sm leading-6 text-zinc-400">“{surfaceQuote}”</p>
                  </div>
                ) : null}
              </div>

              {/* Open conditions (crisp orange edge) */}
              <div className="mm-open-conditions-card">
                <p className="text-[13px] font-semibold text-orange-100">{t("ws.openConditions")}</p>
                {openConditions.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-400">{t("ws.noOpen")}</p>
                ) : (
                  <ul className="mt-1">
                    {openConditions.map((c) => (
                      <li key={c.id} className="mm-condition-row">
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-medium text-[#F4F5F7]">{c.label}</p>
                          {c.why ? <p className="text-[13px] leading-5 text-zinc-400">{c.why}</p> : null}
                          {c.timestamps.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-xs text-zinc-500">{t("ws.evidence")}</span>
                              {c.timestamps.map((ts, i) => (
                                <button
                                  key={`${c.id}-${ts}-${i}`}
                                  type="button"
                                  onClick={() => jumpToEvidence(c.evidenceTurnIds[i], ts)}
                                  aria-label={t("mirror.r3.evidenceAt", { ts })}
                                  className="mm-ts-chip"
                                >
                                  {ts}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {standalone ? (
                <p className="mm-help">{t("mirror.r3.noLinkedMoment")}</p>
              ) : null}

              {/* How each remembered it */}
              {showItem && activeItem ? (
                <div className="mm-card overflow-hidden">
                  <div className="space-y-3 p-5">
                    <p className="text-[13px] font-semibold text-zinc-200">
                      {hotspot ? t("ws.teamCompare") : t("compare.conversationShows")}
                    </p>
                    <div className="flex items-start gap-3">
                      <PerceptionArt kind={activeItem.kind} className="h-12 w-[72px] shrink-0" />
                      <p className="pt-1 text-[15px] font-medium leading-6 text-[#F4F5F7]">
                        {hotspot ? t(statusKey[activeItem.kind]) : itemMoment?.observation}
                      </p>
                    </div>

                    {hotspot ? (
                      isProtectedView ? (
                        <div className="space-y-2" data-mm="protected-reactions">
                          <p className="text-sm leading-6 text-zinc-300">{hotspot.mediatedSummary}</p>
                          <p className="flex flex-wrap items-center gap-2 text-[13px] text-zinc-500">
                            <EyeOffIcon className="h-3.5 w-3.5" />
                            {namesLocked ? t("compare.namesLocked") : t("compare.namesHiddenNote")}
                            {!namesLocked ? (
                              <button
                                type="button"
                                onClick={() => requestNames(true)}
                                aria-expanded={pendingRawConsent}
                                className="mm-focus rounded-[6px] px-1.5 py-0.5 font-medium text-zinc-200 underline underline-offset-4 hover:text-white"
                              >
                                {t("compare.namesShow")}
                              </button>
                            ) : null}
                          </p>
                          {pendingRawConsent ? (
                            <div role="alertdialog" aria-label={t("mirror.rawConsentTitle")} className="mm-popover !static space-y-3 p-4">
                              <p className="text-sm leading-6 text-zinc-200">{t("compare.consentBody")}</p>
                              <div className="flex flex-wrap justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPendingRawConsent(false)}
                                  className="mm-cta mm-focus !min-h-9 !px-3 !text-[13px]"
                                >
                                  {t("compare.consentKeep")}
                                </button>
                                <button
                                  type="button"
                                  onClick={confirmNames}
                                  className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
                                >
                                  {t("compare.consentShow")}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <ul className="space-y-1.5">
                            {hotspot.reactions.map((r) => (
                              <li
                                key={r.speaker}
                                data-mm="lane-reaction"
                                className="flex items-start gap-2.5 rounded-[10px] bg-[#0D1016] px-3 py-2"
                              >
                                <span className="mt-1.5 flex w-3 shrink-0 justify-center">
                                  <span aria-hidden="true" className={FEEL_DOT[r.feel]} />
                                </span>
                                <span className="min-w-0 text-[13px] leading-5">
                                  <span className="font-medium text-zinc-100">{r.speaker}</span>
                                  <span className="text-zinc-500"> · {feelText[r.feel]}</span>
                                  {r.privateRead ? (
                                    <span className="mt-0.5 block text-zinc-400">{r.privateRead}</span>
                                  ) : null}
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="flex flex-wrap items-center gap-2 text-[13px] text-amber-200/90">
                            <AlertTriangleIcon className="h-3.5 w-3.5" />
                            {t("mirror.rawWarn")}
                            <button
                              type="button"
                              onClick={() => requestNames(false)}
                              className="mm-focus rounded-[6px] px-1.5 py-0.5 font-medium text-zinc-200 underline underline-offset-4 hover:text-white"
                            >
                              {t("compare.namesHide")}
                            </button>
                          </p>
                        </div>
                      )
                    ) : itemMoment ? (
                      <p className="text-sm leading-6 text-zinc-400">
                        <span className="mm-label mr-2">{t("inspector.shift")}</span>
                        {itemMoment.otherSpeakerShift}
                      </p>
                    ) : null}
                  </div>

                  {hotspot ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-white/[0.015] px-5 py-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="mm-label">{t("mirror.r3.carryTitle")}</p>
                        <p className="text-[15px] leading-6 text-[#F4F5F7]">{hotspot.bridgeQuestion}</p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={isCarried}
                        disabled={carryFull}
                        title={carryFull ? t("mirror.carryFull") : undefined}
                        onClick={() => toggleCarriedBridge(hotspot.id, hotspot.bridgeQuestion)}
                        className={`${isCarried ? "mm-cta-ghost" : "mm-cta"} mm-focus !min-h-10 !text-sm disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        {isCarried ? <CheckIcon className="h-4 w-4" /> : null}
                        {isCarried ? t("compare.bridgeSaved") : t("compare.bridgeSave")}
                      </button>
                      {carriedBridges.length > 0 ? (
                        <p className="w-full text-xs text-zinc-500">
                          {carryFull ? t("mirror.carryFull") : t("mirror.carryCount", { n: carriedBridges.length })}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* My view */}
              {showItem && itemMoment && reflection ? (
                <section aria-labelledby="mm-decide-title" className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <h3 id="mm-decide-title" className="text-[17px] font-semibold text-[#F4F5F7]">
                      {t("ws.myView")}
                    </h3>
                    <span className="text-[13px] tabular-nums text-zinc-500">
                      {t("compare.progress", { done: doneCount, total: items.length })}
                    </span>
                  </div>

                  <div role="radiogroup" aria-labelledby="mm-decide-title" className="grid gap-2.5 @xl:grid-cols-3">
                    {stanceCards.map((card) => {
                      const active = reflection.stance === card.value;
                      return (
                        <button
                          key={card.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setReasonFlash(false);
                            updateReflection(itemMoment.id, { stance: card.value, refined: false });
                          }}
                          className={`mm-focus flex min-h-[64px] flex-col items-start gap-1 rounded-[14px] border p-4 text-left transition @xl:min-h-[96px] ${
                            active ? card.tone : "border-white/[0.08] bg-[var(--mm-card)] hover:border-white/20"
                          }`}
                        >
                          <span className="flex w-full items-center justify-between gap-2 text-[15px] font-semibold text-[#F4F5F7]">
                            {card.title}
                            {active ? <CheckIcon className="h-4 w-4 shrink-0" /> : null}
                          </span>
                          <span className="text-[13px] leading-5 text-zinc-400">{card.sub}</span>
                        </button>
                      );
                    })}
                  </div>

                  {reflection.stance !== "unset" ? (
                    <div className="mm-card space-y-4 p-5">
                      {reflection.stance === "intent-gap" && itemMoment.starterIntents.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-zinc-200">{t("inspector.starterLabel")}</p>
                          <div className="flex flex-wrap gap-2">
                            {itemMoment.starterIntents.map((intent) => {
                              const on = reflection.intent === intent;
                              return (
                                <button
                                  key={intent}
                                  type="button"
                                  aria-pressed={on}
                                  onClick={() =>
                                    updateReflection(itemMoment.id, { intent: on ? "" : intent, refined: false })
                                  }
                                  className={`mm-focus rounded-full border px-3.5 py-2 text-[13px] transition ${
                                    on
                                      ? "border-sky-400/70 bg-sky-500/15 text-sky-100"
                                      : "border-white/[0.08] text-zinc-300 hover:border-white/25"
                                  }`}
                                >
                                  {intent}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      <label className="block space-y-2">
                        <span className="flex items-center justify-between gap-2 text-sm font-medium text-zinc-200">
                          {reflection.stance === "contested" ? t("compare.reasonLabel") : t("inspector.contextLabel")}
                          {reflection.stance === "contested" ? (
                            <span
                              className={`text-[13px] tabular-nums ${
                                substantiveLen >= MIN_REASON
                                  ? "text-emerald-300"
                                  : reasonFlash
                                    ? "font-semibold text-amber-200"
                                    : "text-zinc-500"
                              }`}
                            >
                              {t("compare.reasonCounter", { n: Math.min(substantiveLen, MIN_REASON) })}
                            </span>
                          ) : null}
                        </span>
                        <textarea
                          ref={reasonRef}
                          value={reflection.context}
                          onChange={(e) => {
                            if (stripCitationTokens(e.target.value).length >= MIN_REASON) setReasonFlash(false);
                            updateReflection(itemMoment.id, { context: e.target.value, refined: false });
                          }}
                          onSelect={syncCursor}
                          onKeyUp={syncCursor}
                          onClick={syncCursor}
                          onBlur={syncCursor}
                          rows={3}
                          aria-invalid={reasonFlash && contestedBlocked}
                          placeholder={itemMoment.reflectionPrompt}
                          className={`mm-focus w-full resize-y rounded-[12px] border bg-[#0D1016] p-3.5 text-sm leading-6 text-[#F4F5F7] placeholder:text-zinc-500 ${
                            reasonFlash && contestedBlocked ? "mm-flash border-amber-400/70" : "border-white/[0.08]"
                          }`}
                        />
                      </label>

                      <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <CitationIcon className="h-3.5 w-3.5 shrink-0" />
                        {t("compare.citeHint")}
                      </p>

                      {citedSet.size > 0 ? (
                        <p className="flex items-center gap-1.5 text-[13px] text-emerald-200/90">
                          <CitationIcon className="h-3.5 w-3.5" />
                          {Array.from(citedSet).join(" · ")}
                        </p>
                      ) : null}

                      {reflection.stance === "contested" ? (
                        <p
                          aria-live={reasonFlash && contestedBlocked ? "assertive" : "off"}
                          className={`text-[13px] leading-5 ${
                            reasonFlash && contestedBlocked ? "font-medium text-amber-200" : "text-zinc-500"
                          }`}
                        >
                          {contestedBlocked ? t("compare.reasonNeedMore") : t("compare.reasonKeptNote")}
                        </p>
                      ) : null}
                      {reflection.stance === "contested" && isLowEffort ? (
                        <p role="status" className="flex items-start gap-2 text-[13px] leading-5 text-amber-200">
                          <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          {t("mirror.q.fillerHint")}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={isSaving || !canSave}
                          onClick={handleSave}
                          className="mm-cta mm-focus !min-h-10 !text-sm disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSaving ? t("inspector.applying") : t("compare.save")}
                        </button>
                        {reflection.refined && !isSaving ? (
                          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-300">
                            <CheckIcon className="h-4 w-4" />
                            {t("inspector.applied")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {items.length > 1 ? (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepItem(-1)}
                    className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                    {t("compare.prevMoment")}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepItem(1)}
                    className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
                  >
                    {t("compare.nextMoment")}
                    <ChevronRightIcon className="h-4 w-4" />
                  </button>
                </div>
              ) : null}

              {isResearchMode && showItem && itemMoment ? (
                <InteractionDynamicsPanel moment={itemMoment} />
              ) : null}
            </>
          )}
        </section>

        {/* Right: live ledger */}
        <DecisionLedgerRail
          stage="compare"
          rows={decisionLedger}
          activeRowId={activeRow?.id ?? null}
          onRowClick={selectRow}
          cta={{ label: t("ws.goKit"), onClick: () => router.push("/takeaway") }}
        />
      </div>

      {/* ④ More to look at */}
      <div className="space-y-3">
        <Collapsible title={t("compare.guessTitle")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <GuessCard
              title={t("mirror.gapDissent")}
              guess={t("compare.youGuessed")}
              guessValue={dissentPredLabel}
              actual={t("compare.conversationShows")}
              actualValue={String(calibration.observedDissentCount)}
              matched={calibration.dissentDelta === 0}
            />
            <GuessCard
              title={t("compare.quietest")}
              guess={t("compare.youGuessed")}
              guessValue={prediction.predictedQuietSpeaker || t("mirror.gapDissentUnset")}
              actual={t("compare.conversationShows")}
              actualValue={analysis.constrainedVoice.speaker}
              matched={calibration.quietSpeakerMatched}
            />
          </div>
        </Collapsible>

        {selfFlaggedTurns.length > 0 ? (
          <Collapsible title={t("compare.selfMarksTitle", { n: selfFlaggedTurns.length })}>
            <div className="flex flex-wrap gap-2">
              {selfFlaggedTurns.map((tr) => {
                const on = selectedSelfTurnId === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setSelectedSelfTurnId(on ? null : tr.id);
                      setActiveTurnId(tr.id);
                    }}
                    className={`mm-focus inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] transition ${
                      on ? "border-sky-400/70 bg-sky-500/15 text-sky-100" : "border-white/[0.08] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
                    <span className="font-mono tabular-nums text-zinc-500">{tr.timestamp}</span>
                    {tr.speaker}
                  </button>
                );
              })}
            </div>
            {selectedSelfTurnId && selfThread.length > 0 ? (
              <div className="space-y-4 pt-2">
                <ChatList
                  turns={selfThread}
                  focusPerson={analysis.focusPerson}
                  speakerIndex={speakerIndex}
                  roleTags={roleTags}
                  meLabel={t("compare.chatMe")}
                  cutLabel={t("compare.chatCut")}
                  shortLabel={t("compare.chatShort")}
                  momentTurnIds={new Set([selectedSelfTurnId])}
                  markedSet={markedSet}
                  jots={pinJots}
                  myNoteLabel={t("compare.chatMyNote")}
                />
                <label className="block space-y-2">
                  <span className="text-sm font-medium text-zinc-200">{t("inspector.selfFlaggedPrompt")}</span>
                  <textarea
                    value={selfFlaggedNotes[selectedSelfTurnId] ?? ""}
                    onChange={(e) => setSelfFlaggedNote(selectedSelfTurnId, e.target.value)}
                    rows={2}
                    className="mm-focus w-full resize-y rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3.5 text-sm leading-6 text-[#F4F5F7]"
                  />
                </label>
                {selfFlaggedNotes[selectedSelfTurnId]?.trim() ? (
                  <p className="flex items-center gap-1.5 text-[13px] text-emerald-300">
                    <CheckIcon className="h-4 w-4" />
                    {t("inspector.selfFlaggedSaved")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </Collapsible>
        ) : null}

        <Collapsible title={t("mirror.tradeoffToggle")}>
          <p className="text-[15px] leading-7 text-zinc-200">{analysis.oneLineMirror.tradeoffSummary}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[12px] bg-[#0D1016] p-4">
              <p className="mm-label text-emerald-300/90">{t("mirror.strengthLabel")}</p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-300">{analysis.oneLineMirror.strengthSide}</p>
            </div>
            <div className="rounded-[12px] bg-[#0D1016] p-4">
              <p className="mm-label text-orange-300/90">{t("mirror.costLabel")}</p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-300">{analysis.oneLineMirror.costSide}</p>
            </div>
          </div>
        </Collapsible>

        {/* Research-only probe */}
        {isResearchMode && isTeamView ? (
          studyCondition === "C2" ? (
            <section className="mm-card space-y-4 p-5 sm:p-6">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-[#F4F5F7]">
                <ShieldIcon className="h-4 w-4 text-sky-300" />
                {t("compare.researchTitle")}
              </p>
              <ModeProbeBody
                mediationMode={mediationMode}
                rating={withinModeProbe[mediationMode]}
                lockedIndexLabel={lockedIndexLabel}
                isTargetMismatch={isProbeTargetMismatch}
                onJumpToTarget={jumpToLocked}
                onSelect={(key, val) =>
                  setWithinModeProbeItem(mediationMode, key, val, activeItem?.hotspot?.id ?? null)
                }
              />
            </section>
          ) : (
            <Collapsible title={t("probe.modeToggle")}>
              <ModeProbeBody
                mediationMode={mediationMode}
                rating={withinModeProbe[mediationMode]}
                lockedIndexLabel={lockedIndexLabel}
                isTargetMismatch={isProbeTargetMismatch}
                onJumpToTarget={jumpToLocked}
                onSelect={(key, val) =>
                  setWithinModeProbeItem(mediationMode, key, val, activeItem?.hotspot?.id ?? null)
                }
              />
            </Collapsible>
          )
        ) : null}
      </div>

      <BottomBar
        wide
        backLabel={t("mirror.back")}
        onBack={() => router.push("/predict")}
        middle={
          items.length > 0 ? (
            <span className="hidden text-[13px] tabular-nums text-zinc-500 sm:inline">
              {t("compare.progress", { done: doneCount, total: items.length })}
            </span>
          ) : null
        }
        nextLabel={t("ws.goKit")}
        onNext={() => router.push("/takeaway")}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sub components                                                      */
/* ------------------------------------------------------------------ */

function MomentChips({
  label,
  items,
  onSelect,
}: {
  label: string;
  items: {
    id: string;
    label: string;
    title: string;
    tone: "orange" | "emerald" | "amber" | "neutral";
    done: boolean;
    active: boolean;
  }[];
  onSelect: (id: string) => void;
}) {
  const dot: Record<string, string> = {
    orange: "bg-orange-400",
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    neutral: "bg-zinc-500",
  };
  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex gap-2">
        {items.map((it) => (
          <li key={it.id} className="shrink-0">
            <button
              type="button"
              aria-current={it.active ? "true" : undefined}
              title={it.title}
              onClick={() => onSelect(it.id)}
              className={`mm-focus inline-flex h-10 max-w-[260px] items-center gap-2 rounded-full border px-3.5 text-[13px] transition ${
                it.active
                  ? "border-white/40 bg-white/[0.08] text-[#F4F5F7]"
                  : "border-white/[0.08] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
              }`}
            >
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot[it.tone]}`} />
              <span className="shrink-0 font-medium">{it.label}</span>
              <span className="truncate text-zinc-500">{it.title}</span>
              {it.done ? <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}


function ChatList({
  turns,
  focusPerson,
  speakerIndex,
  roleTags,
  meLabel,
  cutLabel,
  shortLabel,
  momentTurnIds,
  activeTurnId,
  markedSet,
  jots,
  myNoteLabel,
  dividerBeforeId,
  dividerLabel,
  citedSet,
  onCite,
  citeLabel,
  citedLabel,
}: {
  turns: TranscriptTurn[];
  focusPerson: string;
  speakerIndex: Map<string, number>;
  roleTags?: Record<string, string>;
  meLabel: string;
  cutLabel: string;
  shortLabel: string;
  momentTurnIds?: Set<string>;
  activeTurnId?: string | null;
  markedSet?: Set<string>;
  jots?: Record<string, string>;
  myNoteLabel?: string;
  dividerBeforeId?: string | null;
  dividerLabel?: string;
  citedSet?: Set<string>;
  onCite?: (ts: string) => void;
  citeLabel?: string;
  citedLabel?: string;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {turns.map((tr, i) => {
        const isMe = isSameName(tr.speaker, focusPerson);
        const prevSame = i > 0 && turns[i - 1].speaker === tr.speaker;
        const marked = markedSet?.has(tr.id) ?? false;
        const cited = citedSet?.has(tr.timestamp) ?? false;
        const jot = jots?.[tr.id]?.trim();
        const inMoment = momentTurnIds ? momentTurnIds.has(tr.id) : false;
        const isActive = activeTurnId === tr.id;
        const roleTag = roleTags?.[tr.speaker];
        const bubbleClass = `mm-bubble ${isMe ? "mm-bubble-me" : "mm-bubble-other"} ${
          tr.isCutoffCandidate ? "mm-bubble-cut" : ""
        } ${cited ? "!border-emerald-400/70" : ""}`;
        const body: ReactNode = <span className="block whitespace-pre-wrap">{tr.text}</span>;
        return (
          <li key={tr.id} data-chat-turn={tr.id} className="flex flex-col gap-1.5">
            {dividerBeforeId && dividerBeforeId === tr.id && dividerLabel ? (
              <div className="mm-chat-divider py-1" role="separator">
                {dividerLabel}
              </div>
            ) : null}
            <div className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
              {!isMe ? (
                <span className={`shrink-0 ${prevSame ? "invisible" : ""}`}>
                  <PersonAvatar name={tr.speaker} index={speakerIndex.get(tr.speaker) ?? 1} size="sm" />
                </span>
              ) : null}
              <div className={`flex min-w-0 flex-1 flex-col gap-1 ${isMe ? "items-end" : "items-start"}`}>
                {!prevSame ? (
                  <span className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-zinc-500">
                    <span className="font-medium text-zinc-300">{isMe ? meLabel : tr.speaker}</span>
                    <RoleTag tag={roleTag} />
                    <span className="font-mono tabular-nums">{tr.timestamp}</span>
                  </span>
                ) : null}
                {onCite ? (
                  <button
                    type="button"
                    data-moment={inMoment ? "true" : undefined}
                    data-marked={marked ? "true" : undefined}
                    data-chat-active={isActive ? "true" : undefined}
                    aria-pressed={cited}
                    aria-label={`${tr.timestamp} ${tr.speaker}: ${cited ? citedLabel : citeLabel}`}
                    onClick={() => onCite(tr.timestamp)}
                    className={`${bubbleClass} mm-focus text-left transition hover:brightness-110`}
                  >
                    {body}
                  </button>
                ) : (
                  <div
                    data-moment={inMoment ? "true" : undefined}
                    data-marked={marked ? "true" : undefined}
                    data-chat-active={isActive ? "true" : undefined}
                    className={bubbleClass}
                  >
                    {body}
                  </div>
                )}
                {tr.isCutoffCandidate || tr.isMinimalResponse || marked || cited ? (
                  <span className="flex flex-wrap items-center gap-1.5 px-1 text-xs">
                    {tr.isCutoffCandidate ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-500/10 px-1.5 py-0.5 text-orange-200">
                        <ScissorsIcon className="h-3 w-3" />
                        {cutLabel}
                      </span>
                    ) : null}
                    {tr.isMinimalResponse ? <span className="text-zinc-500">{shortLabel}</span> : null}
                    {marked ? (
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                        {jot ? `${myNoteLabel}: ${jot}` : myNoteLabel}
                      </span>
                    ) : null}
                    {cited ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckIcon className="h-3 w-3" />
                        {citedLabel}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}


function GuessCard({
  title,
  guess,
  guessValue,
  actual,
  actualValue,
  matched,
}: {
  title: string;
  guess: string;
  guessValue: string;
  actual: string;
  actualValue: string;
  matched: boolean;
}) {
  return (
    <div className="space-y-2 rounded-[12px] bg-[#0D1016] p-4">
      <p className="flex items-center justify-between gap-2 text-sm font-medium text-zinc-200">
        {title}
        {matched ? <CheckIcon className="h-4 w-4 text-emerald-300" /> : null}
      </p>
      <dl className="grid grid-cols-2 gap-2 text-[13px]">
        <div>
          <dt className="text-zinc-500">{guess}</dt>
          <dd className="mt-0.5 font-medium text-sky-200">{guessValue}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">{actual}</dt>
          <dd className="mt-0.5 font-medium text-zinc-100">{actualValue}</dd>
        </div>
      </dl>
    </div>
  );
}

function Collapsible({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group mm-card [&_summary::-webkit-details-marker]:hidden">
      <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 text-[15px] font-medium text-zinc-200 hover:text-[#F4F5F7]">
        {title}
        <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-white/[0.06] p-5">{children}</div>
    </details>
  );
}

function BottomBar({
  backLabel,
  onBack,
  nextLabel,
  onNext,
  middle,
  wide = false,
}: {
  wide?: boolean;
  backLabel: string;
  onBack: () => void;
  nextLabel?: string;
  onNext?: () => void;
  middle?: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 border-t border-white/[0.06] bg-[#0A0B0D]/90 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8">
      <div
        className={`mx-auto flex flex-wrap items-center justify-between gap-3 ${
          wide ? "max-w-[1280px]" : "max-w-[880px]"
        }`}
      >
        <button type="button" onClick={onBack} className="mm-cta-ghost mm-focus !min-h-10 !text-sm">
          <ArrowLeftIcon className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">{backLabel}</span>
        </button>
        <div className="flex items-center gap-3">
          {middle}
          {nextLabel && onNext ? (
            <button type="button" onClick={onNext} className="mm-cta mm-focus">
              {nextLabel}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
