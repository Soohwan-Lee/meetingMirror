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
