"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import type { TopicDotGroup, TurnDotItem, TurnDotState } from "@/lib/ledger";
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

/* ------------------------------------------------------------------ */
/* Evidence bar: one thin tick per remark, each opens its remark        */
/* ------------------------------------------------------------------ */

const TURN_STATE_KEY: Record<TurnDotState, MessageKey> = {
  kept: "turn.kept",
  passed: "turn.passed",
  dropped: "turn.dropped",
  waiting: "turn.waiting",
};

/** Beyond this many remarks, runs of passed ones fold into a count. */
const FOLD_OVER = 60;
const FOLD_RUN = 4;

type Cell = { kind: "turn"; dot: TurnDotItem } | { kind: "fold"; id: string; count: number };

function toCells(dots: TurnDotItem[], fold: boolean): Cell[] {
  if (!fold) return dots.map((dot) => ({ kind: "turn", dot }));
  const cells: Cell[] = [];
  let run: TurnDotItem[] = [];
  const flush = () => {
    if (run.length >= FOLD_RUN) cells.push({ kind: "fold", id: `fold-${run[0].turnId}`, count: run.length });
    else for (const dot of run) cells.push({ kind: "turn", dot });
    run = [];
  };
  for (const dot of dots) {
    if (dot.state === "passed") run.push(dot);
    else {
      flush();
      cells.push({ kind: "turn", dot });
    }
  }
  flush();
  return cells;
}

export function EvidenceBar({
  dots,
  total,
  label,
  verified,
  activeTurnId,
  onPick,
}: {
  dots: TurnDotItem[];
  /** Remarks in the whole meeting; decides whether runs fold. */
  total: number;
  /** Names the group for assistive tech. */
  label: string;
  /** The team rechecked this line, so its filled-in remarks are settled. */
  verified: boolean;
  activeTurnId: string | null;
  onPick: (dot: TurnDotItem) => void;
}) {
  const { t } = useLang();
  return (
    <div className="mm-ev" role="group" aria-label={label}>
      {toCells(dots, total > FOLD_OVER).map((cell) =>
        cell.kind === "fold" ? (
          <span key={cell.id} className="mm-ev-fold" title={t("turn.folded", { n: cell.count })}>
            <span aria-hidden="true">+{cell.count}</span>
            <span className="sr-only">{t("turn.folded", { n: cell.count })}</span>
          </span>
        ) : (
          <button
            key={cell.dot.turnId}
            type="button"
            className="mm-ev-tick"
            data-state={cell.dot.state === "waiting" && verified ? "verified" : cell.dot.state}
            data-active={cell.dot.turnId === activeTurnId ? "true" : undefined}
            aria-label={t("turn.aria", {
              n: cell.dot.turnIndex + 1,
              time: cell.dot.timestamp,
              state: cell.dot.state === "waiting" && verified ? t("map.done") : t(TURN_STATE_KEY[cell.dot.state]),
            })}
            title={`${cell.dot.timestamp} ${cell.dot.excerpt}`}
            onClick={() => onPick(cell.dot)}
          />
        ),
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /mirror, left rail: one ruled row per decision                       */
/* ------------------------------------------------------------------ */

export type DotMapLine = {
  id: string;
  order: number;
  text: string;
  /** Full decision line for assistive labels and hover tooltips when text is a concise topic index. */
  fullText?: string;
  dots: TopicDotGroup["dots"];
  /** Read-only wording of where this line stands. */
  status: string;
  tone: StatusTone;
};

export function DotMap({
  title,
  progress,
  lines,
  activeId,
  onPick,
  onTurn,
  foot,
}: {
  title: string;
  progress: ReactNode;
  lines: DotMapLine[];
  activeId: string | null;
  onPick: (id: string) => void;
  onTurn: (id: string, turnId: string) => void;
  foot: ReactNode;
}) {
  const { t } = useLang();

  function onKey(e: KeyboardEvent<HTMLOListElement>) {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    const at = lines.findIndex((l) => l.id === activeId);
    const next = lines[at + step];
    if (!next) return;
    e.preventDefault();
    onPick(next.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-line="${next.id}"]`)?.focus();
  }

  return (
    <section className="mm-map" aria-labelledby="map-title">
      <header className="mm-map-head">
        <h1 id="map-title" className="mm-map-title">
          {title}
        </h1>
        <p className="mm-map-progress" aria-live="polite">
          {progress}
        </p>
      </header>
      <ol className="mm-map-lines" onKeyDown={onKey}>
        {lines.map((line) => {
          const active = line.id === activeId;
          // What was said but never made it into the line.
          const missed = active ? line.dots.filter((d) => d.state === "dropped" || d.state === "waiting") : [];
          return (
            <li key={line.id} className="mm-map-line" data-active={active ? "true" : undefined} data-tone={line.tone}>
              <button
                type="button"
                className="mm-map-pick"
                data-line={line.id}
                aria-current={active ? "true" : undefined}
                aria-label={`${String(line.order).padStart(2, "0")} · ${line.fullText || line.text} · ${line.status}`}
                title={line.fullText && line.fullText !== line.text ? line.fullText : undefined}
                onClick={() => onPick(line.id)}
              >
                <span className="mm-map-num" aria-hidden="true">
                  {String(line.order).padStart(2, "0")}
                </span>
                <span className="mm-map-text">{line.text}</span>
                <span className="mm-map-status">
                  <StatusDot tone={line.tone} />
                  <span>{line.status}</span>
                </span>
              </button>
              {missed.length > 0 ? (
                <button
                  type="button"
                  className="mm-textlink mm-map-quotes"
                  onClick={() => onTurn(line.id, missed[0].turnId)}
                >
                  {t("map.gQuotes", { n: missed.length })}
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="mm-map-foot">{foot}</div>
    </section>
  );
}
