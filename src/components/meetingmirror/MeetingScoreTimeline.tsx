"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TranscriptTurn } from "@/lib/transcript";
import type { PinFeel, ReactionFeel } from "@/lib/rashomon";
import {
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  type TopicChapter,
} from "@/lib/ledger";
import { ScissorsIcon } from "./icons";
import { isSameName } from "./lib";

/*
 * Conversation map — one lane per person, one bar per remark, time runs
 * left to right. Ink on paper: my bars are blue pencil, everyone else is
 * stone. Colour only appears for meaning (brick pins = collisions).
 *
 * - density "full": Step 2 recall lanes (words may be masked).
 * - density "thin": Step 3 map (~96px) with topic bands + numbered pins.
 * - Per-person reactions render only when the caller passes them
 *   (names-shown view). With names hidden they never reach the DOM.
 * - Cut-off cues never render while words are hidden.
 */

export type FlowRange = "all" | "early" | "middle" | "late";

export type FlowMarker = {
  id: string;
  turnId: string;
  label: string;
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
  density?: "full" | "thin";
  hideWords?: boolean;
  markedTurnIds?: string[];
  pinFeels?: Record<string, PinFeel>;
  pinJots?: Record<string, string>;
  range?: FlowRange;
  markers?: FlowMarker[];
  reactions?: FlowReaction[];
  activeTurnId?: string | null;
  onTurnClick: (turn: TranscriptTurn, anchor: HTMLElement) => void;
  onMarkerClick?: (markerId: string) => void;
  onKeyboardScrub?: () => void;
  topics?: TopicChapter[];
  roleTags?: Record<string, string>;
  showCutIcons?: boolean;
  /** Turns lit by a provenance anchor elsewhere on the page. */
  litTurnIds?: string[];
  /** Hover/focus on a bar (null on leave). */
  onTurnHover?: (turnId: string | null) => void;
  /** Mask speaker names and role tags with stable pseudonyms in locked study mode. */
  maskSpeakerNames?: boolean;
};

export function phaseOfIndex(index: number, total: number): Exclude<FlowRange, "all"> {
  if (total <= 0) return "early";
  const third = total / 3;
  if (index < third) return "early";
  if (index < third * 2) return "middle";
  return "late";
}

function barWidth(turn: TranscriptTurn, thin: boolean): number {
  const w = Math.round(8 + turn.charCount / 6);
  return thin ? Math.max(6, Math.min(36, Math.round(w * 0.6))) : Math.max(12, Math.min(56, w));
}

const FEEL_DOT: Record<PinFeel, string> = {
  unresolved: "rounded-full bg-pencil",
  cutoff: "rotate-45 rounded-[1px] bg-pencil",
  aligned: "rounded-full bg-sheet shadow-[inset_0_0_0_1.5px_var(--pencil)]",
};

const REACTION_DOT: Record<ReactionFeel, string> = {
  aligned: "rounded-full bg-forest-rule",
  unresolved: "rounded-full shadow-[inset_0_0_0_1.5px_var(--brick)]",
  cutoff: "rotate-45 rounded-[1px] bg-brick",
  unmarked: "rounded-full bg-stone-2",
};

export function MeetingScoreTimeline({
  turns,
  focusPerson,
  density = "full",
  hideWords = false,
  markedTurnIds = [],
  pinFeels = {},
  pinJots = {},
  range = "all",
  markers = [],
  reactions = [],
  activeTurnId = null,
  onTurnClick,
  onMarkerClick,
  onKeyboardScrub,
  topics,
  roleTags,
  showCutIcons = false,
  litTurnIds,
  onTurnHover,
  maskSpeakerNames = false,
}: MeetingScoreTimelineProps) {
  const { t, lang } = useLang();
  const thin = density === "thin";
  const ROW_H = thin ? 16 : 44;
  const BAR_H = thin ? 8 : 16;
  const hasTopics = Boolean(topics && topics.length > 0);
  const BAND_H = hasTopics ? (thin ? 22 : 24) : 0;
  const PIN_H = markers.length > 0 ? 22 : 0;
  const AXIS_H = BAND_H + PIN_H + (thin ? 4 : 26);
  const scrollRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const scrubbedRef = useRef(false);

  const people = useMemo(() => {
    const order: string[] = [];
    for (const turn of turns) if (!order.some((n) => isSameName(n, turn.speaker))) order.push(turn.speaker);
    const meIdx = order.findIndex((n) => isSameName(n, focusPerson));
    if (meIdx > 0) order.unshift(order.splice(meIdx, 1)[0]);
    return order;
  }, [turns, focusPerson]);

  const rowOf = useMemo(() => {
    const map = new Map<string, number>();
    people.forEach((name, idx) => map.set(name.trim().toLowerCase(), idx));
    return map;
  }, [people]);

  const aliasOf = useMemo(
    () => buildLockedSpeakerAliasMap(turns.map((turn) => turn.speaker), lang),
    [turns, lang],
  );

  const visible = useMemo(() => {
    const total = turns.length;
    return turns
      .map((turn, index) => ({ turn, index, phase: phaseOfIndex(index, total) }))
      .filter((item) => range === "all" || item.phase === range);
  }, [turns, range]);

  const markedSet = useMemo(() => new Set(markedTurnIds), [markedTurnIds]);
  const litSet = useMemo(() => new Set(litTurnIds ?? []), [litTurnIds]);

  const topicOfTurn = useMemo(() => {
    const map = new Map<string, TopicChapter>();
    for (const topic of topics ?? []) {
      if (topic.turnIds.length > 0) for (const id of topic.turnIds) map.set(id, topic);
      else
        for (const turn of turns)
          if (turn.index >= topic.startTurnIndex && turn.index <= topic.endTurnIndex) map.set(turn.id, topic);
    }
    return map;
  }, [topics, turns]);

  const markersByTurn = useMemo(() => {
    const map = new Map<string, FlowMarker[]>();
    for (const m of markers) map.set(m.turnId, [...(map.get(m.turnId) ?? []), m]);
    return map;
  }, [markers]);

  const reactionsByTurn = useMemo(() => {
    const map = new Map<string, FlowReaction[]>();
    for (const r of reactions) map.set(r.turnId, [...(map.get(r.turnId) ?? []), r]);
    return map;
  }, [reactions]);

  const rovingId =
    (activeTurnId && visible.some((v) => v.turn.id === activeTurnId) ? activeTurnId : visible[0]?.turn.id) ??
    null;

  useEffect(() => {
    if (!activeTurnId) return;
    const el = barRefs.current.get(activeTurnId);
    const box = scrollRef.current;
    if (!el || !box) return;
    const left = el.parentElement?.offsetLeft ?? 0;
    if (left < box.scrollLeft + 24 || left > box.scrollLeft + box.clientWidth - 48) {
      box.scrollTo({ left: Math.max(0, left - box.clientWidth / 2), behavior: "smooth" });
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

  const roleOf = (name: string) => {
    if (!roleTags) return undefined;
    const hit = Object.keys(roleTags).find((k) => isSameName(k, name));
    return hit ? roleTags[hit] : undefined;
  };

  const phaseLabel = {
    early: t("map.early"),
    middle: t("map.middle"),
    late: t("map.late"),
  } as const;

  const contentHeight = AXIS_H + people.length * ROW_H + (thin ? 4 : 0);

  return (
    <div
      role="group"
      aria-label={t("map.aria")}
      className="relative flex overflow-hidden rounded-[8px] border border-line bg-sheet"
    >
      {/* Names */}
      <div className={`shrink-0 border-r border-line ${thin ? "w-[84px] sm:w-[112px]" : "w-[96px] sm:w-[128px]"}`}>
        <div style={{ height: AXIS_H }} className={hasTopics ? "border-b border-line-soft" : ""} />
        {people.map((name) => {
          const isMe = isSameName(name, focusPerson);
          const alias = maskSpeakerNames
            ? aliasOf[name.trim().toLowerCase()] ?? t("quote.speakerHidden", { n: 1 })
            : name;
          const role = maskSpeakerNames ? undefined : roleOf(name);
          return (
            <div
              key={name}
              style={{ height: ROW_H }}
              title={role ? `${alias} · ${role}` : alias}
              className={`flex items-center gap-1.5 px-2.5 ${thin ? "text-[11px] leading-none" : "text-[13px]"}`}
            >
              <span
                aria-hidden="true"
                className={`shrink-0 rounded-full ${thin ? "h-1.5 w-1.5" : "h-2 w-2"} ${isMe ? "bg-pencil" : "bg-stone"}`}
              />
              <span className={`truncate ${isMe ? "font-semibold text-ink" : "text-ink-2"}`}>{alias}</span>
              {isMe && !thin ? <span className="shrink-0 text-xs text-stone">{t("common.me")}</span> : null}
            </div>
          );
        })}
      </div>

      {/* Flow */}
      <div ref={scrollRef} className="score-scroll relative min-w-0 flex-1 overflow-x-auto">
        <div className="relative flex min-w-full gap-[2px] px-2" style={{ height: contentHeight }}>
          {visible.map(({ turn, phase }, pos) => {
            const row = rowOf.get(turn.speaker.trim().toLowerCase()) ?? 0;
            const isMe = isSameName(turn.speaker, focusPerson);
            const width = barWidth(turn, thin);
            const marked = markedSet.has(turn.id);
            const feel = pinFeels[turn.id] ?? "unresolved";
            const isActive = activeTurnId === turn.id;
            const isLit = litSet.has(turn.id);
            const prev = visible[pos - 1];
            const phaseStart = !prev || prev.phase !== phase;
            const turnMarkers = markersByTurn.get(turn.id) ?? [];
            const turnReactions = reactionsByTurn.get(turn.id) ?? [];
            const topic = hasTopics ? topicOfTurn.get(turn.id) : undefined;
            const prevTopic = hasTopics && prev ? topicOfTurn.get(prev.turn.id) : undefined;
            const topicStart = Boolean(topic) && (!prev || prevTopic?.id !== topic?.id);
            const showCut = showCutIcons && !hideWords && turn.isCutoffCandidate;
            const barTop = AXIS_H + row * ROW_H + (ROW_H - BAR_H) / 2;
            const speakerLabel = maskSpeakerNames
              ? aliasOf[turn.speaker.trim().toLowerCase()] ?? t("quote.speakerHidden", { n: 1 })
              : turn.speaker;
            const displayTurnText = maskSpeakerNames
              ? maskLockedSpeakerNamesInText(turn.text, people, lang, aliasOf)
              : turn.text;
            const label = hideWords
              ? `${turn.timestamp} ${t("map.maskedBeat", { speaker: speakerLabel, n: turn.charCount })}`
              : `${turn.timestamp} ${speakerLabel}: ${displayTurnText}`;

            return (
              <div
                key={turn.id}
                className="relative"
                style={{ flex: "1 0 auto", minWidth: width, height: contentHeight }}
              >
                {topic ? (
                  <span
                    aria-hidden="true"
                    className={`absolute -left-px -right-px top-0 ${topic.order % 2 === 0 ? "bg-wash" : "bg-paper"} ${
                      topicStart ? "border-l border-line-strong" : ""
                    }`}
                    style={{ height: BAND_H }}
                  />
                ) : null}
                {topic && topicStart ? (
                  <span
                    className="pointer-events-none absolute left-1.5 z-[1] flex items-center whitespace-nowrap text-[11px] text-graphite"
                    style={{ top: 0, height: BAND_H }}
                    title={topic.neutralTitle}
                  >
                    <span className="mr-1 font-semibold tabular-nums text-ink">{topic.order}</span>
                    <span className="hidden max-w-[160px] truncate sm:inline">{topic.neutralTitle}</span>
                  </span>
                ) : null}

                {!thin && phaseStart ? (
                  <>
                    {pos > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -left-px bottom-0 w-px bg-line"
                        style={{ top: BAND_H + PIN_H + 6 }}
                      />
                    ) : null}
                    <span className="absolute left-1 text-xs text-stone" style={{ top: BAND_H + PIN_H + 6 }}>
                      {phaseLabel[phase]}
                    </span>
                  </>
                ) : null}

                {turnMarkers.map((m) => (
                  <div key={m.id}>
                    <span
                      aria-hidden="true"
                      className={`absolute left-1/2 w-0 -translate-x-1/2 border-l border-dashed border-brick ${
                        m.active ? "opacity-100" : "opacity-50"
                      }`}
                      style={{ top: BAND_H + PIN_H - 2, bottom: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => onMarkerClick?.(m.id)}
                      aria-label={t("map.pin", { n: m.label })}
                      aria-pressed={Boolean(m.active)}
                      className={`absolute left-1/2 z-10 inline-flex h-[18px] min-w-[18px] -translate-x-1/2 items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums ${
                        m.active
                          ? "bg-brick text-white"
                          : "bg-sheet text-brick shadow-[inset_0_0_0_1.5px_var(--brick)]"
                      }`}
                      style={{ top: BAND_H + (PIN_H - 18) / 2 }}
                    >
                      {m.label}
                    </button>
                  </div>
                ))}

                <button
                  ref={(el) => {
                    if (el) barRefs.current.set(turn.id, el);
                    else barRefs.current.delete(turn.id);
                  }}
                  type="button"
                  data-turn-id={turn.id}
                  data-mm="turn-bar"
                  data-anchor={`turn:${turn.id}`}
                  data-lit={isLit ? "true" : undefined}
                  onMouseEnter={onTurnHover ? () => onTurnHover(turn.id) : undefined}
                  onMouseLeave={onTurnHover ? () => onTurnHover(null) : undefined}
                  onFocus={onTurnHover ? () => onTurnHover(turn.id) : undefined}
                  onBlur={onTurnHover ? () => onTurnHover(null) : undefined}
                  tabIndex={turn.id === rovingId ? 0 : -1}
                  aria-label={label}
                  aria-pressed={!thin ? marked : undefined}
                  title={hideWords ? `${turn.timestamp} · ${turn.speaker}` : label}
                  onClick={(e) => onTurnClick(turn, e.currentTarget)}
                  onKeyDown={(e) => handleKey(e, pos)}
                  className={`mm-focus-recall absolute left-1/2 -translate-x-1/2 rounded-[3px] transition-opacity ${
                    isMe ? "bg-pencil" : "bg-stone"
                  } ${showCut ? "mm-bubble-cut" : ""} ${
                    isActive
                      ? "opacity-100 outline outline-2 outline-offset-2 outline-ink"
                      : isLit
                        ? "opacity-100"
                      : marked
                        ? "opacity-100"
                        : markers.length > 0
                          ? "opacity-45 hover:opacity-90"
                          : "opacity-75 hover:opacity-100"
                  }`}
                  style={{ top: barTop, height: BAR_H, width }}
                />

                {showCut ? (
                  <span
                    aria-hidden="true"
                    data-mm="cut-cue"
                    className="pointer-events-none absolute text-brick"
                    style={{ top: barTop - (thin ? 1 : 2), left: `calc(50% + ${width / 2 + 1}px)` }}
                  >
                    <ScissorsIcon className={thin ? "h-2.5 w-2.5" : "h-3 w-3"} />
                  </span>
                ) : null}

                {marked ? (
                  <span
                    aria-hidden="true"
                    title={pinJots[turn.id] || undefined}
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${thin ? "h-1.5 w-1.5" : "h-2.5 w-2.5"} ${FEEL_DOT[feel]}`}
                    style={{ top: barTop - (thin ? 5 : 12) }}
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
                      className={`pointer-events-none absolute left-1/2 h-2 w-2 -translate-x-1/2 ${REACTION_DOT[r.feel]}`}
                      style={{ top: AXIS_H + rRow * ROW_H + ROW_H - (thin ? 6 : 10) }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-stone">{t("map.empty")}</p>
      ) : null}
    </div>
  );
}
