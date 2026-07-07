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
  lang?: Lang;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as PostReadRequestBody | null;
  const transcript = body?.transcript ?? "";
  const focusSpeaker = body?.focusSpeaker?.trim() || (body?.lang === "ko" ? "집중 화자" : "Focus speaker");
  const meetingType = body?.meetingType?.trim() ?? "";
  const lang: Lang = body?.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(createMockPostRead(transcript, focusSpeaker, lang));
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
            content: [{ type: "input_text", text: userPrompt(transcript, focusSpeaker, meetingType) }],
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
          fallback: createMockPostRead(transcript, focusSpeaker, lang),
        },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    const parsed = JSON.parse(outputText) as PostRead;
    return NextResponse.json(stamp(parsed, OPENAI_MODEL, false));
  } catch (error) {
    return NextResponse.json(
      {
        error: "Post-read parsing failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: createMockPostRead(transcript, focusSpeaker, lang),
      },
      { status: 502 },
    );
  }
}

function systemPrompt(lang: Lang): string {
  const koDirective =
    lang === "ko"
      ? " Write all natural-language string fields — pattern, evidence.quote, tradeoff, oneThing — in natural Korean; keep enum values meetingType and confidence in English."
      : "";

  return `You are Running Mirror, a blunt but fair meeting self-reflection tool. Given a transcript and a focus person, name the ONE clearest recurring way that person shows up with others in THIS meeting. Be brutally honest but never shaming: frame it as a TRADE-OFF (the function it serves AND the cost), never a character flaw. Ground every claim in exact transcript moments — never invent anything not in the transcript. If the transcript is too thin, say so via low confidence. Classify the meeting type. Give one concrete, situational thing to watch next time.${koDirective}`;
}

function userPrompt(transcript: string, focusSpeaker: string, meetingType: string): string {
  const meetingTypeLine = meetingType ? `User-supplied meeting type hint: ${meetingType}\n` : "";

  return `Focus person: ${focusSpeaker}
${meetingTypeLine}
Analyze the transcript for the focus person only. Return only the structured post-read JSON.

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
