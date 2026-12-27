"use client";

import { useId, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import { ArrowRightIcon, LockIcon, UsersIcon } from "./icons";

/*
 * Home: the whole route in three steps, each with a small drawing of the
 * screen it leads to. Nothing to click and nothing moves. The drawings are
 * decoration; the titles and sentences carry the meaning.
 */

/** A conversation becomes a page of notes. */
function AddPicture() {
  return (
    <>
      <span className="mm-how-chat">
        <span />
        <span />
      </span>
      <ArrowRightIcon className="h-4 w-4" />
      <span className="mm-how-sheet">
        <span />
        <span />
        <span />
      </span>
    </>
  );
}

/** Three choices, the middle one picked. */
function GuessPicture() {
  return (
    <span className="mm-how-options">
      <span />
      <span data-on="true" />
      <span />
    </span>
  );
}

/** The shared side and the private side. */
function CheckPicture() {
  const { t } = useLang();
  return (
    <span className="mm-how-tiles">
      <span>
        <UsersIcon className="h-4 w-4" />
        {t("lens.groupSub")}
      </span>
      <span>
        <LockIcon className="h-4 w-4" />
        {t("lens.personalSub")}
      </span>
    </span>
  );
}

const STEPS: Array<{ title: MessageKey; body: MessageKey; picture: () => ReactNode }> = [
  { title: "how.s1", body: "how.s1Body", picture: AddPicture },
  { title: "how.s2", body: "how.s2Body", picture: GuessPicture },
  { title: "how.s3", body: "how.s3Body", picture: CheckPicture },
];

export function HowItWorks() {
  const { t } = useLang();
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="mm-t-h2">
        {t("how.title")}
      </h2>
      <ol className="mm-card mm-how">
        {STEPS.map(({ title, body, picture: Picture }, i) => (
          <li key={title} className="mm-how-step">
            <div className="mm-how-head">
              <span className="mm-how-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{t(title)}</h3>
            </div>
            <p>{t(body)}</p>
            <div className="mm-how-picture" aria-hidden="true">
              <Picture />
            </div>
          </li>
        ))}
      </ol>
      <p className="mm-help mm-how-end">{t("how.end")}</p>
    </section>
  );
}
