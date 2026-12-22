"use client";

import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { TomorrowDependencyLink, TomorrowStoryboard, TomorrowTrackStep } from "@/lib/continuity";

/*
 * Tomorrow, drawn as two rails on one shared clock.
 *
 * Wide containers get the rails: each person's steps sit at their time, and
 * one link joins the step that was needed to the step that needed it. When
 * the notes leave the order open, that link has to run backwards, and it is
 * the only red on the drawing. Narrow containers get the same three steps
 * stacked down the clock, with the link pointing up or down.
 */

/** Slot positions across the rail, in percent. */
const SLOT_X = [0, 36, 72] as const;
/** SVG rows, in px. */
const RAIL_Y = [10, 74] as const;
const MID_Y = 42;
const H = 84;

/** An open line always runs this way: the second rail's find was needed at the first rail's start. */
const OPEN_LINK: TomorrowDependencyLink = {
  fromRail: 1,
  fromSlot: 1,
  toRail: 0,
  toSlot: 0,
  direction: "backward",
  label: "",
};

function pct(slot: 0 | 1 | 2): string {
  return `${SLOT_X[slot]}%`;
}

/** Out of one rail, along the gap between them, into the other. Left means back in time. */
function Link({ link, tone }: { link: TomorrowDependencyLink; tone: "backward" | "forward" | "ghost" }) {
  const y0 = RAIL_Y[link.fromRail === 0 ? 0 : 1];
  const y1 = RAIL_Y[link.toRail === 0 ? 0 : 1];
  const up = y1 < y0;
  const tip = up ? y1 + 10 : y1 - 10;
  const x0 = pct(link.fromSlot);
  const x1 = pct(link.toSlot);
  return (
    <g className="mm-trk-link" data-tone={tone}>
      <line x1={x0} x2={x0} y1={up ? y0 - 9 : y0 + 9} y2={MID_Y} />
      <line x1={x0} x2={x1} y1={MID_Y} y2={MID_Y} />
      <line x1={x1} x2={x1} y1={MID_Y} y2={up ? tip + 4 : tip - 4} />
      {tone === "ghost" ? null : (
        <svg x={x1} y={up ? tip : tip - 12} overflow="visible" width="1" height="1">
          <path
            className="mm-trk-head"
            d={up ? "M-2 0h4v3h2v3h2v3h2v3h-16v-3h2v-3h2v-3h2z" : "M-2 12h4v-3h2v-3h2v-3h2v-3h-16v3h2v3h2v3h2z"}
          />
        </svg>
      )}
    </g>
  );
}

export function TomorrowTrack({
  storyboard,
  title,
  extra,
  ghost = false,
  showSource = true,
}: {
  storyboard: TomorrowStoryboard;
  title: string;
  /** Sits beside the title (the per-person view switch). */
  extra?: ReactNode;
  /** Keep a faint trace of the link as it ran before the fix. */
  ghost?: boolean;
  showSource?: boolean;
}) {
  const { t } = useLang();
  const { track, beats, mode } = storyboard;
  const link = track.dependencyLink;
  const tone = link.direction;
  // The rail labels are clipped by the engine; the beat at the same time carries the whole sentence.
  const wording = (step: TomorrowTrackStep) => beats.find((b) => b.time === step.time)?.action ?? step.label;
  const from = SLOT_X[link.fromSlot];
  const to = SLOT_X[link.toSlot];
  const describe = [
    storyboard.summaryLine,
    ...beats.map((b) => `${b.time} ${b.actor}: ${b.action}`),
    link.label,
  ].join(" ");

  return (
    <div className="mm-tmr" data-mode={mode} data-direction={tone}>
      <div className="mm-tmr-head">
        <h3 className="mm-tmr-title">{title}</h3>
        {showSource ? <span className="mm-tmr-source">{storyboard.sourceLabel}</span> : null}
        {extra}
      </div>
      <p className="mm-tmr-summary" aria-live="polite">
        {storyboard.summaryLine}
      </p>

      <div className="mm-trk">
        <div className="mm-trk-wide" role="img" aria-label={describe}>
          {track.clockLabels.map((label, i) => (
            <span key={`${label}-${i}`} className="mm-trk-clock" style={{ gridColumn: i + 2 }}>
              {label}
            </span>
          ))}
          {track.rails.slice(0, 2).map((rail, r) => (
            <span key={`actor-${r}`} className="mm-trk-actor" data-rail={r}>
              {rail.actor}
            </span>
          ))}
          {track.rails.slice(0, 2).flatMap((rail, r) =>
            rail.steps.map((step) => (
              <span
                key={`step-${r}-${step.slot}`}
                className="mm-trk-label"
                data-rail={r}
                data-tone={step.tone}
                style={{ gridColumn: step.slot + 2 }}
              >
                {wording(step)}
              </span>
            )),
          )}
          <div className="mm-trk-draw">
            <svg width="100%" height={H} overflow="visible" aria-hidden="true">
              <g transform="translate(9 0)">
                {SLOT_X.map((x) => (
                  <line key={x} className="mm-trk-tick" x1={`${x}%`} x2={`${x}%`} y1={-4} y2={H + 4} />
                ))}
                {RAIL_Y.map((y) => (
                  <line key={y} className="mm-trk-rail" x1="0" x2="97%" y1={y} y2={y} />
                ))}
                {ghost && mode === "repaired" ? <Link link={OPEN_LINK} tone="ghost" /> : null}
                <Link key={tone} link={link} tone={tone} />
                {track.rails.slice(0, 2).flatMap((rail, r) =>
                  rail.steps.map((step) => (
                    <circle
                      key={`dot-${r}-${step.slot}`}
                      className="mm-trk-step"
                      data-tone={step.tone}
                      cx={pct(step.slot)}
                      cy={RAIL_Y[r === 0 ? 0 : 1]}
                      r="8"
                    />
                  )),
                )}
              </g>
            </svg>
            <span
              key={tone}
              className="mm-trk-linklabel"
              data-tone={tone}
              style={{ left: `calc(${(from + to) / 2}% + 9px)` }}
            >
              {link.label}
            </span>
          </div>
        </div>

        <ol className="mm-trk-stack" aria-label={t("tmr.aria")}>
          {beats.map((b, i) => {
            // The link sits between the two beats it joins.
            const joins = i === Math.min(link.fromSlot, link.toSlot);
            return (
              <li key={`${b.time}-${i}`} className="mm-trk-beat" data-tone={b.tone}>
                <span className="mm-trk-beat-time">{b.time}</span>
                <span className="mm-trk-beat-dot" aria-hidden="true" />
                <span className="mm-trk-beat-text">
                  <strong>{b.actor}</strong> {b.action}
                </span>
                {joins ? (
                  <span className="mm-trk-beat-link" data-tone={tone}>
                    <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
                      <path
                        d="M7 2h2v12h-2zM5 4h6v2h-6zM3 6h4v2h-4zM9 6h4v2h-4z"
                        transform={tone === "forward" ? "rotate(180 8 8)" : undefined}
                      />
                    </svg>
                    {link.label}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
