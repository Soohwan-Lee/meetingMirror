"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import type { ComparisonBasis, PersonalCalibrationCard } from "@/lib/personal";
import { CheckIcon, LockIcon } from "./icons";
import { Button, RoomScale, roomPickKey, type RoomPick } from "./primitives";

/*
 * Personal View: my read next to what can be compared, one decision at a
 * time. Ink only, no names, and nothing is shown before I have a read.
 * General mode numbers the three sections, can compare against labelled sample
 * answers (never scored) and ends on the way back to the shared notes. Study
 * mode keeps its own wording and layout.
 */

const TITLE_KEY: Record<ComparisonBasis, MessageKey> = {
  "observed-team": "personal.compareTeam",
  transcript: "personal.compareTalk",
  "sample-simulation": "personal.compareSample",
  none: "personal.compareNone",
};

const G_TITLE_KEY: Record<ComparisonBasis, MessageKey> = {
  "observed-team": "personal.gCompareTeam",
  transcript: "personal.gCompareTalk",
  "sample-simulation": "personal.gCompareSample",
  none: "personal.gCompareNone",
};

const OTHER_KEY: Record<ComparisonBasis, MessageKey> = {
  "observed-team": "personal.bTeam",
  transcript: "personal.bTalk",
  "sample-simulation": "personal.bSample",
  none: "personal.bNone",
};

function outcomeKey({ outcome, basis, teamState }: PersonalCalibrationCard): MessageKey {
  if (outcome === "unpredicted") return "personal.oNone";
  if (basis === "none") return "personal.oUnseen";
  if (outcome === "unsure") return "personal.oUnsure";
  // Without team answers the read was neither right nor wrong.
  if (basis === "transcript") return teamState === "split" ? "personal.oTalk" : "personal.oUnseen";
  if (outcome === "unobservable") return "personal.oUnseen";
  if (outcome === "blind-spot") return "personal.oBlind";
  if (outcome === "over-cautious") return "personal.oOver";
  return "personal.oAsRead";
}

/** Sample answers say how the sample team split, never whether the read was right. */
function sampleHeadlineKey({ basis, teamState }: PersonalCalibrationCard): MessageKey | null {
  if (basis !== "sample-simulation") return null;
  return teamState === "split"
    ? "personal.gSampleSplit"
    : teamState === "aligned"
      ? "personal.gSampleSame"
      : null;
}

function mostUseful(cards: PersonalCalibrationCard[]): string | null {
  const card =
    cards.find((c) => c.outcome === "blind-spot" && c.basis === "observed-team") ??
    cards.find((c) => c.outcome === "blind-spot") ??
    // The transcript can show an open condition, though not whether the read was right.
    cards.find((c) => c.basis === "transcript" && c.teamState === "split" && c.myExpectation?.belief === "same") ??
    cards.find((c) => c.outcome === "unpredicted") ??
    cards[0];
  return card?.rowId ?? null;
}

export function PersonalMirrorView({
  pickedId,
  onPick,
  fixableIds,
  onFixInGroup,
  onSend,
}: {
  pickedId: string | null;
  onPick: (rowId: string) => void;
  fixableIds: ReadonlySet<string>;
  onFixInGroup: (rowId: string) => void;
  onSend: () => void;
}) {
  const { t } = useLang();
  const {
    personalCards: cards,
    setRoomExpectation,
    personalHabits,
    setPersonalHabit,
    togglePersonalHabitIntention,
    isResearchMode,
    studyCondition,
    presetId,
    validTeamPackets,
    setSamplePeerProbesActive,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);

  // Held from the first cards, so answering never jumps to another decision.
  const [defaultId, setDefaultId] = useState(() => mostUseful(cards));
  if (cards.length > 0 && !cards.some((c) => c.rowId === defaultId)) setDefaultId(mostUseful(cards));

  const index = Math.max(
    0,
    cards.findIndex((c) => c.rowId === (cards.some((x) => x.rowId === pickedId) ? pickedId : defaultId)),
  );
  const card = cards[index] ?? null;
  const next = cards[index + 1] ?? null;

  const lock = (
    <div className="mm-personal-lock">
      <LockIcon />
      <span>{t(generalMode ? "personal.gPrivacy" : "personal.privacyStudy")}</span>
    </div>
  );

  if (!card) {
    return (
      <section className="mm-personal" data-surface="obsidian" data-ink="plain">
        {lock}
        <p className="mm-help">{t("personal.bNone")}</p>
      </section>
    );
  }

  const { rowId, basis, myExpectation: expectation, missedMoment: moment, microHabit } = card;
  const mineKey = roomPickKey(expectation);
  // A read made before the results stays as it was.
  const changeable = !expectation || expectation.timing === "after-mirror";
  const saved = Boolean(personalHabits[rowId]?.savedIntention);
  const fixable = fixableIds.has(rowId);
  const questionId = `personal-room-${rowId}`;
  const sampled = generalMode && Boolean(expectation) && basis === "sample-simulation";
  const sampleHeadline = sampled ? sampleHeadlineKey(card) : null;
  const canSample =
    generalMode &&
    Boolean(expectation) &&
    presetId !== "custom" &&
    validTeamPackets.length === 0 &&
    (basis === "transcript" || basis === "none");
  // Before a read there is nothing to set beside it, so the heading claims nothing.
  const compareTitle = !generalMode ? TITLE_KEY[basis] : G_TITLE_KEY[expectation ? basis : "none"];
  const headClass = generalMode ? "mm-stage-h mm-step-h" : "mm-stage-h";
  const allRead = cards.every((c) => c.myExpectation);

  /** The pressed control goes away, so the keyboard moves to the result. */
  function showSample(on: boolean) {
    setSamplePeerProbesActive(on);
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function onListKey(e: KeyboardEvent<HTMLOListElement>) {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    const to = cards[index + step];
    if (!to) return;
    e.preventDefault();
    onPick(to.rowId);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-line="${to.rowId}"]`)?.focus();
  }

  function goNext(id: string) {
    onPick(id);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  return (
    <section className="mm-personal" data-surface="obsidian" data-ink="plain" aria-labelledby="personal-title">
      {lock}
      <div className="mm-personal-grid">
        <div className="mm-personal-rail">
          <h1 id="personal-title" className="mm-personal-title">
            {t("personal.title")}
          </h1>
          <ol className="mm-personal-lines" aria-label={t("personal.railAria")} onKeyDown={onListKey}>
            {cards.map((c) => (
              <li key={c.rowId}>
                <button
                  type="button"
                  className="mm-personal-pick"
                  data-line={c.rowId}
                  aria-current={c.rowId === rowId ? "true" : undefined}
                  onClick={() => onPick(c.rowId)}
                >
                  <span className="mm-personal-num" aria-hidden="true">
                    {String(c.order).padStart(2, "0")}
                  </span>
                  <span className="mm-personal-text">{c.recordedLine}</span>
                  <span className="mm-personal-state">
                    {t(
                      generalMode && c.myExpectation && c.basis === "sample-simulation"
                        ? "personal.gOSample"
                        : outcomeKey(c),
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="mm-personal-stage" key={rowId}>
          <div className="mm-personal-sec" data-step={generalMode ? "1" : undefined}>
            <h2 ref={headingRef} tabIndex={-1} className="mm-personal-line">
              {card.recordedLine}
            </h2>
            <h3 className={`${headClass} mt-4`}>{t(compareTitle)}</h3>
            {expectation ? (
              <dl className="mm-personal-pair">
                <div>
                  <dt>{t("personal.mine")}</dt>
                  <dd>{mineKey ? t(mineKey) : null}</dd>
                  {card.myActionLabel ? <dd>{t("personal.myFirst", { action: card.myActionLabel })}</dd> : null}
                </div>
                <div>
                  <dt>{t(OTHER_KEY[basis])}</dt>
                  <dd>{card.teamSplitSummary}</dd>
                </div>
              </dl>
            ) : null}
            {expectation ? (
              <p ref={resultRef} tabIndex={generalMode ? -1 : undefined} className="mm-personal-say">
                <strong>{sampleHeadline ? t(sampleHeadline) : card.calibrationHeadline}</strong>
                {sampleHeadline ? null : <span>{card.calibrationDetail}</span>}
              </p>
            ) : null}
            {sampled ? (
              <p className="mm-personal-sample">
                <span>{t("personal.gSampleNote")}</span>
                <button type="button" className="mm-textlink" onClick={() => showSample(false)}>
                  {t("personal.gSampleOff")}
                </button>
              </p>
            ) : null}
            {canSample ? (
              <Button variant="secondary" className="mt-4" onClick={() => showSample(true)}>
                {t("personal.gSampleCta")}
              </Button>
            ) : null}
            {changeable ? (
              // Same slots before and after the first pick, so the scale keeps focus.
              <div className="mm-personal-stack">
                <p id={questionId} className="mm-read-q">
                  {t("room.q")}
                </p>
                <RoomScale
                  value={expectation as RoomPick | null}
                  onChange={(pick) => setRoomExpectation(rowId, pick)}
                  labelledBy={questionId}
                />
                <p className="mm-help">
                  {t(
                    generalMode
                      ? expectation
                        ? "personal.gLate"
                        : "personal.gPickFirst"
                      : expectation
                        ? "personal.late"
                        : "personal.pickFirst",
                  )}
                </p>
              </div>
            ) : null}
          </div>

          {generalMode && !expectation ? (
            <p className="mm-personal-locked">{t("personal.gLocked")}</p>
          ) : (
            <>
              <div className="mm-personal-sec" data-step={generalMode ? "2" : undefined}>
                <h3 className={headClass}>{t(generalMode ? "personal.gMoment" : "personal.moment")}</h3>
                {moment ? (
                  <div className="mm-personal-stack">
                    <div className="mm-stage-quote">
                      <p className="mm-stage-quote-meta">
                        <span className="mm-t-ts">{moment.timestamp}</span>
                        <strong>{moment.speakerRoleNote}</strong>
                      </p>
                      <p>&ldquo;{moment.quote}&rdquo;</p>
                    </div>
                    {/* It can name the gap, so it waits for my read. */}
                    {expectation ? <p className="mm-help">{moment.observation}</p> : null}
                  </div>
                ) : (
                  <p className="mm-help mt-3">{t("personal.momentNone")}</p>
                )}
              </div>

              <div className="mm-personal-sec" data-step={generalMode ? "3" : undefined}>
                <h3 className={headClass}>{t(generalMode ? "personal.gNext" : "personal.next")}</h3>
                <div className="mm-personal-stack">
                  <p className="mm-label">{microHabit.cue}</p>
                  <textarea
                    className="mm-field"
                    rows={3}
                    aria-label={t("personal.nextEdit")}
                    value={personalHabits[rowId]?.phrase ?? microHabit.defaultPhrase}
                    onChange={(e) => setPersonalHabit(rowId, e.target.value)}
                  />
                  <p className="mm-help">{microHabit.whyItWorks}</p>
                  <Button
                    variant="secondary"
                    className="mm-personal-keep"
                    aria-pressed={saved}
                    leading={saved ? <CheckIcon className="h-4 w-4" /> : undefined}
                    onClick={() => togglePersonalHabitIntention(rowId)}
                  >
                    {t(saved ? "personal.saved" : "personal.save")}
                  </Button>
                </div>
              </div>
            </>
          )}

          {generalMode ? (
            <div className="mm-personal-bridge">
              {expectation && (fixable || (!next && allRead)) ? (
                <p>{t(fixable ? "personal.gBridge" : "personal.gBridgeSend")}</p>
              ) : null}
              <div className="mm-personal-bar">
                {!expectation || fixable ? (
                  <Button
                    variant={expectation ? "quiet" : "secondary"}
                    onClick={next ? () => goNext(next.rowId) : onSend}
                  >
                    {t(next ? "personal.nextRow" : "personal.toSend")}
                  </Button>
                ) : next ? (
                  <Button variant="quiet" onClick={onSend}>
                    {t("personal.toSend")}
                  </Button>
                ) : null}
                {!expectation ? null : fixable ? (
                  <Button onClick={() => onFixInGroup(rowId)}>{t("personal.gToGroup")}</Button>
                ) : (
                  // Solid ink is kept for the way back to the shared notes.
                  <Button variant="secondary" onClick={next ? () => goNext(next.rowId) : onSend}>
                    {t(next ? "personal.nextRow" : "personal.toSend")}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="mm-personal-bar">
              <Button variant="secondary" onClick={next ? () => goNext(next.rowId) : onSend}>
                {t(next ? "personal.nextRow" : "personal.toSend")}
              </Button>
              {fixable ? <Button onClick={() => onFixInGroup(rowId)}>{t("personal.toGroup")}</Button> : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
