"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { getTurnsForMoment } from "@/lib/transcript";
import type { MomentStance } from "@/lib/meetingmirror";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import { InteractionDynamicsPanel, StanceDot } from "./primitives";
import { getInitials, getSpeakerTone, SIGNAL_LABEL_KEY } from "./lib";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CutoffIcon,
  PinIcon,
  SparkIcon,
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

  useEffect(() => {
    if (!analysis) {
      router.replace("/");
    }
  }, [analysis, router]);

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

  const activeThreadTurns = useMemo(() => {
    if (!activeMoment) return [];
    return getTurnsForMoment(
      parsedTranscript.turns,
      activeMoment.turnIds,
      activeMoment.timestampStart,
      activeMoment.timestampEnd,
    );
  }, [parsedTranscript.turns, activeMoment]);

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

  if (!analysis || !calibration) return null;

  const alignedSet = new Set(calibration.alignedMomentIds);
  const selfFlaggedTurns = calibration.selfFlaggedTurnIds
    .map((id) => parsedTranscript.turns.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const alignedCount = calibration.alignedMomentIds.length;
  const blindCount = calibration.blindSpotMomentIds.length;
  const selfCount = calibration.selfFlaggedTurnIds.length;
  const totalSegments = Math.max(1, alignedCount + blindCount + selfCount);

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

  const canApply = Boolean(
    currentReflection &&
      (currentReflection.stance === "confirmed" ||
        currentReflection.stance === "contested" ||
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
      activeClass: "border-emerald-600 bg-emerald-600 text-white shadow-xs",
    },
    {
      value: "intent-gap",
      label: t("inspector.stanceIntentGap"),
      activeClass: "border-blue-600 bg-blue-600 text-white shadow-xs",
    },
    {
      value: "contested",
      label: t("inspector.stanceContested"),
      activeClass: "border-zinc-900 bg-zinc-900 text-white shadow-xs",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-orange-600">
            {t("mirror.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-[34px] sm:leading-[1.14]">
            {t("mirror.title")}
          </h1>
        </div>
        <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-2xs">
          {analysis.meetingTitle}
        </span>
      </div>

      {/* 3-Card Bento Calibration Gap Strip */}
      <section className="grid gap-3.5 md:grid-cols-3">
        {/* Card 1: Dissent count delta */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <p className="text-xs font-medium text-zinc-500">
            {t("mirror.gapDissent")}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="tabular-nums rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              {t("mirror.gapDissentPred", {
                val:
                  prediction.predictedDissentClosed ??
                  t("mirror.gapDissentUnset"),
              })}
            </span>
            <ArrowRightIcon className="h-3.5 w-3.5 text-zinc-400" />
            <span
              className={`tabular-nums rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                calibration.dissentDelta === 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-orange-200 bg-orange-50 text-orange-700"
              }`}
            >
              {t("mirror.gapDissentObs", {
                val: calibration.observedDissentCount,
              })}
            </span>
          </div>
        </div>

        {/* Card 2: Quietest / constrained voice */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-500">
              {t("mirror.gapVoice")}
            </p>
            {calibration.quietSpeakerMatched ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckIcon className="h-2.5 w-2.5" />
                {t("mirror.gapVoiceMatch")}
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-xs font-semibold text-zinc-950">
            {t("mirror.gapVoiceDiff", {
              pred:
                prediction.predictedQuietSpeaker ||
                t("mirror.gapDissentUnset"),
              obs: analysis.constrainedVoice.speaker,
            })}
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">
            {analysis.constrainedVoice.evidence}
          </p>
        </div>

        {/* Card 3: Timeline overlap counts + proportional bar */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <p className="text-xs font-medium text-zinc-500">
            {t("mirror.gapOverlap")}
          </p>
          <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-zinc-100">
            {alignedCount > 0 ? (
              <div
                className="bg-emerald-500"
                style={{ width: `${(alignedCount / totalSegments) * 100}%` }}
              />
            ) : null}
            {blindCount > 0 ? (
              <div
                className="bg-orange-500"
                style={{ width: `${(blindCount / totalSegments) * 100}%` }}
              />
            ) : null}
            {selfCount > 0 ? (
              <div
                className="bg-blue-600"
                style={{ width: `${(selfCount / totalSegments) * 100}%` }}
              />
            ) : null}
          </div>
          <p className="tabular-nums mt-2 text-xs font-semibold text-zinc-950">
            {t("mirror.gapOverlapCounts", {
              aligned: alignedCount,
              blind: blindCount,
              self: selfCount,
            })}
          </p>
          {prediction.intendedStance ? (
            <p className="mt-1 truncate text-[11px] text-zinc-500">
              {prediction.intendedStance}
            </p>
          ) : null}
        </div>
      </section>

      {/* Collapsible One-Line Tradeoff Summary */}
      <details className="group rounded-[12px] border border-zinc-200/90 bg-white [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
              {t("mirror.tradeoffToggle")}
            </span>
            <span className="text-sm font-medium text-zinc-900">
              {analysis.oneLineMirror.tradeoffSummary}
            </span>
          </div>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3.5 text-xs leading-5 sm:grid-cols-2 rounded-b-[12px]">
          <div className="rounded-[8px] border border-emerald-200/70 bg-white p-3">
            <p className="font-semibold text-emerald-700">
              {t("mirror.strengthLabel")}
            </p>
            <p className="mt-1 text-zinc-700">
              {analysis.oneLineMirror.strengthSide}
            </p>
          </div>
          <div className="rounded-[8px] border border-orange-200/70 bg-white p-3">
            <p className="font-semibold text-orange-700">
              {t("mirror.costLabel")}
            </p>
            <p className="mt-1 text-zinc-700">
              {analysis.oneLineMirror.costSide}
            </p>
          </div>
        </div>
      </details>

      {/* Hero Double-Bezel Score Studio */}
      <section className="bezel-outer">
        <div className="bezel-inner space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            {/* Layer Filter Segmented Control */}
            <div className="inline-flex rounded-full bg-zinc-100 p-0.5 ring-1 ring-zinc-950/[0.06]">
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
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    layerFilter === key
                      ? "bg-white text-zinc-950 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Moment Selector Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-zinc-500">
                {t("mirror.momentNav")}:
              </span>
              {analysis.moments.map((m, idx) => {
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
                    className={`studio-ease inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition duration-150 ${
                      isSelected
                        ? "border-zinc-950 bg-zinc-950 text-white shadow-2xs"
                        : isAligned
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400"
                          : "border-orange-200 bg-orange-50 text-orange-800 hover:border-orange-400"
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
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400"
                    }`}
                  >
                    <PinIcon className="h-3 w-3" />
                    <span>{t("mirror.selfFlaggedBtn", { n: idx + 1 })}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <MeetingScoreTimeline
            turns={parsedTranscript.turns}
            focusPerson={analysis.focusPerson}
            mode="mirror"
            markedTurnIds={prediction.markedTurnIds}
            moments={analysis.moments}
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
        </div>
      </section>

      {/* Split Inspector: Verbatim Thread + Self-Construction */}
      {selectedSelfTurnId && selfTurnThread.length > 0 ? (
        <section className="bezel-outer">
          <div className="bezel-inner grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.15fr_0.95fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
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
                      className={`rounded-[10px] border p-3.5 ${
                        isTarget
                          ? "border-blue-300 bg-blue-50/60"
                          : "border-zinc-200/80 bg-zinc-50/70"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${tone.avatar}`}
                        >
                          {getInitials(turn.speaker)}
                        </span>
                        <span className="font-semibold text-zinc-950">
                          {turn.speaker}
                        </span>
                        <span className="tabular-nums font-mono text-[11px] text-zinc-500">
                          {turn.timestamp}
                        </span>
                      </div>
                      <p className="font-display mt-2 text-[15px] font-medium leading-6 text-zinc-900">
                        “{turn.text}”
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 border-t border-zinc-100 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h2 className="text-base font-semibold text-zinc-950">
                {t("inspector.constructTitle")}
              </h2>
              <p className="text-sm leading-6 text-zinc-600">
                {t("inspector.selfFlaggedPrompt")}
              </p>
              <textarea
                value={selfFlaggedNotes[selectedSelfTurnId] ?? ""}
                onChange={(e) =>
                  setSelfFlaggedNote(selectedSelfTurnId, e.target.value)
                }
                placeholder={t("inspector.contextPlaceholder")}
                className="h-28 w-full resize-none rounded-[10px] border border-zinc-200 bg-zinc-50/80 p-3.5 text-sm text-zinc-950 outline-none transition focus:border-blue-600 focus:bg-white"
              />
              {selfFlaggedNotes[selectedSelfTurnId]?.trim() ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckIcon className="h-3.5 w-3.5" />
                  {t("inspector.selfFlaggedSaved")}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : activeMoment && currentReflection ? (
        <section className="bezel-outer">
          <div className="bezel-inner grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.15fr_0.95fr]">
            {/* Left: Verbatim Thread & Transcript Observations */}
            <div className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                      {t(SIGNAL_LABEL_KEY[activeMoment.signalType])}
                    </span>
                    <span className="tabular-nums font-mono text-xs text-zinc-500">
                      {activeMoment.timestampStart}–{activeMoment.timestampEnd}
                    </span>
                  </div>
                  <h2 className="font-display mt-2 text-lg font-bold tracking-tight text-zinc-950">
                    {activeMoment.title}
                  </h2>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    alignedSet.has(activeMoment.id)
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
                  }`}
                >
                  {alignedSet.has(activeMoment.id)
                    ? t("inspector.badgeAligned")
                    : t("inspector.badgeBlindSpot")}
                </span>
              </div>

              {/* Raw Verbatim Dialogue Thread */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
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

                    return (
                      <div
                        key={turn.id}
                        className={`rounded-[10px] border px-3.5 py-3 transition ${
                          turn.id === activeTurnId
                            ? "border-zinc-950 bg-zinc-50 shadow-2xs"
                            : isFocus
                              ? "border-zinc-200 bg-zinc-50/75"
                              : "border-zinc-200/80 bg-white"
                        } ${
                          turn.isCutoffCandidate
                            ? "border-l-[3px] border-l-orange-500"
                            : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${tone.avatar}`}
                            >
                              {getInitials(turn.speaker)}
                            </span>
                            <span className="font-semibold text-zinc-950">
                              {turn.speaker}
                            </span>
                            <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                              {turn.timestamp}
                            </span>
                            {isFocus ? (
                              <span className="rounded-full bg-zinc-200/75 px-2 py-0.5 text-[10px] font-semibold text-zinc-800">
                                {t("timeline.focusLane")}
                              </span>
                            ) : null}
                            {turn.isCutoffCandidate ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-700 ring-1 ring-orange-200">
                                <CutoffIcon className="h-2.5 w-2.5" />
                                {turn.gapFromPrevSec !== null
                                  ? `+${turn.gapFromPrevSec}s ${t("timeline.cutoffTag")}`
                                  : t("timeline.cutoffTag")}
                              </span>
                            ) : null}
                          </div>
                          {isPinned ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-200">
                              <PinIcon className="h-2.5 w-2.5" />
                              {t("timeline.pinBadge")}
                            </span>
                          ) : null}
                        </div>
                        <p className="font-display mt-2 text-[15px] font-medium leading-6 text-zinc-900">
                          “{turn.text}”
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-[10px] border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <p className="text-xs font-semibold text-zinc-950">
                    {t("inspector.observation")}
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-600">
                    {activeMoment.observation}
                  </p>
                </div>
                <div className="rounded-[10px] border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <p className="text-xs font-semibold text-zinc-950">
                    {t("inspector.shift")}
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-600">
                    {activeMoment.otherSpeakerShift}
                  </p>
                </div>
              </div>

              <InteractionDynamicsPanel moment={activeMoment} />
            </div>

            {/* Right: Self-Construction Panel */}
            <div className="min-w-0 space-y-5 border-t border-zinc-100 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  {t("inspector.constructTitle")}
                </p>
                <p className="font-display mt-2 text-lg font-bold leading-7 text-zinc-950">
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
                      onClick={() =>
                        updateReflection(activeMoment.id, {
                          stance: btn.value,
                          refined: false,
                        })
                      }
                      className={`studio-ease rounded-[9px] border px-3 py-2.5 text-left text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                        selected
                          ? btn.activeClass
                          : "border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-zinc-400 hover:bg-white"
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
                  <p className="text-xs font-semibold text-zinc-500">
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
                          className={`w-full rounded-[9px] border px-3.5 py-2.5 text-left text-xs leading-5 transition ${
                            selected
                              ? "border-blue-500 bg-blue-50/85 font-semibold text-blue-800 ring-1 ring-blue-500/20"
                              : "border-zinc-200 bg-white text-zinc-800 hover:border-blue-400"
                          }`}
                        >
                          {intentText}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Free-text intent / off-transcript context */}
              <label className="block">
                <span className="text-xs font-semibold text-zinc-600">
                  {t("inspector.contextLabel")}
                </span>
                <textarea
                  value={currentReflection.context}
                  onChange={(e) =>
                    updateReflection(activeMoment.id, {
                      context: e.target.value,
                      refined: false,
                    })
                  }
                  placeholder={t("inspector.contextPlaceholder")}
                  className="mt-1.5 h-24 w-full resize-none rounded-[10px] border border-zinc-200 bg-zinc-50/80 p-3 text-xs leading-5 text-zinc-950 outline-none transition focus:border-zinc-950 focus:bg-white"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!canApply || isCurrentRefining}
                  onClick={() => void refineMoment(activeMoment.id)}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-950 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-300"
                >
                  <SparkIcon className="h-3.5 w-3.5" />
                  <span>
                    {isCurrentRefining
                      ? t("inspector.applying")
                      : t("inspector.apply")}
                  </span>
                </button>
                {currentReflection.refined && !isCurrentRefining ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckIcon className="h-3.5 w-3.5" />
                    {t("inspector.applied")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5">
        <button
          type="button"
          onClick={() => router.push("/predict")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("mirror.back")}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push("/takeaway")}
          className="studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-zinc-950 pl-5 pr-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(9,9,11,0.1),0_10px_24px_-12px_rgba(9,9,11,0.45)] transition-all duration-200 hover:bg-zinc-800 active:scale-[0.98]"
        >
          <span>{t("mirror.next")}</span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-200 group-hover:translate-x-0.5">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
