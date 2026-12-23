"use client";

/*
 * Small text helpers for proposed lines.
 */

/** "+ Check first" -> "Check first" */
export function chipText(chipLabel: string): string {
  return chipLabel.replace(/^\+\s*/, "").trim();
}

/**
 * The status beside a line already says it is waiting for the team, so the
 * wrapper words are hidden on screen. Copied text and screen readers keep
 * the full sentence.
 */
export function bareProposal(line: string): string {
  const cleaned = line
    .replace(/^\s*(제안|Proposal)\s*:\s*/i, "")
    .replace(/\s*\([^()]*(확인 필요|to confirm)\)\s*$/i, "")
    .trim();
  return cleaned.replace(/^[a-z]/, (ch) => ch.toUpperCase());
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
