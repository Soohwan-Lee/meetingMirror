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
    const sanitizedMediations: MediationItem[] = hotspots.map((hs, idx) => {
      const found =
        raw.mediations.find((m) => m.hotspotId === hs.id) ??
        raw.mediations[idx];
      if (!found) {
        return createMockMediation(
          parsed.turns,
          [hs],
          meetingGoal,
          lang,
        ).mediations[0];
      }
      return {
        hotspotId: hs.id,
        title: sanitizeSpeakerNames(found.title, allSpeakers, lang === "ko"),
        mediatedSummary: sanitizeSpeakerNames(
          found.mediatedSummary,
          allSpeakers,
          lang === "ko",
        ),
        bridgeQuestion: sanitizeSpeakerNames(
          found.bridgeQuestion,
          allSpeakers,
          lang === "ko",
        ),
      };
    });

    const result: MediationResponse = {
      roomConsensusIllusion: sanitizeSpeakerNames(
        raw.roomConsensusIllusion,
        allSpeakers,
        lang === "ko",
      ),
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
2. **Aggregate neutral framing only:** Frame splits cleanly around the topic and exchange structure (e.g., "Across post-meeting recalls around [timestamp], one read logged smooth agreement while other perspectives held open questions about [topic]...").
3. **Behavior & topic level (FIT):** Never assign personality traits, fixed labels, blame, or hidden theory tags (no IPA/TKI/FIT words).
4. **Actionable Bridge Question:** End each hotspot with one concrete, low-face-threat question anchored to the topic/exchange that helps the team safely re-verify the split item in their next meeting.`;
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

  return `${meetingGoal ? `Meeting goal: ${meetingGoal}\n\n` : ""}Divergence hotspots (anonymized counts — preserve strict speaker anonymity in ALL outputs):
${hotspotLines}

Relevant transcript turns (topic grounding ONLY — do NOT echo any speaker names in your output):
${snippetLines}`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
  const totalParties = hotspots.reduce(
    (max, h) =>
      Math.max(max, h.alignedCount + h.unresolvedCount + h.cutoffCount),
    2,
  );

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
    const strainedCount = hs.unresolvedCount + hs.cutoffCount;

    if (hs.divergenceType === "salience-split") {
      return {
        hotspotId: hs.id,
        title: ko
          ? `${hs.timestampStart} 전후 흐름 전환에 대한 상반된 체감`
          : `Split salience around pacing shift at ${hs.timestampStart}`,
        mediatedSummary: ko
          ? `${hs.timestampStart}–${hs.timestampEnd} 구간("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}")에서 ${hs.alignedCount}명의 기억은 자연스러운 결론 정리로 남은 반면, ${strainedCount}명의 회상에서는 진입 타이밍이 끊기거나 보류된 채 넘어간 구간으로 기록되었습니다.`
          : `Across ${hs.timestampStart}–${hs.timestampEnd} ("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}"), ${hs.alignedCount} recalls registered smooth closure while ${strainedCount} experienced an interrupted entry that stayed unresolved.`,
        bridgeQuestion: ko
          ? `${hs.timestampStart} 직전 다뤄지려던 논점에 대해, 다음 회의 시작 전 3분 동안 비동기 메모나 오프닝 확인으로 다시 열어볼까요?`
          : `Before locking the follow-up from ${hs.timestampStart}, could the room open a quick async check for any question that got cut short?`,
      };
    }

    if (hs.divergenceType === "false-consensus") {
      return {
        hotspotId: hs.id,
        title: ko
          ? `${hs.timestampStart} 합의 종결 직후 남은 미해소 조건`
          : `Fast verbal closure vs. open doubts at ${hs.timestampStart}`,
        mediatedSummary: ko
          ? `${hs.timestampStart}–${hs.timestampEnd} 논의("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}")가 회의록상으로는 빠르게 정리됐지만, ${hs.alignedCount}명의 '합의됨' 기억과 달리 ${strainedCount}명의 기억에서는 실행 조건이나 대안 검증이 여전히 열려 있었습니다.`
          : `Although the literal log settled cleanly around ${hs.timestampStart}–${hs.timestampEnd} ("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}"), ${strainedCount} post-meeting reads still held open doubts beneath ${hs.alignedCount} reads of agreement.`,
        bridgeQuestion: ko
          ? `결정된 방향은 유지하되, ${hs.timestampStart} 구간에서 남아 있는 전제 조건이나 최소 검증 기준 한 가지를 실행 전 먼저 맞춰볼까요?`
          : `Keeping the direction agreed at ${hs.timestampStart}, what single assumption or edge check should we confirm together before acting?`,
      };
    }

    return {
      hotspotId: hs.id,
      title: ko
        ? `${hs.timestampStart} 짧은 수긍 이면에 남은 침묵된 우려`
        : `Silent reservation beneath polite closure at ${hs.timestampStart}`,
      mediatedSummary: ko
        ? `${hs.timestampStart}–${hs.timestampEnd} 전후("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}")에서는 표면적 마찰 없이 넘어간 것처럼 보였으나, 다수의 블라인드 회상(${strainedCount}명)에서 말로 꺼내지 못한 리스크와 압박이 독립적으로 지목되었습니다.`
        : `Around ${hs.timestampStart}–${hs.timestampEnd} ("${safeTopic}${safeTopic.length >= 50 ? "…" : ""}"), brief closing phrasing masked silent reservations flagged independently across ${strainedCount} blind recalls.`,
      bridgeQuestion: ko
        ? `별다른 이견 없이 넘어간 ${hs.timestampStart} 결론과 관련해, 최악의 경우를 막기 위한 안전장치 하나를 액션 보드에 추가할 필요가 있을까요?`
        : `Looking back at the quick wrap-up around ${hs.timestampStart}, is there one low-cost safeguard we should add before calling it final?`,
    };
  });

  const roomConsensusIllusion = ko
    ? `${totalParties}명의 익명 블라인드 핀 병합 결과, 특정인 지목 없이 ${hotspots.length}개 구간에서 인식 비대칭과 침묵된 이견이 확인됨`
    : `Across ${totalParties} merged anonymous recalls, ${hotspots.length} exchanges diverged beneath smooth transcript closure`;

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
