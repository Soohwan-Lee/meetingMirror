"use client";

import { Fragment, useMemo } from "react";
import type { Moment } from "@/lib/meetingmirror";
import type { TranscriptTurn } from "@/lib/transcript";
import { useLang } from "@/i18n/LanguageProvider";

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

function turnColumnWidth(turn: TranscriptTurn): number {
  if (turn.isMinimalResponse) return 56;
  return Math.max(68, Math.min(138, Math.round(42 + turn.charCount * 0.95)));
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
    return `118px ${colWidths}`;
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

  if (turns.length === 0) return null;

  return (
    <div className="rounded-[8px] border border-[#E6E2D8] bg-white">
      <div className="overflow-x-auto">
        <div
          className="score-canvas-grid relative min-w-max pb-3"
          style={{
            display: "grid",
            gridTemplateColumns,
            rowGap: "6px",
          }}
        >
          {/* Time Ruler Row */}
          <div
            style={{ gridColumn: 1, gridRow: 1 }}
            className="sticky left-0 z-20 flex items-center border-b border-r border-[#E6E2D8] bg-[#FBF9F5] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-[#6D6861]"
          >
            Score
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
                className={`flex items-center justify-between border-b border-[#E6E2D8] bg-[#FBF9F5]/90 px-1.5 py-2 ${
                  isClusterBreak && idx > 0
                    ? "border-l border-dashed border-l-[#C9C2B6]"
                    : ""
                }`}
              >
                <span className="tabular-nums font-mono text-[10px] text-[#6D6861]">
                  {showTs ? turn.timestamp : `·${idx + 1}`}
                </span>
                {turn.isCutoffCandidate ? (
                  <span className="rounded bg-[#FDF0E7] px-1 py-0.5 font-mono text-[9px] font-semibold text-[#9A3F13]">
                    {turn.gapFromPrevSec !== null ? `+${turn.gapFromPrevSec}s` : t("timeline.cutoffTag")}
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
                className="sticky left-0 z-20 flex items-center border-r border-[#E6E2D8] bg-white/95 px-3 py-1 text-[11px] font-medium text-[#9A3F13]"
              >
                {t("timeline.signalBadge")}
              </div>
              {momentSpans.map(({ moment, order, startCol, endCol, subRow }) => {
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
                    className={`mx-0.5 flex items-center justify-between gap-1.5 rounded-[4px] border px-2 py-1 text-left text-[11px] font-medium transition duration-200 ${
                      isSelected
                        ? isAligned
                          ? "border-[#2B5C35] bg-[#2B5C35] text-white"
                          : "border-[#9A3F13] bg-[#9A3F13] text-white"
                        : isAligned
                          ? "border-[#6EA478] bg-[#EBF4EC] text-[#2B5C35] hover:border-[#2B5C35]"
                          : "border-[#DC8A55] bg-[#FDF0E7] text-[#9A3F13] hover:border-[#9A3F13]"
                    }`}
                  >
                    <span className="truncate">
                      #{order} {moment.title}
                    </span>
                    {isAligned ? (
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-white/80 text-[#2B5C35]"
                        }`}
                      >
                        {t("timeline.overlapBadge")}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </>
          ) : null}

          {/* Speaker Lanes */}
          {speakers.map((speaker, speakerIdx) => {
            const isFocus = isSameName(speaker, focusPerson);
            const speakerTurns = turns.filter((x) => x.speaker === speaker);
            const laneRow = 2 + bracketRowCount + speakerIdx;
            return (
              <Fragment key={`lane-${speaker}`}>
                <div
                  style={{ gridColumn: 1, gridRow: laneRow }}
                  className={`sticky left-0 z-10 flex items-center justify-between gap-1 border-r border-[#E6E2D8] px-3 py-2.5 ${
                    isFocus ? "bg-[#FBF8F1]" : "bg-white/95"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">
                      {speaker}
                    </p>
                    <p className="tabular-nums text-[10px] text-[#6D6861]">
                      {speakerTurns.length}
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
                        className={`relative flex items-center px-1 py-2 ${
                          isFocus ? "bg-[#FBF8F1]/60" : ""
                        } ${
                          isClusterBreak
                            ? "border-l border-dashed border-l-[#D6D0C4]"
                            : ""
                        }`}
                      >
                        <div className="h-[1px] w-full bg-[#ECE8DF]" />
                      </div>
                    );
                  }

                  let toneClasses =
                    "border-[#DCD6CA] bg-white text-[#1C1917] hover:border-[#1C1917]";
                  if (isOverlap) {
                    toneClasses =
                      "border-[#6EA478] bg-[#EBF4EC] text-[#1C1917] hover:border-[#2B5C35]";
                  } else if (isEvidence) {
                    toneClasses =
                      "border-[#DC8A55] bg-[#FDF0E7] text-[#1C1917] hover:border-[#9A3F13]";
                  } else if (isPinned) {
                    toneClasses =
                      "border-[#8BB3D1] bg-[#E8F1F8] text-[#1C1917] hover:border-[#1D4E73]";
                  }

                  return (
                    <div
                      key={`cell-${turn.id}`}
                      style={{ gridColumn: col, gridRow: laneRow }}
                      className={`relative flex items-center px-1 py-1.5 ${
                        isFocus ? "bg-[#FBF8F1]/60" : ""
                      } ${
                        isClusterBreak
                          ? "border-l border-dashed border-l-[#D6D0C4]"
                          : ""
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-[#ECE8DF]" />
                      <button
                        type="button"
                        onClick={() => onTurnClick(turn, linkedMoment)}
                        title={`[${turn.timestamp}] ${turn.speaker}: ${turn.text}`}
                        className={`relative z-10 flex w-full flex-col justify-center rounded-[5px] border px-2 py-1.5 text-left transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#1C1917] ${toneClasses} ${
                          isActive ? "ring-2 ring-[#1C1917]" : ""
                        } ${turn.isCutoffCandidate ? "border-l-[3px] border-l-[#9A3F13]" : ""}`}
                      >
                        {isPinned ? (
                          <span
                            className={`absolute -top-1.5 right-1.5 h-2.5 w-2.5 rounded-full border border-white ${
                              isOverlap ? "bg-[#2B5C35]" : "bg-[#1D4E73]"
                            }`}
                            aria-label={t("timeline.pinBadge")}
                          />
                        ) : null}

                        {turn.isMinimalResponse ? (
                          <div className="flex items-center gap-1">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6D6861]" />
                            <span className="truncate text-[10px] text-[#6D6861]">
                              {turn.text}
                            </span>
                          </div>
                        ) : (
                          <span className="line-clamp-2 text-[11px] leading-[1.3]">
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

      {/* Compact Legend Footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E6E2D8] bg-[#FBF9F5] px-4 py-2 text-[11px] text-[#6D6861]">
        {showPredict ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1D4E73]" />
            {t("timeline.pinBadge")}
          </span>
        ) : null}
        {mode === "mirror" && showEvidence ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] border border-[#DC8A55] bg-[#FDF0E7]" />
              {t("timeline.signalBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] border border-[#6EA478] bg-[#EBF4EC]" />
              {t("timeline.overlapBadge")}
            </span>
          </>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-[3px] bg-[#9A3F13]" />
          {t("timeline.cutoffTag")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6D6861]" />
          {t("timeline.minimalTag")}
        </span>
      </div>
    </div>
  );
}
