"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { MarkedSentence, type LineMark } from "./marks";

/*
 * The proof: the whole notes page, always in view. Every line is a full
 * sentence with its marks; the one being worked on carries the red bar.
 * On phones the lines shrink to a 01 02 03 strip pinned under the header.
 */

export type ProofLine = {
  id: string;
  order: number;
  text: string;
  marks: LineMark[];
  rewrite: string | null;
  confirmed: boolean;
  open: boolean;
};

export function ProofPage({
  title,
  progress,
  seat,
  lines,
  activeId,
  onPick,
  foot,
}: {
  title: string;
  progress: string;
  seat: ReactNode;
  lines: ProofLine[];
  activeId: string | null;
  onPick: (id: string) => void;
  foot: ReactNode;
}) {
  const { t } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const step =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    const next = i + step;
    if (!step || next < 0 || next >= lines.length) return;
    e.preventDefault();
    onPick(lines[next].id);
    refs.current[next]?.focus();
  }

  return (
    <nav className="mm-proof" aria-label={t("gap.linesAria")}>
      <div className="mm-proof-head">
        <h1 className="mm-proof-title">{title}</h1>
        <p className="mm-proof-progress" aria-live="polite">
          {progress}
        </p>
        {seat}
      </div>
      <ol className="mm-proof-lines">
        {lines.map((line, i) => (
          <li key={line.id}>
            <button
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              className="mm-proof-line"
              aria-current={line.id === activeId ? "true" : undefined}
              data-open={line.open ? "true" : undefined}
              onClick={() => onPick(line.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="mm-proof-num" aria-hidden="true">
                {String(line.order).padStart(2, "0")}
              </span>
              <span className="mm-proof-text">
                <MarkedSentence
                  text={line.text}
                  marks={line.marks}
                  rewrite={line.rewrite}
                  confirmed={line.confirmed}
                  cells={3}
                />
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mm-proof-foot">{foot}</div>
    </nav>
  );
}
