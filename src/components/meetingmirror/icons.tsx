/*
 * Line icons on one 24px grid: 2px strokes, round caps, currentColor.
 * No emoji, no third-party packs.
 */

import type { ReactNode } from "react";

type IconProps = {
  className?: string;
};

function Line({ className = "h-4 w-4", children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Brand: the seam as a mark. A square split in two, shared side light  */
/* and private side dark, with one circle counterchanged across it.     */
/* Ink only, so it is already correct under plain ink and on obsidian.  */
/* Geometry is shared with src/app/icon.svg; keep both in sync.         */
/* ------------------------------------------------------------------ */

export function BrandMark({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="8.25"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <path d="M16 0h7a9 9 0 0 1 9 9v14a9 9 0 0 1-9 9h-7z" fill="var(--ink)" />
      <path d="M16 10a6 6 0 0 0 0 12z" fill="var(--ink)" />
      <path d="M16 10a6 6 0 0 1 0 12z" fill="var(--surface)" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation & actions                                                 */
/* ------------------------------------------------------------------ */

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <Line className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Line>
  );
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <Line className={className}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Line>
  );
}

export function CheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Line>
  );
}

export function XIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Line>
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <Line className={className}>
      <path d="m6 9 6 6 6-6" />
    </Line>
  );
}

export function UploadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M12 15V4M7 9l5-5 5 5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </Line>
  );
}

export function DownloadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M12 4v11M7 10l5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </Line>
  );
}

export function RefreshIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5" />
    </Line>
  );
}

export function RotateCcwIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5" />
    </Line>
  );
}

export function GearIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Line className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Line>
  );
}

export function SlidersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
      <circle cx="16" cy="8" r="2.5" />
      <circle cx="8" cy="16" r="2.5" />
    </Line>
  );
}

export function MoreIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Line className={className}>
      <path strokeWidth="3" d="M5 12h.01M12 12h.01M19 12h.01" />
    </Line>
  );
}

/* ------------------------------------------------------------------ */
/* Status & privacy                                                     */
/* ------------------------------------------------------------------ */

/** Settled: it held, or the team rechecked it. */
export function CheckCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Line className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.7 2.7L16 9.5" />
    </Line>
  );
}

/** Nothing was seen either way. */
export function MinusCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Line className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12h7" />
    </Line>
  );
}

/** It came back open. */
export function ReturnIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3" />
    </Line>
  );
}

export function LockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Line>
  );
}

/** Tiny lock for 12px privacy cues. */
export function LockTinyIcon({ className = "h-3 w-3" }: IconProps) {
  return <LockIcon className={className} />;
}

export function EyeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </Line>
  );
}

/** Eye toggle: open or closed in one component. */
export function EyeToggleIcon({ open, className = "h-4 w-4" }: IconProps & { open: boolean }) {
  if (open) return <EyeIcon className={className} />;
  return (
    <Line className={className}>
      <path d="M10 5.7a9 9 0 0 1 2-.2c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3M6.2 7.3A15.5 15.5 0 0 0 2.5 12S6 18.5 12 18.5a9.5 9.5 0 0 0 4.2-1M4 4l16 16" />
    </Line>
  );
}

export function AlertTriangleIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M12 4 2.8 19.5h18.4zM12 10v4M12 16.8h.01" />
    </Line>
  );
}

export function UsersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />
    </Line>
  );
}

/** Small spark, used only for "simulate" actions. */
export function SparkIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Line className={className}>
      <path d="M12 3.5 14 10l6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z" />
    </Line>
  );
}

/** Cut-off cue on the conversation strip. */
export function ScissorsIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <Line className={className}>
      <circle cx="6" cy="6.5" r="2.5" />
      <circle cx="6" cy="17.5" r="2.5" />
      <path d="M8.2 8 20 17M8.2 16 20 7" />
    </Line>
  );
}
