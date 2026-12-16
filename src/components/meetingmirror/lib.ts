import type {
  MomentSignalType,
  MomentStance,
  PortraitBulletCategory,
  TkiMode,
} from "@/lib/meetingmirror";
import type { MessageKey } from "@/i18n/messages";

export type StepDef = {
  n: number;
  labelKey: MessageKey;
  route: string;
};

export const STEPS: StepDef[] = [
  { n: 1, labelKey: "step.setup", route: "/" },
  { n: 2, labelKey: "step.predict", route: "/predict" },
  { n: 3, labelKey: "step.mirror", route: "/mirror" },
  { n: 4, labelKey: "step.takeaway", route: "/takeaway" },
];

export const TKI_AXES: Record<
  TkiMode,
  { assertive: number; cooperative: number }
> = {
  competing: { assertive: 1.0, cooperative: 0.1 },
  collaborating: { assertive: 1.0, cooperative: 1.0 },
  compromising: { assertive: 0.5, cooperative: 0.5 },
  avoiding: { assertive: 0.1, cooperative: 0.1 },
  accommodating: { assertive: 0.1, cooperative: 1.0 },
  mixed: { assertive: 0.5, cooperative: 0.5 },
};

export const SIGNAL_LABEL_KEY: Record<MomentSignalType, MessageKey> = {
  "deferred-concern": "signal.deferred-concern",
  "quick-concession": "signal.quick-concession",
  "cut-off-entry": "signal.cut-off-entry",
  "silent-exit": "signal.silent-exit",
  "softened-stance": "signal.softened-stance",
};

export const PORTRAIT_CATEGORY_KEY: Record<PortraitBulletCategory, MessageKey> = {
  signature: "cat.signature",
  strengths: "cat.strengths",
  pressures: "cat.pressures",
  blindSpots: "cat.blindSpots",
};

export const STANCE_KEY: Record<Exclude<MomentStance, "unset">, MessageKey> = {
  confirmed: "inspector.stanceConfirmed",
  "intent-gap": "inspector.stanceIntentGap",
  contested: "inspector.stanceContested",
};

export type SpeakerTone = {
  avatar: string;
  dot: string;
  bar: string;
};

const PEER_TONES: SpeakerTone[] = [
  {
    avatar: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
    dot: "bg-blue-500",
    bar: "bg-blue-500/80",
  },
  {
    avatar: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500/80",
  },
  {
    avatar: "bg-teal-50 text-teal-700 ring-1 ring-teal-200/80",
    dot: "bg-teal-500",
    bar: "bg-teal-500/80",
  },
  {
    avatar: "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80",
    dot: "bg-amber-500",
    bar: "bg-amber-500/80",
  },
];

export function getSpeakerTone(speakerIndex: number, isFocus: boolean): SpeakerTone {
  if (isFocus) {
    return {
      avatar: "bg-zinc-900 text-white",
      dot: "bg-zinc-900",
      bar: "bg-zinc-900",
    };
  }
  const safeIdx = Math.abs(speakerIndex) % PEER_TONES.length;
  return PEER_TONES[safeIdx];
}

export function getInitials(name: string): string {
  const clean = name.replace(/\./g, " ").trim();
  if (!clean) return "?";
  if (/[\uAC00-\uD7A3]/.test(clean[0])) {
    return clean[0];
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
