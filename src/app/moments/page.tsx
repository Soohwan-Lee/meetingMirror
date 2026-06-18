"use client";

import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import {
  MomentCard,
  MomentProgress,
  MomentStrip,
  ReflectionPanel,
  useRequireAnalysis,
} from "@/components/meetingmirror/sections";
import { StepNav } from "@/components/meetingmirror/StepNav";
import { StepIntro } from "@/components/meetingmirror/StepIntro";
import { useLang } from "@/i18n/LanguageProvider";

export default function MomentsPage() {
  const analysis = useRequireAnalysis();
  const { activeEpisode } = useMeetingMirror();
  const { t } = useLang();
  if (!analysis || !activeEpisode) return null;
  return (
    <div className="space-y-6">
      <StepIntro
        badge={`${t("intro.stepOf", { n: 3 })} · ${t("step.keyMoments")}`}
        title={t("intro.moments.title")}
      >
        {t("intro.moments.body")}
      </StepIntro>
      <MomentStrip />
      <MomentProgress />
      <MomentCard episode={activeEpisode} />
      <ReflectionPanel episode={activeEpisode} />
      <StepNav
        prev={{ label: t("step.honestRead"), route: "/mirror" }}
        next={{ label: t("step.yourProfile"), route: "/portrait" }}
      />
    </div>
  );
}
