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

Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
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
- Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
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
          ? `${moment.observation} 본인도 당시 '${intentSummary}' 쪽으로 움직였음을 확인했고, 기록상으로도 그 지점이 분명히 드러납니다.`
          : `${moment.observation} 당신 스스로도 이 순간의 맹점을 직접 확인해, 다음 회의에서 다룰 확실한 근거가 되었습니다.`,
        otherSpeakerShift: moment.otherSpeakerShift,
        refinedDyadPattern: `${moment.internalAnalysis.tkiDyadPattern} (사용자 확인됨)`,
        refinedConfidence: "high",
      };
    }
    if (stance === "intent-gap") {
      const intentText =
        intentSummary || "회의 흐름을 실용적으로 유지하려는 의도";
      return {
        observation: `당신의 의도는 '${intentText}'에 가까웠지만, 기록상 전달된 방식은 다르게 읽혔습니다: ${moment.observation}`,
        otherSpeakerShift: `${moment.otherSpeakerShift} 즉, 속마음의 의도와 달리 상대에게 비친 신호 사이에 간극이 생겼어요.`,
        refinedDyadPattern:
          "의도–영향 간극: 발화자의 실무적 의도가 대화 전환 속도에 가려 상대에게는 논의 종료로 수신됨.",
        refinedConfidence: "high",
      };
    }
    return {
      observation: intentSummary
        ? `제기하신 반론 근거('${intentSummary}')를 보류 감사 기록에 함께 남겼습니다. 단, 원문 대화 흐름 자체는 그대로 보존되며 후속 회의에서 맥락 차이를 확인할 수 있습니다.`
        : "사전 맥락 근거를 확인하기 전까지는 확정 신호에서 내려 감사 보류 상태로 둡니다.",
      otherSpeakerShift:
        "반론 근거가 함께 기록되었으므로, 텍스트상 짧은 수긍이 합의였는지 사전 맥락이었는지 다음 회의에서 열려 있습니다.",
      refinedDyadPattern:
        "반론 보류 감사(Anti-Collusion): 해석은 유보하되 원문 근거와 대안 맥락을 나란히 보존함.",
      refinedConfidence: "low",
    };
  }

  if (stance === "confirmed") {
    return {
      observation: intentSummary
        ? `${moment.observation} You also recognized this dynamic ('${intentSummary}'), locking it in as a clear focus point.`
        : `${moment.observation} Confirmed directly against your own memory of the exchange.`,
      otherSpeakerShift: moment.otherSpeakerShift,
      refinedDyadPattern: `${moment.internalAnalysis.tkiDyadPattern} (user confirmed)`,
      refinedConfidence: "high",
    };
  }
  if (stance === "intent-gap") {
    const intentText =
      intentSummary || "a practical desire to keep the meeting moving";
    return {
      observation: `While your intent was '${intentText}', what landed audibly in the turns diverged: ${moment.observation}`,
      otherSpeakerShift: `${moment.otherSpeakerShift} The gap sits between what you meant silently and what the room heard.`,
      refinedDyadPattern:
        "Intent–impact gap: pragmatic internal intent was read by teammates as closing the thread.",
      refinedConfidence: "high",
    };
  }
  return {
    observation: intentSummary
      ? `Counter-rationale logged in audit trail ('${intentSummary}'). The claim is set aside from synthesis while preserving the literal verbatim exchange side-by-side.`
      : "Placed in counter-read audit trail until off-transcript context is reviewed alongside the literal exchange.",
    otherSpeakerShift:
      "Your counter-context is preserved verbatim alongside teammates' brief visible replies.",
    refinedDyadPattern:
      "Contested with counter-read (Anti-Collusion): held in audit trail rather than silently erased.",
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
          ? `${nextPressures[0].text} (당신의 의도 '${noteSnippet}'이 상대에겐 전달되기 전 다음 턴으로 넘어갔어요.)`
          : `${nextPressures[0].text} (Your intent—'${noteSnippet}'—was not audible to teammates before the turn shifted.)`,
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
