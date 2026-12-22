"use client";

import { useId, useMemo, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { TurnDotItem } from "@/lib/ledger";
import { DotRow, TurnDot } from "./DotMap";
import { buildDemoModel } from "./demoModel";
import { Switch } from "./primitives";
import { TomorrowTrack } from "./TomorrowTrack";

/*
 * Home: one whole meeting as dots, straight on the plate, over the three
 * lines its notes kept. Below it, tomorrow morning as those notes would run
 * it. One switch fills in the first line: its fallen dots rise into their
 * sockets and the backward link turns around.
 */

export function ShowcaseWindow({ presetId, focus }: { presetId: string; focus?: string }) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const switchId = useId();
  const hintId = useId();

  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [state, setState] = useState<{ key: string; filled: boolean }>({ key: demoKey, filled: false });
  const [peek, setPeek] = useState<{ rowId: string; dot: TurnDotItem } | null>(null);
  const [pinned, setPinned] = useState<Record<string, string>>({});
  // A new language restarts the demo on the line as it was recorded.
  const filled = state.key === demoKey && state.filled;

  const model = useMemo(() => buildDemoModel(presetId, lang, focus), [presetId, lang, focus]);
  if (!model) return null;
  const shown = filled && model.after ? model.after : model.before;
  const { dots, storyboard } = shown;

  function toggle(next: boolean) {
    recordXrayDemoToggled();
    setState({ key: demoKey, filled: next });
  }

  return (
    <figure className="mm-home-showcase" aria-label={t("showcase.aria")} data-fixed={filled ? "true" : undefined}>
      <div className="mm-home-strip-head">
        <p>{t("showcase.caption", { n: dots.totalTurns, lines: dots.groups.length })}</p>
        <ul className="mm-legend">
          <li>
            <TurnDot state="kept" /> {t("dot.kept")} <b>{dots.keptCount}</b>
          </li>
          <li>
            <TurnDot state="passed" /> {t("dot.passed")} <b>{dots.passedCount}</b>
          </li>
          {dots.waitingCount > 0 ? (
            <li>
              <TurnDot state="waiting" /> {t("dot.waiting")} <b>{dots.waitingCount}</b>
            </li>
          ) : null}
          <li>
            <TurnDot state="dropped" fall={false} /> {t("dot.dropped")} <b>{dots.droppedCount}</b>
          </li>
        </ul>
      </div>

      <ol
        className="mm-home-strip"
        style={{ ["--cols" as string]: dots.groups.map((g) => `${g.dots.length}fr`).join(" ") }}
      >
        {dots.groups.map((group) => {
          const pick =
            (peek?.rowId === group.rowId ? group.dots.find((d) => d.turnId === peek.dot.turnId) : undefined) ??
            group.dots.find((d) => d.turnId === pinned[group.rowId]) ??
            group.dots.find((d) => d.state === "dropped") ??
            group.dots.find((d) => d.state === "waiting");
          return (
            <li key={group.rowId} className="mm-home-group">
              <DotRow
                dots={group.dots}
                total={dots.totalTurns}
                label={t("dot.groupAria", { n: group.order })}
                activeTurnId={peek?.dot.turnId ?? pinned[group.rowId] ?? null}
                onPick={(dot) => setPinned((cur) => ({ ...cur, [group.rowId]: dot.turnId }))}
                onPeek={(dot) => setPeek(dot ? { rowId: group.rowId, dot } : null)}
              />
              <p className="mm-home-callout" data-state={pick?.state}>
                {pick ? (
                  <>
                    <span className="mm-t-ts">{pick.timestamp}</span> {pick.label ?? pick.excerpt}
                  </>
                ) : null}
              </p>
              <p className="mm-home-recorded">
                <span className="mm-bit" aria-hidden="true">
                  {String(group.order).padStart(2, "0")}
                </span>
                {group.recordedLine}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mm-home-next mm-surface">
        <TomorrowTrack
          storyboard={storyboard}
          title={filled ? t("gap.tomorrowIfFixed") : t("gap.tomorrowIfLeft")}
          ghost={filled}
          showSource={false}
        />
        {model.after ? (
          <div className="mm-home-switch">
            <Switch
              className="mm-home-try"
              checked={filled}
              onChange={toggle}
              labelledBy={switchId}
              describedBy={hintId}
            />
            <p id={switchId} className="mm-label">
              {t("showcase.switch")}
            </p>
            <p id={hintId} className="mm-help" aria-live="polite">
              {filled ? t("showcase.hintOn") : t("showcase.hintOff")}
            </p>
          </div>
        ) : null}
      </div>
    </figure>
  );
}
