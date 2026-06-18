"use client";

import { PortraitPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";
import { useLang } from "@/i18n/LanguageProvider";

export default function PortraitPage() {
  const analysis = useRequireAnalysis();
  const { t } = useLang();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro
        badge={`${t("intro.stepOf", { n: 4 })} · ${t("step.yourProfile")}`}
        title={t("intro.portrait.title")}
      >
        {t("intro.portrait.body")}
      </StepIntro>
      <PortraitPanel />
      <StepNav
        prev={{ label: t("step.keyMoments"), route: "/moments" }}
        next={{ label: t("step.tryNext"), route: "/experiment" }}
      />
    </div>
  );
}
