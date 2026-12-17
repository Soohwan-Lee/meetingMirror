"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { computeCadenceBeats, computeCadencePhases } from "@/lib/cadence";
import type { Moment } from "@/lib/meetingmirror";
import {
  isHotspotRevisit,
  type DivergenceHotspot,
  type MediationMode,
  type MirrorMode,
  type PinFeel,
  type ReactionFeel,
} from "@/lib/rashomon";
import type { TranscriptTurn } from "@/lib/transcript";
import { useLang } from "@/i18n/LanguageProvider";
import {
  CutoffIcon,
  KeyboardIcon,
  LayersIcon,
  NoteIcon,
  PrismIcon,
  WaveformIcon,
} from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

export type ScoreKeyAction =
  | { kind: "toggle-pin"; turnId: string }
  | { kind: "set-feel"; turnId: string; feel: PinFeel }
  | { kind: "open-jot"; turnId: string };

export type MeetingScoreTimelineProps = {
  turns: TranscriptTurn[];
  focusPerson: string;
  mode: "predict" | "mirror";
  mirrorMode?: MirrorMode;
  mediationMode?: MediationMode;
  pureBlind?: boolean;
  markedTurnIds: string[];
  pinFeels?: Record<string, PinFeel>;
  pinJots?: Record<string, string>;
  moments?: Moment[];
  hotspots?: DivergenceHotspot[];
  alignedMomentIds?: string[];
  activeMomentId?: string | null;
  activeTurnId?: string | null;
  layerFilter?: "both" | "predict" | "evidence";
  focusedTurnId?: string | null;
  onFocusTurn?: (turnId: string) => void;
  onKeyAction?: (action: ScoreKeyAction) => void;
  onKeyboardScrub?: () => void;
  onScoreFocusChange?: (focused: boolean) => void;
  onTurnClick: (turn: TranscriptTurn, linkedMoment?: Moment) => void;
  onMomentSelect?: (momentId: string) => void;
};

type TooltipPayload =
  | {
      kind: "turn";
      timestamp: string;
      speaker: string;
      charCount: number;
      pureBlind: boolean;
      text?: string;
      ownPinFeel?: PinFeel;
      hasJot?: boolean;
    }
  | {
      kind: "reaction";
      speaker: string;
      feel: ReactionFeel;
      privateRead: string;
    }
  | {
      kind: "span";
      title: string;
      isSplit: boolean;
    };

type TooltipState = {
  x: number;
  y: number;
  placeBelow: boolean;
  payload: TooltipPayload;
};

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", callback);
    return () => mq.removeEventListener("change", callback);
  }
  mq.addListener(callback);
  return () => mq.removeListener(callback);
}

function getDesktopMediaSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getDesktopMediaServerSnapshot(): boolean {
  return true;
}

function turnColumnWidth(
  turn: TranscriptTurn,
  isPureBlind: boolean,
  isDesktop: boolean,
): number {
  const base = isPureBlind
    ? Math.max(76, Math.min(148, Math.round(52 + turn.charCount * 0.92)))
    : turn.isMinimalResponse
      ? 72
      : Math.max(84, Math.min(148, Math.round(52 + turn.charCount * 0.92)));
  return isDesktop ? base : Math.max(64, Math.round(base * 0.82));
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function getReactionShapeClass(feel: ReactionFeel): string {
  if (feel === "aligned") {
    return "inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400";
  }
  if (feel === "unresolved") {
    return "inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-orange-500 bg-[#0D1016]";
  }
  if (feel === "cutoff") {
    return "inline-block h-2 w-2 shrink-0 rotate-45 rounded-[2px] bg-orange-500";
  }
  return "inline-block h-[2px] w-2.5 shrink-0 rounded-full bg-zinc-500";
}

function getPinFeelShapeClass(feel: PinFeel): string {
  if (feel === "aligned") {
    return "inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-400";
  }
  if (feel === "cutoff") {
    return "inline-block h-2 w-2 shrink-0 rotate-45 rounded-[2px] bg-orange-500";
  }
  return "inline-block h-2 w-2 shrink-0 rounded-full ring-2 ring-sky-400 bg-[#0D1016]";
}

function shortPinLabel(feel: PinFeel, lang: "en" | "ko"): string {
  if (lang === "ko") {
    if (feel === "aligned") return "일치";
    if (feel === "cutoff") return "끊김";
    return "긴장";
  }
  if (feel === "aligned") return "aligned";
  if (feel === "cutoff") return "cut";
  return "tense";
}

export function MeetingScoreTimeline({
  turns,
  focusPerson,
  mode,
  mirrorMode = "solo",
  mediationMode = "mediated",
  pureBlind = false,
  markedTurnIds,
  pinFeels = {},
  pinJots = {},
  moments = [],
  hotspots = [],
  alignedMomentIds = [],
  activeMomentId = null,
  activeTurnId = null,
  layerFilter = "both",
  focusedTurnId,
  onFocusTurn,
  onKeyAction,
  onKeyboardScrub,
  onScoreFocusChange,
  onTurnClick,
  onMomentSelect,
}: MeetingScoreTimelineProps) {
  const { lang, t } = useLang();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    getDesktopMediaServerSnapshot,
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const turnColRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const turnBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoverTimerRef = useRef<number | null>(null);
  const keysPopoverRef = useRef<HTMLDivElement>(null);

  const [showCadence, setShowCadence] = useState(false);
  const [showKeysPopover, setShowKeysPopover] = useState(false);
  const [isScoreFocused, setIsScoreFocused] = useState(false);
  const [internalFocusedTurnId, setInternalFocusedTurnId] = useState<
    string | null
  >(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const isPureBlindPredict = mode === "predict" && pureBlind;
  const showPredict =
    mode === "predict" || layerFilter === "both" || layerFilter === "predict";
  const showEvidence =
    mode === "mirror" && (layerFilter === "both" || layerFilter === "evidence");
  const isRashomonMirror =
    mode === "mirror" && mirrorMode === "rashomon" && hotspots.length > 0;
  const isRawRashomon =
    isRashomonMirror && showEvidence && mediationMode === "raw";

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

  const phases = useMemo(() => computeCadencePhases(turns), [turns]);
  const phaseStartIdxSet = useMemo(
    () => new Set(phases.map((p) => p.startIdx)),
    [phases],
  );
  const beats = useMemo(() => computeCadenceBeats(turns), [turns]);

  const columnWidths = useMemo(
    () =>
      turns.map((turn) =>
        turnColumnWidth(turn, isPureBlindPredict, isDesktop),
      ),
    [turns, isPureBlindPredict, isDesktop],
  );

  const minimapFlexWidths = useMemo(
    () => turns.map((turn) => turnColumnWidth(turn, isPureBlindPredict, true)),
    [turns, isPureBlindPredict],
  );

  const minimapPhaseTickPcts = useMemo(() => {
    const total = minimapFlexWidths.reduce((acc, w) => acc + w, 0);
    if (total <= 0) return [];
    const prefix: number[] = [0];
    for (let i = 0; i < minimapFlexWidths.length; i += 1) {
      prefix.push(prefix[i] + minimapFlexWidths[i]);
    }
    return phases
      .filter((p) => p.startIdx > 0 && p.startIdx < turns.length)
      .map((p) => ({
        id: p.id,
        pct: (prefix[p.startIdx] / total) * 100,
      }));
  }, [minimapFlexWidths, phases, turns.length]);

  const gridTemplateColumns = useMemo(() => {
    const colWidths = columnWidths.map((w) => `${w}px`).join(" ");
    return `var(--mm-rail) ${colWidths}`;
  }, [columnWidths]);

  const spanItems = useMemo(() => {
    const source = isRashomonMirror
      ? hotspots.map((h, idx) => ({
          id: h.linkedMomentId,
          title: h.title,
          turnIds: h.turnIds,
          order: idx + 1,
          isSplit: isHotspotRevisit(h),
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

  const bracketRowCount =
    showEvidence && spanItems.length > 0
      ? Math.max(...spanItems.map((s) => s.subRow)) + 1
      : 0;

  const baseHeaderRows = 2 + (showCadence ? 1 : 0);
  const bracketStartRow = baseHeaderRows + 1;
  const hasPrismRow = isRashomonMirror && showEvidence;
  const prismRow = hasPrismRow ? bracketStartRow + bracketRowCount : null;
  const lanesStartRow =
    bracketStartRow + bracketRowCount + (hasPrismRow ? 1 : 0);
  const totalRows =
    baseHeaderRows +
    bracketRowCount +
    (hasPrismRow ? 1 : 0) +
    speakers.length;

  const activeTurnSet = useMemo(() => {
    if (!activeMomentId) return new Set<string>();
    const activeHotspot = isRashomonMirror
      ? hotspots.find((h) => h.linkedMomentId === activeMomentId)
      : undefined;
    if (activeHotspot) return new Set(activeHotspot.turnIds);
    const m = momentById.get(activeMomentId);
    return new Set(m?.turnIds ?? []);
  }, [activeMomentId, isRashomonMirror, hotspots, momentById]);

  const defaultFocusTurnId = useMemo(() => {
    if (activeTurnId && turnIndexMap.has(activeTurnId)) return activeTurnId;
    const firstMarked = markedTurnIds.find((id) => turnIndexMap.has(id));
    if (firstMarked) return firstMarked;
    return turns[0]?.id ?? null;
  }, [activeTurnId, markedTurnIds, turnIndexMap, turns]);

  const effectiveFocusedTurnId = useMemo(() => {
    if (focusedTurnId && turnIndexMap.has(focusedTurnId)) return focusedTurnId;
    if (internalFocusedTurnId && turnIndexMap.has(internalFocusedTurnId)) {
      return internalFocusedTurnId;
    }
    return defaultFocusTurnId;
  }, [focusedTurnId, internalFocusedTurnId, turnIndexMap, defaultFocusTurnId]);

  const effectiveFocusedIdx = useMemo(() => {
    if (!effectiveFocusedTurnId) return -1;
    return turnIndexMap.get(effectiveFocusedTurnId) ?? -1;
  }, [effectiveFocusedTurnId, turnIndexMap]);

  const getFeelLabel = useCallback(
    (feel: ReactionFeel): string => {
      if (feel === "aligned") return t("predict.feelAligned");
      if (feel === "cutoff") return t("predict.feelCutoff");
      if (feel === "unresolved") return t("predict.feelUnresolved");
      return t("score.legendUnmarked");
    },
    [t],
  );

  const buildTurnAriaLabel = useCallback(
    (turn: TranscriptTurn): string => {
      const isPinned = showPredict && markedSet.has(turn.id);
      const pinFeel = pinFeels[turn.id] ?? "unresolved";
      const hasJot = showPredict && Boolean(pinJots[turn.id]?.trim());

      const parts: string[] = [];
      if (isPureBlindPredict) {
        const charUnit = lang === "ko" ? "자" : "characters";
        parts.push(`${turn.timestamp}, ${turn.speaker}, ${turn.charCount} ${charUnit}`);
      } else {
        parts.push(`${turn.timestamp}, ${turn.speaker}: ${turn.text}`);
      }

      if (isPinned) {
        parts.push(`${t("predict.pinFeelLabel")}: ${getFeelLabel(pinFeel)}`);
      }
      if (hasJot) {
        parts.push(t("predict.jotSavedAria"));
      }
      return parts.join(", ");
    },
    [
      showPredict,
      markedSet,
      pinFeels,
      pinJots,
      isPureBlindPredict,
      lang,
      t,
      getFeelLabel,
    ],
  );

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearHoverTimer();
    setTooltip(null);
  }, [clearHoverTimer]);

  const showTooltipForElement = useCallback(
    (el: HTMLElement, payload: TooltipPayload, immediate: boolean) => {
      clearHoverTimer();
      const apply = () => {
        const rootEl = rootRef.current;
        if (!rootEl) return;
        const rootRect = rootEl.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const rawX = elRect.left - rootRect.left + elRect.width / 2;
        const minX = Math.min(136, rootRect.width / 2);
        const maxX = Math.max(minX, rootRect.width - minX);
        const x = Math.max(minX, Math.min(maxX, rawX));
        const yAbove = elRect.top - rootRect.top - 8;
        const placeBelow = yAbove < 56;
        const y = placeBelow
          ? elRect.bottom - rootRect.top + 8
          : yAbove;
        setTooltip({ x, y, placeBelow, payload });
      };
      if (immediate) {
        apply();
      } else {
        hoverTimerRef.current = window.setTimeout(apply, 150);
      }
    },
    [clearHoverTimer],
  );

  useEffect(() => {
    return () => {
      clearHoverTimer();
    };
  }, [clearHoverTimer]);

  useEffect(() => {
    if (!showKeysPopover) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        keysPopoverRef.current &&
        !keysPopoverRef.current.contains(e.target as Node)
      ) {
        setShowKeysPopover(false);
      }
    };
    const handleEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowKeysPopover(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [showKeysPopover]);

  const scrollToTurnId = useCallback(
    (turnId: string) => {
      const container = scrollContainerRef.current;
      const el = turnColRefs.current[turnId];
      if (!container || !el) return;
      const railWidth =
        railRef.current?.offsetWidth ?? (isDesktop ? 136 : 96);
      const visibleWidth = Math.max(0, container.clientWidth - railWidth);
      const targetLeft =
        el.offsetLeft -
        railWidth -
        Math.max(0, (visibleWidth - el.offsetWidth) / 2);
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      container.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: prefersReduced ? "auto" : "smooth",
      });
    },
    [isDesktop],
  );

  useEffect(() => {
    if (mode !== "mirror") return;
    if (activeTurnId && turnIndexMap.has(activeTurnId)) {
      scrollToTurnId(activeTurnId);
      return;
    }
    if (!activeMomentId) return;
    const activeHotspot = isRashomonMirror
      ? hotspots.find((h) => h.linkedMomentId === activeMomentId)
      : undefined;
    const targetTurnId =
      activeHotspot?.anchorTurnId ??
      momentById.get(activeMomentId)?.turnIds[0];
    if (targetTurnId) {
      scrollToTurnId(targetTurnId);
    }
  }, [
    mode,
    activeTurnId,
    activeMomentId,
    isRashomonMirror,
    hotspots,
    momentById,
    turnIndexMap,
    scrollToTurnId,
  ]);

  const moveFocusToTurn = useCallback(
    (nextTurn: TranscriptTurn) => {
      setInternalFocusedTurnId(nextTurn.id);
      onFocusTurn?.(nextTurn.id);
      onKeyboardScrub?.();
      scrollToTurnId(nextTurn.id);
      setLiveAnnouncement(buildTurnAriaLabel(nextTurn));
      turnBtnRefs.current[nextTurn.id]?.focus({ preventScroll: true });
    },
    [
      onFocusTurn,
      onKeyboardScrub,
      scrollToTurnId,
      buildTurnAriaLabel,
    ],
  );

  const handleScoreKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target?.dataset?.mm !== "turn-block") return;
      const turnId = target.dataset.turnId;
      if (!turnId) return;
      const currentIdx = turnIndexMap.get(turnId);
      if (currentIdx === undefined) return;
      const currentTurn = turns[currentIdx];

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (currentIdx > 0) moveFocusToTurn(turns[currentIdx - 1]);
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (currentIdx < turns.length - 1) {
          moveFocusToTurn(turns[currentIdx + 1]);
        }
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const spIdx = speakers.indexOf(currentTurn.speaker);
        const nextSpIdx = e.key === "ArrowUp" ? spIdx - 1 : spIdx + 1;
        if (nextSpIdx < 0 || nextSpIdx >= speakers.length) return;
        const targetSpeaker = speakers[nextSpIdx];
        let bestIdx = -1;
        let bestScore = Number.POSITIVE_INFINITY;
        const currSec = currentTurn.seconds;
        for (let j = 0; j < turns.length; j += 1) {
          if (turns[j].speaker !== targetSpeaker) continue;
          const candSec = turns[j].seconds;
          const primary =
            currSec !== null && candSec !== null
              ? Math.abs(candSec - currSec)
              : Math.abs(j - currentIdx);
          const secondary = Math.abs(j - currentIdx);
          const score = primary * 10000 + secondary;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = j;
          }
        }
        if (bestIdx >= 0) {
          moveFocusToTurn(turns[bestIdx]);
        }
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        if (turns.length > 0) moveFocusToTurn(turns[0]);
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        if (turns.length > 0) moveFocusToTurn(turns[turns.length - 1]);
        return;
      }
      if (e.key === "PageUp" || e.key === "PageDown") {
        e.preventDefault();
        if (phases.length === 0) return;
        const currPhaseIdx = phases.findIndex(
          (p) => currentIdx >= p.startIdx && currentIdx <= p.endIdx,
        );
        if (currPhaseIdx < 0) return;
        const targetPhaseIdx =
          e.key === "PageUp"
            ? Math.max(0, currPhaseIdx - 1)
            : Math.min(phases.length - 1, currPhaseIdx + 1);
        const targetTurn = turns[phases[targetPhaseIdx].startIdx];
        if (targetTurn) moveFocusToTurn(targetTurn);
        return;
      }

      if (mode === "predict") {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (onKeyAction) {
            onKeyAction({ kind: "toggle-pin", turnId: currentTurn.id });
          } else {
            onTurnClick(currentTurn, turnToMoment.get(currentTurn.id));
          }
          return;
        }
        if (e.key === "1" || e.key === "2" || e.key === "3") {
          e.preventDefault();
          const feel: PinFeel =
            e.key === "1"
              ? "unresolved"
              : e.key === "2"
                ? "cutoff"
                : "aligned";
          onKeyAction?.({ kind: "set-feel", turnId: currentTurn.id, feel });
          return;
        }
        if (e.key === "j" || e.key === "J") {
          e.preventDefault();
          onKeyAction?.({ kind: "open-jot", turnId: currentTurn.id });
        }
        return;
      }

      if (mode === "mirror" && e.key === "Enter") {
        e.preventDefault();
        const linkedHotspot = isRashomonMirror
          ? turnToHotspot.get(currentTurn.id)
          : undefined;
        const linkedMoment = turnToMoment.get(currentTurn.id);
        const targetMoment = linkedHotspot
          ? momentById.get(linkedHotspot.linkedMomentId) ?? linkedMoment
          : linkedMoment;
        onTurnClick(currentTurn, targetMoment);
      }
    },
    [
      turnIndexMap,
      turns,
      speakers,
      phases,
      mode,
      isRashomonMirror,
      turnToHotspot,
      turnToMoment,
      momentById,
      onKeyAction,
      onTurnClick,
      moveFocusToTurn,
    ],
  );

  const handleScoreFocus = useCallback(() => {
    if (!isScoreFocused) {
      setIsScoreFocused(true);
      onScoreFocusChange?.(true);
    }
  }, [isScoreFocused, onScoreFocusChange]);

  const handleScoreBlur = useCallback(
    (e: FocusEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setIsScoreFocused(false);
        onScoreFocusChange?.(false);
        hideTooltip();
      }
    },
    [onScoreFocusChange, hideTooltip],
  );

  const visibleTooltip = useMemo(() => {
    if (!tooltip) return null;
    if (tooltip.payload.kind === "reaction" && !isRawRashomon) {
      return null;
    }
    if (
      tooltip.payload.kind === "turn" &&
      tooltip.payload.pureBlind !== isPureBlindPredict
    ) {
      return null;
    }
    return tooltip;
  }, [tooltip, isRawRashomon, isPureBlindPredict]);

  if (turns.length === 0) return null;

  const keysSrText =
    mode === "predict"
      ? `${t("score.aria")} ${t("kbd.move")}: Left/Right, ${t("kbd.lane")}: Up/Down, ${t("kbd.phase")}: PageUp/PageDown, ${t("kbd.pin")}: Space/Enter, ${t("kbd.feel")}: 1/2/3, ${t("kbd.jot")}: J.`
      : `${t("score.aria")} ${t("kbd.move")}: Left/Right, ${t("kbd.lane")}: Up/Down, ${t("kbd.phase")}: PageUp/PageDown.`;

  return (
    <div
      ref={rootRef}
      className="relative rounded-[10px] border border-white/[0.08] bg-[#0D1016]"
    >
      {/* Overview Scrubber Minimap */}
      <div className="rounded-t-[10px] border-b border-white/[0.07] bg-[#0B0D12] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-400">
            <LayersIcon className="h-3.5 w-3.5 text-zinc-400" />
            {t("timeline.minimapLabel")}
          </span>
          <div className="tabular-nums flex items-center gap-2 font-mono text-[10px] text-zinc-400">
            <button
              type="button"
              aria-pressed={showCadence}
              onClick={() => setShowCadence((prev) => !prev)}
              className={`mm-focus inline-flex h-6 items-center gap-1.5 rounded-[6px] border px-2 font-mono text-[10px] font-medium transition-colors duration-150 max-md:h-8 ${
                showCadence
                  ? "border-sky-400/45 bg-sky-500/15 text-sky-200"
                  : "border-white/[0.10] bg-[#11141B] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
              }`}
            >
              <WaveformIcon className="h-3 w-3" />
              <span>{t("score.rhythmToggle")}</span>
            </button>
            <span>{turns[0].timestamp}</span>
            <span aria-hidden="true" className="text-zinc-500">
              —
            </span>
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
          {turns.map((turn, idx) => {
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
            if (isOverlap) {
              barTone = "bg-emerald-400";
            } else if (isEvidence) {
              if (isRashomonMirror && linkedHotspot) {
                barTone = isHotspotRevisit(linkedHotspot)
                  ? "bg-orange-500"
                  : "bg-emerald-400/80";
              } else {
                barTone = "bg-orange-500";
              }
            } else if (isPinned) {
              barTone = "bg-sky-400";
            } else if (showEvidence && turn.isCutoffCandidate) {
              barTone = "bg-orange-400/70";
            }

            const minimapAria = isPureBlindPredict
              ? `[${turn.timestamp}] ${turn.speaker} (${turn.charCount}c)`
              : `[${turn.timestamp}] ${turn.speaker}: ${turn.text}`;

            return (
              <button
                key={`mini-${turn.id}`}
                type="button"
                tabIndex={-1}
                aria-label={minimapAria}
                onClick={() => {
                  scrollToTurnId(turn.id);
                  const targetMoment = linkedHotspot
                    ? momentById.get(linkedHotspot.linkedMomentId) ??
                      linkedMoment
                    : linkedMoment;
                  onTurnClick(turn, targetMoment);
                }}
                onMouseEnter={(e) =>
                  showTooltipForElement(
                    e.currentTarget,
                    {
                      kind: "turn",
                      timestamp: turn.timestamp,
                      speaker: turn.speaker,
                      charCount: turn.charCount,
                      pureBlind: isPureBlindPredict,
                      text: isPureBlindPredict ? undefined : turn.text,
                    },
                    false,
                  )
                }
                onMouseLeave={hideTooltip}
                style={{
                  flexGrow: minimapFlexWidths[idx],
                  flexBasis: 0,
                }}
                className={`rounded-full transition-all duration-150 hover:opacity-85 ${barTone} ${
                  isActive ? "z-10 scale-y-125 ring-1 ring-white" : ""
                }`}
              />
            );
          })}
        </div>

        {minimapPhaseTickPcts.length > 0 ? (
          <div aria-hidden="true" className="relative mt-1 h-1.5">
            {minimapPhaseTickPcts.map((tick) => (
              <span
                key={`tick-${tick.id}`}
                style={{ left: `${tick.pct}%` }}
                className="absolute top-0 h-full w-px bg-white/25"
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* Scrollable Musical Score Grid */}
      <div
        ref={scrollContainerRef}
        role="group"
        aria-roledescription="meeting score"
        aria-label={t("score.aria")}
        aria-describedby="mm-score-keys"
        onKeyDown={handleScoreKeyDown}
        onScroll={hideTooltip}
        onFocus={handleScoreFocus}
        onBlur={handleScoreBlur}
        className="score-scroll overflow-x-auto overscroll-x-contain"
      >
        <div
          className="score-canvas-grid relative min-w-max pb-4"
          style={{
            display: "grid",
            gridTemplateColumns,
            rowGap: "4px",
          }}
        >
          {/* Scrub Head Column Highlight Overlay */}
          {isScoreFocused && effectiveFocusedIdx >= 0 ? (
            <div
              aria-hidden="true"
              style={{
                gridColumn: effectiveFocusedIdx + 2,
                gridRow: `1 / ${totalRows + 1}`,
              }}
              className="pointer-events-none z-[3] border-x border-white/[0.10] bg-white/[0.025]"
            />
          ) : null}

          {/* Phase Boundary Overlays */}
          {phases.map((phase) =>
            phase.startIdx > 0 ? (
              <div
                key={`phase-line-${phase.id}`}
                aria-hidden="true"
                style={{
                  gridColumn: phase.startIdx + 2,
                  gridRow: `1 / ${totalRows + 1}`,
                }}
                className="pointer-events-none z-[4] border-l border-dashed border-white/[0.16]"
              />
            ) : null,
          )}

          {/* Prism Beam Overlays (mirror · rashomon) */}
          {hasPrismRow && prismRow !== null
            ? Array.from(anchorTurnToHotspot.entries()).map(
                ([anchorTurnId, hotspot]) => {
                  const idx = turnIndexMap.get(anchorTurnId);
                  if (idx === undefined) return null;
                  const anchorCol = idx + 2;
                  const isSplit = isHotspotRevisit(hotspot);
                  return (
                    <div
                      key={`beam-${hotspot.id}`}
                      data-mm="prism-beam"
                      aria-hidden="true"
                      style={{
                        gridColumn: anchorCol,
                        gridRow: `${prismRow} / ${totalRows + 1}`,
                      }}
                      className="pointer-events-none relative z-[6]"
                    >
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 top-4">
                        <span
                          className="prism-beam"
                          data-state={isSplit ? "split" : "aligned"}
                          data-mode={mediationMode}
                        />
                      </div>
                    </div>
                  );
                },
              )
            : null}

          {/* Row 1: R1 Phase Band (Neutral Codes Only) */}
          <div
            ref={railRef}
            style={{ gridColumn: 1, gridRow: 1 }}
            className="sticky left-0 z-30 flex h-7 items-center border-b border-r border-white/[0.08] bg-[#0E1117] px-2.5 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)] md:px-3.5"
          >
            <span className="mm-eyebrow">{t("score.phase")}</span>
          </div>
          {phases.map((phase) => {
            const spanWidth = columnWidths
              .slice(phase.startIdx, phase.endIdx + 1)
              .reduce((acc, w) => acc + w, 0);
            const isNarrow = spanWidth < 160;
            const hasTimestamps = Boolean(phase.startTs && phase.endTs);
            return (
              <div
                key={phase.id}
                style={{
                  gridColumn: `${phase.startIdx + 2} / ${phase.endIdx + 3}`,
                  gridRow: 1,
                }}
                className="flex h-7 items-center gap-2 border-b border-white/[0.06] bg-[#0C0F15] px-2.5"
              >
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  {phase.code}
                </span>
                {!isNarrow && hasTimestamps ? (
                  <span className="tabular-nums ml-auto font-mono text-[10px] text-zinc-400">
                    {phase.startTs}–{phase.endTs}
                  </span>
                ) : null}
              </div>
            );
          })}

          {/* Row 2: R2 Time Ruler */}
          <div
            style={{ gridColumn: 1, gridRow: 2 }}
            className="sticky left-0 z-30 flex h-9 items-center justify-between border-b border-r border-white/[0.08] bg-[#0E1117] px-2.5 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)] md:px-3.5"
          >
            <span className="mm-eyebrow">SCORE</span>
            <span className="font-mono text-[10px] text-zinc-400">
              {speakers.length}P
            </span>
          </div>
          {turns.map((turn, idx) => {
            const showTs =
              phaseStartIdxSet.has(idx) ||
              idx === turns.length - 1 ||
              idx % 4 === 0;
            const isScrubHighlighted =
              (isScoreFocused && turn.id === effectiveFocusedTurnId) ||
              activeTurnId === turn.id;

            return (
              <div
                key={`ruler-${turn.id}`}
                style={{ gridColumn: idx + 2, gridRow: 2 }}
                className="relative flex h-9 items-center justify-between border-b border-white/[0.08] bg-[#0F1218] px-2"
              >
                {showTs ? (
                  <span
                    className={`tabular-nums font-mono text-[10px] ${
                      isScrubHighlighted
                        ? "font-semibold text-[#F4F5F7]"
                        : "text-zinc-400"
                    }`}
                  >
                    {turn.timestamp}
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className={`font-mono text-[10px] ${
                      isScrubHighlighted
                        ? "font-semibold text-[#F4F5F7]"
                        : "text-zinc-500"
                    }`}
                  >
                    ·
                  </span>
                )}
                {showEvidence && turn.isCutoffCandidate ? (
                  <span className="inline-flex items-center gap-0.5 rounded-[4px] border border-orange-500/35 bg-orange-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-orange-300">
                    <CutoffIcon className="h-2.5 w-2.5" />
                    {turn.gapFromPrevSec !== null
                      ? `+${turn.gapFromPrevSec}s`
                      : t("timeline.cutoffTag")}
                  </span>
                ) : null}
              </div>
            );
          })}

          {/* Row 3 (Optional): R3 Cadence Row */}
          {showCadence ? (
            <>
              <div
                style={{ gridColumn: 1, gridRow: 3 }}
                className="sticky left-0 z-30 flex h-6 items-center gap-1.5 border-b border-r border-white/[0.08] bg-[#0E1117] px-2.5 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)] md:px-3.5"
              >
                <WaveformIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                <span className="mm-eyebrow truncate">
                  {t("score.rhythm")}
                </span>
              </div>
              {turns.map((turn, idx) => {
                const beat = beats[idx];
                const isFocusTurn = isSameName(turn.speaker, focusPerson);
                const lenHeight =
                  4 + Math.round(Math.min(1, turn.charCount / 140) * 12);
                const switchHeight = 4 + Math.round(beat.density * 12);
                const opacity = Number((0.55 + beat.tempo * 0.45).toFixed(2));

                return (
                  <div
                    key={`cadence-${turn.id}`}
                    style={{ gridColumn: idx + 2, gridRow: 3, opacity }}
                    className="relative flex h-6 items-end justify-center gap-[3px] border-b border-white/[0.06] px-1 pb-1"
                  >
                    <span
                      aria-hidden="true"
                      style={{ height: `${lenHeight}px` }}
                      className={`cadence-tick ${
                        isFocusTurn ? "bg-[#F4F5F7]" : "bg-zinc-400/70"
                      }`}
                    />
                    {beat.isSwitch ? (
                      <span
                        aria-hidden="true"
                        style={{ height: `${switchHeight}px` }}
                        className={`cadence-tick ${
                          mode === "predict"
                            ? "bg-sky-400/65"
                            : "bg-zinc-400/60"
                        }`}
                      />
                    ) : null}
                  </div>
                );
              })}
            </>
          ) : null}

          {/* Span Band Row(s) (mirror & evidence) */}
          {bracketRowCount > 0 ? (
            <>
              <div
                style={{
                  gridColumn: 1,
                  gridRow:
                    bracketRowCount > 1
                      ? `${bracketStartRow} / span ${bracketRowCount}`
                      : bracketStartRow,
                }}
                className="sticky left-0 z-30 flex items-center gap-1.5 border-b border-r border-white/[0.08] bg-[#0E1117] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-orange-400 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)] md:px-3.5"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                <span className="truncate">
                  {isRashomonMirror
                    ? t("mirror.momentNav")
                    : t("timeline.signalBadge")}
                </span>
              </div>
              {spanItems.map((item) => {
                const isSelected = activeMomentId === item.id;
                const isAligned = !item.isSplit;
                return (
                  <button
                    key={`span-${item.order}-${item.id}`}
                    type="button"
                    onClick={() => onMomentSelect?.(item.id)}
                    onMouseEnter={(e) =>
                      showTooltipForElement(
                        e.currentTarget,
                        {
                          kind: "span",
                          title: item.title,
                          isSplit: item.isSplit,
                        },
                        false,
                      )
                    }
                    onMouseLeave={hideTooltip}
                    onFocus={(e) =>
                      showTooltipForElement(
                        e.currentTarget,
                        {
                          kind: "span",
                          title: item.title,
                          isSplit: item.isSplit,
                        },
                        true,
                      )
                    }
                    onBlur={hideTooltip}
                    aria-label={item.title}
                    style={{
                      gridColumn: `${item.startCol} / ${item.endCol}`,
                      gridRow: bracketStartRow + item.subRow,
                    }}
                    className={`mm-focus studio-ease mx-1 flex h-7 items-center justify-between gap-2 rounded-[6px] border px-2.5 text-left text-[11px] font-medium transition-all duration-150 ${
                      isSelected
                        ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D] shadow-xs"
                        : isAligned
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                          : "border-orange-500/35 bg-orange-500/10 text-orange-200 hover:border-orange-400/60"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`tabular-nums inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] font-mono text-[10px] font-bold ${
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

          {/* Prism Row (mirror · rashomon · hotspots > 0) */}
          {hasPrismRow && prismRow !== null ? (
            <>
              <div
                style={{ gridColumn: 1, gridRow: prismRow }}
                className="sticky left-0 z-30 flex h-8 items-center gap-1.5 border-b border-r border-white/[0.08] bg-[#0E1117] px-2.5 shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)] md:px-3.5"
              >
                <PrismIcon className="h-3 w-3 shrink-0" />
                <span className="mm-eyebrow truncate">PRISM</span>
              </div>
              <div
                aria-hidden="true"
                style={{
                  gridColumn: `2 / ${turns.length + 2}`,
                  gridRow: prismRow,
                }}
                className="pointer-events-none h-8 border-b border-white/[0.06]"
              />
              {Array.from(anchorTurnToHotspot.entries()).map(
                ([anchorTurnId, hotspot]) => {
                  const idx = turnIndexMap.get(anchorTurnId);
                  if (idx === undefined) return null;
                  const anchorCol = idx + 2;
                  const isSplit = isHotspotRevisit(hotspot);
                  const isSelected = activeMomentId === hotspot.linkedMomentId;
                  const capsuleLabel = isSplit
                    ? t("score.prismSealedSplit")
                    : t("score.prismSealedAligned");
                  const capsuleAria =
                    mediationMode === "mediated"
                      ? isSplit
                        ? t("score.prismSealedAria")
                        : t("score.prismAlignedAria")
                      : capsuleLabel;

                  const toneClass = isSelected
                    ? "border-[#F4F5F7] bg-[#F4F5F7] text-[#0A0B0D]"
                    : isSplit
                      ? "border-orange-400/45 bg-[#1A130E] text-orange-200 hover:border-orange-400/80"
                      : "border-emerald-400/40 bg-[#0E1814] text-emerald-200 hover:border-emerald-400/75";

                  return (
                    <div
                      key={`prism-capsule-${hotspot.id}`}
                      style={{ gridColumn: anchorCol, gridRow: prismRow }}
                      className="relative z-20 flex h-8 items-center justify-center"
                    >
                      <button
                        type="button"
                        onClick={() => onMomentSelect?.(hotspot.linkedMomentId)}
                        aria-label={capsuleAria}
                        className={`mm-focus relative inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 font-mono text-[10px] font-semibold transition-colors duration-150 ${toneClass}`}
                      >
                        <PrismIcon
                          className="h-3 w-3 shrink-0"
                          mono={isSelected}
                        />
                        <span>{capsuleLabel}</span>
                      </button>
                    </div>
                  );
                },
              )}
            </>
          ) : null}

          {/* Speaker Staff Lanes */}
          {speakers.map((speaker, spIdx) => {
            const laneRow = lanesStartRow + spIdx;
            const isFocus = isSameName(speaker, focusPerson);
            const spTurnCount = turns.filter(
              (tr) => tr.speaker === speaker,
            ).length;
            const tone = getSpeakerTone(spIdx, isFocus);

            return (
              <Fragment key={speaker}>
                <div
                  aria-label={speaker}
                  style={{ gridColumn: 1, gridRow: laneRow }}
                  className={`sticky left-0 z-20 flex min-h-[44px] items-center gap-2 border-r border-white/[0.08] px-2.5 py-1.5 md:min-h-[52px] md:gap-2.5 md:px-3.5 md:py-2 ${
                    isFocus
                      ? "bg-[#131722] shadow-[inset_2px_0_0_#F4F5F7,8px_0_20px_-8px_rgba(0,0,0,0.9)]"
                      : "bg-[#0E1117] shadow-[8px_0_20px_-8px_rgba(0,0,0,0.9)]"
                  }`}
                >
                  <div className="flex flex-col items-center gap-0.5 md:block">
                    {isFocus ? (
                      <span
                        aria-hidden="true"
                        className="mb-0.5 h-1 w-1 rounded-full bg-[#F4F5F7] md:hidden"
                      />
                    ) : null}
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[10px] font-bold md:h-6 md:w-6 ${tone.avatar}`}
                    >
                      {getInitials(speaker)}
                    </span>
                    <span className="tabular-nums font-mono text-[10px] leading-none text-zinc-400 md:hidden">
                      {spTurnCount}T
                    </span>
                  </div>
                  <div className="hidden min-w-0 md:block">
                    <p
                      className={`truncate text-xs font-semibold ${
                        isFocus ? "text-[#F4F5F7]" : "text-zinc-300"
                      }`}
                    >
                      {speaker}
                    </p>
                    <p className="tabular-nums font-mono text-[10px] text-zinc-400">
                      {spTurnCount}T
                      {isFocus ? ` · ${t("timeline.focusLane")}` : ""}
                    </p>
                  </div>
                  <span className="sr-only md:hidden">{speaker}</span>
                </div>

                {turns.map((turn, idx) => {
                  const col = idx + 2;
                  const ownsTurn = turn.speaker === speaker;

                  const anchorHotspot =
                    isRashomonMirror && showEvidence
                      ? anchorTurnToHotspot.get(turn.id)
                      : undefined;
                  const rayReaction =
                    isRawRashomon && anchorHotspot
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
                  const cellReaction =
                    isRawRashomon && linkedHotspot
                      ? linkedHotspot.reactions.find((r) =>
                          isSameName(r.speaker, speaker),
                        )
                      : undefined;

                  if (!ownsTurn) {
                    return (
                      <div
                        key={`empty-${speaker}-${turn.id}`}
                        style={{ gridColumn: col, gridRow: laneRow }}
                        className={`relative flex min-h-[44px] items-center justify-center px-1 md:min-h-[52px] ${
                          isFocus ? "bg-white/[0.015]" : ""
                        }`}
                      >
                        <div className="h-[1px] w-full bg-white/[0.06]" />
                        {isRawRashomon && anchorHotspot && rayReaction ? (
                          <button
                            type="button"
                            data-mm="lane-reaction"
                            style={{ "--i": spIdx } as CSSProperties}
                            onClick={() =>
                              onMomentSelect?.(anchorHotspot.linkedMomentId)
                            }
                            onMouseEnter={(e) =>
                              showTooltipForElement(
                                e.currentTarget,
                                {
                                  kind: "reaction",
                                  speaker: rayReaction.speaker,
                                  feel: rayReaction.feel,
                                  privateRead: rayReaction.privateRead,
                                },
                                false,
                              )
                            }
                            onMouseLeave={hideTooltip}
                            onFocus={(e) =>
                              showTooltipForElement(
                                e.currentTarget,
                                {
                                  kind: "reaction",
                                  speaker: rayReaction.speaker,
                                  feel: rayReaction.feel,
                                  privateRead: rayReaction.privateRead,
                                },
                                true,
                              )
                            }
                            onBlur={hideTooltip}
                            aria-label={`${rayReaction.speaker} — ${getFeelLabel(rayReaction.feel)}: ${rayReaction.privateRead}`}
                            className="mm-reveal mm-focus relative z-10 flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-150 hover:scale-110"
                          >
                            <span
                              aria-hidden="true"
                              className="inline-flex items-center justify-center rounded-full bg-[#0D1016] p-[3px]"
                            >
                              <span
                                className={`${getReactionShapeClass(rayReaction.feel)} ${
                                  rayReaction.feel === "aligned"
                                    ? "shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                                    : rayReaction.feel === "unresolved" ||
                                        rayReaction.feel === "cutoff"
                                      ? "shadow-[0_0_8px_rgba(249,115,22,0.7)]"
                                      : ""
                                }`}
                              />
                            </span>
                          </button>
                        ) : null}
                      </div>
                    );
                  }

                  let blockClasses =
                    "border-white/[0.10] bg-[#161923] text-zinc-200 hover:border-white/30";
                  if (mode === "predict") {
                    if (isPinned) {
                      blockClasses =
                        pinFeel === "aligned"
                          ? "border-emerald-400/75 bg-emerald-500/15 text-emerald-100"
                          : pinFeel === "cutoff"
                            ? "border-orange-400/75 bg-orange-500/15 text-orange-100"
                            : "border-sky-400/80 bg-sky-500/15 text-sky-100";
                    } else if (pureBlind) {
                      blockClasses =
                        "border-white/[0.09] bg-[#151822] hover:border-white/25";
                    }
                  } else if (isOverlap) {
                    blockClasses =
                      "border-emerald-400/55 bg-emerald-500/[0.12] text-zinc-100 hover:border-emerald-400";
                  } else if (isEvidence) {
                    if (isRashomonMirror && linkedHotspot) {
                      if (mediationMode === "mediated") {
                        blockClasses = isHotspotRevisit(linkedHotspot)
                          ? "border-orange-400/50 bg-orange-500/[0.12] text-zinc-100 hover:border-orange-400"
                          : "border-emerald-400/40 bg-emerald-500/10 text-zinc-100 hover:border-emerald-400";
                      } else {
                        blockClasses =
                          cellReaction?.feel === "aligned"
                            ? "border-emerald-400/40 bg-emerald-500/10 text-zinc-100 hover:border-emerald-400"
                            : cellReaction?.feel === "unresolved" ||
                                cellReaction?.feel === "cutoff"
                              ? "border-orange-400/50 bg-orange-500/[0.12] text-zinc-100 hover:border-orange-400"
                              : "border-white/[0.14] bg-white/[0.04] text-zinc-200 hover:border-white/30";
                      }
                    } else {
                      blockClasses =
                        "border-orange-400/50 bg-orange-500/[0.12] text-zinc-100 hover:border-orange-400";
                    }
                  } else if (isPinned) {
                    blockClasses =
                      "border-sky-400/65 bg-sky-500/[0.12] text-zinc-100 hover:border-sky-400";
                  }

                  const widthPct = Math.max(
                    18,
                    Math.min(100, Math.round((turn.charCount / 110) * 100)),
                  );
                  const hasJot =
                    showPredict && Boolean(pinJots[turn.id]?.trim());
                  const resolvedPinFeel: PinFeel = pinFeel ?? "unresolved";
                  const turnAriaLabel = buildTurnAriaLabel(turn);
                  const tooltipPayload: TooltipPayload = {
                    kind: "turn",
                    timestamp: turn.timestamp,
                    speaker: turn.speaker,
                    charCount: turn.charCount,
                    pureBlind: isPureBlindPredict,
                    text: isPureBlindPredict ? undefined : turn.text,
                    ownPinFeel: isPinned ? resolvedPinFeel : undefined,
                    hasJot,
                  };

                  return (
                    <div
                      key={`cell-${turn.id}`}
                      ref={(node) => {
                        turnColRefs.current[turn.id] = node;
                      }}
                      style={{ gridColumn: col, gridRow: laneRow }}
                      className={`relative flex min-h-[44px] items-center px-1.5 py-1.5 md:min-h-[52px] ${
                        isFocus ? "bg-white/[0.015]" : ""
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-white/[0.06]" />

                      <button
                        ref={(node) => {
                          turnBtnRefs.current[turn.id] = node;
                        }}
                        type="button"
                        data-mm="turn-block"
                        data-turn-id={turn.id}
                        tabIndex={turn.id === effectiveFocusedTurnId ? 0 : -1}
                        aria-label={turnAriaLabel}
                        onClick={() => {
                          setInternalFocusedTurnId(turn.id);
                          onFocusTurn?.(turn.id);
                          const targetMoment = linkedHotspot
                            ? momentById.get(linkedHotspot.linkedMomentId) ??
                              linkedMoment
                            : linkedMoment;
                          onTurnClick(turn, targetMoment);
                        }}
                        onMouseEnter={(e) =>
                          showTooltipForElement(
                            e.currentTarget,
                            tooltipPayload,
                            false,
                          )
                        }
                        onMouseLeave={hideTooltip}
                        onFocus={(e) => {
                          setInternalFocusedTurnId(turn.id);
                          onFocusTurn?.(turn.id);
                          showTooltipForElement(
                            e.currentTarget,
                            tooltipPayload,
                            true,
                          );
                        }}
                        onBlur={hideTooltip}
                        className={`studio-ease relative z-10 flex min-h-9 w-full flex-col justify-center border px-2.5 text-left transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px active:scale-[0.98] ${
                          mode === "predict" ? "mm-focus-recall" : "mm-focus"
                        } ${
                          turn.isMinimalResponse && !isPureBlindPredict
                            ? "rounded-full py-1.5"
                            : "rounded-[7px] py-1.5"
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
                        {hasJot ? (
                          <span
                            aria-hidden="true"
                            className="absolute -left-1 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#0D1016] bg-[#131926] text-sky-300 shadow-xs"
                          >
                            <NoteIcon className="h-2.5 w-2.5" />
                          </span>
                        ) : null}

                        {isPinned ? (
                          <span
                            aria-hidden="true"
                            className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#0D1016] ${
                              isOverlap
                                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                                : "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                            }`}
                          />
                        ) : isRawRashomon &&
                          cellReaction &&
                          cellReaction.feel !== "unmarked" &&
                          !anchorHotspot ? (
                          <span
                            aria-hidden="true"
                            className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#0D1016] ${
                              cellReaction.feel === "aligned"
                                ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]"
                                : "bg-orange-500 shadow-[0_0_6px_rgba(249,115,22,0.7)]"
                            }`}
                          />
                        ) : null}

                        {isPureBlindPredict ? (
                          <div className="space-y-1.5 py-0.5">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                              <div
                                className={`h-full rounded-full ${
                                  isPinned
                                    ? resolvedPinFeel === "aligned"
                                      ? "bg-emerald-400"
                                      : resolvedPinFeel === "cutoff"
                                        ? "bg-orange-400"
                                        : "bg-sky-400"
                                    : "bg-zinc-400/65"
                                }`}
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-zinc-400">
                              <span>{turn.timestamp}</span>
                              <span className="inline-flex items-center gap-1 truncate">
                                {isPinned ? (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      className={getPinFeelShapeClass(
                                        resolvedPinFeel,
                                      )}
                                    />
                                    <span>
                                      {shortPinLabel(resolvedPinFeel, lang)}
                                    </span>
                                  </>
                                ) : (
                                  <span>{turn.charCount}c</span>
                                )}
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

                      {isRawRashomon && anchorHotspot && rayReaction ? (
                        <button
                          type="button"
                          data-mm="lane-reaction"
                          style={{ "--i": spIdx } as CSSProperties}
                          onClick={() =>
                            onMomentSelect?.(anchorHotspot.linkedMomentId)
                          }
                          onMouseEnter={(e) =>
                            showTooltipForElement(
                              e.currentTarget,
                              {
                                kind: "reaction",
                                speaker: rayReaction.speaker,
                                feel: rayReaction.feel,
                                privateRead: rayReaction.privateRead,
                              },
                              false,
                            )
                          }
                          onMouseLeave={hideTooltip}
                          onFocus={(e) =>
                            showTooltipForElement(
                              e.currentTarget,
                              {
                                kind: "reaction",
                                speaker: rayReaction.speaker,
                                feel: rayReaction.feel,
                                privateRead: rayReaction.privateRead,
                              },
                              true,
                            )
                          }
                          onBlur={hideTooltip}
                          aria-label={`${rayReaction.speaker} — ${getFeelLabel(rayReaction.feel)}: ${rayReaction.privateRead}`}
                          className="mm-reveal mm-focus absolute -top-1 left-1/2 z-20 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full transition-transform duration-150 hover:scale-110"
                        >
                          <span
                            aria-hidden="true"
                            className="inline-flex items-center justify-center rounded-full bg-[#0D1016] p-[3px]"
                          >
                            <span
                              className={`${getReactionShapeClass(rayReaction.feel)} ${
                                rayReaction.feel === "aligned"
                                  ? "shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                                  : rayReaction.feel === "unresolved" ||
                                      rayReaction.feel === "cutoff"
                                    ? "shadow-[0_0_8px_rgba(249,115,22,0.7)]"
                                    : ""
                              }`}
                            />
                          </span>
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Screen-Reader Keyboard Help & Live Scrub Region */}
      <p id="mm-score-keys" className="sr-only">
        {keysSrText}
      </p>
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Studio Legend Footer */}
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[10px] border-t border-white/[0.07] bg-[#0B0D12] px-4 py-2.5 text-[11px] font-medium text-zinc-400">
        {mode === "predict" ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-1 ring-[#F4F5F7]/70"
              />
              {t("timeline.pinBadge")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full ring-2 ring-sky-400 bg-[#0D1016]"
              />
              {t("predict.feelUnresolved")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rotate-45 rounded-[2px] bg-orange-500"
              />
              {t("predict.feelCutoff")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-emerald-400"
              />
              {t("predict.feelAligned")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-flex items-end gap-[2px]"
              >
                <span className="h-2.5 w-[3px] rounded-[2px] bg-[#F4F5F7]" />
                <span className="h-2 w-[3px] rounded-[2px] bg-sky-400/70" />
              </span>
              {t("score.rhythm")}
            </span>
          </>
        ) : (
          <>
            {isRashomonMirror && showEvidence ? (
              mediationMode === "mediated" ? (
                <span className="inline-flex items-center gap-1.5 text-zinc-300">
                  <PrismIcon className="h-3 w-3 shrink-0" />
                  {t("score.legendBeam")}
                </span>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-300">
                  <span>{t("score.legendRaw")}:</span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className={getReactionShapeClass("aligned")}
                    />
                    {t("timeline.overlapBadge")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className={getReactionShapeClass("unresolved")}
                    />
                    {t("predict.feelUnresolved")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className={getReactionShapeClass("cutoff")}
                    />
                    {t("timeline.cutoffTag")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className={getReactionShapeClass("unmarked")}
                    />
                    {t("score.legendUnmarked")}
                  </span>
                </span>
              )
            ) : null}

            {showPredict ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-1 ring-[#F4F5F7]/70"
                />
                {t("timeline.pinBadge")}
              </span>
            ) : null}

            {showEvidence ? (
              <>
                {!isRawRashomon ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-emerald-400"
                      />
                      {isRashomonMirror
                        ? t("score.prismSealedAligned")
                        : t("timeline.overlapBadge")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-orange-500"
                      />
                      {isRashomonMirror
                        ? t("score.prismSealedSplit")
                        : t("timeline.signalBadge")}
                    </span>
                  </>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-3 w-[3px] rounded-full bg-orange-500"
                  />
                  {t("timeline.cutoffTag")}
                </span>
              </>
            ) : null}

            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-zinc-400"
              />
              {t("timeline.minimalTag")}
            </span>
          </>
        )}

        {/* Keyboard Shortcut Popover Trigger */}
        <div ref={keysPopoverRef} className="relative ml-auto">
          <button
            type="button"
            aria-expanded={showKeysPopover}
            onClick={() => setShowKeysPopover((prev) => !prev)}
            className="mm-focus inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-white/[0.10] bg-[#11141B] px-2.5 font-mono text-[10px] font-medium text-zinc-300 transition-colors duration-150 hover:border-white/25 hover:text-[#F4F5F7] max-md:h-8"
          >
            <KeyboardIcon className="h-3.5 w-3.5 text-zinc-400" />
            <span>{t("score.keys")}</span>
          </button>

          {showKeysPopover ? (
            <div
              role="dialog"
              aria-label={t("score.keys")}
              className="absolute bottom-full right-0 z-40 mb-2 w-64 rounded-[8px] border border-white/[0.12] bg-[#1A1F2B] p-3 text-[11px] text-zinc-200 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.85)]"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">{t("kbd.move")}</span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="mm-kbd">←</kbd>
                    <kbd className="mm-kbd">→</kbd>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">{t("kbd.lane")}</span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="mm-kbd">↑</kbd>
                    <kbd className="mm-kbd">↓</kbd>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">{t("kbd.phase")}</span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="mm-kbd">PgUp</kbd>
                    <kbd className="mm-kbd">PgDn</kbd>
                  </span>
                </div>
                {mode === "predict" ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">{t("kbd.pin")}</span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="mm-kbd">Space</kbd>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">{t("kbd.feel")}</span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="mm-kbd">1</kbd>
                        <kbd className="mm-kbd">2</kbd>
                        <kbd className="mm-kbd">3</kbd>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">{t("kbd.jot")}</span>
                      <kbd className="mm-kbd">J</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">{t("kbd.close")}</span>
                      <kbd className="mm-kbd">Esc</kbd>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Custom Absolute ScoreTooltip */}
      {visibleTooltip ? (
        <div
          role="tooltip"
          style={{
            left: `${visibleTooltip.x}px`,
            top: `${visibleTooltip.y}px`,
            transform: visibleTooltip.placeBelow
              ? "translateX(-50%)"
              : "translate(-50%, -100%)",
          }}
          className="pointer-events-none absolute z-50 w-max max-w-[260px] rounded-[8px] border border-white/[0.12] bg-[#1A1F2B] px-3 py-2 text-[11px] leading-[1.45] text-zinc-200 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.8)]"
        >
          {visibleTooltip.payload.kind === "turn" ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="tabular-nums font-mono text-[10px] text-zinc-400">
                  {visibleTooltip.payload.timestamp}
                </span>
                <span className="font-semibold text-[#F4F5F7]">
                  {visibleTooltip.payload.speaker}
                </span>
                {visibleTooltip.payload.pureBlind ? (
                  <span className="tabular-nums font-mono text-[10px] text-zinc-400">
                    · {visibleTooltip.payload.charCount}c
                  </span>
                ) : null}
              </div>
              {!visibleTooltip.payload.pureBlind &&
              visibleTooltip.payload.text ? (
                <p className="line-clamp-3 text-zinc-300">
                  {visibleTooltip.payload.text}
                </p>
              ) : null}
              {visibleTooltip.payload.ownPinFeel ||
              visibleTooltip.payload.hasJot ? (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] text-sky-300">
                  {visibleTooltip.payload.ownPinFeel ? (
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5">
                      <span
                        aria-hidden="true"
                        className={getPinFeelShapeClass(
                          visibleTooltip.payload.ownPinFeel,
                        )}
                      />
                      <span>
                        {getFeelLabel(visibleTooltip.payload.ownPinFeel)}
                      </span>
                    </span>
                  ) : null}
                  {visibleTooltip.payload.hasJot ? (
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5">
                      <NoteIcon className="h-2.5 w-2.5" />
                      <span>{t("predict.jotSavedAria")}</span>
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : visibleTooltip.payload.kind === "reaction" ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#F4F5F7]">
                  {visibleTooltip.payload.speaker}
                </span>
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">
                  <span
                    aria-hidden="true"
                    className={getReactionShapeClass(
                      visibleTooltip.payload.feel,
                    )}
                  />
                  <span>{getFeelLabel(visibleTooltip.payload.feel)}</span>
                </span>
              </div>
              <p className="line-clamp-2 text-zinc-300">
                {visibleTooltip.payload.privateRead}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="font-semibold text-[#F4F5F7]">
                {visibleTooltip.payload.title}
              </p>
              <p className="font-mono text-[10px] text-zinc-400">
                {visibleTooltip.payload.isSplit
                  ? t("score.prismSealedSplit")
                  : t("score.prismSealedAligned")}
              </p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
