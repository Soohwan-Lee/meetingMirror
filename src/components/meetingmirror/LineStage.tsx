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
import { ArrowLeftIcon } from "./icons";
import { Button } from "./primitives";
import { TurnDot } from "./DotMap";
import { ExecutionProbe } from "./ExecutionProbe";
import { WhoFirst, type DisplayQuote, type PeopleDisplay } from "./GapCard";
import { bareProposal, chipText } from "./marks";
import type { ConditionView } from "./SummaryDocument";
import { TomorrowTrack } from "./TomorrowTrack";
import { LiveChecks, useRewriteDraft, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

/*
 * One line at a time: the recorded sentence, what was said about it, the
 * morning it leads to, a switch for each missing condition, and what people
 * would do first. Nothing advances on its own.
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
  /** "Line 1 of 3", for screen readers. */
  position: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  next: StageNext;
  onBack: () => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
}) {
  const { t, lang } = useLang();
  const { presetId, selectCounterfactual, rowVerificationStates } = useMeetingMirror();
  const [editing, setEditing] = useState(false);
  const [whoView, setWhoView] = useState(false);
  const { text, push } = useRewriteDraft(workbench);
  const probe = useMemo(() => (row ? getTopicConditionalProbe({ presetId, row, lang }) : null), [presetId, row, lang]);

  const { storyboard, rewrite, original, sample, liveEval } = workbench;
  const confirmed = row?.resolution.status === "resolved";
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

  const viewSwitch: ReactNode = hasPair ? (
    <button type="button" className="mm-textlink" aria-pressed={whoView} onClick={() => setWhoView((v) => !v)}>
      {whoView ? t("gap.tabReplay") : t("gap.tabOrder")}
    </button>
  ) : null;

  return (
    <section className="mm-stage" aria-labelledby={headingId} data-fixed={fixed || !canMark ? "true" : undefined}>
      <div>
        <p className="sr-only">{position}</p>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={editing ? "sr-only" : "mm-stage-line"}>
          {liveEval.isEdited && rewrite ? rewrite : original}
        </h2>
        {editing ? (
          <textarea
            autoFocus
            rows={2}
            value={text}
            onChange={(e) => push(e.target.value)}
            aria-label={t("edit.label")}
            spellCheck={false}
            className="mm-stage-line mm-stage-edit"
          />
        ) : null}
      </div>

      <div className="mm-stage-said">
        {quote ? (
          <p className="mm-stage-quote">
            <button
              type="button"
              className="mm-ts-chip"
              aria-label={`${quote.q.timestamp} · ${t("inspector.open")}`}
              onClick={() => onInspect(c.rowId, quote.q.turnId)}
            >
              {quote.q.timestamp}
            </button>
            &ldquo;{quote.text}&rdquo;{" "}
            <span title={quote.role || undefined}>{quote.name}</span>
          </p>
        ) : (
          <p className="mm-stage-quote">{t("gap.noQuote")}</p>
        )}
        <button type="button" className="mm-textlink" onClick={() => onInspect(c.rowId, null)}>
          {t("gap.evidence")}
        </button>
        {contested ? <p className="mm-margin-note">{contested}</p> : null}
        {teamNote ? <p className="mm-help">{teamNote}</p> : null}
      </div>

      <div className="mm-stage-next">
        {whoView && hasPair ? (
          <>
            <div className="mm-tmr-head">
              <h3 className="mm-tmr-title">{tomorrowTitle}</h3>
              {viewSwitch}
            </div>
            <WhoFirst collision={c} audit={audit} composed={composed} people={people} />
          </>
        ) : (
          <TomorrowTrack storyboard={storyboard} title={tomorrowTitle} extra={viewSwitch} ghost={canMark && fixed} />
        )}
      </div>

      <div className="mm-stage-tray">
        {editing ? (
          <div className="mm-stage-editing">
            <LiveChecks liveEval={liveEval} />
            <div className="mm-stage-links">
              {text.trim() !== sample.trim() ? (
                <button type="button" className="mm-textlink" onClick={() => push(sample)}>
                  {t("edit.sample")}
                </button>
              ) : null}
              {rewrite !== null ? (
                <button type="button" className="mm-textlink" onClick={() => push(original)}>
                  {t("edit.reset")}
                </button>
              ) : null}
            </div>
          </div>
        ) : !canMark ? (
          <p className="mm-stage-fine">{confirmed ? t("gap.lineConfirmed") : t("gap.lineFine")}</p>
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
                <TurnDot state={v.selected ? "waiting" : "dropped"} />
                <p className="mm-stage-cond">
                  {v.cond.label}
                  <small>{v.selected ? bareProposal(v.selected.patchLine) : t("gap.condOpen")}</small>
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
                        <span className="mm-switch" data-on={on ? "true" : undefined} aria-hidden="true" />
                        {chipText(opt.chipLabel)}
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

      {probe && (openTotal > 0 || rowVerificationStates[c.rowId]?.stage === "recheck-verified") ? (
        <ExecutionProbe key={probe.rowId} probe={probe} />
      ) : null}

      <div className="mm-stage-bar">
        <button type="button" className="mm-icon-btn mm-stage-back" aria-label={t("common.back")} onClick={onBack}>
          <ArrowLeftIcon className="h-4 w-4" />
        </button>
        {canMark ? (
          <button
            type="button"
            className="mm-textlink justify-self-start"
            aria-expanded={editing}
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? t("gap.fixPick") : liveEval.isEdited ? t("gap.rewriteOpen") : t("gap.fixWrite")}
          </button>
        ) : (
          <span />
        )}
        <Button variant={next.quiet ? "secondary" : "primary"} className="mm-stage-go" onClick={next.onClick}>
          {next.label}
        </Button>
      </div>
    </section>
  );
}
