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
import { PlusLineIcon, RotateCcwIcon } from "./icons";
import { isSameName, whoTone } from "./lib";
import { Bubble, DocLine, type BubbleVariant } from "./primitives";
import { TomorrowReplay } from "./TomorrowWorkbench";

/*
 * Home showcase — a live, one-click demo of the first notes line of a sample
 * meeting. It opens on the punchline: the tidy line, then tomorrow morning
 * colliding (coral). One button adds the missing line and the same morning
 * replays in emerald. "See what was said" reveals the remarks behind it.
 * Everything is computed by the same deterministic engine /mirror uses.
 */

const QUOTE_PRIORITY = ["closure", "concern", "cutoff", "question", "answer"] as const;

function bubbleVariant(q: ProofQuoteItem): BubbleVariant {
  if (q.role === "cutoff") return "cut";
  if (q.role === "question") return "question";
  return "normal";
}

function quoteText(q: ProofQuoteItem): string {
  const text = q.excerpt.trim();
  return q.truncated ? `${text.replace(/(\.\.\.|…)+$/u, "").trimEnd()}…` : text;
}

type DemoModel = {
  line: string;
  quotes: ProofQuoteItem[];
  chip: string;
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
    return { line: "", quotes: [], chip: "", fixLine: null, split: null, repaired: null };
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
  const chip = firstOpt?.chipLabel.replace(/^\+\s*/, "").trim() ?? "";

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

  // One concise rewrite line closes the topic cleanly and flips TomorrowReplay to emerald.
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
  let fixLine: string | null = sampleRewrite || firstOpt?.patchLine || null;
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
    fixLine = firstOpt.patchLine;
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
    chip,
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
  const roster = card.attendees.map((a) => a.name);
  const meName = focus?.trim() || "";

  const canRepair = Boolean(model.fixLine) && model.repaired !== null;
  const storyboard = repaired && canRepair ? model.repaired : model.split;
  const chip = model.chip;

  function toggleRepair() {
    recordXrayDemoToggled();
    setState({ key: demoKey, repaired: !repaired, said });
  }

  function toggleSaid() {
    setState({ key: demoKey, repaired, said: !said });
  }

  return (
    <figure className="mm-shell mm-home-showcase" aria-label={t("showcase.aria")}>
      <div className="mm-core overflow-hidden">
        <div className="mm-home-showcase-bar">
          <span className="mm-home-showcase-title">{card.title}</span>
          {model.quotes.length > 0 ? (
            <button
              type="button"
              className="mm-home-said-toggle"
              aria-expanded={said}
              aria-controls={saidId}
              onClick={toggleSaid}
            >
              {said ? t("showcase.hideSaid") : t("showcase.seeSaid")}
            </button>
          ) : null}
        </div>

        <div className="mm-home-scene">
          <div id={saidId} className="mm-home-said" data-open={said ? "true" : undefined} hidden={!said}>
            <ol className="mm-thread">
              {model.quotes.map((q, i) => (
                <li key={q.turnId} className="mm-rise" style={{ ["--i" as string]: i }}>
                  <Bubble
                    name={q.speaker}
                    who={whoTone(q.speaker, roster, meName ? isSameName(q.speaker, meName) : false)}
                    role={q.roleTag}
                    time={q.timestamp}
                    variant={bubbleVariant(q)}
                    tag={
                      q.role === "question" && q.answered === true ? (
                        <span className="mm-msg-tag">{t("quote.question")}</span>
                      ) : undefined
                    }
                  >
                    {quoteText(q)}
                  </Bubble>
                </li>
              ))}
            </ol>
          </div>

          <div className="mm-home-line">
            <p className="mm-t-xs">{t("showcase.notesLabel")}</p>
            <DocLine
              added={
                repaired && canRepair && model.fixLine
                  ? [
                      <span key="fix" className="text-[14px] leading-6">
                        <span className="mr-1.5 text-[12px] font-semibold">{t("showcase.addedLabel")}</span>
                        {model.fixLine}
                      </span>,
                    ]
                  : undefined
              }
            >
              <span className="text-[15px] leading-6 text-ink">{model.line}</span>
            </DocLine>
          </div>

          {storyboard ? <TomorrowReplay storyboard={storyboard} /> : null}

          {canRepair ? (
            <button
              type="button"
              className="mm-home-try"
              data-on={repaired ? "true" : undefined}
              aria-pressed={repaired}
              onClick={toggleRepair}
            >
              {repaired ? (
                <>
                  <RotateCcwIcon className="h-3.5 w-3.5" />
                  {t("showcase.reset")}
                </>
              ) : (
                <>
                  <PlusLineIcon className="h-4 w-4" />
                  {t("showcase.tryFix", { chip })}
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </figure>
  );
}
