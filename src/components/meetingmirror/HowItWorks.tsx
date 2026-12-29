"use client";

import { useId, useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { buildDemoModel } from "./demoModel";
import { ProposalText } from "./marks";

/*
 * Home: the whole route as three stations on one sheet, joined by one rail.
 * Under each station sits a real scrap of the example it describes: its first
 * two remarks, the guess scale with nothing picked (a filled key would suggest
 * an answer), and the line it adds. The middle scrap sits on obsidian, because
 * that step is the private one. In sight, a title and its scrap say enough; the
 * full sentence stays for screen readers, who can't see the scrap.
 */

export function HowItWorks({ presetId, focus }: { presetId: string; focus?: string }) {
  const { t, lang } = useLang();
  const titleId = useId();
  const model = useMemo(() => buildDemoModel(presetId, lang, focus), [presetId, lang, focus]);
  const added = model?.after?.addedLines[0];

  const steps = [
    {
      title: t("how.s1"),
      body: t("how.s1Body"),
      scrap: (
        <span className="mm-how-said">
          {model?.openingTurns.map((turn) => (
            <span key={turn.id}>
              <span className="mm-t-ts">{turn.timestamp}</span>
              <span>
                {turn.speaker}: {turn.text}
              </span>
            </span>
          ))}
        </span>
      ),
    },
    {
      title: t("how.s2"),
      body: t("how.s2Body"),
      private: true,
      scrap: (
        <span className="mm-how-scale">
          <span className="mm-how-keys">
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="mm-how-ends">
            <span>{t("room.same90")}</span>
            <span>{t("room.different90")}</span>
          </span>
        </span>
      ),
    },
    {
      title: t("how.s3"),
      body: t("how.s3Body"),
      scrap: added ? (
        <span className="mm-how-added">
          <span className="mm-add-mark">+</span>
          <span>
            <ProposalText line={added} />
          </span>
        </span>
      ) : null,
    },
  ];

  return (
    <section className="mm-how-sec" aria-labelledby={titleId}>
      <h2 id={titleId} className="mm-home-h2">
        {t("how.title")}
      </h2>
      <ol className="mm-how">
        {steps.map(({ title, body, scrap, private: mine }, i) => (
          <li key={title} data-private={mine ? "true" : undefined}>
            <span className="mm-how-num" aria-hidden="true">
              {i + 1}
            </span>
            <h3>{title}</h3>
            <p className="sr-only">{body}</p>
            <div className="mm-how-scrap" aria-hidden="true" data-surface={mine ? "obsidian" : undefined}>
              {scrap}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
