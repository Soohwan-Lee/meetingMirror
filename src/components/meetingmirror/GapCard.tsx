"use client";

import { useMemo, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  getTopicConditionalProbe,
  type DecisionLedgerRow,
  type DivergenceHeroSpec,
  type ExecutionSlot,
  type MinutesExecutionAudit,
  type ProofQuoteItem,
  type RoleReading,
  type RowCollisionResult,
  type RowRepairEvaluation,
  type TopicActionOption,
} from "@/lib/ledger";
import type { DivergenceHotspot } from "@/lib/rashomon";
import { ExecutionProbe } from "./ExecutionProbe";
import { aliasInitial, maskProbe, quoteVariant, rowTitle, useSpeakerMask, type ConditionView } from "./SummaryDocument";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
} from "./icons";
import {
  AvatarStack,
  Bubble,
  Button,
  Chip,
  DocLine,
  FlowLane,
  Fold,
  LikertScale,
  OptionCard,
  Pills,
  type ChipTone,
  type FlowStep,
} from "./primitives";
import { anchorHandlers, anchorHitsTurns, lit, whoTone, type ProvAnchor, type ProvAnchorProps, type WhoTone } from "./lib";

/*
 * Study-mode blocks for step 3 (general mode uses DotMap + LineStage).
 *
 * DivergenceHero  the one line where two people's tomorrows split most,
 *                 with the remark that caused it.
 * GapCard         one card per line of the notes: what the line states and
 *                 leaves open, the actual remarks, two lanes of "what I do
 *                 first", and option cards that add one line to the notes.
 * WhoFirst        the two lanes on their own, shared with LineStage.
 *
 * Decision text arrives already masked when names are hidden (MirrorView).
 * `composed` is null until every condition is covered with no order conflict,
 * so the lanes never line up on a half-filled line.
 */

/** Display helpers shared by the hero and the cards. */
export type PeopleDisplay = {
  /** Name as shown (pseudonym when names are protected). */
  nameOf: (raw: string) => string;
  /** Avatar tone for an already-displayed name. */
  toneOf: (displayName: string, isFocus: boolean) => WhoTone;
  /** Avatar initials override (pseudonyms only). */
  labelOf: (displayName: string) => string | undefined;
};

export type DisplayQuote = {
  q: ProofQuoteItem;
  name: string;
  who: WhoTone;
  avatarLabel?: string;
  role?: string;
  text: string;
};

function readingSteps(r: RoleReading, tone: "me" | "cut" | "same" | "neutral", unknownLabel: string): FlowStep[] {
  if (!r.firstStep) return [{ text: unknownLabel, tone: "ghost" }];
  const steps: FlowStep[] = [{ text: r.firstStep, tone }];
  if (r.secondStep) steps.push({ text: r.secondStep, tone: tone === "me" || tone === "neutral" ? "ghost" : tone });
  return steps;
}

function laneRole(r: RoleReading, myRead: string): string | null {
  const parts = [r.isFocus ? myRead : null, r.roleTag?.trim() || null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Two lanes (mine vs. counterpart), identical once the repair lines them up. */
function ForkLanes({
  mine,
  counterpart,
  composed,
  size = "md",
}: {
  mine: RoleReading;
  counterpart: RoleReading;
  composed: { firstStep: string; secondStep?: string } | null;
  size?: "md" | "lg";
}) {
  const { t } = useLang();
  const differ = !composed && (mine.firstStep ?? "") !== (counterpart.firstStep ?? "");
  const unknown = t("gap.unknownStep");
  const composedSteps: FlowStep[] | null = composed
    ? [
        { text: composed.firstStep, tone: "same" },
        ...(composed.secondStep ? [{ text: composed.secondStep, tone: "same" as const }] : []),
      ]
    : null;
  const lanes: { r: RoleReading; steps: FlowStep[]; tone: string }[] = [
    {
      r: mine,
      steps: composedSteps ?? readingSteps(mine, mine.isFocus ? "me" : "neutral", unknown),
      tone: composed ? "same" : "me",
    },
    {
      r: counterpart,
      steps: composedSteps ?? readingSteps(counterpart, differ ? "cut" : "same", unknown),
      tone: composed ? "same" : differ ? "cut" : "same",
    },
  ];
  return (
    <div className="mm-fork" data-size={size} data-snapped={composed ? "true" : undefined}>
      {lanes.map(({ r, steps, tone }, i) => (
        <div key={`${r.speaker}-${i}`} className="mm-fork-lane" data-tone={tone}>
          <FlowLane
            name={r.speaker}
            role={laneRole(r, r.source === "self" ? t("gap.myRead") : t("gap.yourSeat"))}
            steps={steps}
          />
          <p className="mm-fork-basis">
            {r.basisTimestamp ? <span className="mm-num">{r.basisTimestamp}</span> : null}
            <span>
              {r.basisTimestamp
                ? r.basisLabel.replace(r.basisTimestamp, "").replace(/\s{2,}/g, " ").trim()
                : r.basisLabel}
            </span>
          </p>
        </div>
      ))}
    </div>
  );
}

/** The two first steps side by side, plus anyone whose stance the talk doesn't show. */
export function WhoFirst({
  collision: c,
  audit,
  composed,
  people,
}: {
  collision: RowCollisionResult;
  audit: MinutesExecutionAudit;
  composed: { firstStep: string; secondStep?: string } | null;
  people: PeopleDisplay;
}) {
  const { t } = useLang();
  const pair = audit.primaryPair;
  return (
    <>
      {pair ? (
        <>
          <ForkLanes mine={pair.mine} counterpart={pair.counterpart} composed={composed} />
          {!composed ? <p className="mm-help">{pair.splitReason}</p> : null}
        </>
      ) : c.myTrack && c.altTrack ? (
        <div className="mm-fork" data-snapped={composed ? "true" : undefined}>
          <div className="mm-fork-lane" data-tone={composed ? "same" : "me"}>
            <FlowLane
              name={t("track.me")}
              steps={[
                { text: (composed ?? c.myTrack).firstStep, tone: composed ? "same" : "me" },
                ...((composed ?? c.myTrack).secondStep
                  ? [{ text: (composed ?? c.myTrack).secondStep as string, tone: composed ? ("same" as const) : ("ghost" as const) }]
                  : []),
              ]}
            />
          </div>
          <div className="mm-fork-lane" data-tone={composed ? "same" : "cut"}>
            <FlowLane
              name={c.altTrack.label || t("track.other")}
              steps={[
                { text: (composed ?? c.altTrack).firstStep, tone: composed ? "same" : "cut" },
                ...((composed ?? c.altTrack).secondStep
                  ? [{ text: (composed ?? c.altTrack).secondStep as string, tone: composed ? ("same" as const) : ("cut" as const) }]
                  : []),
              ]}
            />
          </div>
        </div>
      ) : null}
      {audit.unknownReaders.length > 0 ? (
        <p className="mm-unknown">
          <AvatarStack
            people={audit.unknownReaders.map((r) => ({
              name: r.speaker,
              who: people.toneOf(r.speaker, r.isFocus),
              label: people.labelOf(r.speaker),
            }))}
          />
          <span className="min-w-0">
            {audit.unknownReaders.every((r) => r.basis === "minimal-only") ||
            audit.unknownReaders.every((r) => r.basis === "question") ? (
              <>
                <span className="font-medium text-ink-2">
                  {audit.unknownReaders.map((r) => r.speaker).join(", ")}
                </span>
                {" · "}
                {audit.unknownReaders[0].basis === "minimal-only"
                  ? t("gap.unknown")
                  : audit.unknownReaders[0].basisLabel}
              </>
            ) : (
              <>
                {audit.unknownReaders.map((r, idx) => (
                  <span key={r.speaker}>
                    {idx > 0 ? " · " : null}
                    <span className="font-medium text-ink-2">{r.speaker}</span>
                    {" ("}
                    {r.basis === "question" ? t("gap.unknownQShort") : t("gap.unknownBriefShort")}
                    {")"}
                  </span>
                ))}
                {" — "}
                {t("gap.unknownMixed")}
              </>
            )}
          </span>
        </p>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */

export function DivergenceHero({
  hero,
  composed,
  causeQuote,
  onSeeTalk,
}: {
  hero: DivergenceHeroSpec;
  composed: { firstStep: string; secondStep?: string } | null;
  causeQuote: DisplayQuote | null;
  onSeeTalk: () => void;
}) {
  const { t } = useLang();
  return (
    <section className="mm-shell mm-hero" aria-labelledby="hero-line">
      <div className="mm-core mm-hero-core">
        <div className="mm-hero-top">
          <span className="mm-t-xs">{t("gap.topicN", { n: hero.order })}</span>
          {composed ? (
            <Chip tone="added" icon={<CheckIcon className="h-3 w-3" />}>
              {t("gap.snapped")}
            </Chip>
          ) : (
            <span className="sr-only">{t("gap.stepDiffers")}</span>
          )}
        </div>

        <DocLine className="mm-hero-line">
          <span id="hero-line" className="mm-hero-minutes">
            {hero.minutesLine}
          </span>
        </DocLine>

        <ForkLanes mine={hero.mine} counterpart={hero.counterpart} composed={composed} size="lg" />

        <div className="mm-hero-cause">
          <div className="mm-hero-cause-text space-y-3">
            <p className="text-[0.9375rem] leading-[22px] text-ink-2">{hero.causeSummary}</p>
            {causeQuote ? (
              <Bubble
                name={causeQuote.name}
                role={causeQuote.role}
                time={causeQuote.q.timestamp}
                variant={quoteVariant(causeQuote.q)}
              >
                {causeQuote.text}
              </Bubble>
            ) : null}
          </div>
          <Button
            variant="quiet"
            size="sm"
            className="shrink-0 self-start"
            onClick={onSeeTalk}
            orb={<ChevronDownIcon className="h-3.5 w-3.5" />}
          >
            {t("gap.heroSeeTalk")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Gap card                                                             */
/* ------------------------------------------------------------------ */

function isRowExecutableAligned(c: RowCollisionResult, audit: MinutesExecutionAudit): boolean {
  return c.kind === "aligned" || (audit.verdict === "executable" && c.kind !== "plan-split");
}

function statusChip(
  c: RowCollisionResult,
  audit: MinutesExecutionAudit,
  t: ReturnType<typeof useLang>["t"],
  stage?: string,
  unsettled = false,
): { tone: ChipTone; label: string; icon?: ReactNode } {
  if (stage === "recheck-verified") {
    return { tone: "ok", label: t("map.done"), icon: <CheckIcon className="h-3 w-3" /> };
  }
  // A clash or a missing condition outranks a mark made by hand.
  if (unsettled) return { tone: "gap", label: t("map.open") };
  // Closed by hand here: neutral, never the look of a team recheck.
  if (stage === "self-marked") return { tone: "neutral", label: t("map.self") };
  if (audit.verdict === "repaired") {
    return { tone: "added", label: audit.verdictLabel, icon: <CheckIcon className="h-3 w-3" /> };
  }
  if (audit.verdict === "executable" && c.kind !== "plan-split") {
    return { tone: "neutral", label: audit.verdictLabel, icon: <CheckIcon className="h-3 w-3" /> };
  }
  if (c.kind === "aligned") return { tone: "neutral", label: t("gap.chipSame"), icon: <CheckIcon className="h-3 w-3" /> };
  if (c.kind === "plan-split") return { tone: "cut", label: t("gap.chipSplit") };
  return { tone: "gap", label: t("gap.chipMissing") };
}

function SlotStrip({
  slots,
  rowId,
  onInspect,
  anchor,
  onAnchor,
}: {
  slots: ExecutionSlot[];
  rowId: string;
  onInspect: (rowId: string, turnId?: string | null) => void;
} & ProvAnchorProps) {
  const { t } = useLang();
  if (slots.length === 0) return null;
  return (
    <ul className="mm-slots" aria-label={t("gap.slotsAria")}>
      {slots.map((s) => {
        const open = s.state === "raised-unsettled";
        const ts = s.timestamps[0];
        const turnId = s.evidenceTurnIds[0] ?? null;
        const on = anchorHitsTurns(anchor, s.evidenceTurnIds);
        return (
          <li
            key={s.id}
            className="mm-xslot"
            data-state={open ? "open" : "stated"}
            data-kind={s.kind}
            data-lit={lit(on)}
            title={open ? s.blankPrompt ?? undefined : undefined}
          >
            {open ? (
              <span className="mm-xslot-dot" aria-hidden="true" />
            ) : (
              <CheckIcon className="h-3 w-3 shrink-0" />
            )}
            <span>
              <span className="mm-xslot-label">{open ? t("gap.slotOpen", { label: s.label }) : `${s.label}:`}</span>
              {!open && s.value ? ` ${s.value}` : null}
            </span>
            {ts ? (
              <button
                type="button"
                className="mm-ts-chip"
                data-anchor={turnId ? `turn:${turnId}` : undefined}
                onClick={() => onInspect(rowId, turnId)}
                aria-label={`${ts} · ${t("inspector.open")}`}
                {...anchorHandlers(onAnchor, { turnIds: s.evidenceTurnIds, rowId })}
              >
                {ts}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const QUOTE_TAG: Partial<Record<ProofQuoteItem["role"], { key: "quote.closure" | "quote.concern" | "quote.answer"; tone?: string }>> = {
  closure: { key: "quote.closure" },
  concern: { key: "quote.concern", tone: "gap" },
  answer: { key: "quote.answer" },
};

export type InlineChoice = {
  options: TopicActionOption[];
  value: string | null;
  onChange: (optionId: string) => void;
};

export function GapCard({
  collision: c,
  row,
  audit,
  quotes,
  views,
  evaluation,
  composed,
  openRemaining,
  hotspot,
  open,
  selected,
  people,
  choice,
  showTeam,
  onToggle,
  onInspect,
  anchor,
  onAnchor,
}: {
  collision: RowCollisionResult;
  row: DecisionLedgerRow | undefined;
  audit: MinutesExecutionAudit;
  quotes: DisplayQuote[];
  views: ConditionView[];
  evaluation: RowRepairEvaluation;
  /** The shared order, only once every condition is covered without a clash. */
  composed: { firstStep: string; secondStep?: string } | null;
  /** Conditions still without a sentence. */
  openRemaining: number;
  hotspot?: DivergenceHotspot | null;
  open: boolean;
  selected: boolean;
  people: PeopleDisplay;
  choice: InlineChoice | null;
  showTeam: boolean;
  onToggle: () => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
} & ProvAnchorProps) {
  const { t, lang } = useLang();
  const {
    presetId,
    selectCounterfactual,
    isResearchMode,
    studyCondition,
    mediationMode,
    withinModeProbe,
    setWithinModeProbeItem,
    rowVerificationStates,
    probesByRow,
  } = useMeetingMirror();
  const aligned = isRowExecutableAligned(c, audit);
  const { mask } = useSpeakerMask();
  const hasConflict = Boolean(evaluation.hasInternalOrderConflict);
  const partlyFilled = evaluation.activePatches.length > 0 && openRemaining > 0;
  const status = statusChip(c, audit, t, rowVerificationStates[c.rowId]?.stage, hasConflict || partlyFilled);
  const pair = audit.primaryPair;
  const probe = useMemo(
    () => (row ? maskProbe(probesByRow[row.id] ?? getTopicConditionalProbe({ presetId, row, lang }), mask) : null),
    [probesByRow, presetId, row, lang, mask],
  );
  const showProbe = Boolean(
    probe &&
      row &&
      (row.openConditions.length > 0 ||
        !aligned ||
        rowVerificationStates[row.id]?.stage === "recheck-verified" ||
        rowVerificationStates[row.id]?.stage === "self-marked"),
  );
  const rating = withinModeProbe[mediationMode];
  const probeLocked = Boolean(
    withinModeProbe.targetHotspotId && hotspot && withinModeProbe.targetHotspotId !== hotspot.id,
  );
  const contestedReason =
    row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : "";
  const altHidden = !showTeam && c.altTrack?.source === "team";
  const rowLit =
    Boolean(anchor && anchor.rowId === c.rowId) ||
    anchorHitsTurns(anchor, [...c.evidenceTurnIds, ...quotes.map((d) => d.q.turnId)]);
  const choosable = views.filter((v) => v.options.length > 0);
  const forkPeople = pair
    ? [pair.mine, pair.counterpart].map((r) => ({
        name: r.speaker,
        who: people.toneOf(r.speaker, r.isFocus),
        label: people.labelOf(r.speaker),
      }))
    : [];
  const bodyId = `gap-body-${c.rowId}`;

  const showSlotsBand = audit.slots.length > 0 || (!open && !aligned);

  return (
    <article
      id={`row-${c.rowId}`}
      className="mm-gapcard scroll-mt-24"
      data-open={open ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      data-tone={status.tone}
    >
      <button type="button" className="mm-gapcard-head" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="mm-gapcard-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
          {String(c.order).padStart(2, "0")}
        </span>
        <span className="mm-gapcard-title">
          <span>{rowTitle(c)}</span>
        </span>
        <span className="mm-gapcard-status">
          <Chip tone={status.tone} dot={!status.icon} icon={status.icon}>
            {status.label}
          </Chip>
          {forkPeople.length === 2 && !aligned ? (
            <span className="mm-gapcard-fork" aria-hidden="true">
              <AvatarStack people={forkPeople} />
            </span>
          ) : null}
          <ChevronDownIcon className="mm-gapcard-chev h-4 w-4" />
        </span>
      </button>

      {showSlotsBand ? (
        <div className="mm-gapcard-slots">
          <SlotStrip slots={audit.slots} rowId={c.rowId} onInspect={onInspect} anchor={anchor} onAnchor={onAnchor} />
          {!open && !aligned ? <p className="mm-gapcard-hint">{c.headline}</p> : null}
        </div>
      ) : null}

      {open ? (
        <div id={bodyId} className="mm-gapcard-body">
          {quotes.length > 0 ? (
            <section className="mm-gap-sec">
              <h3 className="mm-gap-label">
                {t("gap.said")}
              </h3>
              <ol className="mm-thread">
                {quotes.map((d) => {
                  const tag = QUOTE_TAG[d.q.role];
                  const answeredQuestion = d.q.role === "question" && d.q.answered === true;
                  return (
                    <Bubble
                      key={d.q.turnId}
                      as="li"
                      name={d.name}
                      role={d.role}
                      time={d.q.timestamp}
                      timeLabel={`${d.q.timestamp} · ${t("inspector.open")}`}
                      onTime={() => onInspect(c.rowId, d.q.turnId)}
                      variant={quoteVariant(d.q)}
                      tag={
                        answeredQuestion ? (
                          <span className="mm-msg-tag">{t("quote.question")}</span>
                        ) : tag ? (
                          <span className={tag.tone ? "mm-msg-tag" : "sr-only"} data-tone={tag.tone}>
                            {t(tag.key)}
                          </span>
                        ) : undefined
                      }
                      lit={anchorHitsTurns(anchor, [d.q.turnId])}
                      anchor={`turn:${d.q.turnId}`}
                      {...anchorHandlers(onAnchor, { turnIds: [d.q.turnId], rowId: c.rowId })}
                    >
                      {d.text}
                    </Bubble>
                  );
                })}
              </ol>
            </section>
          ) : null}

          {!aligned && (pair || (c.myTrack && c.altTrack && !altHidden)) ? (
            <section className="mm-gap-sec">
                <h3 className="mm-gap-label">
                  {t("gap.tomorrow")}
                  {composed ? (
                    <Chip tone="added" icon={<CheckIcon className="h-3 w-3" />} className="ml-1">
                      {t("gap.snapped")}
                    </Chip>
                  ) : pair && (pair.mine.firstStep ?? "") !== (pair.counterpart.firstStep ?? "") ? (
                    <Chip tone="cut" className="ml-1">
                      {t("gap.stepDiffers")}
                    </Chip>
                  ) : null}
                  {partlyFilled ? (
                    <Chip tone="gap" className="ml-1">
                      {t("map.missing", { n: openRemaining })}
                    </Chip>
                  ) : null}
                </h3>
              <WhoFirst collision={c} audit={audit} composed={composed} people={people} />
              {choice && choice.options.length > 0 ? (
                <div className="mm-inline-choice">
                  <span className="mm-inline-choice-label" id={`choice-${c.rowId}`}>
                    {t("gap.myStart")}
                  </span>
                  <Pills
                    labelledBy={`choice-${c.rowId}`}
                    value={choice.value}
                    onChange={choice.onChange}
                    options={choice.options.map((o) => ({
                      value: o.id,
                      label: o.polarity === "unsure" ? t("read.unsure") : o.label,
                    }))}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {!aligned && choosable.length > 0 ? (
            <section className="mm-gap-sec">
              <h3 className="mm-gap-label">{t("gap.addLine")}</h3>
              {choosable.map((v) => {
                const ts = v.cond.timestamps[0];
                const turnId = v.cond.evidenceTurnIds[0] ?? null;
                return (
                  <div key={v.cond.id} className="mm-repair">
                    <p className="mm-repair-cond">
                      {ts ? (
                        <button
                          type="button"
                          className="mm-ts-chip"
                          data-anchor={turnId ? `turn:${turnId}` : undefined}
                          data-lit={lit(anchorHitsTurns(anchor, v.cond.evidenceTurnIds))}
                          onClick={() => onInspect(c.rowId, turnId)}
                          aria-label={`${ts} · ${t("inspector.open")}`}
                          {...anchorHandlers(onAnchor, { turnIds: v.cond.evidenceTurnIds, rowId: c.rowId })}
                        >
                          {ts}
                        </button>
                      ) : null}
                      <span>{v.cond.label}</span>
                    </p>
                    <div className="mm-repair-grid">
                      {v.options.map((opt) => {
                        const on = v.selected?.id === opt.id;
                        const target: ProvAnchor = { turnIds: v.cond.evidenceTurnIds, rowId: c.rowId, cfId: opt.id };
                        return (
                          <OptionCard
                            key={opt.id}
                            mode="toggle"
                            checked={on}
                            onSelect={() => selectCounterfactual(v.cond.id, on ? null : opt.id)}
                            title={opt.chipLabel.replace(/^\+\s*/, "")}
                            desc={
                              <>
                                  <span className="font-medium text-ink-2">{t("gap.ifAdded")}</span> {opt.effectBadge}
                              </>
                            }
                            foot={
                              opt.sideCheckBadge ? (
                                <span className="mm-side-check">
                                  <span aria-hidden="true">↳</span> {t("gap.check")}{" "}
                                  {opt.sideCheckBadge.replace(/^↳\s*/, "")}
                                </span>
                              ) : undefined
                            }
                            data-anchor={`cf:${opt.id}`}
                            data-lit={lit(Boolean(anchor && anchor.cfId === opt.id))}
                            {...anchorHandlers(onAnchor, target)}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {evaluation.hasInternalOrderConflict ? (
                <p className="mm-conflict" role="note">
                  {evaluation.conflictNotice || t("mirror.conflictNote")}
                </p>
              ) : null}

              {evaluation.activePatches.length > 0 ? (
                <div className="mm-preview" aria-live="polite">
                  <p className="mm-t-xs">{t("gap.preview")}</p>
                  <p className="mm-docline">{rowTitle(c)}</p>
                  {evaluation.activePatches.map((p) => {
                    const cfId = p.selectedOption.id;
                    const target: ProvAnchor = { turnIds: p.turnId ? [p.turnId] : [], rowId: c.rowId, cfId };
                    const on = Boolean(anchor && (anchor.cfId === cfId || anchorHitsTurns(anchor, [p.turnId])));
                    return (
                      <div
                        key={p.conditionId}
                        className="mm-docline-add"
                        data-anchor={`cf:${cfId}`}
                        data-lit={lit(on)}
                        {...anchorHandlers(onAnchor, target)}
                      >
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span className="min-w-0">{p.selectedOption.patchLine}</span>
                          {p.timestamp ? (
                            <button
                              type="button"
                              className="mm-ts-chip"
                              data-tone="added"
                              onClick={() => onInspect(c.rowId, p.turnId)}
                              aria-label={t("mirror.patchFrom", { ts: p.timestamp })}
                            >
                              {p.timestamp}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </section>
          ) : null}

          {showTeam && hotspot?.mediatedSummary ? (
            <section className="mm-gap-sec">
              <h3 className="mm-gap-label">{t("inspector.team")}</h3>
              <p className="mm-t-body">{mask(hotspot.mediatedSummary)}</p>
              {isResearchMode && studyCondition === "C2" ? (
                <Fold inset title={t("probe.title")} defaultOpen>
                  <div className="space-y-4">
                    {probeLocked ? <p className="mm-help !text-ink">{t("probe.locked")}</p> : null}
                    {(["W1", "W2", "W3"] as const).map((key) => (
                      <div key={key} className="space-y-2">
                        <p id={`gap-probe-${c.rowId}-${key}`} className="text-[0.9375rem] leading-6 text-ink">
                          {t(`probe.${key}`)}
                        </p>
                        <LikertScale
                          labelId={`gap-probe-${c.rowId}-${key}`}
                          value={rating[key]}
                          disabled={probeLocked}
                          onChange={(v) => setWithinModeProbeItem(mediationMode, key, v, hotspot.id)}
                        />
                      </div>
                    ))}
                  </div>
                </Fold>
              ) : null}
            </section>
          ) : null}

          {showProbe && probe ? (
            <div className="mm-gap-sec">
              <ExecutionProbe key={probe.rowId} probe={probe} />
            </div>
          ) : null}

          {contestedReason ? <p className="mm-margin-note">{contestedReason}</p> : null}

          <div className="mm-gapcard-foot">
            {showTeam && c.teamSignalLabel ? (
              <span className="mm-help">{c.teamSignalLabel}</span>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => onInspect(c.rowId, null)} className="mm-textlink text-[0.9375rem]">
              {t("gap.evidence")}
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : contestedReason ? (
        <p className="mm-margin-note mx-5 mb-4">{contestedReason}</p>
      ) : null}
    </article>
  );
}

/** "toneOf" builder: me = solid ink, everyone else by roster position. */
export function makePeopleDisplay(params: {
  speakers: string[];
  focusPerson: string;
  nameOf: (raw: string) => string;
  masked: boolean;
}): PeopleDisplay {
  const { speakers, focusPerson, nameOf, masked } = params;
  const others = speakers.filter((s) => s.trim().toLowerCase() !== focusPerson.trim().toLowerCase()).map(nameOf);
  return {
    nameOf,
    toneOf: (display, isFocus) => whoTone(display, others, isFocus),
    labelOf: (display) => (masked ? aliasInitial(display) : undefined),
  };
}
