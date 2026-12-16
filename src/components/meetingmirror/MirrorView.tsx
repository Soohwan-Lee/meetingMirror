"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { getTurnsForMoment } from "@/lib/transcript";
import type { MomentStance } from "@/lib/meetingmirror";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import { InteractionDynamicsPanel, StanceDot } from "./primitives";
import { SIGNAL_LABEL_KEY } from "./lib";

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

  const [layerFilter, setLayerFilter] = useState<"both" | "predict" | "evidence">(
    "both",
  );
  const [selectedSelfTurnId, setSelectedSelfTurnId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!analysis) {
      router.replace("/");
    }
  }, [analysis, router]);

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

  const stanceButtons: { value: Exclude<MomentStance, "unset">; label: string }[] =
    [
      { value: "confirmed", label: t("inspector.stanceConfirmed") },
      { value: "intent-gap", label: t("inspector.stanceIntentGap") },
      { value: "contested", label: t("inspector.stanceContested") },
    ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#9A3F13]">
            {t("mirror.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-[#1C1917] sm:text-4xl">
            {t("mirror.title")}
          </h1>
        </div>
      </div>

      {/* Calibration Gap Strip */}
      <section className="grid gap-3 md:grid-cols-3">
        {/* Card 1: Dissent count delta */}
        <div className="rounded-[8px] border border-[#E6E2D8] bg-white p-4">
          <p className="text-xs font-medium text-[#6D6861]">
            {t("mirror.gapDissent")}
          </p>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums rounded-[4px] border border-[#8BB3D1] bg-[#E8F1F8] px-2 py-0.5 text-xs font-semibold text-[#1D4E73]">
              {t("mirror.gapDissentPred", {
                val:
                  prediction.predictedDissentClosed ??
                  t("mirror.gapDissentUnset"),
              })}
            </span>
            <span className="text-xs text-[#6D6861]">→</span>
            <span
              className={`tabular-nums rounded-[4px] border px-2 py-0.5 text-xs font-semibold ${
                calibration.dissentDelta === 0
                  ? "border-[#6EA478] bg-[#EBF4EC] text-[#2B5C35]"
                  : "border-[#DC8A55] bg-[#FDF0E7] text-[#9A3F13]"
              }`}
            >
              {t("mirror.gapDissentObs", {
                val: calibration.observedDissentCount,
              })}
            </span>
          </div>
        </div>

        {/* Card 2: Quietest / constrained voice */}
        <div className="rounded-[8px] border border-[#E6E2D8] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#6D6861]">
              {t("mirror.gapVoice")}
            </p>
            {calibration.quietSpeakerMatched ? (
              <span className="rounded-full bg-[#EBF4EC] px-2 py-0.5 text-[10px] font-semibold text-[#2B5C35]">
                {t("mirror.gapVoiceMatch")}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
            {t("mirror.gapVoiceDiff", {
              pred:
                prediction.predictedQuietSpeaker || t("mirror.gapDissentUnset"),
              obs: analysis.constrainedVoice.speaker,
            })}
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#6D6861]">
            {analysis.constrainedVoice.evidence}
          </p>
        </div>

        {/* Card 3: Timeline overlap counts */}
        <div className="rounded-[8px] border border-[#E6E2D8] bg-white p-4">
          <p className="text-xs font-medium text-[#6D6861]">
            {t("mirror.gapOverlap")}
          </p>
          <p className="tabular-nums mt-2 text-sm font-semibold text-[#1C1917]">
            {t("mirror.gapOverlapCounts", {
              aligned: calibration.alignedMomentIds.length,
              blind: calibration.blindSpotMomentIds.length,
              self: calibration.selfFlaggedTurnIds.length,
            })}
          </p>
          {prediction.intendedStance ? (
            <p className="mt-1 truncate text-xs text-[#6D6861]">
              {prediction.intendedStance}
            </p>
          ) : null}
        </div>
      </section>

      {/* Collapsible One-Line Tradeoff Summary (replaces 9-field PersonalAdvice) */}
      <details className="group rounded-[8px] border border-[#E6E2D8] bg-[#FBF9F5] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
              {t("mirror.tradeoffToggle")}
            </span>
            <span className="text-sm font-medium text-[#1C1917]">
              {analysis.oneLineMirror.tradeoffSummary}
            </span>
          </div>
          <span className="font-mono text-xs text-[#6D6861] group-open:hidden">
            +
          </span>
          <span className="hidden font-mono text-xs text-[#6D6861] group-open:inline">
            −
          </span>
        </summary>
        <div className="grid gap-4 border-t border-[#E6E2D8] px-4 py-3 text-xs leading-5 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#2B5C35]">
              {t("mirror.strengthLabel")}
            </p>
            <p className="mt-1 text-[#1C1917]">
              {analysis.oneLineMirror.strengthSide}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#9A3F13]">
              {t("mirror.costLabel")}
            </p>
            <p className="mt-1 text-[#1C1917]">
              {analysis.oneLineMirror.costSide}
            </p>
          </div>
        </div>
      </details>

      {/* Hero: Musical-Score Timeline with Layer Toggle + Moment Selector */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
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
                className={`rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                  layerFilter === key
                    ? "border-[#1C1917] bg-[#1C1917] text-white"
                    : "border-[#E6E2D8] bg-white text-[#6D6861] hover:border-[#1C1917] hover:text-[#1C1917]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-[#6D6861]">
              {t("mirror.momentNav")}:
            </span>
            {analysis.moments.map((m, idx) => {
              const isSelected = !selectedSelfTurnId && activeMoment?.id === m.id;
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
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                    isSelected
                      ? "border-[#1C1917] bg-[#1C1917] text-white"
                      : isAligned
                        ? "border-[#6EA478] bg-[#EBF4EC] text-[#2B5C35] hover:border-[#2B5C35]"
                        : "border-[#DC8A55] bg-[#FDF0E7] text-[#9A3F13] hover:border-[#9A3F13]"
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
                  className={`inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                    isSelected
                      ? "border-[#1D4E73] bg-[#1D4E73] text-white"
                      : "border-[#8BB3D1] bg-[#E8F1F8] text-[#1D4E73] hover:border-[#1D4E73]"
                  }`}
                >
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
      </section>

      {/* Split Inspector: Verbatim Exchange + Self-Construction */}
      {selectedSelfTurnId && selfTurnThread.length > 0 ? (
        <section className="grid gap-6 rounded-[8px] border border-[#E6E2D8] bg-white p-5 lg:grid-cols-[1.15fr_0.95fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2D8] pb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4E73]">
                {t("inspector.badgeSelfFlagged")}
              </p>
            </div>
            <div className="space-y-2.5">
              {selfTurnThread.map((turn) => {
                const isTarget = turn.id === selectedSelfTurnId;
                return (
                  <div
                    key={turn.id}
                    className={`rounded-[6px] border p-3 ${
                      isTarget
                        ? "border-[#8BB3D1] bg-[#E8F1F8]/60"
                        : "border-[#EAE6DD] bg-[#FBF9F5]"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="tabular-nums font-mono text-[#6D6861]">
                        {turn.timestamp}
                      </span>
                      <span className="font-semibold text-[#1C1917]">
                        {turn.speaker}
                      </span>
                    </div>
                    <p className="font-display mt-1 text-[15px] font-medium leading-6 text-[#1C1917]">
                      “{turn.text}”
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-[#E6E2D8] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t("inspector.constructTitle")}
            </h2>
            <p className="text-sm leading-6 text-[#6D6861]">
              {t("inspector.selfFlaggedPrompt")}
            </p>
            <textarea
              value={selfFlaggedNotes[selectedSelfTurnId] ?? ""}
              onChange={(e) =>
                setSelfFlaggedNote(selectedSelfTurnId, e.target.value)
              }
              placeholder={t("inspector.contextPlaceholder")}
              className="h-28 w-full resize-none rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] p-3 text-sm text-[#1C1917] outline-none transition focus:border-[#1D4E73] focus:bg-white"
            />
            {selfFlaggedNotes[selectedSelfTurnId]?.trim() ? (
              <p className="text-xs font-medium text-[#2B5C35]">
                {t("inspector.selfFlaggedSaved")}
              </p>
            ) : null}
          </div>
        </section>
      ) : activeMoment && currentReflection ? (
        <section className="grid gap-6 rounded-[8px] border border-[#E6E2D8] bg-white p-5 lg:grid-cols-[1.15fr_0.95fr]">
          {/* Left: Verbatim Thread & Transcript Observations */}
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2D8] pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2 py-0.5 text-[11px] font-medium text-[#6D6861]">
                    {t(SIGNAL_LABEL_KEY[activeMoment.signalType])}
                  </span>
                  <span className="tabular-nums font-mono text-xs text-[#6D6861]">
                    {activeMoment.timestampStart}–{activeMoment.timestampEnd}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-semibold text-[#1C1917]">
                  {activeMoment.title}
                </h2>
              </div>

              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  alignedSet.has(activeMoment.id)
                    ? "bg-[#EBF4EC] text-[#2B5C35]"
                    : "bg-[#FDF0E7] text-[#9A3F13]"
                }`}
              >
                {alignedSet.has(activeMoment.id)
                  ? t("inspector.badgeAligned")
                  : t("inspector.badgeBlindSpot")}
              </span>
            </div>

            {/* Raw Verbatim Dialogue Thread */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
                {t("inspector.threadTitle")}
              </p>
              <div className="space-y-2">
                {activeThreadTurns.map((turn) => {
                  const isFocus = isSameName(turn.speaker, analysis.focusPerson);
                  const isPinned = prediction.markedTurnIds.includes(turn.id);
                  return (
                    <div
                      key={turn.id}
                      className={`rounded-[6px] border px-3.5 py-2.5 transition ${
                        turn.id === activeTurnId
                          ? "border-[#1C1917] bg-[#FBF9F5]"
                          : isFocus
                            ? "border-[#E6E2D8] bg-[#FBF8F1]"
                            : "border-[#ECE8E0] bg-white"
                      } ${turn.isCutoffCandidate ? "border-l-[3px] border-l-[#9A3F13]" : ""}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-mono text-[#6D6861]">
                            {turn.timestamp}
                          </span>
                          <span className="font-semibold text-[#1C1917]">
                            {turn.speaker}
                          </span>
                          {isFocus ? (
                            <span className="rounded bg-[#E6E2D8]/60 px-1.5 py-0.5 text-[10px] font-medium text-[#1C1917]">
                              {t("timeline.focusLane")}
                            </span>
                          ) : null}
                          {turn.isCutoffCandidate ? (
                            <span className="rounded bg-[#FDF0E7] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#9A3F13]">
                              {turn.gapFromPrevSec !== null
                                ? `+${turn.gapFromPrevSec}s ${t("timeline.cutoffTag")}`
                                : t("timeline.cutoffTag")}
                            </span>
                          ) : null}
                        </div>
                        {isPinned ? (
                          <span className="rounded-full bg-[#E8F1F8] px-2 py-0.5 text-[10px] font-semibold text-[#1D4E73]">
                            {t("timeline.pinBadge")}
                          </span>
                        ) : null}
                      </div>
                      <p className="font-display mt-1.5 text-[15px] font-medium leading-6 text-[#1C1917]">
                        “{turn.text}”
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 border-t border-[#E6E2D8] pt-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#1C1917]">
                  {t("inspector.observation")}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#6D6861]">
                  {activeMoment.observation}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#1C1917]">
                  {t("inspector.shift")}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#6D6861]">
                  {activeMoment.otherSpeakerShift}
                </p>
              </div>
            </div>

            <InteractionDynamicsPanel moment={activeMoment} />
          </div>

          {/* Right: Self-Construction Panel */}
          <div className="min-w-0 space-y-5 border-t border-[#E6E2D8] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
                {t("inspector.constructTitle")}
              </p>
              <p className="font-display mt-2 text-lg font-semibold leading-7 text-[#1C1917]">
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
                    className={`rounded-[5px] border px-3 py-2 text-left text-xs font-semibold transition active:scale-[0.98] ${
                      selected
                        ? "border-[#1C1917] bg-[#1C1917] text-white"
                        : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1C1917]"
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
                <p className="text-xs font-medium text-[#6D6861]">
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
                        className={`w-full rounded-[5px] border px-3 py-2 text-left text-xs leading-5 transition ${
                          selected
                            ? "border-[#1D4E73] bg-[#E8F1F8] font-medium text-[#1D4E73]"
                            : "border-[#E6E2D8] bg-white text-[#1C1917] hover:border-[#1D4E73]"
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
              <span className="text-xs font-medium text-[#6D6861]">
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
                className="mt-1.5 h-24 w-full resize-none rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] p-3 text-xs leading-5 text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!canApply || isCurrentRefining}
                onClick={() => void refineMoment(activeMoment.id)}
                className="inline-flex h-10 items-center justify-center rounded-[6px] bg-[#1C1917] px-4 text-xs font-semibold text-white transition hover:bg-[#33302D] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#B5AFA5]"
              >
                {isCurrentRefining
                  ? t("inspector.applying")
                  : t("inspector.apply")}
              </button>
              {currentReflection.refined && !isCurrentRefining ? (
                <span className="text-xs font-medium text-[#2B5C35]">
                  {t("inspector.applied")}
                </span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2D8] pt-5">
        <button
          type="button"
          onClick={() => router.push("/predict")}
          className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#E6E2D8] bg-white px-4 text-sm font-medium text-[#1C1917] transition hover:border-[#1C1917]"
        >
          ← {t("mirror.back")}
        </button>
        <button
          type="button"
          onClick={() => router.push("/takeaway")}
          className="inline-flex h-11 items-center justify-center rounded-[6px] bg-[#1C1917] px-5 text-sm font-semibold text-white transition duration-200 hover:bg-[#33302D] active:scale-[0.98]"
        >
          {t("mirror.next")} →
        </button>
      </div>
    </div>
  );
}
