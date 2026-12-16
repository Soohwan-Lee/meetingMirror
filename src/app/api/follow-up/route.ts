import { NextResponse } from "next/server";
import {
  followUpReportSchema,
  type FollowUpReport,
  type NextMoveTrigger,
} from "@/lib/meetingmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type Lang = "en" | "ko";

type FollowUpRequest = {
  chosenTrigger: NextMoveTrigger;
  laterTranscript: string;
  focusPerson: string;
  lang?: Lang;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as FollowUpRequest | null;

  if (!body?.chosenTrigger || !body.laterTranscript) {
    return NextResponse.json(
      { error: "Missing chosenTrigger or laterTranscript" },
      { status: 400 },
    );
  }

  const { chosenTrigger, laterTranscript, focusPerson } = body;
  const lang: Lang = body.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      mockFollowUp(chosenTrigger, laterTranscript, lang),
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
                text: userPrompt(chosenTrigger, laterTranscript, focusPerson),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "meetingmirror_followup",
            strict: true,
            schema: followUpReportSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        {
          error: "OpenAI follow-up failed",
          detail: error,
          fallback: mockFollowUp(chosenTrigger, laterTranscript, lang),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);
    if (!outputText) throw new Error("No structured output text returned");

    return NextResponse.json(JSON.parse(outputText) as FollowUpReport);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Follow-up parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: mockFollowUp(chosenTrigger, laterTranscript, lang),
      },
      { status: 502 },
    );
  }
}

function languageDirective(lang: Lang) {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY user-visible natural-language string (evidenceQuotes may quote the transcript verbatim; reflectionPrompt, portraitDelta text and note) in natural Korean (한국어).`;
}

function systemPrompt(lang: Lang) {
  return `You are MeetingMirror. The focus person previously committed to an If–Then trigger for their next meeting (whenCue → thenMove). They have now pasted a later transcript. Check whether that move (or a clear behavioral equivalent) appeared when a similar cue arose.${languageDirective(lang)}

Produce:
- appeared: boolean.
- evidenceQuotes: 0–3 short verbatim quotes from the later transcript.
- reflectionPrompt: one grounded follow-up question.
- portraitDelta:
  - addToStrengths: 0–2 evidence bullets if the trigger landed; evidenceMomentIds may be empty arrays.
  - addToBlindSpots: 0–2 evidence bullets if the old pattern persisted; evidenceMomentIds may be empty arrays.
  - note: one plain sentence summarizing the delta.

Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
}

function userPrompt(
  chosenTrigger: NextMoveTrigger,
  laterTranscript: string,
  focusPerson: string,
) {
  return `Focus person: ${focusPerson}

Committed If–Then trigger:
- When: ${chosenTrigger.whenCue}
- Then: "${chosenTrigger.thenMove}"
- Expected shift: ${chosenTrigger.expectedShift}

Later transcript:
${laterTranscript}

Report whether the behavioral move appeared and emit the schema.`;
}

function mockFollowUp(
  chosenTrigger: NextMoveTrigger,
  laterTranscript: string,
  lang: Lang,
): FollowUpReport {
  const moveLower = chosenTrigger.thenMove.toLowerCase();
  const transcriptLower = laterTranscript.toLowerCase();
  const keywords = moveLower
    .split(/[\s,.!?;:"'()—–-]+/)
    .filter((word) => word.length >= 2)
    .slice(0, 8);
  const matchedKeywords = keywords.filter((word) =>
    transcriptLower.includes(word),
  );
  const appeared =
    matchedKeywords.length >= Math.max(2, Math.ceil(keywords.length / 3));

  const transcriptLines = laterTranscript
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const evidenceQuotes = transcriptLines
    .filter((line) =>
      matchedKeywords.some((word) => line.toLowerCase().includes(word)),
    )
    .slice(0, 2);

  const snippet = chosenTrigger.thenMove.slice(0, 72);

  if (lang === "ko") {
    return {
      appeared,
      evidenceQuotes,
      reflectionPrompt: appeared
        ? `"${snippet}" 시도를 건넸을 때 상대방 반응이 이전과 어떻게 달랐나요?`
        : `해당 상황("${chosenTrigger.whenCue}")이 왔는데 "${snippet}"를 꺼내기 어려웠던 마찰은 무엇이었나요?`,
      portraitDelta: {
        addToStrengths: appeared
          ? [
              {
                text: "다음 회의의 전환 시점에서 약속한 If–Then 문장을 실제로 실행했습니다.",
                evidenceMomentIds: [],
              },
            ]
          : [],
        addToBlindSpots: appeared
          ? []
          : [
              {
                text: "유사한 전환 순간이 왔지만 의도했던 질문 전환은 아직 나오지 않았습니다.",
                evidenceMomentIds: [],
              },
            ],
        note: appeared
          ? "이후 회의 기록에서 의도한 전환 발화가 포착되었어요."
          : "이후 기록에서 해당 전환이 확인되지 않았습니다 — 상황 자체가 안 왔는지, 타이밍이 빨랐는지 살펴보세요.",
      },
    };
  }

  return {
    appeared,
    evidenceQuotes,
    reflectionPrompt: appeared
      ? `When you tried "${snippet}", what shifted in the other person's reply?`
      : `When "${chosenTrigger.whenCue}" appeared, what made it tough to land that move?`,
    portraitDelta: {
      addToStrengths: appeared
        ? [
            {
              text: "Acted on the committed If–Then trigger in a later meeting.",
              evidenceMomentIds: [],
            },
          ]
        : [],
      addToBlindSpots: appeared
        ? []
        : [
            {
              text: "The committed trigger did not surface in the later transcript.",
              evidenceMomentIds: [],
            },
          ],
      note: appeared
        ? "The intended shift appeared in the follow-up transcript."
        : "The move did not surface in this transcript—treat it as timing data, not a verdict.",
    },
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
  if (!payload || typeof payload !== "object" || !("output" in payload)) return "";
  const output = payload.output;
  if (!Array.isArray(output)) return "";
  return output
    .flatMap((item) => {
      if (!item || typeof item !== "object" || !("content" in item)) return [];
      const content = item.content;
      if (!Array.isArray(content)) return [];
      return content
        .map((c) =>
          c && typeof c === "object" && "text" in c && typeof c.text === "string"
            ? c.text
            : "",
        )
        .filter(Boolean);
    })
    .join("");
}
