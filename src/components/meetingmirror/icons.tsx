/*
 * Bitmap icon set.
 * Every glyph is drawn on an 8×8 or 16×16 pixel grid in currentColor, so it
 * reads as the same instrument as the dots. No emoji, no third-party packs.
 */

type IconProps = {
  className?: string;
};

/** Each "#" is one pixel. */
function Pixels({ rows, className = "h-4 w-4" }: IconProps & { rows: readonly string[] }) {
  const size = Math.max(rows.length, ...rows.map((r) => r.length));
  const d = rows
    .flatMap((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`))
    .join("");
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

function PixelPath({ d, className = "h-4 w-4" }: IconProps & { d: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Brand: three remarks on the line. The middle one fell out of the     */
/* notes. Geometry is shared with src/app/icon.svg; keep both in sync.  */
/* ------------------------------------------------------------------ */

const BRAND_PATH = [
  "M1 0h3v1h1v3h-1v1h-3v-1h-1v-3h1z",
  "M8 0h3v1h1v3h-1v1h-3v-1h-1v-3h1zM8 1v3h3v-3z",
  "M15 0h3v1h1v3h-1v1h-3v-1h-1v-3h1z",
  "M8 8h3v1h1v3h-1v1h-3v-1h-1v-3h1z",
].join("");

export function BrandMark({ className = "h-[26px] w-[38px]" }: IconProps) {
  return (
    <svg viewBox="0 0 19 13" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <path fillRule="evenodd" d={BRAND_PATH} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation & actions                                                 */
/* ------------------------------------------------------------------ */

export function ArrowRightIcon({ className }: IconProps) {
  return <PixelPath className={className} d="M2 7h12v2H2zM8 3h2v2H8zM10 5h2v2h-2zM10 9h2v2h-2zM8 11h2v2H8z" />;
}

export function ArrowLeftIcon({ className }: IconProps) {
  return <PixelPath className={className} d="M2 7h12v2H2zM6 3h2v2H6zM4 5h2v2H4zM4 9h2v2H4zM6 11h2v2H6z" />;
}

export function CheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <PixelPath className={className} d="M2 7h2v4H2zM4 9h2v4H4zM6 9h2v4H6zM8 7h2v4H8zM10 5h2v4h-2zM12 3h2v4h-2z" />
  );
}

export function XIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <PixelPath
      className={className}
      d="M3 3h2v2H3zM5 5h2v2H5zM7 7h2v2H7zM9 9h2v2H9zM11 11h2v2h-2zM11 3h2v2h-2zM9 5h2v2H9zM5 9h2v2H5zM3 11h2v2H3z"
    />
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return <PixelPath className={className} d="M3 5h2v3H3zM5 7h2v3H5zM7 9h2v3H7zM9 7h2v3H9zM11 5h2v3h-2z" />;
}

const UPLOAD = ["...##...", "..####..", ".######.", "...##...", "...##...", "#......#", "########"] as const;
const DOWNLOAD = ["...##...", "...##...", ".######.", "..####..", "...##...", "#......#", "########"] as const;
const REFRESH = ["..####.#", ".#....##", "#....###", "#.......", "#......#", ".#....#.", "..####.."] as const;
const UNDO = ["#.####..", "##....#.", "###....#", ".......#", "#......#", ".#....#.", "..####.."] as const;
const GEAR = ["...##...", ".######.", ".##..##.", "##....##", "##....##", ".##..##.", ".######.", "...##..."] as const;
const SLIDERS = ["........", ".....##.", "########", ".....##.", ".##.....", "########", ".##.....", "........"] as const;

export function UploadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={UPLOAD} className={className} />;
}

export function DownloadIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={DOWNLOAD} className={className} />;
}

export function RefreshIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={REFRESH} className={className} />;
}

export function RotateCcwIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={UNDO} className={className} />;
}

export function GearIcon({ className = "h-4 w-4" }: IconProps) {
  return <Pixels rows={GEAR} className={className} />;
}

export function SlidersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={SLIDERS} className={className} />;
}

export function MoreIcon({ className = "h-4 w-4" }: IconProps) {
  return <PixelPath className={className} d="M1 7h3v3H1zM6.5 7h3v3h-3zM12 7h3v3h-3z" />;
}

/* ------------------------------------------------------------------ */
/* Status & privacy                                                     */
/* ------------------------------------------------------------------ */

const LOCK = ["..####..", ".##..##.", ".##..##.", "########", "########", "########", "########"] as const;
const EYE = ["........", "..####..", ".#....#.", "#..##..#", "#..##..#", ".#....#.", "..####.."] as const;
const EYE_OFF = [".......#", "..#####.", ".#...##.", "#...#..#", "#..#...#", ".##...#.", ".#####..", "#......."] as const;
const ALERT = ["...##...", "..####..", "..#..#..", ".##..##.", ".##..##.", "########", "###..###", "########"] as const;
const USERS = [".##.....", ".##..##.", ".....##.", "####....", "####.###", "####.###"] as const;
const SPARK = ["...#...", "...#...", "..###..", "#######", "..###..", "...#...", "...#..."] as const;
const SCISSORS = ["#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", "##...##", "##...##"] as const;

export function LockIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={LOCK} className={className} />;
}

/** Tiny lock for 12px privacy cues. */
export function LockTinyIcon({ className = "h-3 w-3" }: IconProps) {
  return <LockIcon className={className} />;
}

export function EyeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={EYE} className={className} />;
}

/** Eye toggle: open or closed in one component. */
export function EyeToggleIcon({ open, className = "h-4 w-4" }: IconProps & { open: boolean }) {
  return <Pixels rows={open ? EYE : EYE_OFF} className={className} />;
}

export function AlertTriangleIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={ALERT} className={className} />;
}

export function UsersIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={USERS} className={className} />;
}

/** Small spark, used only for "simulate" actions. */
export function SparkIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return <Pixels rows={SPARK} className={className} />;
}

/** Cut-off cue on the conversation strip. */
export function ScissorsIcon({ className = "h-3 w-3" }: IconProps) {
  return <Pixels rows={SCISSORS} className={className} />;
}
