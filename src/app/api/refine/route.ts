import { NextResponse } from "next/server";
import {
  collaboratorPortraitSchema,
  triggerSchema,
  type CollaboratorPortrait,
  type Moment,
  type MomentStance,
  type NextMoveTrigger,
} from "@/lib/meetingmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type ActiveStance = Exclude<MomentStance, "unset">;
type Lang = "en" | "ko";

type UserInterpretation = {
  stance: ActiveStance;
  intent: string;
  context: string;
};

type RefineMomentRequest = {
  mode: "refine-moment";
  moment: Moment;
  stance: ActiveStance;
  chosenIntent: string;
  userContext: string;
  focusPerson: string;
  lang?: Lang;
};

type RecomposePortraitRequest = {
  mode: "recompose-portrait";
  focusPerson: string;
  moments: Moment[];
  userInterpretations: Record<string, UserInterpretation>;
  currentPortrait: CollaboratorPortrait;
  currentTriggers: NextMoveTrigger[];
  lang?: Lang;
};

type RefineRequest = RefineMomentRequest | RecomposePortraitRequest;

type RefinedMoment = {
  observation: string;
  otherSpeakerShift: string;
  refinedDyadPattern: string;
  refinedConfidence: "low" | "medium" | "high";
};

type RecomposeResult = {
  collaboratorPortrait: CollaboratorPortrait;
  triggers: NextMoveTrigger[];
};

const refinedMomentSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "observation",
    "otherSpeakerShift",
    "refinedDyadPattern",
    "refinedConfidence",
  ],
  properties: {
    observation: { type: "string" },
    otherSpeakerShift: { type: "string" },
    refinedDyadPattern: { type: "string" },
    refinedConfidence: { type: "string", enum: ["low", "medium", "high"] },
  },
} as const;

const recomposeResultSchema = {
  type: "object",
  additionalProperties: false,
  required: ["collaboratorPortrait", "triggers"],
  properties: {
    collaboratorPortrait: collaboratorPortraitSchema,
    triggers: { type: "array", items: triggerSchema },
  },
} as const;

function languageDirective(lang: Lang) {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY user-visible natural-language string in natural Korean (한국어). Keep enum values English (refinedConfidence, motivatedByPortraitBullet). refinedDyadPattern may keep English mode tags with a Korean description.`;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RefineRequest | null;

  if (!body || !body.mode) {
    return NextResponse.json({ error: "Missing mode" }, { status: 400 });
  }

  if (body.mode === "refine-moment") {
    return handleRefineMoment(body);
  }
  if (body.mode === "recompose-portrait") {
    return handleRecomposePortrait(body);
  }
  return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
}

async function handleRefineMoment(body: RefineMomentRequest) {
  if (!body.moment) {
    return NextResponse.json({ error: "Missing moment" }, { status: 400 });
  }
  const { moment, stance, chosenIntent, userContext, focusPerson } = body;
  const lang: Lang = body.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      mockRefineMoment(moment, stance, chosenIntent, userContext, lang),
    );
  }

  try {
    const response = await callOpenAI(
      refineMomentSystemPrompt(lang),
      refineMomentUserPrompt(
        moment,
        stance,
        chosenIntent,
        userContext,
        focusPerson,
      ),
      "meetingmirror_refine_moment",
      refinedMomentSchema,
    );
    return NextResponse.json(response as RefinedMoment);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Refinement failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: mockRefineMoment(
          moment,
          stance,
          chosenIntent,
          userContext,
          lang,
        ),
      },
      { status: 502 },
    );
  }
}

async function handleRecomposePortrait(body: RecomposePortraitRequest) {
  const {
    moments,
    userInterpretations,
    currentPortrait,
    currentTriggers,
    focusPerson,
  } = body;
  const lang: Lang = body.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      mockRecomposePortrait(
        currentPortrait,
        currentTriggers,
        userInterpretations,
        lang,
      ),
    );
  }

  try {
    const response = await callOpenAI(
      recomposePortraitSystemPrompt(lang),
      recomposePortraitUserPrompt(
        focusPerson,
        moments,
        userInterpretations,
        currentPortrait,
        currentTriggers,
      ),
      "meetingmirror_recompose_portrait",
      recomposeResultSchema,
    );
    return NextResponse.json(response as RecomposeResult);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Recompose failed",
        detail: error instanceof Error ? error.message : "Unknown error",
        fallback: mockRecomposePortrait(
          currentPortrait,
          currentTriggers,
          userInterpretations,
          lang,
        ),
      },
      { status: 502 },
    );
  }
}

async function callOpenAI(
  systemPromptText: string,
  userPromptText: string,
  schemaName: string,
  schema: unknown,
): Promise<unknown> {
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
          content: [{ type: "input_text", text: systemPromptText }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: userPromptText }],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: schemaName,
          strict: true,
          schema,
        },
      },
    }),
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI call failed: ${error}`);
  }
  const payload = await response.json();
  const outputText = extractOutputText(payload);
  if (!outputText) throw new Error("No structured output text returned");
  return JSON.parse(outputText);
}

function refineMomentSystemPrompt(lang: Lang) {
  return `You are MeetingMirror. The user has reviewed a specific moment on the meeting timeline and declared how it compares to their own memory/intent.${languageDirective(lang)}

Honor Accountable Evidence Negotiation across the three stances (Anti-Collusion Guard):
- "confirmed": The user recognizes the blind spot. Sharpen the observation around what happened in the turns and keep the other speaker's visible shift concrete.
- "intent-gap": The user states a different internal intent ("I meant X, not Y"). Hold BOTH side-by-side: honor their disclosed intent without erasing what the transcript shows the other speaker heard/did. Frame the gap constructively.
- "contested": The user rejects the reading AND supplied a grounded off-transcript counter-rationale. Soften the conclusion while keeping an accountable audit record: preserve what is literally observable in the verbatim turns side-by-side with the user's stated counter-context instead of sycophantically endorsing an ungrounded dismissal.

Produce:
- observation: refined 1–2 sentence behavior-level reading integrating the user's stance.
- otherSpeakerShift: refined 1 sentence noting the teammate's shift or ambiguity.
- refinedDyadPattern: one sentence capturing the dyad pattern cleanly (no theory acronyms).
- refinedConfidence: "low" | "medium" | "high".

Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.

Plain everyday tone:
- Keep sentences short, warm, and conversational (in Korean: friendly 해요체 around 50 characters per sentence; avoid stiff report endings like ~함/~됨/~식별됨 or formal ~습니다).
- In English, write in plain everyday 2nd-person present tense and spell out technical abbreviations unless quoting verbatim.
- Avoid internal jargon ("블라인드 회상", "핀", "패킷", "인식 분기", "허위 합의", "구간", "턴", "폴백", "보류 감사 기록", "감사 기록", "자화상", "blind recall", "pin", "packet", "audit trail", "portrait", "turn"). Use everyday words ("내가 다르게 본 부분" / "Where I disagreed", "이번 회의 속 나" / "You in this meeting", "순간" / "moment", "발언" / "remark") instead.`;
}

function refineMomentUserPrompt(
  moment: Moment,
  stance: ActiveStance,
  chosenIntent: string,
  userContext: string,
  focusPerson: string,
) {
  const parts = [
    `Focus person: ${focusPerson}`,
    ``,
    `Moment: ${moment.title} (${moment.timestampStart}–${moment.timestampEnd}, turns: ${moment.turnIds.join(", ")})`,
    ``,
    `Original observation:`,
    moment.observation,
    ``,
    `Other speaker shift:`,
    moment.otherSpeakerShift,
    ``,
    `Internal dyad pattern:`,
    moment.internalAnalysis.tkiDyadPattern,
    ``,
    `User stance: ${stance}`,
    `User chosen starter intent: ${chosenIntent || "(none)"}`,
  ];
  if (userContext.trim()) {
    parts.push(``, `Additional intent/context written by user:`, userContext.trim());
  }
  parts.push(
    ``,
    `Return refined observation, otherSpeakerShift, refinedDyadPattern, refinedConfidence.`,
  );
  return parts.join("\n");
}

function recomposePortraitSystemPrompt(lang: Lang) {
  return `You are MeetingMirror. The focus person has annotated several meeting moments. Recompose their Collaborator Portrait and Next-Move Triggers using ONLY moments marked "confirmed" or "intent-gap" (plus untouched moments only if still valid, while dropping any bullet whose only evidence moments were marked "contested").${languageDirective(lang)}

Rules:
- For "intent-gap" moments, weave the user's stated intent alongside the transcript effect ("While intending X, in the room it landed as Y").
- Every bullet in strengths/pressures/blindSpots MUST include at least one non-contested evidenceMomentIds entry.
- "triggers": 2–4 concrete If–Then triggers ("whenCue" + "thenMove" + "expectedShift") anchored to confirmed/intent-gap moments.
- Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.
- Plain everyday tone: keep user-visible strings short, warm, and conversational (Korean: natural 해요체 around 50 characters per sentence without stiff report endings ~함/~됨 or formal ~습니다; English: plain everyday 2nd-person present tense without unexplained abbreviations). Never use internal jargon ("자화상", "감사 기록", "블라인드", "턴", "구간", "portrait", "audit trail", "turn").`;
}

function recomposePortraitUserPrompt(
  focusPerson: string,
  moments: Moment[],
  userInterpretations: Record<string, UserInterpretation>,
  currentPortrait: CollaboratorPortrait,
  currentTriggers: NextMoveTrigger[],
) {
  const interpretationLines = Object.entries(userInterpretations).map(
    ([momentId, value]) => {
      const m = moments.find((item) => item.id === momentId);
      const label = m
        ? `${m.title} (${m.timestampStart}–${m.timestampEnd})`
        : momentId;
      const note = [value.intent.trim(), value.context.trim()]
        .filter(Boolean)
        .join(" / ");
      return `- ${momentId} (${label}): stance=${value.stance}${note ? ` | user note: ${note}` : ""}`;
    },
  );

  return `Focus person: ${focusPerson}

Moments:
${moments.map((m) => `- ${m.id}: ${m.title} — ${m.observation}`).join("\n")}

User interpretations:
${interpretationLines.join("\n") || "(none yet)"}

Current portrait:
${JSON.stringify(currentPortrait, null, 2)}

Current triggers:
${JSON.stringify(currentTriggers, null, 2)}

Produce the updated collaboratorPortrait and triggers array.`;
}

function mockRefineMoment(
  moment: Moment,
  stance: ActiveStance,
  chosenIntent: string,
  userContext: string,
  lang: Lang,
): RefinedMoment {
  const intentSummary = [chosenIntent.trim(), userContext.trim()]
    .filter(Boolean)
    .join(" — ");

  if (lang === "ko") {
    if (stance === "confirmed") {
      return {
        observation: intentSummary
          ? `${moment.observation} 그때 '${intentSummary}' 쪽으로 움직였다는 점도 직접 짚어 주셨어요.`
          : `${moment.observation} 이 순간을 직접 확인해 주셔서, 다음 회의를 준비할 뚜렷한 기준이 생겼어요.`,
        otherSpeakerShift: moment.otherSpeakerShift,
        refinedDyadPattern: `${moment.internalAnalysis.tkiDyadPattern} (직접 확인했어요)`,
        refinedConfidence: "high",
      };
    }
    if (stance === "intent-gap") {
      const intentText =
        intentSummary || "회의 흐름을 실용적으로 이어 가려는 마음";
      return {
        observation: `속으로는 '${intentText}'에 가까웠지만, 실제 대화에서는 다르게 전해졌어요. ${moment.observation}`,
        otherSpeakerShift: `${moment.otherSpeakerShift} 내 마음속 의도와 상대가 들은 신호 사이에 틈이 생겼어요.`,
        refinedDyadPattern:
          "의도와 전달의 어긋남: 실용적으로 넘기려던 뜻이 상대에게는 이야기가 끝난 신호로 들렸어요.",
        refinedConfidence: "high",
      };
    }
    return {
      observation: intentSummary
        ? `적어 주신 이유('${intentSummary}')와 함께 '내가 다르게 본 부분'에 따로 남겨 둘게요. 실제 대화 기록은 그대로 두었어요.`
        : "적어 주신 맥락을 확인하기 전까지는 '내가 다르게 본 부분'에 따로 남겨 둘게요. 실제 대화 기록은 그대로 두었어요.",
      otherSpeakerShift:
        "적어 주신 이유를 함께 남겨 두어서, 당시 짧은 대답이 진짜 동의였는지 따로 살펴볼 수 있어요.",
      refinedDyadPattern:
        "다르게 본 부분으로 따로 남김: 한쪽 해석으로 단정하지 않고 대화 기록과 이유를 나란히 두었어요.",
      refinedConfidence: "low",
    };
  }

  if (stance === "confirmed") {
    return {
      observation: intentSummary
        ? `${moment.observation} You also noted this yourself ("${intentSummary}"), making it a clear focus for next time.`
        : `${moment.observation} You confirmed this matched what happened in the room.`,
      otherSpeakerShift: moment.otherSpeakerShift,
      refinedDyadPattern: `${moment.internalAnalysis.tkiDyadPattern} (confirmed)`,
      refinedConfidence: "high",
    };
  }
  if (stance === "intent-gap") {
    const intentText =
      intentSummary || "a wish to keep the meeting moving";
    return {
      observation: `While you meant "${intentText}", what came across in the room sounded different: ${moment.observation}`,
      otherSpeakerShift: `${moment.otherSpeakerShift} There was a gap between what you meant and what teammates heard.`,
      refinedDyadPattern:
        "Intent-impact gap: practical intent sounded like closing the discussion.",
      refinedConfidence: "high",
    };
  }
  return {
    observation: intentSummary
      ? `Saved under "Where I disagreed," with your reason ("${intentSummary}"). The actual conversation stays as it was.`
      : `Saved under "Where I disagreed" until we look at the missing context alongside what was actually said.`,
    otherSpeakerShift:
      "Your side of the story is saved alongside the teammates' brief replies.",
    refinedDyadPattern:
      "Contested with reason: saved separately rather than forcing one reading.",
    refinedConfidence: "low",
  };
}

function mockRecomposePortrait(
  currentPortrait: CollaboratorPortrait,
  currentTriggers: NextMoveTrigger[],
  userInterpretations: Record<string, UserInterpretation>,
  lang: Lang,
): RecomposeResult {
  const contestedIds = new Set(
    Object.entries(userInterpretations)
      .filter(([, v]) => v.stance === "contested")
      .map(([id]) => id),
  );

  const intentNotes = Object.entries(userInterpretations)
    .filter(([, v]) => v.stance === "intent-gap")
    .map(([, v]) => [v.intent.trim(), v.context.trim()].filter(Boolean).join(" / "))
    .filter(Boolean);

  const filterBullet = (bullet: { evidenceMomentIds: string[] }) =>
    bullet.evidenceMomentIds.length === 0 ||
    bullet.evidenceMomentIds.some((id) => !contestedIds.has(id));

  const nextPressures = currentPortrait.pressures.filter(filterBullet);
  if (intentNotes.length > 0 && nextPressures.length > 0) {
    const noteSnippet = intentNotes[0].slice(0, 70);
    nextPressures[0] = {
      ...nextPressures[0],
      text:
        lang === "ko"
          ? `${nextPressures[0].text} (속으로는 '${noteSnippet}' 뜻이었지만, 그 말이 나오기 전에 다음 이야기로 넘어갔어요.)`
          : `${nextPressures[0].text} (You meant "${noteSnippet}", though the conversation moved on before teammates heard it.)`,
    };
  }

  const nextTriggers = currentTriggers.filter(
    (tr) =>
      tr.motivatedByMomentIds.length === 0 ||
      tr.motivatedByMomentIds.some((id) => !contestedIds.has(id)),
  );

  return {
    collaboratorPortrait: {
      ...currentPortrait,
      strengths: currentPortrait.strengths.filter(filterBullet),
      pressures: nextPressures,
      blindSpots: currentPortrait.blindSpots.filter(filterBullet),
    },
    triggers: nextTriggers.length > 0 ? nextTriggers : currentTriggers.slice(0, 1),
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
