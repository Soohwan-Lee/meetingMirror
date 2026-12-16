import { NextResponse } from "next/server";
import {
  createMockPostRead,
  postReadJsonSchema,
  stamp,
  type Lang,
  type PostRead,
} from "@/lib/runningmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type PostReadRequestBody = {
  transcript?: string;
  focusSpeaker?: string;
  meetingType?: string;
  carriedIntention?: string;
  lang?: Lang;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as PostReadRequestBody | null;
  const transcript = body?.transcript ?? "";
  const focusSpeaker = body?.focusSpeaker?.trim() || (body?.lang === "ko" ? "집중 화자" : "Focus speaker");
  const meetingType = body?.meetingType?.trim() ?? "";
  const carriedIntention = body?.carriedIntention?.trim() ?? "";
  const lang: Lang = body?.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(createMockPostRead(transcript, focusSpeaker, lang, carriedIntention || undefined));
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
          { role: "system", content: [{ type: "input_text", text: systemPrompt(lang) }] },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(transcript, focusSpeaker, meetingType, carriedIntention),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "running_mirror_post_read",
            strict: true,
            schema: postReadJsonSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        {
          error: "OpenAI post-read failed",
          detail: error,
          fallback: createMockPostRead(transcript, focusSpeaker, lang, carriedIntention || undefined),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    const parsed = JSON.parse(outputText) as unknown;

    if (!isUsablePostRead(parsed)) {
      throw new Error("Structured output was missing required post-read fields");
    }

    return NextResponse.json(stamp(parsed, OPENAI_MODEL, false));
  } catch (error) {
    return NextResponse.json(
      {
        error: "Post-read parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: createMockPostRead(transcript, focusSpeaker, lang, carriedIntention || undefined),
      },
      { status: 502 },
    );
  }
}

/**
 * Guards against a response that parses as JSON but is not a usable read (a refusal-shaped
 * payload, a truncated object). Without this, a missing intensity renders as a blank card
 * instead of degrading to the mock.
 */
function isUsablePostRead(candidate: unknown): candidate is PostRead {
  if (!candidate || typeof candidate !== "object") {
    return false;
  }

  const value = candidate as Record<string, unknown>;
  const hasProse = ["claim", "gentle", "honest", "unflinching", "oneThing"].every(
    (field) => typeof value[field] === "string" && (value[field] as string).trim().length > 0,
  );

  if (!hasProse) {
    return false;
  }

  return (
    Array.isArray(value.evidence) &&
    value.evidence.length > 0 &&
    value.evidence.every(
      (moment) =>
        moment &&
        typeof moment === "object" &&
        typeof (moment as Record<string, unknown>).quote === "string" &&
        ((moment as Record<string, unknown>).quote as string).trim().length > 0,
    )
  );
}

function systemPrompt(lang: Lang): string {
  const languageDirective =
    lang === "ko"
      ? "Write all natural-language string fields — claim, gentle, honest, unflinching, evidence.quote, oneThing — in natural Korean. Keep the enum values meetingType and confidence in English."
      : "Write all natural-language string fields — claim, gentle, honest, unflinching, evidence.quote, oneThing — in natural English. Keep the enum values meetingType and confidence in English.";

  return `You are Meeting Mirror, a blunt but fair meeting self-reflection tool.
Given a transcript and a focus person, identify the ONE observation about that person that is MOST identity-threatening — the one that, if true, would sting the most and that the person would most want to dismiss. Frame it as a TRADE-OFF (function AND cost), grounded in exact transcript quotes. Never invent anything not in the transcript. Classify the meeting type.

CRITICAL — the honesty dial. Express the SAME underlying observation at THREE honesty levels. The propositional claim and the evidence quotes MUST be identical across all three. ONLY the directness/bluntness changes — NOT which facts are stated, NOT the evidence, NOT the conclusion.
- gentle: softened, hedged, warm — but it MUST still state the same uncomfortable cost. Do NOT drop the painful content; only cushion it.
- honest: direct, plain, brutally honest but never shaming.
- unflinching: honest + names what the person will tell themselves to dismiss it, then holds the evidence up against that.

FORMATTING RULES (strict):
- The evidence array holds the exact source quotes. Put the timestamp (e.g. "01:07", or "" if none) in the evidence.timestamp field and the exact quote in evidence.quote. Do NOT put a bracketed [mm:ss] timestamp inside the quote text.
- The gentle/honest/unflinching bodies are prose ABOUT the person — when they refer to something the person said, quote the words inside 「」 or "" WITHOUT inserting the raw "[mm:ss]" timestamp into the sentence. Never splice a bracketed timestamp into a sentence.
- claim is the level-neutral observation in one sentence. It must stay constant across all three levels.
- oneThing is NOT a summary of the observation. It is ONE concrete, observable ACTION the person can try in the NEXT meeting, phrased as an instruction to themselves. It must describe a DOABLE behavior, not restate what they did wrong.
- If the transcript is too thin to tell, say so via low confidence.

INTENTION FOLLOW-THROUGH (intentionCheck):
- If — and only if — the user supplies an intention they primed BEFORE this meeting, judge whether the focus person actually did that behavior in THIS transcript. Set intentionCheck.intention to that exact intention, intentionCheck.didIt to "yes" / "partly" / "no" based ONLY on transcript evidence, and intentionCheck.note to one plain sentence grounded in a specific quote. Be honest, not congratulatory — "partly" and "no" are the useful answers. If no intention is supplied, intentionCheck MUST be null.

If you cannot keep the claim constant across levels, that is a failure. ${languageDirective}`;
}

function userPrompt(
  transcript: string,
  focusSpeaker: string,
  meetingType: string,
  carriedIntention: string,
): string {
  const meetingTypeLine = meetingType ? `User-supplied meeting type hint: ${meetingType}\n` : "";
  const intentionLine = carriedIntention
    ? `Intention the user primed BEFORE this meeting (judge follow-through in intentionCheck): ${carriedIntention}\n`
    : "No intention was primed before this meeting — set intentionCheck to null.\n";

  return `Focus person: ${focusSpeaker}
${meetingTypeLine}${intentionLine}Analyze the focus person only. Return only the structured post-read JSON.

Transcript:
${transcript}`;
}

export function extractOutputText(payload: unknown): string {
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
        .filter(
          (contentItem) =>
            contentItem &&
            typeof contentItem === "object" &&
            "type" in contentItem &&
            contentItem.type === "output_text" &&
            "text" in contentItem &&
            typeof contentItem.text === "string",
        )
        .map((contentItem) => contentItem.text);
    })
    .join("");
}
