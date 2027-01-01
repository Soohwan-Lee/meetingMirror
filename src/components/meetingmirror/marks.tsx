"use client";

/*
 * Small text helpers for proposed lines.
 */

const LEAD = /^\s*(제안|Proposal)\s*:\s*/i;
const TAIL = /\s*(\([^()]*(?:확인 필요|to confirm)\))\s*$/i;

/** "+ Check first" -> "Check first" */
export function chipText(chipLabel: string): string {
  return chipLabel.replace(/^\+\s*/, "").trim();
}

/**
 * A proposed line with its status in sight: a "Proposal" tag, the sentence,
 * and the quiet "(to confirm)". A line without those markers is shown as it is.
 */
export function ProposalText({ line }: { line: string }) {
  const lead = line.match(LEAD);
  const rest = lead ? line.slice(lead[0].length) : line;
  const tail = rest.match(TAIL);
  if (!lead && !tail) return <>{line}</>;
  const body = (tail ? rest.slice(0, tail.index) : rest).trim();
  return (
    <span className="mm-proposal">
      {lead ? (
        <>
          <span className="mm-proposal-tag">{lead[1]}</span>{" "}
        </>
      ) : null}
      {body}
      {tail ? (
        <>
          {" "}
          <span className="mm-proposal-note">{tail[1]}</span>
        </>
      ) : null}
    </span>
  );
}
