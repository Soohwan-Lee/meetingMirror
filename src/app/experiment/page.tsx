"use client";

import { ExperimentPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";
import { useLang } from "@/i18n/LanguageProvider";

export default function ExperimentPage() {
  const analysis = useRequireAnalysis();
  const { t } = useLang();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro
        badge={`${t("intro.stepOf", { n: 5 })} · ${t("step.tryNext")}`}
        title={t("intro.experiment.title")}
      >
        {t("intro.experiment.body")}
      </StepIntro>
      <ExperimentPanel />
      <StepNav
        prev={{ label: t("step.yourProfile"), route: "/portrait" }}
        next={{ label: t("step.checkBack"), route: "/follow-up" }}
      />
    </div>
  );
}
