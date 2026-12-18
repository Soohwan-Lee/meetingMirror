"use client";

import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import type {
  CounterfactualOption,
  DecisionLedgerRow,
  OpenConditionItem,
  ProofQuoteItem,
  RowCollisionResult,
} from "@/lib/ledger";
import { CheckIcon } from "./icons";
import type { BubbleVariant } from "./primitives";

/*
 * Shared helpers for the living meeting note (Step 3 gap cards and the
 * Step 4 minutes sheet): open conditions with their two repair options,
 * the post-reveal row title, and how a verbatim remark is drawn.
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

/** Post-reveal row title (Steps 3–4 only — never in research recall). */
export function rowTitle(c: RowCollisionResult): string {
  return c.recordedAs || c.displayTitle || c.topicTitle;
}

/** Excerpt with one trailing ellipsis when the remark was shortened. */
export function quoteText(q: ProofQuoteItem): string {
  const text = q.excerpt.trim();
  return q.truncated ? `${text.replace(/(\.\.\.|…)+$/u, "").trimEnd()}…` : text;
}

export function quoteVariant(q: ProofQuoteItem): BubbleVariant {
  if (q.role === "cutoff") return "cut";
  if (q.role === "question") return "question";
  return "normal";
}

/** Short avatar label for a pseudonym ("참석자 B" / "Participant B" -> "B"). */
export function aliasInitial(alias: string): string {
  const parts = alias.trim().split(/\s+/);
  return parts[parts.length - 1]?.slice(0, 2) || "?";
}

/** The two "other ways to check" for one open condition, as toggles. */
export function CfToggles({ view }: { view: ConditionView }) {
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
            className="mm-cf"
          >
            {on ? <CheckIcon className="h-3.5 w-3.5" /> : <span aria-hidden="true">+</span>}
            {opt.chipLabel.replace(/^\+\s*/, "")}
          </button>
        );
      })}
    </span>
  );
}
