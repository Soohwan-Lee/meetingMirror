"use client";

import { useState, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type {
  DecisionLedgerRow,
  DivergenceHeroSpec,
  ExecutionSlot,
  MinutesExecutionAudit,
  ProofQuoteItem,
  RoleReading,
  RowCollisionResult,
  RowRepairEvaluation,
  TopicActionOption,
} from "@/lib/ledger";
import { aliasInitial, quoteVariant, rowTitle, type ConditionView } from "./SummaryDocument";
import {
  ArrowRightIcon,
  BubbleIcon,
  CheckIcon,
  ChevronDownIcon,
  DocLineIcon,
  EditPenIcon,
  ForkIcon,
  PlusLineIcon,
} from "./icons";
import {
  AvatarStack,
  Bubble,
  Button,
  Chip,
  DocLine,
  FlowLane,
  OptionCard,
  Pills,
  Tabs,
  tabPanelProps,
  type ChipTone,
  type FlowStep,
} from "./primitives";
import { anchorHandlers, anchorHitsTurns, lit, whoTone, type ProvAnchor, type ProvAnchorProps, type WhoTone } from "./lib";
import { RewriteDesk, TomorrowReplay, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

type TomorrowTab = "order" | "replay";
type FixMode = "pick" | "edit";

/*
 * Step 3 building blocks.
 *
 * DivergenceHero — the one line where two people's tomorrows split most,
 * drawn as a fork into two lanes, with the remark that caused it.
 *
 * GapCard — one card per line of the notes:
 *   header   the notes line, a status chip, who forks
 *   slots    what the line states vs. what was raised and never settled
 *   said     the actual remarks as chat bubbles (torn when cut off)
 *   tomorrow two lanes of "what I do first", grounded in a remark
 *   add      option cards that add one line to the notes (emerald wipe)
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

/** Two lanes (mine vs. counterpart), snapping to emerald once the repair lines them up. */
function ForkLanes({
  mine,
  counterpart,
  composed,
  people,
  size = "md",
}: {
  mine: RoleReading;
  counterpart: RoleReading;
  composed: { firstStep: string; secondStep?: string } | null;
  people: PeopleDisplay;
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
            who={people.toneOf(r.speaker, r.isFocus)}
            avatarLabel={people.labelOf(r.speaker)}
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

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */

export function DivergenceHero({
  hero,
  composed,
  people,
  causeQuote,
  onSeeTalk,
}: {
  hero: DivergenceHeroSpec;
  composed: { firstStep: string; secondStep?: string } | null;
  people: PeopleDisplay;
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

        <ForkLanes mine={hero.mine} counterpart={hero.counterpart} composed={composed} people={people} size="lg" />

        <div className="mm-hero-cause">
          <div className="mm-hero-cause-text space-y-3">
            <p className="text-[14px] leading-[22px] text-ink-2">{hero.causeSummary}</p>
            {causeQuote ? (
              <Bubble
                name={causeQuote.name}
                who={causeQuote.who}
                avatarLabel={causeQuote.avatarLabel}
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
): { tone: ChipTone; label: string; icon?: ReactNode } {
  if (audit.verdict === "repaired") {
    return { tone: "added", label: audit.verdictLabel, icon: <CheckIcon className="h-3 w-3" /> };
  }
  if (audit.verdict === "executable" && c.kind !== "plan-split") {
    return { tone: "added", label: audit.verdictLabel, icon: <CheckIcon className="h-3 w-3" /> };
  }
  if (c.kind === "aligned") return { tone: "added", label: t("gap.chipSame"), icon: <CheckIcon className="h-3 w-3" /> };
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
            className="mm-slot"
            data-state={open ? "open" : "stated"}
            data-kind={s.kind}
            data-lit={lit(on)}
            title={open ? s.blankPrompt ?? undefined : undefined}
          >
            {open ? (
              <span className="mm-slot-dot" aria-hidden="true" />
            ) : (
              <CheckIcon className="h-3 w-3 shrink-0" />
            )}
            <span>
              <span className="mm-slot-label">{open ? t("gap.slotOpen", { label: s.label }) : `${s.label}:`}</span>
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
  open,
  selected,
  people,
  choice,
  showTeam,
  hasMergedTeamPackets = false,
  openTotal = 0,
  openRemaining = 0,
  composed: composedOverride,
  workbench = null,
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
  open: boolean;
  selected: boolean;
  people: PeopleDisplay;
  choice: InlineChoice | null;
  showTeam: boolean;
  /** True once at least one teammate packet has been merged (general mode only shows team signals then). */
  hasMergedTeamPackets?: boolean;
  /** Open conditions on this line (0 when resolved). */
  openTotal?: number;
  /** Open conditions not yet covered by a picked line or a direct rewrite. */
  openRemaining?: number;
  /** Shared order once the line is repaired (proposal or direct rewrite). */
  composed?: { firstStep: string; secondStep?: string } | null;
  /** Tomorrow replay + live rewrite. Null in study conditions so they stay pure. */
  workbench?: TomorrowWorkbenchData | null;
  onToggle: () => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
} & ProvAnchorProps) {
  const { t } = useLang();
  const { selectCounterfactual } = useMeetingMirror();
  const aligned = isRowExecutableAligned(c, audit);
  const status =
    workbench && openTotal > 0
      ? audit.verdict === "repaired" || openRemaining === 0
        ? { tone: "added" as ChipTone, label: t("gap.chipFilled"), icon: <CheckIcon className="h-3 w-3" /> }
        : { tone: "gap" as ChipTone, label: t("gap.chipOpenN", { n: openRemaining }), icon: undefined }
      : statusChip(c, audit, t);
  const pair = audit.primaryPair;
  const composed = composedOverride ?? evaluation.composedTrack;
  const [tab, setTab] = useState<TomorrowTab>("replay");
  const [fixMode, setFixMode] = useState<FixMode>("pick");
  const editing = Boolean(workbench) && fixMode === "edit";
  const activeTab: TomorrowTab = workbench ? tab : "order";
  const tabBase = `tmr-${c.rowId}`;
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

  const isRowResolved = row?.resolution.status === "resolved";
  const visibleSlots = workbench
    ? audit.slots
        .filter((s) => s.conditionId !== null || s.state === "raised-unsettled")
        .flatMap((s) => {
          if (s.state !== "raised-unsettled") return [s];
          const patch = s.conditionId
            ? evaluation.activePatches.find((p) => p.conditionId === s.conditionId)
            : undefined;
          if (patch) {
            return [
              {
                ...s,
                state: "stated" as const,
                value: patch.selectedOption.chipLabel.replace(/^\+\s*/, "").trim(),
              },
            ];
          }
          if (isRowResolved) return [];
          return [s];
        })
    : audit.slots;
  const rowFilled =
    isRowResolved || audit.verdict === "repaired" || (Boolean(workbench) && openTotal > 0 && openRemaining === 0);
  const showSlotsBand = visibleSlots.length > 0 || (!open && !aligned && !rowFilled);
  const hasActiveRewrite = Boolean(workbench?.rewrite && workbench.liveEval.isEdited);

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
              <ForkIcon className="h-3.5 w-3.5" />
              <AvatarStack people={forkPeople} />
            </span>
          ) : null}
          <ChevronDownIcon className="mm-gapcard-chev h-4 w-4" />
        </span>
      </button>

      {showSlotsBand ? (
        <div className="mm-gapcard-slots">
          <SlotStrip slots={visibleSlots} rowId={c.rowId} onInspect={onInspect} anchor={anchor} onAnchor={onAnchor} />
          {!open && !aligned && !rowFilled ? <p className="mm-gapcard-hint">{c.headline}</p> : null}
        </div>
      ) : null}

      {open ? (
        <div id={bodyId} className="mm-gapcard-body">
          {quotes.length > 0 ? (
            <section className="mm-gap-sec">
              <h3 className="mm-gap-label">
                <BubbleIcon className="h-4 w-4" />
                {workbench ? t("gap.saidMissing") : t("gap.said")}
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
                      who={d.who}
                      avatarLabel={d.avatarLabel}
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

          {!aligned && (pair || (c.myTrack && c.altTrack && !altHidden) || workbench) ? (
            <section className="mm-gap-sec">
              <div className="mm-gap-sec-head">
                <h3 className="mm-gap-label">
                  <ForkIcon className="h-4 w-4" />
                  {workbench ? t("gap.tomorrowIfLeft") : t("gap.tomorrow")}
                  {composed ? (
                    <Chip tone="added" icon={<CheckIcon className="h-3 w-3" />} className="ml-1">
                      {t("gap.snapped")}
                    </Chip>
                  ) : pair && (pair.mine.firstStep ?? "") !== (pair.counterpart.firstStep ?? "") ? (
                    <Chip tone="cut" className="ml-1">
                      {t("gap.stepDiffers")}
                    </Chip>
                  ) : null}
                </h3>
                {workbench ? (
                  <Tabs<TomorrowTab>
                    idBase={tabBase}
                    label={t("gap.tabsAria")}
                    value={activeTab}
                    onChange={setTab}
                    options={[
                      { value: "replay", label: t("gap.tabReplay") },
                      { value: "order", label: t("gap.tabOrder") },
                    ]}
                  />
                ) : null}
              </div>

              {workbench && activeTab === "replay" ? (
                <div {...tabPanelProps(tabBase, "replay")} className="mm-tab-panel">
                  <TomorrowReplay storyboard={workbench.storyboard} />
                </div>
              ) : null}

              {activeTab === "order" ? (
              <div {...(workbench ? tabPanelProps(tabBase, "order") : {})} className="mm-tab-panel">
              {pair ? (
                <>
                  <ForkLanes mine={pair.mine} counterpart={pair.counterpart} composed={composed} people={people} />
                  {!composed ? <p className="mm-help">{pair.splitReason}</p> : null}
                </>
              ) : c.myTrack && c.altTrack ? (
                <div className="mm-fork" data-snapped={composed ? "true" : undefined}>
                  <div className="mm-fork-lane" data-tone={composed ? "same" : "me"}>
                    <FlowLane
                      name={t("track.me")}
                      who="me"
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
                      who="anon"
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
              {!workbench && choice && choice.options.length > 0 ? (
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
              </div>
              ) : null}
            </section>
          ) : null}

          {!aligned && (choosable.length > 0 || (workbench && openTotal > 0)) ? (
            <section className="mm-gap-sec" data-fix-zone={workbench ? "true" : undefined}>
              {workbench ? (
                <div className="mm-gap-sec-head">
                  <h3 className="mm-gap-label">
                    <PlusLineIcon className="h-4 w-4" />
                    {t("gap.fixZone")}
                  </h3>
                  <button
                    type="button"
                    className="mm-fix-mode"
                    aria-expanded={editing}
                    aria-controls={`fix-${c.rowId}`}
                    onClick={() => setFixMode(editing ? "pick" : "edit")}
                  >
                    {!editing && hasActiveRewrite ? (
                      <span className="mm-fix-mode-dot" aria-hidden="true" />
                    ) : null}
                    {editing ? t("gap.fixPick") : t("gap.fixWrite")}
                    {!editing && hasActiveRewrite ? (
                      <span className="sr-only"> · {t("gap.rewriteActive")}</span>
                    ) : null}
                  </button>
                </div>
              ) : (
                <h3 className="mm-gap-label">
                  <PlusLineIcon className="h-4 w-4" />
                  {t("gap.addLine")}
                </h3>
              )}
              <div id={workbench ? `fix-${c.rowId}` : undefined} className={workbench ? "mm-fix-body" : "contents"}>
              {workbench && editing ? (
                <RewriteDesk rowId={c.rowId} data={workbench} onSeeReplay={() => setTab("replay")} />
              ) : null}
              {!editing ? choosable.map((v) => {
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
                              workbench ? (
                                opt.effectBadge
                              ) : (
                                <>
                                  <span className="font-medium text-ink-2">{t("gap.ifAdded")}</span> {opt.effectBadge}
                                </>
                              )
                            }
                            foot={
                              !workbench && opt.sideCheckBadge ? (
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
              }) : null}

              {!editing && evaluation.hasInternalOrderConflict ? (
                <p className="mm-conflict" role="note">
                  {evaluation.conflictNotice || t("mirror.conflictNote")}
                </p>
              ) : null}

              {!editing && hasActiveRewrite && workbench?.rewrite ? (
                <div className="mm-rewrite-pill">
                  <EditPenIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0">
                    <span className="mm-rewrite-pill-label">{t("gap.rewriteActive")}</span> {workbench.rewrite}
                  </span>
                  <button type="button" className="mm-rewrite-pill-act" onClick={() => setFixMode("edit")}>
                    {t("gap.rewriteOpen")}
                  </button>
                </div>
              ) : null}

              {!editing && evaluation.activePatches.length > 0 ? (
                <div className="mm-preview" aria-live="polite">
                  <p className="mm-t-xs">{t("gap.preview")}</p>
                  <div className="mm-docline">
                    <DocLineIcon className="h-4 w-4" />
                    <div className="min-w-0">{rowTitle(c)}</div>
                  </div>
                  {evaluation.activePatches.map((p, i) => {
                    const cfId = p.selectedOption.id;
                    const target: ProvAnchor = { turnIds: p.turnId ? [p.turnId] : [], rowId: c.rowId, cfId };
                    const on = Boolean(anchor && (anchor.cfId === cfId || anchorHitsTurns(anchor, [p.turnId])));
                    return (
                      <div
                        key={p.conditionId}
                        className="mm-docline-add"
                        data-anchor={`cf:${cfId}`}
                        data-lit={lit(on)}
                        style={{ animationDelay: `${i * 80}ms` }}
                        {...anchorHandlers(onAnchor, target)}
                      >
                        <PlusLineIcon className="h-4 w-4" />
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span className="text-[12px] font-semibold">{t("done.addedLabel")}</span>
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
              </div>
            </section>
          ) : null}

          {contestedReason ? <p className="mm-margin-note">{contestedReason}</p> : null}

          <div className="mm-gapcard-foot">
            {showTeam && c.teamSignalLabel && (!workbench || hasMergedTeamPackets) ? (
              <span className="mm-help">{c.teamSignalLabel}</span>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => onInspect(c.rowId, null)} className="mm-textlink text-[13px]">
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

/** "toneOf" builder: me = cobalt, everyone else by roster position. */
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
