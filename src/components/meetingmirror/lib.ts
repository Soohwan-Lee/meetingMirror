import type {
  Episode,
  IpaFunction,
  PortraitBulletCategory,
  TkiMode,
} from "@/lib/meetingmirror";

export type StepDef = {
  n: number;
  /** Plain, user-facing label (primary). */
  plain: string;
  /** Conceptual / research term (shown small, as a subtitle). */
  concept: string;
  route: string;
  /** Requires a completed analysis before it can be opened. */
  needsAnalysis: boolean;
};

/** The six-module flow, one route per screen. Plain label leads; concept follows. */
export const STEPS: StepDef[] = [
  { n: 1, plain: "Set up",       concept: "Frame",         route: "/",           needsAnalysis: false },
  { n: 2, plain: "Honest read",  concept: "Mirror",        route: "/mirror",     needsAnalysis: true },
  { n: 3, plain: "Key moments",  concept: "Moments",       route: "/moments",    needsAnalysis: true },
  { n: 4, plain: "Your profile", concept: "Self-portrait", route: "/portrait",   needsAnalysis: true },
  { n: 5, plain: "Try next",     concept: "Experiment",    route: "/experiment", needsAnalysis: true },
  { n: 6, plain: "Check back",   concept: "Follow up",     route: "/follow-up",  needsAnalysis: true },
];

export const TKI_AXES: Record<
  TkiMode,
  { assertive: number; cooperative: number }
> = {
  competing:     { assertive: 1.0, cooperative: 0.1 },
  collaborating: { assertive: 1.0, cooperative: 1.0 },
  compromising:  { assertive: 0.5, cooperative: 0.5 },
  avoiding:      { assertive: 0.1, cooperative: 0.1 },
  accommodating: { assertive: 0.1, cooperative: 1.0 },
  mixed:         { assertive: 0.5, cooperative: 0.5 },
};

export const PORTRAIT_CATEGORY_LABEL: Record<PortraitBulletCategory, string> = {
  signature: "signature",
  strengths: "strength",
  pressures: "pressure on others",
  blindSpots: "blind spot",
};

export function collectIpaCounts(episodes: Episode[]): [IpaFunction, number][] {
  const counts: Partial<Record<IpaFunction, number>> = {};
  for (const ep of episodes) {
    for (const fn of ep.internalAnalysis.ipaFunctions) {
      counts[fn] = (counts[fn] ?? 0) + 1;
    }
  }
  return (Object.entries(counts) as [IpaFunction, number][]).sort(
    (a, b) => b[1] - a[1],
  );
}
