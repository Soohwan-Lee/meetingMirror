"use client";

import { useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getPresetBriefBundle, getPresetCardSummary } from "@/lib/ledger";
import { ArrowRightIcon, ClockIcon } from "./icons";
import { whoTone } from "./lib";
import { Avatar } from "./primitives";

/*
 * 2×2 asymmetric bento of the four sample meetings (7/5 then 5/7).
 * Each card states what the notes recorded vs. what went missing, and every
 * avatar is a direct "start from this seat" button.
 */

const SPANS = ["7", "5", "5", "7"] as const;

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
    <section className="space-y-5" aria-labelledby="bento-title">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="bento-title" className="mm-t-h2">
          {t("bento.title")}
        </h2>
        <p className="mm-t-sm">{t("bento.sub")}</p>
      </div>
      <ul className="mm-home-bento">
        {cards.map(({ summary, defaultFocus }, i) => {
          const roster = summary.attendees.map((a) => a.name);
          const titleId = `bento-${summary.presetId}`;
          return (
            <li
              key={summary.presetId}
              className="mm-home-card mm-surface mm-surface-lift mm-rise"
              data-span={SPANS[i % SPANS.length]}
              style={{ ["--i" as string]: i }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex min-w-0 flex-wrap items-center gap-3">
                  <span className="mm-t-xs text-ink-2">{summary.situationLabel}</span>
                  <span className="mm-t-ts inline-flex items-center gap-1">
                    <ClockIcon className="h-3 w-3" />
                    {summary.durationLabel}
                  </span>
                </span>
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
                        <Avatar name={a.name} who={whoTone(a.name, roster)} size="sm" />
                      </button>
                    );
                  })}
                </span>
              </div>

              <h3 id={titleId} className="mm-t-h3 !text-[17px]">
                {summary.title}
              </h3>

              <dl className="mm-home-compare">
                <div>
                  <dt className="mm-t-xs">{t("bento.notesSaid")}</dt>
                  <dd className="mm-home-compare-line">{summary.recordedLine}</dd>
                </div>
                <div data-tone="gap">
                  <dt className="flex flex-wrap items-center gap-2">
                    <span className="mm-t-xs text-gap">{t("bento.missing")}</span>
                    <span className="mm-t-xs !text-ink-2">{summary.missingSlotLabel}</span>
                  </dt>
                  <dd className="mm-home-compare-line">{summary.missingLine}</dd>
                </div>
              </dl>

              <div className="mt-auto pt-1">
                <button
                  type="button"
                  className="mm-home-open"
                  onClick={() => onStart(summary.presetId, defaultFocus)}
                  aria-describedby={titleId}
                >
                  {t("bento.open")}
                  <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
