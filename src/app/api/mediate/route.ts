import { NextResponse } from "next/server";
import type { DivergenceType } from "@/lib/rashomon";
import { parseTranscript, type TranscriptTurn } from "@/lib/transcript";

const OPENAI_MODEL = "gpt-5.4-mini";

type Lang = "en" | "ko";

export type MediateHotspotInput = {
  id: string;
  timestampStart: string;
  timestampEnd: string;
  turnIds: string[];
  divergenceType: DivergenceType;
  falseConsensusQuote: string;
  alignedCount: number;
  unresolvedCount: number;
  cutoffCount: number;
  anonymizedNotes: string[];
};

type MediateRequestBody = {
  transcript?: string;
  hotspots?: MediateHotspotInput[];
  meetingGoal?: string;
  lang?: Lang;
};

export type MediationItem = {
  hotspotId: string;
  title: string;
  mediatedSummary: string;
  bridgeQuestion: string;
};

export type MediationResponse = {
  roomConsensusIllusion: string;
  mediations: MediationItem[];
  modelUsed: string;
  usedMock: boolean;
};

const mediationJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["roomConsensusIllusion", "mediations"],
  properties: {
    roomConsensusIllusion: { type: "string" },
    mediations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["hotspotId", "title", "mediatedSummary", "bridgeQuestion"],
        properties: {
          hotspotId: { type: "string" },
          title: { type: "string" },
          mediatedSummary: { type: "string" },
          bridgeQuestion: { type: "string" },
        },
      },
    },
  },
} as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | MediateRequestBody
    | null;

  const transcript = body?.transcript ?? "";
  const hotspots = Array.isArray(body?.hotspots) ? body.hotspots : [];
  const meetingGoal = body?.meetingGoal?.trim() ?? "";
  const lang: Lang = body?.lang === "ko" ? "ko" : "en";

  if (hotspots.length === 0) {
    return NextResponse.json(
      { error: "At least one divergence hotspot is required" },
      { status: 400 },
    );
  }

  const parsed = parseTranscript(transcript);

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      createMockMediation(parsed.turns, hotspots, meetingGoal, lang),
    );
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        input: [
          {
            role: "system",
            content: [{ type: "input_text", text: systemPrompt(lang) }],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(parsed.turns, hotspots, meetingGoal),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "meetingmirror_mediation",
            strict: true,
            schema: mediationJsonSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        {
          error: "OpenAI mediation failed",
          detail: error,
          fallback: createMockMediation(
            parsed.turns,
            hotspots,
            meetingGoal,
            lang,
          ),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    const raw = JSON.parse(outputText) as {
      roomConsensusIllusion: string;
      mediations: MediationItem[];
    };

    const allSpeakers = Array.from(new Set(parsed.turns.map((t) => t.speaker)));
    const fallbackAll = createMockMediation(
      parsed.turns,
      hotspots,
      meetingGoal,
      lang,
    );
    const sanitizedMediations: MediationItem[] = hotspots.map((hs, idx) => {
      const found =
        raw.mediations.find((m) => m.hotspotId === hs.id) ??
        raw.mediations[idx];
      const safeFallback =
        fallbackAll.mediations.find((m) => m.hotspotId === hs.id) ??
        fallbackAll.mediations[idx] ??
        createMockMediation(parsed.turns, [hs], meetingGoal, lang).mediations[0];

      if (!found) {
        return safeFallback;
      }

      const cleanTitle = sanitizeSpeakerNames(found.title, allSpeakers, lang === "ko");
      const cleanSummary = sanitizeSpeakerNames(
        found.mediatedSummary,
        allSpeakers,
        lang === "ko",
      );
      const cleanBridge = sanitizeSpeakerNames(
        found.bridgeQuestion,
        allSpeakers,
        lang === "ko",
      );

      // F10: Replace any live LLM item leaking exact headcounts/ratios with safe neutral fallback
      if (
        containsHeadcountLeak(cleanTitle) ||
        containsHeadcountLeak(cleanSummary) ||
        containsHeadcountLeak(cleanBridge)
      ) {
        return safeFallback;
      }

      return {
        hotspotId: hs.id,
        title: cleanTitle,
        mediatedSummary: cleanSummary,
        bridgeQuestion: cleanBridge,
      };
    });

    const cleanIllusion = sanitizeSpeakerNames(
      raw.roomConsensusIllusion,
      allSpeakers,
      lang === "ko",
    );

    const result: MediationResponse = {
      roomConsensusIllusion: containsHeadcountLeak(cleanIllusion)
        ? fallbackAll.roomConsensusIllusion
        : cleanIllusion,
      mediations: sanitizedMediations,
      modelUsed: OPENAI_MODEL,
      usedMock: false,
    };

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Mediation parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: createMockMediation(
          parsed.turns,
          hotspots,
          meetingGoal,
          lang,
        ),
      },
      { status: 502 },
    );
  }
}

function languageDirective(lang: Lang) {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY natural-language field (roomConsensusIllusion, title, mediatedSummary, bridgeQuestion) in natural Korean (한국어). Keep hotspotId verbatim from input.`;
}

function systemPrompt(lang: Lang) {
  return `You are MeetingMirror's Protective Mediation Engine for small teams.${languageDirective(lang)}

Your job is to transform divergent post-meeting recall hotspots into **identity-protected, plausible-deniability syntheses** plus one low-face-threat **Bridge Question** for the team's next conversation.

## CRITICAL IDENTITY-PROTECTION RULES (NEVER VIOLATE)
1. **ZERO personal names or identifying pointers:** NEVER include ANY speaker name, pronoun pointing to a specific named speaker, or identifying hint like "the junior member" or "the quietest person" in \`roomConsensusIllusion\`, \`title\`, \`mediatedSummary\`, or \`bridgeQuestion\`.
2. **ZERO headcounts or participant ratios:** NEVER include exact participant counts, team size, or ratios (such as "2 of 3", "2 recalls", "1 person", "2명", "3명의 회상") in \`roomConsensusIllusion\`, \`title\`, \`mediatedSummary\`, or \`bridgeQuestion\`. In small 3–5 person teams, exact counts allow teammates to infer who dissented.
3. **Aggregate neutral framing only:** Frame splits cleanly around the topic and exchange structure (e.g., "Across post-meeting recalls around [timestamp], one read logged smooth agreement while other perspectives held open questions about [topic]...").
4. **Behavior & topic level (FIT):** Never assign personality traits, fixed labels, blame, or hidden theory tags (no IPA/TKI/FIT words).
5. **Actionable Bridge Question:** End each hotspot with one concrete, low-face-threat question anchored to the topic/exchange that helps the team safely re-verify the split item in their next meeting.`;
}

function userPrompt(
  turns: TranscriptTurn[],
  hotspots: MediateHotspotInput[],
  meetingGoal: string,
) {
  const relevantIds = new Set(hotspots.flatMap((h) => h.turnIds));
  const selectedTurns = turns.filter((t) => relevantIds.has(t.id));
  const snippetLines = (selectedTurns.length > 0 ? selectedTurns : turns.slice(0, 20))
    .map((t) => `[${t.id}] [${t.timestamp}] ${t.speaker}: ${t.text}`)
    .join("\n");

  const hotspotLines = hotspots
    .map((h) => {
      const notes =
        h.anonymizedNotes.length > 0
          ? `notes=${JSON.stringify(h.anonymizedNotes.slice(0, 3))}`
          : "notes=[]";
      return `- id=${h.id} window=${h.timestampStart}-${h.timestampEnd} type=${h.divergenceType} counts(aligned=${h.alignedCount}, unresolved=${h.unresolvedCount}, cutoff=${h.cutoffCount}) quote="${h.falseConsensusQuote.slice(0, 80)}" ${notes}`;
    })
    .join("\n");

  return `${meetingGoal ? `Meeting goal: ${meetingGoal}\n\n` : ""}Divergence hotspots (internal structural context ONLY — NEVER echo participant counts, ratios, or speaker names in ANY output):
${hotspotLines}

Relevant transcript turns (topic grounding ONLY — do NOT echo any speaker names in your output):
${snippetLines}`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const TIMESTAMP_PATTERN = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
const HEADCOUNT_LEAK_RE =
  /(?:\b\d+\s*(?:participants?|speakers?|members?|reads?|recalls?|aligned|split|unresolved|strained|merged|people|persons?|of\s+\d+)\b|\d+\s*(?:명|인)\b|\d+\s*(?:명|인)(?=[\s.,)의은는이가을를에과와]|$)|\b\d+\s*[:/]\s*\d+\b|\b(?:multiple|single|sole|unanimous)\s+(?:blind\s+)?(?:recalls?|reads?|pins?)\b|(?:단독|복수의|다수의|만장일치)\s*(?:블라인드\s*)?(?:회상|시선|핀|표시|재검토|합의)?)/i;

export function containsHeadcountLeak(text: string): boolean {
  const withoutTimestamps = text.replace(TIMESTAMP_PATTERN, " ");
  return HEADCOUNT_LEAK_RE.test(withoutTimestamps);
}

function sanitizeSpeakerNames(
  text: string,
  speakers: string[],
  ko: boolean,
): string {
  let clean = text;
  const placeholder = ko ? "한 참석자" : "one participant";
  const sorted = [...speakers]
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const sp of sorted) {
    const tokens = [sp];
    for (const part of sp.split(/\s+/)) {
      if (part.length >= 3) tokens.push(part);
    }
    for (const tok of tokens) {
      const re = new RegExp(`\\b${escapeRegExp(tok)}\\b`, "gi");
      clean = clean.replace(re, placeholder);
      if (/[\uAC00-\uD7A3]/.test(tok)) {
        const koRe = new RegExp(escapeRegExp(tok), "g");
        clean = clean.replace(koRe, placeholder);
      }
    }
  }
  return clean.replace(/\s+/g, " ").trim();
}

export function createMockMediation(
  turns: TranscriptTurn[],
  hotspots: MediateHotspotInput[],
  meetingGoal: string,
  lang: Lang,
): MediationResponse {
  const ko = lang === "ko";
  const allSpeakers = Array.from(new Set(turns.map((t) => t.speaker)));
  const turnsById = new Map(turns.map((t) => [t.id, t]));

  const mediations: MediationItem[] = hotspots.map((hs) => {
    const matchingTurns = hs.turnIds
      .map((id) => turnsById.get(id))
      .filter((t): t is TranscriptTurn => Boolean(t));

    const topicSource =
      matchingTurns[Math.floor(matchingTurns.length / 2)]?.text ||
      hs.falseConsensusQuote ||
      meetingGoal ||
      (ko ? "핵심 안건" : "the proposed decision");

    const shortRaw = topicSource
      .replace(/["“”]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 52);
    const safeTopic = sanitizeSpeakerNames(shortRaw, allSpeakers, ko);
    const topicQuote = `${safeTopic}${safeTopic.length >= 50 ? "…" : ""}`;
    const alignedCount = Math.max(0, hs.alignedCount ?? 0);
    const unresolvedCount = Math.max(0, hs.unresolvedCount ?? 0);
    const cutoffCount = Math.max(0, hs.cutoffCount ?? 0);
    const strainedCount = unresolvedCount + cutoffCount;

    const strainDetailKo =
      cutoffCount > 0 && unresolvedCount > 0
        ? "발화 끊김과 미해소 우려"
        : cutoffCount > 0
          ? "발화 진입 끊김"
          : "미해소 우려";
    const strainDetailEn =
      cutoffCount > 0 && unresolvedCount > 0
        ? "interrupted entries and unresolved tension"
        : cutoffCount > 0
          ? "an interrupted entry"
          : "unresolved tension";

    // Size-neutral Case 3: aligned >= 1 && strained === 0 (or 0-pin fallback)
    if (strainedCount === 0) {
      return {
        hotspotId: hs.id,
        title: ko
          ? `${hs.timestampStart} 전후 합의 표시 지점`
          : `Aligned anchor around ${hs.timestampStart}`,
        mediatedSummary: ko
          ? `${hs.timestampStart}–${hs.timestampEnd} 구간("${topicQuote}")은 미해소 우려 표시 없이 합의 지점으로 기록된 구간입니다.`
          : `Around ${hs.timestampStart}–${hs.timestampEnd} ("${topicQuote}"), this exchange was logged as an aligned anchor with no unresolved tension flagged.`,
        bridgeQuestion: ko
          ? `${hs.timestampStart} 전후 합의된 방향을 기준으로, 다음 실행 단계에서 바로 확정할 체크포인트는 무엇인가요?`
          : `Building on the aligned direction around ${hs.timestampStart}, what next-step checkpoint keeps execution steady?`,
      };
    }

    // Size-neutral Case 1: aligned > 0 && strained > 0 (True Split)
    if (alignedCount > 0 && strainedCount > 0) {
      if (hs.divergenceType === "salience-split" || cutoffCount > 0) {
        return {
          hotspotId: hs.id,
          title: ko
            ? `${hs.timestampStart} 전후 흐름 전환에 대한 상반된 체감`
            : `Split salience around pacing shift at ${hs.timestampStart}`,
          mediatedSummary: ko
            ? `${hs.timestampStart}–${hs.timestampEnd} 구간("${topicQuote}")에서는 합의 종결로 기억된 회상과 ${strainDetailKo} 회상이 공존하는 인식 분기가 확인되었습니다.`
            : `Around ${hs.timestampStart}–${hs.timestampEnd} ("${topicQuote}"), smooth-closure recall and recall logging ${strainDetailEn} coexist.`,
          bridgeQuestion: ko
            ? `${hs.timestampStart} 직전 다뤄지려던 논점에 대해, 다음 회의 시작 전 3분 동안 비동기 메모나 오프닝 확인으로 다시 열어볼까요?`
            : `Before locking the follow-up from ${hs.timestampStart}, could the room open a quick async check for any question that got cut short?`,
        };
      }
      return {
        hotspotId: hs.id,
        title: ko
          ? `${hs.timestampStart} 합의 종결 직후 남은 미해소 조건`
          : `Fast verbal closure vs. open doubts at ${hs.timestampStart}`,
        mediatedSummary: ko
          ? `${hs.timestampStart}–${hs.timestampEnd} 논의("${topicQuote}")에서는 합의 종결로 기억된 회상과 실행 조건·대안 검증에 대한 미해소 우려 회상이 공존하고 있습니다.`
          : `Across ${hs.timestampStart}–${hs.timestampEnd} ("${topicQuote}"), smooth-closure recall coexists with open doubts about execution conditions or alternatives.`,
        bridgeQuestion: ko
          ? `결정된 방향은 유지하되, ${hs.timestampStart} 구간에서 남아 있는 전제 조건이나 최소 검증 기준을 실행 전 먼저 맞춰볼까요?`
          : `Keeping the direction agreed at ${hs.timestampStart}, which assumption or edge check should we confirm together before acting?`,
      };
    }

    // Size-neutral Case 2: aligned === 0 && strained > 0 (Revisit point — NO cardinality hint, NO fabricated consensus)
    return {
      hotspotId: hs.id,
      title: ko
        ? `${hs.timestampStart} 전후 재검토 지점`
        : `Revisit point around ${hs.timestampStart}`,
      mediatedSummary: ko
        ? `${hs.timestampStart}–${hs.timestampEnd} 구간("${topicQuote}")에서는 명시적 합의 표시 없이 ${strainDetailKo}가 지목된 재검토 구간입니다.`
        : `Around ${hs.timestampStart}–${hs.timestampEnd} ("${topicQuote}"), this exchange was flagged for revisit due to ${strainDetailEn}, with no explicit alignment pin.`,
      bridgeQuestion: ko
        ? `다음 회의에서 ${hs.timestampStart} 구간에 남아 있는 우려나 놓친 전제를 확인하기 위해, 어떤 안전장치를 먼저 짚어볼까요?`
        : `Looking back at ${hs.timestampStart}, what clarifying check or safeguard should we verify before moving on?`,
    };
  });

  const splitCount = hotspots.filter(
    (h) => h.alignedCount > 0 && h.unresolvedCount + h.cutoffCount > 0,
  ).length;
  const revisitOnlyCount = hotspots.filter(
    (h) => h.alignedCount === 0 && h.unresolvedCount + h.cutoffCount > 0,
  ).length;

  let roomConsensusIllusion: string;
  if (splitCount > 0 && revisitOnlyCount > 0) {
    roomConsensusIllusion = ko
      ? `익명 블라인드 핀 병합 결과, 인식 분기 ${splitCount}개 구간과 추가 재검토 필요 ${revisitOnlyCount}개 구간이 식별됨`
      : `Merged anonymous recalls surfaced ${splitCount} divergent ${splitCount === 1 ? "exchange" : "exchanges"} and ${revisitOnlyCount} additional revisit ${revisitOnlyCount === 1 ? "point" : "points"}`;
  } else if (splitCount > 0) {
    roomConsensusIllusion = ko
      ? `익명 블라인드 핀 병합 결과, 특정인 지목 없이 인식 분기 ${splitCount}개 구간이 확인됨`
      : `Merged anonymous recalls surfaced ${splitCount} divergent ${splitCount === 1 ? "exchange" : "exchanges"} beneath smooth transcript closure`;
  } else if (revisitOnlyCount > 0) {
    roomConsensusIllusion = ko
      ? `익명 블라인드 핀 병합 결과, 명시적 합의 표시 없이 재검토 필요 ${revisitOnlyCount}개 구간이 식별됨`
      : `Merged anonymous recalls surfaced ${revisitOnlyCount} revisit ${revisitOnlyCount === 1 ? "point" : "points"} without explicit alignment pins`;
  } else {
    roomConsensusIllusion = ko
      ? "익명 블라인드 핀 병합 결과, 미해소 우려 표시 없이 합의 지점이 확인됨"
      : "Merged anonymous recalls logged aligned anchors with no unresolved tension flagged";
  }

  return {
    roomConsensusIllusion,
    mediations,
    modelUsed: "mock-mediation-v1",
    usedMock: true,
  };
}

function extractOutputText(payload: unknown): string {
  if (
    payload &&
    typeof payload === "object" &&
    "output_text" in payload &&
    typeof payload.output_text === "string"
  ) {
    return payload.output_text;
  }

  if (!payload || typeof payload !== "object" || !("output" in payload)) {
    return "";
  }

  const output = payload.output;
  if (!Array.isArray(output)) {
    return "";
  }

  return output
    .flatMap((item) => {
      if (!item || typeof item !== "object" || !("content" in item)) {
        return [];
      }

      const content = item.content;
      if (!Array.isArray(content)) {
        return [];
      }

      return content
        .map((contentItem) => {
          if (
            contentItem &&
            typeof contentItem === "object" &&
            "text" in contentItem &&
            typeof contentItem.text === "string"
          ) {
            return contentItem.text;
          }

          return "";
        })
        .filter(Boolean);
    })
    .join("");
}
