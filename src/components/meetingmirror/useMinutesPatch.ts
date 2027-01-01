"use client";

import { useMemo } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { buildMinutesPatch } from "@/lib/ledger";
import { useSpeakerMask } from "./SummaryDocument";

/**
 * The notes as they will be copied. The /mirror preview, its copy button and
 * /takeaway all read this one result, so what is shown is what is copied.
 * Direct rewrites and attached questions belong to general mode only; a study
 * session gets the same patch it always had.
 */
export function useMinutesPatch() {
  const { lang } = useLang();
  const {
    decisionLedger,
    meetingBrief,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    attendeeProfiles,
    isResearchMode,
    studyCondition,
  } = useMeetingMirror();
  const { mask } = useSpeakerMask();
  const generalMode = !isResearchMode && studyCondition === null;

  const patch = useMemo(
    () =>
      buildMinutesPatch({
        rows: decisionLedger,
        brief: meetingBrief,
        selectedCounterfactuals,
        customMinutesRewrites: generalMode ? customMinutesRewrites : undefined,
        attachedQuestions: generalMode ? attachedQuestions : undefined,
        attendeeNames: attendeeProfiles.map((a) => a.name),
        lang,
      }),
    [
      decisionLedger,
      meetingBrief,
      selectedCounterfactuals,
      generalMode,
      customMinutesRewrites,
      attachedQuestions,
      attendeeProfiles,
      lang,
    ],
  );

  const unifiedText = useMemo(() => mask(patch.unifiedPlainText), [mask, patch.unifiedPlainText]);
  const questionsOnlyText = useMemo(() => mask(patch.questionsOnlyText), [mask, patch.questionsOnlyText]);
  return { patch, unifiedText, questionsOnlyText };
}
