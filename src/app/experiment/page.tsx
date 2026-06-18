"use client";

import { ExperimentPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";

export default function ExperimentPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro
        badge="Step 5 of 6 · Try next"
        title="Pick one sentence to try next time"
      >
        Choose a single, literal sentence you could actually say in your next
        meeting. Small and concrete beats a big resolution — you&apos;ll check
        whether it landed in the last step.
      </StepIntro>
      <ExperimentPanel />
      <StepNav
        prev={{ label: "Your profile", route: "/portrait" }}
        next={{ label: "Check back", route: "/follow-up" }}
      />
    </div>
  );
}
