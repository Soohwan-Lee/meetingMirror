"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary, type MeetingDotMap, type TurnDotState } from "@/lib/ledger";
import { buildPresetTurns } from "./demoModel";
import { StatusDot } from "./DotMap";
import { ArrowRightIcon } from "./icons";
import { Avatar } from "./primitives";

/*
 * Four everyday meetings as a small gallery. Each card shows the line its
 * notes kept, the condition they left out, and the meeting's fingerprint: one
 * tick per remark, taller and rose where a remark is tied to a missing
 * condition. The whole card starts the meeting; each initial starts it from
 * that person's place.
 * `plain` (study sessions) states the same facts with no fingerprint and no
 * conflict colour.
 */

/** One tick per remark, in the order they were said. Decorative: the count beside it says the same. */
function Fingerprint({ map }: { map: MeetingDotMap }) {
  const states: TurnDotState[] = Array.from({ length: map.totalTurns }, () => "passed");
  for (const group of map.groups) {
    for (const dot of group.dots) {
      if (dot.turnIndex >= 0 && dot.turnIndex < states.length) states[dot.turnIndex] = dot.state;
    }
  }
  return (
    <span className="mm-print" aria-hidden="true">
      {states.map((state, i) => (
        <i key={i} data-state={state} />
      ))}
    </span>
  );
}

export function ScenarioBento({
  onStart,
  plain = false,
}: {
  onStart: (presetId: string, seat: string) => void;
  plain?: boolean;
}) {
  const { t, lang } = useLang();
  const cards = useMemo(
    () =>
      TRANSCRIPT_PRESETS.map((preset) => ({
        summary: getPresetCardSummary(preset.id, lang),
        defaultFocus: getPresetBriefBundle(preset.id, lang).defaultFocus,
        turns: plain ? null : buildPresetTurns(preset.id, lang),
      })),
    [lang, plain],
  );

  return (
    <section className="mm-bento-sec" aria-labelledby="bento-title">
      <h2 id="bento-title" className="mm-home-h2">
        {plain ? t("bento.title") : t("bento.spot")}
      </h2>
      <ul className="mm-bento" data-plain={plain ? "true" : undefined}>
        {cards.map(({ summary, defaultFocus, turns }) => {
          const titleId = `bento-${summary.presetId}`;
          return (
            <li key={summary.presetId} className="mm-bento-card" data-plain={plain ? "true" : undefined}>
              <div className="mm-bento-top">
                <span className="mm-bento-time">{summary.durationLabel}</span>
                <span className="mm-bento-seats" role="group" aria-labelledby={titleId}>
                  {summary.attendees.map((a) => {
                    const label = a.roleTag?.trim()
                      ? t("bento.startAs", { name: a.name, role: a.roleTag })
                      : t("home.startAsPlain", { name: a.name });
                    return (
                      <button
                        key={a.name}
                        type="button"
                        className="mm-bento-seat"
                        aria-label={label}
                        title={label}
                        onClick={() => onStart(summary.presetId, a.name)}
                      >
                        <Avatar name={a.name} />
                      </button>
                    );
                  })}
                </span>
              </div>
              <div className="mm-bento-main">
                <button
                  type="button"
                  className="mm-bento-open"
                  onClick={() => onStart(summary.presetId, defaultFocus)}
                  aria-describedby={titleId}
                >
                  {summary.recordedLine}
                </button>
                <h3 id={titleId} className="mm-bento-title">
                  {summary.title}
                </h3>
              </div>
              {turns ? <Fingerprint map={turns} /> : null}
              <div className="mm-bento-foot">
                <div className="mm-bento-facts">
                  <p className="mm-bento-missing">
                    <StatusDot tone="open" />
                    <span>
                      {t("bento.missing")}: {summary.missingSlotLabel}
                    </span>
                  </p>
                  <p className="mm-bento-count">
                    {turns ? t("bento.count", { n: turns.totalTurns, open: summary.gapCount }) : summary.missingLine}
                  </p>
                </div>
                <span className="mm-bento-go" aria-hidden="true">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
