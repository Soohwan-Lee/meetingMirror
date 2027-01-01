"use client";

import { useCallback, useMemo, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  type CounterfactualOption,
  type DecisionLedgerRow,
  type OpenConditionItem,
  type ProofQuoteItem,
  type RowCollisionResult,
  type TopicConditionalProbe,
} from "@/lib/ledger";
import { matchExactPresetId, parseTranscript, TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { CheckIcon } from "./icons";
import type { BubbleVariant } from "./primitives";

/*
 * Shared helpers for the living meeting note (Step 3 gap cards and the
 * Step 4 minutes sheet): open conditions with their two repair options,
 * the post-reveal row title, how a verbatim remark is drawn, and the one
 * place that decides whether names are hidden and how.
 */

/* ------------------------------------------------------------------ */
/* Hidden names                                                         */
/* ------------------------------------------------------------------ */

export type TextMask = (text: string) => string;

const AS_IS: TextMask = (text) => text;
const ALIAS_SPLIT_RE = /((?:참석자|Participant) [A-Z]{1,2}(?![A-Za-z]))/;

/** Every name in the meeting, by first remark, then anyone only on the attendee list. */
function rosterOf(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Whether names are hidden on this page, and the mask that hides them.
 * Pasted notes keep their own language when the interface switches, so a
 * sample meeting's names are masked in both languages under one alias.
 * Text that is already masked passes through unchanged.
 */
export function useSpeakerMask(): {
  namesLocked: boolean;
  mask: TextMask;
  aliasMap: Record<string, string>;
  speakers: string[];
} {
  const { lang } = useLang();
  const { parsedTranscript, attendeeProfiles, studyCondition, facilitatorUnlocked, groupFramingMode } =
    useMeetingMirror();
  const participantLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const namesLocked = participantLocked || groupFramingMode === "anon";
  const turns = parsedTranscript.turns;

  const { aliasMap, speakers } = useMemo(() => {
    const roster = rosterOf([...turns.map((tr) => tr.speaker), ...attendeeProfiles.map((a) => a.name)]);
    const map = buildLockedSpeakerAliasMap(roster, lang);
    const preset = TRANSCRIPT_PRESETS.find((p) => p.id === matchExactPresetId(turns));
    if (preset) {
      const ko = parseTranscript(preset.transcriptKo).turns;
      const en = parseTranscript(preset.transcriptEn).turns;
      ko.forEach((tr, i) => {
        const pair = [tr.speaker, en[i]?.speaker ?? ""].map((name) => name.trim());
        const alias = pair.map((name) => map[name.toLowerCase()]).find(Boolean);
        if (!alias) return;
        for (const name of pair) {
          if (!name || name.toLowerCase() in map) continue;
          map[name.toLowerCase()] = alias;
          roster.push(name);
        }
      });
    }
    return { aliasMap: map, speakers: roster };
  }, [turns, attendeeProfiles, lang]);

  const maskNames = useCallback<TextMask>(
    (text) =>
      text
        .split(ALIAS_SPLIT_RE)
        .map((part, i) => (i % 2 === 1 ? part : maskLockedSpeakerNamesInText(part, speakers, lang, aliasMap)))
        .join(""),
    [speakers, lang, aliasMap],
  );
  return { namesLocked, mask: namesLocked ? maskNames : AS_IS, aliasMap, speakers };
}

/** The writer sees their own words while typing; once they leave the field, names are hidden in it too. */
function useMaskedValue(value: string, mask: TextMask) {
  const [editing, setEditing] = useState(false);
  return {
    value: editing ? value : mask(value),
    onFocus: () => setEditing(true),
    onBlur: () => setEditing(false),
  };
}

export function MaskedInput({
  mask,
  value,
  ...rest
}: { mask: TextMask; value: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onFocus" | "onBlur">) {
  return <input {...rest} {...useMaskedValue(value, mask)} />;
}

export function MaskedTextArea({
  mask,
  value,
  ...rest
}: { mask: TextMask; value: string } & Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "onFocus" | "onBlur"
>) {
  return <textarea {...rest} {...useMaskedValue(value, mask)} />;
}

function maskOption(cf: CounterfactualOption, mask: TextMask): CounterfactualOption {
  const { firstStep, secondStep } = cf.resolvedTrack;
  return {
    ...cf,
    chipLabel: mask(cf.chipLabel),
    patchLine: mask(cf.patchLine),
    followUpClause: mask(cf.followUpClause),
    effectBadge: mask(cf.effectBadge),
    ...(cf.sideCheckBadge ? { sideCheckBadge: mask(cf.sideCheckBadge) } : {}),
    resolvedTrack: { firstStep: mask(firstStep), ...(secondStep ? { secondStep: mask(secondStep) } : {}) },
  };
}

function maskTrack<T extends { label: string; firstStep: string; secondStep?: string }>(
  track: T | null,
  mask: TextMask,
): T | null {
  if (!track) return null;
  return {
    ...track,
    label: mask(track.label),
    firstStep: mask(track.firstStep),
    ...(track.secondStep ? { secondStep: mask(track.secondStep) } : {}),
  };
}

/** A decision as it may be shown. Ids stay, so picks and anchors keep working. */
export function maskCollision(c: RowCollisionResult, mask: TextMask): RowCollisionResult {
  return {
    ...c,
    topicTitle: mask(c.topicTitle),
    displayTitle: mask(c.displayTitle),
    recordedAs: mask(c.recordedAs),
    headline: mask(c.headline),
    questionPrompt: mask(c.questionPrompt),
    saidSignalLabel: mask(c.saidSignalLabel),
    teamSignalLabel: mask(c.teamSignalLabel),
    myTrack: maskTrack(c.myTrack, mask),
    altTrack: maskTrack(c.altTrack, mask),
    counterfactuals: c.counterfactuals.map((cf) => maskOption(cf, mask)),
  };
}

export function maskRow(row: DecisionLedgerRow, mask: TextMask): DecisionLedgerRow {
  return {
    ...row,
    topicTitle: mask(row.topicTitle),
    displayTitle: mask(row.displayTitle),
    recordedAs: mask(row.recordedAs),
    myCounterReason: mask(row.myCounterReason),
    openConditions: row.openConditions.map((cond) => ({ ...cond, label: mask(cond.label), why: mask(cond.why) })),
  };
}

export function maskProbe(probe: TopicConditionalProbe, mask: TextMask): TopicConditionalProbe {
  return {
    ...probe,
    minutesLine: mask(probe.minutesLine),
    vignette: mask(probe.vignette),
    question: mask(probe.question),
    options: probe.options.map((o) => ({
      ...o,
      label: mask(o.label),
      shortLabel: mask(o.shortLabel),
      description: mask(o.description),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Rows and remarks                                                     */
/* ------------------------------------------------------------------ */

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

/** Post-reveal row title (Steps 3–4 only — never in research recall). Pass the mask unless `c` is already masked. */
export function rowTitle(c: RowCollisionResult, mask: TextMask = AS_IS): string {
  return mask(c.recordedAs || c.displayTitle || c.topicTitle);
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
export function CfToggles({ view, mask = AS_IS }: { view: ConditionView; mask?: TextMask }) {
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
            {mask(opt.chipLabel).replace(/^\+\s*/, "")}
          </button>
        );
      })}
    </span>
  );
}
