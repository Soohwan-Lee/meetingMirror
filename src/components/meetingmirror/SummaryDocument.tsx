"use client";

import type { ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type {
  CounterfactualOption,
  DecisionLedgerRow,
  DecisionResolutionStatus,
  OpenConditionItem,
  RowCollisionResult,
} from "@/lib/ledger";
import { CheckIcon, ChevronDownIcon, CollisionGlyph } from "./icons";
import { TrackPair } from "./primitives";

/*
 * The Note — one living document shared by Step 3 (X-ray) and Step 4
 * (patched minutes). Rows are the record; cracks show what it left out;
 * green "+" lines are the patches the user chose.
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

/** Patch lines for a row, in condition order. */
export function PatchLines({ views, struck = false }: { views: ConditionView[]; struck?: boolean }) {
  const picked = views.filter((v) => v.selected);
  if (picked.length === 0) return null;
  return (
    <div className="pb-2">
      {picked.map((v) => (
        <p
          key={v.cond.id}
          className={`mm-note-patch-line ${struck ? "line-through decoration-forest/50 opacity-70" : ""}`}
        >
          {v.selected!.patchLine}
        </p>
      ))}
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

/* ------------------------------------------------------------------ */
/* Step 3 — X-ray note                                                  */
/* ------------------------------------------------------------------ */

export function XrayNote({
  collisions,
  rowsById,
  expanded,
  selectedRowId,
  showTeam,
  onToggle,
  onInspect,
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  expanded: Set<string>;
  selectedRowId: string | null;
  showTeam: boolean;
  onToggle: (rowId: string) => void;
  onInspect: (rowId: string, turnId?: string | null) => void;
}) {
  const { t } = useLang();
  const { selectedCounterfactuals } = useMeetingMirror();

  return (
    <section className="mm-note-sheet" aria-labelledby="xray-note-title">
      <div className="mm-note-head">
        <h1 id="xray-note-title" className="text-[15px] font-semibold text-ink">
          {t("mirror.title")}
        </h1>
        <span className="mm-mark" data-tone="brick">
          {t("xray.toggle")}
        </span>
      </div>

      {collisions.map((c) => {
        const row = rowsById.get(c.rowId);
        const views = conditionViews(row, c, selectedCounterfactuals);
        const aligned = c.kind === "aligned";
        const isOpen = !aligned && expanded.has(c.rowId);
        const snappedView = views.find((v) => v.selected) ?? null;
        const contestedReason =
          row && row.ledgerStatus === "contested" && row.myCounterReason.trim().length >= 8 ? row.myCounterReason : "";
        const altHidden = !showTeam && c.altTrack?.source === "team";

        if (aligned) {
          return (
            <div key={c.rowId} className="mm-note-row" data-collision="aligned">
              <span className="mm-note-num">{c.order}</span>
              <span className="mm-note-text truncate text-[15px]">{c.recordedAs || c.topicTitle}</span>
              <span className="mm-collision-badge" data-kind="aligned">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("mirror.aligned")}
              </span>
            </div>
          );
        }

        return (
          <div key={c.rowId} id={`row-${c.rowId}`} className="scroll-mt-24">
            <button
              type="button"
              className="mm-note-row"
              aria-expanded={isOpen}
              data-selected={selectedRowId === c.rowId ? "true" : undefined}
              onClick={() => onToggle(c.rowId)}
            >
              <span className="mm-note-num">{c.order}</span>
              <span className="min-w-0">
                <span className="mm-note-text block text-[15px] text-ink">{c.recordedAs || c.topicTitle}</span>
                {!isOpen ? <span className="mt-0.5 block truncate text-[13px] text-graphite">{c.headline}</span> : null}
              </span>
              <span className="mm-note-badge flex items-center gap-2">
                <span className="mm-collision-badge" data-kind={c.kind}>
                  <CollisionGlyph kind={c.kind} className="h-3.5 w-3.5" />
                  {c.badgeLabel}
                </span>
                <ChevronDownIcon className={`h-4 w-4 text-stone transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </span>
            </button>

            <PatchLines views={views} />

            {isOpen ? (
              <div className="mm-xray-crack mm-note-detail space-y-3 pt-3">
                <p className="text-[15px] font-medium leading-6 text-ink">{c.headline}</p>

                {c.myTrack && c.altTrack && !altHidden ? (
                  <div>
                    <TrackPair
                      meLabel={t("track.me")}
                      me={c.myTrack}
                      otherLabel={snappedView ? t("track.aligned") : t("track.other")}
                      other={snappedView ? snappedView.selected!.resolvedTrack : c.altTrack}
                      snapped={Boolean(snappedView)}
                    />
                    <p className="flex flex-wrap items-center gap-2 text-[13px] text-graphite">
                      {snappedView ? (
                        <span className="mm-mark" data-tone="forest">
                          {snappedView.selected!.effectBadge}
                        </span>
                      ) : (
                        <span className="text-brick">{c.conflictPinLabel}</span>
                      )}
                      {showTeam && c.teamSignalLabel ? <span>· {c.teamSignalLabel}</span> : null}
                    </p>
                  </div>
                ) : showTeam && c.teamSignalLabel ? (
                  <p className="text-[13px] text-graphite">{c.teamSignalLabel}</p>
                ) : null}

                {views.length > 0 ? (
                  <div>
                    {views.map((v) => {
                      const ts = v.cond.timestamps[0];
                      const turnId = v.cond.evidenceTurnIds[0] ?? null;
                      return (
                        <div key={v.cond.id} className="mm-gap-line flex-wrap">
                          {ts ? (
                            <button
                              type="button"
                              className="mm-ts-chip"
                              onClick={() => onInspect(c.rowId, turnId)}
                              aria-label={`${ts} · ${t("inspector.open")}`}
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
}: {
  collisions: RowCollisionResult[];
  rowsById: Map<string, DecisionLedgerRow>;
  headerRight?: ReactNode;
}) {
  const { t } = useLang();
  const { selectedCounterfactuals, decisionResolutions, setDecisionResolution } = useMeetingMirror();
  const statusLabel: Record<DecisionResolutionStatus, string> = {
    "needs-check": t("status.needs"),
    sent: t("status.sent"),
    resolved: t("status.resolved"),
  };

  return (
    <section className="mm-note-sheet" aria-labelledby="patched-title">
      <div className="mm-note-head">
        <h2 id="patched-title" className="text-[15px] font-semibold text-ink">
          {t("takeaway.patched")}
        </h2>
        {headerRight}
      </div>
      {collisions.map((c) => {
        const row = rowsById.get(c.rowId);
        const views = conditionViews(row, c, selectedCounterfactuals);
        const aligned = c.kind === "aligned";
        const resolution = decisionResolutions[c.rowId] ?? row?.resolution ?? { status: "needs-check", note: "", updatedAt: null };
        const resolved = resolution.status === "resolved";
        const unpatched = views.filter((v) => !v.selected && v.options.length > 0);
        const hasWork = !aligned && views.length > 0;
        return (
          <div key={c.rowId}>
            <div className="mm-note-row" data-collision={aligned ? "aligned" : undefined}>
              <span className="mm-note-num">{c.order}</span>
              <span className={`mm-note-text text-[15px] ${resolved ? "text-graphite" : "text-ink"}`}>
                {c.recordedAs || c.topicTitle}
              </span>
              <span className="mm-note-badge">
                {aligned ? (
                  <span className="mm-collision-badge" data-kind="aligned">
                    <CheckIcon className="h-3.5 w-3.5" />
                    {t("mirror.aligned")}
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
            <PatchLines views={views} struck={resolved} />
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
