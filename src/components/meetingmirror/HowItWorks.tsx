"use client";

import { useId, useMemo } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { buildDemoModel } from "./demoModel";
import { ProposalText } from "./marks";

/*
 * Home: the whole route as a three-column index. Under each step sits a real
 * scrap of the example it describes: its first two remarks, the guess scale
 * with nothing picked (a filled ring would suggest an answer), and the line it
 * adds. The scraps are decoration; the titles and sentences carry the meaning.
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
      scrap: (
        <span className="mm-how-scale">
          <span className="mm-how-rings">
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
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="mm-t-h2 mm-home-h2">
        {t("how.title")}
      </h2>
      <ol className="mm-how">
        {steps.map(({ title, body, scrap }, i) => (
          <li key={title}>
            <div className="mm-how-head">
              <span className="mm-how-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{title}</h3>
            </div>
            <p>{body}</p>
            <div className="mm-how-scrap" aria-hidden="true">
              {scrap}
            </div>
          </li>
        ))}
      </ol>
      <p className="mm-help mm-how-end">{t("how.end")}</p>
    </section>
  );
}
