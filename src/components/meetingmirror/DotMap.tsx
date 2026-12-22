"use client";

import { useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import type { TopicDotGroup, TurnDotItem, TurnDotState } from "@/lib/ledger";

/*
 * One dot is one remark in the meeting.
 *
 *   kept      solid carbon, on the line
 *   passed    a single grey pixel, on the line
 *   dropped   an empty socket, and the red dot that fell out of it
 *   waiting   a socket with a carbon core
 *
 * These dots only ever stand for remarks. What people intend to do is drawn
 * by `IntentDot`, which can split in half and never falls.
 */

const DISC = "M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z";
const RING = `${DISC}M2 1v1h-1v4h1v1h4v-1h1v-4h-1v-1z`;
const CORE = "M3 2h2v1h1v2h-1v1h-2v-1h-1v-2h1z";

function Bitmap({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 8 8" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <path fillRule="evenodd" d={d} />
    </svg>
  );
}

/** One remark. Decorative: the button or the text beside it carries the name. */
export function TurnDot({ state, fall = true }: { state: TurnDotState; fall?: boolean }) {
  return (
    <span className="mm-dot" data-state={state} data-fall={fall ? "true" : undefined} aria-hidden="true">
      {state === "passed" ? <span className="mm-dot-pixel" /> : null}
      {state === "kept" ? <Bitmap d={DISC} /> : null}
      {state === "dropped" ? (
        <>
          <Bitmap d={RING} />
          <span className="mm-dot-thread" />
          <Bitmap d={DISC} className="mm-dot-fallen" />
        </>
      ) : null}
      {state === "waiting" ? (
        <>
          <Bitmap d={RING} />
          <Bitmap d={CORE} className="mm-dot-core" />
        </>
      ) : null}
    </span>
  );
}

/** One person's first move. "split" means the answers cannot run together. */
export function IntentDot({ state }: { state: "empty" | "set" | "split" }) {
  return (
    <span className="mm-intent" data-state={state} aria-hidden="true">
      <svg viewBox="0 0 10 10" shapeRendering="crispEdges">
        {state === "split" ? (
          <>
            <path fill="var(--carbon)" d="M2 0h2v8h-2v-1h-1v-1h-1v-4h1v-1h1z" />
            <path fill="var(--signal)" d="M6 2h2v1h1v1h1v4h-1v1h-1v1h-2z" />
          </>
        ) : (
          <path fill="currentColor" fillRule="evenodd" transform="translate(1 1)" d={state === "set" ? DISC : RING} />
        )}
      </svg>
    </span>
  );
}

/** A line one week on: it held, or it fell out again. */
export function OutcomeDots({ held }: { held: boolean }) {
  return (
    <span className="mm-outcomedots" data-held={held ? "true" : undefined} aria-hidden="true">
      <Bitmap d={held ? DISC : RING} />
      {held ? null : <Bitmap d="M3 0h2v5h2v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h2z" className="mm-outcomedots-arrow" />}
      <Bitmap d={DISC} className={held ? undefined : "mm-outcomedots-out"} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* A row of remarks                                                     */
/* ------------------------------------------------------------------ */

export const DOT_STATE_KEY: Record<TurnDotState, MessageKey> = {
  kept: "dot.kept",
  passed: "dot.passed",
  dropped: "dot.dropped",
  waiting: "dot.waiting",
};

/** Beyond this many remarks, runs of passed dots fold into one tick with a count. */
const FOLD_OVER = 60;
const FOLD_RUN = 4;

type Cell = { kind: "dot"; dot: TurnDotItem } | { kind: "fold"; id: string; count: number };

function toCells(dots: TurnDotItem[], fold: boolean): Cell[] {
  if (!fold) return dots.map((dot) => ({ kind: "dot", dot }));
  const cells: Cell[] = [];
  let run: TurnDotItem[] = [];
  const flush = () => {
    if (run.length >= FOLD_RUN) cells.push({ kind: "fold", id: `fold-${run[0].turnId}`, count: run.length });
    else for (const dot of run) cells.push({ kind: "dot", dot });
    run = [];
  };
  for (const dot of dots) {
    if (dot.state === "passed") run.push(dot);
    else {
      flush();
      cells.push({ kind: "dot", dot });
    }
  }
  flush();
  return cells;
}

export function DotRow({
  dots,
  total,
  label,
  activeTurnId = null,
  onPick,
  onPeek,
}: {
  dots: TurnDotItem[];
  /** Remarks in the whole meeting; decides whether runs fold. */
  total: number;
  /** Names the group for assistive tech. */
  label: string;
  activeTurnId?: string | null;
  /** Without it the row is a picture, not a set of buttons. */
  onPick?: (dot: TurnDotItem) => void;
  onPeek?: (dot: TurnDotItem | null) => void;
}) {
  const { t } = useLang();
  const cells = toCells(dots, total > FOLD_OVER);
  if (!onPick) {
    return (
      <span className="mm-dots" role="img" aria-label={label}>
        {cells.map((cell) =>
          cell.kind === "fold" ? (
            <span key={cell.id} className="mm-dot-foldtick">
              {cell.count}
            </span>
          ) : (
            <TurnDot key={cell.dot.turnId} state={cell.dot.state} />
          ),
        )}
      </span>
    );
  }
  return (
    <div className="mm-dots" role="group" aria-label={label} onMouseLeave={onPeek ? () => onPeek(null) : undefined}>
      {cells.map((cell) =>
        cell.kind === "fold" ? (
          <span key={cell.id} className="mm-dot-foldtick" title={t("dot.folded", { n: cell.count })}>
            <span aria-hidden="true">{cell.count}</span>
            <span className="sr-only">{t("dot.folded", { n: cell.count })}</span>
          </span>
        ) : (
          <button
            key={cell.dot.turnId}
            type="button"
            className="mm-dot-btn"
            data-state={cell.dot.state}
            data-active={cell.dot.turnId === activeTurnId ? "true" : undefined}
            aria-label={t("dot.aria", {
              n: cell.dot.turnIndex + 1,
              time: cell.dot.timestamp,
              state: t(DOT_STATE_KEY[cell.dot.state]),
            })}
            title={`${cell.dot.timestamp} ${cell.dot.excerpt}`}
            onClick={() => onPick(cell.dot)}
            onMouseEnter={onPeek ? () => onPeek(cell.dot) : undefined}
            onFocus={onPeek ? () => onPeek(cell.dot) : undefined}
            onBlur={onPeek ? () => onPeek(null) : undefined}
          >
            <TurnDot state={cell.dot.state} />
          </button>
        ),
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /mirror, left column: the whole meeting, one block per decision      */
/* ------------------------------------------------------------------ */

export type DotMapLine = {
  id: string;
  order: number;
  text: string;
  dots: TopicDotGroup["dots"];
  /** Read-only wording of where this line stands. */
  status: string;
  tone: "open" | "waiting" | "done";
};

export function DotMap({
  title,
  progress,
  seat,
  lines,
  total,
  activeId,
  activeTurnId,
  onPick,
  onTurn,
  foot,
  titleRef,
}: {
  title: string;
  progress: ReactNode;
  seat: ReactNode;
  lines: DotMapLine[];
  total: number;
  activeId: string | null;
  activeTurnId: string | null;
  onPick: (id: string) => void;
  onTurn: (id: string, turnId: string) => void;
  foot: ReactNode;
  titleRef?: RefObject<HTMLHeadingElement | null>;
}) {
  const { t } = useLang();
  const [peek, setPeek] = useState<{ id: string; dot: TurnDotItem } | null>(null);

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
        <h1 id="map-title" ref={titleRef} className="mm-map-title">
          {title}
        </h1>
        <p className="mm-map-progress" aria-live="polite">
          {progress}
        </p>
        {seat}
      </header>
      <ol className="mm-map-lines" onKeyDown={onKey}>
        {lines.map((line) => {
          const active = line.id === activeId;
          const shown = peek?.id === line.id ? peek.dot : null;
          return (
            <li key={line.id} className="mm-map-line" data-active={active ? "true" : undefined} data-tone={line.tone}>
              <DotRow
                dots={line.dots}
                total={total}
                label={t("dot.groupAria", { n: line.order })}
                activeTurnId={active ? activeTurnId : null}
                onPick={(dot) => onTurn(line.id, dot.turnId)}
                onPeek={(dot) => setPeek(dot ? { id: line.id, dot } : null)}
              />
              <button
                type="button"
                className="mm-map-pick"
                data-line={line.id}
                aria-current={active ? "true" : undefined}
                onClick={() => onPick(line.id)}
              >
                <span className="mm-bit mm-map-num" aria-hidden="true">
                  {String(line.order).padStart(2, "0")}
                </span>
                <span className="mm-map-text">{line.text}</span>
              </button>
              <p className="mm-map-status" data-peek={shown ? "true" : undefined}>
                {shown ? (
                  <>
                    <span className="mm-t-ts">{shown.timestamp}</span> <span>{shown.excerpt}</span>
                  </>
                ) : (
                  line.status
                )}
              </p>
            </li>
          );
        })}
      </ol>
      <div className="mm-map-foot">{foot}</div>
    </section>
  );
}
