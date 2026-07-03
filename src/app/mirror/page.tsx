"use client";

import { MirrorPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepIntro } from "@/components/meetingmirror/StepIntro";
import { useLang } from "@/i18n/LanguageProvider";

export default function MirrorPage() {
  const analysis = useRequireAnalysis();
  const { t } = useLang();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <StepIntro
        badge={`${t("intro.stepOf", { n: 4 })} · ${t("step.honestRead")}`}
        title={t("intro.mirror.title")}
      >
        {t("intro.mirror.body")}
      </StepIntro>
      <MirrorPanel />
    </div>
  );
}
