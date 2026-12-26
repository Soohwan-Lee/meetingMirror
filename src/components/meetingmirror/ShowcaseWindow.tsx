"use client";

import { useId, useMemo, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { buildDemoModel } from "./demoModel";
import { LockIcon } from "./icons";
import { ProposalText } from "./marks";
import { Button, LensTabs, Switch } from "./primitives";
import { TomorrowTrack } from "./TomorrowTrack";

/*
 * Home: the whole idea on one card, seen through its two views.
 *   Group View     what the notes say, tomorrow morning as written, and one
 *                  switch that writes the missing conditions in.
 *   Personal View  one hunch about the team beside what the sample team
 *                  answered, on ink-only paper.
 */

export function ShowcaseWindow({
  presetId,
  focus,
  onTryRead,
}: {
  presetId: string;
  focus?: string;
  /** Opens the read check on this example. */
  onTryRead: () => void;
}) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const switchId = useId();
  const hintId = useId();
  const lensId = useId();
  const [lens, setLens] = useState<"group" | "personal">("group");

  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [state, setState] = useState<{ key: string; filled: boolean }>({ key: demoKey, filled: false });
  // A new language restarts the demo on the line as it was recorded.
  const filled = state.key === demoKey && state.filled;

  const model = useMemo(() => buildDemoModel(presetId, lang, focus), [presetId, lang, focus]);
  if (!model) return null;
  const shown = filled && model.after ? model.after : model.before;
  const { dots, storyboard } = shown;
  const added = model.after?.addedLines ?? [];
  const [first, second] = storyboard.beats;

  function toggle(next: boolean) {
    recordXrayDemoToggled();
    setState({ key: demoKey, filled: next });
  }

  const panel = (v: "group" | "personal") => ({
    role: "tabpanel" as const,
    id: `${lensId}-panel-${v}`,
    "aria-labelledby": `${lensId}-tab-${v}`,
    "data-off": lens === v ? undefined : "true",
  });

  return (
    <figure className="mm-show" aria-label={t("showcase.aria")} data-fixed={filled ? "true" : undefined}>
      <LensTabs className="mm-show-lens-tabs" value={lens} onChange={setLens} idBase={lensId} />
      <div className="mm-show-panels">
        <div {...panel("group")}>
          <div className="mm-show-zone">
            <div className="mm-show-head">
              <h2 className="mm-show-label">{t("showcase.noted")}</h2>
              <span className="mm-show-badge">
                {t("showcase.badge", {
                  n: dots.totalTurns,
                  lines: dots.groups.length,
                  open: filled ? model.openCount - added.length : model.openCount,
                })}
              </span>
            </div>
            <p className="mm-show-line">{model.recordedLine}</p>
            {added.length > 0 ? (
              <div className="mm-show-add" data-open={filled ? "true" : undefined} aria-hidden={!filled}>
                <ul>
                  {added.map((line) => (
                    <li key={line}>
                      <ProposalText line={line} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="mm-show-zone">
            <TomorrowTrack
              compact
              storyboard={storyboard}
              title={filled ? t("gap.tomorrowIfFixed") : t("gap.tomorrowIfLeft")}
              note={
                filled
                  ? t("showcase.aligned")
                  : first && second
                    ? t("showcase.split", { early: first.time, late: second.time })
                    : undefined
              }
            />
          </div>

          {model.after ? (
            <div className="mm-show-foot">
              <div className="min-w-0">
                <p id={switchId} className="mm-show-try">
                  {t("showcase.switch")}
                </p>
                <p id={hintId} className="mm-help" aria-live="polite">
                  {filled ? t("showcase.hintOn", { n: added.length }) : t("showcase.hintOff")}
                </p>
              </div>
              <Switch
                className="mm-show-switch"
                checked={filled}
                onChange={toggle}
                labelledBy={switchId}
                describedBy={hintId}
              />
            </div>
          ) : null}
        </div>

        <div {...panel("personal")} data-ink="plain">
          <div className="mm-show-mine" role="group" aria-label={t("showcase.pAria")}>
            <p className="mm-show-mine-head">
              <span>
                <LockIcon className="h-4 w-4" />
                {t("showcase.pNote")}
              </span>
              <span className="mm-pill">{t("showcase.pTag")}</span>
            </p>
            <p className="mm-show-line !mt-0">{model.recordedLine}</p>
            <dl className="mm-show-pair">
              <div>
                <dt>{t("showcase.pMine")}</dt>
                <dd>{t("room.same90")}</dd>
              </div>
              <div>
                <dt>{t("showcase.pTeam")}</dt>
                <dd>{model.sampleSplit ? t("showcase.pSplit") : t("showcase.pSame")}</dd>
              </div>
            </dl>
            <div className="mm-show-say">
              <p>{t("showcase.pNext")}</p>
              <p>&ldquo;{t("showcase.pPhrase")}&rdquo;</p>
            </div>
            <Button variant="secondary" onClick={onTryRead}>
              {t("showcase.pCta")}
            </Button>
          </div>
        </div>
      </div>
    </figure>
  );
}
