"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TomorrowStoryboard } from "@/lib/continuity";
import { ArrowRightIcon, CheckIcon, ReturnIcon } from "./icons";

/*
 * The Tomorrow Sequence Rail: tomorrow morning on one line, each stop at its
 * clock, and one sentence that says whether that order works.
 *
 *   split      rose     a later stop holds something an earlier one needed,
 *                       so a return runs back over the rail between the clocks
 *   expected   amber    dashed: lines up on paper, the team hasn't looked yet
 *   self       neutral  dashed, square stops: one person marked it done
 *   verified   emerald  solid: the team rechecked it
 *
 * The colour belongs to the order, never to a person.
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
  /** Replaces the sentence above the rail. */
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

  // The rail redraws only when this line changes in place, never on first paint,
  // and clears once settled so resizing the container never replays the draw.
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
  // The return remembers where it ran, so it can fold away once the order is fixed.
  const end = Math.min(shown.length - 1, to);
  const [arc, setArc] = useState<{ from: number; to: number } | null>(backward ? { from, to: end } : null);
  if (backward && (arc?.from !== from || arc.to !== end)) setArc({ from, to: end });

  return (
    <div className="mm-tmr" data-mode={mode} data-direction={link.direction} data-tone={tone}>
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
              {backward ? <ReturnIcon className="h-4 w-4" /> : <ArrowRightIcon className="h-4 w-4" />}
              <span>{(backward ? early : late)?.time}</span>
            </span>
            <span>{link.label}</span>
          </>
        )}
      </p>

      <div className="mm-tmr-frame">
        <ol
          className="mm-seq"
          data-tone={tone}
          data-turned={turned ? "true" : undefined}
          style={{ "--n": shown.length } as CSSProperties}
          aria-label={t("tmr.aria")}
        >
          <li key={`rail-${mode}`} className="mm-seq-rail" aria-hidden="true">
            <svg className="mm-seq-rail-h" width="100%" height="4" aria-hidden="true">
              <line
                x1="0"
                y1="1.5"
                x2="100%"
                y2="1.5"
                stroke="currentColor"
                strokeWidth={tone === "verified" ? 1.5 : 1}
                strokeDasharray={tone === "expected" || tone === "self" ? "5 4" : undefined}
              />
            </svg>
            <svg className="mm-seq-rail-v" width="4" height="100%" aria-hidden="true">
              <line
                x1="1.5"
                y1="0"
                x2="1.5"
                y2="100%"
                stroke="currentColor"
                strokeWidth={tone === "verified" ? 1.5 : 1}
                strokeDasharray={tone === "expected" || tone === "self" ? "5 4" : undefined}
              />
            </svg>
          </li>
          {arc && arc.to > arc.from ? (
            <li
              className="mm-seq-return"
              aria-hidden="true"
              data-on={backward ? "true" : undefined}
              style={{ "--a": arc.from + 1, "--b": arc.to + 1 } as CSSProperties}
            >
              <svg
                viewBox="0 0 9 6"
                width="9"
                height="6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m1 1 3.5 3.5L8 1" />
              </svg>
            </li>
          ) : null}
          {/* Keyed by mode: the stops replay while the rail and the return stay mounted. */}
          {shown.map((b, i) => (
            <li
              key={`${mode}-${i}`}
              className="mm-beat"
              data-tone={b.tone}
              style={{ "--i": i + 1 } as CSSProperties}
            >
              <span className="mm-beat-node" aria-hidden="true" />
              <span className="mm-beat-time">{b.time}</span>
              <strong className="mm-beat-actor">{b.actor}</strong>
              <span className="mm-beat-text">{b.action}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
