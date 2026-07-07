import type {
  Episode,
  IpaFunction,
  PortraitBulletCategory,
  TkiMode,
} from "@/lib/meetingmirror";
import type { MessageKey } from "@/i18n/messages";

export type StepDef = {
  n: number;
  /** i18n key for the plain, user-facing label (primary). */
  plainKey: MessageKey;
  /** i18n key for the conceptual / research term (shown small, as a subtitle). */
  conceptKey: MessageKey;
  route: string;
  /** Requires a completed analysis before it can be opened. */
  needsAnalysis: boolean;
};

/**
 * The six-module flow, one route per screen. Plain label leads; concept follows.
 *
 * AEN (Ver.2.0) ordering: the Mirror (holistic read) is synthesized AFTER the
 * user has negotiated the moments, so it no longer anchors construction. The
 * flow is Frame → Moments → Portrait → Mirror → Try next → Check back.
 */
export const STEPS: StepDef[] = [
  { n: 1, plainKey: "step.setup",       conceptKey: "concept.frame",        route: "/",           needsAnalysis: false },
  { n: 2, plainKey: "step.keyMoments",  conceptKey: "concept.moments",      route: "/moments",    needsAnalysis: true },
  { n: 3, plainKey: "step.yourProfile", conceptKey: "concept.selfPortrait", route: "/portrait",   needsAnalysis: true },
  { n: 4, plainKey: "step.honestRead",  conceptKey: "concept.mirror",       route: "/mirror",     needsAnalysis: true },
  { n: 5, plainKey: "step.tryNext",     conceptKey: "concept.experiment",   route: "/experiment", needsAnalysis: true },
  { n: 6, plainKey: "step.checkBack",   conceptKey: "concept.followUp",     route: "/follow-up",  needsAnalysis: true },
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
