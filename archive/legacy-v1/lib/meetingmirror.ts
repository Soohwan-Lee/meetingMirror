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

/** Default focus person for each language's sample transcript. */
export const SAMPLE_FOCUS = { en: "Ethan", ko: "도현" } as const;

const sampleTranscriptEn = `[00:31] Ethan: Okay, the one thing we have to settle today is whether the new onboarding flow ships in this release or waits for the next one. I think we ship it now.

[00:52] Clara: I'd feel better shipping it after one more round of usability testing. Last time we skipped that, support tickets doubled the week after launch.

[01:07] Ethan: I hear you, but we already pushed this once. If we slip again we miss the whole quarter's launch window.

[01:19] Sam: How long would one more round of testing actually take?

[01:26] Clara: Realistically? Three days to recruit, two to run, one to write it up. So about a week.

[01:40] Ethan: A week we don't have. Let's ship it and watch the metrics closely for the first few days.

[01:48] Priya: That works for me.

[14:03] Sam: I do think Clara has a point about the empty-state screen — that's exactly where people got stuck in the last test.

[14:17] Ethan: The empty state is a small fix, we can hotfix it after launch if it's a problem. Let's not block the whole release on one screen.

[14:29] Sam: Yeah, fair, that makes sense.

[27:12] Priya: Could we maybe ship it to ten percent of users fir—

[27:15] Ethan: Before we go down that path, let me just recap where we landed so we stay on time.

[33:40] Ethan: So we're aligned: onboarding ships this release, we monitor closely, hotfix the empty state if needed.

[33:52] Clara: I still think we're taking on avoidable risk here.

[34:01] Ethan: Noted — let's revisit it in the launch retro. Priya, can you set up the metrics dashboard before Friday?

[34:09] Priya: Sure.

[34:12] Sam: Sounds good.`;

const sampleTranscriptKo = `[00:31] 도현: 자, 오늘 꼭 정해야 하는 건 새 온보딩 플로우를 이번 릴리스에 넣을지 다음으로 미룰지예요. 저는 이번에 내는 게 맞다고 봐요.

[00:52] 서연: 저는 사용성 테스트 한 번 더 하고 내는 게 마음이 놓여요. 지난번에 그거 건너뛰었을 때 출시 다음 주에 문의가 두 배로 늘었잖아요.

[01:07] 도현: 무슨 말인지 알겠는데, 이미 한 번 미뤘어요. 또 밀리면 이번 분기 출시 창을 통째로 놓쳐요.

[01:19] 지훈: 테스트 한 번 더 하면 실제로 얼마나 걸려요?

[01:26] 서연: 현실적으로요? 모집 3일, 진행 2일, 정리 1일. 대략 일주일이요.

[01:40] 도현: 그 일주일이 없어요. 그냥 내고 처음 며칠간 지표를 바짝 지켜봐요.

[01:48] 유나: 저는 그래도 괜찮아요.

[14:03] 지훈: 서연 님 말한 빈 화면(empty state) 얘기는 일리가 있어요 — 지난 테스트에서 사람들이 딱 거기서 막혔거든요.

[14:17] 도현: 빈 화면은 작은 수정이라, 문제되면 출시 후에 핫픽스하면 돼요. 화면 하나 때문에 릴리스 전체를 막지는 맙시다.

[14:29] 지훈: 네, 그건 그렇네요.

[27:12] 유나: 그럼 우선 사용자 10%에게만 먼저 내보내는 건 어떨—

[27:15] 도현: 그 얘기로 가기 전에, 시간 지키게 지금까지 정리된 걸 먼저 짚을게요.

[33:40] 도현: 정리하면 — 온보딩은 이번 릴리스에 내고, 지표를 바짝 보고, 빈 화면은 필요하면 핫픽스. 이렇게 합의된 거죠.

[33:52] 서연: 저는 여전히 피할 수 있는 리스크를 지고 간다고 생각해요.

[34:01] 도현: 알겠어요 — 출시 회고 때 다시 보죠. 유나 님, 금요일 전에 지표 대시보드 세팅 가능해요?

[34:09] 유나: 네.

[34:12] 지훈: 좋아요.`;

/** Language-appropriate sample transcript for the Frame form. */
export function sampleTranscriptFor(lang: "en" | "ko" = "en"): string {
  return lang === "ko" ? sampleTranscriptKo : sampleTranscriptEn;
}

/** Back-compat default (English) for any non-localized caller. */
export const sampleTranscript = sampleTranscriptEn;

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
  focusPerson = "Ethan",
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
      ? "Onboarding Flow Ship-or-Wait Decision"
      : "Sample MeetingMirror Analysis",
    focusPerson,
    inspiredBy:
      "David Lee LinkedIn post asking for brutally realistic interpersonal feedback from collaboration evidence.",
    summary:
      `${focusPerson} drove the room toward shipping the onboarding flow this release, but several usability concerns and alternatives were resolved quickly after ${focusPerson} restated the launch-window and timeline constraints.`,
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
        "Others often align after you restate the launch window or timeline constraints, which gives the team speed but can also reduce dissent.",
      leadershipSignal:
        "There is a clear leadership signal in your ownership and ability to converge the room on a ship decision. The growth edge is making dissent feel usable, not just tolerated.",
      strongestAsset:
        "You prevent drift and help the team leave the meeting with a concrete ship decision.",
      biggestRisk:
        "You may make unresolved usability concerns disappear by moving quickly, especially when the concern comes from someone quieter or more analytical.",
      oneThingToTry:
        "Before closing the ship decision, ask whether the concern is a blocker or a manageable, monitor-able risk.",
    },
    collaboratorPortrait: {
      headline:
        "In this meeting you operated as the team's pace-setter — fast on convergence, light on dissent exploration.",
      signature:
        "You drove the ship proposal and reframed usability concerns into post-launch problems, keeping the meeting on a single ship-this-release track from minute one to close.",
      strengths: [
        {
          text: "Converts an open ship-or-wait question into a concrete decision within minutes when the team is weighing options.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "Anchors the launch-window cost so the team has a shared trade-off when a delay is proposed.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      pressures: [
        {
          text: "Usability concerns from analytical teammates tend to be reframed as 'we'll hotfix it after launch' rather than tested in the moment.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "A repeated concern about the empty-state screen softens within one turn after you frame it as a small post-launch fix.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      blindSpots: [
        {
          text: "Quieter participants who start to propose an alternative rollout may not land their thought before the floor shifts to a recap.",
          evidenceMomentIds: ["episode-3"],
        },
      ],
      openQuestions: [
        "When you said 'we can hotfix it after launch,' did you have a concrete trigger and owner in mind, or did it function as a way to close the topic?",
        "Of the three moments where a concern softened, which one would you re-do if you could?",
      ],
    },
    experiments: [
      {
        id: "experiment-1",
        sentence:
          "Before we lock in shipping, I want to spend 30 seconds on whether the testing concern is a blocker or a risk we can monitor.",
        motivatedByMomentIds: ["episode-1"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "Holds the room open long enough for the usability-testing voice to land, without giving up your convergence speed.",
      },
      {
        id: "experiment-2",
        sentence:
          "You flagged the empty-state screen again — besides the launch date, what do we actually lose if we ship it as-is?",
        motivatedByMomentIds: ["episode-2"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "Invites the underlying reason for the concern into the final decision instead of accepting a quick concession.",
      },
      {
        id: "experiment-3",
        sentence:
          "Before I recap — you were starting to suggest something on rollout. Take it.",
        motivatedByMomentIds: ["episode-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedDyadicShift:
          "Reclaims the gradual-rollout suggestion from a quieter participant before closing the topic.",
      },
    ],
    episodes: [
      {
        id: "episode-1",
        timestampStart: "00:31",
        timestampEnd: "01:48",
        title: "Fast convergence after a usability-testing concern",
        participants: ["Ethan", "Clara", "Sam", "Priya"],
        excerpt:
          "Clara asked to ship after one more round of usability testing, Sam asked how long that would take, and after 'a week we don't have' the room converged on shipping now.",
        observation:
          "A testing concern was raised and briefly explored, but the meeting quickly returned to shipping this release.",
        possibleImpact:
          "This helped the team reach a ship decision, but the concern may not have been fully tested before the decision was reinforced.",
        reflectionQuestion:
          `${focusPerson}, what was closest to your intention when you closed the testing question with 'a week we don't have'?`,
        responseOptions: [
          "I felt the concern had already been discussed enough.",
          "I wanted to keep the meeting moving because of the launch window.",
          "I did not think one more round of testing was a blocker.",
          "Looking back, I could have explored the concern a little more.",
        ],
        microBehaviorSuggestions: [
          "Can we do a 30-second blocker check before deciding to ship?",
          "I want to keep the launch date, but let's quickly check how serious the ticket risk is.",
          "Let's capture the skipped-testing concern as a risk before we move on.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion", "question"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Avoiding: focus person restated the launch-window constraint after the concern; Clara did not push further in the moment.",
          confidence: "medium",
        },
      },
      {
        id: "episode-2",
        timestampStart: "14:03",
        timestampEnd: "14:29",
        title: "A repeated concern softened quickly",
        participants: ["Sam", "Ethan"],
        excerpt:
          "Sam echoed Clara's point about the empty-state screen, but after Ethan called it a small post-launch hotfix, Sam immediately agreed that made sense.",
        observation:
          "A concern was re-raised, but it was softened quickly after being framed as a small post-launch fix.",
        possibleImpact:
          "The exchange kept the meeting smooth, but the reason the empty-state screen mattered may not have entered the final decision.",
        reflectionQuestion:
          "If this were your moment, which interpretation would fit best?",
        responseOptions: [
          "I was actually persuaded that it was a small fix.",
          "I still thought the screen mattered but did not want to extend the disagreement.",
          "I was not confident enough to state my concern more clearly.",
          "I was trying to keep the discussion cooperative.",
        ],
        microBehaviorSuggestions: [
          "I still think the empty state matters. Besides the launch date, what do we lose by hotfixing later?",
          "I can align with shipping, but I want a concrete owner for the empty-state hotfix.",
          "Can we name what breaks for users if the empty state ships as-is?",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Accommodating: focus person reframed the concern as a post-launch fix; Sam immediately conceded.",
          confidence: "medium",
        },
      },
      {
        id: "episode-3",
        timestampStart: "27:12",
        timestampEnd: "27:15",
        title: "A quieter suggestion was cut off",
        participants: ["Priya", "Ethan"],
        excerpt:
          "Priya started to suggest shipping to ten percent of users first, but the meeting moved into a recap before the suggestion was completed.",
        observation:
          "There was a possible alternative from a quieter participant, but the floor shifted to a recap before the thought was heard.",
        possibleImpact:
          "The recap helped close the decision, but it may also have reduced space for a gradual-rollout option.",
        reflectionQuestion:
          "What context would help interpret this moment?",
        responseOptions: [
          "The meeting needed to move on to stay on time.",
          "I did not notice that Priya was starting a suggestion.",
          "I noticed it but thought the point could wait.",
          "This is a moment where I would want to make more space next time.",
        ],
        microBehaviorSuggestions: [
          "Before I recap, Priya — did you want to finish the rollout idea?",
          "Let's pause for one more option before closing this.",
          "I want to hear the ten-percent idea that was starting there.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: "avoiding",
          tkiDyadPattern:
            "Avoiding: Priya's suggestion was not acknowledged; floor shifted to a recap without resolution.",
          confidence: "low",
        },
      },
    ],
    teamPattern: {
      strength:
        `${focusPerson} helps convert a ship-or-wait discussion into a decision without letting the meeting drift.`,
      risk:
        `Usability concerns and alternatives tend to be absorbed quickly after ${focusPerson} restates the launch-window or timeline constraints.`,
      experiment:
        "When a concern appears, ask whether it is a blocker or a monitor-able risk before closing the ship decision.",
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
      ? "온보딩 플로우 출시 여부 결정 회의"
      : "샘플 MeetingMirror 분석",
    focusPerson,
    inspiredBy:
      "협업 증거로부터 무섭도록 현실적인 대인 피드백을 요청한 David Lee의 LinkedIn 게시글.",
    summary: `${focusPerson} 님은 새 온보딩 플로우를 이번 릴리스에 내는 쪽으로 회의를 이끌었지만, 여러 사용성 우려와 대안이 ${focusPerson} 님이 출시 창이나 일정 제약을 다시 언급한 직후 빠르게 정리되었어요.`,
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
        "당신이 출시 창이나 일정 제약을 다시 말하면 사람들이 종종 동조하는데, 이는 팀에 속도를 주지만 이견을 줄일 수도 있어요.",
      leadershipSignal:
        "주인의식과 회의를 출시 결정으로 수렴시키는 능력에서 분명한 리더십 신호가 보여요. 성장 지점은 이견을 단지 용인하는 게 아니라 쓸모 있게 만드는 거예요.",
      strongestAsset:
        "표류를 막고 팀이 구체적인 출시 결정을 가지고 회의를 떠나도록 도와요.",
      biggestRisk:
        "특히 더 조용하거나 분석적인 사람에게서 나온 사용성 우려를, 빠르게 움직이며 사라지게 만들 수 있어요.",
      oneThingToTry:
        "출시 결정을 닫기 전에, 그 우려가 blocker인지 지켜볼 수 있는 risk인지 물어보세요.",
    },
    collaboratorPortrait: {
      headline:
        "이번 회의에서 당신은 팀의 페이스세터로 움직였어요 — 수렴은 빠르고, 이견 탐색은 가벼웠어요.",
      signature:
        "당신은 출시 제안을 이끌고 사용성 우려를 출시 후 문제로 재구성하며, 첫 순간부터 마무리까지 회의를 '이번 릴리스에 낸다'는 하나의 트랙 위에 두었어요.",
      strengths: [
        {
          text: "출시 여부를 두고 저울질할 때 몇 분 안에 열린 질문을 구체적 결정으로 바꿔요.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "출시 창 비용을 고정해, 지연이 제안될 때 팀이 공유된 트레이드오프를 갖게 해요.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      pressures: [
        {
          text: "분석적인 동료의 사용성 우려가 그 자리에서 검증되기보다 '출시 후 핫픽스하자'로 재구성되는 경향이 있어요.",
          evidenceMomentIds: ["episode-1"],
        },
        {
          text: "빈 화면에 대한 반복된 우려가, 당신이 작은 출시 후 수정으로 규정한 한 번 뒤에 한 턴 만에 약해져요.",
          evidenceMomentIds: ["episode-2"],
        },
      ],
      blindSpots: [
        {
          text: "대안 롤아웃을 제안하기 시작한 조용한 참여자가, 발언권이 정리(recap)로 넘어가기 전에 생각을 마치지 못할 수 있어요.",
          evidenceMomentIds: ["episode-3"],
        },
      ],
      openQuestions: [
        "'출시 후 핫픽스하면 된다'고 했을 때, 구체적인 트리거와 담당자가 있었나요, 아니면 주제를 닫는 방식으로 작동했나요?",
        "우려가 약해진 세 순간 중, 다시 할 수 있다면 어느 것을 바꾸고 싶나요?",
      ],
    },
    experiments: [
      {
        id: "experiment-1",
        sentence:
          "출시를 확정하기 전에, 그 테스트 우려가 blocker인지 지켜볼 수 있는 risk인지 30초만 확인하고 싶어요.",
        motivatedByMomentIds: ["episode-1"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "수렴 속도를 포기하지 않으면서, 사용성 테스트를 말하는 목소리가 안착할 만큼 회의를 열어둬요.",
      },
      {
        id: "experiment-2",
        sentence:
          "빈 화면을 다시 짚으셨는데 — 출시일 말고, 그대로 내보내면 우리가 실제로 잃는 건 무엇인가요?",
        motivatedByMomentIds: ["episode-2"],
        motivatedByPortraitBullet: "pressures",
        expectedDyadicShift:
          "빠른 양보를 받아들이는 대신, 우려의 근본 이유를 최종 결정에 끌어들여요.",
      },
      {
        id: "experiment-3",
        sentence: "정리하기 전에 — 롤아웃 관련해서 무언가 제안하려 하셨죠. 말씀하세요.",
        motivatedByMomentIds: ["episode-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedDyadicShift:
          "주제를 닫기 전에, 조용한 참여자의 점진 롤아웃 제안을 되찾아요.",
      },
    ],
    episodes: [
      {
        id: "episode-1",
        timestampStart: "00:31",
        timestampEnd: "01:48",
        title: "사용성 테스트 우려 후 빠른 수렴",
        participants: [focusPerson, "서연", "지훈", "유나"],
        excerpt:
          "서연이 사용성 테스트를 한 번 더 하고 내자고 했고 지훈이 얼마나 걸리는지 물었지만, '그 일주일이 없어요' 뒤에 회의는 지금 출시하는 쪽으로 수렴했어요.",
        observation:
          "테스트 우려가 제기되고 잠깐 탐색됐지만, 회의는 빠르게 이번 릴리스 출시로 돌아왔어요.",
        possibleImpact:
          "이는 팀이 출시 결정으로 나아가게 도왔지만, 결정이 강화되기 전에 우려가 충분히 검증되지 않았을 수 있어요.",
        reflectionQuestion: `${focusPerson} 님, '그 일주일이 없어요'로 테스트 얘기를 닫았을 때 당신의 의도에 가장 가까운 것은 무엇이었나요?`,
        responseOptions: [
          "그 우려는 이미 충분히 논의됐다고 느꼈다.",
          "출시 창 때문에 일단 회의를 진행하고 싶었다.",
          "테스트 한 번 더가 blocker는 아니라고 봤다.",
          "돌아보니 우려를 조금 더 탐색할 수 있었을 것 같다.",
        ],
        microBehaviorSuggestions: [
          "출시를 정하기 전에 30초만 blocker 확인을 해볼까요?",
          "출시일은 지키고 싶지만, 문의 급증 리스크가 얼마나 심각한지 빠르게 확인해봐요.",
          "넘어가기 전에 테스트 생략을 리스크로 기록해둡시다.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion", "question"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Avoiding: 집중 대상이 우려 이후 출시 창 제약을 재진술했고, 서연은 그 자리에서 더 밀지 않았다.",
          confidence: "medium",
        },
      },
      {
        id: "episode-2",
        timestampStart: "14:03",
        timestampEnd: "14:29",
        title: "반복된 우려가 빠르게 약해짐",
        participants: ["지훈", focusPerson],
        excerpt:
          `지훈이 서연의 빈 화면 얘기에 힘을 보탰지만, ${focusPerson} 님이 그건 작은 출시 후 핫픽스라고 하자 지훈이 곧바로 그게 맞겠다고 동의했어요.`,
        observation:
          "우려가 다시 제기됐지만, 작은 출시 후 수정으로 규정된 뒤 빠르게 약해졌어요.",
        possibleImpact:
          "이 교환은 회의를 매끄럽게 유지했지만, 빈 화면이 중요한 이유가 최종 결정에 들어가지 못했을 수 있어요.",
        reflectionQuestion:
          "이 순간이 당신의 것이라면, 어떤 해석이 가장 맞을까요?",
        responseOptions: [
          "사실 작은 수정이라는 데 설득됐다.",
          "그 화면이 중요하다고 여전히 생각했지만 이견을 길게 끌고 싶지 않았다.",
          "내 우려를 더 분명히 말할 만큼 확신이 없었다.",
          "논의를 협력적으로 유지하려 했다.",
        ],
        microBehaviorSuggestions: [
          "빈 화면은 여전히 중요하다고 봐요. 출시일 말고, 나중에 핫픽스하면 뭘 잃나요?",
          "출시에는 맞출 수 있지만, 빈 화면 핫픽스의 담당자를 정하고 싶어요.",
          "빈 화면이 그대로 나가면 사용자에게 무엇이 깨지는지 짚어볼까요?",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern:
            "Competing → Accommodating: 집중 대상이 우려를 출시 후 수정으로 재구성했고, 지훈이 곧바로 양보했다.",
          confidence: "medium",
        },
      },
      {
        id: "episode-3",
        timestampStart: "27:12",
        timestampEnd: "27:15",
        title: "조용한 제안이 끊김",
        participants: ["유나", focusPerson],
        excerpt:
          "유나가 우선 사용자 10%에게만 먼저 내보내자고 제안하려 했지만, 제안이 끝나기 전에 회의가 정리(recap)로 넘어갔어요.",
        observation:
          "조용한 참여자의 대안이 있었지만, 생각이 들리기 전에 발언권이 정리로 옮겨갔어요.",
        possibleImpact:
          "정리는 결정을 닫는 데 도움이 됐지만, 점진 롤아웃이라는 선택지의 공간을 줄였을 수도 있어요.",
        reflectionQuestion:
          "이 순간을 해석하는 데 어떤 맥락이 도움이 될까요?",
        responseOptions: [
          "시간을 지키려면 그 시점엔 회의를 진행해야 했다.",
          "유나가 제안을 시작하는 걸 알아채지 못했다.",
          "알아챘지만 그 의견은 나중에 해도 된다고 생각했다.",
          "다음엔 더 공간을 만들고 싶은 순간이다.",
        ],
        microBehaviorSuggestions: [
          "정리하기 전에, 유나 님 — 롤아웃 아이디어를 마저 말씀하시겠어요?",
          "닫기 전에 선택지 하나만 더 들어봅시다.",
          "거기서 시작되던 10% 아이디어를 듣고 싶어요.",
        ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: "avoiding",
          tkiDyadPattern:
            "Avoiding: 유나의 제안이 인정되지 않았고, 해결 없이 발언권이 정리로 넘어갔다.",
          confidence: "low",
        },
      },
    ],
    teamPattern: {
      strength: `${focusPerson} 님은 회의가 표류하지 않게 하면서 출시 여부 논의를 결정으로 바꾸는 걸 도와요.`,
      risk: `${focusPerson} 님이 출시 창이나 일정 제약을 다시 말한 뒤, 사용성 우려와 대안이 빠르게 흡수되는 경향이 있어요.`,
      experiment:
        "우려가 나오면, 출시 결정을 닫기 전에 그것이 blocker인지 지켜볼 수 있는 risk인지 물어보세요.",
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
