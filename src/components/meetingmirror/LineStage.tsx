"use client";

import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  extractQuoteTriggerPhrase,
  getTopicConditionalProbe,
  type CounterfactualOption,
  type DecisionLedgerRow,
  type MinutesExecutionAudit,
  type RowCollisionResult,
  type RowRepairEvaluation,
} from "@/lib/ledger";
import type { MessageKey } from "@/i18n/messages";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon } from "./icons";
import { Button } from "./primitives";
import { StatusDot, type StatusTone } from "./DotMap";
import { ExecutionProbe } from "./ExecutionProbe";
import { WhoFirst, type DisplayQuote, type PeopleDisplay } from "./GapCard";
import { bareProposal, chipText } from "./marks";
import { maskProbe, useSpeakerMask, type ConditionView } from "./SummaryDocument";
import { TomorrowTrack, type TomorrowInteractivePatch } from "./TomorrowTrack";
import { LiveChecks, useRewriteDraft, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

/*
 * One decision at a time on one sheet:
 *   1. The decision line with clickable inline [○ blank / + filled] cloze chips
 *      and an interactive Tomorrow Collision Timeline wired directly to the active
 *      missing condition, plus a trigger-highlighted 1-line evidence quote.
 *   2. One active missing condition at a time with Verb-Formula option cards;
 *      completing a condition collapses it neatly into its inline '+' chip.
 *   3. Optional team recheck (shut until asked for).
 */

const QUOTE_PRIORITY = ["cutoff", "concern", "question", "answer", "closure"] as const;

export type StageNext = { label: string; quiet: boolean; onClick: () => void };

function formatResolvedTrack(opt: CounterfactualOption): string {
  return opt.resolvedTrack.secondStep
    ? `${opt.resolvedTrack.firstStep} → ${opt.resolvedTrack.secondStep}`
    : opt.resolvedTrack.firstStep;
}

/* Second options that don't sit right before the first step. Listed by id, never read from the wording. */
const SENT_SEPARATELY: ReadonlySet<string> = new Set(["cf-pilot-3-phase2", "cf-pilot-3-split"]);
const AFTER_START_RE =
  /^cf-(?:pilot-4-audit|pilot-5-walk|critique-3-checkpoint|advisor-1-optional|incident-1-follow|incident-2-dash|incident-3-review)$|-(?:checkpoint-date|phase-split|async-note)$/;
const ALONGSIDE_RE = /^cf-(?:critique-1-skip|critique-2-ab|advisor-3-prep)$|-(?:shared-check|parallel-qa)$/;
const CUSTOM_PARALLEL_RE = /^cf-(?!pilot-|critique-|advisor-|incident-).*-parallel$/;

/** Where the option puts its step, in the words of what it really does. */
function slotTagKey(opt: CounterfactualOption): MessageKey {
  if (SENT_SEPARATELY.has(opt.id)) return "tmr.slotSplitLater";
  if (opt.posture === "gate") return "tmr.slotBefore";
  if (AFTER_START_RE.test(opt.id)) return "tmr.slotAfterStart";
  if (ALONGSIDE_RE.test(opt.id) || CUSTOM_PARALLEL_RE.test(opt.id)) return "tmr.slotAlongside";
  return "tmr.slotJustBefore";
}

function renderHighlightedQuote(text: string, phrase: string | null): ReactNode {
  if (!phrase) return text;
  const idx = text.indexOf(phrase);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="mm-quote-hl">{phrase}</mark>
      {text.slice(idx + phrase.length)}
    </>
  );
}

export function LineStage({
  collision: c,
  row,
  audit,
  quotes,
  views,
  evaluation,
  workbench,
  composed,
  coveredIds,
  openTotal,
  openRemaining,
  people,
  teamNote,
  position,
  tones,
  index,
  headingRef,
  next,
  onBack,
  onInspect,
}: {
  collision: RowCollisionResult;
  row: DecisionLedgerRow | undefined;
  audit: MinutesExecutionAudit;
  quotes: DisplayQuote[];
  views: ConditionView[];
  evaluation: RowRepairEvaluation;
  workbench: TomorrowWorkbenchData;
  composed: { firstStep: string; secondStep?: string } | null;
  /** Conditions the user's own sentence already covers. */
  coveredIds: ReadonlySet<string>;
  openTotal: number;
  /** Conditions still without a sentence. */
  openRemaining: number;
  people: PeopleDisplay;
  teamNote: string | null;
  /** "Decision 01 / 03" */
  position: string;
  /** Where every decision stands, for the progress marks. */
  tones: StatusTone[];
  index: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  next: StageNext;
  onBack: () => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
}) {
  const { t, lang } = useLang();
  const {
    presetId,
    selectCounterfactual,
    rowVerificationStates,
    probesByRow,
    setDecisionResolution,
    conditionalProbes,
    recheckProbes,
  } = useMeetingMirror();
  const [editing, setEditing] = useState(false);
  const [whoView, setWhoView] = useState(false);
  // Condition explicitly opened by the user (e.g. via an inline cloze chip or "Change").
  const [focusedCondId, setFocusedCondId] = useState<string | null>(null);
  // Open from the start only if this line already has an answer. Sample answers don't count.
  const [probeOpen, setProbeOpen] = useState(
    () =>
      Boolean(conditionalProbes[c.rowId] || recheckProbes[c.rowId]) ||
      rowVerificationStates[c.rowId]?.stage === "recheck-verified",
  );
  const { text, push } = useRewriteDraft(workbench);
  const { mask } = useSpeakerMask();
  const probe = useMemo(
    () => (row ? maskProbe(probesByRow[row.id] ?? getTopicConditionalProbe({ presetId, row, lang }), mask) : null),
    [probesByRow, presetId, row, lang, mask],
  );
  const trayRef = useRef<HTMLDivElement>(null);

  const { storyboard, rewrite, original, sample, liveEval } = workbench;
  // While picked sentences clash, a mark made by hand never hides the way to fix them.
  const hasConflict = Boolean(evaluation.hasInternalOrderConflict);
  const confirmed = row?.resolution.status === "resolved" && !hasConflict;
  const verification = rowVerificationStates[c.rowId];
  const verified = verification?.stage === "recheck-verified" && !hasConflict;
  // Closed by hand: not the same thing as rechecked by the team.
  const selfMarked = verification?.stage === "self-marked" && !hasConflict;
  const fixed = storyboard.mode === "repaired";
  const canMark = openTotal > 0;
  // When an edited custom rewrite is authoritative, stale card selections never display as active coverage.
  const effectiveViews = useMemo(
    () => (liveEval.isEdited ? views.map((v) => ({ ...v, selected: null })) : views),
    [liveEval.isEdited, views],
  );
  const choosable = canMark
    ? effectiveViews.filter((v) => v.options.length > 0 && !(coveredIds.has(v.cond.id) && !v.selected))
    : [];
  const firstEmpty = choosable.find((v) => !v.selected) ?? null;
  const focusedView = focusedCondId ? choosable.find((v) => v.cond.id === focusedCondId) ?? null : null;
  // Active single condition shown in Section 2 (unless a conflict keeps all conflicting rows visible).
  const activeView = focusedView ?? firstEmpty;
  const allFilledNoConflict =
    canMark &&
    !hasConflict &&
    openRemaining === 0 &&
    focusedView === null &&
    (fixed || verified) &&
    (choosable.some((v) => v.selected) || liveEval.isEdited);

  // Screen-reader-only announcement when a condition is picked (visual feedback lives in the inline chips + timeline).
  const srFeedback =
    !choosable.some((v) => v.selected) || liveEval.isEdited || hasConflict || verified
      ? ""
      : openRemaining === 0 && verification?.modelAligned
        ? t("gap.s2Filled")
        : firstEmpty
          ? t("gap.s2More")
          : "";

  const hasPair = Boolean(audit.primaryPair || (c.myTrack && c.altTrack));
  const contested =
    row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : null;
  const quote = [...quotes].sort((x, y) => QUOTE_PRIORITY.indexOf(x.q.role) - QUOTE_PRIORITY.indexOf(y.q.role))[0];
  const rowConditionHints = views.map((v) => v.cond.label).join(" ");
  const quoteTrigger = quote
    ? extractQuoteTriggerPhrase(quote.text, rowConditionHints, lang)
    : null;

  // A line closed by hand isn't called fine: only its morning is shown.
  const reasonTitle = !canMark
    ? selfMarked
      ? t("gap.tomorrowFine")
      : t("gap.s1Fine")
    : fixed
      ? t("gap.s1Filled")
      : t("gap.s1Open");
  const headingId = `stage-${c.rowId}`;
  const fillId = `fill-${c.rowId}`;
  const checkId = `check-${c.rowId}`;
  const showProbe = probe && (openTotal > 0 || verified || (selfMarked && Boolean(row?.openConditions.length)));

  /** When the pressed control goes away, focus moves to what took its place in section 2. */
  function keepFocus(pressed: HTMLElement) {
    requestAnimationFrame(() => {
      if (pressed.isConnected) return;
      const to =
        trayRef.current?.querySelector<HTMLElement>(".mm-stage-option") ??
        trayRef.current?.querySelector<HTMLElement>(".mm-stage-done-title") ??
        headingRef.current;
      to?.focus({ preventScroll: true });
      to?.scrollIntoView({ block: "nearest" });
    });
  }

  // The timeline's own places call this directly: TomorrowTrack looks after its focus.
  function handleSelectOption(condId: string, optId: string, alreadyOn: boolean) {
    // selectCounterfactual atomically clears any active custom rewrite for this row before applying the explicit pick.
    selectCounterfactual(condId, alreadyOn ? null : optId);
    // Auto-collapse just-completed condition so the next open condition steps forward.
    if (!alreadyOn) {
      setFocusedCondId((cur) => (cur === condId ? null : cur));
    }
  }

  function activateCondition(condId: string) {
    setEditing(false);
    setFocusedCondId((cur) => (cur === condId && effectiveViews.find((v) => v.cond.id === condId)?.selected ? null : condId));
    requestAnimationFrame(() => {
      const el = document.getElementById(`cond-${condId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      el?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    });
  }

  // Interactive patch target wired directly into TomorrowTrack's dropped stop.
  const patchTarget = activeView ?? (hasConflict ? choosable[0] ?? null : null);
  const interactivePatch: TomorrowInteractivePatch | null =
    !editing && canMark && !confirmed && !selfMarked && patchTarget && patchTarget.options.length > 0
      ? {
          conditionLabel: patchTarget.cond.label,
          slots: patchTarget.options.map((opt) => {
            const on = patchTarget.selected?.id === opt.id;
            return {
              id: opt.id,
              placement: opt.posture === "parallel" ? "just-before" : "before",
              label: chipText(opt.chipLabel),
              track: formatResolvedTrack(opt),
              slotTag: t(slotTagKey(opt)),
              selected: on,
              onSelect: () => handleSelectOption(patchTarget.cond.id, opt.id, on),
            };
          }),
        }
      : null;

  const filledDiffs =
    !hasConflict && !editing && !liveEval.isEdited
      ? effectiveViews.filter((v) => v.selected && !(coveredIds.has(v.cond.id) && !v.selected))
      : [];

  const shownConditions = hasConflict
    ? choosable
    : activeView
      ? [activeView]
      : [];

  return (
    <section
      className="mm-stage"
      aria-labelledby={headingId}
      data-fixed={(selfMarked ? verification.modelAligned : fixed || !canMark) ? "true" : undefined}
    >
      {/* 1. The decision line, inline [○ blank / + filled] cloze chips, and interactive tomorrow timeline */}
      <div className="mm-stage-sec mm-stage-reason" data-step="1">
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="mm-stage-line">
          {liveEval.isEdited && rewrite ? rewrite : original}
        </h2>

        {/* Evidence-bound inline cloze chips */}
        {canMark && !editing && effectiveViews.length > 0 ? (
          <div className="mm-stage-cloze-wrap">
            <div className="mm-stage-cloze" role="group" aria-label={t("gap.s2Title")}>
              {effectiveViews.map((v) => {
                const byRewrite = coveredIds.has(v.cond.id) && !v.selected;
                const isSelected = Boolean(v.selected);
                const isConflictChip = hasConflict && isSelected;
                const isOpen = !isSelected && !byRewrite;
                const canClick = v.options.length > 0 && !byRewrite;
                const isActive = activeView?.cond.id === v.cond.id && !allFilledNoConflict;
                const state = isConflictChip
                  ? "conflict"
                  : isOpen
                    ? "open"
                    : verified
                      ? "done"
                      : "filled";
                const dotTone: StatusTone =
                  state === "open" || state === "conflict" ? "open" : state === "done" ? "done" : "filled";
                const fullDiff = v.selected ? bareProposal(v.selected.patchLine) : undefined;
                return (
                  <button
                    key={v.cond.id}
                    type="button"
                    className="mm-cloze-chip"
                    data-state={state}
                    data-active={isActive ? "true" : undefined}
                    disabled={!canClick}
                    title={fullDiff}
                    aria-pressed={canClick ? isActive : undefined}
                    onClick={() => canClick && activateCondition(v.cond.id)}
                  >
                    <StatusDot tone={dotTone} />
                    {isOpen || isConflictChip ? (
                      <>
                        <span className="mm-cloze-label">{v.cond.label}</span>
                        {isOpen ? <span className="mm-cloze-tag">{t("stage.blankChip")}</span> : null}
                      </>
                    ) : (
                      <>
                        <span className="mm-cloze-plus" aria-hidden="true">
                          +
                        </span>
                        <span className="mm-cloze-label">
                          {v.selected ? chipText(v.selected.chipLabel) : v.cond.label}
                        </span>
                        {canClick ? <span className="mm-cloze-edit">{t("stage.editPicked")}</span> : null}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            {filledDiffs.length > 0 ? (
              <ul className="mm-stage-inline-diffs" aria-label={t("done.addedLabel")}>
                {filledDiffs.map((v) => (
                  <li key={v.cond.id} className="mm-stage-inline-diff" data-tone={verified ? "done" : "filled"}>
                    <span className="mm-cloze-plus" aria-hidden="true">
                      +
                    </span>
                    <span>{bareProposal(v.selected!.patchLine)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {selfMarked && whoView && hasPair ? (
          <div className="mm-stage-marks">
            <span className="mm-pill" data-tone="self">
              {t("map.self")}
            </span>
          </div>
        ) : null}

        <div className="mm-stage-next">
          {whoView && hasPair ? (
            <>
              <h3 className="mm-tmr-title">{reasonTitle}</h3>
              <WhoFirst collision={c} audit={audit} composed={composed} people={people} />
            </>
          ) : (
            <TomorrowTrack
              storyboard={storyboard}
              title={reasonTitle}
              hideSummary
              interactivePatch={interactivePatch}
            />
          )}
        </div>

        <div className="mm-stage-said">
          {quote ? (
            <p className="mm-stage-quote">
              <span className="mm-t-ts">{quote.q.timestamp}</span>{" "}
              <strong title={quote.role || undefined}>{quote.name}</strong> &ldquo;
              {renderHighlightedQuote(quote.text, quoteTrigger)}&rdquo;
            </p>
          ) : (
            <p className="mm-stage-quote">{t("gap.noQuote")}</p>
          )}
          <div className="mm-stage-said-links">
            <button
              type="button"
              className="mm-textlink"
              onClick={() => onInspect(c.rowId, quote ? quote.q.turnId : null)}
            >
              {t("stage.showFullQuote")}
            </button>
            {hasPair ? (
              <button type="button" className="mm-textlink" onClick={() => setWhoView((v) => !v)}>
                {whoView ? t("gap.tabReplay") : t("gap.tabOrder")}
              </button>
            ) : null}
          </div>
        </div>
        {contested ? <p className="mm-margin-note">{contested}</p> : null}
        {teamNote ? <p className="mm-help">{teamNote}</p> : null}
      </div>

      {/* 2. The active missing condition (auto-collapses as conditions are filled) */}
      <div
        ref={trayRef}
        className="mm-stage-sec mm-stage-tray"
        data-step="2"
        data-collapsed={allFilledNoConflict && !editing ? "true" : undefined}
        role="group"
        aria-labelledby={fillId}
      >
        {allFilledNoConflict && !editing ? (
          <div className="mm-stage-done-bar">
            <h3 id={fillId} tabIndex={-1} className="mm-stage-done-title mm-step-h">
              <StatusDot tone={verified ? "done" : "filled"} />
              <span>{verified ? t("map.done") : t("stage.allSetCompact")}</span>
            </h3>
            <div className="mm-stage-done-actions">
              {choosable.length > 0 ? (
                <button
                  type="button"
                  className="mm-textlink"
                  onClick={(e) => {
                    setFocusedCondId(choosable[0].cond.id);
                    keepFocus(e.currentTarget);
                  }}
                >
                  {t("stage.editPicked")}
                </button>
              ) : null}
              <button
                type="button"
                className="mm-textlink"
                aria-expanded={false}
                onClick={() => setEditing(true)}
              >
                {liveEval.isEdited ? t("gap.rewriteOpen") : t("gap.fixWrite")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mm-stage-tray-head">
              <h3 id={fillId} className="mm-stage-h mm-step-h">
                {canMark ? t("gap.s2Title") : selfMarked ? t("map.self") : t("gap.fillNone")}
              </h3>
              {canMark ? (
                <button
                  type="button"
                  className="mm-textlink"
                  aria-expanded={editing}
                  onClick={(e) => {
                    setEditing((v) => !v);
                    keepFocus(e.currentTarget);
                  }}
                >
                  {editing ? t("gap.fixPick") : liveEval.isEdited ? t("gap.rewriteOpen") : t("gap.fixWrite")}
                </button>
              ) : null}
            </div>

            {editing ? (
              <div className="mm-stage-editing">
                <textarea
                  autoFocus
                  rows={3}
                  value={text}
                  onChange={(e) => push(e.target.value)}
                  aria-label={t("edit.label")}
                  spellCheck={false}
                  className="mm-field mm-stage-edit"
                />
                <LiveChecks liveEval={liveEval} />
                <div className="mm-stage-links">
                  {text.trim() !== sample.trim() ? (
                    <Button variant="secondary" size="sm" onClick={() => push(sample)}>
                      {t("edit.sample")}
                    </Button>
                  ) : null}
                  {rewrite !== null ? (
                    <Button variant="quiet" size="sm" onClick={() => push(original)}>
                      {t("edit.reset")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : !canMark ? (
              <>
                <p className="mm-stage-fine">
                  {verified ? t("map.done") : confirmed ? t("gap.lineConfirmed") : t("gap.lineFine")}
                </p>
                {selfMarked && row && row.openConditions.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setDecisionResolution(row.id, { status: "needs-check" });
                      // This button goes away, so focus returns to the line.
                      headingRef.current?.focus({ preventScroll: true });
                    }}
                  >
                    {t("gap.reopen")}
                  </Button>
                ) : null}
              </>
            ) : (
              <>
                {liveEval.isEdited ? (
                  <p className="mm-stage-status" aria-live="polite">
                    <span>{liveEval.statusLabel}</span>
                    <button type="button" className="mm-textlink" onClick={() => push(original)}>
                      {t("gap.rewriteClear")}
                    </button>
                  </p>
                ) : choosable.length === 0 ? (
                  <p className="mm-stage-fine">{t("gap.noSuggestion")}</p>
                ) : null}

                {shownConditions.map((v) => (
                  <div key={v.cond.id} id={`cond-${v.cond.id}`} className="mm-stage-choice">
                    <p className="mm-stage-cond">
                      <StatusDot tone={!v.selected || hasConflict ? "open" : verified ? "done" : "filled"} />
                      <span className="sr-only">
                        {!v.selected || hasConflict ? t("map.open") : verified ? t("map.done") : t("map.waiting")}:{" "}
                      </span>
                      <span>{v.cond.label}</span>
                      {focusedView?.cond.id === v.cond.id && v.selected && !hasConflict ? (
                        <button
                          type="button"
                          className="mm-textlink mm-stage-cond-done"
                          onClick={(e) => {
                            setFocusedCondId(null);
                            keepFocus(e.currentTarget);
                          }}
                        >
                          {t("personal.doneEdit")}
                        </button>
                      ) : null}
                    </p>
                    <div
                      className="mm-stage-options"
                      role="group"
                      aria-label={t("gap.fillAria", { label: v.cond.label })}
                    >
                      {v.options.map((opt) => {
                        const on = v.selected?.id === opt.id;
                        const fullSentence = bareProposal(opt.patchLine);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className="mm-stage-option"
                            aria-pressed={on}
                            title={fullSentence}
                            onClick={(e) => {
                              handleSelectOption(v.cond.id, opt.id, on);
                              keepFocus(e.currentTarget);
                            }}
                          >
                            <span className="mm-stage-option-title">{chipText(opt.chipLabel)}</span>
                            <span className="mm-stage-option-mark" aria-hidden="true">
                              {on ? <CheckIcon className="h-3 w-3" /> : null}
                            </span>
                            <span className="mm-stage-option-formula">{formatResolvedTrack(opt)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {hasConflict ? (
                  <p className="mm-conflict" role="note">
                    {evaluation.conflictNotice || t("mirror.conflictNote")}
                  </p>
                ) : null}
              </>
            )}
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {srFeedback}
        </span>
      </div>

      {/* 3. Would everyone start the same way? Optional, so it waits to be opened. */}
      {showProbe ? (
        <div className="mm-stage-sec mm-stage-check" data-step="3" data-open={probeOpen ? "true" : undefined}>
          <h3>
            <button
              type="button"
              className="mm-stage-check-btn"
              aria-expanded={probeOpen}
              aria-controls={probeOpen ? checkId : undefined}
              onClick={() => setProbeOpen((v) => !v)}
            >
              <span className="mm-stage-check-text">
                <span className="mm-stage-h mm-step-h">
                  {verification?.modelAligned ? t("gap.s3Recheck") : t("gap.s3Title")}
                </span>
                <span className="mm-pill">{t("gap.optional")}</span>
                <span className="mm-help">{t("gap.s3Help")}</span>
              </span>
              <ChevronDownIcon className="mm-fold-chev h-4 w-4" />
            </button>
          </h3>
          {probeOpen ? (
            <div id={checkId} className="mm-stage-check-body">
              <ExecutionProbe key={probe.rowId} probe={probe} embedded />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mm-stage-bar">
        <button type="button" className="mm-icon-btn mm-stage-back" aria-label={t("common.back")} onClick={onBack}>
          <ArrowLeftIcon className="h-[18px] w-[18px]" />
        </button>
        <div className="mm-stage-where">
          <span className="mm-stage-pos">{position}</span>
          <span className="mm-stage-steps" aria-hidden="true">
            {tones.map((tone, i) => (
              <span key={i} data-tone={tone} data-active={i === index ? "true" : undefined} />
            ))}
          </span>
        </div>
        <Button variant={next.quiet ? "secondary" : "primary"} className="mm-stage-go" onClick={next.onClick}>
          {next.label}
        </Button>
      </div>
    </section>
  );
}
