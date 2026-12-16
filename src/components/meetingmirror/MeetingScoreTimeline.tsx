"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef } from "react";
import type { Moment } from "@/lib/meetingmirror";
import type { TranscriptTurn } from "@/lib/transcript";
import { useLang } from "@/i18n/LanguageProvider";
import { CutoffIcon, LayersIcon } from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

type Props = {
  turns: TranscriptTurn[];
  focusPerson: string;
  mode: "predict" | "mirror";
  markedTurnIds: string[];
  moments?: Moment[];
  alignedMomentIds?: string[];
  activeMomentId?: string | null;
  activeTurnId?: string | null;
  layerFilter?: "both" | "predict" | "evidence";
  onTurnClick: (turn: TranscriptTurn, linkedMoment?: Moment) => void;
  onMomentSelect?: (momentId: string) => void;
};

const STICKY_COL_WIDTH = 136;

function turnColumnWidth(turn: TranscriptTurn): number {
  if (turn.isMinimalResponse) return 68;
  return Math.max(78, Math.min(146, Math.round(48 + turn.charCount * 0.92)));
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function MeetingScoreTimeline({
  turns,
  focusPerson,
  mode,
  markedTurnIds,
  moments = [],
  alignedMomentIds = [],
  activeMomentId = null,
  activeTurnId = null,
  layerFilter = "both",
  onTurnClick,
  onMomentSelect,
}: Props) {
  const { t } = useLang();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const turnColRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const speakers = useMemo(() => {
    const order: string[] = [];
    for (const turn of turns) {
      if (!order.includes(turn.speaker)) {
        order.push(turn.speaker);
      }
    }
    const focusIdx = order.findIndex((s) => isSameName(s, focusPerson));
    if (focusIdx > 0) {
      const [focus] = order.splice(focusIdx, 1);
      order.unshift(focus);
    }
    return order;
  }, [turns, focusPerson]);

  const markedSet = useMemo(() => new Set(markedTurnIds), [markedTurnIds]);
  const alignedSet = useMemo(
    () => new Set(alignedMomentIds),
    [alignedMomentIds],
  );

  const turnIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    turns.forEach((turn, idx) => map.set(turn.id, idx));
    return map;
  }, [turns]);

  const turnToMoment = useMemo(() => {
    const map = new Map<string, Moment>();
    for (const m of moments) {
      for (const tid of m.turnIds) {
        if (!map.has(tid)) map.set(tid, m);
      }
    }
    return map;
  }, [moments]);

  const momentSpans = useMemo(() => {
    const raw = moments
      .map((m, idx) => {
        const idxs = m.turnIds
          .map((id) => turnIndexMap.get(id))
          .filter((i): i is number => i !== undefined)
          .sort((a, b) => a - b);
        if (idxs.length === 0) return null;
        return {
          moment: m,
          order: idx + 1,
          startCol: idxs[0] + 2,
          endCol: idxs[idxs.length - 1] + 3,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.startCol - b.startCol || a.endCol - b.endCol);

    const rowEnds: number[] = [];
    return raw.map((item) => {
      let subRow = rowEnds.findIndex((end) => end <= item.startCol);
      if (subRow === -1) {
        subRow = rowEnds.length;
        rowEnds.push(item.endCol);
      } else {
        rowEnds[subRow] = item.endCol;
      }
      return { ...item, subRow };
    });
  }, [moments, turnIndexMap]);

  const gridTemplateColumns = useMemo(() => {
    const colWidths = turns.map((turn) => `${turnColumnWidth(turn)}px`).join(" ");
    return `${STICKY_COL_WIDTH}px ${colWidths}`;
  }, [turns]);

  const showPredict =
    mode === "predict" || layerFilter === "both" || layerFilter === "predict";
  const showEvidence =
    mode === "mirror" && (layerFilter === "both" || layerFilter === "evidence");
  const bracketRowCount =
    showEvidence && momentSpans.length > 0
      ? Math.max(...momentSpans.map((s) => s.subRow)) + 1
      : 0;

  const activeMomentTurnSet = useMemo(() => {
    if (!activeMomentId) return new Set<string>();
    const m = moments.find((item) => item.id === activeMomentId);
    return new Set(m?.turnIds ?? []);
  }, [moments, activeMomentId]);

  const scrollToTurnId = useCallback((turnId: string) => {
    const container = scrollContainerRef.current;
    const el = turnColRefs.current[turnId];
    if (!container || !el) return;
    const visibleWidth = Math.max(0, container.clientWidth - STICKY_COL_WIDTH);
    const targetLeft =
      el.offsetLeft -
      STICKY_COL_WIDTH -
      Math.max(0, (visibleWidth - el.offsetWidth) / 2);
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    if (mode !== "mirror" || !activeMomentId) return;
    const targetMoment = moments.find((m) => m.id === activeMomentId);
    const firstTurnId = targetMoment?.turnIds[0];
    if (firstTurnId) {
      scrollToTurnId(firstTurnId);
    }
  }, [mode, activeMomentId, moments, scrollToTurnId]);

  if (turns.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-[12px] border border-zinc-200/90 bg-white">
      {/* Overview Minimap Strip */}
      <div className="border-b border-zinc-200/80 bg-zinc-50/80 px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600">
            <LayersIcon className="h-3.5 w-3.5 text-zinc-400" />
            {t("timeline.minimapLabel")}
          </span>
          <div className="tabular-nums flex items-center gap-2 font-mono text-[10px] text-zinc-500">
            <span>{turns[0].timestamp}</span>
            <span className="text-zinc-300">—</span>
            <span>{turns[turns.length - 1].timestamp}</span>
            <span className="rounded-full bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
              {turns.length}T
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("timeline.minimapLabel")}
          className="mt-2 flex h-3.5 w-full items-stretch gap-[2px] rounded-full bg-zinc-200/65 p-[2px]"
        >
          {turns.map((turn) => {
            const linkedMoment = turnToMoment.get(turn.id);
            const isPinned = showPredict && markedSet.has(turn.id);
            const isEvidence = showEvidence && Boolean(linkedMoment);
            const isOverlap = isPinned && isEvidence;
            const isActive =
              activeTurnId === turn.id ||
              (showEvidence && activeMomentTurnSet.has(turn.id));
            const isFocusTurn = isSameName(turn.speaker, focusPerson);

            let barTone = isFocusTurn ? "bg-zinc-400/90" : "bg-zinc-300";
            if (isOverlap) barTone = "bg-emerald-500";
            else if (isEvidence) barTone = "bg-orange-500";
            else if (isPinned) barTone = "bg-blue-600";
            else if (showEvidence && turn.isCutoffCandidate)
              barTone = "bg-orange-300";

            return (
              <button
                key={`mini-${turn.id}`}
                type="button"
                onClick={() => {
                  scrollToTurnId(turn.id);
                  onTurnClick(turn, linkedMoment);
                }}
                style={{ flexGrow: turnColumnWidth(turn), flexBasis: 0 }}
                title={`[${turn.timestamp}] ${turn.speaker}: ${turn.text}`}
                className={`rounded-full transition-all duration-150 hover:opacity-80 ${barTone} ${
                  isActive ? "z-10 scale-y-125 ring-1 ring-zinc-950" : ""
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Scrollable Musical Score Grid */}
      <div ref={scrollContainerRef} className="score-scroll overflow-x-auto">
        <div
          className="score-canvas-grid relative min-w-max pb-3.5"
          style={{
            display: "grid",
            gridTemplateColumns,
            rowGap: "6px",
          }}
        >
          {/* Time Ruler Row */}
          <div
            style={{ gridColumn: 1, gridRow: 1 }}
            className="sticky left-0 z-30 flex items-center justify-between border-b border-r border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 shadow-[8px_0_16px_-10px_rgba(9,9,11,0.14)]"
          >
            <span>Score</span>
            <span className="font-mono text-[10px] font-normal text-zinc-400">
              {speakers.length}P
            </span>
          </div>
          {turns.map((turn, idx) => {
            const isClusterBreak =
              idx === 0 ||
              (turn.gapFromPrevSec !== null && turn.gapFromPrevSec >= 90);
            const showTs =
              isClusterBreak || idx === turns.length - 1 || idx % 4 === 0;
            return (
              <div
                key={`ruler-${turn.id}`}
                style={{ gridColumn: idx + 2, gridRow: 1 }}
                className={`flex items-center justify-between border-b border-zinc-200 bg-zinc-50/90 px-2 py-2.5 ${
                  isClusterBreak && idx > 0
                    ? "border-l border-dashed border-l-zinc-300"
                    : ""
                }`}
              >
                <span className="tabular-nums font-mono text-[10px] text-zinc-500">
                  {showTs ? turn.timestamp : `·${idx + 1}`}
                </span>
                {showEvidence && turn.isCutoffCandidate ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-orange-700 ring-1 ring-orange-200">
                    <CutoffIcon className="h-2.5 w-2.5" />
                    {turn.gapFromPrevSec !== null
                      ? `+${turn.gapFromPrevSec}s`
                      : t("timeline.cutoffTag")}
                  </span>
                ) : null}
              </div>
            );
          })}

          {/* Moment Bracket Lane (Mirror mode when evidence layer active) */}
          {bracketRowCount > 0 ? (
            <>
              <div
                style={{
                  gridColumn: 1,
                  gridRow:
                    bracketRowCount > 1 ? `2 / span ${bracketRowCount}` : 2,
                }}
                className="sticky left-0 z-30 flex items-center gap-1.5 border-r border-zinc-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-orange-700 shadow-[8px_0_16px_-10px_rgba(9,9,11,0.14)]"
              >
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                {t("timeline.signalBadge")}
              </div>
              {momentSpans.map(
                ({ moment, order, startCol, endCol, subRow }) => {
                  const isSelected = activeMomentId === moment.id;
                  const isAligned = alignedSet.has(moment.id);
                  return (
                    <button
                      key={`bracket-${moment.id}`}
                      type="button"
                      onClick={() => onMomentSelect?.(moment.id)}
                      style={{
                        gridColumn: `${startCol} / ${endCol}`,
                        gridRow: 2 + subRow,
                      }}
                      title={moment.title}
                      className={`studio-ease mx-1 flex items-center justify-between gap-2 rounded-[8px] border px-2.5 py-1.5 text-left text-[11px] font-medium transition-all duration-200 ${
                        isSelected
                          ? isAligned
                            ? "border-emerald-700 bg-emerald-600 text-white shadow-sm"
                            : "border-orange-700 bg-orange-600 text-white shadow-sm"
                          : isAligned
                            ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-500"
                            : "border-orange-300 bg-orange-50 text-orange-900 hover:border-orange-500"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`tabular-nums inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : isAligned
                                ? "bg-emerald-600 text-white"
                                : "bg-orange-600 text-white"
                          }`}
                        >
                          {order}
                        </span>
                        <span className="truncate">{moment.title}</span>
                      </span>
                      {isAligned ? (
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-white text-emerald-700 ring-1 ring-emerald-200"
                          }`}
                        >
                          {t("timeline.overlapBadge")}
                        </span>
                      ) : null}
                    </button>
                  );
                },
              )}
            </>
          ) : null}

          {/* Speaker Lanes */}
          {speakers.map((speaker, speakerIdx) => {
            const isFocus = isSameName(speaker, focusPerson);
            const speakerTurns = turns.filter((x) => x.speaker === speaker);
            const laneRow = 2 + bracketRowCount + speakerIdx;
            const tone = getSpeakerTone(speakerIdx, isFocus);

            return (
              <Fragment key={`lane-${speaker}`}>
                <div
                  style={{ gridColumn: 1, gridRow: laneRow }}
                  className={`sticky left-0 z-20 flex items-center gap-2.5 border-r border-zinc-200 px-3.5 py-2.5 shadow-[8px_0_16px_-10px_rgba(9,9,11,0.14)] ${
                    isFocus ? "bg-zinc-50" : "bg-white"
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${tone.avatar}`}
                  >
                    {getInitials(speaker)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-zinc-950">
                      {speaker}
                    </p>
                    <p className="tabular-nums text-[10px] text-zinc-500">
                      {speakerTurns.length}T
                      {isFocus ? ` · ${t("timeline.focusLane")}` : ""}
                    </p>
                  </div>
                </div>

                {turns.map((turn, idx) => {
                  const col = idx + 2;
                  const isSpeakerHere = turn.speaker === speaker;
                  const isClusterBreak =
                    idx > 0 &&
                    turn.gapFromPrevSec !== null &&
                    turn.gapFromPrevSec >= 90;
                  const linkedMoment = turnToMoment.get(turn.id);
                  const isPinned = showPredict && markedSet.has(turn.id);
                  const isEvidence = showEvidence && Boolean(linkedMoment);
                  const isOverlap = isPinned && isEvidence;
                  const isActive =
                    activeTurnId === turn.id ||
                    (showEvidence && activeMomentTurnSet.has(turn.id));

                  if (!isSpeakerHere) {
                    return (
                      <div
                        key={`empty-${speaker}-${turn.id}`}
                        style={{ gridColumn: col, gridRow: laneRow }}
                        className={`relative flex items-center px-1.5 py-2 ${
                          isFocus ? "bg-zinc-50/70" : ""
                        } ${
                          isClusterBreak
                            ? "border-l border-dashed border-l-zinc-300"
                            : ""
                        }`}
                      >
                        <div className="h-[1px] w-full bg-zinc-200/75" />
                      </div>
                    );
                  }

                  let toneClasses =
                    "border-zinc-200 bg-white text-zinc-900 shadow-[0_1px_2px_rgba(9,9,11,0.04)] hover:border-zinc-400";
                  if (isOverlap) {
                    toneClasses =
                      "border-emerald-300 bg-emerald-50/90 text-zinc-950 hover:border-emerald-500";
                  } else if (isEvidence) {
                    toneClasses =
                      "border-orange-300 bg-orange-50/90 text-zinc-950 hover:border-orange-500";
                  } else if (isPinned) {
                    toneClasses =
                      "border-blue-300 bg-blue-50/90 text-zinc-950 hover:border-blue-500";
                  }

                  return (
                    <div
                      key={`cell-${turn.id}`}
                      ref={(node) => {
                        turnColRefs.current[turn.id] = node;
                      }}
                      style={{ gridColumn: col, gridRow: laneRow }}
                      className={`relative flex items-center px-1.5 py-1.5 ${
                        isFocus ? "bg-zinc-50/70" : ""
                      } ${
                        isClusterBreak
                          ? "border-l border-dashed border-l-zinc-300"
                          : ""
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-zinc-200/75" />
                      <button
                        type="button"
                        onClick={() => onTurnClick(turn, linkedMoment)}
                        title={`[${turn.timestamp}] ${turn.speaker}: ${turn.text}`}
                        className={`studio-ease relative z-10 flex w-full flex-col justify-center border px-2.5 text-left transition-all duration-150 hover:-translate-y-[1px] hover:shadow-sm active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-zinc-950 ${
                          turn.isMinimalResponse
                            ? "rounded-full py-1.5"
                            : "rounded-[10px] py-2"
                        } ${toneClasses} ${
                          isActive
                            ? "ring-2 ring-zinc-950 ring-offset-1 ring-offset-white"
                            : ""
                        } ${
                          showEvidence && turn.isCutoffCandidate
                            ? "border-l-[3px] border-l-orange-500"
                            : ""
                        }`}
                      >
                        {isPinned ? (
                          <span
                            className={`absolute -right-1 -top-1.5 h-3 w-3 rounded-full border-2 border-white shadow-xs ${
                              isOverlap ? "bg-emerald-600" : "bg-blue-600"
                            }`}
                            aria-label={t("timeline.pinBadge")}
                          />
                        ) : null}

                        {turn.isMinimalResponse ? (
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                            <span className="truncate text-[10px] font-medium text-zinc-600">
                              {turn.text}
                            </span>
                          </div>
                        ) : (
                          <span className="line-clamp-2 text-[11px] font-medium leading-[1.35]">
                            {turn.text}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Compact Studio Legend Footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-200/80 bg-zinc-50/90 px-4 py-2.5 text-[11px] font-medium text-zinc-600">
        {showPredict ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-blue-100" />
            {t("timeline.pinBadge")}
          </span>
        ) : null}
        {mode === "mirror" && showEvidence ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] border border-orange-300 bg-orange-50" />
              {t("timeline.signalBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] border border-emerald-300 bg-emerald-50" />
              {t("timeline.overlapBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-[3px] rounded-full bg-orange-500" />
              {t("timeline.cutoffTag")}
            </span>
          </>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
          {t("timeline.minimalTag")}
        </span>
      </div>
    </div>
  );
}
