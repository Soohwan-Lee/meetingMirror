"use client";

import { useState, type ReactNode, type RefObject } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { DecisionLedgerRow, MinutesExecutionAudit, RowCollisionResult, RowRepairEvaluation } from "@/lib/ledger";
import { ArrowLeftIcon } from "./icons";
import { Bubble, Button } from "./primitives";
import { WhoFirst, type DisplayQuote, type PeopleDisplay } from "./GapCard";
import { chipText, MarkedSentence, type LineMark } from "./marks";
import { quoteVariant, type ConditionView } from "./SummaryDocument";
import { LiveChecks, TomorrowReplay, useRewriteDraft, type TomorrowWorkbenchData } from "./TomorrowWorkbench";

/*
 * One line at a time. The sentence with its empty spot, what was said about
 * it, the morning it leads to, and a tray of ways to write it in. Nothing
 * advances on its own: the reader moves on when they are done.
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
  marks,
  coveredIds,
  openTotal,
  people,
  teamNote,
  index,
  total,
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
  marks: LineMark[];
  /** Conditions the user's own sentence already covers. */
  coveredIds: ReadonlySet<string>;
  openTotal: number;
  people: PeopleDisplay;
  teamNote: string | null;
  index: number;
  total: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  next: StageNext;
  onBack: () => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
}) {
  const { t } = useLang();
  const { selectCounterfactual } = useMeetingMirror();
  const [editing, setEditing] = useState(false);
  const [whoView, setWhoView] = useState(false);
  const { text, push } = useRewriteDraft(workbench);

  const { storyboard, rewrite, original, sample, liveEval } = workbench;
  const confirmed = row?.resolution.status === "resolved";
  const fixed = storyboard.mode === "repaired";
  const canMark = openTotal > 0;
  const choosable = canMark ? views.filter((v) => v.options.length > 0 && !(coveredIds.has(v.cond.id) && !v.selected)) : [];
  const hasPair = Boolean(audit.primaryPair || (c.myTrack && c.altTrack));
  const contested =
    row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : null;
  const shownQuotes = [...quotes]
    .sort((x, y) => QUOTE_PRIORITY.indexOf(x.q.role) - QUOTE_PRIORITY.indexOf(y.q.role))
    .slice(0, 2)
    .sort((x, y) => x.q.timestamp.localeCompare(y.q.timestamp));
  const tomorrowTitle = !canMark ? t("gap.tomorrowFine") : fixed ? t("gap.tomorrowIfFixed") : t("gap.tomorrowIfLeft");
  const headingId = `stage-${c.rowId}`;

  const viewSwitch: ReactNode = hasPair ? (
    <button type="button" className="mm-textlink mm-stage-switch" aria-pressed={whoView} onClick={() => setWhoView((v) => !v)}>
      {whoView ? t("gap.tabReplay") : t("gap.tabOrder")}
    </button>
  ) : null;

  return (
    <section className="mm-stage" aria-labelledby={headingId} data-fixed={fixed || !canMark ? "true" : undefined}>
      <div className="mm-stage-line-wrap">
        <p className="mm-stage-count">
          <span aria-hidden="true">
            {index + 1}/{total}
          </span>
          <span className="sr-only">{t("gap.lineOf", { n: index + 1, total })}</span>
        </p>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={editing ? "sr-only" : "mm-stage-line"}>
          <MarkedSentence
            text={original}
            marks={marks}
            rewrite={liveEval.isEdited ? rewrite : null}
            confirmed={confirmed}
            cells={4}
            caret
          />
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
        {contested ? <p className="mm-margin-note">{contested}</p> : null}
      </div>

      <div className="mm-stage-pair">
        <div className="mm-stage-said">
          <h3 className="mm-stage-h">{canMark ? t("gap.saidMissing") : t("gap.said")}</h3>
          <ol className="mm-thread">
            {shownQuotes.map((d) => (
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
                  d.q.role === "question" && d.q.answered === true ? (
                    <span className="mm-msg-tag">{t("quote.question")}</span>
                  ) : undefined
                }
              >
                {d.text}
              </Bubble>
            ))}
          </ol>
          <p className="mm-stage-said-foot">
            <button type="button" className="mm-textlink" onClick={() => onInspect(c.rowId, null)}>
              {t("gap.evidence")}
            </button>
            {teamNote ? <span className="mm-help">{teamNote}</span> : null}
          </p>
        </div>

        <div className="mm-stage-next mm-surface">
          {whoView && hasPair ? (
            <>
              <div className="mm-tmr-head">
                <h3 className="mm-tmr-title">{tomorrowTitle}</h3>
                {viewSwitch}
              </div>
              <WhoFirst collision={c} audit={audit} composed={composed} people={people} />
            </>
          ) : (
            <TomorrowReplay storyboard={storyboard} title={tomorrowTitle} extra={viewSwitch} />
          )}
        </div>
      </div>

      <div className="mm-stage-tray" data-quiet={canMark ? undefined : "true"}>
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
                <p className="mm-stage-cond">{v.cond.label}</p>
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

      <div className="mm-stage-bar">
        <button type="button" className="mm-icon-btn mm-stage-back" aria-label={t("common.back")} onClick={onBack}>
          <ArrowLeftIcon className="h-5 w-5" />
        </button>
        {canMark ? (
          <button type="button" className="mm-textlink" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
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
