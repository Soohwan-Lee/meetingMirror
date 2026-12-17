"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { getTurnsForMoment } from "@/lib/transcript";
import type { MomentStance } from "@/lib/meetingmirror";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { InteractionDynamicsPanel, StanceDot } from "./primitives";
import { getInitials, getSpeakerTone, SIGNAL_LABEL_KEY } from "./lib";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CutoffIcon,
  PinIcon,
  RefreshIcon,
  ShieldIcon,
  UsersIcon,
} from "./icons";

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function MirrorView() {
  const router = useRouter();
  const { t } = useLang();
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
    studyCondition,
    teamPackets,
    isMediating,
    refreshMediation,
    recordContestedBlocked,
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
    isRefining,
    refineMoment,
  } = useMeetingMirror();

  const [layerFilter, setLayerFilter] = useState<
    "both" | "predict" | "evidence"
  >("both");
  const [selectedSelfTurnId, setSelectedSelfTurnId] = useState<string | null>(
    null,
  );
  const [showPacketPanel, setShowPacketPanel] = useState(false);
  const [antiCollusionFlash, setAntiCollusionFlash] = useState(false);
  const contextTextareaRef = useRef<HTMLTextAreaElement>(null);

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

  const activeHotspot = useMemo(() => {
    if (mirrorMode !== "rashomon" || !activeMoment) return null;
    return (
      rashomonPack.hotspots.find(
        (h) => h.linkedMomentId === activeMoment.id,
      ) ?? rashomonPack.hotspots[0] ?? null
    );
  }, [mirrorMode, activeMoment, rashomonPack]);

  const activeHotspotIndex = useMemo(() => {
    if (!activeHotspot) return 0;
    return Math.max(
      0,
      rashomonPack.hotspots.findIndex((h) => h.id === activeHotspot.id),
    );
  }, [activeHotspot, rashomonPack.hotspots]);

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

  // Condition C0: Single AI Summary Baseline (no blind recall overlay, no Rashomon divergence, no Anti-Collusion gate)
  if (studyCondition === "C0") {
    const c0ThreadTurns = activeMoment
      ? getTurnsForMoment(
          parsedTranscript.turns,
          activeMoment.turnIds,
          activeMoment.timestampStart,
          activeMoment.timestampEnd,
        )
      : [];
    const c0Note = activeMoment ? reflections[activeMoment.id]?.context ?? "" : "";

    return (
      <div className="space-y-6">
        {/* C0 Header */}
        <section className="obsidian-panel flex flex-wrap items-end justify-between gap-4 rounded-[10px] p-5">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-300">
              STUDY · C0 BASELINE
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7]">
              {t("study.c0Heading")}
            </h1>
            <p className="text-xs leading-5 text-[#8B92A2]">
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
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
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
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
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
                    className={`tabular-nums rounded-[6px] border px-2.5 py-1 font-mono text-xs font-semibold transition ${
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
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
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
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-bold ${tone.avatar}`}
                          >
                            {getInitials(turn.speaker)}
                          </span>
                          <span className="font-semibold text-[#F4F5F7]">
                            {turn.speaker}
                          </span>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-500">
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
                    className="mt-1.5 h-24 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-white/40"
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
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>{t("predict.back")}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/takeaway")}
            className="studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98]"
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

  const alignedSet = new Set(calibration.alignedMomentIds);
  const selfFlaggedTurns = calibration.selfFlaggedTurnIds
    .map((id) => parsedTranscript.turns.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const alignedCount =
    mirrorMode === "rashomon"
      ? rashomonSummary.alignedHotspotCount
      : calibration.alignedMomentIds.length;
  const splitCount =
    mirrorMode === "rashomon"
      ? rashomonSummary.splitHotspotCount
      : calibration.blindSpotMomentIds.length;
  const selfCount = calibration.selfFlaggedTurnIds.length;
  const totalSegments = Math.max(1, alignedCount + splitCount + selfCount);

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

  const contestedNeedsCounterRead = Boolean(
    currentReflection &&
      currentReflection.stance === "contested" &&
      currentReflection.context.trim().length < 8,
  );

  const canApply = Boolean(
    currentReflection &&
      (currentReflection.stance === "confirmed" ||
        (currentReflection.stance === "contested" &&
          currentReflection.context.trim().length >= 8) ||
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

  return (
    <div className="space-y-5">
      {/* Unified Hairline Architectural Header Telemetry (Ref: ref_ui_mirror) */}
      <section className="obsidian-panel grid divide-y divide-white/[0.08] overflow-hidden rounded-[10px] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        {/* Col 1: Title & Focus */}
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
              {t("mirror.eyebrow")}
            </p>
            <h1 className="font-display mt-1.5 text-xl font-bold tracking-tight text-[#F4F5F7]">
              {mirrorMode === "rashomon"
                ? t("mirror.title")
                : t("mirror.titleSolo")}
            </h1>
          </div>
          <p className="mt-2 truncate font-mono text-[11px] text-zinc-400">
            {analysis.meetingTitle} · {analysis.focusPerson}
          </p>
        </div>

        {/* Col 2: Divergence Hotspots or Closed Dissent */}
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <p className="text-xs font-medium text-[#8B92A2]">
            {mirrorMode === "rashomon"
              ? t("mirror.telemetryHotspots")
              : t("mirror.gapDissent")}
          </p>
          {mirrorMode === "rashomon" ? (
            <>
              <p className="tabular-nums mt-2 font-mono text-2xl font-medium text-[#F4F5F7]">
                {String(rashomonSummary.hotspotCount).padStart(2, "0")}
              </p>
              <p className="mt-1 line-clamp-1 text-[11px] text-zinc-400">
                {rashomonPack.roomConsensusIllusion}
              </p>
            </>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="tabular-nums rounded-[5px] border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-sky-300">
                {t("mirror.gapDissentPred", {
                  val:
                    prediction.predictedDissentClosed ??
                    t("mirror.gapDissentUnset"),
                })}
              </span>
              <ArrowRightIcon className="h-3.5 w-3.5 text-zinc-500" />
              <span
                className={`tabular-nums rounded-[5px] border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                  calibration.dissentDelta === 0
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                    : "border-orange-400/30 bg-orange-500/15 text-orange-300"
                }`}
              >
                {t("mirror.gapDissentObs", {
                  val: calibration.observedDissentCount,
                })}
              </span>
            </div>
          )}
        </div>

        {/* Col 3: Hidden Dissent / Quietest Voice */}
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#8B92A2]">
              {mirrorMode === "rashomon"
                ? t("mirror.telemetryDissent")
                : t("mirror.gapVoice")}
            </p>
            {calibration.quietSpeakerMatched ? (
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                <CheckIcon className="h-2.5 w-2.5" />
                {t("mirror.gapVoiceMatch")}
              </span>
            ) : null}
          </div>
          {mirrorMode === "rashomon" ? (
            <>
              <p className="tabular-nums mt-2 font-mono text-2xl font-medium text-[#F4F5F7]">
                {t("mirror.momentsUnit", {
                  n: String(rashomonSummary.hiddenDissentCount).padStart(2, "0"),
                })}
              </p>
              <p className="mt-1 truncate text-[11px] text-orange-300">
                {analysis.constrainedVoice.speaker}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-mono text-sm font-semibold text-[#F4F5F7]">
                {t("mirror.gapVoiceDiff", {
                  pred:
                    prediction.predictedQuietSpeaker ||
                    t("mirror.gapDissentUnset"),
                  obs: analysis.constrainedVoice.speaker,
                })}
              </p>
              <p className="mt-1 line-clamp-1 text-[11px] text-zinc-400">
                {analysis.constrainedVoice.evidence}
              </p>
            </>
          )}
        </div>

        {/* Col 4: Perception Overlap */}
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <p className="text-xs font-medium text-[#8B92A2]">
            {t("mirror.telemetryOverlap")}
          </p>
          <p className="tabular-nums mt-2 font-mono text-lg font-medium text-[#F4F5F7]">
            {mirrorMode === "rashomon"
              ? t("mirror.hotspotAlignedSplit", {
                  aligned: rashomonSummary.alignedHotspotCount,
                  split: rashomonSummary.splitHotspotCount,
                })
              : t("mirror.gapOverlapCounts", {
                  aligned: alignedCount,
                  blind: splitCount,
                  self: selfCount,
                })}
          </p>
          <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            {alignedCount > 0 ? (
              <div
                className="bg-emerald-400"
                style={{ width: `${(alignedCount / totalSegments) * 100}%` }}
              />
            ) : null}
            {splitCount > 0 ? (
              <div
                className="bg-orange-500"
                style={{ width: `${(splitCount / totalSegments) * 100}%` }}
              />
            ) : null}
            {selfCount > 0 ? (
              <div
                className="bg-sky-400"
                style={{ width: `${(selfCount / totalSegments) * 100}%` }}
              />
            ) : null}
          </div>
        </div>
      </section>

      {/* Collapsible One-Line Tradeoff Read */}
      <details className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="rounded-[4px] border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              {t("mirror.tradeoffToggle")}
            </span>
            <span className="text-sm font-medium text-zinc-200">
              {analysis.oneLineMirror.tradeoffSummary}
            </span>
          </div>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 border-t border-white/[0.08] bg-[#0B0D12] px-4 py-3.5 text-xs leading-5 sm:grid-cols-2 rounded-b-[10px]">
          <div className="rounded-[8px] border border-emerald-400/25 bg-[#101518] p-3">
            <p className="font-semibold text-emerald-300">
              {t("mirror.strengthLabel")}
            </p>
            <p className="mt-1 text-zinc-300">
              {analysis.oneLineMirror.strengthSide}
            </p>
          </div>
          <div className="rounded-[8px] border border-orange-400/25 bg-[#151110] p-3">
            <p className="font-semibold text-orange-300">
              {t("mirror.costLabel")}
            </p>
            <p className="mt-1 text-zinc-300">
              {analysis.oneLineMirror.costSide}
            </p>
          </div>
        </div>
      </details>

      {/* Centerpiece Conversation Score Timeline (Ref: ref_ui_mirror) */}
      <section className="obsidian-panel space-y-3 rounded-[12px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
              {t("mirror.timelineHeader")}
            </span>

            {/* Layer Filter Segmented Control */}
            <div className="inline-flex rounded-[7px] border border-white/[0.08] bg-[#0B0D12] p-0.5">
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
                  onClick={() => setLayerFilter(key)}
                  className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition ${
                    layerFilter === key
                      ? "bg-[#1D2230] text-[#F4F5F7]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {mirrorMode === "rashomon" ? (
              <button
                type="button"
                onClick={() => setShowPacketPanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1 text-[11px] font-medium transition ${
                  showPacketPanel || rashomonPack.source === "merged"
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                    : "border-white/[0.08] bg-[#0B0D12] text-zinc-300 hover:border-white/25"
                }`}
              >
                {rashomonPack.source === "merged" ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                ) : (
                  <UsersIcon className="h-3 w-3 text-zinc-400" />
                )}
                <span>{t("packet.mirrorToggle", { n: teamPackets.length })}</span>
              </button>
            ) : null}
          </div>

          {/* Hotspot / Moment Selectors */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              {t("mirror.momentNav")}:
            </span>
            {mirrorMode === "rashomon" && rashomonPack.hotspots.length > 0
              ? rashomonPack.hotspots.map((hs, idx) => {
                  const linked =
                    analysis.moments.find((m) => m.id === hs.linkedMomentId) ??
                    analysis.moments[0];
                  const targetId = linked?.id ?? hs.linkedMomentId;
                  const isSelected =
                    !selectedSelfTurnId && activeMoment?.id === targetId;
                  const hasSplit =
                    hs.reactions.some((r) => r.feel === "aligned") &&
                    hs.reactions.some((r) => r.feel !== "aligned");
                  const isAligned = !hasSplit && alignedSet.has(targetId);
                  const stance = reflections[targetId]?.stance ?? "unset";
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => {
                        setSelectedSelfTurnId(null);
                        setActiveTurnId(hs.anchorTurnId);
                        setActiveMomentId(targetId);
                      }}
                      className={`studio-ease inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 font-mono text-xs font-semibold transition duration-150 ${
                        isSelected
                          ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D]"
                          : isAligned
                            ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/60"
                            : "border-orange-400/35 bg-orange-500/10 text-orange-300 hover:border-orange-400/60"
                      }`}
                    >
                      <StanceDot stance={stance} />
                      <span className="tabular-nums">#{idx + 1}</span>
                    </button>
                  );
                })
              : analysis.moments.map((m, idx) => {
                  const isSelected =
                    !selectedSelfTurnId && activeMoment?.id === m.id;
                  const isAligned = alignedSet.has(m.id);
                  const stance = reflections[m.id]?.stance ?? "unset";
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedSelfTurnId(null);
                        setActiveTurnId(null);
                        setActiveMomentId(m.id);
                      }}
                      className={`studio-ease inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 font-mono text-xs font-semibold transition duration-150 ${
                        isSelected
                          ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D]"
                          : isAligned
                            ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/60"
                            : "border-orange-400/35 bg-orange-500/10 text-orange-300 hover:border-orange-400/60"
                      }`}
                    >
                      <StanceDot stance={stance} />
                      <span className="tabular-nums">#{idx + 1}</span>
                    </button>
                  );
                })}
            {selfFlaggedTurns.map((turn, idx) => {
              const isSelected = selectedSelfTurnId === turn.id;
              return (
                <button
                  key={`self-${turn.id}`}
                  type="button"
                  onClick={() => {
                    setSelectedSelfTurnId(turn.id);
                    setActiveTurnId(turn.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 font-mono text-xs font-semibold transition ${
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
        </div>

        {mirrorMode === "rashomon" && showPacketPanel ? (
          <TeamPacketPanel compact />
        ) : null}

        <MeetingScoreTimeline
          turns={parsedTranscript.turns}
          focusPerson={analysis.focusPerson}
          mode="mirror"
          mirrorMode={mirrorMode}
          markedTurnIds={prediction.markedTurnIds}
          pinFeels={prediction.pinFeels}
          moments={analysis.moments}
          hotspots={rashomonPack.hotspots}
          alignedMomentIds={calibration.alignedMomentIds}
          activeMomentId={selectedSelfTurnId ? null : activeMoment?.id ?? null}
          activeTurnId={activeTurnId}
          layerFilter={layerFilter}
          onMomentSelect={(momentId) => {
            setSelectedSelfTurnId(null);
            setActiveTurnId(null);
            setActiveMomentId(momentId);
          }}
          onTurnClick={(turn, linkedMoment) => {
            setActiveTurnId(turn.id);
            if (linkedMoment) {
              setSelectedSelfTurnId(null);
              setActiveMomentId(linkedMoment.id);
            } else if (prediction.markedTurnIds.includes(turn.id)) {
              setSelectedSelfTurnId(turn.id);
            }
          }}
        />
      </section>

      {/* Bottom 60/40 Asymmetric Workbench */}
      {selectedSelfTurnId && selfTurnThread.length > 0 ? (
        <section className="obsidian-panel grid gap-6 rounded-[12px] p-5 sm:p-6 lg:grid-cols-[1.25fr_0.95fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300">
                <PinIcon className="h-3.5 w-3.5" />
                {t("inspector.badgeSelfFlagged")}
              </span>
            </div>
            <div className="space-y-2.5">
              {selfTurnThread.map((turn) => {
                const isTarget = turn.id === selectedSelfTurnId;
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
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-[9px] font-bold ${tone.avatar}`}
                      >
                        {getInitials(turn.speaker)}
                      </span>
                      <span className="font-semibold text-[#F4F5F7]">
                        {turn.speaker}
                      </span>
                      <span className="tabular-nums font-mono text-[11px] text-zinc-500">
                        {turn.timestamp}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium leading-6 text-zinc-200">
                      “{turn.text}”
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-white/[0.08] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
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
              className="h-28 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3.5 text-sm text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-sky-400/70"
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
        <section className="obsidian-panel grid gap-6 rounded-[12px] p-5 sm:p-6 lg:grid-cols-[1.32fr_0.92fr]">
          {/* Left: Verbatim Thread + Protective Mediation */}
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                    {mirrorMode === "rashomon" && activeHotspot
                      ? `HOTSPOT ${String(activeHotspotIndex + 1).padStart(2, "0")}`
                      : t(SIGNAL_LABEL_KEY[activeMoment.signalType])}
                  </span>
                  <span className="text-zinc-700">·</span>
                  <span className="tabular-nums font-mono text-xs text-zinc-400">
                    {activeHotspot?.timestampStart ?? activeMoment.timestampStart}–
                    {activeHotspot?.timestampEnd ?? activeMoment.timestampEnd}
                  </span>
                </div>
                <h2 className="font-display mt-1.5 text-lg font-bold tracking-tight text-[#F4F5F7]">
                  {mirrorMode === "rashomon" && activeHotspot
                    ? activeHotspot.title
                    : activeMoment.title}
                </h2>
              </div>

              <span
                className={`rounded-[5px] border px-2.5 py-1 font-mono text-[11px] font-semibold ${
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

            {/* Protective Mediated Summary Switch & Block (Rashomon Mode) */}
            {mirrorMode === "rashomon" && activeHotspot ? (
              <div className="space-y-3 rounded-[9px] border border-white/[0.08] bg-[#0C0E14] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                      <ShieldIcon className="h-3.5 w-3.5 text-emerald-400" />
                      {t("mediation.label")}
                    </span>
                    <span
                      className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        rashomonPack.source === "merged"
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                          : "border-white/[0.08] bg-white/[0.04] text-zinc-400"
                      }`}
                    >
                      {rashomonPack.source === "merged"
                        ? t("packet.sourceMergedTag", {
                            n: rashomonPack.participantCount,
                          })
                        : rashomonPack.source === "preset"
                          ? t("packet.sourcePresetTag")
                          : t("packet.sourceGenericTag")}
                    </span>
                    {rashomonPack.source === "merged" ? (
                      <button
                        type="button"
                        disabled={isMediating}
                        onClick={() => void refreshMediation()}
                        title={t("packet.resynthBtn")}
                        aria-label={t("packet.resynthBtn")}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-white/[0.1] bg-[#141822] text-zinc-300 transition hover:border-white/30 hover:text-white disabled:opacity-50"
                      >
                        <RefreshIcon
                          className={`h-3 w-3 ${isMediating ? "animate-spin" : ""}`}
                        />
                      </button>
                    ) : null}
                  </div>

                  <div className="inline-flex rounded-[6px] border border-white/[0.08] bg-[#141822] p-0.5">
                    {(
                      [
                        ["mediated", t("mediation.mediatedBtn")],
                        ["raw", t("mediation.rawBtn")],
                      ] as const
                    ).map(([modeKey, label]) => (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => setMediationMode(modeKey)}
                        className={`rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition ${
                          mediationMode === modeKey
                            ? "bg-[#F4F5F7] text-[#0A0B0D] font-semibold"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {mediationMode === "mediated" ? (
                  <div className="space-y-3">
                    <p className="text-[11px] font-mono text-emerald-400/90">
                      ● {t("mediation.mediatedBadge")}
                    </p>
                    <p className="text-sm leading-6 text-zinc-200">
                      {activeHotspot.mediatedSummary}
                    </p>
                    <div className="rounded-[7px] border border-white/[0.08] bg-[#121620] px-3.5 py-2.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-orange-300">
                        {t("mediation.bridgeLabel")}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-zinc-200">
                        “{activeHotspot.bridgeQuestion}”
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-mono text-amber-300/90">
                      ● {t("mediation.rawBadge")}
                    </p>
                    <div className="space-y-2">
                      {activeHotspot.reactions.map((rx) => (
                        <div
                          key={rx.speaker}
                          className="flex flex-col gap-1 rounded-[7px] border border-white/[0.07] bg-[#12151E] px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                        >
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                rx.feel === "aligned"
                                  ? "bg-emerald-400"
                                  : "bg-orange-500"
                              }`}
                            />
                            <span className="text-xs font-semibold text-[#F4F5F7]">
                              {rx.speaker}
                            </span>
                            <span
                              className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] ${
                                rx.feel === "aligned"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-orange-500/15 text-orange-300"
                              }`}
                            >
                              {rx.feel === "aligned"
                                ? t("timeline.overlapBadge")
                                : rx.feel === "cutoff"
                                  ? t("timeline.cutoffTag")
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
            ) : null}

            {/* Raw Verbatim Dialogue Thread */}
            <div className="space-y-2.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                {t("inspector.threadTitle")}
              </p>
              <div className="space-y-2">
                {activeThreadTurns.map((turn) => {
                  const isFocus = isSameName(
                    turn.speaker,
                    analysis.focusPerson,
                  );
                  const isPinned = prediction.markedTurnIds.includes(turn.id);
                  const spIdx = speakerIndexMap.get(turn.speaker) ?? 0;
                  const tone = getSpeakerTone(spIdx, isFocus);
                  const turnReaction = activeHotspot?.reactions.find((r) =>
                    isSameName(r.speaker, turn.speaker),
                  );

                  return (
                    <div
                      key={turn.id}
                      className={`rounded-[8px] border border-l-2 px-3.5 py-3 transition ${
                        turn.id === activeTurnId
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
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-bold ${tone.avatar}`}
                          >
                            {getInitials(turn.speaker)}
                          </span>
                          <span className="font-semibold text-[#F4F5F7]">
                            {turn.speaker}
                          </span>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-500">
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
                        <div className="flex items-center gap-1.5">
                          {mirrorMode === "rashomon" &&
                          mediationMode === "raw" &&
                          turnReaction ? (
                            <span
                              className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] ${
                                turnReaction.feel === "aligned"
                                  ? "text-emerald-300"
                                  : "text-orange-300"
                              }`}
                            >
                              {turnReaction.feel === "aligned"
                                ? t("timeline.overlapBadge")
                                : t("timeline.signalBadge")}
                            </span>
                          ) : null}
                          {isPinned ? (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                              <PinIcon className="h-2.5 w-2.5" />
                              {t("timeline.pinBadge")}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-medium leading-6 text-zinc-200">
                        “{turn.text}”
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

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

            <InteractionDynamicsPanel moment={activeMoment} />
          </div>

          {/* Right: Self-Construction Workbench + Anti-Collusion */}
          <div className="min-w-0 space-y-5 border-t border-white/[0.08] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                {t("inspector.constructTitle")}
              </p>

              {/* Visual Recall vs Room Strip */}
              <div className="mt-3 rounded-[8px] border border-white/[0.08] bg-[#0C0E14] p-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{t("timeline.pinBadge")}</span>
                  <span>{t("timeline.signalBadge")}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <div
                    className={`h-1.5 rounded-full ${
                      alignedSet.has(activeMoment.id)
                        ? "bg-sky-400"
                        : "bg-white/10"
                    }`}
                  />
                  <div className="h-1.5 rounded-full bg-orange-500" />
                </div>
              </div>

              <p className="font-display mt-4 text-lg font-bold leading-7 text-[#F4F5F7]">
                {activeMoment.reflectionPrompt}
              </p>
            </div>

            {/* 3-way Stance */}
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {stanceButtons.map((btn) => {
                const selected = currentReflection.stance === btn.value;
                return (
                  <button
                    key={btn.value}
                    type="button"
                    onClick={() => {
                      setAntiCollusionFlash(false);
                      updateReflection(activeMoment.id, {
                        stance: btn.value,
                        refined: false,
                      });
                    }}
                    className={`studio-ease rounded-[7px] border px-3 py-2.5 text-left text-xs font-semibold transition-all duration-150 ${
                      selected
                        ? btn.activeClass
                        : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {/* Starter Intent Chips */}
            {activeMoment.starterIntents.length > 0 ? (
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  {t("inspector.starterLabel")}
                </p>
                <div className="space-y-1.5">
                  {activeMoment.starterIntents.map((intentText) => {
                    const selected = currentReflection.intent === intentText;
                    return (
                      <button
                        key={intentText}
                        type="button"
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
                        className={`w-full rounded-[7px] border px-3.5 py-2.5 text-left text-xs leading-5 transition ${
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

            {/* Context / Anti-Collusion Counter-Rationale Textarea */}
            <label className="block">
              <span className="text-xs font-semibold text-zinc-300">
                {t("inspector.contextLabel")}
              </span>
              <textarea
                ref={contextTextareaRef}
                value={currentReflection.context}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  if (nextVal.trim().length >= 8) {
                    setAntiCollusionFlash(false);
                  }
                  updateReflection(activeMoment.id, {
                    context: nextVal,
                    refined: false,
                  });
                }}
                placeholder={t("inspector.contextPlaceholder")}
                className={`mt-1.5 h-24 w-full resize-none rounded-[8px] border bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] outline-none placeholder:text-zinc-600 transition ${
                  contestedNeedsCounterRead
                    ? antiCollusionFlash
                      ? "border-amber-400 ring-2 ring-amber-400/40 focus:border-amber-400"
                      : "border-amber-400/60 focus:border-amber-400"
                    : "border-white/[0.1] focus:border-white/40"
                }`}
              />
            </label>

            {/* Anti-Collusion Explicit Warning when Disputing */}
            {currentReflection.stance === "contested" ? (
              <div
                className={`flex items-start gap-2 rounded-[7px] border p-3 text-[11px] leading-5 transition ${
                  antiCollusionFlash && contestedNeedsCounterRead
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
                    currentReflection.context.trim().length < 8
                  ) {
                    recordContestedBlocked();
                    setAntiCollusionFlash(true);
                    contextTextareaRef.current?.focus();
                    return;
                  }
                  setAntiCollusionFlash(false);
                  void refineMoment(activeMoment.id);
                }}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold transition active:scale-[0.98] ${
                  contestedNeedsCounterRead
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

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          onClick={() => router.push("/predict")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("mirror.back")}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push("/takeaway")}
          className="studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98]"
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
