"use client";

import { MirrorPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";

export default function MirrorPage() {
  const analysis = useRequireAnalysis();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl">
      <MirrorPanel />
    </div>
  );
}
