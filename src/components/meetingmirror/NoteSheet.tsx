"use client";

import type { ReactNode } from "react";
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
import { CheckIcon, EditPenIcon, PlusLineIcon } from "./icons";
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
 * Step 4 — the updated meeting notes, drawn as a plain document: title,
 * who was there, a numbered list of decisions, and the lines the user
 * added under each one (emerald, wiped in). Every added line is a
 * provenance anchor shared with the message clauses on the right.
 */

const STATUS_ORDER: DecisionResolutionStatus[] = ["needs-check", "sent", "resolved"];

export function NoteSheet({
  collisions,
  rowsById,
  toolbar,
  footer,
  anchor,
  onAnchor,
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  toolbar?: ReactNode;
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
            const rowLit = Boolean(anchor && anchor.rowId === c.rowId && !anchor.cfId);
            const choosable = views.filter((v) => v.options.length > 0);
            const rawRewrite = generalMode && row ? customMinutesRewrites[row.id] : undefined;
            const rewrite =
              row && rawRewrite?.trim() &&
              evaluateLiveMinutesRewrite({ presetId, row, draftText: rawRewrite, lang }).isEdited
                ? rawRewrite.trim()
                : null;
            return (
              <li key={c.rowId} className="mm-done-row" data-resolved={resolved ? "true" : undefined}>
                <div className="mm-done-row-head">
                  <span className="mm-done-num" data-anchor={`row:${c.rowId}`} data-lit={lit(rowLit)}>
                    {c.order}
                  </span>
                  <span className="mm-done-title">{rowTitle(c)}</span>
                  <span className="mm-done-row-status">
                    {aligned ? (
                      <Chip tone="added" icon={<CheckIcon className="h-3 w-3" />}>
                        {t("collision.aligned")}
                      </Chip>
                    ) : hasWork ? (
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

                {evaluation.activePatches.length > 0 || rewrite || (hasWork && !resolved) ? (
                  <div className="mm-done-body">
                    {rewrite ? (
                      <div
                        className="mm-done-add mm-done-edit"
                        data-anchor={`row:${c.rowId}`}
                        data-lit={lit(rowLit)}
                        data-struck={resolved ? "true" : undefined}
                      >
                        <EditPenIcon className="mm-done-add-icon h-4 w-4" />
                        <span className="min-w-0">
                          <span className="mm-done-add-label">{t("done.editedLabel")}</span> {rewrite}
                        </span>
                        <button
                          type="button"
                          className="mm-done-edit-clear"
                          onClick={() => setCustomMinutesRewrite(c.rowId, null)}
                          aria-label={`${c.order} · ${t("done.editedLabel")} · ${t("done.editedClear")}`}
                        >
                          {t("done.editedClear")}
                        </button>
                      </div>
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
                          data-struck={resolved ? "true" : undefined}
                          tabIndex={0}
                          {...anchorHandlers(onAnchor, target)}
                        >
                          <PlusLineIcon className="mm-done-add-icon h-4 w-4" />
                          <span className="min-w-0">
                            <span className="mm-done-add-label">{t("done.addedLabel")}</span>{" "}
                            {p.selectedOption.patchLine}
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

                    {hasWork && !resolved && choosable.length > 0 ? (
                      <div className="mm-done-conds">
                        {choosable.map((v) => (
                          <div key={v.cond.id} className="mm-done-cond">
                            <span className="mm-done-cond-label">
                              {v.selected ? t("done.otherOption") : v.cond.label}
                            </span>
                            <CfToggles view={v} />
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {hasWork && resolution.status !== "needs-check" ? (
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

        {footer}
      </div>
    </section>
  );
}
