"use client";

import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TomorrowStoryboard } from "@/lib/continuity";
import { AlertTriangleIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "./icons";

/*
 * Tomorrow morning as a few cards in clock order, and one banner that says
 * whether that order works.
 *
 *   split      rose     something found later was needed earlier
 *   expected   amber    the order lines up on paper, the team hasn't looked yet
 *   verified   emerald  the team rechecked it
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
  /** Replaces the banner's wording. */
  note?: string;
}) {
  const { t } = useLang();
  const { beats, mode, track, summaryLine, sourceLabel, verificationStage } = storyboard;
  const link = track.dependencyLink;
  const direction = link.direction;
  const tone = direction === "backward" ? "split" : verificationStage === "recheck-verified" ? "verified" : "expected";
  const early = beats[Math.min(link.fromSlot, link.toSlot)];
  const late = beats[Math.max(link.fromSlot, link.toSlot)];
  const shown = compact ? [beats[0], mode === "repaired" ? beats[beats.length - 1] : beats[1]].filter(Boolean) : beats;

  return (
    <div className="mm-tmr" data-mode={mode} data-direction={direction} data-tone={tone}>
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

      <div className="mm-tmr-frame">
        <ol key={mode} className="mm-tmr-beats" data-count={shown.length} aria-label={t("tmr.aria")}>
          {shown.map((b, i) => (
            <li key={`${b.time}-${i}`} className="mm-beat" data-tone={b.tone}>
              <span className="mm-beat-time">{b.time}</span>
              <strong className="mm-beat-actor">{b.actor}</strong>
              <span className="mm-beat-text">{b.action}</span>
            </li>
          ))}
        </ol>
      </div>

      <p key={`${tone}-order`} className="mm-tmr-order" data-tone={tone}>
        {note ? (
          <>
            {tone === "split" ? <AlertTriangleIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
            <span>{note}</span>
          </>
        ) : (
          <>
            <span className="mm-tmr-order-times" aria-hidden="true">
              <span>{early?.time}</span>
              {direction === "backward" ? <ArrowLeftIcon className="h-4 w-4" /> : <ArrowRightIcon className="h-4 w-4" />}
              <span>{late?.time}</span>
            </span>
            <span>{link.label}</span>
          </>
        )}
      </p>
    </div>
  );
}
