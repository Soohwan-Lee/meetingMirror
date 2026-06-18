"use client";

import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import {
  MomentCard,
  MomentProgress,
  MomentStrip,
  ReflectionPanel,
  useRequireAnalysis,
} from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";

export default function MomentsPage() {
  const analysis = useRequireAnalysis();
  const { activeEpisode } = useMeetingMirror();
  if (!analysis || !activeEpisode) return null;
  return (
    <div className="space-y-6">
      <StepIntro
        badge="Step 3 of 6 · Key moments"
        title="Go through each moment, one at a time"
      >
        For each moment, read what the AI noticed, then tell it how to read
        it: <strong>Accept</strong> if it&apos;s right, <strong>Revise</strong>{" "}
        to add the intent it couldn&apos;t see, or <strong>Reject</strong> if
        it&apos;s off. This is what builds your profile.
      </StepIntro>
      <MomentStrip />
      <MomentProgress />
      <MomentCard episode={activeEpisode} />
      <ReflectionPanel episode={activeEpisode} />
      <StepNav
        prev={{ label: "Honest read", route: "/mirror" }}
        next={{ label: "Your profile", route: "/portrait" }}
      />
    </div>
  );
}
