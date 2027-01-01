"use client";

import { useMeetingMirror } from "@/context/MeetingMirrorProvider";

/**
 * C1 and C2 answer from memory before they see any result. Until that is
 * recorded, /mirror and /takeaway send the participant back to /predict.
 * A facilitator who has unlocked the session is let through; C0 has no recall.
 */
export function useRecallPending(): boolean {
  const { studyCondition, facilitatorUnlocked, telemetry } = useMeetingMirror();
  return (
    (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked && !telemetry.blindRecallCompletedAt
  );
}
