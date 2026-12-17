import { NextResponse } from "next/server";
import {
  analysisJsonSchema,
  createMockAnalysis,
  normalizeAnalysis,
  type AnalysisResult,
} from "@/lib/meetingmirror";
import { parseTranscript } from "@/lib/transcript";

const OPENAI_MODEL = "gpt-5.4-mini";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    transcript?: string;
    focusPerson?: string;
    meetingGoal?: string;
    role?: string;
    hierarchy?: string;
    lang?: "en" | "ko";
  } | null;

  const transcript = body?.transcript ?? "";
  const focusPerson = body?.focusPerson?.trim() || "Taeyun";
  const meetingGoal = body?.meetingGoal?.trim() ?? "";
  const role = body?.role?.trim() ?? "";
  const hierarchy = body?.hierarchy?.trim() ?? "";
  const lang: "en" | "ko" = body?.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(createMockAnalysis(transcript, focusPerson, lang));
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
                text: userPrompt(
                  transcript,
                  focusPerson,
                  meetingGoal,
                  role,
                  hierarchy,
                ),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "meetingmirror_analysis",
            strict: true,
            schema: analysisJsonSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        {
          error: "OpenAI analysis failed",
          detail: error,
          fallback: createMockAnalysis(transcript, focusPerson, lang),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    const analysis = JSON.parse(outputText) as AnalysisResult;

    return NextResponse.json(
      normalizeAnalysis(analysis, focusPerson, OPENAI_MODEL, false),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Analysis parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: createMockAnalysis(transcript, focusPerson, lang),
      },
      { status: 502 },
    );
  }
}

function languageDirective(lang: "en" | "ko") {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY user-visible natural-language string (meetingTitle, oneLineMirror fields, constrainedVoice.evidence, collaboratorPortrait text/openQuestions, triggers whenCue/thenMove/expectedShift, every moment's title/observation/otherSpeakerShift/reflectionPrompt/starterIntents) in natural Korean (한국어).
Keep all JSON keys and all enum values strictly in English: signalType, ipaFunctions, tkiMode, confidence, and motivatedByPortraitBullet must stay English enum values. internalAnalysis.tkiDyadPattern should keep English mode tags (e.g. "Competing → Accommodating") followed by a Korean description.`;
}

function systemPrompt(lang: "en" | "ko") {
  return `You are MeetingMirror, a calibration-based post-meeting mirror for one named focus person.${languageDirective(lang)}

Your job is NOT to write a generic personality checklist or HR report. Your job is to surface concrete moments in the transcript where the focus person's intent and the room's audible shift may have diverged, so the user can compare their own memory/prediction against the transcript timeline.

## Output components
1. **oneLineMirror** — A concise trade-off synthesis (no multi-card personality report):
   - "tradeoffSummary": 1–2 sentences naming the core strength–cost trade-off in THIS meeting.
   - "strengthSide": 1 concrete sentence on what the focus person helped move forward.
   - "costSide": 1 concrete sentence on the interpersonal cost or closed space visible in the turns.
2. **dissentClosedCount** — Integer count of distinct moments where a concern, alternative, or question was deferred, softened, or dropped within 1–2 turns around the focus person.
3. **constrainedVoice** — Identify the single teammate (or the focus person themselves if they were the one yielding/cut off) whose voice appeared most constrained or cut off, plus one evidence-backed sentence ("speaker", "evidence").
4. **moments** — Return 3–5 concrete interaction moments from the numbered transcript:
   - "id": "moment-1", "moment-2", ...
   - "turnIds": exact turn IDs from the numbered transcript (e.g. ["turn-2", "turn-3", "turn-4"]). Never invent IDs.
   - "timestampStart" / "timestampEnd": timestamps matching those turns.
   - "title": crisp 5–8 word behavior-level headline.
   - "signalType": one of "deferred-concern" | "quick-concession" | "cut-off-entry" | "silent-exit" | "softened-stance".
   - "participants": speakers involved in that turn window.
   - "observation": 1–2 sentences describing observable turn-by-turn behavior (who said/did what, not traits).
   - "otherSpeakerShift": 1 sentence showing how the other participant's response changed right after (e.g., conceded in 1 turn, went silent, deferred).
   - "reflectionPrompt": one non-judgmental question asking about the focus person's internal intent or memory.
   - "starterIntents": 3 short first-person intent hypotheses the user can click to start constructing their side of the story.
5. **collaboratorPortrait** — Initial evidence-linked portrait where EVERY bullet in strengths/pressures/blindSpots references at least one valid moment id in "evidenceMomentIds".
   - "headline": 1 sentence summarizing collaboration shape IN THIS MEETING.
   - "signature": 1–2 sentences of behavior-level role prose (never Belbin/trait labels).
   - "openQuestions": 1–2 reflection questions.
6. **triggers** — 2–4 Implementation Intention (If–Then) next-meeting triggers:
   - "id": "trigger-1", "trigger-2", ...
   - "whenCue": concrete observable cue in a future meeting ("When I am about to...").
   - "thenMove": literal micro-move / sentence to say in that cue.
   - "motivatedByMomentIds": valid moment ids from this response.
   - "motivatedByPortraitBullet": one of "signature" | "strengths" | "pressures" | "blindSpots".
   - "expectedShift": 1 sentence on how the dyadic response shifts if tried.

## Global FIT & safety rules
- Ground every claim in specific turns — never evaluate personality or fixed traits.
- Behavior-level only: "In turns 2–4, ..." instead of "You are always...".
- Never expose theory names (IPA, TKI, FIT, Belbin) or mode names ("Competing", "Accommodating", "Shaper") in user-visible fields. Those belong ONLY in internalAnalysis.
- Focus on the named person's lens whether they drove the pace OR softened/yielded.

## Plain everyday tone
- Keep ALL user-visible fields warm, concise, and conversational: in Korean, write natural 해요체 around 50 characters per sentence (never stiff report endings like ~함/~됨/~식별됨 or formal ~습니다). Put observable actions as the grammatical subject, never personality labels.
- In English, write in plain 2nd-person everyday present tense; spell out technical abbreviations (like usability instead of UX, ethics approval instead of IRB, code change instead of PR) unless quoting verbatim.
- Avoid internal or meta jargon in user-visible prose ("블라인드 회상", "핀", "패킷", "인식 분기", "허위 합의", "구간", "턴", "폴백", "감사 기록", "자화상", "트레이드오프", "스코프", "blind recall", "pin", "packet", "false consensus", "portrait", "audit trail", "turn", "fallback", "scope"). Use everyday words ("회의록을 보기 전에 적은 기억", "표시", "생각이 갈린 순간", "순간", "발언", "이번 회의 속 나", "좋은 점과 아쉬운 점", "범위", "early memory", "mark", "moment", "remark", "you in this meeting", "upside and cost") instead.

## Internal analysis instructions (internalAnalysis only)
- ipaFunctions (1–4 from: "agreement" | "tension-relief" | "proposal" | "opinion" | "information" | "objection" | "question" | "silence")
- tkiMode ("competing" | "collaborating" | "compromising" | "avoiding" | "accommodating" | "mixed")
- tkiDyadPattern: one-sentence dyad dynamic naming both parties' modes and outcome
- confidence: "low" | "medium" | "high"`;
}

function userPrompt(
  transcript: string,
  focusPerson: string,
  meetingGoal: string,
  role: string,
  hierarchy: string,
) {
  const parsed = parseTranscript(transcript);
  const numberedTranscript =
    parsed.turns.length > 0
      ? parsed.turns
          .map((turn) => {
            const flags: string[] = [];
            if (turn.isCutoffCandidate) flags.push("cutoff-candidate");
            if (turn.isMinimalResponse) flags.push("minimal-reply");
            const flagNote = flags.length ? ` {${flags.join(", ")}}` : "";
            return `[${turn.id}] [${turn.timestamp}] ${turn.speaker}:${flagNote} ${turn.text}`;
          })
          .join("\n")
      : transcript;

  const contextLines: string[] = [];
  if (meetingGoal) contextLines.push(`Meeting goal: ${meetingGoal}`);
  if (role) contextLines.push(`Focus person's role: ${role}`);
  if (hierarchy) contextLines.push(`Hierarchy / power dynamics: ${hierarchy}`);
  const contextBlock = contextLines.length
    ? `\nContext provided by user:\n${contextLines.join("\n")}\n`
    : "";

  return `Focus person: ${focusPerson}
${contextBlock}
Analyze the numbered transcript below through ${focusPerson}'s lens. Anchor every moment's turnIds strictly to the [turn-N] IDs shown.

Numbered Transcript:
${numberedTranscript}`;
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
