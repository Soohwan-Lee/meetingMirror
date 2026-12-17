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
    avatar: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30",
    dot: "bg-sky-400",
    bar: "bg-sky-400/80",
  },
  {
    avatar: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30",
    dot: "bg-emerald-400",
    bar: "bg-emerald-400/80",
  },
  {
    avatar: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30",
    dot: "bg-amber-400",
    bar: "bg-amber-400/80",
  },
  {
    avatar: "bg-zinc-500/20 text-zinc-200 ring-1 ring-white/20",
    dot: "bg-zinc-400",
    bar: "bg-zinc-400/80",
  },
];

export function getSpeakerTone(speakerIndex: number, isFocus: boolean): SpeakerTone {
  if (isFocus) {
    return {
      avatar: "bg-[#F4F5F7] text-[#0A0B0D] ring-1 ring-white/30",
      dot: "bg-[#F4F5F7]",
      bar: "bg-[#F4F5F7]",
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
