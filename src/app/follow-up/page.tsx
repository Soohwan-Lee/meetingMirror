"use client";

import { FollowUpPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";

export default function FollowUpPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FollowUpPanel />
      <StepNav prev={{ label: "Experiment", route: "/experiment" }} />
    </div>
  );
}
