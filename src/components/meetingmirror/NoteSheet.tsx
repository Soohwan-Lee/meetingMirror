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
import { CfToggles, conditionViews, rowTitle } from "./SummaryDocument";
import { lineMarks, MarkedSentence, ProposalText } from "./marks";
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
 * The marked-up notes: title, who was there, a numbered list of decisions,
 * and the lines written in under each one. Red means proposed; once a row
 * is confirmed it turns to plain black print and the edge bar goes away.
 * Every added line is a provenance anchor shared with the message clauses.
 */

const STATUS_ORDER: DecisionResolutionStatus[] = ["needs-check", "sent", "resolved"];

export function NoteSheet({
  collisions,
  rowsById,
  toolbar,
  actions,
  footer,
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
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  // Which rows show their other ways to fill (general mode keeps them folded).
  const [changing, setChanging] = useState<string | null>(null);

  const roster = attendeeProfiles.map((a) => a.name);
  const people = attendeeProfiles.map((a) => ({
    name: a.name,
    who: whoTone(a.name, roster, isSameName(a.name, focusPerson)),
  }));
  const statusLabel: Record<DecisionResolutionStatus, string> = {
    "needs-check": t("status.needs"),
    sent: t("status.sent"),
    resolved: t("status.resolved"),
  };

  return (
    <section className="mm-shell" aria-labelledby="done-doc-title">
      <div className="mm-core mm-done-doc">
        <header className="mm-done-doc-head">
          <h2 id="done-doc-title" className="mm-done-doc-title">
            {meetingBrief.title}
          </h2>
          <div className="mm-done-doc-meta">
            <span>{shortMeetingMeta(meetingBrief)}</span>
            {people.length > 0 ? (
              <>
                <span aria-hidden="true" className="text-faint">
                  ·
                </span>
                <AvatarStack people={people} max={5} />
                <span className="sr-only">{roster.join(", ")}</span>
              </>
            ) : null}
          </div>
          {toolbar ? <div className="mm-done-toolbar">{toolbar}</div> : null}
        </header>

        <h3 className="mm-done-h">{t("done.decisions")}</h3>
        <ol className="mm-done-rows">
          {collisions.map((c) => {
            const row = rowsById.get(c.rowId);
            const views = conditionViews(row, c, selectedCounterfactuals);
            const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang });
            const aligned = c.kind === "aligned";
            const resolution = decisionResolutions[c.rowId] ??
              row?.resolution ?? { status: "needs-check" as const, note: "", updatedAt: null };
            const resolved = resolution.status === "resolved";
            const hasWork = !aligned && views.length > 0;
            // A confirmed row keeps its status menu (in both modes) so confirming can be undone.
            const hasStatus = hasWork || (resolved && views.length > 0);
            const rowLit = Boolean(anchor && anchor.rowId === c.rowId && !anchor.cfId);
            const choosable = views.filter((v) => v.options.length > 0);
            const rawRewrite = generalMode && row ? customMinutesRewrites[row.id] : undefined;
            const rewrite =
              row && rawRewrite?.trim() &&
              evaluateLiveMinutesRewrite({ presetId, row, draftText: rawRewrite, lang }).isEdited
                ? rawRewrite.trim()
                : null;
            const edited = !resolved && (evaluation.activePatches.length > 0 || rewrite !== null);
            const showChoices = changing === c.rowId;
            const shownChoices = generalMode && !showChoices ? choosable.filter((v) => !v.selected && !rewrite) : choosable;
            const canChange = generalMode && hasWork && !resolved && choosable.some((v) => v.selected);
            return (
              <li
                key={c.rowId}
                className="mm-done-row"
                data-resolved={resolved ? "true" : undefined}
                data-edited={edited ? "true" : undefined}
              >
                <div className="mm-done-row-head">
                  <span className="mm-done-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
                    {String(c.order).padStart(2, "0")}
                  </span>
                  <span className="mm-done-title">
                    {generalMode ? (
                      <MarkedSentence
                        text={rowTitle(c)}
                        marks={resolved || rewrite ? [] : lineMarks(views).filter((m) => !m.wrote)}
                        rewrite={rewrite}
                        confirmed={resolved}
                        cells={3}
                        anchorId={lineMarks(views)[0]?.id}
                      />
                    ) : (
                      rowTitle(c)
                    )}
                  </span>
                  <span className="mm-done-row-status">
                    {aligned && !hasStatus ? (
                      <Chip>{t("collision.aligned")}</Chip>
                    ) : hasStatus ? (
                      <select
                        aria-label={`${c.order} · ${t("status.label")}`}
                        value={resolution.status}
                        onChange={(e) =>
                          setDecisionResolution(c.rowId, { status: e.target.value as DecisionResolutionStatus })
                        }
                        data-status={resolution.status}
                        className="mm-done-status"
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

                {evaluation.activePatches.length > 0 ||
                rewrite ||
                (hasWork && !resolved) ||
                (hasStatus && resolution.status !== "needs-check") ? (
                  <div className="mm-done-body">
                    {rewrite && !resolved ? (
                      <button
                        type="button"
                        className="mm-textlink self-start text-[14px]"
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
                          <span className="min-w-0">
                            {generalMode ? (
                              <ProposalText line={p.selectedOption.patchLine} />
                            ) : (
                              <>
                                {t("done.addedLabel")} {p.selectedOption.patchLine}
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

                    {hasWork && !resolved && evaluation.hasInternalOrderConflict ? (
                      <p className="mm-done-conflict" role="note">
                        {evaluation.conflictNotice || t("mirror.conflictNote")}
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

                    {hasWork && !resolved && shownChoices.length > 0 ? (
                      <div className="mm-done-conds">
                        {shownChoices.map((v) => (
                          <div key={v.cond.id} className="mm-done-cond">
                            <span className="mm-done-cond-label">
                              {v.selected && !generalMode ? t("done.otherOption") : v.cond.label}
                            </span>
                            <CfToggles view={v} />
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {hasStatus && resolution.status !== "needs-check" ? (
                      <input
                        type="text"
                        value={resolution.note}
                        onChange={(e) => setDecisionResolution(c.rowId, { note: e.target.value })}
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
