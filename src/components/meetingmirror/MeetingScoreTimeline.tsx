"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TranscriptTurn } from "@/lib/transcript";
import type { PinFeel, ReactionFeel } from "@/lib/rashomon";
import {
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  type TopicChapter,
} from "@/lib/ledger";
import { ScissorsIcon } from "./icons";
import { isSameName, whoTone, type WhoTone } from "./lib";
import { Avatar, AvatarStack } from "./primitives";

/*
 * Conversation views.
 *
 * - density "thin" (Step 3): a conversation strip. Chapter pills on top,
 *   one tick per remark (height = length, colour = person, me = cobalt),
 *   coral scissors where someone was cut off, amber numbered pins where
 *   a gap card lives, a hover/focus preview and a people legend below.
 * - density "full" (Step 2 research recall): one lane per person, one bar
 *   per remark. Words may be masked.
 *
 * Privacy invariants (both densities):
 * - Per-person reactions render only when the caller passes them. With
 *   names protected the caller passes none, so no `lane-reaction` node
 *   ever reaches the DOM.
 * - While words are hidden: no words and no cut-off cues anywhere.
 * - With `maskSpeakerNames`: labels, previews and aria text use stable
 *   pseudonyms, including names embedded inside remarks.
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
  /** Hover/focus on a remark (null on leave). */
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

/** Speakers in order of first appearance, me first. */
function usePeople(turns: TranscriptTurn[], focusPerson: string) {
  return useMemo(() => {
    const order: string[] = [];
    for (const turn of turns) if (!order.some((n) => isSameName(n, turn.speaker))) order.push(turn.speaker);
    const meIdx = order.findIndex((n) => isSameName(n, focusPerson));
    if (meIdx > 0) order.unshift(order.splice(meIdx, 1)[0]);
    return order;
  }, [turns, focusPerson]);
}

function useTopicOfTurn(turns: TranscriptTurn[], topics?: TopicChapter[]) {
  return useMemo(() => {
    const map = new Map<string, TopicChapter>();
    for (const topic of topics ?? []) {
      if (topic.turnIds.length > 0) for (const id of topic.turnIds) map.set(id, topic);
      else
        for (const turn of turns)
          if (turn.index >= topic.startTurnIndex && turn.index <= topic.endTurnIndex) map.set(turn.id, topic);
    }
    return map;
  }, [topics, turns]);
}

/** The short tail of a pseudonym ("Participant B" -> "B") for avatars. */
function aliasInitial(alias: string): string {
  const parts = alias.trim().split(/\s+/);
  return parts[parts.length - 1]?.slice(0, 2) || "?";
}

function preview(text: string, max = 40): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

export function MeetingScoreTimeline(props: MeetingScoreTimelineProps) {
  return props.density === "thin" ? <ConversationStrip {...props} /> : <RecallLanes {...props} />;
}

/* ================================================================== */
/* Step 3 — conversation strip                                          */
/* ================================================================== */

const REACTION_TONE: Record<ReactionFeel, string> = {
  aligned: "added",
  unresolved: "gap",
  cutoff: "cut",
  unmarked: "none",
};

function ConversationStrip({
  turns,
  focusPerson,
  hideWords = false,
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
  const people = usePeople(turns, focusPerson);
  const topicOfTurn = useTopicOfTurn(turns, topics);
  const tickRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const stripRef = useRef<HTMLDivElement>(null);
  const scrubbedRef = useRef(false);
  const [hover, setHover] = useState<{ turnId: string; x: number; y: number } | null>(null);

  const roster = useMemo(() => people.filter((p) => !isSameName(p, focusPerson)), [people, focusPerson]);
  const aliasOf = useMemo(() => buildLockedSpeakerAliasMap(turns.map((turn) => turn.speaker), lang), [turns, lang]);
  const litSet = useMemo(() => new Set(litTurnIds ?? []), [litTurnIds]);
  const maxChars = useMemo(() => Math.max(1, ...turns.map((tr) => tr.charCount)), [turns]);

  const reactionsByTurn = useMemo(() => {
    const map = new Map<string, FlowReaction[]>();
    for (const r of reactions) map.set(r.turnId, [...(map.get(r.turnId) ?? []), r]);
    return map;
  }, [reactions]);

  const chapters = useMemo(() => {
    const out: { key: string; topic: TopicChapter | null; count: number }[] = [];
    turns.forEach((turn, idx) => {
      const topic = topicOfTurn.get(turn.id) ?? null;
      const last = out[out.length - 1];
      if (last && last.topic?.id === topic?.id) last.count += 1;
      else out.push({ key: `${topic?.id ?? "none"}-${idx}`, topic, count: 1 });
    });
    return out;
  }, [turns, topicOfTurn]);

  const nameOf = (speaker: string) =>
    maskSpeakerNames ? aliasOf[speaker.trim().toLowerCase()] ?? t("quote.speakerHidden", { n: 1 }) : speaker;
  const roleOf = (name: string) => {
    if (maskSpeakerNames || !roleTags) return undefined;
    const hit = Object.keys(roleTags).find((k) => isSameName(k, name));
    return hit ? roleTags[hit] : undefined;
  };
  const toneOf = (speaker: string): WhoTone => whoTone(speaker, roster, isSameName(speaker, focusPerson));
  const textOf = (turn: TranscriptTurn) =>
    maskSpeakerNames ? maskLockedSpeakerNamesInText(turn.text, people, lang, aliasOf) : turn.text;

  const rovingId = (activeTurnId && turns.some((tr) => tr.id === activeTurnId) ? activeTurnId : turns[0]?.id) ?? null;

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, pos: number) {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = Math.min(turns.length - 1, pos + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, pos - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = turns.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = turns[next];
    if (!target) return;
    tickRefs.current.get(target.id)?.focus();
    if (!scrubbedRef.current) {
      scrubbedRef.current = true;
      onKeyboardScrub?.();
    }
  }

  function enter(turnId: string, el: HTMLElement) {
    const box = stripRef.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setHover(box ? { turnId, x: r.left + r.width / 2 - box.left, y: r.top - box.top } : null);
    onTurnHover?.(turnId);
  }
  function leave() {
    setHover(null);
    onTurnHover?.(null);
  }

  const total = Math.max(1, turns.length);
  const hoverTurn = hover ? turns.find((tr) => tr.id === hover.turnId) ?? null : null;
  const markerPct = (turnId: string) => {
    const idx = turns.findIndex((tr) => tr.id === turnId);
    return idx < 0 ? null : ((idx + 0.5) / total) * 100;
  };
  const hasCuts = showCutIcons && !hideWords && turns.some((tr) => tr.isCutoffCandidate);
  const legendPeople = people.map((p) => ({
    name: nameOf(p),
    who: toneOf(p),
    label: maskSpeakerNames ? aliasInitial(nameOf(p)) : undefined,
  }));

  return (
    <div ref={stripRef} className="mm-strip" role="group" aria-label={t("map.aria")}>
      <div className="mm-strip-scroll score-scroll">
        <div className="mm-strip-canvas" style={{ minWidth: Math.max(320, turns.length * 7) }}>
          {chapters.some((c) => c.topic) ? (
            <div className="mm-strip-chapters" aria-hidden="true">
              {chapters.map((c) => (
                <span
                  key={c.key}
                  className="mm-strip-chapter"
                  data-empty={c.topic ? undefined : "true"}
                  style={{ flexGrow: c.count }}
                  title={c.topic?.neutralTitle}
                >
                  {c.topic ? (
                    <>
                      <span className="mm-strip-chapter-num">{c.topic.order}</span>
                      <span className="mm-strip-chapter-title">{c.topic.neutralTitle}</span>
                    </>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mm-strip-ticks">
            {turns.map((turn, pos) => {
              const prev = turns[pos - 1];
              const chapterStart =
                pos > 0 && (topicOfTurn.get(turn.id)?.id ?? null) !== (prev ? topicOfTurn.get(prev.id)?.id ?? null : null);
              const showCut = showCutIcons && !hideWords && turn.isCutoffCandidate;
              const speakerLabel = nameOf(turn.speaker);
              const label = hideWords
                ? `${turn.timestamp} ${t("map.maskedBeat", { speaker: speakerLabel, n: turn.charCount })}`
                : `${turn.timestamp} ${speakerLabel}: ${textOf(turn)}`;
              const height = Math.round(10 + (Math.min(turn.charCount, maxChars) / maxChars) * 30);
              const turnReactions = reactionsByTurn.get(turn.id) ?? [];
              return (
                <div key={turn.id} className="mm-strip-col" data-chapter-start={chapterStart ? "true" : undefined}>
                  {showCut ? (
                    <span className="mm-strip-cut" data-mm="cut-cue" aria-hidden="true">
                      <ScissorsIcon className="h-3 w-3" />
                    </span>
                  ) : null}
                  <button
                    ref={(el) => {
                      if (el) tickRefs.current.set(turn.id, el);
                      else tickRefs.current.delete(turn.id);
                    }}
                    type="button"
                    className="mm-strip-tick"
                    data-mm="turn-bar"
                    data-turn-id={turn.id}
                    data-anchor={`turn:${turn.id}`}
                    data-who={toneOf(turn.speaker)}
                    data-lit={litSet.has(turn.id) ? "true" : undefined}
                    data-active={activeTurnId === turn.id ? "true" : undefined}
                    data-cut={showCut ? "true" : undefined}
                    style={{ height }}
                    tabIndex={turn.id === rovingId ? 0 : -1}
                    aria-label={label}
                    onMouseEnter={(e) => enter(turn.id, e.currentTarget)}
                    onMouseLeave={leave}
                    onFocus={(e) => enter(turn.id, e.currentTarget)}
                    onBlur={leave}
                    onClick={(e) => onTurnClick(turn, e.currentTarget)}
                    onKeyDown={(e) => handleKey(e, pos)}
                  />
                  {turnReactions.length > 0 ? (
                    <span className="mm-strip-reactions" aria-hidden="true">
                      {turnReactions.slice(0, 4).map((r) => (
                        <span
                          key={`${r.turnId}-${r.speaker}`}
                          data-mm="lane-reaction"
                          data-tone={REACTION_TONE[r.feel]}
                          className="mm-strip-reaction"
                        />
                      ))}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {markers.length > 0 ? (
            <div className="mm-strip-pins">
              {markers.map((m) => {
                const pct = markerPct(m.turnId);
                if (pct === null) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className="mm-strip-pin"
                    data-active={m.active ? "true" : undefined}
                    style={{ left: `${pct}%` }}
                    onClick={() => onMarkerClick?.(m.id)}
                    aria-label={t("map.pin", { n: m.label })}
                    aria-pressed={Boolean(m.active)}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {hoverTurn && hover ? (
        <div
          className="mm-strip-tip"
          role="presentation"
          style={{ left: `clamp(124px, ${hover.x}px, calc(100% - 124px))`, top: hover.y }}
        >
          <span className="mm-strip-tip-meta">
            <Avatar
              name={nameOf(hoverTurn.speaker)}
              who={toneOf(hoverTurn.speaker)}
              label={maskSpeakerNames ? aliasInitial(nameOf(hoverTurn.speaker)) : undefined}
              size="sm"
            />
            <span className="truncate font-semibold text-ink">{nameOf(hoverTurn.speaker)}</span>
            {roleOf(hoverTurn.speaker) ? <span className="truncate text-muted">{roleOf(hoverTurn.speaker)}</span> : null}
            <span className="mm-t-ts ml-auto">{hoverTurn.timestamp}</span>
          </span>
          {hideWords ? (
            <span className="mm-strip-tip-text text-muted">
              {t("map.maskedBeat", { speaker: nameOf(hoverTurn.speaker), n: hoverTurn.charCount })}
            </span>
          ) : (
            <span className="mm-strip-tip-text">{preview(textOf(hoverTurn))}</span>
          )}
        </div>
      ) : null}

      <div className="mm-strip-foot">
        <span className="flex min-w-0 items-center gap-2">
          <AvatarStack people={legendPeople} max={6} />
          <span className="sr-only">{legendPeople.map((p) => p.name).join(", ")}</span>
        </span>
        <span className="mm-strip-legend" aria-hidden="true">
          <span>
            <span className="mm-strip-legend-tick" />
            {t("gap.stripLegendTurn")}
          </span>
          {hasCuts ? (
            <span>
              <ScissorsIcon className="h-3 w-3 text-cut" />
              {t("gap.stripLegendCut")}
            </span>
          ) : null}
          {markers.length > 0 ? (
            <span>
              <span className="mm-strip-legend-pin">1</span>
              {t("gap.stripLegendCheck")}
            </span>
          ) : null}
        </span>
      </div>

      {turns.length === 0 ? <p className="mm-help py-6 text-center">{t("map.empty")}</p> : null}
    </div>
  );
}

/* ================================================================== */
/* Step 2 (research) — recall lanes                                     */
/* ================================================================== */

function barWidth(turn: TranscriptTurn): number {
  const w = Math.round(8 + turn.charCount / 6);
  return Math.max(12, Math.min(56, w));
}

const FEEL_DOT: Record<PinFeel, string> = {
  unresolved: "rounded-full bg-accent",
  cutoff: "rotate-45 rounded-[1px] bg-accent",
  aligned: "rounded-full bg-surface shadow-[inset_0_0_0_1.5px_var(--accent)]",
};

const REACTION_DOT: Record<ReactionFeel, string> = {
  aligned: "rounded-full bg-added",
  unresolved: "rounded-full shadow-[inset_0_0_0_1.5px_var(--cut)]",
  cutoff: "rotate-45 rounded-[1px] bg-cut",
  unmarked: "rounded-full bg-faint",
};

function RecallLanes({
  turns,
  focusPerson,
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
  const ROW_H = 44;
  const BAR_H = 16;
  const hasTopics = Boolean(topics && topics.length > 0);
  const BAND_H = hasTopics ? 24 : 0;
  const PIN_H = markers.length > 0 ? 22 : 0;
  const AXIS_H = BAND_H + PIN_H + 26;
  const scrollRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const scrubbedRef = useRef(false);

  const people = usePeople(turns, focusPerson);
  const topicOfTurn = useTopicOfTurn(turns, topics);
  const roster = useMemo(() => people.filter((p) => !isSameName(p, focusPerson)), [people, focusPerson]);

  const rowOf = useMemo(() => {
    const map = new Map<string, number>();
    people.forEach((name, idx) => map.set(name.trim().toLowerCase(), idx));
    return map;
  }, [people]);

  const aliasOf = useMemo(() => buildLockedSpeakerAliasMap(turns.map((turn) => turn.speaker), lang), [turns, lang]);

  const visible = useMemo(() => {
    const total = turns.length;
    return turns
      .map((turn, index) => ({ turn, index, phase: phaseOfIndex(index, total) }))
      .filter((item) => range === "all" || item.phase === range);
  }, [turns, range]);

  const markedSet = useMemo(() => new Set(markedTurnIds), [markedTurnIds]);
  const litSet = useMemo(() => new Set(litTurnIds ?? []), [litTurnIds]);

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

  const contentHeight = AXIS_H + people.length * ROW_H;

  return (
    <div role="group" aria-label={t("map.aria")} className="mm-lanes">
      {/* Names */}
      <div className="mm-lanes-names">
        <div style={{ height: AXIS_H }} className={hasTopics ? "border-b border-hair" : ""} />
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
              className="flex items-center gap-2 px-3 text-[13px]"
            >
              <Avatar
                name={alias}
                who={whoTone(name, roster, isMe)}
                label={maskSpeakerNames ? aliasInitial(alias) : undefined}
                size="sm"
              />
              <span className={`truncate ${isMe ? "font-semibold text-ink" : "text-ink-2"}`}>{alias}</span>
              {isMe ? <span className="shrink-0 text-xs text-muted">{t("common.me")}</span> : null}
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
            const width = barWidth(turn);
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
              <div key={turn.id} className="relative" style={{ flex: "1 0 auto", minWidth: width, height: contentHeight }}>
                {topic ? (
                  <span
                    aria-hidden="true"
                    className={`absolute -left-px -right-px top-0 ${topic.order % 2 === 0 ? "bg-sunken" : "bg-surface"} ${
                      topicStart ? "border-l border-hair-3" : ""
                    }`}
                    style={{ height: BAND_H }}
                  />
                ) : null}
                {topic && topicStart ? (
                  <span
                    className="pointer-events-none absolute left-1.5 z-[1] flex items-center whitespace-nowrap text-[11px] text-ink-3"
                    style={{ top: 0, height: BAND_H }}
                    title={topic.neutralTitle}
                  >
                    <span className="mr-1 font-semibold tabular-nums text-ink">{topic.order}</span>
                    <span className="hidden max-w-[160px] truncate sm:inline">{topic.neutralTitle}</span>
                  </span>
                ) : null}

                {phaseStart ? (
                  <>
                    {pos > 0 ? (
                      <span aria-hidden="true" className="absolute -left-px bottom-0 w-px bg-hair-2" style={{ top: BAND_H + PIN_H + 6 }} />
                    ) : null}
                    <span className="absolute left-1 text-xs text-muted" style={{ top: BAND_H + PIN_H + 6 }}>
                      {phaseLabel[phase]}
                    </span>
                  </>
                ) : null}

                {turnMarkers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onMarkerClick?.(m.id)}
                    aria-label={t("map.pin", { n: m.label })}
                    aria-pressed={Boolean(m.active)}
                    className="mm-strip-pin"
                    data-active={m.active ? "true" : undefined}
                    style={{ left: "50%", top: BAND_H + (PIN_H - 20) / 2 }}
                  >
                    {m.label}
                  </button>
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
                  aria-pressed={marked}
                  title={hideWords ? `${turn.timestamp} · ${speakerLabel}` : label}
                  onClick={(e) => onTurnClick(turn, e.currentTarget)}
                  onKeyDown={(e) => handleKey(e, pos)}
                  className={`absolute left-1/2 -translate-x-1/2 rounded-[4px] transition-opacity ${
                    isMe ? "bg-accent" : "bg-faint"
                  } ${
                    isActive
                      ? "opacity-100 outline outline-2 outline-offset-2 outline-ink"
                      : isLit || marked
                        ? "opacity-100"
                        : "opacity-75 hover:opacity-100"
                  }`}
                  style={{ top: barTop, height: BAR_H, width }}
                />

                {showCut ? (
                  <span
                    aria-hidden="true"
                    data-mm="cut-cue"
                    className="pointer-events-none absolute text-cut"
                    style={{ top: barTop - 2, left: `calc(50% + ${width / 2 + 1}px)` }}
                  >
                    <ScissorsIcon className="h-3 w-3" />
                  </span>
                ) : null}

                {marked ? (
                  <span
                    aria-hidden="true"
                    title={pinJots[turn.id] || undefined}
                    className={`pointer-events-none absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 ${FEEL_DOT[feel]}`}
                    style={{ top: barTop - 12 }}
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
                      style={{ top: AXIS_H + rRow * ROW_H + ROW_H - 10 }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">{t("map.empty")}</p>
      ) : null}
    </div>
  );
}
