"use client";

import { useMemo, useState, type ReactNode, type RefObject } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  getTopicConditionalProbe,
  type DecisionLedgerRow,
  type MinutesExecutionAudit,
  type RowCollisionResult,
  type RowRepairEvaluation,
} from "@/lib/ledger";
import { ArrowLeftIcon, CheckIcon } from "./icons";
import { Button } from "./primitives";
import { StatusDot, type StatusTone } from "./DotMap";
import { ExecutionProbe } from "./ExecutionProbe";
import { WhoFirst, type DisplayQuote, type PeopleDisplay } from "./GapCard";
import { bareProposal, chipText } from "./marks";
import type { ConditionView } from "./SummaryDocument";
import { TomorrowTrack } from "./TomorrowTrack";
import { LiveChecks, useRewriteDraft, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

/*
 * One decision at a time, as four cards read top to bottom: what was
 * written, how tomorrow morning plays out, the conditions to write in, and
 * whether teammates would start the same way. Nothing advances on its own.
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
  const { presetId, selectCounterfactual, rowVerificationStates, probesByRow, setDecisionResolution } =
    useMeetingMirror();
  const [editing, setEditing] = useState(false);
  const [whoView, setWhoView] = useState(false);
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
  const hasPair = Boolean(audit.primaryPair || (c.myTrack && c.altTrack));
  const contested =
    row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : null;
  const quote = [...quotes].sort((x, y) => QUOTE_PRIORITY.indexOf(x.q.role) - QUOTE_PRIORITY.indexOf(y.q.role))[0];
  const tomorrowTitle = !canMark ? t("gap.tomorrowFine") : fixed ? t("gap.tomorrowIfFixed") : t("gap.tomorrowIfLeft");
  const headingId = `stage-${c.rowId}`;
  const fillId = `fill-${c.rowId}`;

  const viewSwitch: ReactNode = hasPair ? (
    <button
      type="button"
      className="mm-textlink mm-tmr-switch"
      aria-pressed={whoView}
      onClick={() => setWhoView((v) => !v)}
    >
      {whoView ? t("gap.tabReplay") : t("gap.tabOrder")}
    </button>
  ) : null;

  return (
    <section
      className="mm-stage"
      aria-labelledby={headingId}
      data-fixed={(selfMarked ? verification.modelAligned : fixed || !canMark) ? "true" : undefined}
    >
      {/* 1. The decision, and what was said about it */}
      <div className="mm-card mm-stage-decision">
        <span className="mm-pill">{position}</span>
        {selfMarked ? (
          <span className="mm-pill ml-1.5" data-tone="self">
            {t("map.self")}
          </span>
        ) : null}
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="mm-stage-line">
          {liveEval.isEdited && rewrite ? rewrite : original}
        </h2>
        <div className="mm-stage-said">
          {quote ? (
            <div className="mm-stage-quote">
              <p className="mm-stage-quote-meta">
                <button
                  type="button"
                  className="mm-ts-chip"
                  aria-label={`${quote.q.timestamp} · ${t("inspector.open")}`}
                  onClick={() => onInspect(c.rowId, quote.q.turnId)}
                >
                  {quote.q.timestamp}
                </button>
                <strong title={quote.role || undefined}>{quote.name}</strong>
              </p>
              <p>&ldquo;{quote.text}&rdquo;</p>
            </div>
          ) : (
            <p className="mm-stage-quote">{t("gap.noQuote")}</p>
          )}
          <button type="button" className="mm-textlink" onClick={() => onInspect(c.rowId, null)}>
            {t("gap.evidence")}
          </button>
        </div>
        {contested ? <p className="mm-margin-note">{contested}</p> : null}
        {teamNote ? <p className="mm-help">{teamNote}</p> : null}
      </div>

      {/* 2. Tomorrow morning */}
      <div className="mm-card mm-stage-next">
        {whoView && hasPair ? (
          <>
            <div className="mm-tmr-head">
              <h3 className="mm-tmr-title">{tomorrowTitle}</h3>
              {viewSwitch}
            </div>
            <WhoFirst collision={c} audit={audit} composed={composed} people={people} />
          </>
        ) : (
          <TomorrowTrack storyboard={storyboard} title={tomorrowTitle} extra={viewSwitch} />
        )}
      </div>

      {/* 3. The missing conditions */}
      <div className="mm-card mm-stage-tray" role="group" aria-labelledby={fillId}>
        <div className="mm-stage-tray-head">
          <h3 id={fillId} className="mm-stage-h">
            {canMark ? t("gap.fillTitle") : selfMarked ? t("map.self") : t("gap.fillNone")}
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
            {choosable.map((v) => (
              <div key={v.cond.id} className="mm-stage-choice">
                <p className="mm-stage-cond">
                  <StatusDot tone={!v.selected ? "open" : verified ? "done" : "filled"} />
                  <span className="sr-only">
                    {!v.selected ? t("map.open") : verified ? t("map.done") : t("map.waiting")}:{" "}
                  </span>
                  {v.cond.label}
                </p>
                <div className="mm-stage-options" role="group" aria-label={t("gap.fillAria", { label: v.cond.label })}>
                  {v.options.map((opt) => {
                    const on = v.selected?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className="mm-stage-option"
                        aria-pressed={on}
                        title={opt.effectBadge}
                        onClick={() => selectCounterfactual(v.cond.id, on ? null : opt.id)}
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
            ))}
            {evaluation.hasInternalOrderConflict ? (
              <p className="mm-conflict" role="note">
                {evaluation.conflictNotice || t("mirror.conflictNote")}
              </p>
            ) : null}
          </>
        )}
      </div>

      {/* 4. Would everyone start the same way? */}
      {probe && (openTotal > 0 || verified || (selfMarked && Boolean(row?.openConditions.length))) ? (
        <div className="mm-card">
          <ExecutionProbe key={probe.rowId} probe={probe} />
        </div>
      ) : null}

      <div className="mm-stage-bar">
        <button type="button" className="mm-icon-btn mm-stage-back" aria-label={t("common.back")} onClick={onBack}>
          <ArrowLeftIcon className="h-[18px] w-[18px]" />
        </button>
        <span className="mm-stage-steps" aria-hidden="true">
          {tones.map((tone, i) => (
            <span key={i} data-tone={tone} data-active={i === index ? "true" : undefined} />
          ))}
        </span>
        <Button variant={next.quiet ? "secondary" : "primary"} className="mm-stage-go" onClick={next.onClick}>
          {next.label}
        </Button>
      </div>
    </section>
  );
}
