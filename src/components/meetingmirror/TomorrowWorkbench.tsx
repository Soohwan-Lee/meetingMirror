"use client";

import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { LiveRedlineEvaluation, TomorrowStoryboard } from "@/lib/continuity";
import { ArrowRightIcon, CheckIcon, RotateCcwIcon } from "./icons";

/*
 * Feature 1 — "So, tomorrow morning" workbench (general mode only).
 *
 * TomorrowReplay  three clock beats on a 1px rail: coral where the morning
 *                 snags, emerald once a line was added or rewritten.
 * RewriteDesk     one editable minutes line with live slot checks under it.
 *                 The draft is pushed upstream on every keystroke so the
 *                 card status, the hero and /takeaway follow instantly.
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

export function TomorrowReplay({ storyboard }: { storyboard: TomorrowStoryboard }) {
  const { t } = useLang();
  const repaired = storyboard.mode === "repaired";
  return (
    <div className="mm-tmr" data-mode={storyboard.mode}>
      <div className="mm-tmr-head" aria-live="polite">
        <span className="mm-tmr-mode">{repaired ? t("tmr.repairedTag") : t("tmr.splitTag")}</span>
        <p className="mm-tmr-summary">{storyboard.summaryLine}</p>
        {repaired && storyboard.savedLabel ? (
          <span className="mm-tmr-saved">
            <CheckIcon className="h-3 w-3" />
            {storyboard.savedLabel}
          </span>
        ) : null}
      </div>
      <ol className="mm-tmr-beats" aria-label={t("tmr.aria")}>
        {storyboard.beats.map((b, i) => (
          <li key={`${b.time}-${i}`} className="mm-tmr-beat" data-tone={b.tone} style={{ ["--i" as string]: i }}>
            <span className="mm-tmr-time">{b.time}</span>
            <span className="mm-tmr-node" aria-hidden="true" />
            <div className="mm-tmr-body">
              <p className="mm-tmr-line">
                <span className="mm-tmr-actor">{b.actor}</span>
                <span className="mm-tmr-action">{b.action}</span>
              </p>
              {b.quote ? <p className="mm-tmr-quote">&ldquo;{b.quote}&rdquo;</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RewriteDesk({
  rowId,
  data,
  onSeeReplay,
}: {
  rowId: string;
  data: TomorrowWorkbenchData;
  onSeeReplay: () => void;
}) {
  const { t } = useLang();
  const { liveEval, rewrite, original, sample, onRewrite } = data;

  // Local text so the field can be emptied mid-edit; upstream stays the source of truth.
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

  const fieldId = `rewrite-${rowId}`;
  const helpId = `rewrite-help-${rowId}`;
  const edited = rewrite !== null;
  const tone = liveEval.allClosed ? "added" : liveEval.hasAnyClosed ? "partial" : liveEval.isEdited ? "open" : "idle";

  return (
    <div className="mm-redline">
      <label htmlFor={fieldId} className="mm-redline-label">
        {t("edit.label")}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        value={text}
        onChange={(e) => push(e.target.value)}
        aria-describedby={helpId}
        data-edited={edited ? "true" : undefined}
        spellCheck={false}
        className="mm-redline-field"
      />
      <div className="mm-redline-bar">
        <p id={helpId} className="mm-help">
          {t("edit.help")}
        </p>
        <div className="mm-redline-actions">
          <button type="button" className="mm-redline-act" onClick={() => push(sample)}>
            {t("edit.sample")}
          </button>
          {edited ? (
            <button type="button" className="mm-redline-act" data-quiet="true" onClick={() => push(original)}>
              <RotateCcwIcon className="h-3 w-3" />
              {t("edit.reset")}
            </button>
          ) : null}
        </div>
      </div>

      {liveEval.checks.length > 0 ? (
        <div className="mm-redline-checks">
          <p className="mm-redline-status" data-tone={tone} aria-live="polite">
            {liveEval.statusLabel}
          </p>
          <ul aria-label={t("edit.checksAria")}>
            {liveEval.checks.map((ck) => (
              <li key={ck.slotId} className="mm-redline-check" data-ok={ck.satisfied ? "true" : undefined}>
                {ck.satisfied ? (
                  <CheckIcon className="mm-redline-mark h-3.5 w-3.5" />
                ) : (
                  <span className="mm-redline-dot" aria-hidden="true" />
                )}
                <span className="min-w-0">
                  <span className="sr-only">{ck.satisfied ? t("edit.filled") : t("edit.open")} · </span>
                  <span className="mm-redline-check-label">{ck.label}</span>
                  {ck.satisfied && ck.matchedCue ? (
                    <span className="mm-redline-cue">{ck.matchedCue}</span>
                  ) : null}
                  {!ck.satisfied && ck.hint ? <span className="mm-redline-hint">{ck.hint}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {liveEval.isEdited && liveEval.hasAnyClosed ? (
        <button type="button" className="mm-textlink self-start text-[13px]" onClick={onSeeReplay}>
          {t("edit.seeReplay")}
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
