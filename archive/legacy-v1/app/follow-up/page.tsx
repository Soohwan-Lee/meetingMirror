"use client";

import { FollowUpPanel, useRequireAnalysis } from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";
import { useLang } from "@/i18n/LanguageProvider";

export default function FollowUpPage() {
  const analysis = useRequireAnalysis();
  const { t } = useLang();
  if (!analysis) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StepIntro
        badge={`${t("intro.stepOf", { n: 6 })} · ${t("step.checkBack")}`}
        title={t("intro.followup.title")}
      >
        {t("intro.followup.body")}
      </StepIntro>
      <FollowUpPanel />
      <StepNav prev={{ label: t("step.tryNext"), route: "/experiment" }} />
    </div>
  );
}
