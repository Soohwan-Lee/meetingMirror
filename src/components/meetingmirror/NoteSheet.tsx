"use client";

import { useState, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  evaluateRowRepairState,
  type DecisionLedgerRow,
  type DecisionResolutionStatus,
  type RowCollisionResult,
} from "@/lib/ledger";
import { evaluateLiveMinutesRewrite } from "@/lib/continuity";
import { CfToggles, conditionViews, rowTitle, useSpeakerMask } from "./SummaryDocument";
import { StatusDot, type StatusTone } from "./DotMap";
import { ProposalText } from "./marks";
import { AvatarStack, Chip } from "./primitives";
import {
  anchorHandlers,
  anchorHitsTurns,
  isSameName,
  lit,
  shortMeetingMeta,
  whoTone,
  type ProvAnchor,
  type ProvAnchorProps,
} from "./lib";

/*
 * The updated notes: title, who was there, the decisions, and the lines
 * added under each one. The badge at the right says where a line stands:
 * still open, waiting for the team, rechecked, or marked done by hand (kept
 * neutral). Added lines that clash keep the row open, whatever was marked by
 * hand. Every added line is a provenance anchor shared with the message
 * clauses.
 */

const STATUS_ORDER: DecisionResolutionStatus[] = ["needs-check", "sent", "resolved"];

export function NoteSheet({
  collisions,
  rowsById,
  toolbar,
  actions,
  footer,
  openCount = 0,
  openAction,
  anchor,
  onAnchor,
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  /** Under the title. */
  toolbar?: ReactNode;
  /** Under the last line. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** Conditions nobody has written in yet, said in the sheet's own meta line (general mode). */
  openCount?: number;
  /** Inline quick-fill button beside the openCount pill in the header. */
  openAction?: ReactNode;
} & ProvAnchorProps) {
  const { t, lang } = useLang();
  const {
    meetingBrief,
    attendeeProfiles,
    focusPerson,
    selectedCounterfactuals,
    decisionResolutions,
    setDecisionResolution,
    customMinutesRewrites,
    setCustomMinutesRewrite,
    presetId,
    isResearchMode,
    studyCondition,
    rowVerificationStates,
    attachedQuestions,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  const { namesLocked, mask: maskText, aliasMap } = useSpeakerMask();
  // Which rows show their other ways to fill (general mode keeps them folded).
  const [changing, setChanging] = useState<string | null>(null);

  const roster = attendeeProfiles.map((a) => a.name);
  const displayRoster = namesLocked
    ? roster.map((name) => aliasMap[name.trim().toLowerCase()] ?? name)
    : roster;
  const people = attendeeProfiles.map((a, idx) => {
    if (namesLocked) {
      const masked = aliasMap[a.name.trim().toLowerCase()] ?? `Participant ${String.fromCharCode(65 + idx)}`;
      const letter = masked.match(/[A-Z]+$/)?.[0] ?? String.fromCharCode(65 + (idx % 26));
      return { name: masked, label: letter, who: "anon" as const };
    }
    return {
      name: a.name,
      who: whoTone(a.name, roster, isSameName(a.name, focusPerson)),
    };
  });
  const statusLabel: Record<DecisionResolutionStatus, string> = {
    "needs-check": t("status.needs"),
    sent: t("status.sent"),
    resolved: t("status.resolved"),
  };

  /** What has been written into a line so far: picked sentences, or the reader's own. */
  function editsOf(c: (typeof collisions)[number]) {
    const row = rowsById.get(c.rowId);
    const rawRewrite = generalMode && row ? customMinutesRewrites[row.id] : undefined;
    const live =
      row && rawRewrite?.trim() ? evaluateLiveMinutesRewrite({ presetId, row, draftText: rawRewrite, lang }) : null;
    const rewrite = live?.isEdited && rawRewrite ? rawRewrite.trim() : null;
    // An active edited rewrite supersedes stale card selections on the same row.
    const effectiveCfs = rewrite !== null ? {} : selectedCounterfactuals;
    const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals: effectiveCfs, lang });
    const markedDone = (decisionResolutions[c.rowId] ?? row?.resolution)?.status === "resolved";
    // A clash, or a wording that skips its own check, outranks a mark made by hand.
    const contradicted = Boolean(rewrite && live?.hasContradiction);
    const hasConflict =
      contradicted ||
      Boolean(evaluation.hasInternalOrderConflict) ||
      (markedDone && (rowVerificationStates[c.rowId]?.stage ?? "open") === "open");
    const conflictText = contradicted && live ? live.statusLabel : evaluation.conflictNotice || t("mirror.conflictNote");
    const resolved = markedDone && !hasConflict;
    const question =
      generalMode && rewrite === null && evaluation.activePatches.length === 0
        ? attachedQuestions[c.rowId]?.trim() || null
        : null;
    const hasVisibleEdit = evaluation.activePatches.length > 0 || rewrite !== null || question !== null;
    return {
      evaluation,
      rewrite,
      question,
      hasConflict,
      conflictText,
      hasVisibleEdit,
      edited: !resolved && hasVisibleEdit,
      fillable: !resolved && Boolean(row?.openConditions.length),
    };
  }
  const edits = generalMode ? collisions.map(editsOf) : [];
  // With nothing missing there is no line to add, so nothing is promised.
  const sheetNote = edits.some((e) => e.hasVisibleEdit)
    ? t("done.gSheetSub")
    : edits.some((e) => e.fillable)
      ? t("done.gSheetEmpty")
      : null;

  return (
    <section className="mm-shell" aria-labelledby="done-doc-title" data-general={generalMode ? "true" : undefined}>
      <div className="mm-core mm-done-doc">
        <header className="mm-done-doc-head">
          <h2 id="done-doc-title" className="mm-done-doc-title">
            {maskText(meetingBrief.title)}
          </h2>
          {sheetNote ? <p className="mm-done-doc-sub">{sheetNote}</p> : null}
          <div className="mm-done-doc-meta">
            <span>{shortMeetingMeta(meetingBrief)}</span>
            {people.length > 0 ? (
              <>
                <span aria-hidden="true" className="text-faint">
                  ·
                </span>
                <AvatarStack people={people} max={5} />
                <span className="sr-only">{displayRoster.join(", ")}</span>
              </>
            ) : null}
            {openCount > 0 ? (
              <span className="mm-done-left-group">
                <span className="mm-done-left">
                  <StatusDot tone="open" />
                  {t("map.countOpen", { n: openCount })}
                </span>
                {openAction}
              </span>
            ) : null}
          </div>
          {toolbar ? <div className="mm-done-toolbar">{toolbar}</div> : null}
        </header>

        <h3 className={generalMode ? "sr-only" : "mm-done-h"}>{t("done.decisions")}</h3>
        <ol className="mm-done-rows">
          {collisions.map((c) => {
            const row = rowsById.get(c.rowId);
            const { evaluation, rewrite, question, edited, hasConflict, conflictText } = editsOf(c);
            const views = conditionViews(row, c, rewrite !== null ? {} : selectedCounterfactuals);
            const aligned = c.kind === "aligned";
            const resolution = decisionResolutions[c.rowId] ??
              row?.resolution ?? { status: "needs-check" as const, note: "", updatedAt: null };
            const resolved = resolution.status === "resolved" && !hasConflict;
            const shownStatus: DecisionResolutionStatus = hasConflict ? "needs-check" : resolution.status;
            const hasWork = (!aligned || hasConflict) && views.length > 0;
            // A confirmed row keeps its status menu (in both modes) so confirming can be undone.
            const hasStatus = hasWork || (resolved && views.length > 0);
            const rowLit = Boolean(anchor && anchor.rowId === c.rowId && !anchor.cfId);
            const choosable = views.filter((v) => v.options.length > 0);
            const stage = rowVerificationStates[c.rowId]?.stage ?? "open";
            const stillOpen = hasConflict || (hasWork && stage === "open");
            const rechecked = stage === "recheck-verified" && !hasConflict;
            const selfMarked = resolved && !rechecked;
            const tone: StatusTone = rechecked
              ? "done"
              : selfMarked
                ? "self"
                : stillOpen
                  ? "open"
                  : "filled";
            // The reader's own wording is a draft until the team has rechecked it.
            const isDraft = rewrite !== null && !rechecked;
            const showChoices = changing === c.rowId;
            const shownChoices = generalMode && !showChoices ? choosable.filter((v) => !v.selected && !rewrite) : choosable;
            const canChange = generalMode && hasWork && !resolved && choosable.some((v) => v.selected);
            return (
              <li
                key={c.rowId}
                className="mm-done-row"
                data-resolved={rechecked ? "true" : undefined}
                data-self={selfMarked ? "true" : undefined}
                data-edited={edited ? "true" : undefined}
              >
                <div className="mm-done-row-head">
                  <span className="mm-done-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
                    {String(c.order).padStart(2, "0")}
                  </span>
                  <span className="mm-done-title">
                    {isDraft ? (
                      <span className="mm-done-draft">
                        {t("doc.draftTag")}
                      </span>
                    ) : null}
                    {rewrite ? maskText(rewrite) : rowTitle(c, maskText)}
                  </span>
                  <span className="mm-done-row-status">
                    {hasConflict && !hasStatus ? (
                      <Chip>{t("doc.conflict")}</Chip>
                    ) : aligned && !hasStatus ? (
                      <Chip>{t("collision.aligned")}</Chip>
                    ) : hasStatus ? (
                      <span className="mm-done-status-wrap">
                        <StatusDot tone={tone} />
                        <select
                          aria-label={`${c.order} · ${t("status.label")}`}
                          value={shownStatus}
                          onChange={(e) =>
                            setDecisionResolution(c.rowId, { status: e.target.value as DecisionResolutionStatus })
                          }
                          data-status={shownStatus}
                          data-open={stillOpen ? "true" : undefined}
                          data-tone={tone}
                          className="mm-done-status"
                        >
                          {STATUS_ORDER.map((s) => (
                            <option key={s} value={s}>
                              {s === "needs-check" && rechecked
                                ? t("map.done")
                                : s === "needs-check" && stillOpen
                                  ? t("map.open")
                                  : statusLabel[s]}
                            </option>
                          ))}
                        </select>
                      </span>
                    ) : null}
                  </span>
                </div>

                {question ? (
                  <p className="mm-doc-question" data-solo="true">
                    <strong className="mm-doc-question-k">{t("doc.toConfirm")}</strong> {maskText(question)}
                  </p>
                ) : null}

                {evaluation.activePatches.length > 0 ||
                rewrite ||
                (hasWork && !resolved && !question) ||
                (hasStatus && resolution.status !== "needs-check") ? (
                  <div className="mm-done-body">
                    {rewrite && !resolved ? (
                      <button
                        type="button"
                        className="mm-textlink mm-done-change"
                        onClick={() => setCustomMinutesRewrite(c.rowId, null)}
                        aria-label={`${c.order} · ${t("done.editedLabel")} · ${t("done.editedClear")}`}
                      >
                        {t("done.editedClear")}
                      </button>
                    ) : null}
                    {evaluation.activePatches.map((p) => {
                      const cfId = p.selectedOption.id;
                      const target: ProvAnchor = { turnIds: p.turnId ? [p.turnId] : [], rowId: c.rowId, cfId };
                      const on = Boolean(anchor && (anchor.cfId === cfId || anchorHitsTurns(anchor, [p.turnId])));
                      return (
                        <p
                          key={p.conditionId}
                          className="mm-done-add"
                          data-anchor={`cf:${cfId}`}
                          data-lit={lit(on)}
                          tabIndex={0}
                          {...anchorHandlers(onAnchor, target)}
                        >
                          <span className="mm-add-mark" aria-hidden="true">
                            +
                          </span>
                          <span className="min-w-0">
                            {generalMode ? (
                              <ProposalText line={maskText(p.selectedOption.patchLine)} />
                            ) : (
                              <>
                                {t("done.addedLabel")} {maskText(p.selectedOption.patchLine)}
                              </>
                            )}
                          </span>
                          {p.timestamp ? (
                            <span className="mm-done-ts" aria-label={t("mirror.patchFrom", { ts: p.timestamp })}>
                              {p.timestamp}
                            </span>
                          ) : null}
                        </p>
                      );
                    })}

                    {hasConflict ? (
                      <p className="mm-done-conflict" role="note">
                        {maskText(conflictText)}
                      </p>
                    ) : null}

                    {canChange ? (
                      <button
                        type="button"
                        className="mm-textlink mm-done-change"
                        aria-expanded={showChoices}
                        onClick={() => setChanging(showChoices ? null : c.rowId)}
                      >
                        {showChoices ? t("done.changeClose") : t("done.change")}
                      </button>
                    ) : null}

                    {hasWork && !resolved && !question && shownChoices.length > 0 ? (
                      <div className="mm-done-conds">
                        {shownChoices.map((v) => (
                          <div key={v.cond.id} className="mm-done-cond">
                            <span className="mm-done-cond-label">
                              {v.selected && !generalMode ? t("done.otherOption") : maskText(v.cond.label)}
                            </span>
                            <CfToggles view={v} mask={maskText} />
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {hasStatus && resolution.status !== "needs-check" ? (
                      <input
                        type="text"
                        value={maskText(resolution.note)}
                        onChange={(e) => setDecisionResolution(c.rowId, { note: maskText(e.target.value) })}
                        placeholder={t("status.notePh")}
                        aria-label={`${c.order} · ${t("status.notePh")}`}
                        className="mm-field mm-done-note"
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {actions ? <div className="mm-done-actions">{actions}</div> : null}
        {footer}
      </div>
    </section>
  );
}
