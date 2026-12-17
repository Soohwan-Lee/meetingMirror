"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TranscriptTurn } from "@/lib/transcript";
import type { PinFeel, ReactionFeel } from "@/lib/rashomon";
import { getSpeakerTone } from "./lib";

/*
 * Conversation flow — one row per person, one bar per remark.
 *
 * - Bar width follows remark length; time runs left to right.
 * - Early / Middle / Late ticks split the meeting into thirds.
 * - Step 2 (predict): words stay hidden unless the person chose to peek.
 * - Step 3 (mirror): numbered lines mark the moments to look at.
 * - Per-person reactions are only rendered when the caller passes them
 *   (names-shown view). With names hidden they never reach the DOM.
 */

export type FlowRange = "all" | "early" | "middle" | "late";

export type FlowMarker = {
  id: string;
  turnId: string;
  label: string;
  tone: "split" | "matched" | "revisit";
  active?: boolean;
};

export type FlowReaction = {
  turnId: string;
  speaker: string;
  feel: ReactionFeel;
};

export type MeetingScoreTimelineProps = {
  turns: TranscriptTurn[];
  focusPerson: string;
  mode: "predict" | "mirror";
  pureBlind?: boolean;
  markedTurnIds: string[];
  pinFeels?: Record<string, PinFeel>;
  pinJots?: Record<string, string>;
  range?: FlowRange;
  markers?: FlowMarker[];
  reactions?: FlowReaction[];
  activeTurnId?: string | null;
  onTurnClick: (turn: TranscriptTurn, anchor: HTMLElement) => void;
  onMarkerClick?: (markerId: string) => void;
  onKeyboardScrub?: () => void;
};

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function phaseOfIndex(
  index: number,
  total: number,
): Exclude<FlowRange, "all"> {
  if (total <= 0) return "early";
  const third = total / 3;
  if (index < third) return "early";
  if (index < third * 2) return "middle";
  return "late";
}

function barWidth(turn: TranscriptTurn): number {
  return Math.max(12, Math.min(56, Math.round(8 + turn.charCount / 6)));
}

const ROW_H = 56;
const AXIS_H = 34;

const FEEL_DOT: Record<PinFeel, string> = {
  unresolved: "rounded-full bg-sky-400",
  cutoff: "rotate-45 rounded-[2px] bg-sky-400",
  aligned: "rounded-full bg-sky-400/40 ring-1 ring-sky-300",
};

const REACTION_DOT: Record<ReactionFeel, string> = {
  aligned: "rounded-full bg-emerald-400",
  unresolved: "rounded-full ring-2 ring-orange-400",
  cutoff: "rotate-45 rounded-[2px] bg-orange-400",
  unmarked: "rounded-full bg-zinc-600",
};

const MARKER_TONE: Record<FlowMarker["tone"], { line: string; dot: string }> = {
  split: { line: "bg-orange-400/70", dot: "bg-orange-500 text-[#0A0B0D]" },
  revisit: { line: "bg-amber-400/60", dot: "bg-amber-400 text-[#0A0B0D]" },
  matched: { line: "bg-emerald-400/50", dot: "bg-emerald-400 text-[#0A0B0D]" },
};

export function MeetingScoreTimeline({
  turns,
  focusPerson,
  mode,
  pureBlind = false,
  markedTurnIds,
  pinFeels = {},
  pinJots = {},
  range = "all",
  markers = [],
  reactions = [],
  activeTurnId = null,
  onTurnClick,
  onMarkerClick,
  onKeyboardScrub,
}: MeetingScoreTimelineProps) {
  const { t } = useLang();
  const scrollRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const scrubbedRef = useRef(false);

  /* People: me first, then in order of first remark */
  const people = useMemo(() => {
    const order: string[] = [];
    for (const turn of turns) {
      if (!order.some((n) => isSameName(n, turn.speaker))) order.push(turn.speaker);
    }
    const meIdx = order.findIndex((n) => isSameName(n, focusPerson));
    if (meIdx > 0) {
      const [me] = order.splice(meIdx, 1);
      order.unshift(me);
    }
    return order;
  }, [turns, focusPerson]);

  const rowOf = useMemo(() => {
    const map = new Map<string, number>();
    people.forEach((name, idx) => map.set(name.trim().toLowerCase(), idx));
    return map;
  }, [people]);

  const visible = useMemo(() => {
    const total = turns.length;
    return turns
      .map((turn, index) => ({ turn, index, phase: phaseOfIndex(index, total) }))
      .filter((item) => range === "all" || item.phase === range);
  }, [turns, range]);

  const markedSet = useMemo(() => new Set(markedTurnIds), [markedTurnIds]);

  const markersByTurn = useMemo(() => {
    const map = new Map<string, FlowMarker[]>();
    for (const m of markers) {
      const list = map.get(m.turnId) ?? [];
      list.push(m);
      map.set(m.turnId, list);
    }
    return map;
  }, [markers]);

  const reactionsByTurn = useMemo(() => {
    const map = new Map<string, FlowReaction[]>();
    for (const r of reactions) {
      const list = map.get(r.turnId) ?? [];
      list.push(r);
      map.set(r.turnId, list);
    }
    return map;
  }, [reactions]);

  const rovingId =
    (activeTurnId && visible.some((v) => v.turn.id === activeTurnId)
      ? activeTurnId
      : visible[0]?.turn.id) ?? null;

  /* Keep the active remark in view */
  useEffect(() => {
    if (!activeTurnId) return;
    const el = barRefs.current.get(activeTurnId);
    const box = scrollRef.current;
    if (!el || !box) return;
    const col = el.parentElement;
    const left = col ? col.offsetLeft : 0;
    if (left < box.scrollLeft + 24 || left > box.scrollLeft + box.clientWidth - 48) {
      box.scrollTo({
        left: Math.max(0, left - box.clientWidth / 2),
        behavior: "smooth",
      });
    }
  }, [activeTurnId, range]);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, pos: number) {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = Math.min(visible.length - 1, pos + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, pos - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = visible.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = visible[next];
    if (!target) return;
    barRefs.current.get(target.turn.id)?.focus();
    if (!scrubbedRef.current) {
      scrubbedRef.current = true;
      onKeyboardScrub?.();
    }
  }

  const phaseLabel: Record<Exclude<FlowRange, "all">, string> = {
    early: t("recall.phaseEarly"),
    middle: t("recall.phaseMiddle"),
    late: t("recall.phaseLate"),
  };

  const contentHeight = AXIS_H + people.length * ROW_H;

  return (
    <div
      role="group"
      aria-label={t("score.aria")}
      className="relative flex overflow-hidden rounded-[14px] border border-white/[0.06] bg-[#0D1016]"
    >
      {/* Names */}
      <div className="w-[104px] shrink-0 border-r border-white/[0.06] sm:w-[124px]">
        <div style={{ height: AXIS_H }} />
        {people.map((name, idx) => {
          const isMe = isSameName(name, focusPerson);
          return (
            <div
              key={name}
              style={{ height: ROW_H }}
              className={`flex items-center gap-2 px-3 ${
                idx > 0 ? "border-t border-white/[0.04]" : ""
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${getSpeakerTone(idx, isMe).dot}`}
              />
              <span
                className={`truncate text-sm ${
                  isMe ? "font-semibold text-[#F4F5F7]" : "text-zinc-300"
                }`}
              >
                {name}
              </span>
              {isMe ? (
                <span className="shrink-0 text-xs text-zinc-500">
                  {t("recall.me")}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Flow */}
      <div
        ref={scrollRef}
        className="score-scroll relative min-w-0 flex-1 overflow-x-auto"
      >
        <div
          className="relative flex min-w-full gap-[3px] px-3"
          style={{ height: contentHeight }}
        >
          {people.map((name, idx) =>
            idx > 0 ? (
              <span
                key={`guide-${name}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 h-px bg-white/[0.04]"
                style={{ top: AXIS_H + idx * ROW_H }}
              />
            ) : null,
          )}

          {visible.map(({ turn, phase }, pos) => {
            const row = rowOf.get(turn.speaker.trim().toLowerCase()) ?? 0;
            const isMe = isSameName(turn.speaker, focusPerson);
            const tone = getSpeakerTone(row, isMe);
            const width = barWidth(turn);
            const marked = markedSet.has(turn.id);
            const feel = pinFeels[turn.id] ?? "unresolved";
            const isActive = activeTurnId === turn.id;
            const prev = visible[pos - 1];
            const phaseStart = !prev || prev.phase !== phase;
            const turnMarkers = markersByTurn.get(turn.id) ?? [];
            const turnReactions = reactionsByTurn.get(turn.id) ?? [];
            const hideWords = mode === "predict" && pureBlind;
            const label = hideWords
              ? `${turn.timestamp} ${t("predict.maskedBeatLabel", {
                  speaker: turn.speaker,
                  n: turn.charCount,
                })}`
              : `${turn.timestamp} ${turn.speaker}: ${turn.text}`;
            const dimmed = mode === "mirror" && markers.length > 0;

            return (
              <div
                key={turn.id}
                className="relative"
                style={{ flex: "1 0 auto", minWidth: width, maxWidth: width + 44, height: contentHeight }}
              >
                {phaseStart ? (
                  <>
                    {pos > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -left-[2px] top-2 bottom-0 w-px bg-white/[0.12]"
                      />
                    ) : null}
                    {turnMarkers.length === 0 ? (
                      <span className="absolute left-1 top-2 whitespace-nowrap text-xs text-zinc-500">
                        {phaseLabel[phase]}
                      </span>
                    ) : null}
                  </>
                ) : null}

                {turnMarkers.map((m) => {
                  const toneCls = MARKER_TONE[m.tone];
                  return (
                    <div key={m.id}>
                      <span
                        aria-hidden="true"
                        className={`absolute left-1/2 w-[2px] -translate-x-1/2 ${toneCls.line} ${
                          m.active ? "opacity-100" : "opacity-50"
                        }`}
                        style={{ top: AXIS_H - 6, bottom: 0 }}
                      />
                      <button
                        type="button"
                        onClick={() => onMarkerClick?.(m.id)}
                        aria-label={t("compare.momentLabel", { n: m.label })}
                        aria-pressed={Boolean(m.active)}
                        className={`mm-focus absolute left-1/2 top-1.5 z-10 inline-flex h-6 min-w-6 -translate-x-1/2 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums ${toneCls.dot} ${
                          m.active ? "ring-2 ring-white/80" : ""
                        }`}
                      >
                        {m.label}
                      </button>
                    </div>
                  );
                })}

                <button
                  ref={(el) => {
                    if (el) barRefs.current.set(turn.id, el);
                    else barRefs.current.delete(turn.id);
                  }}
                  type="button"
                  data-turn-id={turn.id}
                  data-mm="turn-block"
                  tabIndex={turn.id === rovingId ? 0 : -1}
                  aria-label={label}
                  aria-pressed={mode === "predict" ? marked : undefined}
                  title={hideWords ? `${turn.timestamp} · ${turn.speaker}` : label}
                  onClick={(e) => onTurnClick(turn, e.currentTarget)}
                  onKeyDown={(e) => handleKey(e, pos)}
                  className={`mm-focus-recall absolute left-1/2 -translate-x-1/2 rounded-[6px] transition-opacity ${tone.bar} ${
                    !hideWords && turn.isCutoffCandidate ? "mm-bubble-cut" : ""
                  } ${
                    isActive
                      ? "opacity-100 outline outline-2 outline-offset-2 outline-white/80"
                      : marked
                        ? "opacity-100"
                        : dimmed
                          ? "opacity-40 hover:opacity-90"
                          : "opacity-70 hover:opacity-100"
                  }`}
                  style={{
                    top: AXIS_H + row * ROW_H + (ROW_H - 20) / 2,
                    height: 20,
                    width,
                  }}
                />

                {marked ? (
                  <span
                    aria-hidden="true"
                    title={pinJots[turn.id] || undefined}
                    className={`pointer-events-none absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 ${FEEL_DOT[feel]}`}
                    style={{ top: AXIS_H + row * ROW_H + 3 }}
                  />
                ) : null}

                {turnReactions.map((r) => {
                  const rRow = rowOf.get(r.speaker.trim().toLowerCase());
                  if (rRow === undefined) return null;
                  return (
                    <span
                      key={`${r.turnId}-${r.speaker}`}
                      data-mm="lane-reaction"
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 ${REACTION_DOT[r.feel]}`}
                      style={{ top: AXIS_H + rRow * ROW_H + ROW_H - 13 }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">
          {t("recall.emptyRange")}
        </p>
      ) : null}
    </div>
  );
}
