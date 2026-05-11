// IPA (Interaction Process Analysis) — 8 categories
export type IpaFunction =
  | "agreement"
  | "tension-relief"
  | "proposal"
  | "opinion"
  | "information"
  | "objection"
  | "question"
  | "silence";

// TKI (Thomas-Kilmann Conflict Mode Instrument) — 5 modes + mixed
export type TkiMode =
  | "competing"
  | "collaborating"
  | "compromising"
  | "avoiding"
  | "accommodating"
  | "mixed";

export type Episode = {
  id: string;
  timestampStart: string;
  timestampEnd: string;
  title: string;
  participants: string[];
  excerpt: string;
  observation: string;
  possibleImpact: string;
  reflectionQuestion: string;
  responseOptions: string[];
  microBehaviorSuggestions: string[];
  internalAnalysis: {
    ipaFunctions: IpaFunction[];
    tkiMode: TkiMode;
    tkiDyadPattern: string;
    confidence: "low" | "medium" | "high";
  };
};

export type PersonalAdvice = {
  headline: string;
  easyToWorkWith: string;
  listening: string;
  communicationStyle: string;
  impactOnOthers: string;
  leadershipSignal: string;
  strongestAsset: string;
  biggestRisk: string;
  oneThingToTry: string;
};

export type EvidenceBullet = {
  text: string;
  evidenceMomentIds: string[];
};

export type PortraitBulletCategory =
  | "signature"
  | "strengths"
  | "pressures"
  | "blindSpots";

export type CollaboratorPortrait = {
  headline: string;
  signature: string;
  strengths: EvidenceBullet[];
  pressures: EvidenceBullet[];
  blindSpots: EvidenceBullet[];
  openQuestions: string[];
};

export type Experiment = {
  id: string;
  sentence: string;
  motivatedByMomentIds: string[];
  motivatedByPortraitBullet: PortraitBulletCategory;
  expectedDyadicShift: string;
};

export type FollowUpReport = {
  appeared: boolean;
  evidenceQuotes: string[];
  reflectionPrompt: string;
  portraitDelta: {
    addToStrengths: EvidenceBullet[];
    addToBlindSpots: EvidenceBullet[];
    note: string;
  };
};

export type AnalysisResult = {
  meetingTitle: string;
  focusPerson: string;
  inspiredBy: string;
  summary: string;
  personalAdvice: PersonalAdvice;
  collaboratorPortrait: CollaboratorPortrait;
  experiments: Experiment[];
  episodes: Episode[];
  teamPattern: {
    strength: string;
    risk: string;
    experiment: string;
  };
  modelUsed: string;
  usedMock: boolean;
};

export const sampleTranscript = `[18:02] Suhwan: I think we should go with option A. We can build the prototype quickly and start the pilot next week.

[18:18] Jisu: A is fast, but if we do not validate the reflection prompts before the user study, the results may be hard to interpret.

[18:31] Suhwan: We can adjust that during the pilot. Right now, choosing a direction is more important.

[18:44] Minjun: How much time would the prompt validation take?

[18:52] Jisu: I think we need to run it on two or three dummy transcripts first.

[19:03] Suhwan: I hear that, but we need to decide this week. Let's move forward with A as the main direction.

[19:12] Hyunah: Yes, that sounds okay.

[25:40] Minjun: I still think option B has some value, especially if we want cleaner study data.

[25:54] Suhwan: B has a timeline problem. If we wait, we lose the chance to start the pilot next week.

[26:09] Minjun: Right, that makes sense. Then A is probably better.

[32:05] Hyunah: I was wondering if...

[32:07] Suhwan: Before we go there, let me summarize the decision.

[39:20] Suhwan: So we are aligned on option A.

[39:26] Jisu: I still have some concern about recruitment bias.

[39:34] Suhwan: Let's handle that during the pilot setup.

[39:41] Minjun: Okay.

[39:45] Hyunah: Okay.`;

const ipaFunctionEnum = [
  "agreement",
  "tension-relief",
  "proposal",
  "opinion",
  "information",
  "objection",
  "question",
  "silence",
] as const;

const tkiModeEnum = [
  "competing",
  "collaborating",
  "compromising",
  "avoiding",
  "accommodating",
  "mixed",
] as const;

const evidenceBulletSchema = {
  type: "object",
  additionalProperties: false,
  required: ["text", "evidenceMomentIds"],
  properties: {
    text: { type: "string" },
    evidenceMomentIds: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

const portraitBulletCategoryEnum = [
  "signature",
  "strengths",
  "pressures",
  "blindSpots",
] as const;

export const collaboratorPortraitSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "headline",
    "signature",
    "strengths",
    "pressures",
    "blindSpots",
    "openQuestions",
  ],
  properties: {
    headline: { type: "string" },
    signature: { type: "string" },
    strengths: { type: "array", items: evidenceBulletSchema },
    pressures: { type: "array", items: evidenceBulletSchema },
    blindSpots: { type: "array", items: evidenceBulletSchema },
    openQuestions: { type: "array", items: { type: "string" } },
  },
} as const;

export const experimentSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "id",
    "sentence",
    "motivatedByMomentIds",
    "motivatedByPortraitBullet",
    "expectedDyadicShift",
  ],
  properties: {
    id: { type: "string" },
    sentence: { type: "string" },
    motivatedByMomentIds: {
      type: "array",
      items: { type: "string" },
    },
    motivatedByPortraitBullet: {
      type: "string",
      enum: [...portraitBulletCategoryEnum],
    },
    expectedDyadicShift: { type: "string" },
  },
} as const;

export const analysisJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "meetingTitle",
    "focusPerson",
    "inspiredBy",
    "summary",
    "personalAdvice",
    "collaboratorPortrait",
    "experiments",
    "episodes",
    "teamPattern",
    "modelUsed",
    "usedMock",
  ],
  properties: {
    meetingTitle: { type: "string" },
    focusPerson: { type: "string" },
    inspiredBy: { type: "string" },
    summary: { type: "string" },
    personalAdvice: {
      type: "object",
      additionalProperties: false,
      required: [
        "headline",
        "easyToWorkWith",
        "listening",
        "communicationStyle",
        "impactOnOthers",
        "leadershipSignal",
        "strongestAsset",
        "biggestRisk",
        "oneThingToTry",
      ],
      properties: {
        headline: { type: "string" },
        easyToWorkWith: { type: "string" },
        listening: { type: "string" },
        communicationStyle: { type: "string" },
        impactOnOthers: { type: "string" },
        leadershipSignal: { type: "string" },
        strongestAsset: { type: "string" },
        biggestRisk: { type: "string" },
        oneThingToTry: { type: "string" },
      },
    },
    collaboratorPortrait: collaboratorPortraitSchema,
    experiments: {
      type: "array",
      items: experimentSchema,
    },
    episodes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "timestampStart",
          "timestampEnd",
          "title",
          "participants",
          "excerpt",
          "observation",
          "possibleImpact",
          "reflectionQuestion",
          "responseOptions",
          "microBehaviorSuggestions",
          "internalAnalysis",
        ],
        properties: {
          id: { type: "string" },
          timestampStart: { type: "string" },
          timestampEnd: { type: "string" },
          title: { type: "string" },
          participants: {
            type: "array",
            items: { type: "string" },
          },
          excerpt: { type: "string" },
          observation: { type: "string" },
          possibleImpact: { type: "string" },
          reflectionQuestion: { type: "string" },
          responseOptions: {
            type: "array",
            items: { type: "string" },
          },
          microBehaviorSuggestions: {
            type: "array",
            items: { type: "string" },
          },
          internalAnalysis: {
            type: "object",
            additionalProperties: false,
            required: [
              "ipaFunctions",
              "tkiMode",
              "tkiDyadPattern",
              "confidence",
            ],
            properties: {
              ipaFunctions: {
                type: "array",
                items: {
                  type: "string",
                  enum: [...ipaFunctionEnum],
                },
              },
              tkiMode: {
                type: "string",
                enum: [...tkiModeEnum],
              },
              tkiDyadPattern: { type: "string" },
              confidence: {
                type: "string",
                enum: ["low", "medium", "high"],
              },
            },
          },
        },
      },
    },
    teamPattern: {
      type: "object",
      additionalProperties: false,
      required: ["strength", "risk", "experiment"],
      properties: {
        strength: { type: "string" },
        risk: { type: "string" },
        experiment: { type: "string" },
      },
    },
    modelUsed: { type: "string" },
    usedMock: { type: "boolean" },
  },
} as const;

export const followUpReportSchema = {
  type: "object",
  additionalProperties: false,
  required: ["appeared", "evidenceQuotes", "reflectionPrompt", "portraitDelta"],
  properties: {
    appeared: { type: "boolean" },
    evidenceQuotes: { type: "array", items: { type: "string" } },
    reflectionPrompt: { type: "string" },
    portraitDelta: {
      type: "object",
      additionalProperties: false,
      required: ["addToStrengths", "addToBlindSpots", "note"],
      properties: {
        addToStrengths: { type: "array", items: evidenceBulletSchema },
        addToBlindSpots: { type: "array", items: evidenceBulletSchema },
        note: { type: "string" },
      },
    },
  },
} as const;

export function createMockAnalysis(
  transcript: string,
  focusPerson = "Suhwan",
): AnalysisResult {
  const hasTranscript = transcript.trim().length > 0;

  return {
    meetingTitle: hasTranscript
      ? "Prototype Pilot Direction Meeting"
      : "Sample MeetingMirror Analysis",
    focusPerson,
    inspiredBy:
      "David Lee LinkedIn post asking for brutally realistic interpersonal feedback from collaboration evidence.",
    summary:
      `${focusPerson} created momentum in the meeting, but several concerns or alternative options were resolved quickly after ${focusPerson} restated direction or timeline constraints.`,
    personalAdvice: {
      headline:
        "You create momentum, but you may compress dissent before it becomes useful.",
      easyToWorkWith:
        "You are probably easy to work with when the team needs clarity and forward motion. You may be harder to work with when others need time to develop a concern before the decision closes.",
      listening:
        "You acknowledge concerns, but the transcript shows limited exploration before returning to your preferred direction.",
      communicationStyle:
        "Fast, directive, practical, and decision-oriented. You tend to translate ambiguity into the next step quickly.",
      impactOnOthers:
        "Others often align after you restate timeline or direction constraints, which gives the team speed but can also reduce dissent.",
      leadershipSignal:
        "There is a clear leadership signal in your ownership and ability to converge the room. The growth edge is making dissent feel usable, not just tolerated.",
      strongestAsset:
        "You prevent drift and help the team leave the meeting with a concrete direction.",
      biggestRisk:
        "You may make unresolved concerns disappear by moving quickly, especially when the concern comes from someone quieter or more analytical.",
      oneThingToTry:
        "Before closing a decision, ask whether the concern is a blocker or a manageable risk.",
    },
    collaboratorPortrait: {
      headline:
        "In this meeting you operated as the team's pace-setter — fast on convergence, light on dissent exploration.",
      signature:
        "You drove proposals and reframed concerns into next-step problems, keeping the meeting on a single decision track from minute one to close.",
      strengths: [
        {
          text: "Converts ambiguity into a concrete direction within minutes when the team is drifting.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "Anchors timeline reasoning so the team has a shared cost when alternatives are proposed.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      pressures: [
        {
          text: "Concerns from analytical teammates tend to be reframed as 'we'll handle it later' rather than tested in the moment.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "Alternative proposals soften within one turn after a timeline objection from you.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      blindSpots: [
        {
          text: "Quieter participants who start to enter the conversation may not land their thought before the floor shifts to a summary.",
          evidenceMomentIds: ["episode-3"],
        },
      ],
      openQuestions: [
        "When you said 'we can adjust during the pilot,' did you have a concrete check in mind, or did it function as a way to close the topic?",
        "Of the three moments where a concern softened, which one would you re-do if you could?",
      ],
    },
    experiments: [
      {
        id: "experiment-1",
        sentence:
          "Before we close, I want to spend 30 seconds on whether that concern is a blocker or a manageable risk.",
        motivatedByMomentIds: ["episode-1"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "Holds the room open long enough for the analytical voice to land, without giving up your convergence speed.",
      },
      {
        id: "experiment-2",
        sentence:
          "You said B has some value — besides the timeline, what is the one thing we'd lose by choosing A?",
        motivatedByMomentIds: ["episode-2"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "Invites the underlying reason for the alternative into the final decision instead of accepting a quick concession.",
      },
      {
        id: "experiment-3",
        sentence:
          "Before I summarize, was there a thought you were starting? Take it.",
        motivatedByMomentIds: ["episode-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedDyadicShift:
          "Reclaims the entry attempt from a quieter participant before closing the topic.",
      },
    ],
    episodes: [
      {
        id: "episode-1",
        timestampStart: "18:02",
        timestampEnd: "19:12",
        title: "Fast convergence after a risk concern",
        participants: ["Suhwan", "Jisu", "Minjun", "Hyunah"],
        excerpt:
          "Jisu raised a concern about prompt validation, Minjun asked one clarifying question, and the discussion returned to option A within about one minute.",
        observation:
          "A concern was raised and briefly explored, but the meeting quickly returned to the original proposal.",
        possibleImpact:
          "This helped the team move toward a decision, but the concern may not have been fully tested before the decision was reinforced.",
        reflectionQuestion:
          `${focusPerson}, what was closest to your intention when the discussion moved back to option A?`,
        responseOptions: [
          "I felt the concern had already been discussed enough.",
          "I wanted to keep the meeting moving because of time pressure.",
          "I did not think the concern was a blocker.",
          "Looking back, I could have explored the concern a little more.",
        ],
        microBehaviorSuggestions: [
          "Can we do a 30-second blocker check before deciding?",
          "I want to keep the timeline, but let's quickly check how serious this risk is.",
          "Let's capture this as a risk before we move on.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion", "question"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Avoiding: focus person restated direction after concern; Jisu did not push further.",
          confidence: "medium",
        },
      },
      {
        id: "episode-2",
        timestampStart: "25:40",
        timestampEnd: "26:09",
        title: "Alternative option softened quickly",
        participants: ["Minjun", "Suhwan"],
        excerpt:
          "Minjun said option B still had value, but after Suhwan raised the timeline issue, Minjun immediately agreed that A was probably better.",
        observation:
          "An alternative preference appeared, but it was softened quickly after a timeline objection.",
        possibleImpact:
          "The exchange kept the meeting smooth, but Minjun's underlying reason for preferring B may not have entered the final decision.",
        reflectionQuestion:
          "If this were your moment, which interpretation would fit best?",
        responseOptions: [
          "I was actually persuaded by the timeline concern.",
          "I still saw value in B but did not want to extend the disagreement.",
          "I was not confident enough to state my preference more clearly.",
          "I was trying to keep the discussion cooperative.",
        ],
        microBehaviorSuggestions: [
          "I still see value in B. Besides timeline, what is the biggest concern?",
          "I can align with A, but I want to preserve one thing from B.",
          "Can we name what we lose by not choosing B?",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Accommodating: focus person objected on timeline; Minjun immediately conceded.",
          confidence: "medium",
        },
      },
      {
        id: "episode-3",
        timestampStart: "32:05",
        timestampEnd: "32:07",
        title: "A possible contribution was interrupted",
        participants: ["Hyunah", "Suhwan"],
        excerpt:
          "Hyunah started to enter the discussion, but the meeting moved into a summary before the contribution was completed.",
        observation:
          "There was a possible entry point from a quieter participant, but the floor shifted before the thought was heard.",
        possibleImpact:
          "The summary helped close the decision, but it may also have reduced space for a late-emerging perspective.",
        reflectionQuestion:
          "What context would help interpret this moment?",
        responseOptions: [
          "The meeting needed to move on at that point.",
          "I did not notice that someone was entering the conversation.",
          "I noticed it but thought the point could wait.",
          "This is a moment where I would want to make more space next time.",
        ],
        microBehaviorSuggestions: [
          "Before I summarize, did you want to add the point you started?",
          "Let's pause for one more perspective before closing this.",
          "I want to hear the thought that was starting there.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: "avoiding",
          tkiDyadPattern:
            "Avoiding: Hyunah's entry attempt was not acknowledged; floor shifted to summary without resolution.",
          confidence: "low",
        },
      },
    ],
    teamPattern: {
      strength:
        `${focusPerson} helps convert discussion into decisions without letting the meeting drift.`,
      risk:
        `Concerns and alternatives tend to be absorbed quickly after ${focusPerson} restates direction or timeline constraints.`,
      experiment:
        "When a concern appears, ask whether it is a blocker or a manageable risk before closing the decision.",
    },
    modelUsed: "mock",
    usedMock: true,
  };
}

export function normalizeAnalysis(
  value: AnalysisResult,
  focusPerson: string,
  modelUsed: string,
  usedMock: boolean,
): AnalysisResult {
  return {
    ...value,
    focusPerson: value.focusPerson || focusPerson,
    inspiredBy:
      value.inspiredBy ||
      "David Lee LinkedIn post asking for brutally realistic interpersonal feedback from collaboration evidence.",
    modelUsed,
    usedMock,
  };
}
