"use client";

import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { splitAtCaret } from "./caretAnchors";
import type { ConditionView } from "./SummaryDocument";

/*
 * The red pen. Empty cells where a line went missing, handwriting once a
 * phrase is proposed, black print once the team confirmed it.
 */

export type LineMark = {
  id: string;
  /** What is missing here, for screen readers. */
  label: string;
  /** The phrase written in, or null while the spot is empty. */
  wrote: string | null;
};

/** "+ Check first" -> "Check first" */
export function chipText(chipLabel: string): string {
  return chipLabel.replace(/^\+\s*/, "").trim();
}

/**
 * On paper the red ink already says "proposal", so the wrapper words are
 * hidden on screen. Copied text and screen readers keep the full sentence.
 */
export function bareProposal(line: string): string {
  return line
    .replace(/^\s*(제안|Proposal)\s*:\s*/i, "")
    .replace(/\s*\([^()]*(확인 필요|to confirm)\)\s*$/i, "")
    .trim();
}

export function ProposalText({ line }: { line: string }) {
  const bare = bareProposal(line);
  if (bare === line.trim()) return <>{line}</>;
  return (
    <>
      <span aria-hidden="true">{bare}</span>
      <span className="sr-only">{line}</span>
    </>
  );
}

/** Marks for one notes line, in condition order. */
export function lineMarks(views: ConditionView[]): LineMark[] {
  return views
    .filter((v) => v.options.length > 0)
    .map((v) => ({
      id: v.cond.id,
      label: v.cond.label,
      wrote: v.selected ? chipText(v.selected.chipLabel) : null,
    }));
}

export function Cells({ label, n = 4, caret = false }: { label?: string; n?: number; caret?: boolean }) {
  const { t } = useLang();
  return (
    <span className="mm-gap" data-caret={caret ? "true" : undefined}>
      <span className="mm-cells" style={{ ["--n" as string]: n }} aria-hidden="true" />
      {label ? <span className="sr-only">{t("mark.missing", { label })}</span> : null}
    </span>
  );
}

export function Wrote({ children, printed = false }: { children: ReactNode; printed?: boolean }) {
  if (printed) return <strong className="mm-printed">{children}</strong>;
  return (
    <span className="mm-wrote" data-fresh="true">
      {children}
    </span>
  );
}

/** Word-level diff that keeps the shared start and end in black. */
export function diffMiddle(original: string, next: string): [string, string, string] {
  const a = original.trim().split(/\s+/);
  const b = next.trim().split(/\s+/);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [
    b.slice(0, start).join(" "),
    b.slice(start, b.length - end).join(" "),
    end > 0 ? b.slice(b.length - end).join(" ") : "",
  ];
}

/** A notes line with its marks: cells, handwriting, print, or a rewrite in red. */
export function MarkedSentence({
  text,
  marks,
  rewrite = null,
  confirmed = false,
  cells = 4,
  caret = false,
  anchorId,
}: {
  text: string;
  marks: LineMark[];
  rewrite?: string | null;
  confirmed?: boolean;
  cells?: number;
  caret?: boolean;
  /** Which condition decides where the marks go (defaults to the first mark). */
  anchorId?: string;
}) {
  const { lang } = useLang();
  if (rewrite) {
    const [head, middle, tail] = diffMiddle(text, rewrite);
    return (
      <>
        {head} {middle ? <span className={confirmed ? undefined : "mm-penned"}>{middle}</span> : null} {tail}
      </>
    );
  }
  if (marks.length === 0) return <>{text}</>;
  const [before, after] = splitAtCaret(text, anchorId ?? marks[0].id, lang);
  const wrote = marks.filter((m) => m.wrote);
  const empty = confirmed ? [] : marks.filter((m) => !m.wrote);
  return (
    <>
      {before}
      {wrote.map((m) => (
        <span key={`${m.id}:${m.wrote}`}>
          {" "}
          <Wrote printed={confirmed}>{m.wrote}</Wrote>
        </span>
      ))}
      {empty.length > 0 ? (
        <>
          {" "}
          <Cells n={cells} caret={caret} label={empty.map((m) => m.label).join(", ")} />
        </>
      ) : null}
      {after ? ` ${after}` : null}
    </>
  );
}
