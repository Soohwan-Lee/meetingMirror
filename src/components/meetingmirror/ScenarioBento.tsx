"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { Avatar } from "./primitives";
import { Cells, Wrote } from "./marks";

/*
 * The scenario index: one white sheet, four ruled rows. Each row is the
 * sentence the notes recorded, with the empty spot still in it. Pointing at
 * a row writes the missing item in; touch screens show it already written.
 * Every seat initial is a direct "start from this seat" button.
 * `plain` (study sessions) states the same facts in ink, with no marks.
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
      })),
    [lang],
  );

  return (
    <section aria-labelledby="bento-title">
      <h2 id="bento-title" className="mm-t-h2">
        {plain ? t("bento.title") : t("bento.spot")}
      </h2>
      <ul className="mm-home-index mm-surface">
        {cards.map(({ summary, defaultFocus }) => {
          const titleId = `bento-${summary.presetId}`;
          return (
            <li key={summary.presetId} className="mm-home-row">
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
                  {plain ? null : (
                    <>
                      {" "}
                      <span className="mm-home-slot">
                        <Cells n={5} label={summary.missingSlotLabel} />
                        <span className="mm-home-slot-ink" aria-hidden="true">
                          <Wrote>{summary.missingSlotLabel}</Wrote>
                        </span>
                      </span>
                    </>
                  )}
                </button>
                {plain ? (
                  <p className="mm-t-sm">
                    {t("bento.missing")}: {summary.missingSlotLabel}. {summary.missingLine}
                  </p>
                ) : null}
              </div>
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
