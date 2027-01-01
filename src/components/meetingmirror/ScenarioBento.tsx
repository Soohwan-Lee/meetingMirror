"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { StatusDot } from "./DotMap";
import { ArrowRightIcon } from "./icons";
import { Avatar } from "./primitives";

/*
 * Study sessions: four everyday meetings. Each card shows the line its notes
 * kept and the condition they left out, with no conflict colour. The whole card
 * starts the meeting; each initial starts it from that person's place.
 */

export function ScenarioBento({ onStart }: { onStart: (presetId: string, seat: string) => void }) {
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
    <section className="mm-bento-sec" aria-labelledby="bento-title">
      <h2 id="bento-title" className="mm-home-h2">
        {t("bento.title")}
      </h2>
      <ul className="mm-bento" data-plain="true">
        {cards.map(({ summary, defaultFocus }) => {
          const titleId = `bento-${summary.presetId}`;
          return (
            <li key={summary.presetId} className="mm-bento-card" data-plain="true">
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
              <div className="mm-bento-foot">
                <div className="mm-bento-facts">
                  <p className="mm-bento-missing">
                    <StatusDot tone="open" />
                    <span>
                      {t("bento.missing")}: {summary.missingSlotLabel}
                    </span>
                  </p>
                  <p className="mm-bento-count">
                    {summary.missingLine}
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
