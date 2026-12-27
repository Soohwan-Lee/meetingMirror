"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { buildPresetTurns } from "./demoModel";
import { StatusDot } from "./DotMap";
import { Avatar } from "./primitives";

/*
 * Four everyday meetings as a ruled list. Each row shows the line its notes
 * kept and the condition they left out. The whole row starts the meeting;
 * each initial starts it from that person's place.
 * `plain` (study sessions) states the same facts with no conflict colour.
 */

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
    <section aria-labelledby="bento-title">
      <h2 id="bento-title" className="mm-t-h2 mm-home-h2">
        {plain ? t("bento.title") : t("bento.spot")}
      </h2>
      <ul className="mm-bento">
        {cards.map(({ summary, defaultFocus, turns }) => {
          const titleId = `bento-${summary.presetId}`;
          return (
            <li key={summary.presetId} className="mm-bento-card" data-plain={plain ? "true" : undefined}>
              <span className="mm-bento-time">{summary.durationLabel}</span>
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
