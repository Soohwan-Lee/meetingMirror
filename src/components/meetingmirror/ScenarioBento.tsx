"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { buildPresetDots } from "./demoModel";
import { DotRow } from "./DotMap";
import { Avatar } from "./primitives";

/*
 * The scenario index: one sheet, four ruled rows. Each row shows that
 * meeting's own dots and the first line its notes recorded. Every seat
 * initial starts the same meeting from that person's place.
 * `plain` (study sessions) states the same facts with no dots and no signal.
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
        map: plain ? null : buildPresetDots(preset.id, lang),
      })),
    [lang, plain],
  );

  return (
    <section aria-labelledby="bento-title">
      <h2 id="bento-title" className="mm-t-h2">
        {plain ? t("bento.title") : t("bento.spot")}
      </h2>
      <ul className="mm-home-index mm-surface">
        {cards.map(({ summary, defaultFocus, map }) => {
          const titleId = `bento-${summary.presetId}`;
          return (
            <li key={summary.presetId} className="mm-home-row" data-plain={plain ? "true" : undefined}>
              <div className="mm-home-row-main">
                <h3 id={titleId} className="mm-home-row-title">
                  <span>{summary.title}</span>
                  {plain ? <span className="mm-home-row-time">{summary.situationLabel}</span> : null}
                  <span className="mm-home-row-time">{summary.durationLabel}</span>
                </h3>
                <button
                  type="button"
                  className="mm-home-open"
                  onClick={() => onStart(summary.presetId, defaultFocus)}
                  aria-describedby={titleId}
                >
                  {summary.recordedLine}
                </button>
                {plain ? (
                  <p className="mm-t-sm">
                    {t("bento.missing")}: {summary.missingSlotLabel}. {summary.missingLine}
                  </p>
                ) : null}
              </div>
              {map ? (
                <div className="mm-home-row-dots">
                  <span aria-hidden="true" className="mm-home-row-groups">
                    {map.groups.map((g) => (
                      <DotRow key={g.rowId} dots={g.dots} total={map.totalTurns} label="" />
                    ))}
                  </span>
                  <p className="mm-count">{t("bento.dots", { n: map.totalTurns, open: map.droppedCount })}</p>
                </div>
              ) : null}
              <span className="mm-home-seats" role="group" aria-labelledby={titleId}>
                {summary.attendees.map((a) => {
                  const label = a.roleTag?.trim()
                    ? t("bento.startAs", { name: a.name, role: a.roleTag })
                    : t("home.startAsPlain", { name: a.name });
                  return (
                    <button
                      key={a.name}
                      type="button"
                      className="mm-home-seat"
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
