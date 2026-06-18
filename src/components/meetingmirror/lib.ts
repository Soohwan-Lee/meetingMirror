import type {
  Episode,
  IpaFunction,
  PortraitBulletCategory,
  TkiMode,
} from "@/lib/meetingmirror";

export type StepDef = {
  n: number;
  label: string;
  route: string;
  /** Requires a completed analysis before it can be opened. */
  needsAnalysis: boolean;
};

/** The six-module flow, one route per screen. */
export const STEPS: StepDef[] = [
  { n: 1, label: "Frame", route: "/", needsAnalysis: false },
  { n: 2, label: "Mirror", route: "/mirror", needsAnalysis: true },
  { n: 3, label: "Moments", route: "/moments", needsAnalysis: true },
  { n: 4, label: "Self-portrait", route: "/portrait", needsAnalysis: true },
  { n: 5, label: "Experiment", route: "/experiment", needsAnalysis: true },
  { n: 6, label: "Follow up", route: "/follow-up", needsAnalysis: true },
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
