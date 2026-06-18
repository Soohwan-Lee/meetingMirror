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

export default function MomentsPage() {
  const analysis = useRequireAnalysis();
  const { activeEpisode } = useMeetingMirror();
  if (!analysis || !activeEpisode) return null;
  return (
    <div className="space-y-6">
      <MomentStrip />
      <MomentProgress />
      <MomentCard episode={activeEpisode} />
      <ReflectionPanel episode={activeEpisode} />
      <StepNav
        prev={{ label: "Mirror", route: "/mirror" }}
        next={{ label: "Self-portrait", route: "/portrait" }}
      />
    </div>
  );
}
