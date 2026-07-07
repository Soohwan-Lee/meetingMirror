import { NextResponse } from "next/server";
import {
  createMockRunningMirror,
  runningMirrorJsonSchema,
  stamp,
  type Lang,
  type PostRead,
  type RunningMirror,
} from "@/lib/runningmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type RunningMirrorRequestBody = {
  postReads?: PostRead[];
  meetingTypes?: string[];
  primedIntentions?: string[];
  lang?: Lang;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RunningMirrorRequestBody | null;
  const postReads = Array.isArray(body?.postReads) ? body.postReads : [];
  const meetingTypes = Array.isArray(body?.meetingTypes) ? body.meetingTypes : [];
  const primedIntentions = Array.isArray(body?.primedIntentions) ? body.primedIntentions : [];
  const lang: Lang = body?.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY || postReads.length < 2) {
    return NextResponse.json(createMockRunningMirror(postReads, lang));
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
            content: [{ type: "input_text", text: userPrompt(postReads, meetingTypes, primedIntentions) }],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "running_mirror_accumulated",
            strict: true,
            schema: runningMirrorJsonSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        {
          error: "OpenAI running mirror failed",
          detail: error,
          fallback: createMockRunningMirror(postReads, lang),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    const parsed = JSON.parse(outputText) as RunningMirror;
    return NextResponse.json(stamp(parsed, OPENAI_MODEL, false));
  } catch (error) {
    return NextResponse.json(
      {
        error: "Running mirror parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: createMockRunningMirror(postReads, lang),
      },
      { status: 502 },
    );
  }
}

function systemPrompt(lang: Lang): string {
  const koDirective =
    lang === "ko"
      ? " Write all natural-language string fields — whatRepeats, whereItChanges, whatShifted, nextToTest — in natural Korean."
      : "";

  return `Synthesize a short longitudinal narrative across the given per-meeting reads: what repeats, where it changes by meeting type, what shifted when the user tried an intention (empty string if not enough signal), one next thing to test. Narrative not charts. Use trade-off framing: name the function the pattern serves and the cost it can carry. Ground the synthesis only in the supplied post-read data.${koDirective}`;
}

function userPrompt(postReads: PostRead[], meetingTypes: string[], primedIntentions: string[]): string {
  return `Per-meeting post-reads:
${JSON.stringify(postReads, null, 2)}

Meeting types in order:
${JSON.stringify(meetingTypes)}

Primed intentions in order:
${JSON.stringify(primedIntentions)}

Return only the structured Running Mirror JSON.`;
}

function extractOutputText(payload: unknown): string {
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
