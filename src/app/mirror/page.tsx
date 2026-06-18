"use client";

import { MirrorPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepIntro } from "@/components/meetingmirror/StepIntro";

export default function MirrorPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <StepIntro badge="Step 2 of 6 · Honest read" title="How you came across">
        A direct, honest first read of the focus person — your starting point,
        not a verdict. You&apos;ll refine your own version of this as you build
        the profile in the next steps.
      </StepIntro>
      <MirrorPanel />
    </div>
  );
}
