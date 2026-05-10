import { NextResponse } from "next/server";
import type { Episode } from "@/lib/meetingmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type RefineRequest = {
  episode: Episode;
  userResponse: string;
  userContext: string;
  focusPerson: string;
};

type RefinedEpisode = Pick<
  Episode,
  "observation" | "possibleImpact" | "microBehaviorSuggestions"
>;

const refinedSchema = {
  type: "object",
  additionalProperties: false,
  required: ["observation", "possibleImpact", "microBehaviorSuggestions"],
  properties: {
    observation: { type: "string" },
    possibleImpact: { type: "string" },
    microBehaviorSuggestions: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RefineRequest | null;

  if (!body?.episode) {
    return NextResponse.json({ error: "Missing episode" }, { status: 400 });
  }

  const { episode, userResponse, userContext, focusPerson } = body;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(mockRefinement(episode, userResponse));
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
            content: [{ type: "input_text", text: systemPrompt() }],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(episode, userResponse, userContext, focusPerson),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "meetingmirror_refinement",
            strict: true,
            schema: refinedSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: "OpenAI refinement failed", detail: error },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new Error("No structured output text returned");
    }

    return NextResponse.json(JSON.parse(outputText) as RefinedEpisode);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Refinement failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}

function systemPrompt() {
  return `You are MeetingMirror. You previously observed a meeting episode and generated an observation and team impact assessment. The focus person has now responded with their actual intention or added missing context that the transcript could not capture.

Your job:
- Revise the observation and possible team impact to reflect the focus person's clarification. Acknowledge what they said without dismissing the original transcript evidence.
- Generate 2–3 revised micro-behavior suggestions that fit the focus person's actual intent.
- Keep all feedback behavior-level and meeting-specific. Do not use theory names (IPA, TKI) or personality labels.
- Do not contradict clear transcript evidence, but do integrate the stated context.
- Produce only JSON matching the schema.`;
}

function userPrompt(
  episode: Episode,
  userResponse: string,
  userContext: string,
  focusPerson: string,
) {
  const parts = [
    `Focus person: ${focusPerson}`,
    ``,
    `Episode: ${episode.title} (${episode.timestampStart}–${episode.timestampEnd})`,
    ``,
    `Transcript excerpt:`,
    episode.excerpt,
    ``,
    `Original observation:`,
    episode.observation,
    ``,
    `Original team impact:`,
    episode.possibleImpact,
    ``,
    `Focus person's response to "Was the AI reading right?":`,
    userResponse || "(no response selected)",
  ];

  if (userContext.trim()) {
    parts.push(``, `Additional context from focus person:`, userContext);
  }

  parts.push(
    ``,
    `Revise the observation, possible team impact, and micro-behavior suggestions based on this context.`,
  );

  return parts.join("\n");
}

function mockRefinement(episode: Episode, userResponse: string): RefinedEpisode {
  const acknowledged = userResponse
    ? `The focus person indicated: "${userResponse}". `
    : "";

  return {
    observation:
      `${acknowledged}${episode.observation} Given this context, the pattern may reflect a deliberate choice rather than an unexamined habit.`,
    possibleImpact:
      `${episode.possibleImpact} With the focus person's intent now clearer, the key question is whether that intent was legible to others in the moment.`,
    microBehaviorSuggestions: [
      "State your intent out loud before moving forward: 'I want to keep pace, so let me flag this as a risk we'll return to.'",
      "After the meeting, check in briefly with the person who raised the concern.",
      episode.microBehaviorSuggestions[0] ?? "Try one small experiment in the next meeting.",
    ],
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
