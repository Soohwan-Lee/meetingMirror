import type { MomentStance, TkiMode } from "@/lib/meetingmirror";
import type { MessageKey } from "@/i18n/messages";

export type StepDef = {
  n: number;
  labelKey: MessageKey;
  route: string;
};

export const STEPS: StepDef[] = [
  { n: 1, labelKey: "nav.setup", route: "/" },
  { n: 2, labelKey: "nav.predict", route: "/predict" },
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
export function shortMeetingMeta(brief: { categoryLabel: string; durationLabel: string }): string {
  const category = brief.categoryLabel.split(" · ")[0]?.trim() ?? "";
  const duration = brief.durationLabel.replace(/\s*\(.*?\)\s*/g, "").trim();
  return [category, duration].filter(Boolean).join(" · ");
}
