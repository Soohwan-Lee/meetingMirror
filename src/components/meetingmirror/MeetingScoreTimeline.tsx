"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef } from "react";
import type { Moment } from "@/lib/meetingmirror";
import type {
  DivergenceHotspot,
  MirrorMode,
  PinFeel,
} from "@/lib/rashomon";
import type { TranscriptTurn } from "@/lib/transcript";
import { useLang } from "@/i18n/LanguageProvider";
import { CutoffIcon, LayersIcon } from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

type Props = {
  turns: TranscriptTurn[];
  focusPerson: string;
  mode: "predict" | "mirror";
  mirrorMode?: MirrorMode;
  pureBlind?: boolean;
  markedTurnIds: string[];
  pinFeels?: Record<string, PinFeel>;
  moments?: Moment[];
  hotspots?: DivergenceHotspot[];
  alignedMomentIds?: string[];
  activeMomentId?: string | null;
  activeTurnId?: string | null;
  layerFilter?: "both" | "predict" | "evidence";
  onTurnClick: (turn: TranscriptTurn, linkedMoment?: Moment) => void;
  onMomentSelect?: (momentId: string) => void;
};

const STICKY_COL_WIDTH = 136;

function turnColumnWidth(turn: TranscriptTurn): number {
  if (turn.isMinimalResponse) return 72;
  return Math.max(84, Math.min(148, Math.round(52 + turn.charCount * 0.92)));
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function MeetingScoreTimeline({
  turns,
  focusPerson,
  mode,
  mirrorMode = "solo",
  pureBlind = false,
  markedTurnIds,
  pinFeels = {},
  moments = [],
  hotspots = [],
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

  const momentById = useMemo(() => {
    const map = new Map<string, Moment>();
    for (const m of moments) map.set(m.id, m);
    return map;
  }, [moments]);

  const turnToMoment = useMemo(() => {
    const map = new Map<string, Moment>();
    for (const m of moments) {
      for (const tid of m.turnIds) {
        if (!map.has(tid)) map.set(tid, m);
      }
    }
    return map;
  }, [moments]);

  const anchorTurnToHotspot = useMemo(() => {
    const map = new Map<string, DivergenceHotspot>();
    for (const h of hotspots) {
      map.set(h.anchorTurnId, h);
    }
    return map;
  }, [hotspots]);

  const turnToHotspot = useMemo(() => {
    const map = new Map<string, DivergenceHotspot>();
    for (const h of hotspots) {
      for (const tid of h.turnIds) {
        if (!map.has(tid)) map.set(tid, h);
      }
    }
    return map;
  }, [hotspots]);

  const showPredict =
    mode === "predict" || layerFilter === "both" || layerFilter === "predict";
  const showEvidence =
    mode === "mirror" && (layerFilter === "both" || layerFilter === "evidence");
  const isRashomonMirror = mode === "mirror" && mirrorMode === "rashomon" && hotspots.length > 0;

  const spanItems = useMemo(() => {
    const source = isRashomonMirror
      ? hotspots.map((h, idx) => ({
          id: h.linkedMomentId,
          title: h.title,
          turnIds: h.turnIds,
          order: idx + 1,
          isSplit:
            h.reactions.some((r) => r.feel === "aligned") &&
            h.reactions.some((r) => r.feel !== "aligned"),
        }))
      : moments.map((m, idx) => ({
          id: m.id,
          title: m.title,
          turnIds: m.turnIds,
          order: idx + 1,
          isSplit: !alignedSet.has(m.id),
        }));

    const raw = source
      .map((item) => {
        const idxs = item.turnIds
          .map((id) => turnIndexMap.get(id))
          .filter((i): i is number => i !== undefined)
          .sort((a, b) => a - b);
        if (idxs.length === 0) return null;
        return {
          ...item,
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
  }, [isRashomonMirror, hotspots, moments, alignedSet, turnIndexMap]);

  const gridTemplateColumns = useMemo(() => {
    const colWidths = turns.map((turn) => `${turnColumnWidth(turn)}px`).join(" ");
    return `${STICKY_COL_WIDTH}px ${colWidths}`;
  }, [turns]);

  const bracketRowCount =
    showEvidence && spanItems.length > 0
      ? Math.max(...spanItems.map((s) => s.subRow)) + 1
      : 0;

  const activeTurnSet = useMemo(() => {
    if (!activeMomentId) return new Set<string>();
    const activeHotspot = isRashomonMirror
      ? hotspots.find((h) => h.linkedMomentId === activeMomentId)
      : undefined;
    if (activeHotspot) return new Set(activeHotspot.turnIds);
    const m = momentById.get(activeMomentId);
    return new Set(m?.turnIds ?? []);
  }, [activeMomentId, isRashomonMirror, hotspots, momentById]);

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
    const activeHotspot = isRashomonMirror
      ? hotspots.find((h) => h.linkedMomentId === activeMomentId)
      : undefined;
    const targetTurnId =
      activeHotspot?.anchorTurnId ??
      momentById.get(activeMomentId)?.turnIds[0];
    if (targetTurnId) {
      scrollToTurnId(targetTurnId);
    }
  }, [mode, activeMomentId, isRashomonMirror, hotspots, momentById, scrollToTurnId]);

  if (turns.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-[10px] border border-white/[0.08] bg-[#0D1016]">
      {/* Overview Scrubber Minimap */}
      <div className="border-b border-white/[0.07] bg-[#0B0D12] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-400">
            <LayersIcon className="h-3.5 w-3.5 text-zinc-500" />
            {t("timeline.minimapLabel")}
          </span>
          <div className="tabular-nums flex items-center gap-2 font-mono text-[10px] text-zinc-500">
            <span>{turns[0].timestamp}</span>
            <span className="text-zinc-700">—</span>
            <span>{turns[turns.length - 1].timestamp}</span>
            <span className="rounded-[4px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
              {turns.length}T
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("timeline.minimapLabel")}
          className="mt-2 flex h-3 w-full items-stretch gap-[2px] rounded-full bg-white/[0.05] p-[2px]"
        >
          {turns.map((turn) => {
            const linkedMoment = turnToMoment.get(turn.id);
            const linkedHotspot = isRashomonMirror
              ? turnToHotspot.get(turn.id)
              : undefined;
            const isPinned = showPredict && markedSet.has(turn.id);
            const isEvidence =
              showEvidence && Boolean(linkedHotspot || linkedMoment);
            const isOverlap = isPinned && isEvidence;
            const isActive =
              activeTurnId === turn.id ||
              (showEvidence && activeTurnSet.has(turn.id));
            const isFocusTurn = isSameName(turn.speaker, focusPerson);

            let barTone = isFocusTurn ? "bg-zinc-600" : "bg-zinc-700/75";
            if (isOverlap) barTone = "bg-emerald-400";
            else if (isEvidence) barTone = "bg-orange-500";
            else if (isPinned) barTone = "bg-sky-400";
            else if (showEvidence && turn.isCutoffCandidate)
              barTone = "bg-orange-400/70";

            const tooltipText =
              mode === "predict" && pureBlind
                ? `[${turn.timestamp}] ${turn.speaker} (${turn.charCount}c)`
                : `[${turn.timestamp}] ${turn.speaker}: ${turn.text}`;

            return (
              <button
                key={`mini-${turn.id}`}
                type="button"
                onClick={() => {
                  scrollToTurnId(turn.id);
                  const targetMoment = linkedHotspot
                    ? momentById.get(linkedHotspot.linkedMomentId) ?? linkedMoment
                    : linkedMoment;
                  onTurnClick(turn, targetMoment);
                }}
                style={{ flexGrow: turnColumnWidth(turn), flexBasis: 0 }}
                title={tooltipText}
                className={`rounded-full transition-all duration-150 hover:opacity-85 ${barTone} ${
                  isActive ? "z-10 scale-y-125 ring-1 ring-white" : ""
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Scrollable Musical Score Grid */}
      <div ref={scrollContainerRef} className="score-scroll overflow-x-auto">
        <div
          className="score-canvas-grid relative min-w-max pb-4"
          style={{
            display: "grid",
            gridTemplateColumns,
            rowGap: "4px",
          }}
        >
          {/* Row 1: Time Ruler */}
          <div
            style={{ gridColumn: 1, gridRow: 1 }}
            className="sticky left-0 z-30 flex items-center justify-between border-b border-r border-white/[0.08] bg-[#0E1117] px-3.5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.8)]"
          >
            <span>Score</span>
            <span className="font-normal text-zinc-500">{speakers.length}P</span>
          </div>
          {turns.map((turn, idx) => {
            const isClusterBreak =
              idx === 0 ||
              (turn.gapFromPrevSec !== null && turn.gapFromPrevSec >= 90);
            const showTs =
              isClusterBreak || idx === turns.length - 1 || idx % 4 === 0;
            const hasRay =
              isRashomonMirror &&
              showEvidence &&
              anchorTurnToHotspot.has(turn.id);

            return (
              <div
                key={`ruler-${turn.id}`}
                style={{ gridColumn: idx + 2, gridRow: 1 }}
                className={`relative flex items-center justify-between border-b border-white/[0.08] bg-[#0F1218] px-2 py-2.5 ${
                  isClusterBreak && idx > 0
                    ? "border-l border-dashed border-l-white/[0.14]"
                    : ""
                }`}
              >
                {hasRay ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full bg-orange-400"
                  />
                ) : null}
                <span className="tabular-nums font-mono text-[10px] text-zinc-400">
                  {showTs ? turn.timestamp : `·${idx + 1}`}
                </span>
                {showEvidence && turn.isCutoffCandidate ? (
                  <span className="inline-flex items-center gap-0.5 rounded-[4px] border border-orange-500/35 bg-orange-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-orange-300">
                    <CutoffIcon className="h-2.5 w-2.5" />
                    {turn.gapFromPrevSec !== null
                      ? `+${turn.gapFromPrevSec}s`
                      : t("timeline.cutoffTag")}
                  </span>
                ) : null}
              </div>
            );
          })}

          {/* Span Band Row(s) */}
          {bracketRowCount > 0 ? (
            <>
              <div
                style={{
                  gridColumn: 1,
                  gridRow:
                    bracketRowCount > 1 ? `2 / span ${bracketRowCount}` : 2,
                }}
                className="sticky left-0 z-30 flex items-center gap-1.5 border-r border-white/[0.08] bg-[#0E1117] px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-orange-400 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.8)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                {isRashomonMirror ? t("mirror.momentNav") : t("timeline.signalBadge")}
              </div>
              {spanItems.map((item) => {
                const isSelected = activeMomentId === item.id;
                const isAligned = !item.isSplit;
                return (
                  <button
                    key={`span-${item.order}-${item.id}`}
                    type="button"
                    onClick={() => onMomentSelect?.(item.id)}
                    style={{
                      gridColumn: `${item.startCol} / ${item.endCol}`,
                      gridRow: 2 + item.subRow,
                    }}
                    title={item.title}
                    className={`studio-ease mx-1 flex items-center justify-between gap-2 rounded-[6px] border px-2.5 py-1 text-left text-[11px] font-medium transition-all duration-150 ${
                      isSelected
                        ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D] shadow-xs"
                        : isAligned
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                          : "border-orange-500/35 bg-orange-500/10 text-orange-200 hover:border-orange-400/60"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`tabular-nums inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] font-mono text-[9px] font-bold ${
                          isSelected
                            ? "bg-[#0A0B0D] text-[#F4F5F7]"
                            : isAligned
                              ? "bg-emerald-400/20 text-emerald-300"
                              : "bg-orange-400/20 text-orange-300"
                        }`}
                      >
                        {String(item.order).padStart(2, "0")}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </span>
                  </button>
                );
              })}
            </>
          ) : null}

          {/* Speaker Staff Lanes */}
          {speakers.map((speaker, spIdx) => {
            const laneRow = 2 + bracketRowCount + spIdx;
            const isFocus = isSameName(speaker, focusPerson);
            const spTurnCount = turns.filter((tr) => tr.speaker === speaker).length;
            const tone = getSpeakerTone(spIdx, isFocus);

            return (
              <Fragment key={speaker}>
                <div
                  style={{ gridColumn: 1, gridRow: laneRow }}
                  className={`sticky left-0 z-20 flex items-center gap-2.5 border-r border-white/[0.08] px-3.5 py-2 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.8)] ${
                    isFocus ? "bg-[#131722]" : "bg-[#0E1117]"
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[10px] font-bold ${tone.avatar}`}
                  >
                    {getInitials(speaker)}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-xs font-semibold ${
                        isFocus ? "text-[#F4F5F7]" : "text-zinc-300"
                      }`}
                    >
                      {speaker}
                    </p>
                    <p className="tabular-nums font-mono text-[10px] text-zinc-500">
                      {spTurnCount}T{isFocus ? ` · ${t("timeline.focusLane")}` : ""}
                    </p>
                  </div>
                </div>

                {turns.map((turn, idx) => {
                  const col = idx + 2;
                  const ownsTurn = turn.speaker === speaker;
                  const isClusterBreak =
                    idx > 0 &&
                    turn.gapFromPrevSec !== null &&
                    turn.gapFromPrevSec >= 90;

                  const anchorHotspot = isRashomonMirror && showEvidence
                    ? anchorTurnToHotspot.get(turn.id)
                    : undefined;
                  const rayReaction = anchorHotspot
                    ? anchorHotspot.reactions.find((r) =>
                        isSameName(r.speaker, speaker),
                      )
                    : undefined;

                  const isPinned = showPredict && markedSet.has(turn.id);
                  const linkedMoment = turnToMoment.get(turn.id);
                  const linkedHotspot = isRashomonMirror
                    ? turnToHotspot.get(turn.id)
                    : undefined;
                  const isEvidence =
                    showEvidence && Boolean(linkedHotspot || linkedMoment);
                  const isOverlap = isPinned && isEvidence;
                  const isActive =
                    activeTurnId === turn.id ||
                    (showEvidence && activeTurnSet.has(turn.id));

                  const pinFeel = pinFeels[turn.id];
                  const cellReaction = linkedHotspot?.reactions.find((r) =>
                    isSameName(r.speaker, speaker),
                  );

                  const rayColorClass = anchorHotspot
                    ? anchorHotspot.reactions.some((r) => r.feel !== "aligned")
                      ? "bg-orange-500/35"
                      : "bg-emerald-400/35"
                    : "";

                  if (!ownsTurn) {
                    return (
                      <div
                        key={`empty-${speaker}-${turn.id}`}
                        style={{ gridColumn: col, gridRow: laneRow }}
                        className={`relative flex items-center justify-center px-1 ${
                          isFocus ? "bg-white/[0.015]" : ""
                        } ${
                          isClusterBreak
                            ? "border-l border-dashed border-l-white/[0.12]"
                            : ""
                        }`}
                      >
                        <div className="h-[1px] w-full bg-white/[0.06]" />
                        {anchorHotspot ? (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 ${rayColorClass}`}
                          />
                        ) : null}
                        {rayReaction ? (
                          <span
                            title={`${rayReaction.speaker}: ${rayReaction.privateRead}`}
                            className={`relative z-10 h-2.5 w-2.5 rounded-full ring-2 ring-[#0D1016] ${
                              rayReaction.feel === "aligned"
                                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                                : "bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.75)]"
                            }`}
                          />
                        ) : null}
                      </div>
                    );
                  }

                  let blockClasses =
                    "border-white/[0.1] bg-[#161923] text-zinc-200 hover:border-white/30";
                  if (mode === "predict" && pureBlind) {
                    if (isPinned) {
                      blockClasses =
                        pinFeel === "aligned"
                          ? "border-emerald-400/75 bg-emerald-500/15 text-emerald-100"
                          : pinFeel === "cutoff"
                            ? "border-orange-400/75 bg-orange-500/15 text-orange-100"
                            : "border-sky-400/80 bg-sky-500/15 text-sky-100";
                    } else {
                      blockClasses =
                        "border-white/[0.09] bg-[#151822] hover:border-white/25";
                    }
                  } else if (isOverlap) {
                    blockClasses =
                      "border-emerald-400/55 bg-emerald-500/12 text-zinc-100 hover:border-emerald-400";
                  } else if (isEvidence) {
                    blockClasses =
                      cellReaction?.feel === "aligned"
                        ? "border-emerald-400/40 bg-emerald-500/10 text-zinc-100 hover:border-emerald-400"
                        : "border-orange-400/50 bg-orange-500/12 text-zinc-100 hover:border-orange-400";
                  } else if (isPinned) {
                    blockClasses =
                      "border-sky-400/65 bg-sky-500/12 text-zinc-100 hover:border-sky-400";
                  }

                  const widthPct = Math.max(
                    18,
                    Math.min(100, Math.round((turn.charCount / 110) * 100)),
                  );

                  return (
                    <div
                      key={`cell-${turn.id}`}
                      ref={(node) => {
                        turnColRefs.current[turn.id] = node;
                      }}
                      style={{ gridColumn: col, gridRow: laneRow }}
                      className={`relative flex items-center px-1.5 py-1.5 ${
                        isFocus ? "bg-white/[0.015]" : ""
                      } ${
                        isClusterBreak
                          ? "border-l border-dashed border-l-white/[0.12]"
                          : ""
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-white/[0.06]" />
                      {anchorHotspot ? (
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 ${rayColorClass}`}
                        />
                      ) : null}

                      <button
                        type="button"
                        onClick={() => {
                          const targetMoment = linkedHotspot
                            ? momentById.get(linkedHotspot.linkedMomentId) ??
                              linkedMoment
                            : linkedMoment;
                          onTurnClick(turn, targetMoment);
                        }}
                        title={
                          mode === "predict" && pureBlind
                            ? `[${turn.timestamp}] ${turn.speaker} · ${turn.charCount}c`
                            : `[${turn.timestamp}] ${turn.speaker}: ${turn.text}`
                        }
                        className={`studio-ease relative z-10 flex w-full flex-col justify-center border px-2.5 text-left transition-all duration-150 hover:-translate-y-[1px] active:scale-[0.98] ${
                          turn.isMinimalResponse && !(mode === "predict" && pureBlind)
                            ? "rounded-full py-1.5"
                            : "rounded-[7px] py-2"
                        } ${blockClasses} ${
                          isActive
                            ? "ring-2 ring-[#F4F5F7] ring-offset-1 ring-offset-[#0D1016]"
                            : ""
                        } ${
                          showEvidence && turn.isCutoffCandidate
                            ? "border-l-[3px] border-l-orange-500"
                            : ""
                        }`}
                      >
                        {isPinned ? (
                          <span
                            className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#0D1016] ${
                              isOverlap
                                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                                : "bg-sky-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]"
                            }`}
                            aria-label={t("timeline.pinBadge")}
                          />
                        ) : isRashomonMirror && cellReaction ? (
                          <span
                            className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#0D1016] ${
                              cellReaction.feel === "aligned"
                                ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]"
                                : "bg-orange-500 shadow-[0_0_6px_rgba(249,115,22,0.7)]"
                            }`}
                          />
                        ) : null}

                        {mode === "predict" && pureBlind ? (
                          <div className="space-y-1.5 py-0.5">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                              <div
                                className={`h-full rounded-full ${
                                  isPinned
                                    ? pinFeel === "aligned"
                                      ? "bg-emerald-400"
                                      : pinFeel === "cutoff"
                                        ? "bg-orange-400"
                                        : "bg-sky-400"
                                    : "bg-zinc-400/65"
                                }`}
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between font-mono text-[9px] text-zinc-500">
                              <span>{turn.timestamp}</span>
                              <span>
                                {isPinned
                                  ? pinFeel === "aligned"
                                    ? "aligned"
                                    : pinFeel === "cutoff"
                                      ? "cut"
                                      : "tense"
                                  : `${turn.charCount}c`}
                              </span>
                            </div>
                          </div>
                        ) : turn.isMinimalResponse ? (
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                            <span className="truncate text-[10px] font-medium text-zinc-300">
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

      {/* Studio Legend Footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.07] bg-[#0B0D12] px-4 py-2.5 text-[11px] font-medium text-zinc-400">
        {showPredict ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(96,165,250,0.75)]" />
            {t("timeline.pinBadge")}
          </span>
        ) : null}
        {mode === "mirror" && showEvidence ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]" />
              {t("timeline.overlapBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_6px_rgba(249,115,22,0.75)]" />
              {t("timeline.signalBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-[3px] rounded-full bg-orange-500" />
              {t("timeline.cutoffTag")}
            </span>
          </>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
          {t("timeline.minimalTag")}
        </span>
      </div>
    </div>
  );
}
