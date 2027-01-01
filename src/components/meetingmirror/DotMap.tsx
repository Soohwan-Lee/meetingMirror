"use client";

import { AlertTriangleIcon, CheckCircleIcon, MinusCircleIcon, ReturnIcon } from "./icons";

/*
 * Where things stand, in three colours used everywhere:
 *   open     rose     a condition is missing
 *   filled   amber    written in, the team hasn't rechecked it
 *   done     emerald  the team rechecked it
 *   self     neutral  closed by hand here, which is not a team recheck
 * and a neutral for lines with nothing missing.
 */

export type StatusTone = "open" | "filled" | "done" | "self" | "fine";

/** A small status light, a different shape per state. Decorative: the text beside it carries the meaning. */
export function StatusDot({ tone }: { tone: StatusTone }) {
  return <span className="mm-status" data-tone={tone} aria-hidden="true" />;
}

/** A line one week on: it held, was left out again, became a problem, or never came up. */
export function OutcomeIcon({ status }: { status: "held" | "slipped" | "recurred" | "unobserved" }) {
  const Icon =
    status === "held"
      ? CheckCircleIcon
      : status === "slipped"
        ? ReturnIcon
        : status === "unobserved"
          ? MinusCircleIcon
          : AlertTriangleIcon;
  return (
    <span className="mm-outcomeicon" data-status={status} aria-hidden="true">
      <Icon className="h-4 w-4" />
    </span>
  );
}
