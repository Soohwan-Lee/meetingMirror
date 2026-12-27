"use client";

import { useMemo, useState, type RefObject } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  getTopicConditionalProbe,
  type DecisionLedgerRow,
  type MinutesExecutionAudit,
  type RowCollisionResult,
  type RowRepairEvaluation,
} from "@/lib/ledger";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon } from "./icons";
import { Button } from "./primitives";
import { StatusDot, type StatusTone } from "./DotMap";
import { ExecutionProbe } from "./ExecutionProbe";
import { WhoFirst, type DisplayQuote, type PeopleDisplay } from "./GapCard";
import { bareProposal, chipText } from "./marks";
import type { ConditionView } from "./SummaryDocument";
import { TomorrowTrack } from "./TomorrowTrack";
import { LiveChecks, useRewriteDraft, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

/*
 * One decision at a time on one sheet, in three numbered sections: why the line
 * could play out two ways, the condition to write in, and (optional, shut until
 * asked for) whether teammates would start the same way. Nothing advances on
 * its own.
 */

const QUOTE_PRIORITY = ["cutoff", "concern", "question", "answer", "closure"] as const;

export type StageNext = { label: string; quiet: boolean; onClick: () => void };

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
  // Conditions unfolded by hand or answered here: they stay put, so focus is never lost.
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(() => new Set<string>());
  // Open from the start only if this line already has an answer. Sample answers don't count.
  const [probeOpen, setProbeOpen] = useState(
    () =>
      Boolean(conditionalProbes[c.rowId] || recheckProbes[c.rowId]) ||
      rowVerificationStates[c.rowId]?.stage === "recheck-verified",
  );
  const { text, push } = useRewriteDraft(workbench);
  const probe = useMemo(
    () => (row ? (probesByRow[row.id] ?? getTopicConditionalProbe({ presetId, row, lang })) : null),
    [probesByRow, presetId, row, lang],
  );

  const { storyboard, rewrite, original, sample, liveEval } = workbench;
  const confirmed = row?.resolution.status === "resolved";
  const verification = rowVerificationStates[c.rowId];
  const verified = verification?.stage === "recheck-verified";
  // Closed by hand: not the same thing as rechecked by the team.
  const selfMarked = verification?.stage === "self-marked";
  const fixed = storyboard.mode === "repaired";
  const canMark = openTotal > 0;
  const choosable = canMark
    ? views.filter((v) => v.options.length > 0 && !(coveredIds.has(v.cond.id) && !v.selected))
    : [];
  const firstEmptyId = choosable.find((v) => !v.selected)?.cond.id ?? null;
  const isUnfolded = (v: ConditionView) =>
    Boolean(v.selected) || v.cond.id === firstEmptyId || unfolded.has(v.cond.id);
  // What just happened, in one amber line. A clash in the order has its own notice instead.
  const feedback =
    !choosable.some((v) => v.selected) || liveEval.isEdited || evaluation.hasInternalOrderConflict || verified
      ? null
      : openRemaining === 0 && verification?.modelAligned
        ? t("gap.s2Filled")
        : firstEmptyId
          ? t("gap.s2More")
          : null;
  const hasPair = Boolean(audit.primaryPair || (c.myTrack && c.altTrack));
  const contested =
    row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : null;
  const quote = [...quotes].sort((x, y) => QUOTE_PRIORITY.indexOf(x.q.role) - QUOTE_PRIORITY.indexOf(y.q.role))[0];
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

  function unfold(condId: string) {
    setUnfolded((cur) => new Set(cur).add(condId));
  }

  /** The one-line button is replaced by the options, so hand them the keyboard. */
  function openCondition(condId: string) {
    unfold(condId);
    requestAnimationFrame(() =>
      document.getElementById(`cond-${condId}`)?.querySelector<HTMLButtonElement>("button")?.focus(),
    );
  }

  return (
    <section
      className="mm-stage"
      aria-labelledby={headingId}
      data-fixed={(selfMarked ? verification.modelAligned : fixed || !canMark) ? "true" : undefined}
    >
      {/* 1. The line, and why it could go two ways */}
      <div className="mm-stage-sec mm-stage-reason" data-step="1">
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="mm-stage-line">
          {liveEval.isEdited && rewrite ? rewrite : original}
        </h2>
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
            <TomorrowTrack storyboard={storyboard} title={reasonTitle} />
          )}
        </div>
        <div className="mm-stage-said">
          {quote ? (
            <p className="mm-stage-quote">
              <span className="mm-t-ts">{quote.q.timestamp}</span>{" "}
              <strong title={quote.role || undefined}>{quote.name}</strong> &ldquo;{quote.text}&rdquo;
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
              {t("gap.gEvidence")}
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

      {/* 2. The missing conditions, one at a time */}
      <div className="mm-stage-sec mm-stage-tray" data-step="2" role="group" aria-labelledby={fillId}>
        <div className="mm-stage-tray-head">
          <h3 id={fillId} className="mm-stage-h mm-step-h">
            {canMark ? t("gap.s2Title") : selfMarked ? t("map.self") : t("gap.fillNone")}
          </h3>
          {canMark ? (
            <button
              type="button"
              className="mm-textlink"
              aria-expanded={editing}
              onClick={() => setEditing((v) => !v)}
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
            {choosable.map((v) =>
              isUnfolded(v) ? (
                <div key={v.cond.id} id={`cond-${v.cond.id}`} className="mm-stage-choice">
                  <p className="mm-stage-cond">
                    <StatusDot tone={!v.selected ? "open" : verified ? "done" : "filled"} />
                    <span className="sr-only">
                      {!v.selected ? t("map.open") : verified ? t("map.done") : t("map.waiting")}:{" "}
                    </span>
                    {v.cond.label}
                  </p>
                  <div
                    className="mm-stage-options"
                    role="group"
                    aria-label={t("gap.fillAria", { label: v.cond.label })}
                  >
                    {v.options.map((opt) => {
                      const on = v.selected?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className="mm-stage-option"
                          aria-pressed={on}
                          title={opt.effectBadge}
                          onClick={() => {
                            unfold(v.cond.id);
                            selectCounterfactual(v.cond.id, on ? null : opt.id);
                          }}
                        >
                          <span className="mm-stage-option-title">{chipText(opt.chipLabel)}</span>
                          <span className="mm-stage-option-mark" aria-hidden="true">
                            {on ? <CheckIcon className="h-3 w-3" /> : null}
                          </span>
                          <span className="mm-stage-option-desc">{bareProposal(opt.patchLine)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <button
                  key={v.cond.id}
                  type="button"
                  className="mm-stage-more"
                  aria-expanded={false}
                  onClick={() => openCondition(v.cond.id)}
                >
                  <StatusDot tone="open" />
                  <span>{t("gap.moreCond", { label: v.cond.label })}</span>
                  <ChevronDownIcon className="h-4 w-4" />
                </button>
              ),
            )}
            <p className="mm-stage-feedback" aria-live="polite">
              {feedback}
            </p>
            {evaluation.hasInternalOrderConflict ? (
              <p className="mm-conflict" role="note">
                {evaluation.conflictNotice || t("mirror.conflictNote")}
              </p>
            ) : null}
          </>
        )}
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
