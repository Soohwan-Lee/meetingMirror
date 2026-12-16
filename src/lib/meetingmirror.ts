import {
  parseTranscript,
  type TranscriptTurn,
} from "@/lib/transcript";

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

export type MomentSignalType =
  | "deferred-concern"
  | "quick-concession"
  | "cut-off-entry"
  | "silent-exit"
  | "softened-stance";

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

export type Moment = {
  id: string;
  turnIds: string[];
  timestampStart: string;
  timestampEnd: string;
  title: string;
  signalType: MomentSignalType;
  participants: string[];
  observation: string;
  otherSpeakerShift: string;
  reflectionPrompt: string;
  starterIntents: string[];
  internalAnalysis: {
    ipaFunctions: IpaFunction[];
    tkiMode: TkiMode;
    tkiDyadPattern: string;
    confidence: "low" | "medium" | "high";
  };
};

export type NextMoveTrigger = {
  id: string;
  whenCue: string;
  thenMove: string;
  motivatedByMomentIds: string[];
  motivatedByPortraitBullet: PortraitBulletCategory;
  expectedShift: string;
};

export type OneLineMirror = {
  tradeoffSummary: string;
  strengthSide: string;
  costSide: string;
};

export type ConstrainedVoiceSignal = {
  speaker: string;
  evidence: string;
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
  oneLineMirror: OneLineMirror;
  dissentClosedCount: number;
  constrainedVoice: ConstrainedVoiceSignal;
  moments: Moment[];
  collaboratorPortrait: CollaboratorPortrait;
  triggers: NextMoveTrigger[];
  modelUsed: string;
  usedMock: boolean;
};

export type UserPrediction = {
  predictedDissentClosed: "0" | "1" | "2" | "3+" | null;
  predictedQuietSpeaker: string;
  intendedStance: string;
  intendedNote: string;
  markedTurnIds: string[];
};

export type MomentStance = "unset" | "confirmed" | "intent-gap" | "contested";

export type CalibrationSummary = {
  alignedMomentIds: string[];
  blindSpotMomentIds: string[];
  selfFlaggedTurnIds: string[];
  predictedDissentNum: number | null;
  observedDissentCount: number;
  dissentDelta: number | null;
  quietSpeakerMatched: boolean;
};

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

const momentSignalTypeEnum = [
  "deferred-concern",
  "quick-concession",
  "cut-off-entry",
  "silent-exit",
  "softened-stance",
] as const;

const portraitBulletCategoryEnum = [
  "signature",
  "strengths",
  "pressures",
  "blindSpots",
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

export const triggerSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "id",
    "whenCue",
    "thenMove",
    "motivatedByMomentIds",
    "motivatedByPortraitBullet",
    "expectedShift",
  ],
  properties: {
    id: { type: "string" },
    whenCue: { type: "string" },
    thenMove: { type: "string" },
    motivatedByMomentIds: {
      type: "array",
      items: { type: "string" },
    },
    motivatedByPortraitBullet: {
      type: "string",
      enum: [...portraitBulletCategoryEnum],
    },
    expectedShift: { type: "string" },
  },
} as const;

export const analysisJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "meetingTitle",
    "focusPerson",
    "oneLineMirror",
    "dissentClosedCount",
    "constrainedVoice",
    "moments",
    "collaboratorPortrait",
    "triggers",
    "modelUsed",
    "usedMock",
  ],
  properties: {
    meetingTitle: { type: "string" },
    focusPerson: { type: "string" },
    oneLineMirror: {
      type: "object",
      additionalProperties: false,
      required: ["tradeoffSummary", "strengthSide", "costSide"],
      properties: {
        tradeoffSummary: { type: "string" },
        strengthSide: { type: "string" },
        costSide: { type: "string" },
      },
    },
    dissentClosedCount: { type: "integer" },
    constrainedVoice: {
      type: "object",
      additionalProperties: false,
      required: ["speaker", "evidence"],
      properties: {
        speaker: { type: "string" },
        evidence: { type: "string" },
      },
    },
    moments: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "turnIds",
          "timestampStart",
          "timestampEnd",
          "title",
          "signalType",
          "participants",
          "observation",
          "otherSpeakerShift",
          "reflectionPrompt",
          "starterIntents",
          "internalAnalysis",
        ],
        properties: {
          id: { type: "string" },
          turnIds: { type: "array", items: { type: "string" } },
          timestampStart: { type: "string" },
          timestampEnd: { type: "string" },
          title: { type: "string" },
          signalType: { type: "string", enum: [...momentSignalTypeEnum] },
          participants: { type: "array", items: { type: "string" } },
          observation: { type: "string" },
          otherSpeakerShift: { type: "string" },
          reflectionPrompt: { type: "string" },
          starterIntents: { type: "array", items: { type: "string" } },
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
                items: { type: "string", enum: [...ipaFunctionEnum] },
              },
              tkiMode: { type: "string", enum: [...tkiModeEnum] },
              tkiDyadPattern: { type: "string" },
              confidence: { type: "string", enum: ["low", "medium", "high"] },
            },
          },
        },
      },
    },
    collaboratorPortrait: collaboratorPortraitSchema,
    triggers: {
      type: "array",
      items: triggerSchema,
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

export function emptyPrediction(): UserPrediction {
  return {
    predictedDissentClosed: null,
    predictedQuietSpeaker: "",
    intendedStance: "",
    intendedNote: "",
    markedTurnIds: [],
  };
}

function parseDissentEstimate(
  val: UserPrediction["predictedDissentClosed"],
): number | null {
  if (val === "0") return 0;
  if (val === "1") return 1;
  if (val === "2") return 2;
  if (val === "3+") return 3;
  return null;
}

export function computeCalibrationGap(
  prediction: UserPrediction,
  analysis: AnalysisResult,
  turns: TranscriptTurn[],
): CalibrationSummary {
  const indexById = new Map<string, number>();
  turns.forEach((t, idx) => indexById.set(t.id, idx));

  const markedIndices = prediction.markedTurnIds
    .map((id) => indexById.get(id))
    .filter((idx): idx is number => idx !== undefined);

  const momentTurnSets = analysis.moments.map((m) => {
    const idxs = m.turnIds
      .map((id) => indexById.get(id))
      .filter((idx): idx is number => idx !== undefined);
    return { momentId: m.id, idxs };
  });

  const alignedMomentIds: string[] = [];
  const blindSpotMomentIds: string[] = [];

  for (const { momentId, idxs } of momentTurnSets) {
    const isHit = markedIndices.some((markIdx) =>
      idxs.some((mIdx) => Math.abs(markIdx - mIdx) <= 1),
    );
    if (isHit) {
      alignedMomentIds.push(momentId);
    } else {
      blindSpotMomentIds.push(momentId);
    }
  }

  const allMomentIndices = momentTurnSets.flatMap((item) => item.idxs);
  const selfFlaggedTurnIds = prediction.markedTurnIds.filter((turnId) => {
    const markIdx = indexById.get(turnId);
    if (markIdx === undefined) return false;
    return !allMomentIndices.some((mIdx) => Math.abs(markIdx - mIdx) <= 1);
  });

  const predictedDissentNum = parseDissentEstimate(
    prediction.predictedDissentClosed,
  );
  const observedDissentCount = analysis.dissentClosedCount;
  const dissentDelta =
    predictedDissentNum === null
      ? null
      : observedDissentCount - predictedDissentNum;

  const predQuiet = prediction.predictedQuietSpeaker.trim().toLowerCase();
  const obsQuiet = analysis.constrainedVoice.speaker.trim().toLowerCase();
  const quietSpeakerMatched =
    Boolean(predQuiet) &&
    Boolean(obsQuiet) &&
    (predQuiet === obsQuiet ||
      predQuiet.includes(obsQuiet) ||
      obsQuiet.includes(predQuiet));

  return {
    alignedMomentIds,
    blindSpotMomentIds,
    selfFlaggedTurnIds,
    predictedDissentNum,
    observedDissentCount,
    dissentDelta,
    quietSpeakerMatched,
  };
}

export function normalizeAnalysis(
  result: AnalysisResult,
  focusPerson: string,
  modelUsed: string,
  usedMock: boolean,
): AnalysisResult {
  return {
    ...result,
    focusPerson: result.focusPerson || focusPerson,
    modelUsed,
    usedMock,
  };
}

/* ----------------------------- Deterministic Mock Engine ----------------------------- */

function sliceTurns(
  turns: TranscriptTurn[],
  startIdx: number,
  endIdx: number,
): {
  turnIds: string[];
  timestampStart: string;
  timestampEnd: string;
  participants: string[];
} {
  const safeStart = Math.max(0, Math.min(startIdx, turns.length - 1));
  const safeEnd = Math.max(safeStart, Math.min(endIdx, turns.length - 1));
  const slice = turns.slice(safeStart, safeEnd + 1);
  if (slice.length === 0) {
    return {
      turnIds: [],
      timestampStart: "00:00",
      timestampEnd: "00:00",
      participants: [],
    };
  }
  return {
    turnIds: slice.map((t) => t.id),
    timestampStart: slice[0].timestamp,
    timestampEnd: slice[slice.length - 1].timestamp,
    participants: Array.from(new Set(slice.map((t) => t.speaker))),
  };
}

function isSameSpeaker(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function createMockAnalysis(
  transcript: string,
  focusPerson = "Suhwan",
  lang: "en" | "ko" = "en",
): AnalysisResult {
  const parsed = parseTranscript(transcript);
  const turns = parsed.turns;
  const normalizedFocus = focusPerson.trim() || parsed.speakers[0]?.name || (lang === "ko" ? "수환" : "Suhwan");

  // Detect Preset 1 (Pilot Direction) structure
  const isPilotPreset = turns.some((t) =>
    /option\s*a|a안|pilot|파일럿/i.test(t.text),
  ) && turns.length >= 12;

  // Detect Preset 2 (Design Critique) structure
  const isCritiquePreset = turns.some((t) =>
    /onboarding|온보딩|funnel|가입 직후|qa/i.test(t.text),
  ) && turns.length >= 10;

  if (isPilotPreset) {
    return buildPilotPresetMock(turns, normalizedFocus, lang);
  }
  if (isCritiquePreset) {
    return buildCritiquePresetMock(turns, parsed.speakers, normalizedFocus, lang);
  }
  return buildGenericTranscriptMock(turns, parsed.speakers, normalizedFocus, lang);
}

function buildPilotPresetMock(
  turns: TranscriptTurn[],
  focusPerson: string,
  lang: "en" | "ko",
): AnalysisResult {
  const ko = lang === "ko";
  const lower = focusPerson.toLowerCase();
  const isJisu = lower === "jisu" || focusPerson === "지수";
  const isMinjun = lower === "minjun" || focusPerson === "민준";
  const isHyunah = lower === "hyunah" || focusPerson === "현아";

  // Find key turn windows dynamically from parsed turns
  const findIdx = (re: RegExp, fallback: number) => {
    const idx = turns.findIndex((t) => re.test(t.text));
    return idx >= 0 ? idx : Math.min(fallback, Math.max(0, turns.length - 1));
  };

  const concernStart = findIdx(/prompt|프롬프트|검증/i, 1);
  const concernEnd = Math.min(turns.length - 1, concernStart + 4);

  const bStart = findIdx(/option\s*b|b안/i, Math.min(7, turns.length - 1));
  const bEnd = Math.min(turns.length - 1, bStart + 4);

  const cutoffIdx = turns.findIndex((t) => t.isCutoffCandidate);
  const cutStart = cutoffIdx > 0 ? cutoffIdx - 1 : Math.min(13, Math.max(0, turns.length - 3));
  const cutEnd = Math.min(turns.length - 1, cutStart + 2);

  const closeStart = findIdx(/everyone good|이견 없으시죠|recruitment|모집 편향/i, Math.max(0, turns.length - 5));
  const closeEnd = turns.length - 1;

  const w1 = sliceTurns(turns, concernStart, concernEnd);
  const w2 = sliceTurns(turns, bStart, bEnd);
  const w3 = sliceTurns(turns, cutStart, cutEnd);
  const w4 = sliceTurns(turns, closeStart, closeEnd);

  const quietSpeaker = turns.find((t) => /hyunah|현아/i.test(t.speaker))?.speaker ?? (ko ? "현아" : "Hyunah");
  const leadSpeaker = turns[0]?.speaker ?? (ko ? "수환" : "Suhwan");
  const jisuSpeaker = turns.find((t) => /jisu|지수/i.test(t.speaker))?.speaker ?? (ko ? "지수" : "Jisu");
  const minjunSpeaker = turns.find((t) => /minjun|민준/i.test(t.speaker))?.speaker ?? (ko ? "민준" : "Minjun");

  if (isJisu) {
    return {
      meetingTitle: ko ? "파일럿 방향 결정 회의" : "Pilot Direction Meeting",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "핵심 검증 리스크를 가장 정확히 짚었지만, 일정 반박을 들은 뒤에는 더 이상 기준을 밀지 않고 한 발 물러섰어요.",
            strengthSide: "프롬프트 검증 누락과 모집 편향처럼 팀이 놓치기 쉬운 방법론 리스크를 조기에 포착했어요.",
            costSide: "리드가 '나중에 챙기자'고 정리할 때 재요청 없이 넘어가면서 우려가 실제 결정 조건에 들어가지 못했어요.",
          }
        : {
            tradeoffSummary:
              "You spotted the core validation risks early, yet stopped pressing once timeline pressure was cited.",
            strengthSide: "Surfaced methodological blind spots (prompt validation and recruitment bias) before launch.",
            costSide: "When concerns were deferred to 'during the pilot,' they stayed on a checklist without changing the decision criteria.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: quietSpeaker,
        evidence: ko
          ? `${quietSpeaker} 님은 질문을 꺼내려다 2초 만에 끊긴 뒤 끝내 추가 발언 없이 인사로 마쳤어요.`
          : `${quietSpeaker} was cut off mid-sentence before a summary and stayed silent until closing.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "제기한 검증 리스크가 보류됨" : "Validation risk deferred",
          signalType: "deferred-concern",
          observation: ko
            ? `${focusPerson} 님이 프롬프트 검증 누락 리스크를 구체적으로 설명했지만, ${leadSpeaker} 님이 일정을 이유로 '파일럿하면서 조정'하자고 하자 그 자리에서 멈췄어요.`
            : `${focusPerson} raised a concrete prompt-validation risk, then stopped pressing once ${leadSpeaker} deferred it to pilot execution.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 1턴 만에 A안 고정으로 회의를 닫았고, 리스크 기준은 정해지지 않았어요.`
            : `${leadSpeaker} locked Option A one turn later without setting validation criteria.`,
          reflectionPrompt: ko
            ? "이 시점에서 '일단 돌리고 보자'는 말을 들었을 때, 속으로는 어떤 판단이 섰나요?"
            : "When the concern was deferred to pilot setup, what made you hold back from pressing further?",
          starterIntents: ko
            ? [
                "일정을 깨면서까지 막을 사안은 아니라고 봤다",
                "더 밀면 흐름을 깨는 것처럼 보일까 봐 멈췄다",
                "최소 검증 기준만이라도 적고 넘어가고 싶었다",
              ]
            : [
                "I did not think it warranted delaying the whole week",
                "I worried pushing again would slow down the room",
                "I wanted a minimal check written down before moving on",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "information", "silence"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 리드의 일정 프레임 이후 분석 측이 재반론을 접음."
              : "Competing → Accommodating: analytical concern yielded after timeline framing.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "B안 지지에 동조한 뒤 침묵" : "Backed Option B, then went silent",
          signalType: "quick-concession",
          observation: ko
            ? `${minjunSpeaker} 님의 B안 제안에 근거를 보태며 동의했지만, 지도교수 일정 보고가 언급되자 이후 턴에서 추가 의견을 내지 않았어요.`
            : `You reinforced ${minjunSpeaker}'s point on Option B, then stayed quiet once advisor timeline expectations were mentioned.`,
          otherSpeakerShift: ko
            ? `${minjunSpeaker} 님도 곧바로 A안으로 선회하면서 B안의 데이터 비교 장점이 논의에서 빠졌어요.`
            : `${minjunSpeaker} conceded immediately afterward, dropping Option B's cleaner comparison value.`,
          reflectionPrompt: ko
            ? "A안으로 가더라도 B안의 장점 중 꼭 살리고 싶었던 기준이 있었나요?"
            : "Even under Option A, was there one criterion from Option B you wished had stayed on the table?",
          starterIntents: ko
            ? [
                "이미 외부 보고가 끝난 일정이라 뒤집을 수 없다고 느꼈다",
                "A안 안에서 비교 조건을 살릴 타협안을 꺼낼 타이밍을 놓쳤다",
                "실제로 A안이 현실적이라고 납득했다",
              ]
            : [
                "Since the advisor timeline was set, I felt it could not be reopened",
                "I missed the window to propose a hybrid check inside Option A",
                "I was genuinely convinced Option A made sense",
              ],
          internalAnalysis: {
            ipaFunctions: ["agreement", "information", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Avoiding: 위계/외부 일정이 언급되자 분석적 대안 방어를 중단."
              : "Avoiding: paused defense of Option B once external deadline was invoked.",
            confidence: "medium",
          },
        },
        {
          id: "moment-3",
          ...w4,
          title: ko ? "마무리 직전 꺼낸 모집 편향 우려" : "Late recruitment bias concern",
          signalType: "softened-stance",
          observation: ko
            ? `회의가 끝나는 28:52에 모집 편향 우려를 말끝을 흐리며 꺼냈고, 체크리스트에 적겠다는 답만 받고 종료됐어요.`
            : `Near close at 28:52 you voiced unease about recruitment bias trailing off, and accepted a checklist mention.`,
          otherSpeakerShift: ko
            ? "누구도 구체적 해결 기준을 묻지 않은 채 곧바로 종료 인사로 넘어갔어요."
            : "Nobody unpacked how to fix recruitment bias before closing with quick sign-offs.",
          reflectionPrompt: ko
            ? "그 말이 체크리스트 한 줄로만 남은 게 찝찝했나요, 아니면 기록된 것만으로 충분했나요?"
            : "Did having it added to a setup checklist feel sufficient, or did it leave the core worry unresolved?",
          starterIntents: ko
            ? [
                "지금이라도 기록해두는 게 최선이라 생각했다",
                "더 길게 붙잡기엔 다들 회의를 끝내려는 분위기였다",
                "실은 파일럿 전에 꼭 기준을 정했어야 했다",
              ]
            : [
                "Getting it on the checklist felt like the practical move",
                "Everyone was visibly wrapping up so I kept it brief",
                "I actually wanted a hard stop criterion before recruiting",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "silence"],
            tkiMode: "compromising",
            tkiDyadPattern: ko
              ? "Compromising/Avoiding: 종료 직전 약한 이의 제기 후 체크리스트 기록으로 절충."
              : "Compromising/Avoiding: late reservation traded for a setup checklist note.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "이번 회의에서 당신은 문제의 핵심을 정확히 짚는 분석가였지만, 일정·위계 프레임 앞에서는 끝까지 버티지 않았어요."
          : "You spotted the study's real validity risks, yet stepped back whenever schedule or hierarchy pressure entered.",
        signature: ko
          ? "논의의 약한 고리를 데이터 근거와 함께 짚어내지만, 상대가 실행 속도를 내세우면 반론을 보류하고 한 발 물러섭니다."
          : "You anchor critiques in evidence, then yield when urgency or external commitments are framed as constraints.",
        strengths: [
          {
            text: ko
              ? "검증 누락과 모집 편향처럼 빠른 결정에 묻히기 쉬운 연구 타당성 리스크를 짚어냈어요."
              : "Caught validity and recruitment blind spots that rapid execution would otherwise overlook.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "일정 압박이 언급되는 순간 '최소 조건'조차 요구하지 않고 논의를 넘기는 패턴이 보였어요."
              : "Once timeline urgency was raised, you dropped the point without negotiating a minimum guard.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "말끝을 흐리며 우려를 내놓으면 상대는 '참고할 메모' 정도로만 듣고 결정을 그대로 닫을 수 있어요."
              : "Trailing off near meeting close lets teammates hear a minor caveat instead of a decision gate.",
            evidenceMomentIds: ["moment-3"],
          },
        ],
        openQuestions: ko
          ? [
              "다음에 '나중에 챙기자'는 답이 돌아올 때, 30초 안에 합의할 수 있는 최소 기준 한 가지는 무엇일까요?",
            ]
          : [
              "When a risk gets deferred to 'setup later,' what single stop-criterion could you ask to lock in 30 seconds?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "리드가 '일정 때문에 나중에 조정하자'고 정리하려 할 때"
            : "When the lead defers a concern to 'handle during setup later'",
          thenMove: ko
            ? "파일럿은 이대로 가되, 딱 하나 '이 조건이 깨지면 멈춘다'는 기준만 지금 정하고 넘어가도 될까요?"
            : "I'm fine keeping the timeline—can we name the one threshold that would tell us to pause once we start?",
          motivatedByMomentIds: ["moment-1", "moment-3"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "일정을 멈추지 않으면서도 검증 기준이 단순 메모가 아니라 실행 조건으로 남습니다."
            : "Keeps momentum intact while turning a soft caveat into a shared quality check.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "회의 종료 직전 찝찝한 리스크가 아직 입 밖으로 안 나왔을 때"
            : "When an unresolved risk feels awkward to bring up right before close",
          thenMove: ko
            ? "마치기 전에 1분만, 이 부분 기준만 정하면 저는 완전히 편해질 것 같아요."
            : "Before we wrap, taking 60 seconds on one boundary here will let me sign off cleanly.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "상대가 단순 넋두리가 아니라 공식 결정 요청으로 받아들일 여지가 커집니다."
            : "Signals a concrete sign-off condition rather than an optional afterthought.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isMinjun) {
    return {
      meetingTitle: ko ? "파일럿 방향 결정 회의" : "Pilot Direction Meeting",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "질문으로 갈등을 부드럽게 잇는 윤활유 역할을 했지만, 정작 본인이 지지하던 B안은 일정 반박 한 턴 만에 접었어요.",
            strengthSide: "탐색 질문으로 지수 님의 구체적 근거를 끌어내고 대화를 매끄럽게 유지했어요.",
            costSide: "지도교수 보고 일정을 듣자마자 '그럼 A가 낫겠네요'로 한 번에 물러나 B안의 핵심 장점이 묻혔어요.",
          }
        : {
            tradeoffSummary:
              "You kept the room constructive with curious questions, yet folded your own Option B argument in a single turn.",
            strengthSide: "Asked concrete questions that helped Jisu articulate the half-day validation estimate.",
            costSide: "Immediately conceded to Option A once an external timeline was raised, leaving your data-quality point behind.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: quietSpeaker,
        evidence: ko
          ? `${quietSpeaker} 님은 22:19에 질문하려다 끊긴 뒤 거의 최소 맞장구만 남겼어요.`
          : `${quietSpeaker} was interrupted at 22:19 and responded mostly in one-word acknowledgements.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "시간 질문으로 근거는 끌어냈지만 결론엔 침묵" : "Asked a clarifying question, stayed quiet on lock",
          signalType: "silent-exit",
          observation: ko
            ? `${focusPerson} 님이 소요 시간을 물어 논의가 구체화됐지만, ${leadSpeaker} 님이 곧바로 A안 고정을 선언할 때는 별다른 입장을 내지 않았어요.`
            : `${focusPerson} surfaced the half-day validation estimate via a question, then stayed silent when ${leadSpeaker} locked Option A.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 추가 반대가 없다고 해석하고 A안 트랙을 확정했어요.`
            : `${leadSpeaker} read the silence as consent and closed the Option A decision.`,
          reflectionPrompt: ko
            ? "그 질문은 중립적인 확인이었나요, 아니면 검증이 필요하다는 신호를 보내려던 거였나요?"
            : "Was your timing question neutral curiosity, or an indirect nudge toward validating first?",
          starterIntents: ko
            ? [
                "반나절이면 해볼 만하다는 걸 보여주려 했다",
                "중립적으로 소요 시간만 확인하고 싶었다",
                "분위기가 굳을까 봐 직접 반대는 피했다",
              ]
            : [
                "I hoped showing it took only half a day would keep validation alive",
                "I was purely checking effort neutrally",
                "I avoided direct pushback to keep the meeting smooth",
              ],
          internalAnalysis: {
            ipaFunctions: ["question", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Question → Silence: 간접 질문 후 리드의 결정 선언에 침묵."
              : "Question → Silence: probing question followed by silence at decision lock.",
            confidence: "medium",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "B안을 다시 꺼냈다가 한 턴 만에 철회" : "Reopened Option B, conceded in one turn",
          signalType: "quick-concession",
          observation: ko
            ? `14:15에 비교 데이터 품질을 근거로 B안을 다시 올렸지만, ${leadSpeaker} 님이 지도교수 일정을 언급하자 바로 다음 턴(15:09)에 A안으로 동의했어요.`
            : `At 14:15 you revived Option B for cleaner data, yet one turn later (15:09) you agreed Option A was probably better.`,
          otherSpeakerShift: ko
            ? `${quietSpeaker} 님까지 짧은 '음... 네'로 따라오며 대안 탐색이 완전히 닫혔어요.`
            : `${quietSpeaker} echoed with a minimal 'Sure,' sealing off Option B completely.`,
          reflectionPrompt: ko
            ? "15:09에 정말 설득이 된 거였나요, 아니면 이미 정해진 일정 앞에서 논쟁을 줄이려던 거였나요?"
            : "At 15:09 were you genuinely persuaded, or ending friction once you heard the deadline?",
          starterIntents: ko
            ? [
                "지도교수 일정이 이미 잡혔다면 현실적으로 무리라고 납득했다",
                "이견을 길게 끌고 싶지 않아 먼저 맞췄다",
                "데이터 품질을 A안에서 보완할 방법을 묻고 싶었는데 놓쳤다",
              ]
            : [
                "Once the advisor milestone was fixed, Option A genuinely made sense",
                "I wanted to keep relationships smooth rather than extend debate",
                "I wanted to ask how Option A could preserve clean comparison data",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 외부 일정 언급 1턴 만에 대안 제안 철회."
              : "Competing → Accommodating: withdrew Option B one turn after timeline objection.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "이번 회의에서 당신은 대화를 부드럽게 여는 탐색가였지만, 결정이 부딪히는 순간에는 본인 판단을 먼저 접었어요."
          : "You opened productive space with questions, yet yielded your own substantive preference at the first sign of schedule friction.",
        signature: ko
          ? "상대의 논점을 확인하는 질문으로 논의의 질을 높이지만, 일정이나 위계가 걸린 순간에는 조기 양보로 긴장을 해소합니다."
          : "You elevate reasoning through questions, then prioritize harmony via quick concession when authority or timelines enter.",
        strengths: [
          {
            text: ko
              ? "추상적 우려를 '시간이 얼마나 걸리냐'는 실행 질문으로 바꿔 논의를 구체화했어요."
              : "Turned abstract concerns into concrete effort questions that clarified trade-offs.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "본인이 꺼낸 대안(B안)의 핵심 이유를 A안에 이식할 기회까지 한 번에 양보했어요."
              : "Your fast concession abandoned not just Option B, but also its data-cleanliness requirement.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "부드러운 동조가 팀원들에겐 '데이터 품질 문제도 완전히 해소됐다'는 신호로 읽힐 수 있어요."
              : "Quick agreement signals to the room that your underlying data-quality concern no longer applies.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? [
              "일정 때문에 양보해야 할 때도, '내가 원래 챙기려던 가치 한 가지'를 남기는 질문은 무엇일까요?",
            ]
          : [
              "When you concede on timeline, how can you keep the underlying goal of your option alive?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "일정이나 보고 기한 때문에 내 대안을 접고 동의하려는 순간"
            : "When I am about to yield my alternative because of a timeline constraint",
          thenMove: ko
            ? "일정 기준으론 A안이 맞네요. 대신 B안에서 챙기려던 '데이터 비교 깔끔함' 한 가지만 A안에 어떻게 넣을 수 있을까요?"
            : "Timeline-wise A makes sense—how can we keep just that clean comparison property from B inside A?",
          motivatedByMomentIds: ["moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "협력적인 톤은 유지하면서도 당신이 본 본질적 가치가 최종 결정에 반영됩니다."
            : "Preserves harmony while ensuring your core insight still shapes the chosen plan.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isHyunah) {
    return {
      meetingTitle: ko ? "파일럿 방향 결정 회의" : "Pilot Direction Meeting",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "흐름을 거스르지 않는 안정적인 호흡을 유지했지만, 정작 꺼내려던 질문이 끊긴 뒤 끝내 다시 들어가지 못했어요.",
            strengthSide: "갈등이 길어지지 않게 합의를 지지하며 회의 마무리를 매끄럽게 도왔어요.",
            costSide: "22:19에 발언이 잘린 뒤 끝까지 침묵과 짧은 맞장구만 남기면서 당신의 관점이 전혀 기록되지 않았어요.",
          }
        : {
            tradeoffSummary:
              "You stayed aligned with the group pace, yet never reclaimed your thought after being cut off mid-sentence.",
            strengthSide: "Supported timely alignment without adding friction.",
            costSide: "After an interruption at 22:19, your voice narrowed to one-word replies, leaving your view unknown.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko
          ? `${focusPerson} 님의 발언은 대부분 짧은 동의('음... 네', '수고하셨습니다')였고, 유일한 질문 시도는 2초 만에 끊겼어요.`
          : `Most of ${focusPerson}'s turns were brief acknowledgements, and the one substantive entry was cut off in 2 seconds.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w3,
          title: ko ? "진입 시도 2초 만에 요약으로 끊김" : "Entry attempt interrupted within 2s",
          signalType: "cut-off-entry",
          observation: ko
            ? `22:19에 '저도 하나만 여쭤봐도 될—'로 들어갔지만 2초 뒤 ${leadSpeaker} 님이 전체 흐름 정리를 시작하며 질문이 끊겼고, 이후 다시 꺼내지 않았어요.`
            : `At 22:19 you began 'I was wondering if we could—', got paused for a summary 2 seconds later, and never reclaimed the turn.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 흐름 닫기 후 질문을 받는다고 했지만, 실제로는 바로 최종 확인으로 넘어갔어요.`
            : `${leadSpeaker} promised to come back for questions, then skipped straight to final alignment.`,
          reflectionPrompt: ko
            ? "그 순간 다시 말을 꺼내지 않은 건 '이미 해결된 질문'이라서였나요, 아니면 타이밍이 닫혔다고 느껴서였나요?"
            : "After the summary ended, did your question no longer apply, or did the floor feel closed?",
          starterIntents: ko
            ? [
                "지금 꺼내면 다 끝난 회의를 다시 여는 느낌이라 삼켰다",
                "요약 내용을 듣고 나니 궁금증이 어느 정도 풀렸다",
                "비대면/회의 분위기상 끼어들 틈을 못 잡았다",
              ]
            : [
                "It felt awkward to reopen the thread once everyone was wrapping up",
                "The summary partly answered what I wanted to ask",
                "I could not find an opening to jump back in",
              ],
          internalAnalysis: {
            ipaFunctions: ["question", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Interruption → Avoiding: 발화 진입 차단 후 재진입을 포기함."
              : "Interruption → Avoiding: cut-off entry was followed by full withdrawal.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w4,
          title: ko ? "마지막 확인에서 최소 응답으로 퇴장" : "Minimal acknowledgement at final alignment",
          signalType: "silent-exit",
          observation: ko
            ? `29:12 마무리까지 짧은 인사 외에 앞서 못 다한 질문을 꺼내지 않고 회의를 마쳤어요.`
            : `You exited at 29:12 with a brief acknowledgement without revisiting your interrupted question.`,
          otherSpeakerShift: ko
            ? "팀은 전원 합의된 회의로 인식한 채 파일럿 셋업으로 넘어갔어요."
            : "The team left assuming full alignment across all four members.",
          reflectionPrompt: ko
            ? "회의가 끝난 직후 '아까 그건 물어볼 걸' 하고 남은 질문이 있었나요?"
            : "Right after the call ended, was there a question you wished you had asked out loud?",
          starterIntents: ko
            ? [
                "끝나고 메신저로 따로 묻는 게 편할 것 같았다",
                "별도 질문 없이 동의했다",
                "발언할 타이밍을 미리 잡아달라고 하고 싶었다",
              ]
            : [
                "I planned to ask privately in chat afterward",
                "I genuinely had nothing else to add",
                "I wished someone had checked back with me before closing",
              ],
          internalAnalysis: {
            ipaFunctions: ["agreement", "silence"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Accommodating/Silent exit: 미해결 질문을 남긴 채 표면 동의로 종료."
              : "Accommodating/Silent exit: closed with brief compliance.",
            confidence: "medium",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "이번 회의에서 당신은 분위기를 배려하는 조용한 관찰자였지만, 한 번 끊긴 발언권을 되찾지 못해 존재감이 옅어졌어요."
          : "You kept the session smooth, yet once interrupted you yielded the floor completely.",
        signature: ko
          ? "합의를 방해하지 않으려 짧은 동의로 호흡을 맞추지만, 끼어들기가 발생하면 자기 질문을 뒤로 물리는 경향이 있습니다."
          : "You align softly with brief confirmations and tend to drop questions once the floor moves ahead.",
        strengths: [
          {
            text: ko
              ? "회의 일정과 맥락을 빠르게 수긍하며 팀의 전진을 방해하지 않았어요."
              : "Tracked timeline constraints smoothly without creating side-track friction.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "당신 스스로 '나중에 말하자'며 물러나는 사이, 팀은 합의가 끝났다고 오해할 수 있어요."
              : "Stepping back silently leads teammates to assume you had no remaining questions.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "회의 중 2초 만에 끊긴 질문은 상대도 잊어버리기 쉬워서, 다시 한 번 손을 들지 않으면 영영 묻힙니다."
              : "Brief interruptions are often forgotten by the lead unless reclaimed before close.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        openQuestions: ko
          ? ["요약 직후 딱 한 문장으로 '아까 질문 하나만' 하고 되찾으려면 어떤 표현이 가장 덜 부담스러울까요?"]
          : ["What low-friction phrase helps you reclaim an interrupted question right before sign-off?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 말이 끊긴 뒤 상대가 '일단 정리하고 받을게요' 하고 그냥 끝내려 할 때"
            : "When my interrupted turn is about to be skipped at meeting close",
          thenMove: ko
            ? "마치기 전에 아까 꺼내려던 것 15초만 짚고 가도 될까요?"
            : "Before we close, could I take 15 seconds for the question I started earlier?",
          motivatedByMomentIds: ["moment-1"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "분위기를 깨지 않으면서도 끊겼던 발언권과 팀의 실제 합의를 되찾아옵니다."
            : "Reclaims your voice politely without derailing the team's wrap-up.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Default: Suhwan / 수환 (pace-setter)
  return {
    meetingTitle: ko ? "파일럿 방향 결정 회의" : "Pilot Direction Meeting",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "혼란스러운 선택지를 30분 안에 A안으로 닫은 추진력이 강점이지만, 그 속도가 동료들의 이견을 '나중에 할 메모'로 조기 종료시켰어요.",
          strengthSide: "마감 압박 속에서 모호함을 빠르게 정리하고 파일럿 착수 일정을 지켜냈어요.",
          costSide: "우려가 제기된 세 번의 순간 모두 1턴 안에 일정 프레임으로 덮으면서 다른 목소리가 검증될 틈이 좁아졌어요.",
        }
      : {
          tradeoffSummary:
            "Your speed locked a clear pilot track on time, yet that same urgency closed dissenting questions within one turn.",
          strengthSide: "Turned competing preferences into a firm decision before next week's deadline.",
          costSide: "Three separate concerns were deferred or closed via schedule framing before being stress-tested.",
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: quietSpeaker,
      evidence: ko
        ? `${quietSpeaker} 님은 22:19에 질문하려다 2초 만에 끊긴 뒤 끝까지 '네 / 수고하셨습니다'만 남겼어요.`
        : `${quietSpeaker} was cut off 2 seconds into a question at 22:19 and only gave brief sign-offs afterward.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko ? "검증 리스크 제기 1턴 만에 일정으로 보류" : "Validation risk deferred within one turn",
        signalType: "deferred-concern",
        observation: ko
          ? `${jisuSpeaker} 님이 프롬프트 검증 누락 리스크를 꺼냈고 ${minjunSpeaker} 님이 '반나절' 소요까지 물었지만, ${focusPerson} 님은 일정 압박을 들어 A안 고정으로 회의를 밀었어요.`
          : `${jisuSpeaker} flagged unvalidated prompts and ${minjunSpeaker} priced the check at half a day, yet you locked Option A around schedule urgency.`,
        otherSpeakerShift: ko
          ? `${jisuSpeaker} 님은 더 반론하지 않았고, ${quietSpeaker} 님은 '일정 생각하면 이해돼요'라며 수긍으로 물러났어요.`
          : `${jisuSpeaker} stopped pressing, and ${quietSpeaker} immediately backed down citing the timeline.`,
        reflectionPrompt: ko
          ? "그 순간 반나절 검증을 미루고 A안을 고정한 가장 큰 이유는 무엇이었나요?"
          : "What was the main reason you locked Option A instead of spending half a day on checks?",
        starterIntents: ko
          ? [
              "이번 주 안에 방향을 못 잡으면 다음 주 파일럿 자체가 밀린다고 봤다",
              "검증 이슈는 파일럿 도중에도 충분히 고칠 수 있는 부차 문제라 생각했다",
              "돌아보니 '최소 검증 기준' 한 줄이라도 합의하고 갔으면 좋았겠다",
            ]
          : [
              "Missing this week's cutoff would push the entire pilot back",
              "I genuinely believed prompt tuning could happen live during the pilot",
              "Looking back, agreeing on one stop-criterion first would have been safer",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 리드의 일정 재프레이밍 직후 검증 우려가 철회됨."
            : "Competing → Accommodating: timeline reframe ended exploration of validation risk.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko ? "외부 보고 일정을 꺼내자 B안 지지자가 한 턴 만에 양보" : "Alternative collapsed after advisor timeline note",
        signalType: "quick-concession",
        observation: ko
          ? `${minjunSpeaker} 님과 ${jisuSpeaker} 님이 B안의 데이터 비교 장점을 짚자, ${focusPerson} 님이 '지도교수님께 이미 보고된 일정'을 들어 B안을 배제했어요.`
          : `When ${minjunSpeaker} and ${jisuSpeaker} highlighted Option B's cleaner data, you cited the advisor milestone already communicated.`,
        otherSpeakerShift: ko
          ? `${minjunSpeaker} 님은 불과 한 턴 만에 '그럼 A안이 낫겠네요'로 선회했고, ${quietSpeaker} 님은 '음... 네'로 말을 줄였어요.`
          : `${minjunSpeaker} conceded on the very next turn ('Then A is probably better'), and ${quietSpeaker} shrank to 'Sure.'`,
        reflectionPrompt: ko
          ? "외부 보고 일정을 꺼낸 건 사실 전달이었나요, 아니면 B안 논의를 여기서 닫으려는 신호였나요?"
          : "When you brought up the advisor date, were you sharing a constraint or closing Option B?",
        starterIntents: ko
          ? [
              "실제로 외부 약속이 잡혀 있어서 현실적 제약을 공유해야 했다",
              "논의가 원점으로 돌아가는 걸 막고 빨리 수렴시키고 싶었다",
              "상대가 한 번에 접을 줄 몰랐고, A안에서 데이터 보완책은 듣고 싶었다",
            ]
          : [
              "The external date was a real constraint the team had to factor in",
              "I wanted to keep the meeting from looping back to square one",
              "I did not expect them to fold immediately—I still wanted B's data insight",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "information"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 위계/외부 일정 언급 직후 대안 제안자가 즉시 양보."
            : "Competing → Accommodating: citing advisor commitment ended Option B in one turn.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko ? "요약을 시작하며 동료의 질문 진입을 2초 만에 차단" : "Cut off teammate's entry during wrap-up",
        signalType: "cut-off-entry",
        observation: ko
          ? `22:19에 ${quietSpeaker} 님이 '저도 하나만 여쭤봐도 될—' 하고 들어오는 순간 2초 만에 '잠깐만요, 전체 흐름부터 닫고'라며 요약으로 넘어갔어요.`
          : `At 22:19, 2 seconds after ${quietSpeaker} started 'I was wondering if we could—', you paused them to finish the summary.`,
        otherSpeakerShift: ko
          ? `이후 끝까지 질문을 다시 부르지 않았고, ${quietSpeaker} 님은 종료 시점에 짧은 인사만 남겼어요.`
          : `You never circled back to their question, and ${quietSpeaker} said almost nothing until sign-off.`,
        reflectionPrompt: ko
          ? "이 순간 말이 겹친 걸 인지하셨나요, 아니면 정리 끝내고 받으려다 놓치신 건가요?"
          : "Did you notice cutting off that entry, or simply forget to circle back after summarizing?",
        starterIntents: ko
          ? [
              "내 요약을 먼저 끝내고 질문을 받을 생각이었는데 깜빡 잊었다",
              "회의 종료 시간이 다 돼서 마무리부터 해야 한다고 느꼈다",
              "그 순간 말이 끊겼다는 것 자체를 거의 의식하지 못했다",
            ]
          : [
              "I meant to finish my summary and come back, then forgot",
              "We were running out of time so I prioritized closing",
              "I barely noticed that they had started speaking",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: "avoiding",
          tkiDyadPattern: ko
            ? "Interruption → Avoiding: 발화권 차단 후 재호출 없이 종료."
            : "Interruption → Avoiding: paused teammate entry and moved past without return.",
          confidence: "high",
        },
      },
    ],
    collaboratorPortrait: {
      headline: ko
        ? "이번 회의에서 당신은 표류를 막는 페이스세터였지만, 일정·보고 프레임을 쓰는 순간 동료의 이견을 예상보다 빨리 닫았어요."
        : "You acted as a crisp pace-setter against drift, yet your timeline framing closed dissent faster than you may have realized.",
      signature: ko
        ? "우려나 대안을 실행 제약(일정·보고 기한)으로 번역해 한 번에 결정으로 수렴시킵니다. 실행력은 높지만, 조용한 반대나 늦게 열리는 질문이 문턱을 넘기 어렵습니다."
        : "You translate caveats into schedule constraints to keep one clear track; this drives execution but makes tentative dissent hard to sustain.",
      strengths: [
        {
          text: ko
            ? "선택지가 갈리는 회의에서 30분 안에 구체적 실행 트랙(A안)과 다음 셋업 일정까지 잠갔어요."
            : "Converged an open-ended option debate into a concrete track and next-week schedule in under 30 minutes.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "일정이나 외부 보고 기한을 꺼낸 직후, 동료들은 '타협점 탐색'이 아니라 '즉시 철회'로 반응했어요."
            : "Right after you invoked deadlines or advisor expectations, teammates folded rather than negotiating safeguards.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "'정리하고 질문 받겠다'고 말한 뒤 다시 부르지 않으면, 조용한 참여자는 끝내 질문을 못 꺼내고 퇴장해요."
            : "Deferring an interrupted question 'until after summary' without circling back leaves quieter teammates unheard.",
          evidenceMomentIds: ["moment-3"],
        },
      ],
      openQuestions: ko
        ? [
            "속도를 지키면서도, 일정 때문에 접힌 'B안의 데이터 장점'이나 '검증 기준' 하나만 건지려면 언제 멈춰야 할까요?",
          ]
        : [
            "Which single safeguard from the rejected option is worth 30 seconds before locking your fast track?",
          ],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내가 일정·마감 때문에 동료의 우려나 대안을 '나중에 보자'고 닫으려 할 때"
          : "When I'm about to defer a teammate's concern because of timeline pressure",
        thenMove: ko
          ? "일정은 A안으로 잡되, 방금 우려를 막을 딱 한 가지 안전장치만 30초 안에 정하고 넘어가죠."
          : "Let's keep the timeline on track—in 30 seconds, what is the one guardrail that makes that risk manageable?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "동료가 '기각당했다'고 느끼며 입을 닫는 대신, A안 안에서 자기 우려를 녹여낼 틈이 생깁니다."
          : "Invites analytical teammates to co-design a guardrail inside your decision rather than conceding silently.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "내가 요약을 시작할 때 누군가 말을 꺼내다 멈칫한 기색이 보일 때"
          : "When someone starts speaking right as I begin wrapping up",
          thenMove: ko
            ? "아, 잠깐만요 — 방금 꺼내려던 말씀 먼저 듣고 요약 닫겠습니다."
            : "Hold on—finish the thought you just started before I wrap up.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "조용한 참여자가 끝내 질문 없이 나가는 침묵 이탈을 막습니다."
          : "Reclaims the interrupted entry before the closing momentum seals the room.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}

function buildCritiquePresetMock(
  turns: TranscriptTurn[],
  speakers: { name: string; turnCount: number; charCount: number }[],
  focusPerson: string,
  lang: "en" | "ko",
): AnalysisResult {
  const ko = lang === "ko";
  const w1 = sliceTurns(turns, 1, Math.min(4, turns.length - 1));
  const w2 = sliceTurns(turns, Math.min(5, turns.length - 1), Math.min(8, turns.length - 1));
  const w3 = sliceTurns(turns, Math.min(9, turns.length - 1), Math.min(12, turns.length - 1));

  const donghyun = turns.find((t) => /donghyun|동현/i.test(t.speaker))?.speaker ?? (ko ? "동현" : "Donghyun");
  const yuna = turns.find((t) => /yuna|유나/i.test(t.speaker))?.speaker ?? (ko ? "유나" : "Yuna");

  const isDonghyun = isSameSpeaker(focusPerson, donghyun);
  if (isDonghyun) {
    return buildGenericTranscriptMock(turns, speakers, focusPerson, lang);
  }

  return {
    meetingTitle: ko ? "온보딩 디자인 리뷰 회의" : "Onboarding Design Critique",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "팀의 속도와 매끄러운 합의를 지켜냈지만, 핵심 사용자 경험 우려 세 건을 모두 질문형으로 부드럽게 던진 뒤 한 턴 만에 양보했어요.",
          strengthSide: "공격적이지 않은 어조로 사용자 관점의 핵심 쟁점(가이드 길이·알림 타이밍)을 정확히 짚었어요.",
          costSide: "상대가 수치나 요청을 언급하자마자 '그럼 그렇게 가죠'로 물러나면서 디자인 오너십까지 넘겨주었어요.",
        }
      : {
          tradeoffSummary:
            "You kept the critique collegial and friction-free, yet folded three UX reservations—and task ownership—within a single turn each.",
          strengthSide: "Identified real onboarding UX risks (cognitive load and permission timing) cleanly.",
          costSide: "Framed every critique tentatively and conceded as soon as growth metrics or confidence were cited.",
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: focusPerson,
      evidence: ko
        ? `${focusPerson} 님은 세 번의 쟁점 모두 마지막 턴을 '네, 좋아요 / 알겠습니다'로 닫으며 본인의 초기 제안을 철회했어요.`
        : `${focusPerson} closed all three decision moments with brief concessions ('Okay, sounds good') despite raising concerns first.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko ? "초기 화면 부담감을 질문으로 돌렸다가 즉시 수긍" : "Softened screen-load critique and yielded quickly",
        signalType: "softened-stance",
        observation: ko
          ? `${yuna} 님이 의견을 묻자 '너무 길다고 느끼지는 않을까'라며 조심스레 꺼냈고, ${donghyun} 님이 퍼널 데이터를 언급하자 바로 '그게 맞겠네요'로 물러났어요.`
          : `When invited to critique, you phrased cognitive-load concern tentatively, then agreed immediately once ${donghyun} cited funnel data.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 시안에 대한 UX 수정 논의 없이 다음 안건으로 바로 넘어갔어요.`
          : `${donghyun} moved straight ahead with the original screen without revisiting copy density.`,
        reflectionPrompt: ko
          ? "퍼널 데이터를 들었을 때 진짜로 설득되셨나요, 아니면 데이터 앞에서 디자인 직관을 밀기 어려우셨나요?"
          : "Did the funnel data fully resolve your worry, or did it feel hard to push back with UX intuition?",
        starterIntents: ko
          ? [
              "데이터 근거가 있으니 일단 해보는 게 맞다고 생각했다",
              "확실한 대체 데이터 없이 반론하기 부담스러웠다",
              "3줄 카피라도 실제 화면에선 답답할 수 있다는 말은 더 하고 싶었다",
            ]
          : [
              "Given the funnel data, testing it felt reasonable",
              "It felt hard to push back on qualitative feel against metrics",
              "I still thought three lines could feel heavy in practice",
            ],
        internalAnalysis: {
          ipaFunctions: ["opinion", "question", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 데이터 반박 1턴 만에 디자인 우려 철회."
            : "Competing → Accommodating: UX caveat folded one turn after metric rebuttal.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko ? "알림 권한 타이밍 의견을 '어쩔 수 없을까요?'로 스스로 닫음" : "Pre-conceded on notification timing before rebuttal",
        signalType: "quick-concession",
        observation: ko
          ? `'첫 작업 뒤가 맥락상 맞다'고 말하면서도 같은 문장 끝에 '어쩔 수 없을까요?'를 붙여 스스로 양보의 출구를 먼저 열어뒀어요.`
          : `You stated after-first-task fits better, yet ended the same turn with 'maybe we can't?'—pre-opening the exit to yield.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 그 출구를 그대로 받아 가입 직후 푸시 요청으로 확정했어요.`
          : `${donghyun} took that opening immediately and locked permission right after sign-up.`,
        reflectionPrompt: ko
          ? "의견 뒤에 '어쩔 수 없을까요'를 덧붙일 때 어떤 관계적 계산이 작동했나요?"
          : "What prompted ending your own UX stance with 'maybe we can't?' before hearing a counter-argument?",
        starterIntents: ko
          ? [
              "다른 팀 요청과 부딪히는 걸 피하고 싶었다",
              "내 선호를 강하게 고집하는 사람처럼 보이고 싶지 않았다",
              "조건부 테스트(A/B나 1주 후 점검)라도 제안할 걸 놓쳤다",
            ]
          : [
              "I did not want to clash with another team's request",
              "I avoided sounding rigid about a single detail",
              "I missed proposing a timed check instead of a full concession",
            ],
        internalAnalysis: {
          ipaFunctions: ["opinion", "question", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Self-hedged Accommodation: 반박 전부터 상대 수용을 전제함."
            : "Self-hedged Accommodation: offered concession before the other party pushed back.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko ? "작업 오너십 배분에서 말끝이 끊기며 QA로 물러남" : "Cut off during task ownership and shifted to QA",
        signalType: "cut-off-entry",
        observation: ko
          ? `'제가 봐도 되는데, 동현 님이 흐름을 잘 아시니까—'에서 말이 끊기며 ${donghyun} 님이 초안까지 가져갔고, 당신은 '네, 알겠습니다'로 수락했어요.`
          : `Starting 'I could take a pass, or since Donghyun knows...' trailed off; ${donghyun} took the whole draft and assigned you QA.`,
        otherSpeakerShift: ko
          ? `사실상 온보딩 전체 카피와 인터랙션 결정권이 ${donghyun} 님 쪽으로 완전히 넘어갔어요.`
          : `Full drafting ownership shifted away from you while the sprint scope closed.`,
        reflectionPrompt: ko
          ? "실제로 초안을 맡고 싶으셨나요, 아니면 선뜻 가져가줘서 다행이었나요?"
          : "Did you actually want to co-own the draft, or were you relieved to hand it off?",
        starterIntents: ko
          ? [
              "내가 챙겨야 할 영역이었는데 양보하는 습관 때문에 놓쳤다",
              "업무량 생각하면 맡겨두는 게 현실적이라 판단했다",
              "공동 작업(카피만 내가 보기)을 말하려다 타이밍을 놓쳤다",
            ]
          : [
              "I wanted to own it but yielded out of habit",
              "Handing off saved bandwidth I needed elsewhere",
              "I meant to propose splitting copy and flow but trailed off",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Accommodating: 역할 양보 단서를 먼저 꺼내면서 주도권이 이동함."
            : "Accommodating: trailing qualifier invited immediate takeover of ownership.",
          confidence: "high",
        },
      },
    ],
    collaboratorPortrait: {
      headline: ko
        ? "이번 회의에서 당신은 배려 깊은 협업자였지만, 자기 의견을 꺼내는 문장 안에 이미 '물러날 출구'를 같이 넣어두었어요."
        : "You brought thoughtful UX critique, yet built an exit clause into nearly every opinion you voiced.",
      signature: ko
        ? "사용자 경험 문제를 정확히 보지만 '아닐까요 / 어쩔 수 없을까요' 같은 완충으로 자기 입장의 무게를 먼저 낮춘 뒤 한 턴 만에 합의합니다."
        : "You spot real user friction, soften it into tentative caveats, and concede quickly once metrics or momentum appear.",
      strengths: [
        {
          text: ko
            ? "마케팅 지표나 속도 논리에 가려진 신규 사용자 부담과 알림 맥락 문제를 정확히 짚었어요."
            : "Named concrete user-experience risks around onboarding friction and notification timing.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "의견 끝에 '어쩔 수 없을까요' 같은 양보 단서를 미리 달면, 팀원들은 당신의 우려가 가벼운 참고사항이라고 받아들여요."
            : "Pre-hedging opinions signals to teammates that your objection does not require resolving.",
          evidenceMomentIds: ["moment-2", "moment-3"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "디자인 오너십이 넘어가는 순간까지도 부드러운 맞장구로 답해, 상대는 당신이 그 결정에 완전히 만족한다고 생각해요."
            : "Agreeing smoothly at role handoff leaves teammates unaware if you still wanted creative ownership.",
          evidenceMomentIds: ["moment-3"],
        },
      ],
      openQuestions: ko
        ? ["'어쩔 수 없을까요?' 대신, 데이터/요청을 존중하면서도 내 기준을 남기는 한 문장은 무엇일까요?"]
        : ["How can you drop the trailing 'maybe we can't?' so your UX criterion stays on the table?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내 우려 뒤에 '어쩔 수 없겠죠 / 제 생각일 뿐이지만'을 붙이려는 순간"
          : "When I catch myself softening a critique with 'maybe we can't' or 'just my view'",
        thenMove: ko
          ? "지표 목표는 동의해요. 대신 첫 주 데이터를 볼 때 '이탈률'과 함께 '알림 거부율'도 같이 기준선으로 묶어두죠."
          : "I support the metric goal—let's pair onboarding completion with opt-out rate as our check after week one.",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "부드러운 태도는 유지하면서도 디자인 기준이 검증 지표로 살아남습니다."
          : "Keeps the tone collaborative while turning your intuition into an explicit decision guard.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "담당자를 정할 때 '상대가 더 잘 알 것 같아서' 한 발 빼려는 순간"
          : "When assigning ownership and I start yielding because 'they know it better'",
        thenMove: ko
          ? "흐름은 동현 님이 잡으시되, 첫 화면 카피랑 인터랙션 톤은 제가 초안 잡아서 맞추겠습니다."
          : "Let's split it: you frame the flow logic, and I'll draft the first-screen copy and micro-interactions.",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "눈치를 보느라 역할 전체를 넘기지 않고 내 기여 지점을 명확히 지킵니다."
          : "Prevents accidental handoff of work you actually want to shape.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}

function buildGenericTranscriptMock(
  turns: TranscriptTurn[],
  speakers: { name: string; turnCount: number; charCount: number }[],
  focusPerson: string,
  lang: "en" | "ko",
): AnalysisResult {
  const ko = lang === "ko";
  if (turns.length === 0) {
    return {
      meetingTitle: ko ? "샘플 회의" : "Sample Meeting",
      focusPerson,
      oneLineMirror: {
        tradeoffSummary: ko
          ? "기록이 비어 있어 대화를 기반으로 한 거울을 만들 수 없어요."
          : "No transcript turns were parsed yet.",
        strengthSide: ko ? "화자 이름이 포함된 회의록을 붙여넣어 주세요." : "Paste a speaker-labeled transcript to analyze.",
        costSide: ko ? "현재는 발화 데이터가 없습니다." : "No turn data available yet.",
      },
      dissentClosedCount: 0,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko ? "비교할 발화 데이터가 충분하지 않아요." : "Not enough turns to identify a constrained voice.",
      },
      moments: [],
      collaboratorPortrait: {
        headline: ko ? "분석할 발화가 아직 충분하지 않아요." : "Not enough turns yet to compose a portrait.",
        signature: ko ? "회의록을 입력하면 증거 기반 자화상이 구성됩니다." : "Add a transcript to construct an evidence-linked portrait.",
        strengths: [],
        pressures: [],
        blindSpots: [],
        openQuestions: [],
      },
      triggers: [],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Pick up to 3 candidate turn windows heuristically from the user's transcript
  const candidates: { start: number; end: number; signal: MomentSignalType }[] = [];
  const usedStarts = new Set<number>();

  turns.forEach((turn, idx) => {
    if (candidates.length >= 3) return;
    if (turn.isCutoffCandidate && !usedStarts.has(Math.max(0, idx - 1))) {
      const start = Math.max(0, idx - 1);
      usedStarts.add(start);
      candidates.push({
        start,
        end: Math.min(turns.length - 1, idx + 1),
        signal: "cut-off-entry",
      });
    }
  });

  turns.forEach((turn, idx) => {
    if (candidates.length >= 3) return;
    if (turn.isMinimalResponse && idx >= 2) {
      const start = Math.max(0, idx - 2);
      if (!usedStarts.has(start) && !usedStarts.has(start - 1)) {
        usedStarts.add(start);
        candidates.push({
          start,
          end: idx,
          signal: "quick-concession",
        });
      }
    }
  });

  if (candidates.length === 0) {
    const mid = Math.floor(turns.length / 2);
    candidates.push({ start: 0, end: Math.min(turns.length - 1, 2), signal: "deferred-concern" });
    if (turns.length >= 5) {
      candidates.push({
        start: Math.max(2, mid - 1),
        end: Math.min(turns.length - 1, mid + 1),
        signal: "softened-stance",
      });
    }
  }

  const quietCandidate =
    speakers.length > 1
      ? speakers[speakers.length - 1].name
      : turns[turns.length - 1].speaker;

  const moments: Moment[] = candidates.map((cand, idx) => {
    const w = sliceTurns(turns, cand.start, cand.end);
    const firstTurn = turns[cand.start];
    const lastTurn = turns[cand.end];
    const focusSpokeHere = turns
      .slice(cand.start, cand.end + 1)
      .some((t) => isSameSpeaker(t.speaker, focusPerson));

    return {
      id: `moment-${idx + 1}`,
      ...w,
      title: ko
        ? cand.signal === "cut-off-entry"
          ? "발언 전환 중 흐름이 끊긴 구간"
          : cand.signal === "quick-concession"
            ? "짧은 동의로 논의가 닫힌 구간"
            : "입장이 갈린 뒤 정리로 넘어간 구간"
        : cand.signal === "cut-off-entry"
          ? "Abrupt transition between speakers"
          : cand.signal === "quick-concession"
            ? "Fast wrap-up with minimal agreement"
            : "Divergence resolved quickly",
      signalType: cand.signal,
      observation: ko
        ? `${w.timestampStart}–${w.timestampEnd} 구간에서 ${firstTurn.speaker} 님의 발언 직후 ${lastTurn.speaker} 님 턴으로 이어지며 ${focusSpokeHere ? `${focusPerson} 님의 관여 속에서` : "주변 화자 간"} 논점이 빠르게 닫혔어요.`
        : `Between ${w.timestampStart} and ${w.timestampEnd}, the exchange shifted from ${firstTurn.speaker} to ${lastTurn.speaker} and closed quickly.`,
      otherSpeakerShift: ko
        ? `${lastTurn.speaker} 님의 반응 이후 추가 탐색 질문 없이 다음 흐름으로 넘어갔어요.`
        : `${lastTurn.speaker}'s turn marked the end of exploration on this thread.`,
      reflectionPrompt: ko
        ? `${focusPerson} 님, 이 구간이 이렇게 정리될 때 실제로 의도했던 방향과 같았나요?`
        : `${focusPerson}, did the way this moment closed match what you wanted in the room?`,
      starterIntents: ko
        ? [
            "흐름을 끊지 않고 빨리 합의하는 게 우선이었다",
            "사실 한 번 더 짚고 싶었지만 타이밍을 놓쳤다",
            "상대가 충분히 납득했다고 판단했다",
          ]
        : [
            "Keeping the meeting moving mattered most there",
            "I wanted to unpack it more but let the moment pass",
            "I thought everyone was genuinely aligned",
          ],
      internalAnalysis: {
        ipaFunctions: focusSpokeHere ? ["proposal", "opinion"] : ["silence"],
        tkiMode: cand.signal === "quick-concession" ? "accommodating" : "competing",
        tkiDyadPattern: ko
          ? "발화 전환 직후 짧은 합의로 수렴함."
          : "Rapid convergence after turn transition.",
        confidence: "medium",
      },
    };
  });

  const firstMomentId = moments[0]?.id ?? "moment-1";

  return {
    meetingTitle: ko ? "미팅 대화 거울 분석" : "Meeting Conversation Mirror",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary: `${focusPerson} 님 중심의 흐름에서는 합의를 빠르게 모으는 힘이 보이지만, 전환 직전 짧은 반응들이 더 탐색되지 못하고 닫혔을 가능성이 있어요.`,
          strengthSide: "논의를 한 방향으로 모으고 종료 시점까지 흐트러짐 없이 끌고 갔어요.",
          costSide: "발언이 겹치거나 짧은 '네/알겠습니다'로 넘어간 순간의 속내가 확인되지 않았어요.",
        }
      : {
          tradeoffSummary: `Around ${focusPerson}, the meeting kept crisp forward pace, yet several quick shifts closed before quieter reactions unpacked.`,
          strengthSide: "Kept turns focused toward clear wrap-up points.",
          costSide: "Brief acknowledgements and rapid transitions left underlying doubts untested.",
        },
    dissentClosedCount: moments.length,
    constrainedVoice: {
      speaker: quietCandidate,
      evidence: ko
        ? `전체 기록에서 ${quietCandidate} 님의 발화 비중과 발언 길이가 가장 짧게 나타났어요.`
        : `${quietCandidate} had the lowest turn share and briefest responses in this transcript.`,
    },
    moments,
    collaboratorPortrait: {
      headline: ko
        ? `이번 회의에서 ${focusPerson} 님은 논의의 속도를 유지하는 대신 전환 구간의 짧은 신호를 지나쳤을 가능성이 있어요.`
        : `In this meeting ${focusPerson} maintained pace while potentially passing over subtle transition signals.`,
      signature: ko
        ? "핵심 쟁점을 빠르게 정리해 다음 단계로 넘기지만, 짧은 맞장구 뒤에 남은 이견을 확인하는 여백은 좁은 편이에요."
        : "You move exchanges cleanly toward closure, leaving less pause after short agreements.",
      strengths: [
        {
          text: ko
            ? "논의가 길어질 수 있는 구간에서 방향을 잃지 않고 진행했어요."
            : "Kept exchanges focused without losing track of the topic.",
          evidenceMomentIds: [firstMomentId],
        },
      ],
      pressures: [
        {
          text: ko
            ? "전환 직전 짧은 동의가 나왔을 때 진짜 합의인지 확인하지 않고 넘어가는 경향이 보여요."
            : "Treats quick compliance turns as settled agreement without double-checking.",
          evidenceMomentIds: [moments[moments.length - 1]?.id ?? firstMomentId],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? `${quietCandidate} 님처럼 발화가 짧은 참여자의 속내가 충분히 나오기 전에 다음 안건으로 넘어갔을 수 있어요.`
            : `Quieter voices like ${quietCandidate} may not get a second beat before the topic shifts.`,
          evidenceMomentIds: [firstMomentId],
        },
      ],
      openQuestions: ko
        ? ["표면상 동의가 나왔지만 실제로는 찜찜함이 남았을 것 같은 턴은 어디였나요?"]
        : ["Which brief agreement felt easiest to take at face value in the moment?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "누군가 짧은 '네/괜찮아요'로만 답하고 표정이나 맥락이 애매할 때"
          : "When a teammate gives only a brief agreement right before we move on",
        thenMove: ko
          ? "넘어가기 전에 10초만, 혹시 걸리는 부분이 하나라도 있으면 지금 꺼내주세요."
          : "Before we lock this, is there even one small concern worth naming for 10 seconds?",
        motivatedByMomentIds: [firstMomentId],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "관성적인 동의를 진짜 합의와 구분해낼 수 있습니다."
          : "Separates polite sign-offs from genuine agreement.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}
