"use client";

import { useId, useMemo, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { buildDemoModel } from "./demoModel";
import { LockIcon, UsersIcon } from "./icons";
import { ProposalText } from "./marks";
import { Button, RoomScale, roomPickKey, Switch, type RoomPick } from "./primitives";
import { TomorrowTrack } from "./TomorrowTrack";

/*
 * Home: the split object. One rounded sheet cut in two by the seam, both
 * views live at once.
 *   Group half     daylight. What the notes say, tomorrow morning as written,
 *                  and one switch that writes the missing conditions in.
 *   Personal half  obsidian, ink only. One hunch about the team beside what
 *                  the sample team answered, and what that says.
 *
 * The hunch is local state and nothing else. It never reaches the session,
 * sessionStorage, a team code or the study record.
 */

export function ShowcaseWindow({
  presetId,
  focus,
  onTryRead,
}: {
  presetId: string;
  focus?: string;
  /** Opens the guess step on this example. */
  onTryRead: () => void;
}) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const switchId = useId();
  const hintId = useId();
  const askId = useId();

  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [state, setState] = useState<{ key: string; filled: boolean; pick: RoomPick | null }>({
    key: demoKey,
    filled: false,
    pick: null,
  });
  // A new language restarts the demo: the line as it was recorded, and no hunch.
  const live = state.key === demoKey;
  const filled = live && state.filled;
  const pick = live ? state.pick : null;

  const model = useMemo(() => buildDemoModel(presetId, lang, focus), [presetId, lang, focus]);
  if (!model) return null;
  const { storyboard } = filled && model.after ? model.after : model.before;
  const added = model.after?.addedLines ?? [];
  const [first, second] = storyboard.beats;
  const pickKey = roomPickKey(pick);
  // Only true when the hunch was "same" and the sample team's first steps differed.
  const learned = pick?.belief === "same" && model.sampleSplit;

  function toggle(next: boolean) {
    recordXrayDemoToggled();
    setState({ key: demoKey, filled: next, pick });
  }

  return (
    <>
      <div className="mm-so-half" data-half="group" data-fixed={filled ? "true" : undefined}>
        <div className="mm-so-card" role="group" aria-label={t("showcase.aria")}>
          <p className="mm-so-tag">
            <UsersIcon className="h-4 w-4" />
            <span>{t("lens.group")}</span>
            <span className="mm-so-tag-note">{t("lens.groupSub")}</span>
          </p>
          <h2 className="mm-so-label">{t("showcase.noted")}</h2>
          <p className="mm-so-line">{model.recordedLine}</p>
          {added.length > 0 ? (
            <div className="mm-show-add" data-open={filled ? "true" : undefined} aria-hidden={!filled}>
              <ul>
                {added.map((line) => (
                  <li key={line}>
                    <span className="mm-add-mark" aria-hidden="true">
                      +
                    </span>
                    <span>
                      <ProposalText line={line} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mm-so-track">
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
            <div className="mm-so-foot">
              <div className="min-w-0">
                <p id={switchId} className="mm-so-try">
                  {t("showcase.switch")}
                </p>
                <p id={hintId} className="mm-help" aria-live="polite">
                  {filled ? t("showcase.hintOn", { n: added.length }) : t("showcase.hintOff")}
                </p>
              </div>
              <Switch checked={filled} onChange={toggle} labelledBy={switchId} describedBy={hintId} />
            </div>
          ) : null}
        </div>
      </div>

      <div className="mm-so-half" data-half="personal" data-surface="obsidian" data-ink="plain">
        <div className="mm-so-card" role="group" aria-label={t("showcase.pAria")}>
          <p className="mm-so-tag">
            <LockIcon className="h-4 w-4" />
            <span>{t("lens.personal")}</span>
            <span className="mm-so-tag-note">{t("showcase.pNote")}</span>
          </p>
          <p id={askId} className="mm-so-ask">
            {t("room.q")}
          </p>
          <RoomScale value={pick} onChange={(next) => setState({ key: demoKey, filled, pick: next })} labelledBy={askId} />

          {/* Mine beside the team's, as two facing tiles in one recess. */}
          <dl className="mm-so-pair" aria-live="polite">
            <div>
              <dt>{t("showcase.pMine")}</dt>
              <dd>
                {pickKey ? (
                  t(pickKey)
                ) : (
                  <span className="mm-so-bars" aria-hidden="true">
                    <i />
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{t("showcase.pTeam")}</dt>
              <dd>
                {pick ? (
                  model.sampleSplit ? (
                    t("showcase.pSplit")
                  ) : (
                    t("showcase.pSame")
                  )
                ) : (
                  <span className="mm-so-bars" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </dd>
            </div>
          </dl>

          {pick ? (
            <div className="mm-so-after">
              {learned ? <p className="mm-so-learn">{t("showcase.pLearn")}</p> : null}
              <div className="mm-so-say">
                <p>{t("showcase.pNext")}</p>
                <p>&ldquo;{t("showcase.pPhrase")}&rdquo;</p>
              </div>
              <Button variant="secondary" size="sm" orb onClick={onTryRead}>
                {t("showcase.pCta")}
              </Button>
            </div>
          ) : (
            <p className="mm-help mm-so-first">{t("personal.gPickFirst")}</p>
          )}
        </div>
      </div>
    </>
  );
}
