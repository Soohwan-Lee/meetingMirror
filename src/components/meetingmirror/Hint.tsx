"use client";

import { useState, type ReactNode } from "react";

/**
 * A small "?" info bubble (말풍선). The plain label leads; the research term or
 * a one-line explanation is tucked behind this, so first-timers are never forced
 * to parse jargon but can peek at it on demand.
 *
 * Works on hover (desktop) and tap (touch) via a click toggle.
 */
export function Hint({
  label,
  children,
}: {
  /** Accessible label, e.g. "What does 'Mirror' mean?" */
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-stone-400 text-[10px] font-bold leading-none text-stone-500 transition hover:border-stone-900 hover:text-stone-900"
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-1/2 top-6 z-20 w-64 -translate-x-1/2 rounded-md border border-stone-300 bg-white px-3 py-2 text-left text-xs font-normal normal-case leading-5 tracking-normal text-stone-700 shadow-lg"
        >
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-stone-300 bg-white" />
          {children}
        </span>
      )}
    </span>
  );
}
