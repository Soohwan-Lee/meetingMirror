"use client";

import { useId, useMemo, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { parseTranscript, TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { emptyPrediction } from "@/lib/meetingmirror";
import {
  buildDecisionLedger,
  computeRowCollisions,
  evaluateRowRepairState,
  extractNeutralTopics,
  getAttendeeProfiles,
  getPresetCardSummary,
  getRowCounterfactuals,
  getRowExecutionAudit,
  getRowProofQuotes,
  type ProofQuoteItem,
} from "@/lib/ledger";
import {
  buildTomorrowStoryboard,
  evaluateLiveMinutesRewrite,
  getSuggestedQuickRewrite,
  type TomorrowStoryboard,
} from "@/lib/continuity";
import { chipText, MarkedSentence, ProposalText, type LineMark } from "./marks";
import { Bubble, Button } from "./primitives";
import { quoteText, quoteVariant } from "./SummaryDocument";
import { TomorrowReplay } from "./TomorrowWorkbench";

/*
 * Home showcase: two sheets on the desk. The first is one real line of
 * sample notes with an empty spot in it; the second is the morning that
 * follows, laid down out of register. Writing the line in pulls the second
 * sheet square with the first. Everything is computed by the same
 * deterministic engine /mirror uses.
 */

const QUOTE_PRIORITY = ["closure", "concern", "cutoff", "question", "answer"] as const;

type DemoModel = {
  line: string;
  quotes: ProofQuoteItem[];
  mark: LineMark | null;
  fixLine: string | null;
  split: TomorrowStoryboard | null;
  repaired: TomorrowStoryboard | null;
};

function buildDemoModel(presetId: string, lang: "en" | "ko", focus?: string): DemoModel {
  const preset = TRANSCRIPT_PRESETS.find((p) => p.id === presetId) ?? TRANSCRIPT_PRESETS[0];
  const resolvedId = preset.id;
  const parsed = parseTranscript(lang === "ko" ? preset.transcriptKo : preset.transcriptEn);
  const attendeeProfiles = getAttendeeProfiles({ presetId: resolvedId, parsedTranscript: parsed, lang });
  const topics = extractNeutralTopics({ presetId: resolvedId, parsedTranscript: parsed, lang });
  const focusPerson = focus?.trim() || (lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn);
  const prediction = emptyPrediction();

  const rows = buildDecisionLedger({
    presetId: resolvedId,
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
  const collisions = computeRowCollisions({
    presetId: resolvedId,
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
  const collision = collisions.find((c) => c.rowId === row?.id) ?? collisions[0];
  if (!row || !collision) {
    return { line: "", quotes: [], mark: null, fixLine: null, split: null, repaired: null };
  }

  const quotes = [
    ...getRowProofQuotes({
      row,
      collision,
      turns: parsed.turns,
      topics,
      attendeeProfiles,
      lang,
    }).items,
  ]
    .sort((x, y) => QUOTE_PRIORITY.indexOf(x.role) - QUOTE_PRIORITY.indexOf(y.role))
    .slice(0, 3)
    .sort((x, y) => x.timestamp.localeCompare(y.timestamp));

  const options = getRowCounterfactuals({ presetId: resolvedId, parsedTranscript: parsed, row, lang });
  const firstOpt = row.openConditions
    .map((cond) => options.find((o) => o.conditionId === cond.id))
    .find(Boolean);
  const firstCond = row.openConditions.find((cond) => cond.id === firstOpt?.conditionId);
  const mark: LineMark | null =
    firstOpt && firstCond ? { id: firstCond.id, label: firstCond.label, wrote: chipText(firstOpt.chipLabel) } : null;

  const baseAudit = getRowExecutionAudit({
    presetId: resolvedId,
    row,
    collision,
    turns: parsed.turns,
    topics,
    attendeeProfiles,
    selectedCounterfactuals: {},
    focusPerson,
    lang,
  });
  const baseEval = evaluateRowRepairState({ row, collision, selectedCounterfactuals: {}, lang });
  const split = buildTomorrowStoryboard({
    presetId: resolvedId,
    row,
    collision,
    audit: baseAudit,
    evaluation: baseEval,
    turns: parsed.turns,
    lang,
  });

  // One concise rewrite line closes the topic cleanly and settles the morning.
  const sampleRewrite = getSuggestedQuickRewrite({ presetId: resolvedId, row, lang }).trim();
  const liveEval = sampleRewrite
    ? evaluateLiveMinutesRewrite({
        presetId: resolvedId,
        row,
        slots: baseAudit.slots,
        draftText: sampleRewrite,
        lang,
      })
    : null;
  const fixLine: string | null = firstOpt?.patchLine || sampleRewrite || null;
  let repaired: TomorrowStoryboard | null = null;
  if (sampleRewrite && liveEval?.allClosed) {
    const rwAudit = getRowExecutionAudit({
      presetId: resolvedId,
      row,
      collision,
      turns: parsed.turns,
      topics,
      attendeeProfiles,
      selectedCounterfactuals: {},
      customMinutesRewrites: { [row.id]: sampleRewrite },
      focusPerson,
      lang,
    });
    repaired = buildTomorrowStoryboard({
      presetId: resolvedId,
      row,
      collision,
      audit: rwAudit,
      evaluation: baseEval,
      customRewrite: sampleRewrite,
      liveRedline: liveEval,
      turns: parsed.turns,
      lang,
    });
  } else if (firstOpt) {
    const selected = Object.fromEntries(
      row.openConditions
        .map((cond) => options.find((o) => o.conditionId === cond.id))
        .filter((o): o is NonNullable<typeof o> => Boolean(o))
        .map((o) => [o.conditionId, o.id]),
    );
    const cfAudit = getRowExecutionAudit({
      presetId: resolvedId,
      row,
      collision,
      turns: parsed.turns,
      topics,
      attendeeProfiles,
      selectedCounterfactuals: selected,
      focusPerson,
      lang,
    });
    const cfEval = evaluateRowRepairState({ row, collision, selectedCounterfactuals: selected, lang });
    repaired = buildTomorrowStoryboard({
      presetId: resolvedId,
      row,
      collision,
      audit: cfAudit,
      evaluation: cfEval,
      turns: parsed.turns,
      lang,
    });
  }

  return {
    line: row.recordedAs || row.topicTitle,
    quotes,
    mark,
    fixLine,
    split,
    repaired,
  };
}

export function ShowcaseWindow({ presetId, focus }: { presetId: string; focus?: string }) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const saidId = useId();

  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [state, setState] = useState<{ key: string; repaired: boolean; said: boolean }>({
    key: demoKey,
    repaired: false,
    said: false,
  });
  // A new preset / language restarts the demo on the unrepaired line.
  const repaired = state.key === demoKey ? state.repaired : false;
  const said = state.key === demoKey ? state.said : false;

  const model = useMemo(() => buildDemoModel(presetId, lang, focus), [presetId, lang, focus]);
  const card = useMemo(() => getPresetCardSummary(presetId, lang), [presetId, lang]);
  const canRepair = Boolean(model.fixLine) && model.repaired !== null;
  const storyboard = repaired && canRepair ? model.repaired : model.split;
  const marks = model.mark ? [{ ...model.mark, wrote: repaired ? model.mark.wrote : null }] : [];

  function toggleRepair() {
    recordXrayDemoToggled();
    setState({ key: demoKey, repaired: !repaired, said });
  }

  function toggleSaid() {
    setState({ key: demoKey, repaired, said: !said });
  }

  return (
    <figure className="mm-home-showcase" aria-label={t("showcase.aria")} data-fixed={repaired ? "true" : undefined}>
      <div className="mm-home-note mm-surface">
        <p className="mm-home-note-head">
          <span>{card.title}</span>
          <span>{card.durationLabel}</span>
        </p>
        <p className="mm-home-line">
          <MarkedSentence text={model.line} marks={marks} cells={5} caret />
        </p>
        <div className="mm-home-fix" data-open={repaired && model.fixLine ? "true" : undefined} aria-live="polite">
          <p>{repaired && model.fixLine ? <ProposalText line={model.fixLine} /> : null}</p>
        </div>
        <div className="mm-home-note-foot">
          {model.quotes.length > 0 ? (
            <button
              type="button"
              className="mm-home-said-toggle mm-textlink"
              aria-expanded={said}
              aria-controls={saidId}
              onClick={toggleSaid}
            >
              {said ? t("showcase.hideSaid") : t("showcase.seeSaid")}
            </button>
          ) : null}
          {canRepair ? (
            <Button
              variant={repaired ? "secondary" : "pen"}
              className="mm-home-try"
              data-on={repaired ? "true" : undefined}
              aria-pressed={repaired}
              onClick={toggleRepair}
            >
              {repaired ? t("showcase.reset") : t("showcase.tryFix")}
            </Button>
          ) : null}
        </div>
        <div id={saidId} className="mm-home-said" hidden={!said}>
          <ol className="mm-thread">
            {model.quotes.map((q) => (
              <Bubble
                key={q.turnId}
                as="li"
                name={q.speaker}
                role={q.roleTag}
                time={q.timestamp}
                variant={quoteVariant(q)}
                tag={
                  q.role === "question" && q.answered === true ? (
                    <span className="mm-msg-tag">{t("quote.question")}</span>
                  ) : undefined
                }
              >
                {quoteText(q)}
              </Bubble>
            ))}
          </ol>
        </div>
      </div>

      {storyboard ? (
        <div className="mm-home-next mm-surface">
          <TomorrowReplay storyboard={storyboard} title={t("gap.tomorrow")} />
        </div>
      ) : null}
    </figure>
  );
}
