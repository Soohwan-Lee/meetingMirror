import { NextResponse } from "next/server";
import {
  followUpReportSchema,
  type Experiment,
  type FollowUpReport,
} from "@/lib/meetingmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type FollowUpRequest = {
  chosenExperiment: Experiment;
  laterTranscript: string;
  focusPerson: string;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as FollowUpRequest | null;

  if (!body?.chosenExperiment || !body.laterTranscript) {
    return NextResponse.json(
      { error: "Missing chosenExperiment or laterTranscript" },
      { status: 400 },
    );
  }

  const { chosenExperiment, laterTranscript, focusPerson } = body;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(mockFollowUp(chosenExperiment, laterTranscript));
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
          { role: "system", content: [{ type: "input_text", text: systemPrompt() }] },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt(chosenExperiment, laterTranscript, focusPerson),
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
          fallback: mockFollowUp(chosenExperiment, laterTranscript),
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
        fallback: mockFollowUp(chosenExperiment, laterTranscript),
      },
      { status: 502 },
    );
  }
}

function systemPrompt() {
  return `You are MeetingMirror. The focus person previously committed to trying a specific sentence in their next meeting. They have now provided a later transcript. Determine whether the committed sentence (or a close paraphrase) appeared.

Produce:
- appeared: boolean. True if the experiment sentence or a clear paraphrase showed up.
- evidenceQuotes: 0–3 short quotes from the later transcript supporting the answer.
- reflectionPrompt: one question that helps the focus person notice what happened (e.g., "What changed in the room when you asked that?" or "What made it hard to land that sentence today?").
- portraitDelta:
  - addToStrengths: 0–2 evidence bullets if the experiment landed and produced a visible effect; evidenceMomentIds may be empty arrays since these are post-original-meeting observations.
  - addToBlindSpots: 0–2 evidence bullets if a related pattern persisted; same rule on empty evidenceMomentIds.
  - note: one sentence narrating the delta.

Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
}

function userPrompt(
  chosenExperiment: Experiment,
  laterTranscript: string,
  focusPerson: string,
) {
  return `Focus person: ${focusPerson}

Committed experiment sentence:
"${chosenExperiment.sentence}"

Expected dyadic shift:
${chosenExperiment.expectedDyadicShift}

Later transcript:
${laterTranscript}

Report whether the experiment sentence appeared and produce the schema.`;
}

function mockFollowUp(
  chosenExperiment: Experiment,
  laterTranscript: string,
): FollowUpReport {
  const sentenceLower = chosenExperiment.sentence.toLowerCase();
  const transcriptLower = laterTranscript.toLowerCase();
  const keywords = sentenceLower
    .split(/[\s,.!?;:"'()]+/)
    .filter((word) => word.length >= 5)
    .slice(0, 6);
  const matchedKeywords = keywords.filter((word) => transcriptLower.includes(word));
  const appeared = matchedKeywords.length >= Math.max(2, Math.ceil(keywords.length / 2));

  const transcriptLines = laterTranscript.split("\n").map((line) => line.trim()).filter(Boolean);
  const evidenceQuotes = transcriptLines
    .filter((line) =>
      matchedKeywords.some((word) => line.toLowerCase().includes(word)),
    )
    .slice(0, 2);

  return {
    appeared,
    evidenceQuotes,
    reflectionPrompt: appeared
      ? `What changed in the room when you said "${chosenExperiment.sentence.slice(0, 80)}"?`
      : `What made it hard to land "${chosenExperiment.sentence.slice(0, 80)}" this time?`,
    portraitDelta: {
      addToStrengths: appeared
        ? [
            {
              text: "Followed through on the committed experiment sentence in a later meeting.",
              evidenceMomentIds: [],
            },
          ]
        : [],
      addToBlindSpots: appeared
        ? []
        : [
            {
              text: "Committed experiment did not surface in the next meeting — worth noticing what the friction was.",
              evidenceMomentIds: [],
            },
          ],
      note: appeared
        ? "The sentence landed in the next meeting; small move, real follow-through."
        : "The sentence did not land in the next meeting; treat that as data, not failure.",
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
