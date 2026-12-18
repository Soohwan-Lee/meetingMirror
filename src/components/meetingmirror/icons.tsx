/*
 * Clear Glass icon set.
 * One grid (20×20), one stroke (1.5), round caps and joins, currentColor.
 * No emoji, no third-party icon packs.
 */

import type { ReactNode } from "react";

type IconProps = {
  className?: string;
};

type SvgProps = IconProps & { children: ReactNode; viewBox?: string };

function Svg({ className = "h-4 w-4", viewBox = "0 0 20 20", children }: SvgProps) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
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
/* Brand — "Gap Mark"                                                   */
/* A note with three lines; the middle line breaks and a cobalt block   */
/* fills the gap. The notes were right — they were only missing a line. */
/* Geometry is shared with src/app/icon.svg; keep both in sync.         */
/* ------------------------------------------------------------------ */

type BrandMarkProps = IconProps & {
  /** Hero use: the cobalt block slides into the gap once. */
  settle?: boolean;
  /** Single-colour version that follows `currentColor`. */
  mono?: boolean;
  /** Accessible name; when omitted the mark is decorative. */
  title?: string;
};

export function BrandMark({ className = "h-7 w-7", settle = false, mono = false, title }: BrandMarkProps) {
  const tile = mono ? "currentColor" : "#0F172A";
  const line = "#FFFFFF";
  const fill = mono ? "rgba(255,255,255,0.62)" : "#2B5BD7";
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect width="32" height="32" rx="9" fill={tile} />
      <rect x="8" y="8.5" width="16" height="3" rx="1.5" fill={line} />
      <rect x="8" y="14.5" width="4.5" height="3" rx="1.5" fill={line} />
      <rect
        x="14.5"
        y="13"
        width="9.5"
        height="6"
        rx="2"
        fill={fill}
        stroke={mono ? "none" : "#FFFFFF"}
        strokeOpacity="0.9"
        strokeWidth="1"
        className={settle ? "mm-gapmark-fill" : undefined}
      />
      <rect x="8" y="20.5" width="11" height="3" rx="1.5" fill={line} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation & actions                                                 */
/* ------------------------------------------------------------------ */

export function ArrowRightIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4 10h11.5" />
      <path d="M11 5.5 15.5 10 11 14.5" />
    </Svg>
  );
}

export function ArrowLeftIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M16 10H4.5" />
      <path d="M9 5.5 4.5 10 9 14.5" />
    </Svg>
  );
}

export function ArrowUpRightIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M6 14 14 6" />
      <path d="M7.5 6H14v6.5" />
    </Svg>
  );
}

export function CheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeWidth="1.75" />
    </Svg>
  );
}

export function XIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />
    </Svg>
  );
}

export function ChevronDownIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="m5.5 8 4.5 4.5L14.5 8" />
    </Svg>
  );
}

export function ChevronRightIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="m8 5.5 4.5 4.5L8 14.5" />
    </Svg>
  );
}

export function CopyIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="7" y="7" width="9.5" height="9.5" rx="2.25" />
      <path d="M13 4.5V4.25A1.75 1.75 0 0 0 11.25 2.5h-6.5A1.75 1.75 0 0 0 3 4.25v6.5c0 .97.78 1.75 1.75 1.75H5" />
    </Svg>
  );
}

export function EditPenIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12.75 4.25 15.75 7.25" />
      <path d="M4 16l.75-3.5L13.6 3.65a1.5 1.5 0 0 1 2.12 0l.63.63a1.5 1.5 0 0 1 0 2.12L7.5 15.25 4 16Z" />
    </Svg>
  );
}

export function UploadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 13V3.5" />
      <path d="M6 7.5 10 3.5l4 4" />
      <path d="M3.5 13v1.75c0 .97.78 1.75 1.75 1.75h9.5c.97 0 1.75-.78 1.75-1.75V13" />
    </Svg>
  );
}

export function DownloadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 3.5V13" />
      <path d="m6 9 4 4 4-4" />
      <path d="M3.5 13v1.75c0 .97.78 1.75 1.75 1.75h9.5c.97 0 1.75-.78 1.75-1.75V13" />
    </Svg>
  );
}

export function RefreshIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M16 10a6 6 0 0 1-10.6 3.85" />
      <path d="M4 10a6 6 0 0 1 10.6-3.85" />
      <path d="M14.75 3v3.25H11.5" />
      <path d="M5.25 17v-3.25H8.5" />
    </Svg>
  );
}

export function RotateCcwIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M3.75 4v4h4" />
      <path d="M4.2 8A6.25 6.25 0 1 1 5 13.5" />
    </Svg>
  );
}

export function GearIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2.75v1.5M10 15.75v1.5M17.25 10h-1.5M4.25 10h-1.5M15.13 4.87l-1.06 1.06M5.93 14.07l-1.06 1.06M15.13 15.13l-1.06-1.06M5.93 5.93 4.87 4.87" />
      <circle cx="10" cy="10" r="5.25" />
    </Svg>
  );
}

export function SlidersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M3.5 6h6.5M14 6h2.5M3.5 14H6M10 14h6.5" />
      <circle cx="12" cy="6" r="2" />
      <circle cx="8" cy="14" r="2" />
    </Svg>
  );
}

export function PlayIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M6.5 4.75v10.5L15 10Z" fill="currentColor" />
    </Svg>
  );
}

export function PauseIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M7 5v10M13 5v10" strokeWidth="2" />
    </Svg>
  );
}

export function SendIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M16.5 3.5 8.75 11.25" />
      <path d="m16.5 3.5-4.75 13-3-5.25-5.25-3Z" />
    </Svg>
  );
}

export function GlobeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="10" cy="10" r="6.75" />
      <path d="M3.25 10h13.5" />
      <path d="M10 3.25c1.8 1.85 2.75 4.1 2.75 6.75S11.8 14.9 10 16.75C8.2 14.9 7.25 12.65 7.25 10S8.2 5.1 10 3.25Z" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Status & privacy                                                     */
/* ------------------------------------------------------------------ */

export function LockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4.25" y="8.75" width="11.5" height="8" rx="2" />
      <path d="M6.75 8.75V6.5a3.25 3.25 0 0 1 6.5 0v2.25" />
    </Svg>
  );
}

/** Tiny lock for 12px privacy cues. */
export function LockTinyIcon({ className = "h-3 w-3" }: IconProps) {
  return <LockIcon className={className} />;
}

export function EyeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M2.5 10S5.25 4.75 10 4.75 17.5 10 17.5 10 14.75 15.25 10 15.25 2.5 10 2.5 10Z" />
      <circle cx="10" cy="10" r="2.25" />
    </Svg>
  );
}

/** Eye toggle — open or closed in one component. */
export function EyeToggleIcon({ open, className = "h-4 w-4" }: IconProps & { open: boolean }) {
  return (
    <Svg className={className}>
      <path d="M2.5 10S5.25 4.75 10 4.75 17.5 10 17.5 10 14.75 15.25 10 15.25 2.5 10 2.5 10Z" />
      {open ? <circle cx="10" cy="10" r="2.25" /> : <path d="m4 16 12-12" />}
    </Svg>
  );
}

export function AlertTriangleIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M8.6 3.6a1.6 1.6 0 0 1 2.8 0l6 10.6a1.6 1.6 0 0 1-1.4 2.3H4a1.6 1.6 0 0 1-1.4-2.3Z" />
      <path d="M10 8v3" />
      <path d="M10 13.75h.01" strokeWidth="2" />
    </Svg>
  );
}

export function UsersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="7.5" cy="7" r="2.75" />
      <path d="M2.75 16c.5-2.6 2.4-4 4.75-4s4.25 1.4 4.75 4" />
      <path d="M13 4.6a2.75 2.75 0 0 1 0 4.8" />
      <path d="M14.5 12.2c1.5.5 2.5 1.8 2.75 3.8" />
    </Svg>
  );
}

export function ClockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="10" cy="10" r="6.75" />
      <path d="M10 6.25V10l2.5 1.75" />
    </Svg>
  );
}

/** Small four-point spark (used for "simulate" actions, never as AI decor). */
export function SparkIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 3.5c.4 3.1 1.9 5.6 5.5 6.5-3.6.9-5.1 3.4-5.5 6.5-.4-3.1-1.9-5.6-5.5-6.5 3.6-.9 5.1-3.4 5.5-6.5Z" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Meeting grammar                                                      */
/* ------------------------------------------------------------------ */

/** A line in the notes. */
export function DocLineIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5.75 2.75h5.5l3.5 3.5v9.25c0 .97-.78 1.75-1.75 1.75h-7.25c-.97 0-1.75-.78-1.75-1.75v-11c0-.97.78-1.75 1.75-1.75Z" />
      <path d="M11 2.75v3.75h3.75" />
      <path d="M7 10.5h6M7 13.5h4" />
    </Svg>
  );
}

/** A line we added to the notes. */
export function PlusLineIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M3 6h7.5M3 10h5" />
      <path d="M14 9v7M10.5 12.5h7" />
    </Svg>
  );
}

/** Same line, two different paths tomorrow. */
export function ForkIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="4.5" cy="10" r="1.75" />
      <path d="M6.25 10h1.5c2 0 2.5-4.25 5-4.25h2.25" />
      <path d="M7.75 10c2 0 2.5 4.25 5 4.25h2.25" />
      <path d="m13.5 3.75 1.75 2-1.75 2M13.5 12.25l1.75 2-1.75 2" />
    </Svg>
  );
}

/** A remark that got cut off — a bubble whose right edge is torn. */
export function TornIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12.5 4H5.25A2.25 2.25 0 0 0 3 6.25v5.5A2.25 2.25 0 0 0 5.25 14H6v2.5L9 14h3.5" />
      <path d="m12.5 4 1.75 2-1.75 2 1.75 2-1.75 2 1.75 2" />
    </Svg>
  );
}

/** Something said. */
export function BubbleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M14.75 4H5.25A2.25 2.25 0 0 0 3 6.25v5.5A2.25 2.25 0 0 0 5.25 14H6v2.5L9 14h5.75A2.25 2.25 0 0 0 17 11.75v-5.5A2.25 2.25 0 0 0 14.75 4Z" />
    </Svg>
  );
}

/** Cut-off cue on the conversation strip. */
export function ScissorsIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="5.5" cy="5.5" r="2.25" />
      <circle cx="5.5" cy="14.5" r="2.25" />
      <path d="M7.4 6.75 16.5 14M7.4 13.25 16.5 6" />
    </Svg>
  );
}

/** Reveal toggle — a note seen through a lens. */
export function XraySwitchIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" />
      <path d="M5.75 8h4M5.75 11.5h2.5" />
      <path d="M12.25 3.75v12.5" strokeDasharray="1.6 1.8" />
    </Svg>
  );
}

export type CollisionKind = "hidden-gap" | "plan-split" | "buried-concern" | "confirmed-gap" | "memory-fill" | "aligned";

const COLLISION_COLOR: Record<CollisionKind, string> = {
  "hidden-gap": "var(--gap)",
  "plan-split": "var(--cut)",
  "buried-concern": "var(--gap)",
  "confirmed-gap": "var(--accent)",
  "memory-fill": "var(--muted)",
  aligned: "var(--added)",
};

/**
 * hidden-gap     — a ring broken open at the top (something missing inside)
 * plan-split     — one point, two diverging paths
 * buried-concern — a bubble with its tail cut (said, then dropped)
 * confirmed-gap  — half-filled ring
 * memory-fill    — dashed ring
 * aligned        — filled disc with a check
 */
export function CollisionGlyph({
  kind,
  className = "h-4 w-4",
  mono = false,
}: IconProps & { kind: CollisionKind; mono?: boolean }) {
  const c = mono ? "currentColor" : COLLISION_COLOR[kind];
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke={c}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {kind === "hidden-gap" && (
        <>
          <path d="M12.6 3.9a6.5 6.5 0 1 1-5.2 0" />
          <circle cx="10" cy="10.75" r="1.75" fill={c} stroke="none" />
        </>
      )}
      {kind === "plan-split" && (
        <>
          <circle cx="4.5" cy="10" r="1.75" fill={c} stroke="none" />
          <path d="M6.5 10h1.25c2.1 0 2.6-4.5 5.25-4.5h2.5" />
          <path d="M7.75 10c2.1 0 2.6 4.5 5.25 4.5h2.5" />
        </>
      )}
      {kind === "buried-concern" && (
        <>
          <path d="M13 4.25H5.75A2.5 2.5 0 0 0 3.25 6.75v5a2.5 2.5 0 0 0 2.5 2.5h.5v2.5l3-2.5H13" />
          <path d="m13 4.25 1.75 2-1.75 2 1.75 2-1.75 2 1.75 2" />
        </>
      )}
      {kind === "confirmed-gap" && (
        <>
          <circle cx="10" cy="10" r="6.5" />
          <path d="M10 3.5a6.5 6.5 0 0 0 0 13Z" fill={c} stroke="none" />
        </>
      )}
      {kind === "memory-fill" && <circle cx="10" cy="10" r="6.5" strokeDasharray="2.6 2.4" />}
      {kind === "aligned" && (
        <>
          <circle cx="10" cy="10" r="7.25" fill={c} stroke="none" />
          <path d="m6.75 10.25 2.25 2.25 4.25-4.75" stroke="#FFFFFF" strokeWidth="1.75" />
        </>
      )}
    </svg>
  );
}
