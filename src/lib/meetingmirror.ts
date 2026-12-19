import {
  matchExactPresetId,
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
  pinFeels: Record<string, "aligned" | "unresolved" | "cutoff">;
  peekedTranscript: boolean;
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
    pinFeels: {},
    peekedTranscript: false,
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
  focusPerson = "Taeyun",
  lang: "en" | "ko" = "en",
): AnalysisResult {
  const parsed = parseTranscript(transcript);
  const turns = parsed.turns;
  const normalizedFocus = focusPerson.trim() || parsed.speakers[0]?.name || (lang === "ko" ? "태윤" : "Taeyun");

  const exactPresetId = matchExactPresetId(turns);

  if (exactPresetId === "advisor-scope") {
    return buildAdvisorPresetMock(turns, normalizedFocus, lang);
  }
  if (exactPresetId === "incident-retro") {
    return buildIncidentPresetMock(turns, normalizedFocus, lang);
  }
  if (exactPresetId === "pilot-direction") {
    return buildPilotPresetMock(turns, normalizedFocus, lang);
  }
  if (exactPresetId === "design-critique") {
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

  const concernStart = findIdx(/좌석|마이크|chairs|microphones/i, 1);
  const concernEnd = Math.min(turns.length - 1, concernStart + 4);

  const bStart = findIdx(/외부 카페|outside cafe/i, Math.min(7, turns.length - 1));
  const bEnd = Math.min(turns.length - 1, bStart + 4);

  const cutoffIdx = turns.findIndex((t) => t.isCutoffCandidate);
  const cutStart = cutoffIdx > 0 ? cutoffIdx - 1 : Math.min(13, Math.max(0, turns.length - 3));
  const cutEnd = Math.min(turns.length - 1, cutStart + 2);

  const closeStart = findIdx(/everyone good|이견 없으시죠|인원 제한|headcount/i, Math.max(0, turns.length - 5));
  const closeEnd = turns.length - 1;

  const w1 = sliceTurns(turns, concernStart, concernEnd);
  const w2 = sliceTurns(turns, bStart, bEnd);
  const w3 = sliceTurns(turns, cutStart, cutEnd);
  const w4 = sliceTurns(turns, closeStart, closeEnd);

  const quietSpeaker = turns.find((t) => /hyunah|현아/i.test(t.speaker))?.speaker ?? (ko ? "현아" : "Hyunah");
  const leadSpeaker = turns[0]?.speaker ?? (ko ? "태윤" : "Taeyun");
  const jisuSpeaker = turns.find((t) => /jisu|지수/i.test(t.speaker))?.speaker ?? (ko ? "지수" : "Jisu");
  const minjunSpeaker = turns.find((t) => /minjun|민준/i.test(t.speaker))?.speaker ?? (ko ? "민준" : "Minjun");

  if (isJisu) {
    return {
      meetingTitle: ko ? "다음 주 고객 체험 행사 준비" : "Planning next week's open demo event",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "좌석·마이크 확인 걱정을 가장 먼저 짚었지만, 일정 얘기가 나온 뒤에는 더 밀지 않고 한 발 물러섰어요.",
            strengthSide: "안내 전 좌석·마이크 점검과 선착순 인원 제한처럼 놓치기 쉬운 문제를 일찍 짚었어요.",
            costSide: "팀장이 '나중에 챙기자'고 할 때 다시 묻지 않아서, 걱정이 실제 준비 기준엔 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You spotted the setup risks early, yet stopped pressing once the timeline came up.",
            strengthSide: "Pointed out missing chair/mic checks and guest headcount caps before invites went out.",
            costSide: "When worries got pushed to next week's checklist, they never changed the plan.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: quietSpeaker,
        evidence: ko
          ? `${quietSpeaker} 님은 질문을 꺼내려다 2초 만에 말이 끊긴 뒤, 끝내 아무 말 없이 인사로 마쳤어요.`
          : `${quietSpeaker} got cut off mid-sentence before wrap-up and stayed quiet until the end.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "꺼낸 좌석·마이크 걱정이 당일로 미뤄졌어요" : "Chair and mic worry pushed to event day",
          signalType: "deferred-concern",
          observation: ko
            ? `${focusPerson} 님이 확인 없이 안내를 보내는 위험을 짚었지만, ${leadSpeaker} 님이 일정을 들며 '당일 아침에 맞추자'고 하자 그 자리에서 멈췄어요.`
            : `${focusPerson} raised a clear seating and sound check worry, then stopped pushing once ${leadSpeaker} deferred it to event morning.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 바로 다음 말에서 사내 라운지로 결정을 닫았고, 확인 시점은 정해지지 않았어요.`
            : `${leadSpeaker} locked the office lounge in the next reply without setting a check time.`,
          reflectionPrompt: ko
            ? "'당일 아침에 맞추자'는 말을 들었을 때, 속으로는 어떤 생각이 들었나요?"
            : "When the check got pushed to event morning, what made you hold back from pressing further?",
          starterIntents: ko
            ? [
                "일정을 깨면서까지 막을 일은 아니라고 봤어요",
                "더 밀면 분위기를 깨는 것처럼 보일까 봐 멈췄어요",
                "최소한 확인 시점만이라도 적고 넘어가고 싶었어요",
              ]
            : [
                "I did not think it warranted delaying the whole week",
                "I worried pushing again would slow down the room",
                "I wanted a quick check time written down before moving on",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "information", "silence"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 팀장의 일정 프레임 이후 운영 측이 재반론을 접음."
              : "Competing → Accommodating: practical concern yielded after timeline framing.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "외부 카페를 편든 뒤 조용히 물러났어요" : "Backed the outside cafe, then went quiet",
          signalType: "quick-concession",
          observation: ko
            ? `${minjunSpeaker} 님의 외부 카페 의견에 주차·길 안내로 힘을 보탰지만, 임원진 공유 날짜가 나오자 더 말하지 않았어요.`
            : `You backed ${minjunSpeaker}'s point on the outside cafe with parking ease, then stayed quiet once next Wednesday's date came up.`,
          otherSpeakerShift: ko
            ? `${minjunSpeaker} 님도 바로 사내 라운지로 돌아서면서 주차·길 안내 이야기가 빠졌어요.`
            : `${minjunSpeaker} gave in right afterward, dropping directions and guest arrival tips.`,
          reflectionPrompt: ko
            ? "사내 라운지로 가더라도 꼭 남기고 싶었던 손님 안내 기준이 있었나요?"
            : "Even in the office lounge, was there one arrival detail you wished had stayed on the table?",
          starterIntents: ko
            ? [
                "이미 공유된 날짜라 바꾸기 어렵다고 느꼈어요",
                "사내 라운지용 주차·출입구 안내를 꺼낼 틈을 놓쳤어요",
                "실제로 사내 라운지가 현실적이라고 납득했어요",
              ]
            : [
                "Since the date was shared, I felt it could not be reopened",
                "I missed the window to suggest adding parking directions to the invite",
                "I was genuinely convinced the office lounge made sense",
              ],
          internalAnalysis: {
            ipaFunctions: ["agreement", "information", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Avoiding: 공유된 일정이 언급되자 대안 방어를 중단."
              : "Avoiding: paused venue alternative defense once shared date was invoked.",
            confidence: "medium",
          },
        },
        {
          id: "moment-3",
          ...w4,
          title: ko ? "끝나기 직전 꺼낸 선착순 인원 제한 걱정" : "Late guest headcount cap worry",
          signalType: "softened-stance",
          observation: ko
            ? `끝날 무렵인 28:52에 선착순 인원 제한 걱정을 조심스럽게 꺼냈고, 준비 목록에 적겠다는 답만 듣고 마쳤어요.`
            : `Near close at 28:52 you voiced unease about having no guest headcount cap, and settled for a prep-list note.`,
          otherSpeakerShift: ko
            ? "아무도 몇 명까지 받을지 묻지 않은 채 바로 끝인사로 넘어갔어요."
            : "Nobody asked what the cap should be before wrapping up with quick goodbyes.",
          reflectionPrompt: ko
            ? "준비 목록에 한 줄 남긴 게 충분했나요, 아니면 찝찝함이 남았나요?"
            : "Did adding it to next week's prep list feel enough, or did the worry stay?",
          starterIntents: ko
            ? [
                "지금이라도 적어 두는 게 최선이라 생각했어요",
                "더 붙잡기엔 다들 회의를 끝내려는 분위기였어요",
                "실은 신청 열기 전에 꼭 인원 제한을 정했어야 했어요",
              ]
            : [
                "Getting it on the prep list felt like the practical move",
                "Everyone was visibly wrapping up so I kept it brief",
                "I actually wanted a clear headcount limit before opening sign-ups",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "silence"],
            tkiMode: "compromising",
            tkiDyadPattern: ko
              ? "Compromising/Avoiding: 종료 직전 약한 이의 제기 후 준비 목록 기록으로 절충."
              : "Compromising/Avoiding: late reservation traded for a prep-list note.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "현장의 핵심을 정확히 짚다가도, 일정 얘기가 나오면 끝까지 밀지 않고 물러서는 편이었어요."
          : "When schedule pressure came up, you tended to drop practical setup worries even after spotting them early.",
        signature: ko
          ? "지난 행사 경험을 바탕으로 위험을 잘 찾지만, 상대가 바쁜 일정을 앞세우면 더 요구하지 않고 한 발 물러서요."
          : "You anchor points in past event lessons, then step back when urgency or shared dates come up.",
        strengths: [
          {
            text: ko
              ? "빠른 결정에 묻히기 쉬운 좌석·마이크 확인과 인원 제한 문제를 미리 짚었어요."
              : "Caught seating, sound, and crowding blind spots that fast decisions often miss.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "일정 이야기가 나오자 '언제 확인할지'조차 정하지 않고 이야기를 넘겼어요."
              : "Once timeline urgency was raised, you dropped the point without locking a check time.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "말끝을 흐리며 걱정을 꺼내면 상대는 '참고할 메모'로만 듣고 결정을 그대로 닫아요."
              : "Trailing off near the end lets teammates hear a small note instead of something to settle now.",
            evidenceMomentIds: ["moment-3"],
          },
        ],
        openQuestions: ko
          ? [
              "다음에 '나중에 챙기자'는 답이 돌아오면, 30초 안에 맞출 확인 기준 하나는 무엇일까요?",
            ]
          : [
              "When a risk gets pushed to later, what single check time could you ask to lock in 30 seconds?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "팀장이 '일정 때문에 당일이나 나중에 맞추자'고 정리하려 할 때"
            : "When the lead pushes a setup worry to 'fix on the day'",
          thenMove: ko
            ? "장소는 이대로 가되, 안내 보내기 전에 좌석·마이크 확인 시점 하나만 지금 정하고 넘어가도 될까요?"
            : "I'm fine keeping the lounge—can we lock one quick chair and mic check before invites go out?",
          motivatedByMomentIds: ["moment-1", "moment-3"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "일정을 늦추지 않으면서도 점검 기준이 메모가 아니라 실행 조건으로 남아요."
            : "Keeps the schedule intact while turning a soft worry into a shared prep step.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "회의가 끝나기 직전 찝찝한 걱정이 아직 입 밖에 안 나왔을 때"
            : "When an open worry feels awkward to raise right before closing",
          thenMove: ko
            ? "마치기 전에 1분만, 선착순 인원 기준만 정하면 저는 마음이 편할 것 같아요."
            : "Before we wrap, taking 60 seconds to pick a guest cap will let me prep comfortably.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "상대가 단순 메모가 아니라 꼭 정해야 할 기준으로 받아들이기 쉬워져요."
            : "Signals a concrete prep limit rather than an optional afterthought.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isMinjun) {
    return {
      meetingTitle: ko ? "다음 주 고객 체험 행사 준비" : "Planning next week's open demo event",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "질문으로 대화를 부드럽게 이어 갔지만, 정작 본인이 꺼낸 외부 카페 장점은 날짜 얘기가 나오자 바로 접었어요.",
            strengthSide: "질문을 던져 지수 님의 오전 두 시간 점검 계획을 끌어내고 대화를 구체화했어요.",
            costSide: "공유된 날짜를 듣자마자 '그럼 사내 라운지가 맞겠네요'로 물러나서 주차·길 안내까지 묻혔어요.",
          }
        : {
            tradeoffSummary:
              "You kept the room warm with curious questions, yet dropped your own outside-cafe point right away.",
            strengthSide: "Asked concrete questions that helped Jisu spell out the two-hour morning check.",
            costSide: "Gave in to the lounge as soon as the shared date came up, leaving guest directions behind.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: quietSpeaker,
        evidence: ko
          ? `${quietSpeaker} 님은 22:19에 질문하려다 말이 끊긴 뒤 거의 짧은 맞장구만 남겼어요.`
          : `${quietSpeaker} got interrupted at 22:19 and only gave short replies afterward.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "질문으로 점검 시간은 끌어냈지만 결론엔 침묵했어요" : "Asked how long checks take, stayed quiet at lock",
          signalType: "silent-exit",
          observation: ko
            ? `${focusPerson} 님이 걸리는 시간을 물어 오전 두 시간이라는 답이 나왔지만, ${leadSpeaker} 님이 사내 라운지로 닫을 땐 말을 보태지 않았어요.`
            : `${focusPerson} surfaced the two-hour estimate via a question, then stayed quiet when ${leadSpeaker} locked the office lounge.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 더 반대가 없다고 보고 바로 안내를 보내는 쪽으로 닫았어요.`
            : `${leadSpeaker} read the silence as agreement and closed on the office lounge.`,
          reflectionPrompt: ko
            ? "그 질문은 단순 확인이었나요, 아니면 먼저 확인하자는 신호를 보내려던 거였나요?"
            : "Was your timing question neutral curiosity, or a gentle nudge to check first?",
          starterIntents: ko
            ? [
                "두 시간이면 해볼 만하다는 걸 보여 주려 했어요",
                "중립적으로 걸리는 시간만 확인하고 싶었어요",
                "분위기가 굳을까 봐 직접 반대는 피했어요",
              ]
            : [
                "I hoped showing it took only two hours would keep the check alive",
                "I was purely checking effort neutrally",
                "I avoided direct pushback to keep the meeting smooth",
              ],
          internalAnalysis: {
            ipaFunctions: ["question", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Question → Silence: 간접 질문 후 팀장의 결정 선언에 침묵."
              : "Question → Silence: probing question followed by silence at decision lock.",
            confidence: "medium",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "외부 카페를 다시 꺼냈다가 바로 다음 말에서 접었어요" : "Reopened the cafe idea, then gave in right away",
          signalType: "quick-concession",
          observation: ko
            ? `14:15에 손님 맞이 분위기를 들며 외부 카페를 다시 꺼냈지만, ${leadSpeaker} 님이 공유된 날짜를 꺼내자 15:09에 곧장 동의했어요.`
            : `At 14:15 you revived the outside cafe for guests and photos, yet by 15:09 you agreed the lounge was probably better.`,
          otherSpeakerShift: ko
            ? `${quietSpeaker} 님까지 짧은 '음... 네'로 따라오며 다른 안을 찾아보는 이야기가 완전히 닫혔어요.`
            : `${quietSpeaker} echoed with a brief 'Sure,' closing off guest-arrival ideas completely.`,
          reflectionPrompt: ko
            ? "15:09에 정말 설득이 된 거였나요, 아니면 정해진 날짜 앞에서 논쟁을 줄이려던 거였나요?"
            : "At 15:09 were you truly convinced, or ending friction once you heard the date?",
          starterIntents: ko
            ? [
                "임원진에 날짜가 이미 공유됐다면 어렵다고 납득했어요",
                "이견을 길게 끌고 싶지 않아서 먼저 맞췄어요",
                "사내 라운지에서 주차·길 안내를 챙길 방법을 묻고 싶었어요",
              ]
            : [
                "Once next Wednesday was shared, the lounge genuinely made sense",
                "I wanted to keep things smooth rather than extend debate",
                "I wanted to ask how invites would cover parking and entrance directions",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 외부 일정 언급 1턴 만에 대안 제안 철회."
              : "Competing → Accommodating: withdrew cafe option one turn after date objection.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "질문으로 대화를 부드럽게 열다가도, 공유된 날짜 얘기가 나오면 내 생각을 먼저 접는 편이었어요."
          : "When schedule pressure came up, you tended to drop guest-experience ideas even after opening helpful questions.",
        signature: ko
          ? "상대 생각을 묻는 질문으로 대화를 돕지만, 일정이 걸린 순간에는 먼저 양보해 긴장을 풀어요."
          : "You lift the conversation with questions, then give way fast when dates come up.",
        strengths: [
          {
            text: ko
              ? "막연한 걱정을 '시간이 얼마나 걸리냐'는 질문으로 바꿔 이야기를 구체화했어요."
              : "Turned vague worries into concrete timing questions that clarified the choice.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "외부 카페를 접으면서 손님 주차·길 안내를 챙길 기회까지 한 번에 양보했어요."
              : "Giving in fast left behind easy parking and entrance directions for guests too.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "부드럽게 고개를 끄덕이면 팀원들은 '손님 안내 걱정도 다 풀렸구나'라고 받아들이기 쉬워요."
              : "Quick agreement signals to the room that your guest-arrival worry is completely gone.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? [
              "일정 때문에 양보할 때도, '내가 원래 챙기려던 손님 안내 하나'를 남기는 질문은 무엇일까요?",
            ]
          : [
              "When you give in on the date, how can you keep the guest-friendly detail alive?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "일정이나 공유된 날짜 때문에 내 대안을 접고 동의하려는 순간"
            : "When I am about to drop my venue idea because of a shared date",
          thenMove: ko
            ? "일정으론 사내 라운지가 맞네요. 대신 손님이 헤매지 않게 주차랑 길 안내만 초대 메일에 어떻게 넣을까요?"
            : "Date-wise the lounge makes sense—how can we add clear parking and entrance directions to the invite?",
          motivatedByMomentIds: ["moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "부드러운 분위기는 지키면서도 당신이 본 중요한 손님 배려가 최종 안내에 들어가요."
            : "Keeps things friendly while making sure guest arrival tips still make it into the invite.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isHyunah) {
    return {
      meetingTitle: ko ? "다음 주 고객 체험 행사 준비" : "Planning next week's open demo event",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "분위기를 거스르지 않고 호흡을 맞췄지만, 꺼내려던 현장 질문이 끊긴 뒤 끝내 다시 말하지 못했어요.",
            strengthSide: "갈등이 길어지지 않게 합의를 도우며 회의 마무리를 매끄럽게 만들었어요.",
            costSide: "22:19에 말이 잘린 뒤 끝까지 짧은 맞장구만 남기면서 현장 질문이 전혀 전해지지 못했어요.",
          }
        : {
            tradeoffSummary:
              "You stayed aligned with the room's pace, yet never got your question back after being cut off mid-sentence.",
            strengthSide: "Supported smooth agreement without adding friction.",
            costSide: "After an interruption at 22:19, you kept to one-word replies, leaving your floor question unheard.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko
          ? `${focusPerson} 님은 대부분 짧은 동의('음... 네', '수고하셨습니다')만 남겼고, 유일한 질문 시도는 2초 만에 끊겼어요.`
          : `Most of ${focusPerson}'s remarks were short agreements, and the one real question got cut off in 2 seconds.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w3,
          title: ko ? "질문을 꺼내려다 2초 만에 말이 끊겼어요" : "Question attempt cut off within 2s",
          signalType: "cut-off-entry",
          observation: ko
            ? `22:19에 '저도 당일 손님 질문 받는 시간만 하나 여쭤봐도 될—' 하고 시작했지만, 2초 뒤 ${leadSpeaker} 님이 전체 순서를 닫으며 끊겼고 다시 꺼내지 않았어요.`
            : `At 22:19 you started 'Could we leave a short slot for guest questions before—', got paused for a wrap-up 2 seconds later, and never reclaimed the floor.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 정리 뒤에 질문을 받겠다고 했지만, 바로 마지막 확인으로 넘어갔어요.`
            : `${leadSpeaker} promised to come back for questions, then skipped straight to final sign-off.`,
          reflectionPrompt: ko
            ? "다시 말을 꺼내지 않은 건 '이미 해결돼서'였나요, 아니면 분위기가 닫혔다고 느껴서였나요?"
            : "After the summary ended, did your question no longer fit, or did the room feel closed?",
          starterIntents: ko
            ? [
                "지금 꺼내면 다 끝난 회의를 다시 여는 느낌이라 삼켰어요",
                "정리 내용을 듣고 나니 궁금증이 어느 정도 풀렸어요",
                "분위기상 끼어들 틈을 못 잡았어요",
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
          title: ko ? "마지막 확인에서 짧은 인사만 남기고 나갔어요" : "Left final check with a brief sign-off",
          signalType: "silent-exit",
          observation: ko
            ? `29:12 마무리까지 짧은 인사만 남기고, 아까 못 다 한 현장 질문은 꺼내지 않은 채 회의를 마쳤어요.`
            : `You finished at 29:12 with a brief sign-off without bringing back your interrupted question.`,
          otherSpeakerShift: ko
            ? "팀은 다들 완전히 동의했다고 생각한 채 다음 준비로 넘어갔어요."
            : "The team left thinking everyone fully agreed.",
          reflectionPrompt: ko
            ? "회의가 끝난 직후 '아까 그건 물어볼 걸' 하고 남은 질문이 있었나요?"
            : "Right after the call ended, was there a question you wished you had asked out loud?",
          starterIntents: ko
            ? [
                "끝나고 메신저로 따로 묻는 게 편할 것 같았어요",
                "별도 질문 없이 동의했어요",
                "말할 순서를 미리 잡아 달라고 하고 싶었어요",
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
          ? "분위기를 배려해 호흡을 맞추려다, 한 번 끊긴 내 발언 기회를 끝내 되찾지 못하는 편이었어요."
          : "When interrupted near the end, you tended to stay polite and let go of the question you wanted to ask.",
        signature: ko
          ? "합의를 깨지 않으려고 짧게 맞장구치며 맞추지만, 말이 끊기면 내 질문을 뒤로 물려요."
          : "You align softly with brief replies and tend to drop questions once the conversation moves ahead.",
        strengths: [
          {
            text: ko
              ? "회의 일정과 흐름에 빠르게 맞추며 팀이 앞으로 가는 걸 도왔어요."
              : "Tracked timeline limits smoothly without adding friction.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "'나중에 말하자'며 물러나는 사이, 팀은 아무 질문이 없다고 오해하기 쉬워요."
              : "Stepping back quietly leads teammates to think you had no questions left.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "2초 만에 끊긴 질문은 상대도 잊어버리기 쉬워서, 다시 말을 꺼내지 않으면 그대로 묻혀요."
              : "Short interruptions are easily forgotten by the lead unless you bring them back before close.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        openQuestions: ko
          ? ["정리가 끝난 직후 '아까 질문 하나만' 하고 부담 없이 말을 꺼내려면 어떤 표현이 좋을까요?"]
          : ["What simple phrase helps you bring back an interrupted question right before wrap-up?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 말이 끊긴 뒤 상대가 '일단 정리하고 받을게요' 하고 그냥 끝내려 할 때"
            : "When my interrupted remark is about to be skipped at the end",
          thenMove: ko
            ? "마치기 전에 아까 꺼내려던 것 15초만 짚고 가도 될까요?"
            : "Before we close, could I take 15 seconds for the question I started earlier?",
          motivatedByMomentIds: ["moment-1"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "분위기를 깨지 않으면서도 끊겼던 말과 진짜 궁금증을 꺼낼 수 있어요."
            : "Gets your voice back politely without derailing the wrap-up.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Default: Taeyun / 태윤 (pace-setter)
  return {
    meetingTitle: ko ? "다음 주 고객 체험 행사 준비" : "Planning next week's open demo event",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "30분 안에 사내 라운지로 빠르게 정리한 건 큰 장점이지만, 그 속도 때문에 동료들의 걱정이 '나중에 볼 메모'로 금방 닫혔어요.",
          strengthSide: "마감 압박 속에서 장소를 빠르게 정리하고 다음 주 수요일 행사 일정을 지켰어요.",
          costSide: "세 번의 걱정 모두 바로 다음 말에서 일정 이야기로 덮여서, 다른 생각이 짚어질 틈이 좁아졌어요.",
        }
      : {
          tradeoffSummary:
            "Your speed locked a clear venue on time, yet that same rush shut down worried questions right away.",
          strengthSide: "Turned open debate into a firm venue plan before next week's event.",
          costSide: "Three separate worries got pushed aside by the schedule before anyone could address them.",
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: quietSpeaker,
      evidence: ko
        ? `${quietSpeaker} 님은 22:19에 질문하려다 2초 만에 끊긴 뒤 끝까지 '네 / 수고하셨습니다'만 남겼어요.`
        : `${quietSpeaker} got cut off 2 seconds into a question at 22:19 and only gave brief replies afterward.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko ? "좌석·마이크 걱정이 나오자 바로 일정 얘기로 넘어갔어요" : "Chair and mic worry pushed aside right away",
        signalType: "deferred-concern",
        observation: ko
          ? `${jisuSpeaker} 님이 확인 없이 안내 보내는 걱정을 꺼냈고 ${minjunSpeaker} 님이 '내일 오전 두 시간' 시간까지 물었지만, ${focusPerson} 님은 일정을 들어 사내 라운지로 밀었어요.`
          : `${jisuSpeaker} flagged skipping checks and ${minjunSpeaker} surfaced the two-hour estimate, yet you locked the office lounge around the deadline.`,
        otherSpeakerShift: ko
          ? `${jisuSpeaker} 님은 더 말하지 않았고, ${quietSpeaker} 님은 '일정 생각하면 이해돼요'라며 물러났어요.`
          : `${jisuSpeaker} stopped pushing, and ${quietSpeaker} backed down right away citing the deadline.`,
        reflectionPrompt: ko
          ? "그 순간 오전 두 시간 점검을 미루고 장소를 확정한 가장 큰 이유는 무엇이었나요?"
          : "What was the main reason you locked the lounge instead of booking two hours to check chairs and mics?",
        starterIntents: ko
          ? [
              "이번 주 안에 장소를 못 잡으면 행사 준비 자체가 밀린다고 봤어요",
              "좌석과 마이크는 당일 아침에도 충분히 맞출 수 있는 일이라 생각했어요",
              "돌아보니 '언제 먼저 확인할지' 한 줄이라도 맞추고 갔으면 좋았겠어요",
            ]
          : [
              "Missing today's decision would push invites back too far",
              "I genuinely believed setup could happen on event morning",
              "Looking back, agreeing on one quick check time first would have been safer",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "opinion"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 팀장의 일정 재프레이밍 직후 준비 우려가 철회됨."
            : "Competing → Accommodating: timeline reframe ended exploration of setup risk.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko ? "공유된 날짜를 꺼내자 외부 카페 의견이 바로 접혔어요" : "Cafe option collapsed after shared date note",
        signalType: "quick-concession",
        observation: ko
          ? `${minjunSpeaker} 님과 ${jisuSpeaker} 님이 외부 카페의 사진·주차 장점을 짚자, ${focusPerson} 님이 '임원진에 공유된 다음 주 수요일 일정'을 들어 접었어요.`
          : `When ${minjunSpeaker} and ${jisuSpeaker} pointed out cafe atmosphere and parking, you cited the Wednesday date already shared.`,
        otherSpeakerShift: ko
          ? `${minjunSpeaker} 님은 바로 다음 말에서 '그럼 사내 라운지가 맞겠네요'로 바꿨고, ${quietSpeaker} 님은 '음... 네'로 말을 줄였어요.`
          : `${minjunSpeaker} gave in in the very next reply ('Then the lounge is probably better'), and ${quietSpeaker} shrank to 'Sure.'`,
        reflectionPrompt: ko
          ? "임원진 공유 날짜를 꺼낸 건 사실 전달이었나요, 아니면 외부 카페 이야기를 닫으려는 뜻이었나요?"
          : "When you brought up the shared date, were you naming a constraint or closing the cafe topic?",
        starterIntents: ko
          ? [
              "실제로 날짜가 잡혀 있어서 현실적인 한계를 알려야 했어요",
              "이야기가 원점으로 돌아가는 걸 막고 빨리 모으고 싶었어요",
              "상대가 한 번에 접을 줄 몰랐고, 라운지 길 안내는 듣고 싶었어요",
            ]
          : [
              "The shared date was a real constraint the team had to factor in",
              "I wanted to keep the meeting from looping back to square one",
              "I did not expect them to fold immediately—I still wanted arrival tips",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "information"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 외부 일정 언급 직후 대안 제안자가 즉시 양보."
            : "Competing → Accommodating: citing leadership date ended cafe talk in one turn.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko ? "정리를 시작하며 동료의 질문을 2초 만에 끊었어요" : "Cut off a teammate's question during wrap-up",
        signalType: "cut-off-entry",
        observation: ko
          ? `22:19에 ${quietSpeaker} 님이 '저도 당일 손님 질문 받는 시간만 하나 여쭤봐도 될—' 하고 말할 때, 2초 만에 '잠깐만요, 전체 순서부터 닫고'라며 넘어갔어요.`
          : `At 22:19, 2 seconds after ${quietSpeaker} started 'Could we leave a short slot for guest questions before—', you paused them to finish the event order.`,
        otherSpeakerShift: ko
          ? `끝까지 그 질문을 다시 부르지 않았고, ${quietSpeaker} 님은 마칠 때 짧은 인사만 남겼어요.`
          : `You never came back to their question, and ${quietSpeaker} said almost nothing until goodbye.`,
        reflectionPrompt: ko
          ? "그때 말이 겹친 걸 알아채셨나요, 아니면 정리 뒤 받으려다 놓치신 건가요?"
          : "Did you notice cutting off that question, or simply forget to come back after summarizing?",
        starterIntents: ko
          ? [
              "내 요약을 먼저 끝내고 질문을 받을 생각이었는데 깜빡 잊었어요",
              "회의 끝날 시간이 다 돼서 마무리부터 해야 한다고 느꼈어요",
              "그 순간 말이 끊겼다는 것 자체를 거의 느끼지 못했어요",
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
        ? "회의가 늘어지지 않게 방향을 빠르게 잡는 대신, 일정 얘기를 꺼내며 동료의 이견을 일찍 닫는 편이었어요."
        : "When timelines were tight, you tended to lock the plan fast and close off worries earlier than you noticed.",
      signature: ko
        ? "걱정이나 다른 안을 일정·날짜와 연결해 한 번에 결정으로 모아요. 추진력은 좋지만 조용한 반대나 늦은 질문이 나오긴 어려워져요."
        : "You link worries to fixed dates to pick one venue fast; this helps delivery, though quiet doubts rarely survive.",
      strengths: [
        {
          text: ko
            ? "의견이 갈리는 회의에서 30분 안에 행사 장소(사내 라운지)와 진행 순서를 잡았어요."
            : "Turned an open debate into one clear venue and schedule in under 30 minutes.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "일정이나 공유된 날짜를 꺼내자, 동료들이 '보완책 찾기' 대신 '바로 접기'로 반응했어요."
            : "Right after you brought up dates, teammates backed down instead of talking through practical checks.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "'정리하고 질문 받겠다'고 말한 뒤 다시 부르지 않으면, 조용한 사람은 끝내 묻지 못하고 나가요."
            : "Pushing a question 'until after summary' without coming back leaves quieter teammates unheard.",
          evidenceMomentIds: ["moment-3"],
        },
      ],
      openQuestions: ko
        ? [
            "속도를 지키면서도, 일정 때문에 접힌 '좌석·마이크 확인'이나 '길 안내' 하나만 살리려면 언제 멈춰야 할까요?",
          ]
        : [
            "Which single prep check from the dropped discussion is worth 30 seconds before sending invites?",
          ],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내가 일정·마감 때문에 동료의 걱정이나 대안을 '당일이나 나중에 보자'고 닫으려 할 때"
          : "When I'm about to push aside a teammate's worry because of the deadline",
        thenMove: ko
          ? "장소는 사내 라운지로 잡되, 방금 걱정하신 좌석이랑 마이크 확인 기준만 30초 안에 정하고 넘어가죠."
          : "Let's keep the office lounge—in 30 seconds, when should we check seats and microphones before invites go out?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "동료가 '거절당했다'고 느끼며 입을 닫는 대신, 사내 라운지 안에서 자기 걱정을 챙길 틈이 생겨요."
          : "Invites teammates to shape a prep check inside your plan rather than backing down silently.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "내가 요약을 시작할 때 누군가 말을 꺼내다 멈칫한 기색이 보일 때"
          : "When someone starts speaking right as I begin wrapping up",
        thenMove: ko
          ? "아, 잠깐만요 — 방금 꺼내려던 말씀 먼저 듣고 정리할게요."
          : "Hold on—finish the thought you just started before I wrap up.",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "조용한 참여자가 끝내 질문 없이 나가는 걸 막을 수 있어요."
          : "Brings back the interrupted thought before wrap-up momentum closes the room.",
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
  const minseo = turns.find((t) => /minseo|민서/i.test(t.speaker))?.speaker ?? (ko ? "민서" : "Minseo");
  const yuna = turns.find((t) => /yuna|유나/i.test(t.speaker))?.speaker ?? (ko ? "유나" : "Yuna");

  const isDonghyun = isSameSpeaker(focusPerson, donghyun);
  const isYuna = isSameSpeaker(focusPerson, yuna);
  if (isYuna) {
    return buildGenericTranscriptMock(turns, speakers, focusPerson, lang);
  }

  if (isDonghyun) {
    return {
      meetingTitle: ko ? "봄맞이 할인 이벤트 안내 정하기" : "Planning the spring sale announcement",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "지난 사례와 빠른 추진력으로 방향을 금세 잠갔지만, 동료의 손님 부담 걱정과 일 맡고 싶은 마음까지 함께 닫아 버렸어요.",
            strengthSide: "지난 할인 경험과 홍보 목표를 묶어 이벤트 안내와 담당자를 16분 만에 정했어요.",
            costSide: `${minseo} 님이 꺼낸 세 번의 조심스러운 걱정을 단정적인 답으로 덮고, 초안 맡을 일까지 혼자 가져갔어요.`,
          }
        : {
            tradeoffSummary:
              "Your examples locked a clear plan fast, yet shut down your teammate's visitor-comfort worries and editing hopes right away.",
            strengthSide: "Linked last sale's lesson and promo goals to finalize the plan in under 20 minutes.",
            costSide: `Replied to all three cautious worries from ${minseo} with firm answers and took over drafting yourself.`,
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: minseo,
        evidence: ko
          ? `${minseo} 님은 세 쟁점 모두 조심스러운 질문으로 꺼냈다가, 당신이 바로 답하자 '네, 좋아요 / 알겠습니다'로 물러났어요.`
          : `${minseo} softened three separate worries into gentle questions, then backed down with 'Okay, sounds good' after each reply.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "지난 사례를 들자 글 길이 걱정이 바로 묻혔어요" : "Length worry ended as soon as last sale came up",
          signalType: "deferred-concern",
          observation: ko
            ? `${minseo} 님이 상단 3단계 글이 길지 않을지 조심스럽게 묻자, ${focusPerson} 님은 '3줄뿐이고 지난 할인 때 꼭 필요했다'고 답해 이야기를 닫았어요.`
            : `When ${minseo} gently asked if the three-step guide felt long, you pointed to last sale's confusion and moved on.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 '그랬다면 그게 맞겠네요'라며 자기 생각을 바로 거뒀어요.`
            : `${minseo} gave in right away ('if people got confused last time') and dropped the worry.`,
          reflectionPrompt: ko
            ? "지난 사례 말고, '처음 보는 손님의 첫인상'을 같이 볼 틈이 있다고 느끼셨나요?"
            : "In that moment, did you notice how firmly citing last sale closed off checking how long the page feels?",
          starterIntents: ko
            ? [
                "지난 할인 사례가 분명해서 빠르게 넘기고 싶었어요",
                "상대가 동의한 줄 알았지 걱정을 접은 줄은 몰랐어요",
                "글 길이를 보고 줄일 기준 하나만 붙일 걸 놓쳤어요",
              ]
            : [
                "Last sale's confusion felt clear enough that debating length seemed minor",
                "I took their reply as real agreement rather than backing off",
                "We could have kept the guide while still checking text length",
              ],
          internalAnalysis: {
            ipaFunctions: ["information", "objection"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 사례 근거 제시 직후 상대가 가독성 우려를 철회."
              : "Competing → Accommodating: prior-sale certainty ended readability pushback.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "조심스러운 질문 뒤의 망설임을 동의로 받아넘겼어요" : "Took a hesitant question as full agreement",
          signalType: "quick-concession",
          observation: ko
            ? `${minseo} 님이 '상품 하나 둘러본 뒤가 덜 부담스러울 것 같다'면서도 '어쩔 수 없을까요?'라고 덧붙이자, 홍보 요청을 들어 열자마자 띄우는 쪽으로 정했어요.`
            : `Even though ${minseo} said showing the pop-up later feels less pushy before adding 'maybe we can't?', you locked it on page load.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 더 묻지 않고 '그럼 그렇게 가죠'로 대화를 닫았어요.`
            : `${minseo} closed with 'Let's go with that then' without suggesting a rule to hold the pop-up back.`,
          reflectionPrompt: ko
            ? "동료가 '어쩔 수 없을까요?'처럼 한 발 뺄 때, 속마음을 한 번 더 물어볼 틈이 보였나요?"
            : "When a teammate softened their point at the end, did you hear low concern or politeness?",
          starterIntents: ko
            ? [
                "홍보 팀 첫 화면 클릭 요청이 우선이라 타협하기 어렵다고 봤어요",
                "본인도 동의하며 확인만 구하는 말투라고 받아들였어요",
                "바로 닫는 사람이 많을 때 미룰 기준을 먼저 정할 기회를 놓쳤어요",
              ]
            : [
                "The promo team's click target felt fixed for this sale",
                "I heard the ending question as light curiosity, not a real worry",
                "I missed asking when to shift timing if visitors close the pop-up right away",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "information"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 완충 질문의 출구를 그대로 받아 기존 안 확정."
              : "Competing → Accommodating: accepted teammate's pre-hedged exit instead of probing preference.",
            confidence: "high",
          },
        },
        {
          id: "moment-3",
          ...w3,
          title: ko ? "동료가 말끝을 흐리자 초안을 통째로 맡겠다고 나섰어요" : "Took over the whole draft while a teammate hesitated",
          signalType: "cut-off-entry",
          observation: ko
            ? `${minseo} 님이 '제가 봐도 되는데, 동현 님이 흐름을—' 하고 망설이는 순간, 바로 '제가 초안까지 잡겠다'며 올리기 직전 확인만 남겼어요.`
            : `As ${minseo} trailed off ('I could take a pass, or since Donghyun knows—'), you jumped in to write the whole draft and left them a final check.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 문구·이미지 참여 얘기를 꺼내지 못한 채 '네, 알겠습니다' 한 줄로 마쳤어요.`
            : `${minseo} left with a short 'Okay, sounds good' while giving up the work they wanted.`,
          reflectionPrompt: ko
            ? "초안을 직접 맡으신 건 부담을 덜어 주려는 배려였나요, 아니면 속도를 위한 판단이었나요?"
            : "Was taking the whole draft meant to save them work, or to move faster?",
          starterIntents: ko
            ? [
                "전체 흐름을 내가 짜는 편이 고치는 횟수를 줄인다고 봤어요",
                "민서 님이 선뜻 넘겨주길 바라는 눈치로 들렸어요",
                "문구와 이미지 분업을 먼저 제안해 볼 걸 그랬어요",
              ]
            : [
                "Writing it end-to-end avoided back-and-forth before publishing",
                "It sounded like they preferred handing the load over",
                "Splitting flow and wording/images would have shared ownership",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Takeover → Accommodating: 상대 완충 발화 직후 실행 오너십을 단독 회수."
              : "Takeover → Accommodating: quick ownership claim left partner in a last-check role.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "사례와 목표로 방향을 빠르게 정하는 대신, 동료가 조심스럽게 건넨 걱정이나 맡고 싶은 일까지 한 번에 넘기는 편이었어요."
          : "When goals backed your view, you tended to lock the plan fast and miss a teammate's softer pushback.",
        signature: ko
          ? "지난 사례와 팀 목표를 근거로 논점을 빨리 정리해요. 하지만 조심스럽게 던진 이견이나 양보하는 말투를 그대로 동의로 받기 쉬워요."
          : "You decide quickly using examples and goals; when paired with a gentler partner, soft hedging easily looks like agreement.",
        strengths: [
          {
            text: ko
              ? "지난 행사 경험과 홍보 목표를 근거로 이벤트 안내 쟁점을 16분 안에 정리했어요."
              : "Grounded team choices in clear examples rather than personal guesses.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "상대가 말끝을 흐리거나 한 발 물러날 때, 진짜 속마음을 묻지 않고 바로 결론을 닫았어요."
              : "Took trailing hedges as agreement without pausing to ask what the designer still worried about.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "내가 초안까지 다 맡겠다고 나선 배려가 상대에겐 함께 만들 기회를 닫고 직전 확인만 맡는 일로 남을 수 있어요."
              : "Stepping in to draft everything can push a teammate out of making things into a check-only role.",
            evidenceMomentIds: ["moment-3"],
          },
        ],
        openQuestions: ko
          ? ["동료가 '어쩔 수 없을까요'처럼 조심스럽게 물러설 때, 진짜 걱정을 20초만 다시 여는 질문은 무엇일까요?"]
          : ["When a teammate yields gently, what quick question keeps their comfort worry in the plan?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 안을 설명한 직후 동료가 너무 빨리 '그럼 그렇게 가죠' 할 때"
            : "Right after my explanation makes a teammate give in right away",
          thenMove: ko
            ? "방향은 이쪽이지만, 방금 짚으신 손님 부담을 줄일 기준을 하나 미리 넣어 둘까요?"
            : "Goals back trying this first—what's one clear rule from your worry we should set upfront?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "목표를 지키면서도 디자이너의 실질적인 손님 배려 고민이 페이지에 살아요."
            : "Keeps momentum while drawing practical visitor-comfort fixes out of quieter teammates.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "담당을 나눌 때 동료가 '더 잘 아시니까' 하고 말을 흐릴 때"
            : "When a teammate trails off while handing work over to me",
          thenMove: ko
            ? "전체 흐름은 제가 잡을 테니, 최종 문구랑 이미지는 민서 님이 직접 다듬어 주시면 딱 맞을 것 같아요."
            : "Let me sketch the overall flow while you edit the final wording and images before publishing.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "선의의 배려가 혼자 다 맡는 일로 흐르지 않고 함께 만드는 몫을 지켜요."
            : "Turns polite deferral into clear shared work.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  return {
    meetingTitle: ko ? "봄맞이 할인 이벤트 안내 정하기" : "Planning the spring sale announcement",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "팀의 속도와 좋은 분위기를 지켜냈지만, 정작 손님 부담 걱정 세 가지는 모두 질문으로 부드럽게 던진 뒤 한 번에 양보했어요.",
          strengthSide: "부담 없는 말투로 손님 관점의 핵심 걱정(글 길이·팝업 시점)을 정확히 짚었어요.",
          costSide: "상대가 지난 사례나 홍보 요청을 들자마자 '그럼 그렇게 가죠'로 물러나면서 맡고 싶던 일까지 넘겼어요.",
        }
      : {
          tradeoffSummary:
            "You kept the meeting warm and smooth, yet gave up three visitor-comfort worries—and the role you wanted—right after each reply.",
          strengthSide: "Spotted real visitor worries (long top text and pushy pop-up timing) cleanly.",
          costSide: "Softened every worry into a question and backed down as soon as examples or promo goals came up.",
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: focusPerson,
      evidence: ko
        ? `${focusPerson} 님은 세 번 모두 마지막 말을 '네, 좋아요 / 알겠습니다'로 닫으며 원래 의견을 거뒀어요.`
        : `${focusPerson} closed all three moments with brief 'Okay, sounds good' replies after raising worries first.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko ? "글 길이 걱정을 질문으로 돌렸다가 바로 수긍했어요" : "Softened a text-length worry and gave in right away",
        signalType: "softened-stance",
        observation: ko
          ? `${yuna} 님이 의견을 묻자 '글이 너무 길다고 느끼지는 않을까'라며 조심스럽게 꺼냈고, ${donghyun} 님이 지난 할인 사례를 들자 바로 '그게 맞겠네요'로 물러났어요.`
          : `When asked for your view, you raised text length gently, then agreed right away once ${donghyun} mentioned last sale.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 문구 수정 이야기 없이 다음 안건으로 바로 넘어갔어요.`
          : `${donghyun} moved straight on without revisiting the wording length.`,
        reflectionPrompt: ko
          ? "지난 사례 이야기를 들었을 때 진짜로 설득되셨나요, 아니면 말하기 어려우셨나요?"
          : "Did last sale's story fully ease your worry, or did it feel hard to push back?",
        starterIntents: ko
          ? [
              "지난 할인 사례가 있으니 일단 해보는 게 맞다고 생각했어요",
              "뚜렷한 근거 없이 더 말하기 부담스러웠어요",
              "3줄이라도 처음 보는 손님에겐 길 수 있다는 말은 더 하고 싶었어요",
            ]
          : [
              "Given last sale's confusion, trying it felt reasonable",
              "It felt hard to push back without numbers of my own",
              "I still thought three lines could feel long right at the top",
            ],
        internalAnalysis: {
          ipaFunctions: ["opinion", "question", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Competing → Accommodating: 사례 반박 1턴 만에 가독성 우려 철회."
            : "Competing → Accommodating: readability caveat folded one turn after prior-sale reply.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko ? "팝업 시점 의견을 '어쩔 수 없을까요?'로 먼저 닫았어요" : "Gave yourself an exit before any pushback",
        signalType: "quick-concession",
        observation: ko
          ? `'상품 하나 둘러본 뒤가 덜 부담스럽다'고 말하면서도 문장 끝에 '어쩔 수 없을까요?'를 붙여, 스스로 물러날 출구를 먼저 열어 뒀어요.`
          : `You said after browsing one item feels less pushy, yet ended with 'maybe we can't?'—opening the door to give in before anyone replied.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 그 출구를 그대로 받아 페이지 열자마자 띄우기로 정했어요.`
          : `${donghyun} took that opening right away and locked the pop-up on page load.`,
        reflectionPrompt: ko
          ? "의견 뒤에 '어쩔 수 없을까요'를 덧붙일 때 어떤 마음이 작용했나요?"
          : "What led you to end your own point with 'maybe we can't?' before hearing a reply?",
        starterIntents: ko
          ? [
              "홍보 팀 요청과 부딪히는 걸 피하고 싶었어요",
              "내 생각만 고집하는 사람처럼 보이고 싶지 않았어요",
              "바로 닫는 사람이 많을 때 미룰 기준이라도 제안할 걸 놓쳤어요",
            ]
          : [
              "I did not want to clash with the promo team's request",
              "I avoided sounding stubborn about a single detail",
              "I missed suggesting a rule to hold the pop-up back instead of giving in completely",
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
        title: ko ? "일 나누기에서 말끝이 끊기며 직전 확인으로 물러났어요" : "Trailed off while splitting tasks and moved to last check",
        signalType: "cut-off-entry",
        observation: ko
          ? `'제가 봐도 되는데, 동현 님이 흐름을 잘 아시니까—'에서 말이 끊기며 ${donghyun} 님이 초안까지 가져갔고, 당신은 '네, 알겠습니다'로 받았어요.`
          : `Starting 'I could take a pass, or since Donghyun knows...' trailed off; ${donghyun} took the whole draft and left you a last check.`,
        otherSpeakerShift: ko
          ? `사실상 안내 문구와 이미지 결정까지 ${donghyun} 님 쪽으로 완전히 넘어갔어요.`
          : `All the hands-on wording and image work shifted away from you as the plan closed.`,
        reflectionPrompt: ko
          ? "실제로 초안을 맡고 싶으셨나요, 아니면 선뜻 가져가 줘서 다행이었나요?"
          : "Did you actually want to share writing the draft, or were you glad to hand it over?",
        starterIntents: ko
          ? [
              "내가 챙겨야 할 부분이었는데 양보하는 습관 때문에 놓쳤어요",
              "일 양을 생각하면 맡겨 두는 게 현실적이라 봤어요",
              "같이 맡는 안(문구·이미지만 내가 보기)을 말하려다 타이밍을 놓쳤어요",
            ]
          : [
              "I wanted to shape it but gave way out of habit",
              "Handing it off saved time I needed elsewhere",
              "I meant to suggest splitting wording and images but trailed off",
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
        ? "의견을 낼 때 조심스럽게 묻고, 상대가 사례나 계획을 말하면 금방 양보하는 편이었어요."
        : "When sharing concerns, you tended to soften them as questions and give way right after replies came up.",
      signature: ko
        ? "손님이 겪을 불편을 정확히 보지만 '아닐까요 / 어쩔 수 없을까요'처럼 힘을 빼서 말한 뒤 금세 동의해요."
        : "You spot real visitor discomfort, soften it into gentle questions, and give in quickly once goals appear.",
      strengths: [
        {
          text: ko
            ? "목표 논리에 가려진 첫 화면 글 길이와 쿠폰 팝업 부담 문제를 정확히 짚었어요."
            : "Named concrete worries around top guide length and pushy coupon pop-ups.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "의견 끝에 '어쩔 수 없을까요' 같은 말을 미리 달면, 팀원들은 가벼운 참고 사항으로만 듣기 쉬워요."
            : "Softening opinions at the end signals to teammates that your worry doesn't need fixing.",
          evidenceMomentIds: ["moment-2", "moment-3"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "맡고 싶은 일이 넘어가는 순간까지도 부드럽게 맞장구치면, 상대는 당신이 완전히 만족한다고 생각해요."
            : "Agreeing smoothly when tasks get handed over hides that you still wanted to shape the work.",
          evidenceMomentIds: ["moment-3"],
        },
      ],
      openQuestions: ko
        ? ["'어쩔 수 없을까요?' 대신, 목표를 존중하면서도 내 기준을 남기는 한 문장은 무엇일까요?"]
        : ["How can you drop the trailing 'maybe we can't?' so your visitor-comfort point stays on the table?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내 걱정 뒤에 '어쩔 수 없겠죠 / 제 생각일 뿐이지만'을 붙이려는 순간"
          : "When I catch myself softening a worry with 'maybe we can't' or 'just my view'",
        thenMove: ko
          ? "목표 방향은 동의해요. 대신 첫 주 반응을 볼 때 '쿠폰 클릭'이랑 '바로 닫은 비율'도 같이 기준에 묶어 두죠."
          : "I support the goal—let's pair clicks with pop-up close rate as our check after week one.",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "부드러운 태도는 지키면서도 내 기준이 실제 확인 기준에 남아요."
          : "Keeps things collaborative while turning your instinct into a real check.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "담당을 정할 때 '상대가 더 잘 알 것 같아서' 한 발 빼려는 순간"
          : "When splitting tasks and I start backing off because 'they know it better'",
        thenMove: ko
          ? "흐름은 동현 님이 잡으시되, 최종 안내 문구랑 이미지는 제가 초안 잡아서 맞출게요."
          : "Let's split it: you frame the overall flow, and I'll draft the final wording and images.",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "눈치를 보느라 역할 전체를 넘기지 않고 내가 맡고 싶은 몫을 지켜요."
          : "Keeps you from handing off work you actually want to shape.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}

function buildAdvisorPresetMock(
  turns: TranscriptTurn[],
  focusPerson: string,
  lang: "en" | "ko",
): AnalysisResult {
  const ko = lang === "ko";
  const findIdx = (re: RegExp, fallback: number) => {
    const idx = turns.findIndex((t) => re.test(t.text));
    return idx >= 0 ? idx : Math.min(fallback, Math.max(0, turns.length - 1));
  };

  const s1 = findIdx(/팀 퀴즈|evening team quiz|퀴즈/i, 0);
  const w1 = sliceTurns(turns, s1, Math.min(turns.length - 1, s1 + 4));

  const s2 = findIdx(/조별 토론|group discussion|줄—/i, 5);
  const w2 = sliceTurns(turns, s2, Math.min(turns.length - 1, s2 + 3));

  const s3 = findIdx(
    /무리 없죠|comfortable with this plan|강당|venue hall/i,
    Math.max(0, turns.length - 5),
  );
  const w3 = sliceTurns(turns, s3, turns.length - 1);

  const advisor =
    turns.find((t) => /park|박팀장/i.test(t.speaker))?.speaker ??
    (ko ? "박팀장" : "Manager Park");
  const senior =
    turns.find((t) => /sungmin|성민/i.test(t.speaker))?.speaker ??
    (ko ? "성민" : "Sungmin");
  const student =
    turns.find((t) => /seoyeon|서연/i.test(t.speaker))?.speaker ??
    (ko ? "서연" : "Seoyeon");

  const isAdvisor = isSameSpeaker(focusPerson, advisor);
  const isSenior = isSameSpeaker(focusPerson, senior);

  if (isAdvisor) {
    return {
      meetingTitle: ko ? "팀장님 아이디어로 커진 팀 워크숍" : "When the manager's ideas grew the team offsite",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "워크숍을 알차게 채울 아이디어를 빠르게 묶었지만, 가벼운 제안에 선임의 동조가 붙으며 담당자의 일정·강당 예약 걱정은 모두 닫혔어요.",
            strengthSide:
              "저녁 팀 퀴즈와 조별 토론을 함께 넣어 워크숍 분위기를 띄울 계획을 세웠어요.",
            costSide:
              "순서가 두 번 커지는 동안 '대신 무엇을 뺄지' 이야기 없이 담당자의 세 차례 걱정이 모두 '네, 알겠습니다'로 끝났어요.",
          }
        : {
            tradeoffSummary:
              "You built a lively offsite plan, yet casual ideas sounded like orders and shut down the coordinator's timeline warnings.",
            strengthSide:
              "Protected energy and depth across both the evening quiz and afternoon discussion.",
            costSide:
              "Three separate feasibility worries folded into quiet agreement without trimming anything.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: student,
        evidence: ko
          ? `${student} 님은 11:05 조정 제안이 3초 만에 끊긴 뒤, 모든 결정을 '네, 알겠습니다 / 감사합니다' 같은 짧은 답으로 닫았어요.`
          : `${student} got cut off 3 seconds into proposing a trim at 11:05 and closed every step with brief 'Sure, got it / Okay, thanks' replies.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "가벼운 질문이 선임 동조를 거쳐 저녁 퀴즈 추가로 굳었어요"
            : "A casual question turned into a bigger offsite plan",
          signalType: "deferred-concern",
          observation: ko
            ? `'넣으면 어떨까요?'라는 아이디어에 ${student} 님이 3주 준비 부담을 꺼냈지만, ${senior} 님의 자료 지원에 바로 '다 넣자'로 목표가 정해졌어요.`
            : `After asking 'what if we add an evening quiz?', ${student} raised 3-week tightness, yet ${senior}'s slides led right to 'let's aim to include it'.`,
          otherSpeakerShift: ko
            ? `${student} 님은 일정 계산을 더 꺼내지 않고 '네, 알겠습니다'로 받았어요.`
            : `${student} dropped workload math right away and answered 'Sure, got it.'`,
          reflectionPrompt: ko
            ? "그 순간 '어떨까요?'는 선택할 수 있는 아이디어였나요, 아니면 꼭 넣어야 할 지시로 들렸을까요?"
            : "Did you mean 'what if' as an optional brainstorm, or realize it sounded like a firm requirement?",
          starterIntents: ko
            ? [
                "작년 자료가 있다고 해서 준비 부담이 작다고 봤어요",
                "아이디어 수준이었지 담당자에게 무리한 부담을 줄 뜻은 아니었어요",
                "무엇을 빼야 가능한지 조건을 역으로 물어봤어야 했어요",
              ]
            : [
                "Since Sungmin had last year's slides, adding it sounded low-cost",
                "It felt like brainstorming, not a mandate overriding capacity",
                "I missed asking what would have to shrink to fit in 3 weeks",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing(위계+동조) → Accommodating: 팀장 제안과 선임 지원이 담당자의 일정 반론을 덮음."
              : "Hierarchical alliance → Accommodating: manager suggestion + senior backing overrode timeline hesitation.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko
            ? "부담을 줄이려던 담당자의 타협 제안이 3초 만에 막혔어요"
            : "The coordinator's schedule compromise was blocked without cutting",
          signalType: "cut-off-entry",
          observation: ko
            ? `11:05에 ${student} 님이 오후 토론 질문을 줄이자고 하려다 ${senior} 님에게 3초 만에 끊겼고, 당신도 다 남기자며 '알차게'만 주문했어요.`
            : `At 11:05 ${student} tried to trim discussion questions to balance the evening quiz, got cut off in 3s by ${senior}, and you backed keeping all of them.`,
          otherSpeakerShift: ko
            ? `${student} 님은 '음... 네, 맞춰보겠습니다'라며 실제 시간 나누기 이야기를 접었어요.`
            : `${student} stepped back to 'Okay, I'll try' without saying which slots wouldn't fit.`,
          reflectionPrompt: ko
            ? "'질문 순서는 유지하고 알차게'라고 답할 때, 실제 시간이 줄 수 있다고 보셨나요?"
            : "When asking to keep every question 'tight,' did that actually free up time for the afternoon?",
          starterIntents: ko
            ? [
                "조별 토론이 워크숍 핵심이라 유지하는 게 맞다고 봤어요",
                "담당자가 구체적인 시간을 다시 말해 줄 줄 알았어요",
                "말이 끊긴 흐름을 짚고 담당자 안을 끝까지 들어 봤어야 했어요",
              ]
            : [
                "Group discussion felt essential to making the offsite worthwhile",
                "I assumed the coordinator would push back again if it wouldn't fit",
                "I should have noticed the +3s cutoff and returned the floor to her",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "silence"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Cutoff + Dual Reinforcement → Silence: 선임 차단 직후 팀장 동의로 담당자 재진입 종료."
              : "Cutoff + Dual Reinforcement → Silence: manager endorsement locked the cutoff without trade-off.",
            confidence: "high",
          },
        },
        {
          id: "moment-3",
          ...w3,
          title: ko
            ? "끝나기 직전 꺼낸 강당 예약 걱정을 '빨리 나온다'로 넘겼어요"
            : "Venue-booking worry brushed aside right at the end",
          signalType: "softened-stance",
          observation: ko
            ? `마무리 확인 때 ${student} 님이 말끝을 흐리며 강당 예약 변경 1주 대기를 짚었지만, 직접 전화만 권하며 회의를 마쳤어요.`
            : `Near close ${student} trailed off warning about a 1-week hall booking wait; you suggested calling the venue office and wrapped up.`,
          otherSpeakerShift: ko
            ? `${student} 님은 대체 공간 대안을 꺼내지 못한 채 '네, 감사합니다'로 마쳤어요.`
            : `${student} wrapped up with 'Okay, thanks' and zero backup room if approval took longer.`,
          reflectionPrompt: ko
            ? "예약 변경이 늦어질 때 쓸 대체 공간을 정하지 않고 끝낸 점이 걸리시나요?"
            : "Did ending with 'give them a call' leave the team without a backup room?",
          starterIntents: ko
            ? [
                "대관 담당자가 평소보다 빨리 처리해 줄 거라고 낙관했어요",
                "회의 끝이라 추가 일정을 다시 열기엔 시간이 애매했어요",
                "안 되면 대체 공간으로 간다는 기준일 한 줄만 정했으면 좋았겠어요",
              ]
            : [
                "I genuinely expected a direct call would clear it in a couple days",
                "With wrap-up underway I wanted a motivating closing nudge",
                "Naming a backup room cutoff date would have taken 20 seconds",
              ],
          internalAnalysis: {
            ipaFunctions: ["opinion", "agreement"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Optimism Deferral → Compliant Exit: 대관 지연 리스크를 개인 실행 과제로 돌리며 종료."
              : "Optimism Deferral → Compliant Exit: external venue dependency closed via individual call.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "워크숍 완성도를 높이려 아이디어를 내다 보니, 위계 속에서 '제안'과 '꼭 할 일'의 경계가 흐려지는 편이었어요."
          : "When aiming to raise offsite energy, you tended to blur casual ideas into fixed extra workload.",
        signature: ko
          ? "분위기를 살릴 보완점을 빨리 찾아요. 하지만 선임이 호응하면 담당자의 현실 걱정이 순응으로 닫히기 쉬워요."
          : "You spot lively additions fast; once a senior backs an idea, the coordinator's schedule worries fold silently.",
        strengths: [
          {
            text: ko
              ? "3주 전 워크숍 분위기를 띄울 저녁 퀴즈와 핵심 토론 방향을 분명히 잡았어요."
              : "Kept focus on an engaging offsite combining quiz energy and core discussion.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "더하자는 제안만 있고 '대신 무엇을 뺄지' 묻지 않아, 늘어난 일이 모두 담당자 몫으로 쌓였어요."
              : "Added scope twice without asking what gets trimmed, leaving the coordinator carrying the extra load.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "담당자의 '네, 알겠습니다 / 맞춰보겠습니다'가 실제 합의가 아니라 예의 바른 침묵일 수 있어요."
              : "Polite replies like 'Sure, got it / Okay, I'll try' from a junior member can hide real schedule strain.",
            evidenceMomentIds: ["moment-2", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["새 아이디어를 꺼낼 때, 담당자가 눈치 보지 않고 '대신 무엇을 줄일지' 말하게 하는 첫 질문은 무엇일까요?"]
          : ["When suggesting an extra offsite item, what question gives the coordinator room to propose cuts?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "워크숍 준비 회의에서 내가 '여기에 순서 하나만 더 넣으면 어떨까?' 하고 새 아이디어를 꺼낼 때"
            : "When I suggest an extra activity close to an offsite date",
          thenMove: ko
            ? "이건 꼭 해야 하는 지시가 아니라 후보 아이디어예요. 이걸 넣으려면 지금 일정에서 뭘 빼야 무리가 없을까요?"
            : "Treat this as an optional idea first—if we include it, what piece of the current plan should shrink?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "담당자가 '안 된다'는 말 대신 구체적인 조정 대안을 편하게 테이블에 올릴 수 있어요."
            : "Replaces silent agreement with honest planning about what fits.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "담당자가 말끝을 흐리며 예약·일정 지연 걱정을 꺼내고 바로 물러날 때"
            : "When a coordinator trails off mentioning a booking delay before agreeing briefly",
          thenMove: ko
            ? "만약 일주일 넘게 걸리면, 기존 예약 공간으로 간다는 기준 날짜부터 미리 정해 둡시다."
            : "If venue approval slips past a set date, let's pre-agree right now on the backup room.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "낙관적인 마무리 대신 실행할 수 있는 대체 공간 기준을 함께 만들 수 있어요."
            : "Creates a clear backup valve instead of silent overload.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Coordinator lens (Seoyeon) or Senior coordinator (Sungmin)
  return {
    meetingTitle: ko ? "팀장님 아이디어로 커진 팀 워크숍" : "When the manager's ideas grew the team offsite",
    focusPerson,
    oneLineMirror: ko
      ? isSenior
        ? {
            tradeoffSummary:
              "적극적으로 작년 자료를 나눠 주며 팀장님 제안을 현실로 당겼지만, 담당자가 시간 부담과 질문 축소를 말할 때마다 틈을 메워 실행 부담을 키웠어요.",
            strengthSide: "작년 퀴즈 자료를 나누고 조별 토론 분위기를 지켜 팀 분위기를 끌어올렸어요.",
            costSide: `11:05에 ${student} 님이 낸 조정 시도를 3초 만에 막으면서 함께 조율할 기회 없이 혼자 떠안는 부담이 쌓였어요.`,
          }
        : {
            tradeoffSummary:
              "현실적인 걱정(3주 일정·강당 예약)을 매번 정확히 짚었지만, 팀장님과 선임이 동조하자 끝까지 밀지 못하고 짧은 답으로 닫았어요.",
            strengthSide: "숙소·식사 예약 부담과 강당 예약 변경 지연이라는 진짜 걸림돌을 다 테이블에 올렸어요.",
            costSide: "세 번의 결정 모두 '네, 알겠습니다 / 맞춰보겠습니다'로 물러나며 현실적인 조정 조건이 빠졌어요.",
          }
      : isSenior
        ? {
            tradeoffSummary:
              "Your eagerness energized the manager's idea, yet cutting off your coworker's trim left her carrying unnegotiated hours.",
            strengthSide: "Offered last year's quiz slides and defended lively group discussion.",
            costSide: `Cut off ${student}'s compromise try within 3 seconds at 11:05 before balancing the clock.`,
          }
        : {
            tradeoffSummary:
              "You spotted every real bottleneck (3-week prep, discussion timing, venue booking), yet gave in politely after one reply.",
            strengthSide: "Raised concrete booking and schedule worries calmly instead of staying silent.",
            costSide: "Never pushed for a trade-off ('what gets trimmed') when scope grew, ending each step with quiet compliance.",
          },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: student,
      evidence: ko
        ? `${student} 님은 11:05 타협 제안이 3초 만에 끊긴 뒤, 세 차례 모두 '네, 알겠습니다 / 음... 네, 맞춰보겠습니다'로 받았어요.`
        : `${student} got interrupted 3 seconds into proposing a discussion trim at 11:05 and closed each point with brief compliance.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "3주 일정 걱정을 꺼냈지만 선임의 낙관 앞에 접혔어요"
          : "Timeline worry folded after the senior's optimism",
        signalType: "deferred-concern",
        observation: ko
          ? `${advisor}이 저녁 퀴즈를 제안하자 ${student} 님이 숙소·식사 예약을 짚었지만, ${senior} 님의 자료 지원과 목표 확정에 '네, 알겠습니다'로 물러났어요.`
          : `After ${advisor} suggested an evening quiz, ${student} flagged tight bookings, yet ${senior}'s slides and the lock decision ended talk in one reply.`,
        otherSpeakerShift: ko
          ? `${advisor}과 ${senior} 님은 작년 자료만 쓰면 큰 부담이 없다고 보고 바로 추가하기로 잠갔어요.`
          : `Both treated reusing slides as fixing the whole bottleneck and moved on.`,
        reflectionPrompt: ko
          ? "작년 자료가 있다는 말을 들었을 때, 진짜 걸리는 건 자료가 아니라 전체 예약·진행 준비라는 점을 다시 말하기가 왜 어려웠나요?"
          : "When last year's slides were offered, what stopped you from saying lodging and prep—not slides—were the real limit?",
        starterIntents: ko
          ? [
              "선임이 선뜻 돕겠다는데 초 치는 것처럼 보일까 봐 삼켰어요",
              "팀장님이 이미 목표로 못 박아서 다시 열기 어렵다고 느꼈어요",
              "자료 말고 예약·준비 시간까지 같이 짚었어야 했어요",
            ]
          : [
              "I worried countering a generous slide offer would sound ungrateful",
              "Once the manager aimed to include it, reopening felt hard",
              "I wanted to separate slide prep from lodging and meal work but let it pass",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "agreement"],
          tkiMode: isSenior ? "competing" : "accommodating",
          tkiDyadPattern: ko
            ? "Hierarchy + Optimism → Accommodating: 현실 반론이 자료 재사용 논리에 밀려 수용으로 전환."
            : "Hierarchy + Optimism → Accommodating: workload objection surrendered after partial fix.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko
          ? "조별 토론 질문을 줄이려던 타협안이 3초 만에 끊겼어요"
          : "Discussion trim compromise got cut off in 3s",
        signalType: "cut-off-entry",
        observation: ko
          ? `11:05에 ${student} 님이 늘어난 저녁 순서 대신 토론 질문을 줄이자고 꺼내려다 '줄—'에서 끊겼고, 다 남기자고 하자 '맞춰보겠습니다'로 닫았어요.`
          : `At 11:05 ${student} tried trading discussion questions for the evening quiz, got cut off at +3s, and fell back to 'Okay, I'll try'.`,
        otherSpeakerShift: ko
          ? "저녁 순서는 늘고 오후 질문 분량도 그대로 남아서, 시간 여유는 전혀 생기지 않았어요."
          : "Evening activities grew while afternoon questions stayed full, locking a packed schedule.",
        reflectionPrompt: ko
          ? "'맞춰보겠습니다'라고 답한 순간, 실제로 무리가 없다고 보셨나요, 아니면 버겁지만 수긍하신 건가요?"
          : "When saying 'Okay, I'll try,' did the timeline actually look doable, or did you simply absorb the pressure?",
        starterIntents: ko
          ? [
              "둘 다 중요하다는 말에 논리로 맞서기 어렵다고 느꼈어요",
              "속으론 빡빡하다고 봤지만 당장 대안을 말할 틈이 끊겼어요",
              "시간 넘칠 때 건너뛸 질문 순서라도 정하자고 하고 싶었어요",
            ]
          : [
              "Both seniors sounded unified on keeping it all, leaving little room",
              "I knew the schedule was tight, yet the interruption ended my point",
              "I wished I had proposed which questions to skip if time ran over",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: isSenior ? "competing" : "avoiding",
          tkiDyadPattern: ko
            ? "Interruption (+3s) → Compliance: 타협 제안 차단 후 실행 당사자가 불확실성을 떠안음."
            : "Interruption (+3s) → Compliance: cut-off trade-off shifted invisible prep onto coordinator.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko
          ? "마감 직전 강당 예약 지연 걱정을 꺼냈으나 고맙다는 인사로 끝났어요"
          : "Raised hall-booking delay softly, exited with polite thanks",
        signalType: "softened-stance",
        observation: ko
          ? `19:40에 강당 예약 변경 기간을 말하며 말끝을 흐렸고, 직접 전화하라는 권유 뒤 다른 대안 없이 '네, 감사합니다'로 회의를 닫았어요.`
          : `Near close at 19:40 you raised the venue change wait softly, took the phone-call tip, and closed with 'Okay, thanks'.`,
        otherSpeakerShift: ko
          ? "팀은 일정 걱정이 해결됐다고 여겼지만, 변경이 늦어질 때 쓸 대체 공간은 정해지지 않았어요."
          : "Everyone left thinking the venue risk was solved, with no backup room set.",
        reflectionPrompt: ko
          ? "회의를 닫기 전에 '언제까지 답 안 오면 대체 공간으로 가자'고 선을 그어 두고 싶진 않으셨나요?"
          : "Before wrapping up, was there one cutoff date for a backup room you wished you had locked?",
        starterIntents: ko
          ? [
              "안 될 경우를 말하면 의욕 없어 보일까 걱정됐어요",
              "이미 끝나는 분위기라 '대체 공간 날짜'를 꺼내지 못했어요",
              "전화 결과 본 뒤 다음 회의에서 다시 얘기하려 마음먹었어요",
            ]
          : [
              "Naming a backup plan right after encouragement felt pessimistic",
              "Closing momentum made asking for a cutoff date feel heavy",
              "I planned to flag it later only if the venue office delayed",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Softened Alert → Compliant Close: 대관 병목 경고 후 기준선 합의 없이 종료."
            : "Softened Alert → Compliant Close: hedged venue risk ended without backup threshold.",
          confidence: "high",
        },
      },
    ],
    collaboratorPortrait: {
      headline: ko
        ? isSenior
          ? "빠르게 도우려 자료를 나누다가, 담당자가 현실적인 일정을 조율하려는 말을 먼저 막아 버리는 편이었어요."
          : "현실적인 걸림돌을 다 보면서도, '무엇을 뺄지' 맞추기 전에 공손한 답으로 먼저 물러나는 편이었어요."
        : isSenior
          ? "When trying to help fast with slides, you tended to jump over your coworker's real schedule warnings."
          : "When facing hierarchy and optimism, you tended to spot every real limit yet give in politely before asking for cuts.",
      signature: ko
        ? isSenior
          ? "부분 해결책(작년 자료)을 빠르게 얹어 합의 속도를 높이지만, 실제 준비하는 사람의 시간 한계를 끝까지 듣는 호흡은 짧아요."
          : "예약·시간·대관 변경 같은 실제 한계를 조용히 짚지만, 위쪽에서 의견이 모이면 조정 대신 짧은 답으로 회의를 넘겨요."
        : isSenior
          ? "Solves slide prep fast with existing files, while missing non-slide work like bookings and hall changes."
          : "Spots real time limits early, then switches worries into polite agreement once senior backing locks.",
      strengths: [
        {
          text: ko
            ? "저녁 퀴즈 추가, 토론 시간 부담, 강당 예약 변경 기간까지 워크숍 준비의 현실 문제를 빠짐없이 짚었어요."
            : "Named every real bottleneck—tight bookings, discussion pace, and venue hall wait.",
          evidenceMomentIds: ["moment-1", "moment-3"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "'빠듯할 것 같다'는 걱정만 조심스럽게 꺼내고 '이걸 넣으려면 저걸 빼야 한다'는 계산을 함께 꺼내지 못했어요."
            : "Shared difficulty softly without pairing each new item with an explicit request to trim something else.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "'맞춰보겠습니다 / 감사합니다'처럼 공손하게 닫으면, 팀장님과 선임은 정말 무리가 없다고 믿은 채 회의를 끝내요."
            : "Polite wrap-up phrases signal to seniors that your schedule worries were small and fully settled.",
          evidenceMomentIds: ["moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["팀장님과 선임의 열의에 반대하지 않으면서도, '일정상 딱 하나를 빼야 한다'는 사실을 편하게 꺼내는 한 마디는 무엇일까요?"]
        : ["How can you support a lively offsite while naming real prep hours and asking what trims?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "팀장님이나 선임이 새 순서를 넣자고 하며 '금방 될 것'이라 할 때"
          : "When seniors add an activity and assume old slides solve the timeline",
        thenMove: ko
          ? "자료 나눠 주셔서 정말 고마워요. 다만 숙소랑 식사 준비도 빠듯해서, 퀴즈를 넣으려면 기존 순서 중 하나는 줄여야 3주 안에 나와요."
          : "Reusing the slides saves time—since bookings are already tight, what should we trim so everything fits in three weeks?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "'반대'가 아니라 '같이 일정 맞추기'로 이야기를 바꿔서, 감정 상하지 않게 줄일 부분을 협의할 수 있어요."
          : "Turns pushback from reluctance into shared planning about what fits.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "강당 예약이나 바깥 일정 변수를 말했는데 '빨리 될 것'이라며 회의가 끝나려 할 때"
          : "When a venue booking wait gets brushed off optimistically at the end",
        thenMove: ko
          ? "오늘 바로 대관 담당자한테 전화할게요. 다만 다음 주 수요일까지 답이 안 오면 대체 공간으로 돌린다고 정해 둬도 될까요?"
          : "I'll call the venue office today—if approval isn't back by next Wednesday, can we pre-lock a backup room?",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "회의 끝 분위기를 깨지 않으면서도 나 혼자 부담을 떠안지 않는 기준이 생겨요."
          : "Protects your timeline upfront without dampening the team's energy.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}

function buildIncidentPresetMock(
  turns: TranscriptTurn[],
  focusPerson: string,
  lang: "en" | "ko",
): AnalysisResult {
  const ko = lang === "ko";
  const findIdx = (re: RegExp, fallback: number) => {
    const idx = turns.findIndex((t) => re.test(t.text));
    return idx >= 0 ? idx : Math.min(fallback, Math.max(0, turns.length - 1));
  };

  const s1 = findIdx(/대량 주문|송장|bulk batch|label printing/i, 1);
  const w1 = sliceTurns(turns, s1, Math.min(turns.length - 1, s1 + 5));

  const s2 = findIdx(/재발 방지|prevention steps|대량 주문 알림|bulk-order alert/i, 8);
  const w2 = sliceTurns(turns, s2, Math.min(turns.length - 1, s2 + 4));

  const s3 = findIdx(
    /추가로 보실|anything else from|창고 쪽|warehouse side/i,
    Math.max(0, turns.length - 3),
  );
  const w3 = sliceTurns(turns, s3, turns.length - 1);

  const jinwoo =
    turns.find((t) => /jinwoo|진우/i.test(t.speaker))?.speaker ??
    (ko ? "진우" : "Jinwoo");
  const daeun =
    turns.find((t) => /daeun|다은/i.test(t.speaker))?.speaker ??
    (ko ? "다은" : "Daeun");
  const boram =
    turns.find((t) => /boram|보람/i.test(t.speaker))?.speaker ??
    (ko ? "보람" : "Boram");
  const pm =
    turns.find((t) => /hyunseok|현석/i.test(t.speaker))?.speaker ??
    (ko ? "현석" : "Hyunseok");

  const isDaeun = isSameSpeaker(focusPerson, daeun);
  const isBoram = isSameSpeaker(focusPerson, boram);

  if (isDaeun) {
    return {
      meetingTitle: ko ? "배송 지연 뒤 서로 탓하다 끝난 점검" : "A late-delivery review that turned into blame",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "마감 변경 안내를 바로 맡으면서도 약속된 기준을 지켰지만, 대량 주문 알림을 다음 달로 빼자 더 따지지 않고 '알겠습니다'로 접었어요.",
            strengthSide:
              "바로 올릴 수 있는 마감 안내 변경과 대량 주문 송장 알림을 함께 챙기자고 짚었어요.",
            costSide:
              "초반 원인 공방에 기운을 뺀 뒤, 본인이 낸 핵심 알림 조건이 빠지자 짧은 답으로 이야기에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You took on the cutoff notice right away while defending the 2 PM rule, yet gave in with a short 'Fine' once alerts moved to next month.",
            strengthSide:
              "Paired an immediate cutoff announcement with a bulk-order alert before label printing.",
            costSide:
              "After defending your team early on, you stepped back in one short line when alert work was put off.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: boram,
        evidence: ko
          ? `${boram} 님은 박스 재고와 택배 수거 시간을 꺼내려다 2초 만에 끊긴 뒤, 마지막 질문에도 '아니요, 괜찮아요'로 입을 닫았어요.`
          : `${boram} got cut off 2 seconds into naming box stock and pickup timing, and ended with a quiet 'No, sounds good.'`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "주문과 물류가 서로 방어하는 사이 창고 담당자의 말이 끊겼어요"
            : "Back-and-forth blame sidelined a warehouse warning",
          signalType: "deferred-concern",
          observation: ko
            ? `${jinwoo} 님이 대량 주문과 지난주 안내를 짚자 ${focusPerson} 님은 '오후 2시 약속 대비 1시 30분 마감'으로 맞받았고, 그 사이 ${boram} 님의 창고 이야기가 2초 만에 끊겼어요.`
            : `When ${jinwoo} blamed a late bulk batch, you countered with the 2 PM rule vs. 1:30 PM closing—cutting off ${boram}'s warehouse point.`,
          otherSpeakerShift: ko
            ? `${boram} 님은 '네, 알겠어요'만 남기고 원인 이야기에서 완전히 빠졌어요.`
            : `${boram} stepped back with a flat 'Okay' and offered no warehouse context afterward.`,
          reflectionPrompt: ko
            ? "초반 안내 지적이 나왔을 때, 방어하는 대신 공동 원인을 같이 볼 여유가 있었나요?"
            : "When last week's notice came up, did you feel pushed to defend your team before looking wider?",
          starterIntents: ko
            ? [
                "1시 30분 조기 마감이 먼저였는데 주문 팀 탓만 되는 것 같아 짚어야 했어요",
                "공방이 이어지다 보니 창고 담당자의 말이 끊긴 걸 놓쳤어요",
                "누구 탓보다 박스 재고와 택배 수거 시간부터 같이 보자고 했으면 좋았겠어요",
              ]
            : [
                "Leaving 1:30 PM closing unmentioned felt unfair to Orders",
                "I was focused on defending the 2 PM rule and missed Boram getting cut off",
                "Looking at box stock and pickup timing together would have helped",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "information"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing ↔ Competing → Sideline: 팀 간 방어가 제3자(창고) 진입을 차단."
              : "Competing ↔ Competing → Sideline: dyadic attribution fight buried warehouse input.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko
            ? "대량 주문 알림이 다음 달로 밀리자 바로 접었어요"
            : "Gave up bulk-order alerts with a short 'Fine'",
          signalType: "quick-concession",
          observation: ko
            ? `마감 변경 안내를 올리면서 대량 주문 알림도 같이 잡자고 했지만 ${jinwoo} 님이 일정을 들며 다음 달로 빼자 '아, 다음 달에요. 알겠습니다'로 물러났어요.`
            : `You paired the cutoff notice with bulk-order alerts, yet gave in with 'Next month, right. Fine.' as soon as ${jinwoo} cited other shipments.`,
          otherSpeakerShift: ko
            ? `${pm} 님은 합의된 일로 정리하며 알림 기준 없이 회의를 닫았어요.`
            : `${pm} wrote it down for next month without adding any alert step this week.`,
          reflectionPrompt: ko
            ? "'아, 다음 달에요. 알겠습니다'라고 닫은 건 진짜 동의였나요, 아니면 말해 봐야 안 될 것 같아 그만둔 건가요?"
            : "Was 'Next month, right. Fine.' real agreement, or stepping out because pushing felt pointless?",
          starterIntents: ko
            ? [
                "더 싸우면 감정만 상할 것 같아서 그 자리에서 멈췄어요",
                "간단한 미리 알림 한 줄만이라도 이번 주에 넣자고 못 했어요",
                "당장 급한 건 마감 안내 변경이라는 점엔 동의했어요",
              ]
            : [
                "Pressing harder felt like starting another conflict",
                "I wished I asked for just a simple heads-up message instead of full alert rules",
                "Updating the notice first was urgent, even if incomplete",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Competing → Avoiding: 상호조건 제안 거절 직후 냉각된 수긍으로 철회."
              : "Competing → Avoiding: withdrew safeguard condition immediately upon schedule refusal.",
            confidence: "high",
          },
        },
        {
          id: "moment-3",
          ...w3,
          title: ko
            ? "한쪽이 조용히 빠진 채 반쪽짜리 해결로 끝났어요"
            : "Wrapped up with half a fix while one teammate stayed quiet",
          signalType: "silent-exit",
          observation: ko
            ? `마무리 때 ${boram} 님이 아무 말 없이 빠지는 동안에도, 초반에 끊긴 박스·수거 시간 이야기를 다시 꺼내지 않고 마쳤어요.`
            : `When ${boram} quietly passed at wrap-up, no one reopened the packing box stock and pickup question.`,
          otherSpeakerShift: ko
            ? "주문 마감 변경만 남고 대량 주문 알림과 창고 확인은 빠진 채 끝났어요."
            : "Only the cutoff notice changed while bulk alerts and warehouse checks stayed missing.",
          reflectionPrompt: ko
            ? "점검이 끝나고 나서 '창고 쪽 이야기를 한 번 더 들어 볼 걸' 하고 찝찝함이 남진 않았나요?"
            : "After wrapping up, did leaving the warehouse warning unheard feel unfinished?",
          starterIntents: ko
            ? [
                "내 쪽 마감 안내 변경을 챙기기 바빠서 다른 팀 침묵까지 못 살폈어요",
                "분위기가 이미 가라앉아서 다시 판을 열기 부담스러웠어요",
                "마지막에 보람 님에게 아까 하려던 말씀을 물었으면 좋았겠어요",
              ]
            : [
                "I was focused on updating the cutoff notice rather than quiet teammates",
                "The tension in the room made reopening warehouse issues feel heavy",
                "I could have invited Boram's cut-off thought back at the end",
              ],
          internalAnalysis: {
            ipaFunctions: ["silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Post-friction Withdrawal: 갈등 피로로 인해 공동 창고 점검 기회를 놓침."
              : "Post-friction Withdrawal: post-conflict fatigue bypassed warehouse check.",
            confidence: "medium",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "약속된 기준과 맡은 일은 바로 챙겼지만, 제안이 거절당하자 식은 말투로 대화를 바로 접는 편이었어요."
          : "When your safeguard got pushed to next month, you tended to drop it with a clipped 'Fine' instead of pulling out a small step.",
        signature: ko
          ? "책임을 떠넘기면 사실로 강하게 맞서지만, 해결 방법을 맞출 때 상대가 일정으로 밀면 타협 대신 짧은 답으로 빠져요."
          : "You push back with facts against blame, then exit fast with 'Fine' when bigger fixes meet schedule pushback.",
        strengths: [
          {
            text: ko
              ? "마감 안내 변경을 회피하지 않으면서도 대량 주문 송장 알림 같은 재발 방지 연계를 짚었어요."
              : "Agreed to update the cutoff notice right away while pointing out needed bulk-order alerts.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "정식 알림이 다음 달로 밀리자 '간단한 미리 알림만 걸자'는 작은 타협안을 내지 않고 한 번에 물러났어요."
              : "Accepted pushing everything to next month instead of separating one simple heads-up message for this week.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "초반 공방에 집중하는 사이 창고 담당자의 중요한 말이 끊긴 흐름을 놓쳤어요."
              : "Debating back and forth hid that the warehouse coordinator got cut off and stayed silent.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["'전부 다음 달'이라는 답이 돌아올 때, 이번 주에 바로 할 수 있는 작은 알림 하나만 떼어 내는 말은 무엇일까요?"]
          : ["When a big rule gets delayed, how can you pull out one simple heads-up for this week?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "상대가 일정 때문에 내 제안을 통째로 다음 달로 빼려 해 '알겠습니다'로 접고 싶을 때"
            : "When an added safeguard gets pushed to next month and I feel ready to say 'Fine'",
          thenMove: ko
            ? "정식 알림 규칙은 다음 달로 빼도 좋아요. 대신 이번 주엔 대량 주문 미리 알림 한 줄만 같이 맞출 수 있을까요?"
            : "Fine leaving full alert rules for next month—can we agree on just one simple bulk-order heads-up message this week?",
          motivatedByMomentIds: ["moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "감정 소모나 체념 대신 가벼운 안전장치 합의를 끌어낼 수 있어요."
            : "Avoids cooled resignation while locking a simple early warning.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isBoram) {
    return {
      meetingTitle: ko ? "배송 지연 뒤 서로 탓하다 끝난 점검" : "A late-delivery review that turned into blame",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "창고 병목(박스 재고·택배 수거 시간)을 정확히 보고 있었지만, 초반 2초 끊김 뒤 다시 말하지 못해 창고 확인이 아예 빠졌어요.",
            strengthSide:
              "주문·물류 공방 사이에서 전체 배송 지연을 설명하는 공통 원인을 짚으려 했어요.",
            costSide:
              "04:22에 말이 끊긴 뒤 마지막 질문에서도 '아니요, 괜찮아요'로 물러나며 박스·수거 확인이 할 일에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You held the key warehouse cause (box stock and courier pickup time), yet stayed quiet after one 2-second cut-off.",
            strengthSide:
              "Tried moving Orders–Shipping blame toward shared packing and pickup limits.",
            costSide:
              "After backing down at 04:22 and saying 'No, sounds good' at close, warehouse checks stayed off the task list.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko
          ? `${focusPerson} 님은 04:20 첫 말이 2초 만에 끊긴 뒤, 04:41 '네, 알겠어요'와 18:30 '아니요, 괜찮아요' 두 마디만 남겼어요.`
          : `${focusPerson} got cut off 2 seconds in at 04:20, leaving only 'Okay' and 'No, sounds good' afterward.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "창고 원인을 말하려다 마감 변경 이야기에 2초 만에 끊겼어요"
            : "Warehouse warning cut off in 2s by cutoff talk",
          signalType: "cut-off-entry",
          observation: ko
            ? `04:20에 '실은 창고에 박스 재고랑 택배 수거 시간도—' 하고 말했지만 2초 뒤 ${jinwoo} 님이 마감 시간 변경을 앞세워 말을 끊었고, '네, 알겠어요'로 물러났어요.`
            : `At 04:20 you started naming box stock and courier pickup time, got paused 2s later by ${jinwoo} pushing an earlier cutoff, and stopped with 'Okay'.`,
          otherSpeakerShift: ko
            ? "그 뒤 할 일 정리가 주문 마감과 대량 주문 안내 논쟁만으로 좁아졌어요."
            : "Next steps narrowed solely to order cutoffs vs. bulk notices.",
          reflectionPrompt: ko
            ? "그 자리에서 바로 물러나신 건 마감 변경이 먼저 맞다고 동의해서였나요, 아니면 공방 분위기를 뚫기 어려워서였나요?"
            : "When backing down at 04:41, did you agree moving the cutoff came first, or avoid stepping into tension?",
          starterIntents: ko
            ? [
                "두 팀 감정이 격해서 창고 얘기를 꺼낼 때가 아니라고 봤어요",
                "어차피 마감은 급하니 끝부분 할 일 정할 때 다시 말하려고 참았어요",
                "내 판단이 지금 핵심과 어긋났나 싶어서 접었어요",
              ]
            : [
                "Tension between teams made jumping back in feel messy",
                "I planned to bring box stock back during action items later",
                "I doubted whether warehouse timing mattered right away",
              ],
          internalAnalysis: {
            ipaFunctions: ["information", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Cutoff (+2s) → Withdrawal: 고긴장 공방 중 제3자 진입 차단 후 장기 침묵."
              : "Cutoff (+2s) → Withdrawal: interruption during high conflict silenced warehouse contributor.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w3,
          title: ko
            ? "진행자의 마지막 질문에도 '아니요, 괜찮아요'로 넘겼어요"
            : "Turned down the final check-in with 'No, sounds good'",
          signalType: "silent-exit",
          observation: ko
            ? `18:10에 ${pm} 님이 더 볼 부분이 없는지 직접 물어줬지만, 아까 못 다 한 박스 재고와 수거 시간을 꺼내지 않고 '아니요, 괜찮아요'로 마쳤어요.`
            : `Even when ${pm} directly asked for warehouse input at 18:10, you replied 'No, sounds good' instead of raising your earlier point.`,
          otherSpeakerShift: ko
            ? "팀은 창고 쪽 문제가 없다고 믿은 채 점검을 마쳤어요."
            : "The room closed assuming no warehouse checks were needed.",
          reflectionPrompt: ko
            ? "직접 말할 기회를 준 18:30에조차 아까 말을 꺼내지 못하게 만든 가장 큰 이유는 무엇이었나요?"
            : "Even with a direct invitation at 18:10, what kept you from raising box stock and pickup time?",
          starterIntents: ko
            ? [
                "이미 다들 지치고 끝내는 분위기라 지금 열면 눈치 보였어요",
                "메신저로 나중에 따로 공유하는 편이 낫다고 넘겼어요",
                "딱 한 줄(박스·수거 확인만 추가)이라도 말했으면 할 일에 올랐을 텐데 아쉬워요",
              ]
            : [
                "Everyone looked drained and ready to wrap, so reopening felt awkward",
                "I figured dropping a note in chat afterward would be smoother",
                "Even naming a one-line check would have put it on the task list",
              ],
          internalAnalysis: {
            ipaFunctions: ["silence"],
            tkiMode: "accommodating",
            tkiDyadPattern: ko
              ? "Invited Turn → Silent Exit: 종료 압박 속에서 핵심 진단 제출을 보류."
              : "Invited Turn → Silent Exit: social wrap-up pressure suppressed vital check signal.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "전체 창고 원인을 보고도, 초반에 말이 한 번 끊긴 뒤에는 끝까지 조용히 물러나는 편이었어요."
          : "When cut off during tense blame, you tended to hold back completely even when directly invited later.",
        signature: ko
          ? "감정이 높아진 자리에선 한 번 막히면 더 말하지 않고 나중에 따로 풀려 해요. 하지만 그 탓에 공식 할 일엔 기록이 빠지기 쉬워요."
          : "You step back completely after an interruption, leaving vital warehouse checks off the team's action list.",
        strengths: [
          {
            text: ko
              ? "누구 탓인지 따지는 싸움을 넘어 박스 재고와 택배 수거 시간이라는 공통 원인을 짚으려 했어요."
              : "Looked past blame toward shared packing box stock and courier pickup timing.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "초반에 끊긴 말을 '할 일 정할 때 말하자'고 미루다가, 끝날 무렵엔 분위기 때문에 접어 버렸어요."
              : "Put off bringing your point back until wrap-up, when the tired room made speaking up harder.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "마지막에 '괜찮아요'라고 답하면 동료들은 창고 쪽엔 정말 문제가 없다고 믿고 다음 날로 넘어가요."
              : "Saying 'No, sounds good' when invited sounds like 'no warehouse issue,' not 'let's talk in chat later.'",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? ["긴장된 점검 끝자락에 길게 설명하지 않고 '일단 확인 한 줄만 걸자'고 꺼낼 수 있는 짧은 말은 무엇일까요?"]
          : ["How can you put one quick warehouse check on the task list in 15 seconds without dragging out a tense review?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 말이 끊긴 뒤 마지막 확인에서 '더 볼 거 없죠?'라는 질문을 받을 때"
            : "When an earlier point was cut off and the lead asks 'Anything else before we close?'",
          thenMove: ko
            ? "긴 이야기는 아니구요, 마감 변경이랑 별개로 박스 재고랑 택배 수거 시간 확인 한 줄만 이번 주 할 일에 올려 둘게요."
            : "One quick note—aside from the cutoff update, let me add one task to check box stock and pickup time this week.",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "싸움을 다시 붙이지 않으면서도 꼭 필요한 창고 확인이 공식 할 일에 들어가요."
            : "Gets shared warehouse checks onto the team's task list without restarting conflict.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Default: Jinwoo / 진우 (Shipping lead)
  return {
    meetingTitle: ko ? "배송 지연 뒤 서로 탓하다 끝난 점검" : "A late-delivery review that turned into blame",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "가장 급한 마감 시간 변경을 바로 정했지만, 지난주 안내 책임과 일정을 앞세우다 다른 팀의 경고와 알림 제안을 닫았어요.",
          strengthSide:
            "혼란스러운 점검에서 바로 올릴 수 있는 주문 마감 변경을 첫 번째 할 일로 정했어요.",
          costSide:
            `지난주 안내를 지적하자 방어 공방이 붙었고, 그 사이 ${boram} 님의 말이 2초 만에 끊기고 ${daeun} 님의 알림 제안도 미뤄졌어요.`,
        }
      : {
          tradeoffSummary:
            "You locked the earlier cutoff fast, yet blaming last week's heads-up cut off the warehouse check and shut down alert alignment.",
          strengthSide:
            "Focused the room on stopping repeat late deliveries right away with a clear owner.",
          costSide:
            `Pointing to last week's request sparked blame, cutting off ${boram} in 2s and pushing ${daeun} into a clipped 'Fine'.`,
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: boram,
      evidence: ko
        ? `${boram} 님은 04:20에 박스 재고와 수거 시간을 꺼내려다 2초 만에 끊긴 뒤, 끝내 다른 말 없이 '아니요, 괜찮아요'로 나갔어요.`
        : `${boram} got cut off 2 seconds into flagging box stock at 04:20 and stayed quiet until saying 'No, sounds good.'`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "지난주 안내 책임을 따지는 사이 창고 담당자의 말이 2초 만에 끊겼어요"
          : "Cut off a warehouse check (+2s) amid past-notice blame",
        signalType: "cut-off-entry",
        observation: ko
          ? `03:22 대량 주문 지적과 04:02 지난주 안내 언급으로 ${daeun} 님과 공방이 붙은 직후, 04:20에 들어온 ${boram} 님의 창고 이야기를 '마감부터 앞당기자'며 2초 만에 끊었어요.`
          : `Right after arguing with ${daeun} over bulk orders and last week's notice, you paused ${boram}'s warehouse point after 2 seconds to push the earlier cutoff.`,
        otherSpeakerShift: ko
          ? `${boram} 님은 '네, 알겠어요'로 물러난 뒤 점검이 끝날 때까지 창고 원인을 다시 꺼내지 않았어요.`
          : `${boram} pulled back with 'Okay' and offered zero warehouse context for the rest of the review.`,
        reflectionPrompt: ko
          ? "그 순간 정말 창고 확인이 나중 문제라고 보셨나요, 아니면 두 팀 공방을 빨리 끝내고 싶어서 넘어가셨나요?"
          : "At 04:22, did you see box stock and pickup timing as minor, or were you trying to stop the blame fight fast?",
        starterIntents: ko
          ? [
              "당장 지연을 막으려면 주문 마감 변경이 제일 급하다고 판단했어요",
              "주문 팀과 원인 다툼에 집중하느라 보람 님 말이 핵심인지 못 들었어요",
              "지난주 안내 얘기까지 꺼낸 건 불필요하게 방어감을 키웠어요",
            ]
          : [
              "Moving up the order cutoff felt far more urgent than checking boxes",
              "Being locked into defending our closing time made me miss Boram's point",
              "Bringing up last week's request escalated defensiveness unnecessarily",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "proposal"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Interruption (+2s) → Avoiding: 안내 책임 방어가 제3자 창고 진입을 차단."
            : "Competing → Interruption (+2s) → Avoiding: mutual blame cut off warehouse root cause.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko
          ? "일정 이유로 대량 주문 알림을 다음 달로 빼자 동료가 식어 버렸어요"
          : "Pushed bulk-order alerts to next month, cooling agreement",
        signalType: "deferred-concern",
        observation: ko
          ? `${daeun} 님이 마감 변경과 함께 송장 확인 알림을 달자고 했지만, 다른 배송 일정이 밀린다며 다음 달 계획으로 뺐어요.`
          : `${daeun} asked to pair the earlier cutoff with a bulk-order alert, yet you pushed alert rules to next month's plan citing other shipments.`,
        otherSpeakerShift: ko
          ? `${daeun} 님은 '아, 다음 달에요. 알겠습니다'라며 다른 타협 없이 대화를 바로 닫았어요.`
          : `${daeun} shut down right away ('Next month, right. Fine.') without asking for a simple heads-up.`,
        reflectionPrompt: ko
          ? "정식 알림 규칙 전체는 못 넣더라도, '간단한 미리 알림 한 줄'까지 같이 미룬 건 의도한 결정이었나요?"
          : "While full alert rules took time, did you notice you also pushed out a simple heads-up message?",
        starterIntents: ko
          ? [
              "알림 규칙까지 넣으면 이번 주 배송이 진짜 밀린다고 봤어요",
              "정식 규칙과 간단한 미리 알림을 따로 떼어 받을 생각을 못 했어요",
              "상대의 '알겠습니다'를 순순한 동의가 아니라 서운한 철회로 못 읽었어요",
            ]
          : [
              "Adding full alert rules genuinely risked this week's shipping schedule",
              "I lumped formal rules together with a simple heads-up note",
              "I heard 'Fine' as agreement instead of quiet frustration",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Avoiding: 상호 재발 방지 제안을 주간 일정 프레임으로 일괄 보류."
            : "Competing → Avoiding: schedule priority lock triggered unilateral shutdown.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko
          ? "창고 담당자가 조용히 빠진 걸 확인하지 않고 마쳤어요"
          : "Wrapped up on the cutoff notice while the warehouse side stayed quiet",
        signalType: "silent-exit",
        observation: ko
          ? `18:30에 ${boram} 님이 '아니요, 괜찮아요'로 입을 닫은 채 끝나는데도, 초반에 끊긴 박스·수거 시간 이야기를 다시 묻지 않고 마쳤어요.`
          : `When ${boram} stepped back quietly at 18:30 ('No, sounds good'), you closed with update notes without asking about their cut-off point.`,
        otherSpeakerShift: ko
          ? "창고와 알림 쪽 방지선 없이 주문 마감 변경만 들고 점검이 끝났어요."
          : "The review ended with only the cutoff change and no warehouse stock or pickup check.",
        reflectionPrompt: ko
          ? "점검을 닫기 전에 보람 님과 다은 님이 왜 말수를 줄였는지 잠깐이라도 걸리는 점이 있었나요?"
          : "Before wrapping up, did the sudden quiet from two teammates catch your attention?",
        starterIntents: ko
          ? [
              "마감 변경 합의가 났으니 점검이 잘 끝났다고 생각했어요",
              "보람 님이 '괜찮아요'라고 해서 진짜 문제가 없는 줄 알았어요",
              "아까 말을 끊은 걸 기억해서 마지막에 한 번 더 물어줬어야 했어요",
            ]
          : [
              "Since the cutoff notice owner was set, the review felt complete",
              "I took 'No, sounds good' literally at face value",
              "Remembering the 04:20 cutoff at the end would have caught the blind spot",
            ],
        internalAnalysis: {
          ipaFunctions: ["agreement", "silence"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Task Closure → Missed Silent Exit: 해결책 선점 이후 타 직군 침묵을 합의로 오인."
            : "Task Closure → Missed Silent Exit: missed passive withdrawal behind brief compliance.",
          confidence: "high",
        },
      },
    ],
    collaboratorPortrait: {
      headline: ko
        ? "급한 불을 빠르게 끄는 대신, 책임을 따지고 일정을 앞세우며 다른 팀의 경고를 함께 닫는 편이었어요."
        : "When fixing late deliveries fast, you tended to bring up past blame and schedules in ways that shut out other teams' safeguards.",
      signature: ko
        ? "점검에서 '가장 급한 변경 1개 정하기'로 빠르게 몰아가요. 하지만 지난주 안내를 짚거나 제안을 통째로 미루면 동료들이 조용히 빠져요."
        : "You drive reviews quickly toward one change, yet bringing up old requests or pushing whole asks to next month cools teamwork.",
      strengths: [
        {
          text: ko
            ? "공방이 길어질 뻔한 흐름을 바로 올릴 수 있는 주문 마감 변경으로 모았어요."
            : "Kept finger-pointing from stalling the immediate cutoff update.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "지난주 안내를 꺼내자마자 이야기가 '전체 원인'에서 '누가 안 지켰나'로 바뀌며 방어전이 붙었어요."
            : "Bringing up last week's notice shifted the room from shared shipping flow to team defense.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "창고 담당자의 말을 2초 만에 끊고 알림 제안까지 미루는 사이, 두 동료는 동의가 아니라 침묵으로 회의를 마쳤어요."
            : "Cutting off the warehouse check (+2s) and delaying alerts turned teamwork into quiet withdrawal.",
          evidenceMomentIds: ["moment-1", "moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["급한 변경부터 잡자고 정리할 때도, '박스 재고와 수거 시간은 놓치지 않고 같이 묻겠다'는 신호를 어떻게 남길 수 있을까요?"]
        : ["When prioritizing a fast fix, how can you pause 10 seconds to save—not drop—warehouse and alert inputs?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "점검 중 '지난주에도 말씀드렸는데'처럼 예전 책임 지적이 입에 올라올 때"
          : "When I feel the urge in a review to mention who missed last week's request",
        thenMove: ko
          ? "누구 탓을 떠나서, 어제 창고 박스 재고랑 택배 수거 시간은 어땠는지 1분만 먼저 보죠."
          : "Setting past requests aside—let's hear what the warehouse side saw with boxes and pickup timing.",
        motivatedByMomentIds: ["moment-1"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "방어 공방 대신 놓치고 있던 창고 쪽 원인이 테이블에 올라와요."
          : "Replaces defensive blame with a clearer view of the whole shipping process.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "알림 규칙 작업이 커서 다음 달 계획으로 빼야 할 때"
          : "When full alert setup genuinely has to wait until next month",
        thenMove: ko
          ? "정식 알림 규칙은 다음 달로 두되, 다은 님 말씀하신 대량 주문 미리 알림 한 줄만 오늘 같이 묶어서 정할게요."
          : "Full alert rules move to next month, and let's agree on one simple bulk-order heads-up message this week.",
        motivatedByMomentIds: ["moment-2"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "상대의 '알겠습니다' 체념 대신 함께 책임지는 균형이 살아나요."
          : "Protects shared ownership instead of leaving a teammate frustrated.",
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
      meetingTitle: ko ? "예시 회의" : "Sample Meeting",
      focusPerson,
      oneLineMirror: {
        tradeoffSummary: ko
          ? "회의록이 비어 있어서 대화를 바탕으로 정리할 수 없어요."
          : "No meeting remarks have been added yet.",
        strengthSide: ko ? "말한 사람 이름이 적힌 회의록을 붙여 넣어 주세요." : "Paste a transcript with speaker names to review.",
        costSide: ko ? "아직 대화 내용이 없어요." : "No conversation data yet.",
      },
      dissentClosedCount: 0,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko ? "비교할 대화 내용이 충분하지 않아요." : "Not enough remarks to spot a quiet voice.",
      },
      moments: [],
      collaboratorPortrait: {
        headline: ko ? "살펴볼 대화가 아직 충분하지 않아요." : "Not enough remarks yet to see your meeting patterns.",
        signature: ko ? "회의록을 넣으면 대화 근거를 바탕으로 이번 회의 속 나를 정리해 드려요." : "Add a transcript to see what stood out for you in this meeting.",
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
    usedStarts.add(0);
    candidates.push({ start: 0, end: Math.min(turns.length - 1, 2), signal: "deferred-concern" });
    if (turns.length >= 5) {
      const midStart = Math.max(2, mid - 1);
      usedStarts.add(midStart);
      candidates.push({
        start: midStart,
        end: Math.min(turns.length - 1, mid + 1),
        signal: "softened-stance",
      });
    }
  } else if (candidates.length === 1 && turns.length >= 5) {
    const altStart = !usedStarts.has(0) && candidates[0].start >= 3
      ? 0
      : Math.max(0, turns.length - 3);
    if (!usedStarts.has(altStart)) {
      candidates.push({
        start: altStart,
        end: Math.min(turns.length - 1, altStart + 2),
        signal: "deferred-concern",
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
          ? "말이 넘어가는 사이 흐름이 끊긴 순간"
          : cand.signal === "quick-concession"
            ? "짧은 동의로 이야기가 닫힌 순간"
            : "생각이 갈린 뒤 빠르게 정리된 순간"
        : cand.signal === "cut-off-entry"
          ? "Abrupt switch between speakers"
          : cand.signal === "quick-concession"
            ? "Fast wrap-up with a brief agreement"
            : "Different views closed quickly",
      signalType: cand.signal,
      observation: ko
        ? `${w.timestampStart}–${w.timestampEnd} 무렵 ${firstTurn.speaker} 님 발언 뒤 바로 ${lastTurn.speaker} 님 말로 이어지며 ${focusSpokeHere ? `${focusPerson} 님과 함께` : "참석자들 사이에서"} 이야기가 빠르게 닫혔어요.`
        : `Between ${w.timestampStart} and ${w.timestampEnd}, the conversation moved from ${firstTurn.speaker} to ${lastTurn.speaker} and closed quickly.`,
      otherSpeakerShift: ko
        ? `${lastTurn.speaker} 님의 말 이후 더 물어보지 않고 다음 이야기로 넘어갔어요.`
        : `${lastTurn.speaker}'s reply marked the end of talking through this point.`,
      reflectionPrompt: ko
        ? `${focusPerson} 님, 이 순간이 이렇게 마무리될 때 속으로 바라던 방향과 같았나요?`
        : `${focusPerson}, did the way this moment wrapped up match what you meant in the room?`,
      starterIntents: ko
        ? [
            "흐름을 끊지 않고 빨리 맞추는 게 우선이었어요",
            "사실 한 번 더 짚고 싶었지만 타이밍을 놓쳤어요",
            "상대가 충분히 동의했다고 봤어요",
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
    meetingTitle: ko ? "회의 대화 돌아보기" : "Meeting Conversation Check",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary: `${focusPerson} 님 중심 흐름에서는 의견을 빠르게 모으는 힘이 보이지만, 넘어가기 전 짧은 답들이 더 풀리지 못하고 닫혔을 수 있어요.`,
          strengthSide: "이야기를 한 방향으로 모으고 끝날 때까지 흐트러짐 없이 이끌었어요.",
          costSide: "말이 겹치거나 짧은 '네/알겠습니다'로 넘어간 순간의 속마음이 확인되지 않았어요.",
        }
      : {
          tradeoffSummary: `Around ${focusPerson}, the meeting kept a crisp pace, yet several quick shifts closed before quieter reactions came out.`,
          strengthSide: "Kept remarks focused toward clear wrap-up points.",
          costSide: "Short agreements and fast switches left hidden doubts untested.",
        },
    dissentClosedCount: moments.length,
    constrainedVoice: {
      speaker: quietCandidate,
      evidence: ko
        ? `전체 대화에서 ${quietCandidate} 님의 발언 비중과 말이 가장 짧았어요.`
        : `${quietCandidate} spoke the least and gave the shortest replies in this meeting.`,
    },
    moments,
    collaboratorPortrait: {
      headline: ko
        ? `${focusPerson} 님은 대화 속도를 유지하는 대신, 주제가 바뀔 때의 짧은 신호를 그냥 지나치는 편이었어요.`
        : `When keeping the meeting moving, ${focusPerson} tended to pass over short signals between topics.`,
      signature: ko
        ? "핵심 쟁점을 빠르게 정리해 다음으로 넘기지만, 짧은 맞장구 뒤에 남은 다른 생각을 확인하는 여백은 좁은 편이에요."
        : "You move exchanges cleanly toward closing, leaving less pause after short agreements.",
      strengths: [
        {
          text: ko
            ? "이야기가 길어질 수 있는 대목에서 방향을 잃지 않고 진행했어요."
            : "Kept remarks focused without losing track of the topic.",
          evidenceMomentIds: [firstMomentId],
        },
      ],
      pressures: [
        {
          text: ko
            ? "주제가 넘어갈 때 짧은 동의가 나오면 진짜 동의인지 확인하지 않고 넘어가는 편이에요."
            : "Treats quick agreement remarks as settled without double-checking.",
          evidenceMomentIds: [moments[moments.length - 1]?.id ?? firstMomentId],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? `${quietCandidate} 님처럼 말이 짧은 참여자의 속마음이 충분히 나오기 전에 다음 안건으로 넘어갔을 수 있어요.`
            : `Quieter voices like ${quietCandidate} may not get a second beat before the topic moves on.`,
          evidenceMomentIds: [firstMomentId],
        },
      ],
      openQuestions: ko
        ? ["겉으로는 동의가 나왔지만 실제로는 찝찝함이 남았을 것 같은 발언은 어디였나요?"]
        : ["Which brief agreement felt easiest to take at face value in the moment?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "누군가 짧은 '네/괜찮아요'로만 답하고 표정이나 맥락이 애매할 때"
          : "When a teammate gives only a brief agreement right before we move on",
        thenMove: ko
          ? "넘어가기 전에 10초만, 혹시 걸리는 부분이 하나라도 있으면 지금 꺼내 주세요."
          : "Before we lock this, is there even one small concern worth naming for 10 seconds?",
        motivatedByMomentIds: [firstMomentId],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "습관적인 맞장구를 진짜 동의와 구분해 낼 수 있어요."
          : "Separates polite sign-offs from genuine agreement.",
      },
    ],
    modelUsed: "mock",
    usedMock: true,
  };
}

export const CITATION_TOKEN_RE = /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g;

export function extractCitationTimestamps(text: string): string[] {
  const matches: string[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(CITATION_TOKEN_RE)) {
    const ts = match[1];
    if (ts && !seen.has(ts)) {
      seen.add(ts);
      matches.push(ts);
    }
  }
  return matches;
}

export function stripCitationTokens(text: string): string {
  return text
    .replace(CITATION_TOKEN_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isLowEffortRationale(text: string): boolean {
  const substantive = stripCitationTokens(text);
  if (substantive.length < 8) return false;
  const compact = substantive.replace(/\s+/g, "");
  if (/^[\d\p{P}\p{S}]+$/u.test(compact)) return true;
  if (/^(.{1,2})\1{3,}$/u.test(compact)) return true;
  if (/^(.)\1{4,}/u.test(compact)) return true;
  return false;
}
