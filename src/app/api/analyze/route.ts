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
  } | null;

  const transcript = body?.transcript ?? "";
  const focusPerson = body?.focusPerson?.trim() || "Suhwan";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(createMockAnalysis(transcript, focusPerson));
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
                text: systemPrompt(),
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(transcript, focusPerson),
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
          fallback: createMockAnalysis(transcript, focusPerson),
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

function systemPrompt() {
  return `You are MeetingMirror, a private meeting-coaching system for one named focus person.

Your job:
- Give direct, realistic advice to the focus person about collaboration style.
- Answer whether they seem easy to work with, whether they listen, their communication style, their impact on others, leadership signal, strongest asset, biggest risk, and one concrete improvement.
- Ground every claim in transcript evidence.
- Focus on the named person only. Do not generate full coaching reports for other participants.
- Be candid but not insulting. Avoid personality labels, scores, clinical language, and fixed traits.
- Prefer "in this meeting, you..." over "you are always...".
- Do not expose theory names to the user-facing fields unless needed in internalAnalysis.
- Produce only JSON matching the schema.`;
}

function userPrompt(transcript: string, focusPerson: string) {
  return `Focus person: ${focusPerson}

Inspiration:
This product is inspired by a LinkedIn post by David Lee asking for brutally realistic feedback: is this person easy to work with, do they listen, what is their communication style, what effect do they have on others, do they show leadership, what are their biggest strength and weakness, and how can they become a better teammate?

Analyze this meeting transcript for the focus person only. Return 3-6 important episodes involving the focus person or showing how others respond to them.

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
