"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * A friendly speech-bubble (말풍선) that appears once, the first time a user
 * reaches a given spot, then remembers it was dismissed (localStorage). Used to
 * point at the single most important interaction on a screen without adding
 * permanent clutter.
 */
export function FirstTimeTip({
  id,
  children,
}: {
  /** Stable key so each tip is only shown/dismissed once. */
  id: string;
  children: ReactNode;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Reading persisted dismissal on mount is a legitimate external-sync effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      if (localStorage.getItem(`meetingmirror:tip:${id}`) !== "seen") {
        setShow(true);
      }
    } catch {
      // ignore — no persistence available
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [id]);

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem(`meetingmirror:tip:${id}`, "seen");
    } catch {
      // ignore
    }
  }

  if (!show) return null;

  return (
    <div className="relative animate-rise rounded-lg bg-tension-soft px-4 py-3 text-sm leading-6 text-ink ring-1 ring-tension/20">
      <span className="absolute -top-1.5 left-8 h-3 w-3 rotate-45 bg-tension-soft" />
      <div className="flex items-start gap-3">
        <span aria-hidden className="text-base leading-6">
          💡
        </span>
        <p className="flex-1 text-secondary">{children}</p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="dismiss"
          className="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold text-tension transition-colors duration-150 hover:bg-tension/10"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
