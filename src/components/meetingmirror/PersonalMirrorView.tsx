"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import type { ComparisonBasis, PersonalCalibrationCard } from "@/lib/personal";
import { CheckIcon, LockIcon } from "./icons";
import { Button, RoomScale, roomPickKey, type RoomPick } from "./primitives";
import { buildLockedSpeakerAliasMap } from "@/lib/ledger";
import { isSameName } from "./lib";
import { useSpeakerMask, type TextMask } from "./SummaryDocument";

/*
 * Personal View (research ?views=split): a recessed neutral card with a lock, in
 * the reader's own light or dark theme (data-surface="obsidian" is only its old
 * name; data-ink="plain" keeps brand and status out). Compares my frozen read against anonymized team or clearly
 * dashed sample answers via minimal geometric fork glyphs, highlights the key
 * phrase of my own remark, and presents a 1-tap next-meeting speech bubble.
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

/** The card as it may be shown: the reader's own name is hidden too when names are locked. */
function maskCard(card: PersonalCalibrationCard, mask: TextMask): PersonalCalibrationCard {
  const { missedMoment: m, microHabit: h } = card;
  return {
    ...card,
    recordedLine: mask(card.recordedLine),
    shortTeamStateLabel: card.shortTeamStateLabel ? mask(card.shortTeamStateLabel) : card.shortTeamStateLabel,
    myActionLabel: card.myActionLabel ? mask(card.myActionLabel) : card.myActionLabel,
    teamSplitSummary: mask(card.teamSplitSummary),
    calibrationHeadline: mask(card.calibrationHeadline),
    calibrationDetail: mask(card.calibrationDetail),
    quoteHighlight: card.quoteHighlight ? mask(card.quoteHighlight) : card.quoteHighlight,
    missedMoment: m
      ? {
          ...m,
          quote: mask(m.quote),
          quoteHighlight: m.quoteHighlight ? mask(m.quoteHighlight) : m.quoteHighlight,
          speakerRoleNote: mask(m.speakerRoleNote),
          observation: mask(m.observation),
        }
      : m,
    microHabit: { cue: mask(h.cue), defaultPhrase: mask(h.defaultPhrase), whyItWorks: mask(h.whyItWorks) },
  };
}

function mostUseful(cards: PersonalCalibrationCard[]): string | null {
  const card =
    cards.find((c) => c.outcome === "blind-spot" && c.basis === "observed-team") ??
    cards.find((c) => c.outcome === "blind-spot") ??
    cards.find((c) => c.basis === "transcript" && c.teamState === "split" && c.myExpectation?.belief === "same") ??
    cards.find((c) => c.outcome === "unpredicted") ??
    cards[0];
  return card?.rowId ?? null;
}

/** Monochrome geometric alignment glyph: aligned bar, two-way fork, or dashed unknown. */
function ForkGlyph({ kind }: { kind: "same" | "split" | "unsure" }) {
  if (kind === "same") {
    return (
      <svg className="mm-fork-glyph" viewBox="0 0 88 24" fill="none" aria-hidden="true">
        <circle cx="8" cy="12" r="4" fill="currentColor" />
        <line x1="14" y1="9.5" x2="74" y2="9.5" stroke="currentColor" strokeWidth="1.75" />
        <line x1="14" y1="14.5" x2="74" y2="14.5" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="80" cy="12" r="4" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "split") {
    return (
      <svg className="mm-fork-glyph" viewBox="0 0 88 24" fill="none" aria-hidden="true">
        <circle cx="8" cy="12" r="4" fill="currentColor" />
        <path d="M12 12H36L52 5H74" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 12L52 19H74" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="80" cy="5" r="3.5" fill="currentColor" />
        <circle cx="80" cy="19" r="3.5" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  return (
    <svg className="mm-fork-glyph" viewBox="0 0 88 24" fill="none" aria-hidden="true">
      <circle cx="8" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.75" />
      <line x1="16" y1="12" x2="72" y2="12" stroke="currentColor" strokeWidth="1.75" strokeDasharray="4 4" />
      <circle cx="80" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function renderQuote(quote: string, highlight?: string): ReactNode {
  if (!highlight) return quote;
  const idx = quote.indexOf(highlight);
  if (idx < 0) return quote;
  return (
    <>
      {quote.slice(0, idx)}
      <mark className="mm-obs-hl">{highlight}</mark>
      {quote.slice(idx + highlight.length)}
    </>
  );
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
  const { t, lang } = useLang();
  const {
    decisionLedger,
    parsedTranscript,
    focusPerson,
    personalCards,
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
  const { namesLocked, mask, aliasMap } = useSpeakerMask();
  const cards = useMemo(() => {
    if (!namesLocked) return personalCards;
    // Cards arrive with everyone but the reader numbered from A. Renumber them
    // to the page's own aliases, so one letter always means one person.
    const others = parsedTranscript.speakers.map((s) => s.name).filter((name) => !isSameName(name, focusPerson));
    const toPage = new Map(
      Object.entries(buildLockedSpeakerAliasMap(others, lang)).map(([key, alias]) => [alias, aliasMap[key] ?? alias]),
    );
    const maskCardText: TextMask = (text) =>
      mask(text.replace(/(?:참석자|Participant) [A-Z]{1,2}(?![A-Za-z])/g, (alias) => toPage.get(alias) ?? alias));
    return personalCards.map((c) => maskCard(c, maskCardText));
  }, [personalCards, namesLocked, mask, aliasMap, parsedTranscript.speakers, focusPerson, lang]);
  const generalMode = !isResearchMode && studyCondition === null;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const [editingHabitRow, setEditingHabitRow] = useState<string | null>(null);

  const ledgerById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);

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
      {/* A study keeps the answers in its record, so there "only you" would be untrue. */}
      {generalMode ? (
        <strong>{t("personal.lockGeneral")}</strong>
      ) : (
        <>
          <strong>{t("personal.lockStudy")}</strong>
          <span>{t("personal.privacyStudy")}</span>
        </>
      )}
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
  const ledgerRow = ledgerById.get(rowId);
  const missingCondLabel = mask(ledgerRow?.openConditions[0]?.label ?? "") || null;
  const mineKey = roomPickKey(expectation);
  // A read made before the results stays as it was.
  const changeable = !expectation || expectation.timing === "after-mirror";
  const saved = Boolean(personalHabits[rowId]?.savedIntention);
  const fixable = fixableIds.has(rowId);
  const questionId = `personal-room-${rowId}`;
  const sampled = generalMode && Boolean(expectation) && basis === "sample-simulation";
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
  const myGlyphKind: "same" | "split" | "unsure" =
    expectation?.belief === "same" ? "same" : expectation?.belief === "different" ? "split" : "unsure";
  const showTeamGlyph = basis === "observed-team" || basis === "sample-simulation";
  const teamGlyphKind: "same" | "split" | "unsure" =
    card.teamState === "split" ? "split" : card.teamState === "aligned" ? "same" : "unsure";

  const rightValueText =
    basis === "transcript"
      ? card.teamState === "split"
        ? t("personal.oTalk")
        : card.shortTeamStateLabel || t("personal.oUnseen")
      : card.shortTeamStateLabel || t(outcomeKey(card));

  const quoteHighlight =
    moment && (card.quoteHighlight || moment.quoteHighlight)
      ? moment.quote.includes(card.quoteHighlight ?? moment.quoteHighlight ?? "")
        ? (card.quoteHighlight ?? moment.quoteHighlight)
        : undefined
      : undefined;

  const currentPhrase = mask(personalHabits[rowId]?.phrase ?? microHabit.defaultPhrase);
  const isEditingPhrase = editingHabitRow === rowId;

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
            {cards.map((c) => {
              const row = ledgerById.get(c.rowId);
              const rawTopic = mask(row?.topicTitle?.trim() ?? "");
              const railText =
                rawTopic && rawTopic.length <= 36
                  ? rawTopic
                  : c.recordedLine.length > 28
                    ? `${c.recordedLine.slice(0, 27).trimEnd()}…`
                    : c.recordedLine;
              const stateText = t(
                generalMode && c.myExpectation && c.basis === "sample-simulation"
                  ? "personal.gOSample"
                  : outcomeKey(c),
              );
              return (
                <li key={c.rowId}>
                  <button
                    type="button"
                    className="mm-personal-pick"
                    data-line={c.rowId}
                    aria-current={c.rowId === rowId ? "true" : undefined}
                    aria-label={`${String(c.order).padStart(2, "0")} · ${c.recordedLine} · ${stateText}`}
                    title={c.recordedLine}
                    onClick={() => onPick(c.rowId)}
                  >
                    <span className="mm-personal-num" aria-hidden="true">
                      {String(c.order).padStart(2, "0")}
                    </span>
                    <span className="mm-personal-text">{railText}</span>
                    <span className="mm-personal-state">{stateText}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mm-personal-stage" key={rowId}>
          {/* 1. Visual Fork Comparison */}
          <div className="mm-personal-sec" data-step={generalMode ? "1" : undefined}>
            <h2 ref={headingRef} tabIndex={-1} className="mm-personal-line">
              {card.recordedLine}
            </h2>
            <h3 className={`${headClass} mt-4`}>{t(compareTitle)}</h3>

            {expectation ? (
              <dl className="mm-personal-pair" data-basis={basis}>
                <div className="mm-personal-tile" data-side="mine">
                  <dt className="mm-personal-tile-head">
                    <span className="mm-obs-tag">{t("personal.mine")}</span>
                  </dt>
                  <dd className="mm-personal-glyph-wrap">
                    <ForkGlyph kind={myGlyphKind} />
                  </dd>
                  <dd className="mm-personal-val">{mineKey ? t(mineKey) : null}</dd>
                  {card.myActionLabel ? (
                    <dd
                      className="mm-personal-sub"
                      aria-label={t("personal.myFirst", { action: card.myActionLabel })}
                    >
                      {card.myActionLabel}
                    </dd>
                  ) : null}
                </div>

                <div className="mm-personal-tile" data-side="other" data-basis={basis}>
                  <dt className="mm-personal-tile-head">
                    {basis === "sample-simulation" ? (
                      <>
                        <span className="mm-obs-tag" data-dashed="true">
                          {t("personal.sampleTag")}
                        </span>
                        {sampled ? (
                          <button
                            type="button"
                            className="mm-textlink mm-obs-off"
                            onClick={() => showSample(false)}
                          >
                            {t("personal.gSampleOff")}
                          </button>
                        ) : null}
                      </>
                    ) : basis === "observed-team" ? (
                      <span className="mm-obs-tag">{t("personal.teamTag")}</span>
                    ) : basis === "transcript" ? (
                      <span className="mm-obs-tag">{t("personal.transcriptTag")}</span>
                    ) : (
                      <span className="mm-obs-tag mm-obs-tag-lock">
                        <LockIcon className="h-3.5 w-3.5" />
                        <span>{t("personal.bNone")}</span>
                      </span>
                    )}
                  </dt>
                  {showTeamGlyph ? (
                    <dd className="mm-personal-glyph-wrap">
                      <ForkGlyph kind={teamGlyphKind} />
                    </dd>
                  ) : basis === "none" ? (
                    <dd className="mm-personal-glyph-wrap">
                      <ForkGlyph kind="unsure" />
                    </dd>
                  ) : null}
                  <dd
                    ref={resultRef}
                    tabIndex={generalMode ? -1 : undefined}
                    className="mm-personal-val"
                  >
                    {rightValueText}
                  </dd>
                  {basis === "observed-team" && generalMode ? (
                    <dd className="mm-personal-sub">{t(outcomeKey(card))}</dd>
                  ) : null}
                </div>
              </dl>
            ) : null}

            {/* Study mode keeps its explicit outcome sentence underneath. */}
            {!generalMode && expectation ? (
              <p className="mm-personal-say">
                <strong>{card.calibrationHeadline}</strong>
                <span>{card.calibrationDetail}</span>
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
              {/* 2. Trigger-Highlighted Own Quote */}
              <div className="mm-personal-sec" data-step={generalMode ? "2" : undefined}>
                <h3 className={headClass}>{t(generalMode ? "personal.gMoment" : "personal.moment")}</h3>
                {moment ? (
                  <div className="mm-personal-stack">
                    <div className="mm-stage-quote">
                      <p className="mm-stage-quote-meta">
                        <span className="mm-t-ts">{moment.timestamp}</span>
                        <strong>{moment.speakerRoleNote}</strong>
                      </p>
                      <p>&ldquo;{renderQuote(moment.quote, quoteHighlight)}&rdquo;</p>
                    </div>
                    {expectation ? (
                      generalMode ? (
                        <div className="mm-obs-moment-foot">
                          {missingCondLabel ? (
                            <p className="mm-obs-cond">
                              <span className="mm-obs-cond-k">{t("personal.missingCondTag")}</span>
                              <span>{missingCondLabel}</span>
                            </p>
                          ) : null}
                          {moment.observation ? (
                            <details className="mm-obs-details">
                              <summary>{t("personal.fullQuote")}</summary>
                              <p className="mm-help">{moment.observation}</p>
                            </details>
                          ) : null}
                        </div>
                      ) : (
                        <p className="mm-help">{moment.observation}</p>
                      )
                    ) : null}
                  </div>
                ) : (
                  <p className="mm-help mt-3">{t("personal.momentNone")}</p>
                )}
              </div>

              {/* 3. 1-Tap Speech Bubble (general mode) / inline form (study mode) */}
              <div className="mm-personal-sec" data-step={generalMode ? "3" : undefined}>
                <h3 className={headClass}>{t(generalMode ? "personal.gNext" : "personal.next")}</h3>
                <div className="mm-personal-stack">
                  <p className="mm-label">{microHabit.cue}</p>
                  {generalMode && !isEditingPhrase ? (
                    <div className="mm-obs-bubble">
                      <blockquote className="mm-obs-bubble-text">&ldquo;{currentPhrase}&rdquo;</blockquote>
                      <div className="mm-obs-bubble-actions">
                        <Button
                          variant="secondary"
                          className="mm-personal-keep"
                          aria-pressed={saved}
                          leading={saved ? <CheckIcon className="h-4 w-4" /> : undefined}
                          onClick={() => togglePersonalHabitIntention(rowId)}
                        >
                          {t(saved ? "personal.saved" : "personal.save")}
                        </Button>
                        <button
                          type="button"
                          className="mm-textlink"
                          onClick={() => setEditingHabitRow(rowId)}
                        >
                          {t("personal.editPhrase")}
                        </button>
                      </div>
                      <details className="mm-obs-details">
                        <summary>{t("personal.whyTip")}</summary>
                        <p className="mm-help">{microHabit.whyItWorks}</p>
                      </details>
                    </div>
                  ) : (
                    <>
                      <textarea
                        autoFocus={generalMode && isEditingPhrase}
                        className="mm-field"
                        rows={3}
                        aria-label={t("personal.nextEdit")}
                        value={currentPhrase}
                        onChange={(e) => setPersonalHabit(rowId, e.target.value)}
                      />
                      {!generalMode ? <p className="mm-help">{microHabit.whyItWorks}</p> : null}
                      <div className="mm-obs-bubble-actions">
                        <Button
                          variant="secondary"
                          className="mm-personal-keep"
                          aria-pressed={saved}
                          leading={saved ? <CheckIcon className="h-4 w-4" /> : undefined}
                          onClick={() => togglePersonalHabitIntention(rowId)}
                        >
                          {t(saved ? "personal.saved" : "personal.save")}
                        </Button>
                        {generalMode ? (
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => setEditingHabitRow(null)}
                          >
                            {t("personal.doneEdit")}
                          </Button>
                        ) : null}
                      </div>
                    </>
                  )}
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
