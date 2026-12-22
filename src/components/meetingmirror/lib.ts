import type { MomentStance, TkiMode } from "@/lib/meetingmirror";
import type { MessageKey } from "@/i18n/messages";

export type StepDef = {
  n: number;
  labelKey: MessageKey;
  route: string;
  /** Optional steps can be skipped in the public flow (never in research C1/C2). */
  optional?: boolean;
};

export const STEPS: StepDef[] = [
  { n: 1, labelKey: "nav.setup", route: "/" },
  { n: 2, labelKey: "nav.predict", route: "/predict", optional: true },
  { n: 3, labelKey: "nav.mirror", route: "/mirror" },
  { n: 4, labelKey: "nav.takeaway", route: "/takeaway" },
];

export const TKI_AXES: Record<TkiMode, { assertive: number; cooperative: number }> = {
  competing: { assertive: 1.0, cooperative: 0.1 },
  collaborating: { assertive: 1.0, cooperative: 1.0 },
  compromising: { assertive: 0.5, cooperative: 0.5 },
  avoiding: { assertive: 0.1, cooperative: 0.1 },
  accommodating: { assertive: 0.1, cooperative: 1.0 },
  mixed: { assertive: 0.5, cooperative: 0.5 },
};

export const STANCE_KEY: Record<Exclude<MomentStance, "unset">, MessageKey> = {
  confirmed: "stance.confirmed",
  "intent-gap": "stance.intentGap",
  contested: "stance.contested",
};

/** Minimum substantive characters for a "I see it differently" reason. */
export const MIN_REASON = 8;

export function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function getInitials(name: string): string {
  const clean = name.replace(/\./g, " ").trim();
  if (!clean) return "?";
  if (/[\uAC00-\uD7A3]/.test(clean[0])) return clean[0];
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Plain-text version of the small markdown the ledger helpers emit. */
export function markdownToPlain(md: string): string {
  return md
    .split("\n")
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, "")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1$2")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/^(\s*)[-*]\s+/, "$1• "),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Korean instrumental particle: "태윤으로", "지호로". Other langs: name as-is. */
export function nameWithRo(name: string, lang: "en" | "ko"): string {
  if (lang !== "ko") return name;
  const trimmed = name.trim();
  const last = trimmed.charCodeAt(trimmed.length - 1);
  if (Number.isNaN(last) || last < 0xac00 || last > 0xd7a3) return `${trimmed}(으)로`;
  const jong = (last - 0xac00) % 28;
  return jong === 0 || jong === 8 ? `${trimmed}로` : `${trimmed}으로`;
}

/** "결정 회의 · 약 25분" — category without headcount, duration without range. */
export function shortMeetingMeta(brief: {
  categoryLabel: string;
  durationLabel: string;
  shortDurationLabel?: string;
}): string {
  const category = brief.categoryLabel.split(" · ")[0]?.trim() ?? "";
  const duration = brief.shortDurationLabel?.trim() || brief.durationLabel.replace(/\s*\(.*?\)\s*/g, "").trim();
  return [category, duration].filter(Boolean).join(" · ");
}

/* ------------------------------------------------------------------ */
/* Provenance anchor — one hover/focus target shared by the map, note  */
/* rows, verbatim quotes, patch lines and dispatch clauses.            */
/* ------------------------------------------------------------------ */

export type ProvAnchor = {
  turnIds: string[];
  rowId?: string | null;
  cfId?: string | null;
} | null;

export type ProvAnchorProps = {
  anchor?: ProvAnchor;
  onAnchor?: (next: ProvAnchor) => void;
};

/** True when the anchor names any of these turns. */
export function anchorHitsTurns(anchor: ProvAnchor | undefined, turnIds: (string | null | undefined)[]): boolean {
  if (!anchor || anchor.turnIds.length === 0) return false;
  return turnIds.some((id) => Boolean(id) && anchor.turnIds.includes(id as string));
}

/** Spread onto any element that should set the anchor on hover/focus. */
export function anchorHandlers(onAnchor: ((next: ProvAnchor) => void) | undefined, next: ProvAnchor) {
  if (!onAnchor) return {};
  return {
    onMouseEnter: () => onAnchor(next),
    onMouseLeave: () => onAnchor(null),
    onFocus: () => onAnchor(next),
    onBlur: () => onAnchor(null),
  };
}

/** `data-lit` attribute value (undefined keeps the DOM clean). */
export function lit(on: boolean): "true" | undefined {
  return on ? "true" : undefined;
}

/** Deterministic 32-bit FNV-1a hex checksum for invalidating stale draft overrides. */
export function fnv32Hex(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/* ------------------------------------------------------------------ */
/* People colours                                                       */
/* ------------------------------------------------------------------ */

export type WhoTone = "me" | "anon" | "1" | "2" | "3" | "4";

/**
 * Stable avatar tone for a speaker. "Me" is always the accent; everyone
 * else gets one of four low-chroma tints, by roster order when known
 * (so the same meeting always paints the same person the same way).
 */
export function whoTone(name: string, roster: string[] = [], isMe = false): WhoTone {
  if (isMe) return "me";
  if (!name || !name.trim()) return "anon";
  const idx = roster.findIndex((r) => isSameName(r, name));
  if (idx >= 0) return String((idx % 4) + 1) as WhoTone;
  let h = 0;
  for (const ch of name.trim()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return String((h % 4) + 1) as WhoTone;
}
