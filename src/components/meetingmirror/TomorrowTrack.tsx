"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TomorrowBeat, TomorrowStoryboard } from "@/lib/continuity";
import { ArrowRightIcon, CheckIcon, ReturnIcon, XIcon } from "./icons";

/*
 * The Tomorrow Collision Timeline: tomorrow morning on two lanes in one
 * recessed bed, each stop at its clock, and one sentence that says whether
 * that order works.
 *
 *   split      rose     a later stop holds something an earlier one needed, so
 *                       it drops to lane B and a return runs back to the earlier clock
 *   expected   amber    dashed rail: lines up on paper, the team hasn't looked yet
 *   self       slate    dashed rail, square stops: one person marked it done
 *   verified   emerald  solid rail, checked stops: the team rechecked it
 *
 * With `interactivePatch` the dropped stop is the control that fixes the order:
 * press it (or drag it) and the places it can go open right under the lanes.
 *
 * The colour belongs to the order, never to a person. The geometry of the two
 * lanes lives in globals.css ("The Tomorrow Collision Timeline").
 */

export type TomorrowPatchSlot = {
  id: string;
  /** Styling and test hook: "before" = gate, "just-before" = parallel. The words come from `slotTag`. */
  placement: "before" | "just-before";
  /** Short verb chip, e.g. "확인 후 안내" */
  label: string;
  /** Short order formula, e.g. "좌석·마이크 확인 → 안내 발송" */
  track?: string;
  /** Where the step lands, e.g. "앞에 놓기" or "따로 보내기". Falls back to the placement's own words. */
  slotTag?: string;
  /** Currently picked option */
  selected?: boolean;
  onSelect: () => void;
};

export type TomorrowInteractivePatch = {
  /** Short label of the condition being patched */
  conditionLabel: string;
  /** Placement options ("before" = gate, "just-before" = parallel) */
  slots: TomorrowPatchSlot[];
  /** Optional simple 1-tap toggle (e.g. Home demo) when slot picker isn't needed */
  quickToggle?: () => void;
};

export function TomorrowTrack({
  storyboard,
  title,
  extra,
  compact = false,
  note,
  interactivePatch,
  hideSummary = false,
}: {
  storyboard: TomorrowStoryboard;
  title: string;
  /** Sits beside the title (the per-person view switch). */
  extra?: ReactNode;
  /** Home preview: only the two moments the order hangs on, no summary. */
  compact?: boolean;
  /** Replaces the sentence above the bed. */
  note?: string;
  /** Enables direct-manipulation order patching right on the dropped stop. */
  interactivePatch?: TomorrowInteractivePatch | null;
  /** Compact mode for Group View where the stage header already summarizes the state. */
  hideSummary?: boolean;
}) {
  const { t } = useLang();
  const trayId = useId();
  const { beats, mode, track, summaryLine, sourceLabel, verificationStage } = storyboard;
  const link = track.dependencyLink;
  const backward = link.direction === "backward";
  const tone = backward
    ? "split"
    : verificationStage === "recheck-verified"
      ? "verified"
      : verificationStage === "self-marked"
        ? "self"
        : "expected";
  const from = Math.min(link.fromSlot, link.toSlot);
  const to = Math.max(link.fromSlot, link.toSlot);
  const early = beats[from];
  const late = beats[to];
  const shown = compact ? [beats[0], mode === "repaired" ? beats[beats.length - 1] : beats[1]].filter(Boolean) : beats;
  const dashed = tone === "expected" || tone === "self";

  // The snap plays only when this line changes in place, never on first paint,
  // and clears once settled so resizing the container never replays it.
  const [seenMode, setSeenMode] = useState(mode);
  const [turned, setTurned] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  if (seenMode !== mode) {
    setSeenMode(mode);
    setTurned(true);
    setTrayOpen(false);
  }
  useEffect(() => {
    if (!turned) return;
    const id = window.setTimeout(() => setTurned(false), 740);
    return () => window.clearTimeout(id);
  }, [turned, mode]);
  // The return remembers where it ran, so it can retract once the order is fixed
  // and the stop that had dropped can rise from where it stood.
  const end = Math.min(shown.length - 1, to);
  const [arc, setArc] = useState<{ from: number; to: number } | null>(backward ? { from, to: end } : null);
  if (backward && (arc?.from !== from || arc.to !== end)) setArc({ from, to: end });
  const hasLink = Boolean(arc && arc.to > arc.from);

  /* Direct patching. Press is the main way in; dragging is a shortcut for the same thing. */
  const slots = interactivePatch?.slots ?? [];
  const canPlace = backward && slots.length > 0;
  const quickToggle = backward && slots.length === 0 ? interactivePatch?.quickToggle : undefined;
  const canPatch = canPlace || Boolean(quickToggle);
  const showTray = canPlace && trayOpen;
  const [dragging, setDragging] = useState(false);
  const [overSlot, setOverSlot] = useState<string | null>(null);
  const [commits, setCommits] = useState(0);
  const stopRef = useRef<HTMLButtonElement | null>(null);
  const orderRef = useRef<HTMLParagraphElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);

  // On a phone the places can open below the fold.
  useEffect(() => {
    if (showTray) trayRef.current?.scrollIntoView({ block: "nearest" });
  }, [showTray]);
  // The pressed control is gone once the order lines up, so focus moves to the
  // verdict; while something is still missing it goes back to the stop.
  useEffect(() => {
    if (commits > 0) (stopRef.current ?? orderRef.current)?.focus({ preventScroll: true });
  }, [commits]);

  function commit(apply: () => void) {
    apply();
    setTrayOpen(false);
    setDragging(false);
    setOverSlot(null);
    setCommits((n) => n + 1);
  }
  function closeTray() {
    setTrayOpen(false);
    stopRef.current?.focus({ preventScroll: true });
  }
  function handleBedKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape" || !showTray) return;
    e.stopPropagation();
    closeTray();
  }

  const done = storyboard.coveredOpenCount ?? 0;
  const total = storyboard.totalOpenCount ?? 0;
  const partial = mode === "split" && done > 0 && total > 0 && !storyboard.hasOrderConflict;

  /** The short verb in sight, the whole sentence for a hover or a screen reader. */
  const beatContent = (b: TomorrowBeat) => {
    const short = b.verbChip || b.action;
    const cut = short !== b.action;
    return (
      <>
        <span className="mm-beat-time">{b.time}</span>
        <strong className="mm-beat-actor">{b.actor}</strong>
        <span className="mm-beat-text" title={cut ? b.action : undefined}>
          {cut ? (
            <>
              <span aria-hidden="true">{short}</span>
              <span className="sr-only">{b.action}</span>
            </>
          ) : (
            short
          )}
        </span>
      </>
    );
  };

  return (
    <div
      className="mm-tmr"
      data-mode={mode}
      data-direction={link.direction}
      data-tone={tone}
      data-compact={compact ? "true" : undefined}
    >
      <div className="mm-tmr-head">
        <h3 className="mm-tmr-title">{title}</h3>
        {compact ? null : (
          <span className="mm-pill" data-tone={tone}>
            {sourceLabel}
          </span>
        )}
        {partial ? (
          <span className="mm-pill mm-tmr-partial" data-tone="split" role="status">
            {t("tmr.partialCount", { done, total })}
          </span>
        ) : null}
        {extra}
      </div>
      {compact || hideSummary ? null : (
        <p className="mm-tmr-summary" aria-live="polite">
          {summaryLine}
        </p>
      )}

      <p
        ref={orderRef}
        className="mm-tmr-order"
        data-tone={tone}
        tabIndex={interactivePatch || commits > 0 ? -1 : undefined}
        aria-live={hideSummary && !compact ? "polite" : undefined}
      >
        {note ? (
          <>
            {backward ? <ReturnIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
            <span>{note}</span>
          </>
        ) : (
          <>
            <span className="mm-tmr-order-times" aria-hidden="true">
              <span>{(backward ? late : early)?.time}</span>
              {backward ? <ReturnIcon className="h-3.5 w-3.5" /> : <ArrowRightIcon className="h-3.5 w-3.5" />}
              <span>{(backward ? early : late)?.time}</span>
            </span>
            <span>{link.label}</span>
          </>
        )}
      </p>

      <div className="mm-tmr-frame">
        <div className="mm-tmr-bed" onKeyDown={handleBedKey}>
          <ol
            className="mm-seq"
            data-tone={tone}
            data-turned={turned ? "true" : undefined}
            style={{ "--n": shown.length } as CSSProperties}
            aria-label={t("tmr.aria")}
          >
            {/* Lane A. Keyed by mode so it redraws in the new state's stroke. */}
            <li key={`rail-${mode}`} className="mm-seq-rail" aria-hidden="true">
              <svg className="mm-seq-rail-h" aria-hidden="true">
                <line
                  x1="7"
                  y1="7"
                  x2="100%"
                  y2="7"
                  strokeDasharray={dashed ? "5 4" : undefined}
                  strokeLinecap={dashed ? "butt" : undefined}
                />
              </svg>
              <svg className="mm-seq-rail-v" aria-hidden="true">
                <line
                  x1="7"
                  y1="14"
                  x2="7"
                  y2="100%"
                  strokeDasharray={dashed ? "5 4" : undefined}
                  strokeLinecap={dashed ? "butt" : undefined}
                />
              </svg>
            </li>
            {/* The return: out of the dropped stop on lane B, back to the earlier clock. */}
            {hasLink && arc ? (
              <li
                className="mm-seq-link"
                aria-hidden="true"
                data-on={backward ? "true" : undefined}
                style={{ "--a": arc.from + 1, "--b": arc.to + 1 } as CSSProperties}
              >
                <svg className="mm-seq-link-h" aria-hidden="true">
                  <line x1="19" y1="35" x2="100%" y2="35" />
                  <path d="M19 35Q7 35 7 23v-4.5" />
                  <path d="m2.5 23 4.5-5 4.5 5" />
                </svg>
                <svg className="mm-seq-link-v" aria-hidden="true">
                  <line x1="22" y1="10.5" x2="22" y2="100%" />
                  <svg y="100%" overflow="visible" aria-hidden="true">
                    <path d="M26 4Q22 4 22 0" />
                  </svg>
                  <path d="m17.5 14 4.5-5 4.5 5" />
                </svg>
              </li>
            ) : null}
            {/* Keyed by mode: the stops replay while the bed and the return stay mounted. */}
            {shown.map((b, i) => {
              const dropped = backward && hasLink && i === end;
              const live = dropped && canPatch;
              return (
                <li
                  key={`${mode}-${i}`}
                  className="mm-beat"
                  data-tone={b.tone}
                  data-lane={dropped ? "b" : undefined}
                  data-live={live ? "true" : undefined}
                  data-dragging={live && dragging ? "true" : undefined}
                  data-clash={backward && hasLink && i === from ? "early" : undefined}
                  data-rises={!backward && arc?.to === i ? "true" : undefined}
                  style={{ "--i": i + 1 } as CSSProperties}
                >
                  <span className="mm-beat-node" aria-hidden="true" />
                  {live ? (
                    <button
                      ref={stopRef}
                      type="button"
                      className="mm-beat-body mm-beat-fix"
                      aria-expanded={canPlace ? showTray : undefined}
                      aria-controls={showTray ? trayId : undefined}
                      title={canPlace ? t("tmr.dragOrTap") : undefined}
                      draggable={canPlace}
                      onClick={() => {
                        if (quickToggle) commit(quickToggle);
                        else setTrayOpen(!showTray);
                      }}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", interactivePatch?.conditionLabel ?? "");
                        // Changing the page inside dragstart itself can cancel the drag.
                        window.setTimeout(() => {
                          setDragging(true);
                          setTrayOpen(true);
                        }, 0);
                      }}
                      // Let go anywhere else and the places stay open to be pressed.
                      onDragEnd={() => {
                        setDragging(false);
                        setOverSlot(null);
                      }}
                    >
                      {beatContent(b)}
                      <span className="mm-beat-cue">{t("tmr.tapToFix")}</span>
                    </button>
                  ) : (
                    <span className="mm-beat-body">{beatContent(b)}</span>
                  )}
                </li>
              );
            })}
          </ol>

          {showTray && interactivePatch ? (
            <div
              ref={trayRef}
              id={trayId}
              className="mm-tray"
              role="group"
              aria-label={interactivePatch.conditionLabel}
            >
              <div className="mm-tray-head">
                <p>{interactivePatch.conditionLabel}</p>
                <button type="button" className="mm-tray-close" onClick={closeTray}>
                  <XIcon className="h-3.5 w-3.5" />
                  <span>{t("tmr.slotCancel")}</span>
                </button>
              </div>
              <div className="mm-tray-slots">
                {slots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className="mm-slot"
                    data-placement={slot.placement}
                    data-over={overSlot === slot.id ? "true" : undefined}
                    aria-pressed={Boolean(slot.selected)}
                    onClick={() => commit(slot.onSelect)}
                    onDragOver={(e) => {
                      if (!dragging) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overSlot !== slot.id) setOverSlot(slot.id);
                    }}
                    onDragLeave={() => setOverSlot(null)}
                    onDrop={(e) => {
                      if (!dragging) return;
                      e.preventDefault();
                      commit(slot.onSelect);
                    }}
                  >
                    <strong className="mm-slot-label">{slot.label}</strong>
                    {slot.track ? <span className="mm-slot-track">{slot.track}</span> : null}
                    <span className="mm-slot-badge">
                      {slot.slotTag ?? t(slot.placement === "before" ? "tmr.slotBefore" : "tmr.slotJustBefore")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
