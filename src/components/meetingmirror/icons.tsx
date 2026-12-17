type IconProps = {
  className?: string;
};

/*
 * Brand mark — "어긋난 말풍선" (a speech bubble split in two, the right half
 * sitting slightly lower). Same words, two different memories of them.
 * Geometry is shared with src/app/icon.svg; keep both in sync.
 */
const BRAND_LEFT_PATH =
  "M14 6H9A5 5 0 0 0 4 11V17A5 5 0 0 0 9 22L8 26L13 22H14Z";
const BRAND_RIGHT_PATH =
  "M18 10H23A5 5 0 0 1 28 15V21A5 5 0 0 1 23 26H18Z";

type BrandMarkProps = IconProps & {
  /** Hero use: the right half starts level and settles into its offset once. */
  settle?: boolean;
  /** Single-color version that follows `currentColor` (e.g. on light chips). */
  mono?: boolean;
  /** Accessible name; when omitted the mark is decorative. */
  title?: string;
};

export function BrandMark({
  className = "h-6 w-6",
  settle = false,
  mono = false,
  title,
}: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={BRAND_LEFT_PATH} fill={mono ? "currentColor" : "#141413"} />
      <path
        d={BRAND_RIGHT_PATH}
        fill={mono ? "currentColor" : "#B43B24"}
        fillOpacity={mono ? 0.45 : 1}
        className={settle ? "mm-brand-settle" : undefined}
      />
    </svg>
  );
}

/** Large brand mark for the home hero. Ink + brick on paper, no glow. */
export function HeroBrandMark({ className = "h-14 w-14" }: IconProps) {
  return <BrandMark className={className} settle />;
}

/** 16px inline glyph for "views split" — two small offset bubbles. */
export function SplitBubbleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M7.2 3H4.5A2.5 2.5 0 0 0 2 5.5V8.5A2.5 2.5 0 0 0 4.5 11H7.2Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 5H11.5A2.5 2.5 0 0 1 14 7.5V10.5A2.5 2.5 0 0 1 11.5 13H8.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ArrowRightIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.25 8h9.5m0 0L9 4.25M12.75 8 9 11.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowLeftIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.75 8h-9.5m0 0L7 4.25M3.25 8 7 11.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UploadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 10.5v-7m0 0L5.25 6.25M8 3.5l2.75 2.75M3 11.25v1a1.25 1.25 0 0 0 1.25 1.25h7.5A1.25 1.25 0 0 0 13 12.25v-1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3.25"
        y="7.25"
        width="9.5"
        height="6.25"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 7.25V5.25a2.5 2.5 0 0 1 5 0v2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PinIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="6"
        r="2.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M8 8.75v5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SparkIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 2.25 9.35 6.65 13.75 8 9.35 9.35 8 13.75 6.65 9.35 2.25 8l4.4-1.35L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CutoffIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2.5 8h4.25m2.75-4.5v9m0-4.5h4m-2.5-2.5L13.5 8 11 10.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CopyIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="5.5"
        y="5.5"
        width="7.75"
        height="7.75"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <path
        d="M10.5 3.75V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChevronDownIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4.25 6.25 8 10l3.75-3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UsersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="6.25" cy="5.5" r="2.25" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M2.25 13c.45-2.1 2-3.25 4-3.25s3.55 1.15 4 3.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M10.75 4.25a1.85 1.85 0 0 1 0 3.5m1 2c1.25.25 2.05 1.1 2.25 2.5"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ClockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M8 5.25V8l2 1.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RotateCcwIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.25 6.5A5 5 0 1 1 4.1 11m-.85-4.5H6m-2.75 0V3.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LayersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="m8 2.5 5.5 3L8 8.5 2.5 5.5 8 2.5Zm-5.5 5.5L8 11l5.5-3M2.5 10.5 8 13.5l5.5-3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MessageIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 4.25A1.75 1.75 0 0 1 4.75 2.5h6.5A1.75 1.75 0 0 1 13 4.25v5A1.75 1.75 0 0 1 11.25 11H6.5l-2.75 2.25V11A1.75 1.75 0 0 1 3 9.25v-5Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EyeOffIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2.25 2.25 13.75 13.75M6.65 6.65a2 2 0 0 0 2.7 2.7M4.5 4.9C3.2 5.75 2.25 7.1 2 8c.75 2.35 3.15 4 6 4 1.15 0 2.25-.3 3.2-.8M7.1 4.05c.3-.03.6-.05.9-.05 2.85 0 5.25 1.65 6 4-.25.75-.75 1.5-1.4 2.15"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EyeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2 8c.8-2.4 3.2-4 6-4s5.2 1.6 6 4c-.8 2.4-3.2 4-6 4s-5.2-1.6-6-4Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.75" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function ShieldIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 2.25 13 4.3v3.55c0 3.05-2.1 5.35-5 6.15-2.9-.8-5-3.1-5-6.15V4.3L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SplitIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 2.5v11M3.25 4.5 6.25 8l-3 3.5M12.75 4.5 9.75 8l3 3.5"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertTriangleIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7.15 2.95a.98.98 0 0 1 1.7 0l4.9 8.6a.98.98 0 0 1-.85 1.45H3.1a.98.98 0 0 1-.85-1.45l4.9-8.6ZM8 6.5v2.75M8 11.25h.01"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DownloadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 3v7.25m0 0L5.25 7.5M8 10.25 10.75 7.5M3 11.5v1a1.25 1.25 0 0 0 1.25 1.25h7.5A1.25 1.25 0 0 0 13 12.5v-1"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RefreshIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.75 6.25A5 5 0 0 0 3.7 5.2M3.25 3.5v2.75H6m-2.75 3.5a5 5 0 0 0 9.05 1.05M12.75 12.5V9.75H10"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SlidersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2.5 4.5h3m3 0h5M7 3v3M2.5 8h7.5m3 0h.5M11.5 6.5v3M2.5 11.5h2m3 0h6M6 10v3"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function XIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4.25 4.25 11.75 11.75m0-7.5-7.5 7.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

type PrismIconProps = IconProps & {
  mono?: boolean;
};

export function PrismIcon({
  className = "h-3.5 w-3.5",
  mono = false,
}: PrismIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="2.5,3 7.2,5.8 7.2,10.2 2.5,13"
        fill={mono ? "currentColor" : "#141413"}
      />
      <polygon
        points="13.5,3 8.8,5.8 8.8,10.2 13.5,13"
        fill={mono ? "currentColor" : "#B43B24"}
      />
    </svg>
  );
}

export function ChevronLeftIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 3.5 5.5 8l4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronRightIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 3.5 10.5 8 6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KeyboardIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.75"
        y="4"
        width="12.5"
        height="8"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M4.5 6.75h.01M7 6.75h.01M9.5 6.75h.01M12 6.75h.01M5 9.5h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function QuoteIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 10.5c0-2.5 1-4.3 3-5.5M3 10.5a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0ZM9.5 10.5c0-2.5 1-4.3 3-5.5M9.5 10.5a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CitationIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 2.5 4.5 13.5M11.5 2.5 10 13.5M2.5 6h11M2 10.5h11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CarryIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 2.5v7m0 0L5 6.5M8 9.5l3-3M2.75 10.5v1.75c0 .69.56 1.25 1.25 1.25h8c.69 0 1.25-.56 1.25-1.25V10.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NoteIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 13l.6-2.4L10.8 3.4a1.3 1.3 0 0 1 1.8 1.8L5.4 12.4 3 13ZM9.5 4.7l1.8 1.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WaveformIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2 8h1.5M5 5v6M8 3v10M11 6v4M14 8h0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FileCodeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M9 1.75H4.5c-.69 0-1.25.56-1.25 1.25v10c0 .69.56 1.25 1.25 1.25h7c.69 0 1.25-.56 1.25-1.25V5.5L9 1.75ZM9 1.75V5.5h3.75M6.5 8.5 5.25 9.75 6.5 11M9.5 8.5l1.25 1.25L9.5 11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Illustrations — flat ink-on-paper SVG, no gradients or glows.       */
/* One vocabulary: ink bubble = what was said, pencil blue = my mark,  */
/* brick = where views split, forest = where views matched.            */
/* All decorative (aria-hidden); meaning always lives in nearby text.  */
/* ------------------------------------------------------------------ */

/* Keys keep their legacy names so call sites stay stable; values are
   the Paper & Ink system (see globals.css). */
const ART = {
  bone: "#141413", // ink — the "what was said" bubble
  orange: "#B43B24", // brick — split / missing
  sky: "#2B4C7E", // blue pencil — me
  emerald: "#267345", // forest — matched / patch
  amber: "#A06C0A", // ochre — revisit / my disagreement
  card: "#FFFFFF",
  cardLine: "#E5E3DC",
  bar: "#E9E7E1",
  barStrong: "#C9C6BD",
  onFill: "#FFFFFF", // marks drawn on top of a filled ink/colour shape
} as const;

/** Onboarding 1 — "기억 적기": a chat list with words hidden, one moment marked. */
export function OnboardingRecallArt({ className = "h-28 w-40" }: IconProps) {
  return (
    <svg viewBox="0 0 160 112" fill="none" className={className} aria-hidden="true">
      <rect x="20" y="10" width="120" height="92" rx="14" fill={ART.card} stroke={ART.cardLine} />
      {/* others (left) */}
      <rect x="32" y="22" width="58" height="14" rx="7" fill={ART.bar} />
      {/* me (right) */}
      <rect x="74" y="42" width="54" height="14" rx="7" fill={ART.barStrong} />
      {/* marked moment */}
      <rect x="32" y="62" width="70" height="14" rx="7" fill={ART.bar} stroke={ART.sky} strokeWidth="1.5" />
      <circle cx="112" cy="69" r="5" fill={ART.sky} />
      <circle cx="112" cy="69" r="9" stroke={ART.sky} strokeOpacity="0.35" strokeWidth="1.5" />
      <rect x="32" y="82" width="40" height="10" rx="5" fill={ART.bar} opacity="0.6" />
    </svg>
  );
}

/** Onboarding 2 — "비교하기": my memory and the conversation, side by side but not level. */
export function OnboardingCompareArt({ className = "h-28 w-40" }: IconProps) {
  return (
    <svg viewBox="0 0 160 112" fill="none" className={className} aria-hidden="true">
      <path
        d="M76 14H40A16 16 0 0 0 24 30V62A16 16 0 0 0 40 78H42L36 94L56 78H76Z"
        fill={ART.bone}
      />
      <rect x="36" y="32" width="30" height="6" rx="3" fill={ART.onFill} opacity="0.4" />
      <rect x="36" y="46" width="22" height="6" rx="3" fill={ART.onFill} opacity="0.4" />
      <rect x="36" y="60" width="28" height="6" rx="3" fill={ART.onFill} opacity="0.4" />
      <path
        d="M84 26H120A16 16 0 0 1 136 42V74A16 16 0 0 1 120 90H84Z"
        fill={ART.orange}
      />
      <rect x="94" y="44" width="30" height="6" rx="3" fill={ART.onFill} opacity="0.45" />
      <rect x="94" y="58" width="20" height="6" rx="3" fill={ART.onFill} opacity="0.45" />
      <rect x="94" y="72" width="26" height="6" rx="3" fill={ART.onFill} opacity="0.45" />
    </svg>
  );
}

/** Onboarding 3 — "다음 회의 준비": a small note with one question ready to ask. */
export function OnboardingPrepareArt({ className = "h-28 w-40" }: IconProps) {
  return (
    <svg viewBox="0 0 160 112" fill="none" className={className} aria-hidden="true">
      <rect x="30" y="12" width="100" height="88" rx="14" fill={ART.card} stroke={ART.cardLine} />
      {/* the opening question, as a small offset bubble */}
      <path d="M51 26H45A5 5 0 0 0 40 31V37A5 5 0 0 0 45 42H51Z" fill={ART.bone} />
      <path d="M54 29H60A5 5 0 0 1 65 34V40A5 5 0 0 1 60 45H54Z" fill={ART.orange} />
      <rect x="74" y="30" width="44" height="7" rx="3.5" fill={ART.barStrong} />
      {/* checklist rows */}
      <circle cx="47" cy="62" r="6" stroke={ART.emerald} strokeWidth="1.6" />
      <path d="M44.2 62.2L46.3 64.2L49.9 60.2" stroke={ART.emerald} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="60" y="58.5" width="52" height="7" rx="3.5" fill={ART.bar} />
      <circle cx="47" cy="82" r="6" stroke={ART.bar} strokeWidth="1.6" />
      <rect x="60" y="78.5" width="38" height="7" rx="3.5" fill={ART.bar} />
    </svg>
  );
}

export type PerceptionKind = "split" | "matched" | "revisit";

/**
 * Fixed two-bubble art for a moment's status. Always exactly two bubbles,
 * regardless of how many people were involved, so it never hints at a
 * headcount in the names-hidden view.
 */
export function PerceptionArt({
  kind,
  className = "h-12 w-[72px]",
}: IconProps & { kind: PerceptionKind }) {
  const rightY = kind === "split" ? 16 : kind === "revisit" ? 11 : 6;
  const leftPath = "M42 6H18A10 10 0 0 0 8 16V30A10 10 0 0 0 18 40H20L16 50L28 40H42Z";
  const rightPath = `M54 ${rightY}H78A10 10 0 0 1 88 ${rightY + 10}V${rightY + 24}A10 10 0 0 1 78 ${rightY + 34}H54Z`;
  return (
    <svg viewBox="0 0 96 64" fill="none" className={className} aria-hidden="true">
      <path d={leftPath} fill={ART.bone} />
      {kind === "split" && <path d={rightPath} fill={ART.orange} />}
      {kind === "matched" && <path d={rightPath} fill={ART.emerald} />}
      {kind === "revisit" && (
        <path
          d={rightPath}
          fill={ART.amber}
          fillOpacity="0.1"
          stroke={ART.amber}
          strokeWidth="2"
          strokeDasharray="5 4"
        />
      )}
    </svg>
  );
}

/** Empty / waiting state — one bubble still waiting for its pair. */
export function WaitingPairArt({ className = "h-16 w-24" }: IconProps) {
  return (
    <svg viewBox="0 0 96 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M42 6H18A10 10 0 0 0 8 16V30A10 10 0 0 0 18 40H20L16 50L28 40H42Z"
        fill={ART.bone}
      />
      <path
        d="M54 16H78A10 10 0 0 1 88 26V40A10 10 0 0 1 78 50H54Z"
        stroke={ART.barStrong}
        strokeWidth="2"
        strokeDasharray="5 4"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* r3 · Decision Ledger vocabulary                                     */
/* Line icons follow currentColor (16px grid, 1.5 stroke). Art reuses  */
/* the ART palette: grey = ordinary summary, orange = open condition,  */
/* emerald = added/resolved line, sky = me.                            */
/* ------------------------------------------------------------------ */

/** Decision ledger — a table with a marked open row. */
export function LedgerIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 6.25h12M2 9.75h12M6 6.25v7.25" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Notes patch — a page with an added line. */
export function PatchIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.5 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V5.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8 7v4M6 9h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Follow-up message — a bubble with an outgoing arrow. */
export function FollowUpIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M13.5 8.5v1A2.5 2.5 0 0 1 11 12H7l-3 2.25V12a2.5 2.5 0 0 1-1.5-2.3V5.5A2.5 2.5 0 0 1 5 3h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10.5 2h3.5v3.5M14 2l-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Role tag — a small label tag. Public speaker contexts only. */
export function RoleTagIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 3.5v4.1a1 1 0 0 0 .3.7l5.9 5.9a1 1 0 0 0 1.4 0l3.9-3.9a1 1 0 0 0 0-1.4L8.1 3a1 1 0 0 0-.7-.3H3.3a.8.8 0 0 0-.8.8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="5.5" cy="5.75" r="1" fill="currentColor" />
    </svg>
  );
}

/** Brief / meeting background — a clipboard. */
export function BriefIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="3" width="10" height="11" rx="1.75" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 2h4v2.25H6zM5.75 7.5h4.5M5.75 10.5h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Cut-off — scissors, for turns interrupted within 5s. */
export function ScissorsIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="4" cy="4.5" r="2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="4" cy="11.5" r="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.7 5.6 13.5 12.5M5.7 10.4 13.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export type ResolutionStatus = "needs-check" | "sent" | "resolved";

/**
 * Resolution status glyph: open ring → ring with outgoing arrow → filled
 * check. Shape differs per state so it never relies on colour alone.
 */
export function ResolutionStatusIcon({
  status,
  className = "h-3.5 w-3.5",
}: IconProps & { status: ResolutionStatus }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      {status === "needs-check" && (
        <>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.6 2.2" />
          <circle cx="8" cy="8" r="1.4" fill="currentColor" />
        </>
      )}
      {status === "sent" && (
        <>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 8h4M8.5 6.25 10.25 8 8.5 9.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {status === "resolved" && (
        <>
          <circle cx="8" cy="8" r="6" fill="currentColor" />
          <path d="M5.4 8.2 7.2 10l3.4-3.8" stroke={ART.onFill} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

/**
 * Home hero — "same meeting, two summaries". Left: a smooth grey summary
 * card where everything reads as settled. Right: the ledger, where the same
 * decision row carries two open condition rows (orange) and one added
 * memory row (sky).
 */
export function BeforeAfterSummaryArt({ className = "h-32 w-[18rem]" }: IconProps) {
  return (
    <svg viewBox="0 0 288 128" fill="none" className={className} aria-hidden="true">
      {/* Before: ordinary summary */}
      <rect x="6" y="10" width="118" height="108" rx="14" fill="#F7F6F3" stroke={ART.cardLine} />
      <rect x="20" y="24" width="52" height="7" rx="3.5" fill={ART.bar} />
      <circle cx="25" cy="48" r="5" stroke={ART.bar} strokeWidth="1.5" />
      <path d="M22.8 48.2 24.4 49.7 27.2 46.6" stroke={ART.barStrong} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="36" y="44.5" width="72" height="7" rx="3.5" fill={ART.bar} />
      <rect x="20" y="66" width="88" height="6" rx="3" fill={ART.bar} opacity="0.6" />
      <rect x="20" y="80" width="70" height="6" rx="3" fill={ART.bar} opacity="0.6" />
      <rect x="20" y="94" width="80" height="6" rx="3" fill={ART.bar} opacity="0.6" />

      {/* arrow between */}
      <path d="M134 64h16m-5-5 5 5-5 5" stroke={ART.barStrong} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

      {/* After: ledger */}
      <rect x="160" y="10" width="122" height="108" rx="14" fill={ART.card} stroke="#E5B8AD" />
      <rect x="160" y="10" width="3" height="108" rx="1.5" fill={ART.orange} />
      <rect x="174" y="24" width="52" height="7" rx="3.5" fill={ART.barStrong} />
      {/* recorded decision */}
      <rect x="174" y="42" width="94" height="10" rx="5" fill={ART.bar} />
      {/* open conditions */}
      <circle cx="178" cy="66" r="3" fill={ART.orange} />
      <rect x="186" y="62.5" width="70" height="7" rx="3.5" fill={ART.orange} fillOpacity="0.22" />
      <circle cx="178" cy="80" r="3" fill={ART.orange} />
      <rect x="186" y="76.5" width="56" height="7" rx="3.5" fill={ART.orange} fillOpacity="0.22" />
      {/* my memory */}
      <circle cx="178" cy="98" r="3" fill={ART.sky} />
      <rect x="186" y="94.5" width="64" height="7" rx="3.5" fill={ART.sky} fillOpacity="0.2" />
    </svg>
  );
}

/** Notes patch art — base lines in grey, two added lines with a green "+". */
export function NotesPatchArt({ className = "h-20 w-32" }: IconProps) {
  return (
    <svg viewBox="0 0 128 80" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="120" height="72" rx="10" fill={ART.card} stroke={ART.cardLine} />
      <rect x="22" y="14" width="80" height="6" rx="3" fill={ART.bar} />
      <rect x="22" y="26" width="64" height="6" rx="3" fill={ART.bar} />
      <rect x="4.5" y="38" width="119" height="14" fill={ART.emerald} fillOpacity="0.08" />
      <rect x="4.5" y="38" width="2" height="14" fill={ART.emerald} />
      <path d="M12 45h5M14.5 42.5v5" stroke={ART.emerald} strokeWidth="1.5" strokeLinecap="round" />
      <rect x="22" y="42" width="76" height="6" rx="3" fill={ART.barStrong} />
      <rect x="4.5" y="52" width="119" height="14" fill={ART.emerald} fillOpacity="0.08" />
      <rect x="4.5" y="52" width="2" height="14" fill={ART.emerald} />
      <path d="M12 59h5M14.5 56.5v5" stroke={ART.emerald} strokeWidth="1.5" strokeLinecap="round" />
      <rect x="22" y="56" width="58" height="6" rx="3" fill={ART.barStrong} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* r4 · The Note — collision glyphs & low-text affordances             */
/* Each collision kind has its own geometry (not just colour) so it    */
/* reads without colour vision. 16px grid, 1.5 stroke.                 */
/* ------------------------------------------------------------------ */

export type CollisionKind =
  | "hidden-gap"
  | "plan-split"
  | "buried-concern"
  | "confirmed-gap"
  | "memory-fill"
  | "aligned";

const COLLISION_COLOR: Record<CollisionKind, string> = {
  "hidden-gap": ART.orange,
  "plan-split": ART.orange,
  "buried-concern": ART.amber,
  "confirmed-gap": ART.sky,
  "memory-fill": "#63625E",
  aligned: ART.emerald,
};

/**
 * hidden-gap     — ring broken open at the top (something missing inside)
 * plan-split     — two offset half-bubbles (same start, different paths)
 * buried-concern — diamond with a short underline (said, then dropped)
 * confirmed-gap  — half-filled circle (I already sensed it)
 * memory-fill    — dashed circle (fill in what I forgot)
 * aligned        — filled circle with a check
 */
export function CollisionGlyph({
  kind,
  className = "h-4 w-4",
  mono = false,
}: IconProps & { kind: CollisionKind; mono?: boolean }) {
  const c = mono ? "currentColor" : COLLISION_COLOR[kind];
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      {kind === "hidden-gap" && (
        <>
          <path
            d="M10.2 2.9A5.5 5.5 0 1 1 5.8 2.9"
            stroke={c}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="8" cy="8.6" r="1.6" fill={c} />
        </>
      )}
      {kind === "plan-split" && (
        <>
          <path d="M7.2 3H4.5A2.5 2.5 0 0 0 2 5.5v3A2.5 2.5 0 0 0 4.5 11h2.7Z" fill={c} />
          <path
            d="M8.8 5.5h2.7A2.5 2.5 0 0 1 14 8v3a2.5 2.5 0 0 1-2.5 2.5H8.8Z"
            stroke={c}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === "buried-concern" && (
        <>
          <path d="M8 2.2 12.3 6.5 8 10.8 3.7 6.5Z" fill={c} />
          <path d="M4 13.6h8" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.6" />
        </>
      )}
      {kind === "confirmed-gap" && (
        <>
          <circle cx="8" cy="8" r="5.5" stroke={c} strokeWidth="1.5" />
          <path d="M8 2.5a5.5 5.5 0 0 0 0 11Z" fill={c} />
        </>
      )}
      {kind === "memory-fill" && (
        <circle cx="8" cy="8" r="5.5" stroke={c} strokeWidth="1.5" strokeDasharray="2.4 2.2" />
      )}
      {kind === "aligned" && (
        <>
          <circle cx="8" cy="8" r="6" fill={c} />
          <path
            d="M5.4 8.2 7.2 10l3.4-3.8"
            stroke={ART.onFill}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

/** X-ray toggle — a lens over a split line: same note, seen through. */
export function XraySwitchIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4.5 6h3M4.5 9h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 2.75v10.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1.6 1.6" />
      <circle cx="11.5" cy="7.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** Track arrow — a short bar ending in a head; used inside 2-track strips. */
export function TrackArrowIcon({ className = "h-3 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 12" fill="none" className={className} aria-hidden="true">
      <path d="M1.5 6h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 2.5 13.5 6 10 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Conflict pin — where two plans stop lining up. */
export function ConflictPinIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M8 1.5v3M8 11.5v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8 4.5 11.5 8 8 11.5 4.5 8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Tiny lock (12px grid) for icon+tooltip privacy cues. */
export function LockTinyIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="5.25" width="8" height="5.25" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
      <path d="M4 5.25V3.75a2 2 0 0 1 4 0v1.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

/** Eye toggle — open or closed in one component. */
export function EyeToggleIcon({
  open,
  className = "h-4 w-4",
}: IconProps & { open: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {open ? (
        <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
      ) : (
        <path d="M2.5 13.5 13.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Plus-in-line — "add this line to the notes". */
export function PlusPatchIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M2 4h7M2 8h5M2 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.55" />
      <path d="M12 7.5v6M9 10.5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
