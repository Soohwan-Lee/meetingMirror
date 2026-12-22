"use client";

import { useState, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { LiveRedlineEvaluation, TomorrowStoryboard } from "@/lib/continuity";
import { CheckIcon } from "./icons";

/*
 * The morning after, and the line being rewritten (general mode).
 *
 * TomorrowReplay   three clock times; a wavy pen underline where the
 *                  morning snags, plain print once a line was written in.
 * useRewriteDraft  the state behind editing a notes line in place.
 * LiveChecks       what the draft still leaves open, updated per keystroke.
 */

export type TomorrowWorkbenchData = {
  storyboard: TomorrowStoryboard;
  liveEval: LiveRedlineEvaluation;
  /** The user's rewrite as stored upstream (null = untouched). */
  rewrite: string | null;
  /** The line as it stands in the minutes. */
  original: string;
  /** A ready-made rewrite that closes the open items. */
  sample: string;
  onRewrite: (text: string | null) => void;
};

export function TomorrowReplay({
  storyboard,
  title,
  extra,
}: {
  storyboard: TomorrowStoryboard;
  title: string;
  /** Sits beside the title (e.g. the view switch). */
  extra?: ReactNode;
}) {
  const { t } = useLang();
  const repaired = storyboard.mode === "repaired";
  return (
    <div className="mm-tmr" data-mode={storyboard.mode}>
      <div className="mm-tmr-head">
        <h3 className="mm-tmr-title">{title}</h3>
        {extra}
      </div>
      <div aria-live="polite">
        <p className="mm-tmr-summary">
          {storyboard.summaryLine}
          {repaired && storyboard.savedLabel ? <span className="mm-tmr-saved"> {storyboard.savedLabel}</span> : null}
        </p>
      </div>
      <ol className="mm-tmr-beats" aria-label={t("tmr.aria")}>
        {storyboard.beats.map((b, i) => (
          <li key={`${b.time}-${i}`} className="mm-tmr-beat" data-tone={b.tone}>
            <span className="mm-tmr-time">{b.time}</span>
            <span className="mm-tmr-actor">{b.actor}</span>
            <span className="mm-tmr-action">
              <span>{b.action}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Editing a notes line in place. The local text can be emptied mid-edit;
 * upstream stays the source of truth and hears about every keystroke, so
 * the page, the morning and /takeaway follow instantly.
 */
export function useRewriteDraft(data: TomorrowWorkbenchData): { text: string; push: (next: string) => void } {
  const { rewrite, original, onRewrite } = data;
  const [text, setText] = useState<string>(rewrite ?? original);
  const [prevRewrite, setPrevRewrite] = useState<string | null>(rewrite);
  const [prevOriginal, setPrevOriginal] = useState<string>(original);
  if (prevOriginal !== original) {
    // Language switch (or new meeting): an untouched line follows the new original.
    setPrevOriginal(original);
    setPrevRewrite(rewrite);
    if (rewrite === null) setText(original);
    else if (rewrite.trim() !== text.trim()) setText(rewrite);
  } else if (prevRewrite !== rewrite) {
    setPrevRewrite(rewrite);
    const upstream = rewrite ?? original;
    if (upstream.trim() !== text.trim() && !(rewrite === null && !text.trim())) setText(upstream);
  }

  function push(next: string) {
    setText(next);
    onRewrite(next.trim() && next.trim() !== original.trim() ? next : null);
  }
  return { text, push };
}

/** What the line still leaves open, checked as the user types. */
export function LiveChecks({ liveEval }: { liveEval: LiveRedlineEvaluation }) {
  const { t } = useLang();
  if (liveEval.checks.length === 0) return null;
  return (
    <div className="mm-checks">
      <p className="mm-checks-status" aria-live="polite">
        {liveEval.statusLabel}
      </p>
      <ul aria-label={t("edit.checksAria")}>
        {liveEval.checks.map((ck) => (
          <li key={ck.slotId} className="mm-tick" data-ok={ck.satisfied ? "true" : undefined}>
            {ck.satisfied ? <CheckIcon className="h-4 w-4" /> : <span className="mm-tick-box" aria-hidden="true" />}
            <span className="min-w-0">
              <span className="sr-only">{ck.satisfied ? t("edit.filled") : t("edit.open")}: </span>
              <strong>{ck.label}</strong>
              {!ck.satisfied && ck.hint ? <span className="mm-tick-hint">{ck.hint}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
