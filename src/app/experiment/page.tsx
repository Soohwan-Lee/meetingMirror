"use client";

import { ExperimentPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";

export default function ExperimentPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ExperimentPanel />
      <StepNav
        prev={{ label: "Self-portrait", route: "/portrait" }}
        next={{ label: "Follow up", route: "/follow-up" }}
      />
    </div>
  );
}
