"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TomorrowStoryboard } from "@/lib/continuity";
import { ArrowRightIcon, CheckIcon, ReturnIcon } from "./icons";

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
 * The colour belongs to the order, never to a person. The geometry of the two
 * lanes lives in globals.css ("The Tomorrow Collision Timeline").
 */

export function TomorrowTrack({
  storyboard,
  title,
  extra,
  compact = false,
  note,
}: {
  storyboard: TomorrowStoryboard;
  title: string;
  /** Sits beside the title (the per-person view switch). */
  extra?: ReactNode;
  /** Home preview: only the two moments the order hangs on, no summary. */
  compact?: boolean;
  /** Replaces the sentence above the bed. */
  note?: string;
}) {
  const { t } = useLang();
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
  if (seenMode !== mode) {
    setSeenMode(mode);
    setTurned(true);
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
        {extra}
      </div>
      {compact ? null : (
        <p className="mm-tmr-summary" aria-live="polite">
          {summaryLine}
        </p>
      )}

      <p className="mm-tmr-order" data-tone={tone}>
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
        <div className="mm-tmr-bed">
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
            {shown.map((b, i) => (
              <li
                key={`${mode}-${i}`}
                className="mm-beat"
                data-tone={b.tone}
                data-lane={backward && hasLink && i === end ? "b" : undefined}
                data-clash={backward && hasLink && i === from ? "early" : undefined}
                data-rises={!backward && arc?.to === i ? "true" : undefined}
                style={{ "--i": i + 1 } as CSSProperties}
              >
                <span className="mm-beat-node" aria-hidden="true" />
                <span className="mm-beat-body">
                  <span className="mm-beat-time">{b.time}</span>
                  <strong className="mm-beat-actor">{b.actor}</strong>
                  <span className="mm-beat-text">{b.action}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
