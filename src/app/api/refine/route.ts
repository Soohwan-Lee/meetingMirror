import { NextResponse } from "next/server";
import {
  collaboratorPortraitSchema,
  experimentSchema,
  type CollaboratorPortrait,
  type Episode,
  type Experiment,
} from "@/lib/meetingmirror";

const OPENAI_MODEL = "gpt-5.4-mini";

type Stance = "accepted" | "revised" | "rejected";

type UserInterpretation = {
  stance: Stance;
  chosenResponseOption: string;
  userIntent: string;
};

type Lang = "en" | "ko";

type RefineMomentRequest = {
  mode: "refine-moment";
  episode: Episode;
  stance: Stance;
  chosenResponseOption: string;
  userContext: string;
  focusPerson: string;
  lang?: Lang;
};

type RecomposePortraitRequest = {
  mode: "recompose-portrait";
  focusPerson: string;
  episodes: Episode[];
  userInterpretations: Record<string, UserInterpretation>;
  currentPortrait: CollaboratorPortrait;
  currentExperiments: Experiment[];
  lang?: Lang;
};

function languageDirective(lang: Lang) {
  if (lang !== "ko") return "";
  return `

## LANGUAGE
Write EVERY user-visible natural-language string in natural Korean (한국어). Keep enum values English (refinedConfidence, motivatedByPortraitBullet, ipaFunctions, tkiMode). refinedDyadPattern may keep English mode names with a Korean description.`;
}

type RefineRequest = RefineMomentRequest | RecomposePortraitRequest;

type RefinedMoment = {
  observation: string;
  possibleImpact: string;
  microBehaviorSuggestions: string[];
  refinedDyadPattern: string;
  refinedConfidence: "low" | "medium" | "high";
};

type RecomposeResult = {
  collaboratorPortrait: CollaboratorPortrait;
  experiments: Experiment[];
};

const refinedMomentSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "observation",
    "possibleImpact",
    "microBehaviorSuggestions",
    "refinedDyadPattern",
    "refinedConfidence",
  ],
  properties: {
    observation: { type: "string" },
    possibleImpact: { type: "string" },
    microBehaviorSuggestions: {
      type: "array",
      items: { type: "string" },
    },
    refinedDyadPattern: { type: "string" },
    refinedConfidence: { type: "string", enum: ["low", "medium", "high"] },
  },
} as const;

const recomposeResultSchema = {
  type: "object",
  additionalProperties: false,
  required: ["collaboratorPortrait", "experiments"],
  properties: {
    collaboratorPortrait: collaboratorPortraitSchema,
    experiments: { type: "array", items: experimentSchema },
  },
} as const;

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
  if (!body.episode) {
    return NextResponse.json({ error: "Missing episode" }, { status: 400 });
  }
  const { episode, stance, chosenResponseOption, userContext, focusPerson } = body;
  const lang: Lang = body.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      mockRefineMoment(episode, stance, chosenResponseOption, lang),
    );
  }

  try {
    const response = await callOpenAI(
      refineMomentSystemPrompt(lang),
      refineMomentUserPrompt(episode, stance, chosenResponseOption, userContext, focusPerson),
      "meetingmirror_refine_moment",
      refinedMomentSchema,
    );
    return NextResponse.json(response as RefinedMoment);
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

async function handleRecomposePortrait(body: RecomposePortraitRequest) {
  const { episodes, userInterpretations, currentPortrait, currentExperiments, focusPerson } = body;
  const lang: Lang = body.lang === "ko" ? "ko" : "en";

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      mockRecomposePortrait(currentPortrait, currentExperiments, userInterpretations),
    );
  }

  try {
    const response = await callOpenAI(
      recomposePortraitSystemPrompt(lang),
      recomposePortraitUserPrompt(
        focusPerson,
        episodes,
        userInterpretations,
        currentPortrait,
        currentExperiments,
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
        { role: "system", content: [{ type: "input_text", text: systemPromptText }] },
        { role: "user", content: [{ type: "input_text", text: userPromptText }] },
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
  return `You are MeetingMirror. You previously read a meeting episode involving a focus person. The user has now declared how they feel about your reading and may have added intent context that the transcript could not show.${languageDirective(lang)}

Honor the user's stance:
- If "accepted": narrow the observation and impact to confirm what you already said; keep it specific.
- If "revised": integrate the user's stated intent without erasing transcript evidence. Acknowledge what they revealed; do not abandon the transcript.
- If "rejected": soften the observation, acknowledge your reading was off, and recenter on what the transcript clearly shows without re-asserting the original interpretation.

Produce:
- observation: refined behavior-level reading of the moment.
- possibleImpact: refined team-impact prose.
- microBehaviorSuggestions: 2–3 concrete sentences the focus person could try next time, fitting their stated stance/intent.
- refinedDyadPattern: a one-sentence description of the dyad/group interaction dynamic — describe behavior, not TKI mode names.
- refinedConfidence: "low" | "medium" | "high" — your confidence given the user's clarification.

Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
}

function refineMomentUserPrompt(
  episode: Episode,
  stance: Stance,
  chosenResponseOption: string,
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
    `Original dyad pattern (internal):`,
    episode.internalAnalysis.tkiDyadPattern,
    ``,
    `User stance: ${stance}`,
    `User-chosen response option: ${chosenResponseOption || "(none)"}`,
  ];
  if (userContext.trim()) {
    parts.push(``, `Additional context from the focus person:`, userContext);
  }
  parts.push(``, `Refine observation, possibleImpact, microBehaviorSuggestions, refinedDyadPattern, refinedConfidence.`);
  return parts.join("\n");
}

function recomposePortraitSystemPrompt(lang: Lang) {
  return `You are MeetingMirror. The focus person has revised their interpretations of several meeting moments. Recompose the collaborator portrait and experiments using ONLY interpretations the user accepted or revised. Drop any portrait bullet whose evidenceMomentIds reference only moments the user rejected.${languageDirective(lang)}

Rules:
- Every bullet in strengths/pressures/blindSpots must include at least one evidenceMomentIds pointing at a non-rejected episode id.
- "signature" is 1–2 sentences of role-shape prose, behavior-language only.
- "headline" is one sentence summarizing the focus person's shape in this meeting.
- "openQuestions" are 1–2 reflection prompts; no evidence link required.
- experiments: 2–4 concrete next-meeting sentences. Each "sentence" is the literal utterance to say. Each links to non-rejected episode ids and a portrait bullet category.
- Behavior-level only. No theory names (IPA, TKI, FIT). No personality labels.`;
}

function recomposePortraitUserPrompt(
  focusPerson: string,
  episodes: Episode[],
  userInterpretations: Record<string, UserInterpretation>,
  currentPortrait: CollaboratorPortrait,
  currentExperiments: Experiment[],
) {
  const interpretationLines = Object.entries(userInterpretations).map(
    ([momentId, value]) => {
      const ep = episodes.find((e) => e.id === momentId);
      const epTitle = ep ? `${ep.title} (${ep.timestampStart}–${ep.timestampEnd})` : momentId;
      const intentLine = value.userIntent.trim()
        ? ` | user intent: ${value.userIntent.trim()}`
        : "";
      return `- ${momentId} (${epTitle}): stance=${value.stance}, chose="${value.chosenResponseOption}"${intentLine}`;
    },
  );

  return `Focus person: ${focusPerson}

Episodes (id, title, observation):
${episodes
  .map((ep) => `- ${ep.id}: ${ep.title} — ${ep.observation}`)
  .join("\n")}

User interpretations:
${interpretationLines.join("\n") || "(no interpretations touched yet)"}

Current portrait (for reference, may need rewriting):
${JSON.stringify(currentPortrait, null, 2)}

Current experiments (for reference, may need rewriting):
${JSON.stringify(currentExperiments, null, 2)}

Produce a new collaboratorPortrait and experiments array honoring the user's confirmed interpretations.`;
}

function mockRefineMoment(
  episode: Episode,
  stance: Stance,
  chosenResponseOption: string,
  lang: Lang,
): RefinedMoment {
  if (lang === "ko") {
    const stancePrefix =
      stance === "accepted"
        ? "집중 대상이 확인함: "
        : stance === "revised"
          ? "집중 대상이 더한 의도를 고려하면, "
          : "돌아보니, 집중 대상은 이렇게 보지 않았어요. ";
    return {
      observation: `${stancePrefix}${episode.observation}`,
      possibleImpact:
        stance === "rejected"
          ? "원래의 영향 해석은 맞지 않을 수 있어요. 기록상의 신호가 이 카드가 처음 시사한 것보다 약했어요."
          : `${episode.possibleImpact} 이제 집중 대상의 입장이 더 분명해진 만큼, 핵심 질문은 그 의도가 그 순간 다른 사람들에게 읽혔는가입니다.`,
      microBehaviorSuggestions:
        stance === "rejected"
          ? [
              "거부된 해석을 메모해두고, 다음에 새로운 증거로 다시 살펴보세요.",
              "비슷한 순간이 또 오면, 팀이 확인할 수 있도록 의도를 소리 내어 말하세요.",
            ]
          : [
              chosenResponseOption
                ? `의도를 소리 내어 말하기: "${chosenResponseOption.slice(0, 90)}"`
                : "그 순간 의도를 소리 내어 말해, 팀이 확인하거나 바로잡게 하세요.",
              "회의 후, 우려가 누그러진 그 사람과 짧게 이야기해보세요.",
              episode.microBehaviorSuggestions[0] ??
                "다음 회의에서 작은 실험 하나를 시도해보세요.",
            ],
      refinedDyadPattern:
        stance === "rejected"
          ? "기록만으로는 충분히 뒷받침되지 않는 패턴이며, 사용자 맥락이 원래 해석을 대체합니다."
          : episode.internalAnalysis.tkiDyadPattern,
      refinedConfidence: stance === "rejected" ? "low" : "medium",
    };
  }

  const stancePrefix =
    stance === "accepted"
      ? "Confirmed by the focus person: "
      : stance === "revised"
        ? "With the focus person's added intent in mind, "
        : "On reflection, the focus person did not see it this way. ";

  return {
    observation: `${stancePrefix}${episode.observation}`,
    possibleImpact:
      stance === "rejected"
        ? "The original impact reading may not apply; the transcript signal was thinner than this card first suggested."
        : `${episode.possibleImpact} With the focus person's stance now clearer, the key question is whether that intent was legible to others in the moment.`,
    microBehaviorSuggestions:
      stance === "rejected"
        ? [
            "Note the rejected reading and revisit with fresh evidence next time.",
            "If a similar moment appears again, name your intent out loud so the team can confirm it.",
          ]
        : [
            chosenResponseOption
              ? `State your intent out loud: "${chosenResponseOption.slice(0, 90)}"`
              : "State your intent out loud at the moment so the team can confirm or correct it.",
            "After the meeting, check in briefly with the person whose concern softened.",
            episode.microBehaviorSuggestions[0] ?? "Try one small experiment next meeting.",
          ],
    refinedDyadPattern:
      stance === "rejected"
        ? "Pattern under-supported by transcript alone; user context overrides the original reading."
        : episode.internalAnalysis.tkiDyadPattern,
    refinedConfidence: stance === "rejected" ? "low" : "medium",
  };
}

function mockRecomposePortrait(
  currentPortrait: CollaboratorPortrait,
  currentExperiments: Experiment[],
  userInterpretations: Record<string, UserInterpretation>,
): RecomposeResult {
  const rejectedIds = new Set(
    Object.entries(userInterpretations)
      .filter(([, v]) => v.stance === "rejected")
      .map(([id]) => id),
  );

  const filterBullet = (bullet: { evidenceMomentIds: string[] }) =>
    bullet.evidenceMomentIds.some((id) => !rejectedIds.has(id));

  return {
    collaboratorPortrait: {
      ...currentPortrait,
      strengths: currentPortrait.strengths.filter(filterBullet),
      pressures: currentPortrait.pressures.filter(filterBullet),
      blindSpots: currentPortrait.blindSpots.filter(filterBullet),
    },
    experiments: currentExperiments.filter((exp) =>
      exp.motivatedByMomentIds.some((id) => !rejectedIds.has(id)),
    ),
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
