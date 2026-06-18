"use client";

import { PortraitPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";

export default function PortraitPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PortraitPanel />
      <StepNav
        prev={{ label: "Moments", route: "/moments" }}
        next={{ label: "Experiment", route: "/experiment" }}
      />
    </div>
  );
}
