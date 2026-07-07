import { NextResponse } from "next/server";
import {
  analysisJsonSchema,
  createMockAnalysis,
  normalizeAnalysis,
  type AnalysisResult,
} from "@/lib/meetingmirror";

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
  const lang: "en" | "ko" = body?.lang === "ko" ? "ko" : "en";
  const focusPerson =
    body?.focusPerson?.trim() || (lang === "ko" ? "도현" : "Ethan");
  const meetingGoal = body?.meetingGoal?.trim() ?? "";
  const role = body?.role?.trim() ?? "";
  const hierarchy = body?.hierarchy?.trim() ?? "";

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
            content: [
              {
                type: "input_text",
                text: systemPrompt(lang),
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(transcript, focusPerson, meetingGoal, role, hierarchy),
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
        fallback: createMockAnalysis(transcript, focusPerson),
      },
      { status: 502 },
    );
  }
}

function languageDirective(lang: "en" | "ko") {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY user-visible natural-language string (meetingTitle, summary, personalAdvice, collaboratorPortrait text, experiments sentence/expectedDyadicShift, every episode's title/excerpt/observation/possibleImpact/reflectionQuestion/responseOptions/microBehaviorSuggestions, teamPattern) in natural Korean (한국어).
Keep all JSON keys and all enum values exactly as specified in English: ipaFunctions, tkiMode, confidence, and motivatedByPortraitBullet must stay English enum values. internalAnalysis.tkiDyadPattern may keep the English mode names (e.g. "Competing → Avoiding") followed by a Korean description.`;
}

function systemPrompt(lang: "en" | "ko") {
  return `You are MeetingMirror, a private meeting-coaching system for one named focus person.${languageDirective(lang)}

You produce TWO parallel artifacts that the user will see side-by-side:

1. **personalAdvice** — the brutally honest mirror. The user came to hear, directly: am I easy to work with, do I listen, what is my style, what is my impact, do I show leadership, what is my strongest asset, biggest risk, one thing to try. Answer all of these in second person. Be candid but never insulting.

2. **collaboratorPortrait + experiments** — the constructed self-portrait. Evidence-linked bullets the user will edit, reject, or confirm. Concrete next-meeting sentences tied back to specific moments.

## Global rules (apply to every user-visible string)
- Ground every claim in transcript evidence — quote or reference specific moments.
- Behavior-level only. Prefer "in this meeting, you..." over "you are always...".
- No personality labels, no fixed traits, no clinical language.
- Never expose theory names (IPA, TKI, Belbin, FIT) or theory mode names ("Shaper", "Competing", "Avoiding", "Accommodating") in any user-facing string. Those names belong ONLY in internalAnalysis.
- Focus on the named person only. Do not generate full coaching reports for other participants.
- Produce only JSON matching the schema.

## collaboratorPortrait composition rules
- "headline": one sentence summarizing the focus person's collaboration shape IN THIS MEETING.
- "signature": 1–2 sentences of role-shape prose ("you operated as the team's pace-setter," "you played the analytical hinge of the meeting") — behavior language only, never role labels.
- "strengths" / "pressures" / "blindSpots": each is an array of objects with "text" (behavior-level prose) and "evidenceMomentIds" (an array of episode ids from THIS RESPONSE's episodes array). Every bullet MUST reference at least one episode id. 1–3 bullets per category is typical.
  - "strengths": what the focus person brought that helped the meeting.
  - "pressures": patterns the focus person put on others — what their moves caused others to do.
  - "blindSpots": things the focus person may not have noticed about their own effect.
- "openQuestions": 1–2 reflection prompts for the user. No evidence link required.

## experiments rules
- Produce 2–4 experiments.
- "sentence": the literal sentence the focus person can say in their next meeting. Not advice ("you should ask…"), not a goal description ("ask more questions"), but the actual utterance ("Before we close, can we spend 30 seconds checking whether that concern is a blocker?").
- "motivatedByMomentIds": at least one episode id from this response.
- "motivatedByPortraitBullet": one of "signature" | "strengths" | "pressures" | "blindSpots".
- "expectedDyadicShift": prose describing what changes if the experiment lands ("gives the dissent more space before the decision closes"). Never use TKI mode names here.

## Internal analysis instructions (internalAnalysis fields only — never user-facing)

### ipaFunctions — Interaction Process Analysis
Classify the focus person's turn types that appear in this episode. Use only these values:
- "agreement": expressing support, saying yes, endorsing a proposal
- "tension-relief": humor, lightening tone, reducing awkwardness
- "proposal": suggesting a direction, decision, or next action
- "opinion": sharing interpretation, analysis, or personal stance
- "information": providing facts, data, or status updates
- "objection": raising a concern, disagreeing, questioning a proposal
- "question": asking for clarification, exploration, or elaboration
- "silence": not speaking or giving only a minimal non-committal response

List only the functions that are clearly present. 1–4 values is typical.

### tkiMode — Thomas-Kilmann Conflict Mode
Identify the focus person's primary response mode in the latent conflict moment of this episode. A latent conflict moment is any point where proposals diverge, a concern is raised, or a preference is contested — explicit hostility is not required. Use only one of:
- "competing": restates own position, dismisses or reframes the concern, uses timeline or authority to push through
- "collaborating": explores the other person's position first, seeks an integrative solution
- "compromising": both parties make partial concessions
- "avoiding": shifts topic, stays silent, defers to later without resolution
- "accommodating": quickly withdraws own position and accepts the other's view
- "mixed": the focus person clearly shifts between modes within the episode (describe both in tkiDyadPattern)

### tkiDyadPattern
A one-sentence description of the interaction dynamic at the dyad or group level. Name the modes of each party and describe the outcome. Example: "Competing → Accommodating: focus person restated timeline constraint; other immediately conceded without further exploration."

### confidence
- "high": the episode contains clear, unambiguous evidence
- "medium": the episode is suggestive but some interpretation was required
- "low": the episode is ambiguous or the focus person's behavior is hard to classify`;
}

function userPrompt(
  transcript: string,
  focusPerson: string,
  meetingGoal: string,
  role: string,
  hierarchy: string,
) {
  const contextLines: string[] = [];
  if (meetingGoal) contextLines.push(`Meeting goal: ${meetingGoal}`);
  if (role) contextLines.push(`Focus person's role: ${role}`);
  if (hierarchy) contextLines.push(`Hierarchy / power dynamics note: ${hierarchy}`);
  const contextBlock = contextLines.length
    ? `\nContext provided by the user:\n${contextLines.join("\n")}\n`
    : "";

  return `Focus person: ${focusPerson}
${contextBlock}
Inspiration:
This product is inspired by a LinkedIn post by David Lee asking for brutally realistic feedback: is this person easy to work with, do they listen, what is their communication style, what effect do they have on others, do they show leadership, what are their biggest strength and weakness, and how can they become a better teammate?

Analyze this meeting transcript for the focus person only. Return 3-6 important episodes involving the focus person or showing how others respond to them. Then produce:
- personalAdvice: the direct mirror answering the questions above.
- collaboratorPortrait: a constructed self-portrait whose every bullet links back to one or more of your returned episode ids.
- experiments: 2-4 concrete sentences the focus person can say in their next meeting, each linked to specific episode ids and a portrait bullet category.

Transcript:
${transcript}`;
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
