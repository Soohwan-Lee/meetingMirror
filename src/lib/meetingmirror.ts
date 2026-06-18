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
  lang: "en" | "ko" = "en",
): AnalysisResult {
  return lang === "ko"
    ? createMockAnalysisKo(transcript, focusPerson)
    : createMockAnalysisEn(transcript, focusPerson);
}

function createMockAnalysisEn(
  transcript: string,
  focusPerson: string,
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

function createMockAnalysisKo(
  transcript: string,
  focusPerson: string,
): AnalysisResult {
  const hasTranscript = transcript.trim().length > 0;

  return {
    meetingTitle: hasTranscript
      ? "프로토타입 파일럿 방향 회의"
      : "샘플 MeetingMirror 분석",
    focusPerson,
    inspiredBy:
      "협업 증거로부터 무섭도록 현실적인 대인 피드백을 요청한 David Lee의 LinkedIn 게시글.",
    summary: `${focusPerson} 님은 회의에 추진력을 만들었지만, 여러 우려나 대안이 ${focusPerson} 님이 방향이나 일정 제약을 다시 언급한 직후 빠르게 정리되었어요.`,
    personalAdvice: {
      headline:
        "당신은 추진력을 만들지만, 이견이 쓸모를 갖기 전에 눌러버릴 수 있어요.",
      easyToWorkWith:
        "팀에 명확함과 전진이 필요할 때 당신은 함께 일하기 쉬운 사람일 거예요. 다른 사람이 우려를 발전시킬 시간이 필요할 때는 함께 일하기 더 어려울 수 있어요.",
      listening:
        "당신은 우려를 인정하지만, 기록상으로는 선호하는 방향으로 돌아가기 전에 충분히 탐색한 흔적이 적어요.",
      communicationStyle:
        "빠르고, 지시적이며, 실용적이고, 결정 지향적이에요. 모호함을 빠르게 다음 단계로 옮기는 경향이 있어요.",
      impactOnOthers:
        "당신이 일정이나 방향 제약을 다시 말하면 사람들이 종종 동조하는데, 이는 팀에 속도를 주지만 이견을 줄일 수도 있어요.",
      leadershipSignal:
        "주인의식과 회의를 수렴시키는 능력에서 분명한 리더십 신호가 보여요. 성장 지점은 이견을 단지 용인하는 게 아니라 쓸모 있게 만드는 거예요.",
      strongestAsset:
        "표류를 막고 팀이 구체적인 방향을 가지고 회의를 떠나도록 도와요.",
      biggestRisk:
        "특히 더 조용하거나 분석적인 사람에게서 나온 우려를, 빠르게 움직이며 사라지게 만들 수 있어요.",
      oneThingToTry:
        "결정을 닫기 전에, 그 우려가 blocker인지 관리 가능한 risk인지 물어보세요.",
    },
    collaboratorPortrait: {
      headline:
        "이번 회의에서 당신은 팀의 페이스세터로 움직였어요 — 수렴은 빠르고, 이견 탐색은 가벼웠어요.",
      signature:
        "당신은 제안을 이끌고 우려를 다음 단계 문제로 재구성하며, 첫 순간부터 마무리까지 회의를 하나의 결정 트랙 위에 두었어요.",
      strengths: [
        {
          text: "팀이 표류할 때 몇 분 안에 모호함을 구체적 방향으로 바꿔요.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "일정 근거를 고정해, 대안이 제시될 때 팀이 공유된 비용을 갖게 해요.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      pressures: [
        {
          text: "분석적인 동료의 우려가 그 자리에서 검증되기보다 '나중에 처리하자'로 재구성되는 경향이 있어요.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "대안 제안이 당신의 일정 이의 제기 한 번 뒤에 한 턴 만에 약해져요.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      blindSpots: [
        {
          text: "대화에 들어오기 시작한 조용한 참여자가, 발언권이 요약으로 넘어가기 전에 생각을 마치지 못할 수 있어요.",
          evidenceMomentIds: ["episode-3"],
        },
      ],
      openQuestions: [
        "'파일럿하면서 조정하면 된다'고 했을 때, 구체적인 확인 계획이 있었나요, 아니면 주제를 닫는 방식으로 작동했나요?",
        "우려가 약해진 세 순간 중, 다시 할 수 있다면 어느 것을 바꾸고 싶나요?",
      ],
    },
    experiments: [
      {
        id: "experiment-1",
        sentence:
          "닫기 전에, 그 우려가 blocker인지 관리 가능한 risk인지 30초만 확인하고 싶어요.",
        motivatedByMomentIds: ["episode-1"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "수렴 속도를 포기하지 않으면서, 분석적인 목소리가 안착할 만큼 회의를 열어둬요.",
      },
      {
        id: "experiment-2",
        sentence:
          "B안에도 가치가 있다고 하셨는데 — 일정 외에, A안을 택하면 우리가 잃는 한 가지는 무엇인가요?",
        motivatedByMomentIds: ["episode-2"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "빠른 양보를 받아들이는 대신, 대안의 근본 이유를 최종 결정에 끌어들여요.",
      },
      {
        id: "experiment-3",
        sentence: "요약하기 전에, 시작하려던 생각이 있었나요? 말씀하세요.",
        motivatedByMomentIds: ["episode-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedDyadicShift:
          "주제를 닫기 전에, 조용한 참여자의 발언 시도를 되찾아요.",
      },
    ],
    episodes: [
      {
        id: "episode-1",
        timestampStart: "18:02",
        timestampEnd: "19:12",
        title: "우려 제기 후 빠른 수렴",
        participants: [focusPerson, "Jisu", "Minjun", "Hyunah"],
        excerpt:
          "지수가 프롬프트 검증에 대한 우려를 제기했고, 민준이 한 가지 확인 질문을 했지만, 약 1분 안에 논의가 A안으로 돌아왔어요.",
        observation:
          "우려가 제기되고 잠깐 탐색됐지만, 회의는 빠르게 원래 제안으로 돌아왔어요.",
        possibleImpact:
          "이는 팀이 결정으로 나아가게 도왔지만, 결정이 강화되기 전에 우려가 충분히 검증되지 않았을 수 있어요.",
        reflectionQuestion: `${focusPerson} 님, 논의가 A안으로 돌아갔을 때 당신의 의도에 가장 가까운 것은 무엇이었나요?`,
        responseOptions: [
          "그 우려는 이미 충분히 논의됐다고 느꼈다.",
          "시간 압박 때문에 일단 회의를 진행하고 싶었다.",
          "그 우려가 blocker는 아니라고 봤다.",
          "돌아보니 우려를 조금 더 탐색할 수 있었을 것 같다.",
        ],
        microBehaviorSuggestions: [
          "정하기 전에 30초만 blocker 확인을 해볼까요?",
          "일정은 지키고 싶지만, 이 리스크가 얼마나 심각한지 빠르게 확인해봐요.",
          "넘어가기 전에 이걸 리스크로 기록해둡시다.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion", "question"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Avoiding: 집중 대상이 우려 이후 방향을 재진술했고, 지수는 더 밀지 않았다.",
          confidence: "medium",
        },
      },
      {
        id: "episode-2",
        timestampStart: "25:40",
        timestampEnd: "26:09",
        title: "대안이 빠르게 약해짐",
        participants: ["Minjun", focusPerson],
        excerpt:
          `민준이 B안에도 여전히 가치가 있다고 했지만, ${focusPerson} 님이 일정 문제를 제기하자 민준이 곧바로 A안이 낫겠다고 동의했어요.`,
        observation:
          "대안 선호가 나타났지만, 일정 이의 제기 후 빠르게 약해졌어요.",
        possibleImpact:
          "이 교환은 회의를 매끄럽게 유지했지만, 민준이 B안을 선호한 근본 이유가 최종 결정에 들어가지 못했을 수 있어요.",
        reflectionQuestion:
          "이 순간이 당신의 것이라면, 어떤 해석이 가장 맞을까요?",
        responseOptions: [
          "사실 일정 우려에 설득됐다.",
          "B안에 가치를 봤지만 이견을 길게 끌고 싶지 않았다.",
          "내 선호를 더 분명히 말할 만큼 확신이 없었다.",
          "논의를 협력적으로 유지하려 했다.",
        ],
        microBehaviorSuggestions: [
          "B안에 여전히 가치가 있다고 봐요. 일정 외에 가장 큰 우려는 뭔가요?",
          "A안에 맞출 수 있지만, B안의 한 가지는 살리고 싶어요.",
          "B안을 택하지 않으면 무엇을 잃는지 짚어볼까요?",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Accommodating: 집중 대상이 일정으로 이의를 제기했고, 민준이 곧바로 양보했다.",
          confidence: "medium",
        },
      },
      {
        id: "episode-3",
        timestampStart: "32:05",
        timestampEnd: "32:07",
        title: "기여 가능성이 끊김",
        participants: ["Hyunah", focusPerson],
        excerpt:
          "현아가 논의에 들어오려 했지만, 기여가 끝나기 전에 회의가 요약으로 넘어갔어요.",
        observation:
          "조용한 참여자의 진입 지점이 있었지만, 생각이 들리기 전에 발언권이 옮겨갔어요.",
        possibleImpact:
          "요약은 결정을 닫는 데 도움이 됐지만, 뒤늦게 나오는 관점의 공간을 줄였을 수도 있어요.",
        reflectionQuestion:
          "이 순간을 해석하는 데 어떤 맥락이 도움이 될까요?",
        responseOptions: [
          "그 시점엔 회의를 진행해야 했다.",
          "누군가 대화에 들어오는 걸 알아채지 못했다.",
          "알아챘지만 그 의견은 나중에 해도 된다고 생각했다.",
          "다음엔 더 공간을 만들고 싶은 순간이다.",
        ],
        microBehaviorSuggestions: [
          "요약하기 전에, 시작하려던 의견을 덧붙이시겠어요?",
          "닫기 전에 한 가지 관점만 더 들어봅시다.",
          "거기서 시작되던 생각을 듣고 싶어요.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: "avoiding",
          tkiDyadPattern:
            "Avoiding: 현아의 진입 시도가 인정되지 않았고, 해결 없이 발언권이 요약으로 넘어갔다.",
          confidence: "low",
        },
      },
    ],
    teamPattern: {
      strength: `${focusPerson} 님은 회의가 표류하지 않게 하면서 논의를 결정으로 바꾸는 걸 도와요.`,
      risk: `${focusPerson} 님이 방향이나 일정 제약을 다시 말한 뒤, 우려와 대안이 빠르게 흡수되는 경향이 있어요.`,
      experiment:
        "우려가 나오면, 결정을 닫기 전에 그것이 blocker인지 관리 가능한 risk인지 물어보세요.",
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
