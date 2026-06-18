"use client";

import { PortraitPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";

export default function PortraitPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro
        badge="Step 4 of 6 · Your profile"
        title="The profile you're building"
      >
        This is assembled only from the moments you confirmed or revised — every
        line links back to its evidence. After you&apos;ve shaped a couple of
        moments, hit <strong>Recompose</strong> to rebuild it in your words.
      </StepIntro>
      <PortraitPanel />
      <StepNav
        prev={{ label: "Key moments", route: "/moments" }}
        next={{ label: "Try next", route: "/experiment" }}
      />
    </div>
  );
}
