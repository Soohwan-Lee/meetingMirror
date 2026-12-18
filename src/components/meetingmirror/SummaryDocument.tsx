"use client";

import type { ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  evaluateRowRepairState,
  getRowProofQuotes,
  type AttendeeProfile,
  type CounterfactualOption,
  type DecisionLedgerRow,
  type DecisionResolutionStatus,
  type OpenConditionItem,
  type ProofQuoteItem,
  type RowCollisionResult,
  type RowRepairEvaluation,
} from "@/lib/ledger";
import type { TranscriptTurn } from "@/lib/transcript";
import { CheckIcon, ChevronDownIcon, CollisionGlyph } from "./icons";
import { RoleTag, TrackPair } from "./primitives";
import { anchorHandlers, anchorHitsTurns, lit, type ProvAnchor, type ProvAnchorProps } from "./lib";

/*
 * The Note — one living document shared by Step 3 (X-ray) and Step 4
 * (patched minutes). Rows are the record; cracks show what it left out,
 * starting with what people actually said; green "+" lines are the
 * patches the user chose, each carrying the timestamp it came from.
 */

export type ConditionView = {
  cond: OpenConditionItem;
  options: CounterfactualOption[];
  selected: CounterfactualOption | null;
};

export function conditionViews(
  row: DecisionLedgerRow | undefined,
  collision: RowCollisionResult,
  selected: Record<string, string>,
): ConditionView[] {
  if (!row) return [];
  return row.openConditions.map((cond) => {
    const options = collision.counterfactuals.filter((cf) => cf.conditionId === cond.id).slice(0, 2);
    const pickedId = selected[cond.id];
    return { cond, options, selected: options.find((o) => o.id === pickedId) ?? null };
  });
}

/** Post-reveal row title (Steps 3–4 only). */
export function rowTitle(c: RowCollisionResult): string {
  return c.recordedAs || c.displayTitle || c.topicTitle;
}

/** Patch lines for a row, composed from every selected counterfactual. */
export function PatchLines({
  rowId,
  evaluation,
  struck = false,
  anchor,
  onAnchor,
  onInspect,
}: {
  rowId: string;
  evaluation: RowRepairEvaluation;
  struck?: boolean;
  onInspect?: (rowId: string, turnId?: string | null) => void;
} & ProvAnchorProps) {
  const { t } = useLang();
  if (evaluation.activePatches.length === 0) return null;
  return (
    <div className="pb-2">
      {evaluation.activePatches.map((p) => {
        const cfId = p.selectedOption.id;
        const target: ProvAnchor = { turnIds: p.turnId ? [p.turnId] : [], rowId, cfId };
        const on = Boolean(anchor && (anchor.cfId === cfId || anchorHitsTurns(anchor, [p.turnId])));
        return (
          <p
            key={p.conditionId}
            data-anchor={`cf:${cfId}`}
            data-lit={lit(on)}
            data-added="true"
            className={`mm-note-patch-line ${struck ? "line-through decoration-forest/50 opacity-70" : ""}`}
            {...anchorHandlers(onAnchor, target)}
          >
            <span className="min-w-0 flex-1">
              <span className="mm-added-tag">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("xray.added")}
              </span>{" "}
              {p.selectedOption.patchLine}
            </span>
            {p.timestamp ? (
              onInspect ? (
                <button
                  type="button"
                  className="mm-prov-pill self-center"
                  data-anchor={p.turnId ? `turn:${p.turnId}` : undefined}
                  onClick={() => onInspect(rowId, p.turnId)}
                  aria-label={t("mirror.patchFrom", { ts: p.timestamp })}
                >
                  {p.timestamp}
                </button>
              ) : (
                <span className="mm-prov-pill self-center !cursor-default" aria-label={t("mirror.patchFrom", { ts: p.timestamp })}>
                  {p.timestamp}
                </span>
              )
            ) : null}
          </p>
        );
      })}
    </div>
  );
}

/** Two counterfactual chips for one open condition. */
export function CfChips({ view }: { view: ConditionView }) {
  const { selectCounterfactual } = useMeetingMirror();
  return (
    <span className="flex flex-wrap gap-1.5">
      {view.options.map((opt) => {
        const on = view.selected?.id === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={on}
            onClick={() => selectCounterfactual(view.cond.id, on ? null : opt.id)}
            className="mm-cf-chip"
          >
            {on ? <CheckIcon className="h-3.5 w-3.5" /> : <span aria-hidden="true">+</span>}
            {opt.chipLabel.replace(/^\+\s*/, "")}
          </button>
        );
      })}
    </span>
  );
}

const QUOTE_ROLE_KEY = {
  closure: "quote.closure",
  concern: "quote.concern",
  cutoff: "quote.cutoff",
  question: "quote.question",
  answer: "quote.answer",
} as const;

/** Excerpt without a trailing ellipsis (we draw our own, before the closing mark). */
function quoteBody(q: ProofQuoteItem): string {
  const text = q.excerpt.trim();
  return q.truncated ? text.replace(/(\.\.\.|…)+$/u, "").trimEnd() : text;
}

/** Verbatim remarks — a ruled list, never a card. */
export function QuoteList({
  items,
  rowId,
  anchor,
  onAnchor,
  onInspect,
  compact = false,
}: {
  items: ProofQuoteItem[];
  rowId?: string;
  onInspect?: (rowId: string, turnId?: string | null) => void;
  compact?: boolean;
} & ProvAnchorProps) {
  const { t } = useLang();
  if (items.length === 0) return null;
  const hiddenIndex = new Map<string, number>();
  return (
    <ul className="mm-quote-list" aria-label={t("quote.listAria")}>
      {items.map((q) => {
        const named = q.speaker.trim().length > 0;
        let speaker = q.speaker;
        if (!named) {
          // Protected view: stable per-row labels, no names, no role tags.
          const key = `${q.turnId}`;
          if (!hiddenIndex.has(key)) hiddenIndex.set(key, hiddenIndex.size + 1);
          speaker = t("quote.speakerHidden", { n: hiddenIndex.get(key)! });
        }
        const on = anchorHitsTurns(anchor, [q.turnId]);
        return (
          <li
            key={q.turnId}
            className="mm-quote"
            data-role={q.role}
            data-truncated={q.truncated ? "true" : undefined}
            data-anchor={`turn:${q.turnId}`}
            data-lit={lit(on)}
            {...anchorHandlers(onAnchor, { turnIds: [q.turnId], rowId: rowId ?? null })}
          >
            <span className="mm-quote-role">{t(QUOTE_ROLE_KEY[q.role]) || q.roleLabel}</span>
            <span className="mm-quote-meta">
              {onInspect && rowId ? (
                <button
                  type="button"
                  className="mm-ts-chip !h-5 !text-[11px]"
                  onClick={() => onInspect(rowId, q.turnId)}
                  aria-label={`${q.timestamp} · ${t("inspector.open")}`}
                >
                  {q.timestamp}
                </button>
              ) : (
                <span className="mm-ts-chip !h-5 !cursor-default !text-[11px]">{q.timestamp}</span>
              )}
              <span className="mm-quote-speaker">{speaker}</span>
              {named && q.roleTag && !compact ? <RoleTag tag={q.roleTag} /> : null}
            </span>
            <p className="mm-quote-text">
              <span className="mm-quote-mark" aria-hidden="true">
                “
              </span>
              {quoteBody(q)}
              {q.truncated ? (
                <span className="mm-quote-ellipsis" aria-hidden="true">
                  …
                </span>
              ) : null}
              <span className="mm-quote-mark" aria-hidden="true">
                ”
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Effect, knock-on checks, and an order-conflict note under the track. */
function RepairSignals({ evaluation }: { evaluation: RowRepairEvaluation }) {
  const { t } = useLang();
  return (
    <>
      {evaluation.effectBadges.length > 0 || evaluation.sideCheckBadges.length > 0 ? (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-graphite">
          {evaluation.effectBadges.map((b) => (
            <span key={b} className="mm-mark" data-tone="forest">
              {b}
            </span>
          ))}
          {evaluation.sideCheckBadges.map((b) => (
            <span key={b} className="mm-side-check" aria-label={`${t("mirror.sideCheck")}: ${b.replace(/^↳\s*/, "")}`}>
              {b}
            </span>
          ))}
        </p>
      ) : null}
      {evaluation.hasInternalOrderConflict ? (
        <p className="mm-conflict-note" role="note">
          {evaluation.conflictNotice || t("mirror.conflictNote")}
        </p>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Step 3 — X-ray note                                                  */
/* ------------------------------------------------------------------ */

export function XrayNote({
  collisions,
  rowsById,
  expanded,
  selectedRowId,
  showTeam,
  turns,
  attendeeProfiles,
  protectNames,
  anchor,
  onAnchor,
  onToggle,
  onInspect,
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  expanded: Set<string>;
  selectedRowId: string | null;
  showTeam: boolean;
  turns: TranscriptTurn[];
  attendeeProfiles: AttendeeProfile[];
  protectNames: boolean;
  onToggle: (rowId: string) => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
} & ProvAnchorProps) {
  const { t, lang } = useLang();
  const { selectedCounterfactuals } = useMeetingMirror();
  const gapCount = collisions.filter((c) => c.kind !== "aligned").length;

  return (
    <section className="mm-note-sheet" aria-labelledby="xray-note-title">
      <div className="mm-note-head !min-h-0 flex-col !items-start gap-1 py-4">
        <h1 id="xray-note-title" className="text-[18px] font-semibold leading-7 text-ink">
          {gapCount > 0 ? t("mirror.lead", { n: gapCount }) : t("mirror.leadNone")}
        </h1>
        {gapCount > 0 ? <p className="text-[14px] leading-6 text-graphite">{t("mirror.leadHelp")}</p> : null}
      </div>

      {collisions.map((c) => {
        const row = rowsById.get(c.rowId);
        const aligned = c.kind === "aligned";

        if (aligned) {
          return (
            <div key={c.rowId} className="mm-note-row" data-collision="aligned">
              <span className="mm-note-num">{c.order}</span>
              <span className="mm-note-text truncate text-[15px]">{rowTitle(c)}</span>
              <span className="mm-collision-badge" data-kind="aligned">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("collision.aligned")}
              </span>
            </div>
          );
        }

        const views = conditionViews(row, c, selectedCounterfactuals);
        const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang });
        const isOpen = expanded.has(c.rowId);
        const snapped = Boolean(evaluation.composedTrack);
        const contestedReason =
          row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : "";
        const altHidden = !showTeam && c.altTrack?.source === "team";
        const quotes = isOpen
          ? getRowProofQuotes({ row, collision: c, turns, attendeeProfiles, protectSpeakerNames: protectNames, lang }).items
          : [];
        const rowLit =
          Boolean(anchor && anchor.rowId === c.rowId) ||
          anchorHitsTurns(anchor, [...c.evidenceTurnIds, ...quotes.map((q) => q.turnId)]);

        return (
          <div key={c.rowId} id={`row-${c.rowId}`} className="scroll-mt-24">
            <button
              type="button"
              className="mm-note-row"
              aria-expanded={isOpen}
              data-selected={selectedRowId === c.rowId ? "true" : undefined}
              onClick={() => onToggle(c.rowId)}
            >
              <span className="mm-note-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
                {c.order}
              </span>
              <span className="min-w-0">
                <span className="mm-note-text block text-[15px] text-ink">{rowTitle(c)}</span>
                {!isOpen ? <span className="mt-0.5 block truncate text-[13px] text-graphite">{c.headline}</span> : null}
              </span>
              <span className="mm-note-badge flex items-center gap-2">
                <span className="mm-collision-badge" data-kind={c.kind}>
                  <CollisionGlyph kind={c.kind} className="h-3.5 w-3.5" />
                  {t(`collision.${c.kind}`)}
                </span>
                <ChevronDownIcon className={`h-4 w-4 text-stone transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </span>
            </button>

            <PatchLines rowId={c.rowId} evaluation={evaluation} anchor={anchor} onAnchor={onAnchor} onInspect={onInspect} />

            {isOpen ? (
              <div className="mm-xray-crack mm-note-detail space-y-3 pt-3">
                {quotes.length > 0 ? (
                  <div style={{ paddingTop: 8 }}>
                    <p className="mm-step-label">{t("mirror.step1")}</p>
                    <QuoteList items={quotes} rowId={c.rowId} anchor={anchor} onAnchor={onAnchor} onInspect={onInspect} />
                  </div>
                ) : (
                  <p className="text-[15px] font-medium leading-6 text-ink">{c.headline}</p>
                )}

                {c.myTrack && c.altTrack && !altHidden ? (
                  <div className="space-y-1.5">
                    <p className="mm-step-label">{snapped ? t("mirror.step2Done") : t("mirror.step2")}</p>
                    <TrackPair
                      stepsLabel={t("track.steps")}
                      meLabel={t("track.me")}
                      me={c.myTrack}
                      otherLabel={snapped ? t("track.aligned") : t("track.other")}
                      other={evaluation.composedTrack ?? c.altTrack}
                      snapped={snapped}
                    />
                    {!snapped ? (
                      <p className="flex flex-wrap items-center gap-2 text-[13px] text-graphite">
                        <span className="text-brick">{c.conflictPinLabel}</span>
                        {showTeam && c.teamSignalLabel ? <span>· {c.teamSignalLabel}</span> : null}
                      </p>
                    ) : null}
                    <RepairSignals evaluation={evaluation} />
                  </div>
                ) : (
                  <>
                    {showTeam && c.teamSignalLabel ? <p className="text-[13px] text-graphite">{c.teamSignalLabel}</p> : null}
                    <RepairSignals evaluation={evaluation} />
                  </>
                )}

                {views.length > 0 ? (
                  <div>
                    <p className="mm-step-label">{t("mirror.step3")}</p>
                    {views.map((v) => {
                      const ts = v.cond.timestamps[0];
                      const turnId = v.cond.evidenceTurnIds[0] ?? null;
                      const tsLit = anchorHitsTurns(anchor, v.cond.evidenceTurnIds);
                      return (
                        <div key={v.cond.id} className="mm-gap-line flex-wrap">
                          {ts ? (
                            <button
                              type="button"
                              className="mm-ts-chip"
                              data-anchor={turnId ? `turn:${turnId}` : undefined}
                              data-lit={lit(tsLit)}
                              onClick={() => onInspect(c.rowId, turnId)}
                              aria-label={`${ts} · ${t("inspector.open")}`}
                              {...anchorHandlers(onAnchor, { turnIds: v.cond.evidenceTurnIds, rowId: c.rowId })}
                            >
                              {ts}
                            </button>
                          ) : null}
                          <span className="min-w-0 flex-1 basis-40">{v.cond.label}</span>
                          <CfChips view={v} />
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {contestedReason ? <p className="mm-note-margin">{contestedReason}</p> : null}

                <button type="button" onClick={() => onInspect(c.rowId, null)} className="mm-link text-[13px]">
                  {t("mirror.evidence")}
                </button>
              </div>
            ) : contestedReason ? (
              <p className="mm-note-margin mb-2">{contestedReason}</p>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Step 4 — patched minutes                                             */
/* ------------------------------------------------------------------ */

const STATUS_ORDER: DecisionResolutionStatus[] = ["needs-check", "sent", "resolved"];

export function PatchedNote({
  collisions,
  rowsById,
  headerRight,
  anchor,
  onAnchor,
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  headerRight?: ReactNode;
} & ProvAnchorProps) {
  const { t, lang } = useLang();
  const { selectedCounterfactuals, decisionResolutions, setDecisionResolution } = useMeetingMirror();
  const statusLabel: Record<DecisionResolutionStatus, string> = {
    "needs-check": t("status.needs"),
    sent: t("status.sent"),
    resolved: t("status.resolved"),
  };

  return (
    <section className="mm-note-sheet" aria-labelledby="patched-title">
      <div className="mm-note-head">
        <h2 id="patched-title" className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-ink">
          {t("takeaway.patched")}
        </h2>
        {headerRight}
      </div>
      {collisions.map((c) => {
        const row = rowsById.get(c.rowId);
        const views = conditionViews(row, c, selectedCounterfactuals);
        const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang });
        const aligned = c.kind === "aligned";
        const resolution = decisionResolutions[c.rowId] ?? row?.resolution ?? { status: "needs-check", note: "", updatedAt: null };
        const resolved = resolution.status === "resolved";
        const unpatched = views.filter((v) => !v.selected && v.options.length > 0);
        const hasWork = !aligned && views.length > 0;
        const rowLit = Boolean(anchor && anchor.rowId === c.rowId);
        return (
          <div key={c.rowId}>
            <div className="mm-note-row" data-collision={aligned ? "aligned" : undefined}>
              <span className="mm-note-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
                {c.order}
              </span>
              <span className={`mm-note-text text-[15px] ${resolved ? "text-graphite" : "text-ink"}`}>{rowTitle(c)}</span>
              <span className="mm-note-badge">
                {aligned ? (
                  <span className="mm-collision-badge" data-kind="aligned">
                    <CheckIcon className="h-3.5 w-3.5" />
                    {t("collision.aligned")}
                  </span>
                ) : hasWork ? (
                  <select
                    aria-label={`${c.order} · ${t("status.label")}`}
                    value={resolution.status}
                    onChange={(e) => setDecisionResolution(c.rowId, { status: e.target.value as DecisionResolutionStatus })}
                    data-status={resolution.status}
                    className={`h-8 rounded-[6px] border bg-sheet px-2 text-[13px] font-medium ${
                      resolved
                        ? "border-forest-line text-forest"
                        : resolution.status === "sent"
                          ? "border-pencil-line text-pencil"
                          : "border-line-strong text-ink"
                    }`}
                  >
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel[s]}
                      </option>
                    ))}
                  </select>
                ) : null}
              </span>
            </div>
            {evaluation.activePatches.length > 0 ? (
              <p className="mm-step-label" style={{ margin: "0 0 6px calc(var(--gutter-num) + 12px)" }}>
                {t("takeaway.added")}
              </p>
            ) : null}
            <PatchLines rowId={c.rowId} evaluation={evaluation} struck={resolved} anchor={anchor} onAnchor={onAnchor} />
            {hasWork && !resolved && evaluation.hasInternalOrderConflict ? (
              <div className="mm-note-detail !pb-3">
                <p className="mm-conflict-note" role="note">
                  {evaluation.conflictNotice || t("mirror.conflictNote")}
                </p>
              </div>
            ) : null}
            {hasWork && !resolved && (unpatched.length > 0 || views.some((v) => v.selected)) ? (
              <p className="mm-note-detail mm-step-label !pb-0">{t("takeaway.choose")}</p>
            ) : null}
            {hasWork && !resolved && unpatched.length > 0 ? (
              <div className="mm-note-detail !pb-3">
                {unpatched.map((v) => (
                  <div key={v.cond.id} className="mm-gap-line flex-wrap">
                    <span className="min-w-0 flex-1 basis-40 text-[14px]">{v.cond.label}</span>
                    <CfChips view={v} />
                  </div>
                ))}
              </div>
            ) : null}
            {hasWork && views.some((v) => v.selected) && !resolved ? (
              <div className="mm-note-detail !pb-3 flex flex-wrap gap-1.5">
                {views
                  .filter((v) => v.selected)
                  .map((v) => (
                    <CfChips key={v.cond.id} view={v} />
                  ))}
              </div>
            ) : null}
            {hasWork && resolution.status !== "needs-check" ? (
              <div className="mm-note-detail !pb-3">
                <input
                  type="text"
                  value={resolution.note}
                  onChange={(e) => setDecisionResolution(c.rowId, { note: e.target.value })}
                  placeholder={t("status.notePh")}
                  aria-label={`${c.order} · ${t("status.notePh")}`}
                  className="mm-field !min-h-8 !text-[13px]"
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
