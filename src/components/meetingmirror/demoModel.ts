import { emptyPrediction } from "@/lib/meetingmirror";
import { parseTranscript, TRANSCRIPT_PRESETS } from "@/lib/transcript";
import {
  buildDecisionLedger,
  buildTurnDotMap,
  computeRowCollisions,
  evaluateRowRepairState,
  extractNeutralTopics,
  getAttendeeProfiles,
  getRowCounterfactuals,
  getRowExecutionAudit,
  type MeetingDotMap,
} from "@/lib/ledger";
import { buildTomorrowStoryboard, type TomorrowStoryboard } from "@/lib/continuity";

/*
 * What the home page draws, computed by the same deterministic engine that
 * /mirror uses. Nothing here is illustrative.
 */

type Lang = "en" | "ko";

function buildLedger(presetId: string, lang: Lang, focus?: string) {
  const preset = TRANSCRIPT_PRESETS.find((p) => p.id === presetId) ?? TRANSCRIPT_PRESETS[0];
  const parsed = parseTranscript(lang === "ko" ? preset.transcriptKo : preset.transcriptEn);
  const topics = extractNeutralTopics({ presetId: preset.id, parsedTranscript: parsed, lang });
  const focusPerson = focus?.trim() || (lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn);
  const prediction = emptyPrediction();
  const rows = buildDecisionLedger({
    presetId: preset.id,
    topics,
    parsedTranscript: parsed,
    analysis: null,
    rashomonPack: null,
    mirrorMode: "solo",
    focusPerson,
    prediction,
    topicFeels: {},
    nextActionPlan: "unset",
    nextActionNote: "",
    reflections: {},
    decisionResolutions: {},
    revealComparison: true,
    lang,
  });
  return { presetId: preset.id, parsed, topics, focusPerson, prediction, rows };
}

/** The dots of one sample meeting, exactly as the notes left them. */
export function buildPresetDots(presetId: string, lang: Lang): MeetingDotMap {
  const { presetId: id, parsed, topics, rows } = buildLedger(presetId, lang);
  return buildTurnDotMap({ presetId: id, parsedTranscript: parsed, topics, rows, lang });
}

export type DemoModel = {
  before: { dots: MeetingDotMap; storyboard: TomorrowStoryboard };
  /** The first line with every condition filled in, or null when nothing can be. */
  after: { dots: MeetingDotMap; storyboard: TomorrowStoryboard } | null;
};

export function buildDemoModel(presetId: string, lang: Lang, focus?: string): DemoModel | null {
  const { presetId: id, parsed, topics, focusPerson, prediction, rows } = buildLedger(presetId, lang, focus);
  const attendeeProfiles = getAttendeeProfiles({ presetId: id, parsedTranscript: parsed, lang });
  const collisions = computeRowCollisions({
    presetId: id,
    rows,
    topics,
    topicActionChoices: {},
    parsedTranscript: parsed,
    prediction,
    mirrorMode: "solo",
    studyCondition: null,
    focusPerson,
    lang,
  });
  const row = rows[0];
  const collision = collisions.find((c) => c.rowId === row?.id);
  if (!row || !collision) return null;

  const at = (selected: Record<string, string>) => ({
    dots: buildTurnDotMap({
      presetId: id,
      parsedTranscript: parsed,
      topics,
      rows,
      selectedCounterfactuals: selected,
      lang,
    }),
    storyboard: buildTomorrowStoryboard({
      presetId: id,
      row,
      collision,
      audit: getRowExecutionAudit({
        presetId: id,
        row,
        collision,
        turns: parsed.turns,
        topics,
        attendeeProfiles,
        selectedCounterfactuals: selected,
        focusPerson,
        lang,
      }),
      evaluation: evaluateRowRepairState({ row, collision, selectedCounterfactuals: selected, lang }),
      turns: parsed.turns,
      lang,
    }),
  });

  const options = getRowCounterfactuals({ presetId: id, parsedTranscript: parsed, row, lang });
  const picks = row.openConditions.flatMap((cond) => options.find((o) => o.conditionId === cond.id) ?? []);
  const after = picks.length > 0 ? at(Object.fromEntries(picks.map((o) => [o.conditionId, o.id]))) : null;
  return { before: at({}), after: after?.storyboard.mode === "repaired" ? after : null };
}
