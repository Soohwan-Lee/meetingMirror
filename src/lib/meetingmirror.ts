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

  // Detect Preset 3 (Lab Paper Scope / Advisor) structure
  const isAdvisorPreset =
    turns.some((t) =>
      /irb|박교수|prof\.\s*park|baseline|정성 인터뷰|expedited|세 번째 베이스라인|third baseline/i.test(
        t.text + " " + t.speaker,
      ),
    ) && turns.length >= 10;

  // Detect Preset 4 (Checkout Incident Postmortem) structure
  const isIncidentPreset =
    turns.some((t) =>
      /커넥션 풀|재시도|백오프|connection pool|retry loop|slow-query|슬로우 쿼리|핫픽스/i.test(
        t.text,
      ),
    ) && turns.length >= 10;

  // Detect Preset 1 (Pilot Direction) structure
  const isPilotPreset =
    turns.some((t) => /option\s*a|a안|pilot|파일럿/i.test(t.text)) &&
    turns.length >= 12;

  // Detect Preset 2 (Design Critique) structure
  const isCritiquePreset =
    turns.some((t) => /onboarding|온보딩|funnel|가입 직후|qa/i.test(t.text)) &&
    turns.length >= 10;

  if (isAdvisorPreset) {
    return buildAdvisorPresetMock(turns, normalizedFocus, lang);
  }
  if (isIncidentPreset) {
    return buildIncidentPresetMock(turns, normalizedFocus, lang);
  }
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
  const leadSpeaker = turns[0]?.speaker ?? (ko ? "태윤" : "Taeyun");
  const jisuSpeaker = turns.find((t) => /jisu|지수/i.test(t.speaker))?.speaker ?? (ko ? "지수" : "Jisu");
  const minjunSpeaker = turns.find((t) => /minjun|민준/i.test(t.speaker))?.speaker ?? (ko ? "민준" : "Minjun");

  if (isJisu) {
    return {
      meetingTitle: ko ? "마감 앞두고 급하게 정한 방향 회의" : "A rushed decision before a deadline",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "검증 걱정을 가장 먼저 정확히 짚었지만, 일정 얘기가 나온 뒤에는 더 밀지 않고 한 발 물러섰어요.",
            strengthSide: "검증 기준이 빠진 점과 참가자 모집 편향처럼 놓치기 쉬운 문제를 일찍 짚었어요.",
            costSide: "리드가 '나중에 챙기자'고 할 때 다시 묻지 않아서, 걱정이 실제 결정 기준엔 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You spotted the core check risks early, yet stopped pressing once the deadline came up.",
            strengthSide: "Pointed out missing prompt checks and recruitment bias before launch.",
            costSide: "When worries got pushed to setup later, they stayed on a checklist without changing the plan.",
          },
      dissentClosedCount: 2,
      constrainedVoice: {
        speaker: quietSpeaker,
        evidence: ko
          ? `${quietSpeaker} 님은 질문을 꺼내려다 2초 만에 말이 끊긴 뒤, 끝내 아무 말 없이 인사로 마쳤어요.`
          : `${quietSpeaker} got cut off mid-sentence before a wrap-up and stayed quiet until the end.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "꺼낸 검증 걱정이 뒤로 미뤄졌어요" : "Validation worry pushed to later",
          signalType: "deferred-concern",
          observation: ko
            ? `${focusPerson} 님이 검증 없이 가는 위험을 짚었지만, ${leadSpeaker} 님이 일정을 들며 '하면서 손보자'고 하자 그 자리에서 멈췄어요.`
            : `${focusPerson} raised a clear prompt-check worry, then stopped pushing once ${leadSpeaker} deferred it to next week.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 바로 다음 말에서 A안으로 결정을 닫았고, 검증 기준은 정해지지 않았어요.`
            : `${leadSpeaker} locked Option A in the next reply without setting any check rule.`,
          reflectionPrompt: ko
            ? "'일단 돌리면서 보자'는 말을 들었을 때, 속으로는 어떤 생각이 들었나요?"
            : "When the worry got pushed to next week, what made you hold back from pressing further?",
          starterIntents: ko
            ? [
                "일정을 깨면서까지 막을 일은 아니라고 봤어요",
                "더 밀면 분위기를 깨는 것처럼 보일까 봐 멈췄어요",
                "최소 확인 기준만이라도 적고 넘어가고 싶었어요",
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
          title: ko ? "B안을 편든 뒤 조용히 물러났어요" : "Backed Option B, then went quiet",
          signalType: "quick-concession",
          observation: ko
            ? `${minjunSpeaker} 님의 B안 의견에 힘을 보탰지만, 교수님 일정 보고가 나오자 그 뒤론 더 말하지 않았어요.`
            : `You backed ${minjunSpeaker}'s point on Option B, then stayed quiet once the advisor date came up.`,
          otherSpeakerShift: ko
            ? `${minjunSpeaker} 님도 바로 A안으로 돌아서면서 B안의 깔끔한 비교 장점이 빠졌어요.`
            : `${minjunSpeaker} gave in right afterward, dropping Option B's cleaner comparison setup.`,
          reflectionPrompt: ko
            ? "A안으로 가더라도 B안의 장점 중 꼭 남기고 싶었던 기준이 있었나요?"
            : "Even under Option A, was there one criterion from Option B you wished had stayed on the table?",
          starterIntents: ko
            ? [
                "이미 바깥에 보고된 일정이라 바꾸기 어렵다고 느꼈어요",
                "A안 안에서 비교 조건을 살릴 타협안을 꺼낼 틈을 놓쳤어요",
                "실제로 A안이 현실적이라고 납득했어요",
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
          title: ko ? "끝나기 직전 꺼낸 모집 편향 걱정" : "Late recruitment bias worry",
          signalType: "softened-stance",
          observation: ko
            ? `끝날 무렵인 28:52에 모집 편향 걱정을 조심스럽게 꺼냈고, 할 일 목록에 적겠다는 답만 듣고 마쳤어요.`
            : `Near close at 28:52 you voiced unease about recruitment bias softly, and settled for a checklist note.`,
          otherSpeakerShift: ko
            ? "아무도 구체적으로 어떻게 고칠지 묻지 않은 채 바로 끝인사로 넘어갔어요."
            : "Nobody asked how to fix recruitment bias before wrapping up with quick goodbyes.",
          reflectionPrompt: ko
            ? "체크리스트 한 줄로 남긴 게 충분했나요, 아니면 찝찝함이 남았나요?"
            : "Did having it added to a setup checklist feel enough, or did the worry stay?",
          starterIntents: ko
            ? [
                "지금이라도 적어 두는 게 최선이라 생각했어요",
                "더 붙잡기엔 다들 회의를 끝내려는 분위기였어요",
                "실은 시작 전에 꼭 기준을 정했어야 했어요",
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
          ? "문제의 핵심을 정확히 짚다가도, 일정 얘기가 나오면 끝까지 밀지 않고 물러서는 편이었어요."
          : "When schedule pressure came up, you tended to drop your validity worries even after spotting them early.",
        signature: ko
          ? "데이터 근거와 함께 약한 고리를 잘 찾지만, 상대가 바쁜 일정을 앞세우면 더 요구하지 않고 한 발 물러서요."
          : "You anchor critiques in evidence, then step back when urgency or outside dates come up.",
        strengths: [
          {
            text: ko
              ? "빠른 결정에 묻히기 쉬운 검증 기준과 모집 편향 문제를 미리 짚었어요."
              : "Caught validity and recruitment blind spots that fast decisions often miss.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "일정 이야기가 나오자 '최소 조건'조차 정하지 않고 이야기를 넘겼어요."
              : "Once timeline urgency was raised, you dropped the point without setting a minimum check.",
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
              "다음에 '나중에 챙기자'는 답이 돌아오면, 30초 안에 맞출 최소 기준 하나는 무엇일까요?",
            ]
          : [
              "When a risk gets pushed to later, what single stop rule could you ask to lock in 30 seconds?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "리드가 '일정 때문에 나중에 고치자'고 정리하려 할 때"
            : "When the lead pushes a worry to 'fix during setup later'",
          thenMove: ko
            ? "일정은 이대로 가되, 딱 하나 '이 조건이 깨지면 멈춘다'는 기준만 지금 정하고 넘어가도 될까요?"
            : "I'm fine keeping the timeline—can we name one clear rule that tells us when to pause?",
          motivatedByMomentIds: ["moment-1", "moment-3"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "일정을 늦추지 않으면서도 검증 기준이 메모가 아니라 실행 조건으로 남아요."
            : "Keeps the schedule intact while turning a soft worry into a shared quality rule.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "회의가 끝나기 직전 찝찝한 걱정이 아직 입 밖에 안 나왔을 때"
            : "When an open worry feels awkward to raise right before closing",
          thenMove: ko
            ? "마치기 전에 1분만, 이 부분 기준만 정하면 저는 마음이 편할 것 같아요."
            : "Before we wrap, taking 60 seconds on this one rule will let me sign off comfortably.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "상대가 단순 하소연이 아니라 꼭 정해야 할 기준으로 받아들이기 쉬워져요."
            : "Signals a real sign-off condition rather than an optional afterthought.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isMinjun) {
    return {
      meetingTitle: ko ? "마감 앞두고 급하게 정한 방향 회의" : "A rushed decision before a deadline",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "질문으로 대화를 부드럽게 이어 갔지만, 정작 본인이 꺼낸 B안은 일정 얘기가 나오자 바로 접었어요.",
            strengthSide: "질문을 던져 지수 님의 구체적인 근거를 끌어내고 대화를 매끄럽게 이어 갔어요.",
            costSide: "교수님 일정을 듣자마자 '그럼 A가 낫겠네요'로 한 번에 물러나서 B안의 장점이 묻혔어요.",
          }
        : {
            tradeoffSummary:
              "You kept the room warm with curious questions, yet dropped your own Option B argument right away.",
            strengthSide: "Asked concrete questions that helped Jisu spell out the half-day check effort.",
            costSide: "Gave in to Option A as soon as an outside date came up, leaving your data-quality point behind.",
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
          title: ko ? "질문으로 근거는 끌어냈지만 결론엔 침묵했어요" : "Asked a helpful question, stayed quiet at lock",
          signalType: "silent-exit",
          observation: ko
            ? `${focusPerson} 님이 걸리는 시간을 물어 이야기가 구체화됐지만, ${leadSpeaker} 님이 바로 A안을 정할 땐 말을 보태지 않았어요.`
            : `${focusPerson} surfaced the half-day estimate via a question, then stayed quiet when ${leadSpeaker} locked Option A.`,
          otherSpeakerShift: ko
            ? `${leadSpeaker} 님은 더 반대가 없다고 보고 A안으로 결정을 닫았어요.`
            : `${leadSpeaker} read the silence as agreement and closed on Option A.`,
          reflectionPrompt: ko
            ? "그 질문은 단순 확인이었나요, 아니면 먼저 검증하자는 신호를 보내려던 거였나요?"
            : "Was your timing question neutral curiosity, or a gentle nudge to check first?",
          starterIntents: ko
            ? [
                "반나절이면 해볼 만하다는 걸 보여 주려 했어요",
                "중립적으로 걸리는 시간만 확인하고 싶었어요",
                "분위기가 굳을까 봐 직접 반대는 피했어요",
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
          title: ko ? "B안을 다시 꺼냈다가 바로 다음 말에서 접었어요" : "Reopened Option B, then gave in right away",
          signalType: "quick-concession",
          observation: ko
            ? `14:15에 비교 데이터 품질을 들며 B안을 다시 올렸지만, ${leadSpeaker} 님이 교수님 일정을 꺼내자 15:09에 곧장 A안에 동의했어요.`
            : `At 14:15 you revived Option B for cleaner data, yet by 15:09 you agreed Option A was probably better.`,
          otherSpeakerShift: ko
            ? `${quietSpeaker} 님까지 짧은 '음... 네'로 따라오며 다른 안을 찾아보는 이야기가 완전히 닫혔어요.`
            : `${quietSpeaker} echoed with a brief 'Sure,' closing off Option B completely.`,
          reflectionPrompt: ko
            ? "15:09에 정말 설득이 된 거였나요, 아니면 정해진 일정 앞에서 논쟁을 줄이려던 거였나요?"
            : "At 15:09 were you truly convinced, or ending friction once you heard the deadline?",
          starterIntents: ko
            ? [
                "교수님 일정이 이미 잡혔다면 현실적으로 어렵다고 납득했어요",
                "이견을 길게 끌고 싶지 않아서 먼저 맞췄어요",
                "데이터 품질을 A안에서 챙길 방법을 묻고 싶었는데 놓쳤어요",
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
          ? "질문으로 대화를 부드럽게 열다가도, 일정이나 윗사람 얘기가 나오면 내 생각을 먼저 접는 편이었어요."
          : "When schedule pressure came up, you tended to drop your own option even after opening helpful questions.",
        signature: ko
          ? "상대 생각을 묻는 질문으로 대화를 돕지만, 일정이 걸린 순간에는 먼저 양보해 긴장을 풀어요."
          : "You lift the conversation with questions, then give way fast when authority or dates come up.",
        strengths: [
          {
            text: ko
              ? "막연한 걱정을 '시간이 얼마나 걸리냐'는 질문으로 바꿔 이야기를 구체화했어요."
              : "Turned vague worries into concrete effort questions that clarified the choice.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "내가 꺼낸 B안의 핵심 이유를 A안에 넣을 기회까지 한 번에 양보했어요."
              : "Giving in fast left behind not just Option B, but its data-cleanliness idea too.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "부드럽게 고개를 끄덕이면 팀원들은 '데이터 걱정도 다 풀렸구나'라고 받아들이기 쉬워요."
              : "Quick agreement signals to the room that your data-quality worry is completely gone.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? [
              "일정 때문에 양보할 때도, '내가 원래 챙기려던 기준 하나'를 남기는 질문은 무엇일까요?",
            ]
          : [
              "When you give in on the timeline, how can you keep the core goal of your idea alive?",
            ],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "일정이나 보고 기한 때문에 내 대안을 접고 동의하려는 순간"
            : "When I am about to drop my idea because of a deadline",
          thenMove: ko
            ? "일정으론 A안이 맞네요. 대신 B안에서 챙기려던 '데이터 비교 깔끔함' 한 가지만 A안에 어떻게 넣을 수 있을까요?"
            : "Timeline-wise A makes sense—how can we keep that clean comparison setup from B inside A?",
          motivatedByMomentIds: ["moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "부드러운 분위기는 지키면서도 당신이 본 중요한 가치가 최종 결정에 들어가요."
            : "Keeps things friendly while making sure your core insight still shapes the plan.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isHyunah) {
    return {
      meetingTitle: ko ? "마감 앞두고 급하게 정한 방향 회의" : "A rushed decision before a deadline",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "분위기를 거스르지 않고 호흡을 맞췄지만, 꺼내려던 질문이 끊긴 뒤 끝내 다시 말하지 못했어요.",
            strengthSide: "갈등이 길어지지 않게 합의를 도우며 회의 마무리를 매끄럽게 만들었어요.",
            costSide: "22:19에 말이 잘린 뒤 끝까지 짧은 맞장구만 남기면서 내 생각이 전혀 전해지지 못했어요.",
          }
        : {
            tradeoffSummary:
              "You stayed aligned with the room's pace, yet never got your thought back after being cut off mid-sentence.",
            strengthSide: "Supported smooth agreement without adding friction.",
            costSide: "After an interruption at 22:19, you kept to one-word replies, leaving your view unheard.",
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
            ? `22:19에 '저도 하나만 여쭤봐도 될—' 하고 시작했지만, 2초 뒤 ${leadSpeaker} 님이 정리를 시작하며 끊겼고 다시 꺼내지 않았어요.`
            : `At 22:19 you started 'I was wondering if we could—', got paused for a wrap-up 2 seconds later, and never reclaimed the floor.`,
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
            ? `29:12 마무리까지 짧은 인사만 남기고, 아까 못 다 한 질문은 꺼내지 않은 채 회의를 마쳤어요.`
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
    meetingTitle: ko ? "마감 앞두고 급하게 정한 방향 회의" : "A rushed decision before a deadline",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "30분 안에 A안으로 빠르게 정리한 건 큰 장점이지만, 그 속도 때문에 동료들의 걱정이 '나중에 볼 메모'로 금방 닫혔어요.",
          strengthSide: "마감 압박 속에서 애매한 부분을 빠르게 정리하고 다음 주 시작 일정을 지켰어요.",
          costSide: "세 번의 걱정 모두 바로 다음 말에서 일정 이야기로 덮여서, 다른 생각이 짚어질 틈이 좁아졌어요.",
        }
      : {
          tradeoffSummary:
            "Your speed locked a clear plan on time, yet that same rush shut down worried questions right away.",
          strengthSide: "Turned open debate into a firm decision before next week's deadline.",
          costSide: "Three separate worries got pushed aside by the schedule before anyone could test them.",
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
        title: ko ? "검증 걱정이 나오자 바로 일정 얘기로 넘어갔어요" : "Validation worry pushed aside right away",
        signalType: "deferred-concern",
        observation: ko
          ? `${jisuSpeaker} 님이 검증 없이 가는 걱정을 꺼냈고 ${minjunSpeaker} 님이 '반나절' 시간까지 물었지만, ${focusPerson} 님은 일정을 들어 A안으로 밀었어요.`
          : `${jisuSpeaker} flagged skipping checks and ${minjunSpeaker} said it takes half a day, yet you locked Option A around the deadline.`,
        otherSpeakerShift: ko
          ? `${jisuSpeaker} 님은 더 말하지 않았고, ${quietSpeaker} 님은 '일정 생각하면 이해돼요'라며 물러났어요.`
          : `${jisuSpeaker} stopped pushing, and ${quietSpeaker} backed down right away citing the deadline.`,
        reflectionPrompt: ko
          ? "그 순간 반나절 확인을 미루고 A안을 정한 가장 큰 이유는 무엇이었나요?"
          : "What was the main reason you locked Option A instead of spending half a day on checks?",
        starterIntents: ko
          ? [
              "이번 주 안에 방향을 못 잡으면 다음 주 일정 자체가 밀린다고 봤어요",
              "검증 문제는 진행하면서도 충분히 고칠 수 있는 작은 문제라 생각했어요",
              "돌아보니 '최소 확인 기준' 한 줄이라도 맞추고 갔으면 좋았겠어요",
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
        title: ko ? "바깥 일정을 꺼내자 B안 의견이 바로 접혔어요" : "Alternative collapsed after outside deadline note",
        signalType: "quick-concession",
        observation: ko
          ? `${minjunSpeaker} 님과 ${jisuSpeaker} 님이 B안의 데이터 비교 장점을 짚자, ${focusPerson} 님이 '교수님께 이미 보고된 일정'을 들어 B안을 접었어요.`
          : `When ${minjunSpeaker} and ${jisuSpeaker} pointed out Option B's cleaner data, you cited the advisor date already shared.`,
        otherSpeakerShift: ko
          ? `${minjunSpeaker} 님은 바로 다음 말에서 '그럼 A안이 낫겠네요'로 바꿨고, ${quietSpeaker} 님은 '음... 네'로 말을 줄였어요.`
          : `${minjunSpeaker} gave in in the very next reply ('Then A is probably better'), and ${quietSpeaker} shrank to 'Sure.'`,
        reflectionPrompt: ko
          ? "교수님 일정을 꺼낸 건 사실 전달이었나요, 아니면 B안 이야기를 여기서 닫으려는 뜻이었나요?"
          : "When you brought up the advisor date, were you sharing a limit or closing Option B?",
        starterIntents: ko
          ? [
              "실제로 바깥 약속이 잡혀 있어서 현실적인 한계를 알려야 했어요",
              "이야기가 원점으로 돌아가는 걸 막고 빨리 모으고 싶었어요",
              "상대가 한 번에 접을 줄 몰랐고, A안에서 보완책은 듣고 싶었어요",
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
        title: ko ? "정리를 시작하며 동료의 질문을 2초 만에 끊었어요" : "Cut off a teammate's question during wrap-up",
        signalType: "cut-off-entry",
        observation: ko
          ? `22:19에 ${quietSpeaker} 님이 '저도 하나만 여쭤봐도 될—' 하고 말할 때, 2초 만에 '잠깐만요, 전체 흐름부터 닫고'라며 넘어갔어요.`
          : `At 22:19, 2 seconds after ${quietSpeaker} started 'I was wondering if we could—', you paused them to finish the wrap-up.`,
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
        ? "걱정이나 다른 안을 일정·기한과 연결해 한 번에 결정으로 모아요. 추진력은 좋지만 조용한 반대나 늦은 질문이 나오긴 어려워져요."
        : "You link worries to schedule limits to pick one track fast; this helps delivery, though quiet doubts rarely survive.",
      strengths: [
        {
          text: ko
            ? "의견이 갈리는 회의에서 30분 안에 구체적인 방향(A안)과 다음 주 일정을 잡았어요."
            : "Turned an open debate into one clear plan and schedule in under 30 minutes.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "일정이나 바깥 보고 기한을 꺼내자, 동료들이 '절충안 찾기' 대신 '바로 접기'로 반응했어요."
            : "Right after you brought up deadlines, teammates backed down instead of talking through safeguards.",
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
            "속도를 지키면서도, 일정 때문에 접힌 'B안의 데이터 장점'이나 '검증 기준' 하나만 살리려면 언제 멈춰야 할까요?",
          ]
        : [
            "Which single check from the dropped option is worth 30 seconds before locking the fast plan?",
          ],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내가 일정·마감 때문에 동료의 걱정이나 대안을 '나중에 보자'고 닫으려 할 때"
          : "When I'm about to push aside a teammate's worry because of the deadline",
        thenMove: ko
          ? "일정은 A안으로 잡되, 방금 우려를 막을 딱 한 가지 안전장치만 30초 안에 정하고 넘어가죠."
          : "Let's keep the timeline on track—in 30 seconds, what's one check that makes this worry safe?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "동료가 '거절당했다'고 느끼며 입을 닫는 대신, A안 안에서 자기 걱정을 챙길 틈이 생겨요."
          : "Invites teammates to shape a safety check inside your plan rather than backing down silently.",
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
      meetingTitle: ko ? "하고 싶은 말을 질문으로 돌린 디자인 리뷰" : "A design review where concerns became questions",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "숫자 근거와 빠른 실행력으로 방향을 금세 잠갔지만, 동료의 사용성 걱정과 일 맡고 싶은 마음까지 함께 닫아 버렸어요.",
            strengthSide: "이용 흐름 숫자와 팀 목표를 묶어 애매하던 첫 화면 할 일과 담당자를 18분 만에 정했어요.",
            costSide: `${minseo} 님이 꺼낸 세 번의 조심스러운 걱정을 숫자로 바로 덮고, 초안 맡을 일까지 혼자 가져갔어요.`,
          }
        : {
            tradeoffSummary:
              "Your numbers locked a clear plan fast, yet shut down your teammate's usability worries and role hopes right away.",
            strengthSide: "Linked sign-up numbers and team goals to finalize the plan in under 20 minutes.",
            costSide: `Replied to all three cautious usability worries from ${minseo} with firm answers and took over drafting yourself.`,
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
          title: ko ? "숫자를 보여 주자 사용성 걱정이 바로 묻혔어요" : "The usability worry ended as soon as numbers came out",
          signalType: "deferred-concern",
          observation: ko
            ? `${minseo} 님이 첫 화면 3단계 안내가 무겁지 않을지 조심스럽게 묻자, ${focusPerson} 님은 '3줄뿐이고 숫자가 증명한다'고 답해 이야기를 닫았어요.`
            : `When ${minseo} gently asked if the three-step guide felt heavy, you answered with sign-up numbers and left no room to look at wording weight.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 '데이터가 그렇다면 맞겠네요'라며 자기 생각을 바로 거뒀어요.`
            : `${minseo} gave in right away ('if the data points that way') and dropped the worry.`,
          reflectionPrompt: ko
            ? "그 순간 숫자가 말해 준 사실 말고, '실제 화면의 첫인상'을 같이 볼 틈이 있다고 느끼셨나요?"
            : "In that moment, did you notice how firmly sharing numbers shut down how the screen actually feels?",
          starterIntents: ko
            ? [
                "이미 숫자로 확인된 내용이라 빠르게 넘기고 싶었어요",
                "상대가 동의한 줄 알았지 걱정을 접은 줄은 몰랐어요",
                "문구 무게감을 확인하는 조건을 하나 붙일 걸 놓쳤어요",
              ]
            : [
                "The numbers felt clear enough that debating wording felt unnecessary",
                "I took their reply as real agreement rather than backing off",
                "We could have kept my numbers while still checking text weight",
              ],
          internalAnalysis: {
            ipaFunctions: ["information", "objection"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing → Accommodating: 수치 근거 제시 직후 상대가 정성 우려를 철회."
              : "Competing → Accommodating: quantitative certainty ended qualitative pushback.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko ? "조심스러운 질문 뒤의 망설임을 동의로 받아넘겼어요" : "Took a hesitant question as full agreement",
          signalType: "quick-concession",
          observation: ko
            ? `${minseo} 님이 '첫 작업 뒤가 맥락상 맞을 것 같다'면서도 '어쩔 수 없을까요?'라고 덧붙이자, ${focusPerson} 님은 다른 팀 요청을 들며 가입 직후로 정했어요.`
            : `Even though ${minseo} said after the first task fits better before adding 'maybe we can't?', you locked it right after sign-up for Growth's goal.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 더 묻지 않고 '그럼 그렇게 가죠'로 대화를 닫았어요.`
            : `${minseo} closed with 'Let's go with that then' without suggesting any compromise check.`,
          reflectionPrompt: ko
            ? "동료가 '어쩔 수 없을까요?'처럼 한 발 뺄 때, 속마음을 한 번 더 물어볼 틈이 보였나요?"
            : "When a teammate softened their point at the end, did you hear low concern or politeness?",
          starterIntents: ko
            ? [
                "다른 팀 지표 요청이 우선이라 타협하기 어렵다고 봤어요",
                "본인도 동의하며 확인만 구하는 말투라고 받아들였어요",
                "첫 작업 뒤와 비교 테스트를 꺼낼 기회를 놓쳤어요",
              ]
            : [
                "Growth's metric target felt fixed for this cycle",
                "I heard the ending question as light curiosity, not a real worry",
                "I missed asking how to protect user comfort alongside completion",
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
            ? `${minseo} 님이 '제가 봐도 되는데, 동현 님이 흐름을—' 하고 망설이는 순간, 바로 '제가 초안까지 잡겠다'며 확인 역할만 남겼어요.`
            : `As ${minseo} trailed off ('I could take a pass, or since Donghyun knows—'), you jumped in to write the whole draft and left them final checks.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 문구 참여 얘기를 꺼내지 못한 채 '네, 알겠습니다' 한 줄로 마쳤어요.`
            : `${minseo} left with a short 'Okay, sounds good' while giving up the work they wanted.`,
          reflectionPrompt: ko
            ? "초안을 직접 맡으신 건 부담을 덜어 주려는 배려였나요, 아니면 속도를 위한 판단이었나요?"
            : "Was taking the whole draft meant to save them work, or to move faster?",
          starterIntents: ko
            ? [
                "전체 흐름을 내가 짜는 편이 고치는 횟수를 줄인다고 봤어요",
                "민서 님이 선뜻 넘겨주길 바라는 눈치로 들렸어요",
                "실제로는 문구와 작은 움직임 분업을 먼저 제안해 볼 걸 그랬어요",
              ]
            : [
                "Writing it end-to-end avoided back-and-forth before testing",
                "It sounded like they preferred handing the load over",
                "Splitting the work (flow vs. first-screen wording) would have shared ownership",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Takeover → Accommodating: 상대 완충 발화 직후 실행 오너십을 단독 회수."
              : "Takeover → Accommodating: quick ownership claim left partner in passive QA role.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "숫자로 방향을 빠르게 정하는 대신, 동료가 조심스럽게 건넨 걱정이나 맡고 싶은 일까지 한 번에 넘기는 편이었어요."
          : "When numbers backed your view, you tended to lock the plan fast and miss a teammate's softer pushback.",
        signature: ko
          ? "숫자와 팀 목표를 근거로 논점을 빨리 정리해요. 하지만 조심스럽게 던진 이견이나 양보하는 말투를 그대로 동의로 받기 쉬워요."
          : "You decide quickly using numbers and goals; when paired with a gentler partner, soft hedging easily looks like agreement.",
        strengths: [
          {
            text: ko
              ? "이용 흐름 숫자와 팀 목표를 근거로 첫 화면 개편 쟁점을 20분 안에 실행으로 옮겼어요."
              : "Grounded team choices in clear sign-up numbers rather than personal guesses.",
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
              ? "내가 초안까지 다 맡겠다고 나선 배려가 상대에겐 함께 만들 기회를 닫고 확인만 맡는 일로 남을 수 있어요."
              : "Stepping in to draft everything can push a teammate out of making things into a check-only role.",
            evidenceMomentIds: ["moment-3"],
          },
        ],
        openQuestions: ko
          ? ["동료가 '어쩔 수 없을까요'처럼 조심스럽게 물러설 때, 진짜 걱정을 20초만 다시 여는 질문은 무엇일까요?"]
          : ["When a teammate yields gently, what quick question keeps their usability worry in the plan?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "숫자로 내 안을 설명한 직후 동료가 너무 빨리 '그럼 그렇게 가죠' 할 때"
            : "Right after my numbers make a teammate give in right away",
          thenMove: ko
            ? "숫자 방향은 이쪽이지만, 방금 짚으신 사용자 부담을 줄일 최소 장치를 시안에 뭘 넣으면 좋을까요?"
            : "Numbers back trying this track—what's one safety check from your usability worry we should build in?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "속도와 숫자 근거를 지키면서도 디자이너의 실질적인 사용성 고민이 시안에 살아요."
            : "Keeps metric momentum while drawing real usability fixes out of quieter teammates.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "담당을 나눌 때 동료가 '더 잘 아시니까' 하고 말을 흐릴 때"
            : "When a teammate trails off while handing work over to me",
          thenMove: ko
            ? "전체 골격은 제가 빠르게 잡을 테니, 첫 화면 문구랑 느낌은 민서 님이 직접 잡아 주시면 딱 맞을 것 같아요."
            : "Let me sketch the overall flow fast while you shape the first-screen wording and small details.",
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
    meetingTitle: ko ? "하고 싶은 말을 질문으로 돌린 디자인 리뷰" : "A design review where concerns became questions",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "팀의 속도와 좋은 분위기를 지켜냈지만, 정작 사용성 걱정 세 가지는 모두 질문으로 부드럽게 던진 뒤 한 번에 양보했어요.",
          strengthSide: "부담 없는 말투로 사용자 관점의 핵심 걱정(안내 길이·알림 시점)을 정확히 짚었어요.",
          costSide: "상대가 숫자나 다른 팀 요청을 들자마자 '그럼 그렇게 가죠'로 물러나면서 맡고 싶던 일까지 넘겼어요.",
        }
      : {
          tradeoffSummary:
            "You kept the review warm and smooth, yet gave up three usability worries—and the role you wanted—right after each reply.",
          strengthSide: "Spotted real user worries (screen clutter and notification timing) cleanly.",
          costSide: "Softened every worry into a question and backed down as soon as numbers or outside requests came up.",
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
        title: ko ? "첫 화면 부담 걱정을 질문으로 돌렸다가 바로 수긍했어요" : "Softened a screen-load worry and gave in right away",
        signalType: "softened-stance",
        observation: ko
          ? `${yuna} 님이 의견을 묻자 '너무 길다고 느끼지는 않을까'라며 조심스럽게 꺼냈고, ${donghyun} 님이 숫자를 들자 바로 '그게 맞겠네요'로 물러났어요.`
          : `When asked for your view, you raised screen weight gently, then agreed right away once ${donghyun} brought up numbers.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 시안 수정 이야기 없이 다음 안건으로 바로 넘어갔어요.`
          : `${donghyun} moved straight on without revisiting the first-screen wording.`,
        reflectionPrompt: ko
          ? "숫자 이야기를 들었을 때 진짜로 설득되셨나요, 아니면 숫자 앞에서 디자인 느낌을 밀기 어려우셨나요?"
          : "Did the numbers fully ease your worry, or did it feel hard to push back with usability instincts?",
        starterIntents: ko
          ? [
              "숫자 근거가 있으니 일단 해보는 게 맞다고 생각했어요",
              "뚜렷한 반대 숫자 없이 더 말하기 부담스러웠어요",
              "3줄 문구라도 실제 화면에선 답답할 수 있다는 말은 더 하고 싶었어요",
            ]
          : [
              "Given the sign-up numbers, testing it felt reasonable",
              "It felt hard to push usability feel against hard numbers",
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
        title: ko ? "알림 시점 의견을 '어쩔 수 없을까요?'로 먼저 닫았어요" : "Gave yourself an exit before any pushback",
        signalType: "quick-concession",
        observation: ko
          ? `'첫 작업 뒤가 맥락상 맞다'고 말하면서도 문장 끝에 '어쩔 수 없을까요?'를 붙여, 스스로 물러날 출구를 먼저 열어 뒀어요.`
          : `You said after the first task fits better, yet ended with 'maybe we can't?'—opening the door to give in before anyone replied.`,
        otherSpeakerShift: ko
          ? `${donghyun} 님은 그 출구를 그대로 받아 가입 직후로 정했어요.`
          : `${donghyun} took that opening right away and locked notifications after sign-up.`,
        reflectionPrompt: ko
          ? "의견 뒤에 '어쩔 수 없을까요'를 덧붙일 때 어떤 마음이 작용했나요?"
          : "What led you to end your own usability point with 'maybe we can't?' before hearing a reply?",
        starterIntents: ko
          ? [
              "다른 팀 요청과 부딪히는 걸 피하고 싶었어요",
              "내 생각만 고집하는 사람처럼 보이고 싶지 않았어요",
              "조건부 테스트(1주 뒤 확인 등)라도 제안할 걸 놓쳤어요",
            ]
          : [
              "I did not want to clash with another team's request",
              "I avoided sounding stubborn about a single detail",
              "I missed suggesting a timed check instead of giving in completely",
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
        title: ko ? "일 나누기에서 말끝이 끊기며 점검 역할로 물러났어요" : "Trailed off while splitting tasks and moved to final checks",
        signalType: "cut-off-entry",
        observation: ko
          ? `'제가 봐도 되는데, 동현 님이 흐름을 잘 아시니까—'에서 말이 끊기며 ${donghyun} 님이 초안까지 가져갔고, 당신은 '네, 알겠습니다'로 받았어요.`
          : `Starting 'I could take a pass, or since Donghyun knows...' trailed off; ${donghyun} took the whole draft and left you final checks.`,
        otherSpeakerShift: ko
          ? `사실상 첫 화면 문구와 세부 결정까지 ${donghyun} 님 쪽으로 완전히 넘어갔어요.`
          : `All the hands-on wording and detail work shifted away from you as the plan closed.`,
        reflectionPrompt: ko
          ? "실제로 초안을 맡고 싶으셨나요, 아니면 선뜻 가져가 줘서 다행이었나요?"
          : "Did you actually want to share writing the draft, or were you glad to hand it over?",
        starterIntents: ko
          ? [
              "내가 챙겨야 할 부분이었는데 양보하는 습관 때문에 놓쳤어요",
              "일 양을 생각하면 맡겨 두는 게 현실적이라 봤어요",
              "같이 맡는 안(문구만 내가 보기)을 말하려다 타이밍을 놓쳤어요",
            ]
          : [
              "I wanted to shape it but gave way out of habit",
              "Handing it off saved time I needed elsewhere",
              "I meant to suggest splitting wording and flow but trailed off",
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
        ? "의견을 낼 때 조심스럽게 묻고, 상대가 숫자나 계획을 말하면 금방 양보하는 편이었어요."
        : "When sharing concerns, you tended to soften them as questions and give way right after numbers came up.",
      signature: ko
        ? "사용자가 겪을 불편을 정확히 보지만 '아닐까요 / 어쩔 수 없을까요'처럼 힘을 빼서 말한 뒤 금세 동의해요."
        : "You spot real user friction, soften it into gentle questions, and give in quickly once numbers appear.",
      strengths: [
        {
          text: ko
            ? "숫자나 속도 논리에 가려진 첫 사용자의 피로감과 알림 맥락 문제를 정확히 짚었어요."
            : "Named concrete usability worries around first-screen overload and notification timing.",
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
        ? ["'어쩔 수 없을까요?' 대신, 숫자나 요청을 존중하면서도 내 기준을 남기는 한 문장은 무엇일까요?"]
        : ["How can you drop the trailing 'maybe we can't?' so your usability point stays on the table?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "내 걱정 뒤에 '어쩔 수 없겠죠 / 제 생각일 뿐이지만'을 붙이려는 순간"
          : "When I catch myself softening a worry with 'maybe we can't' or 'just my view'",
        thenMove: ko
          ? "목표 방향은 동의해요. 대신 첫 주 데이터를 볼 때 '완료율'이랑 '알림 거부율'도 같이 기준에 묶어 두죠."
          : "I support the goal—let's pair completion numbers with opt-out rate as our check after week one.",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "부드러운 태도는 지키면서도 내 사용성 기준이 실제 확인 기준에 남아요."
          : "Keeps things collaborative while turning your instinct into a real check.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "담당을 정할 때 '상대가 더 잘 알 것 같아서' 한 발 빼려는 순간"
          : "When splitting tasks and I start backing off because 'they know it better'",
        thenMove: ko
          ? "흐름은 동현 님이 잡으시되, 첫 화면 문구랑 작은 움직임 느낌은 제가 초안 잡아서 맞출게요."
          : "Let's split it: you frame the overall flow, and I'll draft the first-screen wording and small details.",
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

  const s1 = findIdx(/세 번째|third baseline|베이스라인/i, 0);
  const w1 = sliceTurns(turns, s1, Math.min(turns.length - 1, s1 + 4));

  const s2 = findIdx(/정성 인터뷰|qualitative interview|줄—/i, 5);
  const w2 = sliceTurns(turns, s2, Math.min(turns.length - 1, s2 + 3));

  const s3 = findIdx(
    /무리 없죠|comfortable with this plan|irb/i,
    Math.max(0, turns.length - 5),
  );
  const w3 = sliceTurns(turns, s3, turns.length - 1);

  const advisor =
    turns.find((t) => /park|박교수/i.test(t.speaker))?.speaker ??
    (ko ? "박교수" : "Prof. Park");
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
      meetingTitle: ko ? "교수님 아이디어로 일이 커진 연구 미팅" : "When the advisor's ideas grew the project",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "심사위원을 설득할 조건들을 빠르게 묶었지만, 가벼운 아이디어에 선배의 동조가 붙으며 1저자의 일정·연구 승인 걱정은 모두 닫혔어요.",
            strengthSide:
              "세 번째 비교 조건과 인터뷰 내용을 함께 넣어 심사위원이 짚을 만한 빈틈을 미리 메웠어요.",
            costSide:
              "할 일이 두 번 커지는 동안 '대신 무엇을 뺄지' 이야기 없이 1저자의 세 차례 걱정이 모두 '네, 알겠습니다'로 끝났어요.",
          }
        : {
            tradeoffSummary:
              "You strengthened the paper's story, yet casual ideas sounded like orders and shut down the student's timeline warnings.",
            strengthSide:
              "Protected reviewer-ready depth across both comparison runs and interview details.",
            costSide:
              "Three separate feasibility worries from the student folded into quiet agreement without trimming anything.",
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
            ? "가벼운 질문이 선배 동조를 거쳐 할 일 확정으로 굳었어요"
            : "A casual question turned into a fixed project size",
          signalType: "deferred-concern",
          observation: ko
            ? `'추가하면 어떨까요?'라는 아이디어에 ${student} 님이 3주 일정 부담을 꺼냈지만, ${senior} 님의 즉석 지원에 바로 '다 해 보자'로 목표가 정해졌어요.`
            : `After asking 'what if we add a third condition?', ${student} raised 3-week tightness, yet ${senior}'s offer led right to 'let's aim for all three'.`,
          otherSpeakerShift: ko
            ? `${student} 님은 일정 계산을 더 꺼내지 않고 '네, 알겠습니다'로 받았어요.`
            : `${student} dropped workload math right away and answered 'Sure, got it.'`,
          reflectionPrompt: ko
            ? "그 순간 '어떨까요?'는 선택할 수 있는 아이디어였나요, 아니면 꼭 넣어야 할 지시로 들렸을까요?"
            : "Did you mean 'what if' as an optional brainstorm, or realize it sounded like a firm requirement?",
          starterIntents: ko
            ? [
                "성민이가 도와준다고 해서 현실적으로 가능하다고 봤어요",
                "아이디어 수준이었지 1저자에게 무리한 부담을 줄 뜻은 아니었어요",
                "무엇을 빼야 가능한지 조건을 역으로 물어봤어야 했어요",
              ]
            : [
                "Since Sungmin offered his code, the extra run sounded low-cost",
                "It felt like brainstorming, not a mandate overriding capacity",
                "I missed asking what would have to drop to fit it in 3 weeks",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing(위계+동조) → Accommodating: 지도교수 제안과 선배 지원이 1저자의 일정 반론을 덮음."
              : "Hierarchical alliance → Accommodating: advisor suggestion + senior backing overrode timeline hesitation.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko
            ? "부담을 줄이려던 1저자의 타협 제안이 3초 만에 막혔어요"
            : "The student's workload compromise was blocked without cutting",
          signalType: "cut-off-entry",
          observation: ko
            ? `11:05에 ${student} 님이 인터뷰 문항을 줄이자고 하려다 ${senior} 님에게 3초 만에 끊겼고, 당신도 인터뷰를 다 남기자며 '짧고 알차게'만 주문했어요.`
            : `At 11:05 ${student} tried to trim interview questions to balance the added run, got cut off in 3s by ${senior}, and you backed keeping both.`,
          otherSpeakerShift: ko
            ? `${student} 님은 '음... 네, 맞춰보겠습니다'라며 실제 시간 나누기 이야기를 접었어요.`
            : `${student} stepped back to 'Okay, I'll try' without saying which hours wouldn't fit.`,
          reflectionPrompt: ko
            ? "'질문 순서는 유지하고 짧게'라고 답할 때, 실제 작업 시간이 줄 수 있다고 보셨나요?"
            : "When asking to run the same questions 'tightly,' did that actually save time for the person running sessions?",
          starterIntents: ko
            ? [
                "인터뷰 인용구가 탈락 위험을 막아 주는 안전장치라 우선했어요",
                "1저자가 구체적인 시간을 다시 말해 줄 줄 알았어요",
                "말이 끊긴 흐름을 짚고 1저자 안을 끝까지 들어 봤어야 했어요",
              ]
            : [
                "Reviewer expectations made keeping qualitative depth feel non-negotiable",
                "I assumed the student would push back again if it was impossible",
                "I should have noticed the +3s cutoff and returned the floor to her",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "silence"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Cutoff + Dual Reinforcement → Silence: 선배 차단 직후 지도교수 동의로 1저자 재진입 종료."
              : "Cutoff + Dual Reinforcement → Silence: advisor endorsement locked the cutoff without trade-off.",
            confidence: "high",
          },
        },
        {
          id: "moment-3",
          ...w3,
          title: ko
            ? "끝나기 직전 꺼낸 연구 승인 걱정을 '빨리 나온다'로 넘겼어요"
            : "Ethics-approval worry brushed aside right at the end",
          signalType: "softened-stance",
          observation: ko
            ? `마무리 확인 때 ${student} 님이 말끝을 흐리며 연구 승인 1주 대기를 짚었지만, 긴급 심사 메일만 권하며 회의를 마쳤어요.`
            : `Near close ${student} trailed off warning about a 1-week ethics-approval wait; you suggested emailing for expedited review and wrapped up.`,
          otherSpeakerShift: ko
            ? `${student} 님은 다른 대안(2조건 우선 진행 등)을 꺼내지 못한 채 '네, 감사합니다'로 마쳤어요.`
            : `${student} wrapped up with 'Okay, thanks' and zero Plan B if approval took longer.`,
          reflectionPrompt: ko
            ? "긴급 심사가 늦어질 때 '2조건으로 돌린다'는 대안을 정하지 않고 끝낸 점이 걸리시나요?"
            : "Did ending with 'email expedited review' leave the team without a Plan B?",
          starterIntents: ko
            ? [
                "행정실이 평소보다 빨리 처리해 줄 거라고 낙관했어요",
                "회의 끝이라 추가 일정을 다시 열기엔 시간이 애매했어요",
                "안 되면 2조건으로 간다는 안전선 한 줄만 정했으면 좋았겠어요",
              ]
            : [
                "I genuinely expected expedited review would clear in a couple days",
                "With wrap-up underway I wanted a motivating closing nudge",
                "Naming a backup cutoff date would have taken 20 seconds",
              ],
          internalAnalysis: {
            ipaFunctions: ["opinion", "agreement"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Optimism Deferral → Compliant Exit: 제도적 리스크를 개인 실행 과제로 돌리며 종료."
              : "Optimism Deferral → Compliant Exit: external IRB dependency closed via individual action item.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "논문 완성도를 높이려 아이디어를 내다 보니, 위계 속에서 '제안'과 '꼭 할 일'의 경계가 흐려지는 편이었어요."
          : "When aiming to raise paper quality, you tended to blur casual brainstorms into fixed workload expansions.",
        signature: ko
          ? "심사위원이 볼 만한 보완점을 빨리 찾아요. 하지만 선배 연구원이 호응하면 1저자의 현실 걱정이 순응으로 닫히기 쉬워요."
          : "You spot reviewer strengths fast; once a senior co-author backs an idea, the student's schedule worries fold silently.",
        strengths: [
          {
            text: ko
              ? "마감 3주 전 심사위원이 지적할 만한 비교 조건과 인터뷰 깊이 공백을 미리 짚었어요."
              : "Spotted gaps in comparison runs and interview depth early enough to act.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "더하자는 제안만 있고 '대신 무엇을 뺄지' 묻지 않아, 늘어난 일이 모두 1저자의 몫으로 쌓였어요."
              : "Added work twice without asking what gets cut, leaving the first author to carry the extra hours silently.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "1저자의 '네, 알겠습니다 / 맞춰보겠습니다'가 실제 합의가 아니라 예의 바른 침묵일 수 있어요."
              : "Polite replies like 'Sure, got it / Okay, I'll try' from a junior member can hide real schedule strain.",
            evidenceMomentIds: ["moment-2", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["새 조건을 꺼낼 때, 1저자가 눈치 보지 않고 '대신 무엇을 줄일지' 말하게 하는 첫 질문은 무엇일까요?"]
          : ["When suggesting an extra run before a deadline, what question gives the first author room to propose cuts?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "마감 전 회의에서 내가 '여기에 조건 하나만 더 넣으면 어떨까?' 하고 새 아이디어를 꺼낼 때"
            : "When I suggest an extra condition close to a paper deadline",
          thenMove: ko
            ? "이건 꼭 해야 하는 지시가 아니라 후보 아이디어예요. 이걸 넣으려면 지금 계획에서 뭘 빼야 일정이 맞을까요?"
            : "Treat this as an optional idea first—if we include it, what piece of our current plan should shrink?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "학생이 '안 된다'는 말 대신 구체적인 조정 대안을 편하게 테이블에 올릴 수 있어요."
            : "Replaces silent agreement with honest planning about what fits.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "학생이 말끝을 흐리며 일정·연구 승인 같은 행정 걱정을 꺼내고 바로 물러날 때"
            : "When a student trails off mentioning an approval delay before agreeing briefly",
          thenMove: ko
            ? "만약 그게 일주일 넘게 걸리면, 이번 제출본은 2조건 기준으로 잠근다는 마감 날짜부터 정해 둡시다."
            : "If approval slips past a set date, let's pre-agree right now to submit with two conditions.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "낙관적인 마무리 대신 실행할 수 있는 플랜 B 안전선을 함께 만들 수 있어요."
            : "Creates a clear backup valve instead of silent overload.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // First-author lens (Seoyeon) or Senior co-author (Sungmin)
  return {
    meetingTitle: ko ? "교수님 아이디어로 일이 커진 연구 미팅" : "When the advisor's ideas grew the project",
    focusPerson,
    oneLineMirror: ko
      ? isSenior
        ? {
            tradeoffSummary:
              "적극적으로 코드를 나눠 주며 교수님 제안을 현실로 당겼지만, 1저자가 부담과 문항 축소를 말할 때마다 틈을 메워 실행 부담을 키웠어요.",
            strengthSide: "지난 학기 비교 코드를 나누고 심사위원 설득 포인트를 지켜 팀 분위기를 끌어올렸어요.",
            costSide: `11:05에 ${student} 님이 낸 조정 시도를 3초 만에 막으면서 함께 조율할 기회 없이 혼자 떠안는 부담이 쌓였어요.`,
          }
        : {
            tradeoffSummary:
              "현실적인 걱정(3주 일정·연구 승인)을 매번 정확히 짚었지만, 교수님과 선배가 동조하자 끝까지 밀지 못하고 짧은 답으로 닫았어요.",
            strengthSide: "추가 실험에 따른 사람 모집·정리 시간과 연구 승인 지연이라는 진짜 걸림돌을 다 테이블에 올렸어요.",
            costSide: "세 번의 결정 모두 '네, 알겠습니다 / 맞춰보겠습니다'로 물러나며 현실적인 조정 조건이 빠졌어요.",
          }
      : isSenior
        ? {
            tradeoffSummary:
              "Your eagerness energized the advisor's idea, yet cutting off your co-author's trim left her carrying unnegotiated hours.",
            strengthSide: "Offered reusable code and defended strong reviewer-ready interview depth.",
            costSide: `Cut off ${student}'s compromise try within 3 seconds at 11:05 before balancing the hours.`,
          }
        : {
            tradeoffSummary:
              "You spotted every real bottleneck (3-week deadline, session hours, ethics approval), yet gave in politely after one reply.",
            strengthSide: "Raised concrete time and approval worries calmly instead of staying silent.",
            costSide: "Never pushed for a subtraction ('what gets dropped') when work doubled, ending each step with quiet compliance.",
          },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: student,
      evidence: ko
        ? `${student} 님은 11:05 타협 제안이 3초 만에 끊긴 뒤, 세 차례 모두 '네, 알겠습니다 / 음... 네, 맞춰보겠습니다'로 받았어요.`
        : `${student} got interrupted 3 seconds into proposing an interview trim at 11:05 and closed each point with brief compliance.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "3주 일정 걱정을 꺼냈지만 선배의 낙관 앞에 접혔어요"
          : "Timeline worry folded after the senior's optimism",
        signalType: "deferred-concern",
        observation: ko
          ? `${advisor} 교수가 세 번째 비교 조건을 제안하자 ${student} 님이 모집·정리 일정을 짚었지만, ${senior} 님의 코드 지원과 교수의 목표 확정에 '네, 알겠습니다'로 물러났어요.`
          : `After ${advisor} suggested a third condition, ${student} flagged tight recruiting, yet ${senior}'s offer and the lock decision ended talk in one reply.`,
        otherSpeakerShift: ko
          ? `${advisor} 교수와 ${senior} 님은 기존 코드만 얹으면 추가 부담이 크지 않다고 보고 바로 3가지 조건으로 잠갔어요.`
          : `Both co-authors treated reusing code as fixing the whole bottleneck and moved on.`,
        reflectionPrompt: ko
          ? "기존 코드가 있다는 말을 들었을 때, 진짜 걸리는 건 코드가 아니라 사람 모으기라는 점을 다시 말하기가 왜 어려웠나요?"
          : "When code reuse was offered, what stopped you from saying recruiting—not coding—was the real limit?",
        starterIntents: ko
          ? [
              "선배가 선뜻 돕겠다는데 초 치는 것처럼 보일까 봐 삼켰어요",
              "교수님이 이미 목표로 못 박아서 다시 열기 어렵다고 느꼈어요",
              "코드 말고 참가자 모으는 시간까지 숫자로 말했어야 했어요",
            ]
          : [
              "I worried countering a generous code offer would sound ungrateful",
              "Once the advisor aimed for all three, reopening felt hard",
              "I wanted to clarify recruiting hours vs. coding hours but let it pass",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "agreement"],
          tkiMode: isSenior ? "competing" : "accommodating",
          tkiDyadPattern: ko
            ? "Hierarchy + Optimism → Accommodating: 실현성 반론이 스크립트 재사용 논리에 밀려 수용으로 전환."
            : "Hierarchy + Optimism → Accommodating: workload objection surrendered after partial fix.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko
          ? "인터뷰 문항을 줄이려던 타협안이 3초 만에 끊겼어요"
          : "Interview trim compromise got cut off in 3s",
        signalType: "cut-off-entry",
        observation: ko
          ? `11:05에 ${student} 님이 늘어난 조건 대신 인터뷰 문항을 줄이자고 꺼내려다 '줄—'에서 끊겼고, ${advisor} 교수가 다 남기자고 하자 '맞춰보겠습니다'로 닫았어요.`
          : `At 11:05 ${student} tried trading interview questions for the extra run, got cut off at +3s, and fell back to 'Okay, I'll try'.`,
        otherSpeakerShift: ko
          ? "실험 조건은 늘고 인터뷰 분량도 그대로 남아서, 실제 일하는 양은 전혀 줄지 않았어요."
          : "Study runs grew while interview length stayed the same, locking quiet overload.",
        reflectionPrompt: ko
          ? "'맞춰보겠습니다'라고 답한 순간, 실제로 3주 안에 가능하다고 보셨나요, 아니면 버겁지만 수긍하신 건가요?"
          : "When saying 'Okay, I'll try,' did the plan actually look doable, or did you simply take on the risk?",
        starterIntents: ko
          ? [
              "둘 다 중요하다는 말에 논리로 맞서기 어렵다고 느꼈어요",
              "속으론 무리라고 봤지만 당장 대안을 말할 틈이 끊겼어요",
              "조건이 3개면 참가자 수나 진행 시간이라도 줄이자고 하고 싶었어요",
            ]
          : [
              "Both co-authors sounded unified on quality, leaving little room",
              "I knew the hours wouldn't fit, yet the interruption ended my point",
              "I wished I had proposed cutting session length instead of dropping questions",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "silence"],
          tkiMode: isSenior ? "competing" : "avoiding",
          tkiDyadPattern: ko
            ? "Interruption (+3s) → Compliance: 타협 제안 차단 후 실행 당사자가 불확실성을 떠안음."
            : "Interruption (+3s) → Compliance: cut-off trade-off shifted invisible hours onto first author.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko
          ? "마감 직전 연구 승인 지연 걱정을 꺼냈으나 고맙다는 인사로 끝났어요"
          : "Raised ethics-approval delay softly, exited with polite thanks",
        signalType: "softened-stance",
        observation: ko
          ? `19:40에 연구 승인 기간을 말하며 말끝을 흐렸고, ${advisor} 교수의 긴급 심사 권유 뒤 다른 조건 없이 '네, 감사합니다'로 회의를 닫았어요.`
          : `Near close at 19:40 you raised the approval wait softly, took the email tip, and closed with 'Okay, thanks'.`,
        otherSpeakerShift: ko
          ? "팀은 일정 걱정이 해결됐다고 여겼지만, 승인이 늦어질 때의 대안 날짜는 정해지지 않았어요."
          : "Co-authors left thinking the schedule risk was fixed, with no backup date set.",
        reflectionPrompt: ko
          ? "회의를 닫기 전에 '승인이 언제까지 안 나오면 2조건으로 돌리자'고 선을 그어 두고 싶진 않으셨나요?"
          : "Before wrapping up, was there one cutoff date you wished you had locked?",
        starterIntents: ko
          ? [
              "긴급 심사가 안 될 경우를 말하면 의욕 없어 보일까 걱정됐어요",
              "이미 끝나는 분위기라 '안 될 때 날짜'를 꺼내지 못했어요",
              "메일 결과 본 뒤 다음 미팅에서 다시 얘기하려 마음먹었어요",
            ]
          : [
              "Naming a backup plan right after encouragement felt pessimistic",
              "Closing momentum made asking for a deadline date feel heavy",
              "I planned to flag it later only if the email bounced back",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "agreement"],
          tkiMode: "accommodating",
          tkiDyadPattern: ko
            ? "Softened Alert → Compliant Close: 제도적 병목 경고 후 기준선 합의 없이 종료."
            : "Softened Alert → Compliant Close: hedged institutional risk ended without cutoff threshold.",
          confidence: "high",
        },
      },
    ],
    collaboratorPortrait: {
      headline: ko
        ? isSenior
          ? "빠르게 도우려 코드를 나누다가, 1저자가 현실적인 일정을 조율하려는 말을 먼저 막아 버리는 편이었어요."
          : "현실적인 걸림돌을 다 보면서도, '무엇을 뺄지' 맞추기 전에 공손한 답으로 먼저 물러나는 편이었어요."
        : isSenior
          ? "When trying to help fast with code, you tended to jump over your co-author's real schedule warnings."
          : "When facing hierarchy and optimism, you tended to spot every real limit yet give in politely before asking for cuts.",
      signature: ko
        ? isSenior
          ? "부분 해결책(기존 코드)을 빠르게 얹어 합의 속도를 높이지만, 실제 진행하는 사람의 시간 한계를 끝까지 듣는 호흡은 짧아요."
          : "사람 모집·시간·승인 같은 실제 한계를 조용히 짚지만, 위쪽에서 의견이 모이면 조정 대신 짧은 답으로 회의를 넘겨요."
        : isSenior
          ? "Solves coding friction fast with existing files, while missing non-coding limits like recruiting and ethics approval."
          : "Spots real time limits early, then switches worries into polite agreement once senior backing locks.",
      strengths: [
        {
          text: ko
            ? "비교 조건 확장, 인터뷰 부담, 연구 승인 기간까지 논문을 끝낼 때 걸리는 현실 문제를 빠짐없이 짚었어요."
            : "Named every real bottleneck—recruiting hours, session load, and ethics-approval wait.",
          evidenceMomentIds: ["moment-1", "moment-3"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "'힘들 것 같다'는 걱정만 조심스럽게 꺼내고 '이걸 넣으려면 저걸 빼야 한다'는 계산을 함께 꺼내지 못했어요."
            : "Shared difficulty softly without pairing each new item with an explicit request to cut something else.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "'맞춰보겠습니다 / 감사합니다'처럼 공손하게 닫으면, 교수님과 선배는 정말 무리가 없다고 믿은 채 회의를 끝내요."
            : "Polite wrap-up phrases signal to seniors that your schedule worries were small and fully settled.",
          evidenceMomentIds: ["moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["교수님과 선배의 열의에 반대하지 않으면서도, '시간표상 딱 하나를 빼야 한다'는 사실을 숫자로 보여 주는 한 마디는 무엇일까요?"]
        : ["How can you support the goal's quality while pinning down the real hours and asking what drops?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "교수님이나 선배가 새 조건을 넣자고 하며 '금방 될 것'이라 할 때"
          : "When seniors add work and assume existing code solves the timeline",
        thenMove: ko
          ? "코드 나눠 주셔서 정말 고마워요. 다만 코드가 아니라 사람 모으는 데 며칠이 더 걸려서, 3조건을 다 하려면 기존 문항 중 하나는 줄여야 3주 안에 나와요."
          : "Reusing the code saves setup time—since recruiting adds 5 extra days, what should we cut so we still hit the 3-week deadline?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "'반대'가 아니라 '같이 일정 맞추기'로 이야기를 바꿔서, 감정 상하지 않게 줄일 부분을 협의할 수 있어요."
          : "Turns pushback from reluctance into shared math about real calendar days.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "연구 승인이나 바깥 일정 변수를 말했는데 '빨리 될 것'이라며 회의가 끝나려 할 때"
          : "When an outside approval wait gets brushed off optimistically at the end",
        thenMove: ko
          ? "오늘 바로 긴급 심사 메일 보낼게요. 다만 다음 주 수요일까지 답이 안 오면 자동으로 2조건으로 잠그고 진행해도 될까요?"
          : "I'll send the expedited email today—if approval isn't back by next Wednesday, can we pre-lock a backup plan with two conditions?",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "회의 끝 분위기를 깨지 않으면서도 나 혼자 부담을 떠안지 않는 기준선이 생겨요."
          : "Protects your timeline upfront without dampening the team's optimism.",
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

  const s1 = findIdx(/커넥션 풀|connection pool|재시도 루프|retry loop/i, 1);
  const w1 = sliceTurns(turns, s1, Math.min(turns.length - 1, s1 + 5));

  const s2 = findIdx(/재발 방지|prevention actions|슬로우 쿼리|slow-query/i, 8);
  const w2 = sliceTurns(turns, s2, Math.min(turns.length - 1, s2 + 4));

  const s3 = findIdx(
    /추가로 보실|anything else from|인프라 쪽 보람|infra side/i,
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
      meetingTitle: ko ? "서로 탓하다 끝난 장애 회고" : "An outage review that turned into blame",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "재시도 대기 수정을 바로 맡으면서도 응답 기준을 지켰지만, 느린 데이터 조회 수정을 다음으로 미루자 더 따지지 않고 '알겠습니다'로 접었어요.",
            strengthSide:
              "바로 고칠 수 있는 재시도 대기 작업과 백엔드 지연 알림을 함께 챙기자고 짚었어요.",
            costSide:
              "초반 원인 공방에 기운을 뺀 뒤, 본인이 낸 핵심 알림 조건이 빠지자 짧은 답으로 이야기에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You took on the urgent retry fix while defending the response rule, yet gave in with a short 'Fine' once alerts were pushed aside.",
            strengthSide:
              "Paired an immediate retry delay fix with a suggestion for slow-query alerts.",
            costSide:
              "After defending your team early on, you stepped back in one short line when backend work was put off.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: boram,
        evidence: ko
          ? `${boram} 님은 연결 한도 이야기를 꺼내려다 2초 만에 끊긴 뒤, 마지막 질문에도 '아니요, 괜찮아요'로 입을 닫았어요.`
          : `${boram} got cut off 2 seconds into naming database limits and ended with a quiet 'No, sounds good.'`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "프론트와 백엔드가 서로 방어하는 사이 서버 담당자의 말이 끊겼어요"
            : "Back-and-forth blame sidelined a system-wide warning",
          signalType: "deferred-concern",
          observation: ko
            ? `${jinwoo} 님이 재시도 문제와 지난 코드 변경을 짚자 ${focusPerson} 님은 '2초 약속 대비 8초 지연'으로 맞받았고, 그 사이 ${boram} 님의 연결 한도 이야기가 2초 만에 끊겼어요.`
            : `When ${jinwoo} blamed retry loops and an older code review, you countered with 8s delay vs. the 2s rule—cutting off ${boram}'s database point.`,
          otherSpeakerShift: ko
            ? `${boram} 님은 '네, 알겠어요'만 남기고 원인 이야기에서 완전히 빠졌어요.`
            : `${boram} stepped back with a flat 'Okay' and offered no system diagnosis afterward.`,
          reflectionPrompt: ko
            ? "초반 코드 변경 지적이 나왔을 때, 방어하는 대신 공동 원인을 같이 볼 여유가 있었나요?"
            : "When the older code review came up, did you feel pushed to defend your team before looking wider?",
          starterIntents: ko
            ? [
                "8초 백엔드 지연이 먼저였는데 프론트 탓만 되는 것 같아 짚어야 했어요",
                "공방이 이어지다 보니 서버 담당자의 말이 끊긴 걸 놓쳤어요",
                "누구 탓보다 시스템 전체 막힘부터 같이 보자고 했으면 좋았겠어요",
              ]
            : [
                "Leaving 8s backend delay unmentioned felt unfair to Frontend",
                "I was focused on defending our rule and missed Boram getting cut off",
                "Looking at the shared database limit together would have helped",
              ],
          internalAnalysis: {
            ipaFunctions: ["objection", "information"],
            tkiMode: "competing",
            tkiDyadPattern: ko
              ? "Competing ↔ Competing → Sideline: 팀 간 방어가 제3자(인프라) 진입을 차단."
              : "Competing ↔ Competing → Sideline: dyadic attribution fight buried infra input.",
            confidence: "high",
          },
        },
        {
          id: "moment-2",
          ...w2,
          title: ko
            ? "느린 조회 알림이 다음 주 목록으로 밀리자 바로 접었어요"
            : "Gave up slow-query alerts with a short 'Fine'",
          signalType: "quick-concession",
          observation: ko
            ? `재시도 수정을 넣으면서 느린 조회 알림도 같이 잡자고 했지만 ${jinwoo} 님이 일정을 들며 다음 주로 미루자 '아, 백로그로요. 알겠습니다'로 물러났어요.`
            : `You paired the retry fix with delay alerts, yet gave in with 'Backlog, right. Fine.' as soon as ${jinwoo} cited feature schedules.`,
          otherSpeakerShift: ko
            ? `${pm} 님은 합의된 일로 정리하며 백엔드 수정 없이 회의를 닫았어요.`
            : `${pm} wrote it down for next cycle without adding any backend safety check now.`,
          reflectionPrompt: ko
            ? "'아, 백로그로요. 알겠습니다'라고 닫은 건 진짜 동의였나요, 아니면 말해 봐야 안 될 것 같아 그만둔 건가요?"
            : "Was 'Backlog, right. Fine.' real agreement, or stepping out because pushing felt pointless?",
          starterIntents: ko
            ? [
                "더 싸우면 감정만 상할 것 같아서 그 자리에서 멈췄어요",
                "최소한 알림 기준 한 줄만이라도 이번 주에 넣자고 못 했어요",
                "당장 급한 건 재시도 수정이라는 점엔 동의했어요",
              ]
            : [
                "Pressing harder felt like starting another conflict",
                "I wished I asked for just an alert rule instead of full query tuning",
                "Shipping the retry fix first was urgent, even if incomplete",
              ],
          internalAnalysis: {
            ipaFunctions: ["proposal", "agreement"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Competing → Avoiding: 상호조건 제안 거절 직후 냉각된 수긍으로 철회."
              : "Competing → Avoiding: withdrew systemic condition immediately upon sprint-scope refusal.",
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
            ? `마무리 때 ${boram} 님이 아무 말 없이 빠지는 동안에도, 초반에 끊긴 연결 한도 이야기를 다시 꺼내지 않고 마쳤어요.`
            : `When ${boram} quietly passed at wrap-up, no one reopened the database limit question.`,
          otherSpeakerShift: ko
            ? "프론트 쪽 재시도 수정만 남고 백엔드·데이터베이스 쪽 재발 방지선은 빠진 채 끝났어요."
            : "Only the client retry fix shipped while backend and database limits stayed unprotected.",
          reflectionPrompt: ko
            ? "회고가 끝나고 나서 '서버 쪽 이야기를 한 번 더 들어 볼 걸' 하고 찝찝함이 남진 않았나요?"
            : "After wrapping up, did leaving the system-side warning unheard feel unfinished?",
          starterIntents: ko
            ? [
                "내 쪽 긴급 수정을 챙기기 바빠서 다른 팀 침묵까지 못 살폈어요",
                "회고 분위기가 이미 가라앉아서 다시 판을 열기 부담스러웠어요",
                "마지막에 보람 님에게 아까 하려던 말씀을 물었으면 좋았겠어요",
              ]
            : [
                "I was focused on my urgent fix rather than quiet teammates",
                "The tension in the room made reopening system limits feel heavy",
                "I could have invited Boram's cut-off thought back at the end",
              ],
          internalAnalysis: {
            ipaFunctions: ["silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Post-friction Withdrawal: 갈등 피로로 인해 공동 시스템 점검 기회를 놓침."
              : "Post-friction Withdrawal: post-conflict fatigue bypassed systemic safety check.",
            confidence: "medium",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "약속된 기준과 맡은 일은 바로 챙겼지만, 해결책이 거절당하자 식은 말투로 대화를 바로 접는 편이었어요."
          : "When your safeguard got pushed to later, you tended to drop the argument with a clipped 'Fine' instead of splitting out a small check.",
        signature: ko
          ? "책임을 떠넘기면 숫자로 강하게 맞서지만, 해결 방법을 맞출 때 상대가 일정으로 밀면 타협 대신 짧은 답으로 빠져요."
          : "You push back with facts against blame, then exit fast with 'Fine' when bigger fixes meet schedule pushback.",
        strengths: [
          {
            text: ko
              ? "프론트 쪽 수정을 회피하지 않으면서도 느린 조회 알림 같은 재발 방지 연계를 짚었어요."
              : "Agreed to ship the retry fix right away while pointing out needed backend alerts.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "전체 작업이 다음으로 밀리자 '알림 1개만 먼저 걸자'는 작은 타협안을 내지 않고 한 번에 물러났어요."
              : "Accepted pushing everything to later instead of separating one quick alert check for this week.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "초반 공방에 집중하는 사이 서버 담당자의 중요한 말이 끊긴 흐름을 놓쳤어요."
              : "Debating back and forth hid that the system-side teammate got cut off and stayed silent.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["'전부 다음 주'라는 답이 돌아올 때, 30분 안에 걸 수 있는 작은 알림 하나만 떼어 내는 말은 무엇일까요?"]
          : ["When a big fix gets delayed, how can you pull out one small alert check for this week?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "상대가 일정 때문에 내 제안을 통째로 다음으로 빼려 해 '알겠습니다'로 접고 싶을 때"
            : "When an added safeguard gets pushed to later and I feel ready to say 'Fine'",
          thenMove: ko
            ? "조회 튜닝은 다음으로 빼도 좋아요. 대신 오늘 같은 8초 지연 알림 기준 한 줄만 이번 주에 같이 걸 수 있을까요?"
            : "Fine leaving full query tuning for later—can we add just one delay alert rule this week alongside my fix?",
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
      meetingTitle: ko ? "서로 탓하다 끝난 장애 회고" : "An outage review that turned into blame",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "시스템 병목(연결 한도·알림 기준)을 정확히 보고 있었지만, 초반 2초 끊김 뒤 다시 말하지 못해 서버 쪽 대책이 아예 빠졌어요.",
            strengthSide:
              "프론트·백엔드 공방 사이에서 전체 장애를 설명하는 공통 원인을 짚으려 했어요.",
            costSide:
              "04:22에 말이 끊긴 뒤 마지막 질문에서도 '아니요, 괜찮아요'로 물러나며 연결 한도 대책이 할 일에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You held the key system cause (database limits and alerts), yet stayed quiet after one 2-second cut-off.",
            strengthSide:
              "Tried moving Frontend–Backend blame toward shared database limits.",
            costSide:
              "After backing down at 04:22 and saying 'No, sounds good' at close, database checks stayed off the task list.",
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
            ? "데이터베이스 원인을 말하려다 긴급 수정 이야기에 2초 만에 끊겼어요"
            : "System limit warning cut off in 2s by urgent-fix talk",
          signalType: "cut-off-entry",
          observation: ko
            ? `04:20에 '실은 DB 커넥션 상한이랑 알람 임계치도—' 하고 말했지만 2초 뒤 ${jinwoo} 님이 긴급 수정을 앞세워 말을 끊었고, '네, 알겠어요'로 물러났어요.`
            : `At 04:20 you started naming database limits and alerts, got paused 2s later by ${jinwoo} pushing the quick fix, and stopped with 'Okay'.`,
          otherSpeakerShift: ko
            ? "그 뒤 할 일 정리가 프론트 재시도와 백엔드 조회 논쟁만으로 좁아졌어요."
            : "Next steps narrowed solely to app-level retries vs. slow queries.",
          reflectionPrompt: ko
            ? "그 자리에서 바로 물러나신 건 긴급 수정이 먼저 맞다고 동의해서였나요, 아니면 공방 분위기를 뚫기 어려워서였나요?"
            : "When backing down at 04:41, did you agree the quick fix came first, or avoid stepping into tension?",
          starterIntents: ko
            ? [
                "두 팀 감정이 격해서 시스템 얘기를 꺼낼 때가 아니라고 봤어요",
                "어차피 긴급 수정은 급하니 끝부분 할 일 정할 때 다시 말하려고 참았어요",
                "내 판단이 지금 핵심과 어긋났나 싶어서 접었어요",
              ]
            : [
                "Tension between teams made jumping back in feel messy",
                "I planned to bring database limits back during action items later",
                "I doubted whether system config mattered right away",
              ],
          internalAnalysis: {
            ipaFunctions: ["information", "silence"],
            tkiMode: "avoiding",
            tkiDyadPattern: ko
              ? "Cutoff (+2s) → Withdrawal: 고긴장 공방 중 제3자 진입 차단 후 장기 침묵."
              : "Cutoff (+2s) → Withdrawal: interruption during high conflict silenced systemic contributor.",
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
            ? `18:10에 ${pm} 님이 더 볼 부분이 없는지 직접 물어줬지만, 아까 못 다 한 연결 한도와 알림 기준을 꺼내지 않고 '아니요, 괜찮아요'로 마쳤어요.`
            : `Even when ${pm} directly asked for system input at 18:10, you replied 'No, sounds good' instead of raising your earlier point.`,
          otherSpeakerShift: ko
            ? "팀은 서버 쪽 문제가 없다고 믿은 채 회고를 마쳤어요."
            : "The room closed assuming no database safety checks were needed.",
          reflectionPrompt: ko
            ? "직접 말할 기회를 준 18:30에조차 아까 말을 꺼내지 못하게 만든 가장 큰 이유는 무엇이었나요?"
            : "Even with a direct invitation at 18:10, what kept you from raising the database limit point?",
          starterIntents: ko
            ? [
                "이미 다들 지치고 끝내는 분위기라 지금 열면 눈치 보였어요",
                "메신저로 나중에 따로 공유하는 편이 낫다고 넘겼어요",
                "딱 한 줄(알림 기준만 확인)이라도 말했으면 할 일에 올랐을 텐데 아쉬워요",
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
              : "Invited Turn → Silent Exit: social wrap-up pressure suppressed vital safety signal.",
            confidence: "high",
          },
        },
      ],
      collaboratorPortrait: {
        headline: ko
          ? "전체 시스템 원인을 보고도, 초반에 말이 한 번 끊긴 뒤에는 끝까지 조용히 물러나는 편이었어요."
          : "When cut off during tense blame, you tended to hold back completely even when directly invited later.",
        signature: ko
          ? "감정이 높아진 자리에선 한 번 막히면 더 말하지 않고 나중에 따로 풀려 해요. 하지만 그 탓에 공식 할 일엔 기록이 빠지기 쉬워요."
          : "You step back completely after an interruption, leaving vital system checks off the team's action list.",
        strengths: [
          {
            text: ko
              ? "어느 팀 탓인지 따지는 싸움을 넘어 데이터베이스 연결 한도와 알림 공백이라는 공통 원인을 짚으려 했어요."
              : "Looked past blame toward shared database limits and alert gaps.",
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
              ? "마지막에 '괜찮아요'라고 답하면 동료들은 서버 쪽엔 정말 문제가 없다고 믿고 다음 배포로 넘어가요."
              : "Saying 'No, sounds good' when invited sounds like 'no system risk,' not 'let's talk in chat later.'",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? ["긴장된 회고 끝자락에 길게 설명하지 않고 '일단 점검 티켓 한 줄만 걸자'고 꺼낼 수 있는 짧은 말은 무엇일까요?"]
          : ["How can you put one quick system check on the task list in 15 seconds without dragging out a tense review?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 말이 끊긴 뒤 회고 마지막 확인에서 '더 볼 거 없죠?'라는 질문을 받을 때"
            : "When an earlier point was cut off and the facilitator asks 'Anything else before we close?'",
          thenMove: ko
            ? "긴 이야기는 아니구요, 긴급 수정이랑 별개로 연결 한도랑 알림 기준 점검 티켓 하나만 이번 주 보드에 올려 둘게요."
            : "One quick note—aside from the retry fix, let me add one task to check database limits and alerts this week.",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "싸움을 다시 붙이지 않으면서도 꼭 필요한 서버 안전장치가 공식 할 일에 들어가요."
            : "Gets shared safety checks onto the team's task list without restarting conflict.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Default: Jinwoo / 진우 (Backend Tech Lead)
  return {
    meetingTitle: ko ? "서로 탓하다 끝난 장애 회고" : "An outage review that turned into blame",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "가장 급한 재시도 수정을 바로 정해서 장애를 막았지만, 지난 코드 변경 책임과 일정을 앞세우다 다른 팀의 경고와 알림 제안을 닫았어요.",
          strengthSide:
            "혼란스러운 장애 회고에서 바로 올릴 수 있는 재시도 제한 수정을 첫 번째 할 일로 정했어요.",
          costSide:
            `지난 코드 변경을 지적하자 방어 공방이 붙었고, 그 사이 ${boram} 님의 말이 2초 만에 끊기고 ${daeun} 님의 알림 제안도 미뤄졌어요.`,
        }
      : {
          tradeoffSummary:
            "You locked the urgent retry fix fast, yet blaming an older code review cut off the system check and shut down alert alignment.",
          strengthSide:
            "Focused the room on stopping repeat errors right away with a clear owner.",
          costSide:
            `Pointing to an older code comment sparked blame, cutting off ${boram} in 2s and pushing ${daeun} into a clipped 'Fine'.`,
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: boram,
      evidence: ko
        ? `${boram} 님은 04:20에 연결 한도를 꺼내려다 2초 만에 끊긴 뒤, 끝내 다른 말 없이 '아니요, 괜찮아요'로 나갔어요.`
        : `${boram} got cut off 2 seconds into flagging database limits at 04:20 and stayed quiet until saying 'No, sounds good.'`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "코드 변경 책임을 따지는 사이 서버 담당자의 말이 2초 만에 끊겼어요"
          : "Cut off a system check (+2s) amid code-review blame",
        signalType: "cut-off-entry",
        observation: ko
          ? `03:22 재시도 지적과 04:02 지난 코드 변경 언급으로 ${daeun} 님과 공방이 붙은 직후, 04:20에 들어온 ${boram} 님의 연결 한도 이야기를 '긴급 수정부터 막자'며 2초 만에 끊었어요.`
          : `Right after arguing with ${daeun} over retries and code-review comments, you paused ${boram}'s database limit point after 2 seconds to push the quick fix.`,
        otherSpeakerShift: ko
          ? `${boram} 님은 '네, 알겠어요'로 물러난 뒤 14분 뒤 회고가 끝날 때까지 시스템 원인을 다시 꺼내지 않았어요.`
          : `${boram} pulled back with 'Okay' and offered zero system-level thoughts for the rest of the review.`,
        reflectionPrompt: ko
          ? "그 순간 정말 서버 설정이 나중 문제라고 보셨나요, 아니면 두 팀 공방을 빨리 끝내고 싶어서 넘어가셨나요?"
          : "At 04:22, did you see database limits as minor, or were you trying to stop the blame fight fast?",
        starterIntents: ko
          ? [
              "당장 재발을 막으려면 재시도 수정이 제일 급하다고 판단했어요",
              "프론트와 원인 다툼에 집중하느라 보람 님 말이 핵심인지 못 들었어요",
              "지난 코드 변경 얘기까지 꺼낸 건 불필요하게 방어감을 키웠어요",
            ]
          : [
              "Stopping the live retry storm felt far more urgent than config limits",
              "Being locked into defending our speed made me miss Boram's point",
              "Bringing up the older code comment escalated defensiveness unnecessarily",
            ],
        internalAnalysis: {
          ipaFunctions: ["objection", "proposal"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Interruption (+2s) → Avoiding: PR 책임 방어가 제3자 시스템 진입을 차단."
            : "Competing → Interruption (+2s) → Avoiding: mutual blame cut off third-party root cause.",
          confidence: "high",
        },
      },
      {
        id: "moment-2",
        ...w2,
        title: ko
          ? "일정 이유로 느린 조회 알림을 다음 주로 미루자 동료가 식어 버렸어요"
          : "Pushed slow-query alerts to later, cooling agreement",
        signalType: "deferred-concern",
        observation: ko
          ? `${daeun} 님이 재시도 수정과 함께 느린 조회 알림을 달자고 했지만, 일정이 밀린다며 다음 주 목록으로 뺐어요.`
          : `${daeun} asked to pair the retry fix with slow-query alerts, yet you pushed query work to next sprint's list citing schedules.`,
        otherSpeakerShift: ko
          ? `${daeun} 님은 '아, 백로그로요. 알겠습니다'라며 다른 타협 없이 대화를 바로 닫았어요.`
          : `${daeun} shut down right away ('Backlog, right. Fine.') without asking for a lightweight alert.`,
        reflectionPrompt: ko
          ? "조회 튜닝 전체는 못 넣더라도, '알림 한 줄'까지 같이 미룬 건 의도한 결정이었나요?"
          : "While heavy query tuning took time, did you notice you also pushed out a simple delay alert?",
        starterIntents: ko
          ? [
              "느린 조회 작업까지 넣으면 이번 주 배포가 진짜 밀린다고 봤어요",
              "무거운 튜닝과 간단한 알림 설정을 따로 떼어 받을 생각을 못 했어요",
              "상대의 '알겠습니다'를 순순한 동의가 아니라 서운한 철회로 못 읽었어요",
            ]
          : [
              "Adding database refactoring genuinely risked this week's release",
              "I lumped heavy query tuning together with simple delay alerts",
              "I heard 'Fine' as agreement instead of quiet frustration",
            ],
        internalAnalysis: {
          ipaFunctions: ["proposal", "objection"],
          tkiMode: "competing",
          tkiDyadPattern: ko
            ? "Competing → Avoiding: 상호 재발 방지 제안을 스프린트 일정 프레임으로 일괄 보류."
            : "Competing → Avoiding: sprint priority lock triggered unilateral shutdown.",
          confidence: "high",
        },
      },
      {
        id: "moment-3",
        ...w3,
        title: ko
          ? "서버 담당자가 조용히 빠진 걸 확인하지 않고 마쳤어요"
          : "Wrapped up on the quick fix while the system side stayed quiet",
        signalType: "silent-exit",
        observation: ko
          ? `18:30에 ${boram} 님이 '아니요, 괜찮아요'로 입을 닫은 채 끝나는데도, 초반에 끊긴 연결 한도 이야기를 다시 묻지 않고 마쳤어요.`
          : `When ${boram} stepped back quietly at 18:30 ('No, sounds good'), you closed with update notes without asking about their cut-off point.`,
        otherSpeakerShift: ko
          ? "서버와 백엔드 쪽 근본 방지선 없이 프론트 쪽 수정만 들고 회고가 끝났어요."
          : "The review ended with only the client fix and no database-level safety cap.",
        reflectionPrompt: ko
          ? "회고를 닫기 전에 보람 님과 다은 님이 왜 말수를 줄였는지 잠깐이라도 걸리는 점이 있었나요?"
          : "Before wrapping up on the fix note, did the sudden quiet from two teammates catch your attention?",
        starterIntents: ko
          ? [
              "긴급 수정 합의가 났으니 회고가 잘 끝났다고 생각했어요",
              "보람 님이 '괜찮아요'라고 해서 진짜 문제가 없는 줄 알았어요",
              "아까 말을 끊은 걸 기억해서 마지막에 한 번 더 물어줬어야 했어요",
            ]
          : [
              "Since the urgent fix owner was set, the review felt complete",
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
        : "When containing an outage fast, you tended to bring up past blame and deadlines in ways that shut out other teams' safeguards.",
      signature: ko
        ? "회고에서 '가장 급한 수정 1개 정하기'로 빠르게 몰아가요. 하지만 지난 코드 변경을 짚거나 제안을 통째로 미루면 동료들이 조용히 빠져요."
        : "You drive outage reviews quickly toward one fix, yet bringing up old reviews or pushing whole asks to later cools teamwork.",
      strengths: [
        {
          text: ko
            ? "18분 회고에서 공방이 길어질 뻔한 흐름을 바로 적용할 수 있는 재시도 수정으로 모았어요."
            : "Kept finger-pointing from stalling the urgent retry fix.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "지난 코드 변경을 꺼내자마자 이야기가 '시스템 문제'에서 '누가 안 고쳤나'로 바뀌며 방어전이 붙었어요."
            : "Bringing up an older code comment shifted the room from shared system behavior to team defense.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "서버 담당자의 말을 2초 만에 끊고 알림 제안까지 미루는 사이, 두 동료는 동의가 아니라 침묵으로 회의를 마쳤어요."
            : "Cutting off the system check (+2s) and delaying alerts turned teamwork into quiet withdrawal.",
          evidenceMomentIds: ["moment-1", "moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["급한 수정부터 잡자고 정리할 때도, '연결 한도와 알림은 놓치지 않고 같이 묻겠다'는 신호를 어떻게 남길 수 있을까요?"]
        : ["When prioritizing a fast fix, how can you pause 10 seconds to save—not drop—system and alert inputs?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "회고 중 '지난번 코드 변경에도 말씀드렸는데'처럼 예전 책임 지적이 입에 올라올 때"
          : "When I feel the urge in a review to mention who missed an older code comment",
        thenMove: ko
          ? "누구 탓을 떠나서, 어제 데이터베이스 연결이 차던 순간 전체 흐름을 서버 쪽 시선으로도 1분만 먼저 보죠."
          : "Setting past commits aside—let's hear what the database side saw right before delays spiked.",
        motivatedByMomentIds: ["moment-1"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "방어 공방 대신 놓치고 있던 시스템 전체의 사각지대가 테이블에 올라와요."
          : "Replaces defensive blame with a clearer view of the whole system.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "백엔드 수정안이 커서 다음 주 할 일 목록으로 미뤄야 할 때"
          : "When heavy backend work genuinely has to wait until next week",
        thenMove: ko
          ? "조회 튜닝은 다음으로 미루되, 다은 님 말씀하신 8초 지연 알림 기준만 오늘 수정이랑 같이 묶어서 걸게요."
          : "Query tuning moves to next cycle, and let's add one delay alert rule this week alongside your retry fix.",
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
