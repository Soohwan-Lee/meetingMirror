"use client";

import { FollowUpPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";

export default function FollowUpPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro badge="Step 6 of 6 · Check back" title="Did it land?">
        After your next meeting, paste that transcript here. MeetingMirror looks
        for the sentence you committed to and shows you what changed — closing
        the loop on whether the small change actually happened.
      </StepIntro>
      <FollowUpPanel />
      <StepNav prev={{ label: "Try next", route: "/experiment" }} />
    </div>
  );
}
