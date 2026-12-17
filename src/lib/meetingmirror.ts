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

  // Default: Taeyun / 태윤 (pace-setter)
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
  const minseo = turns.find((t) => /minseo|민서/i.test(t.speaker))?.speaker ?? (ko ? "민서" : "Minseo");
  const yuna = turns.find((t) => /yuna|유나/i.test(t.speaker))?.speaker ?? (ko ? "유나" : "Yuna");

  const isDonghyun = isSameSpeaker(focusPerson, donghyun);
  const isYuna = isSameSpeaker(focusPerson, yuna);
  if (isYuna) {
    return buildGenericTranscriptMock(turns, speakers, focusPerson, lang);
  }

  if (isDonghyun) {
    return {
      meetingTitle: ko ? "온보딩 디자인 리뷰 회의" : "Onboarding Design Critique",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "명확한 데이터 근거와 빠른 실행 의지로 리뷰를 한 번에 잠갔지만, 동료의 사용자 경험 우려와 역할 참여 의사를 의도치 않게 닫아버렸어요.",
            strengthSide: "퍼널 지표와 그로스 요청을 연결해 모호했던 온보딩 범위와 담당자를 18분 만에 확정했어요.",
            costSide: `${minseo} 님이 꺼낸 세 번의 조심스러운 문제 제기를 지표 논리로 바로 덮고, 초안 오너십까지 넘겨받았어요.`,
          }
        : {
            tradeoffSummary:
              "Your data confidence locked a clear sprint scope fast, yet closed off your designer's UX concerns and ownership in one turn each.",
            strengthSide: "Linked funnel numbers and growth goals cleanly to finalize decisions in under 20 minutes.",
            costSide: `Replied to all three hesitant UX caveats from ${minseo} with firm counter-rationales and swept drafting ownership yourself.`,
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: minseo,
        evidence: ko
          ? `${minseo} 님은 세 쟁점 모두 완충 표현으로 우려를 꺼냈다가 당신의 한 턴 반박 직후 '네, 좋아요 / 알겠습니다'로 물러났어요.`
          : `${minseo} softened three separate objections and ended each exchange with brief agreement ('Okay, sounds good') within one turn.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko ? "퍼널 데이터 제시 1턴 만에 UX 우려가 닫힘" : "Metric rebuttal ended UX critique in one turn",
          signalType: "deferred-concern",
          observation: ko
            ? `${minseo} 님이 첫 화면 3단계 가이드가 무겁지 않을지 조심스레 묻자, ${focusPerson} 님은 '3줄뿐이고 퍼널 데이터가 증명한다'고 답해 재논의를 닫았어요.`
            : `When ${minseo} cautiously asked whether the three-step guide felt heavy, you answered with funnel data certainty, leaving zero room to inspect copy density.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 '데이터가 그렇다면 맞겠네요'라며 본인의 사용자 관점을 곧바로 거뒀어요.`
            : `${minseo} folded immediately ('if the funnel data points that way') and dropped the caveat.`,
          reflectionPrompt: ko
            ? "그 순간 데이터가 말해준 사실 외에, '실제 화면의 첫인상'을 같이 볼 여지가 있다고 느끼셨나요?"
            : "In that turn, did you notice how firmly citing funnel numbers closed down qualitative feel?",
          starterIntents: ko
            ? [
                "이미 수치로 검증된 개선안이라 빠르게 통과시키고 싶었다",
                "상대가 동의한 줄 알았지 우려를 접은 줄은 몰랐다",
                "카피 밀도 테스트 조건을 하나 붙여둘 걸 놓쳤다",
              ]
            : [
                "Metrics seemed clear enough that debating copy felt unnecessary",
                "I took their reply as real agreement rather than backing off",
                "We could have kept my data point while still checking text density",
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
          title: ko ? "알림 타이밍 완충 질문을 확정 근거로 받아넘김" : "Read hesitant hedge as full sign-off",
          signalType: "quick-concession",
          observation: ko
            ? `${minseo} 님이 '첫 작업 뒤가 맥락상 맞을 것 같다'면서도 끝에 '어쩔 수 없을까요?'라고 붙이자, ${focusPerson} 님은 마케팅 요청을 들어 가입 직후로 즉시 고정했어요.`
            : `Even though ${minseo} stated after-first-task fits better before adding 'maybe we can't?', you locked sign-up opt-in around Growth's request.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 더 묻지 않고 '그럼 그렇게 가죠'로 대화를 닫았어요.`
            : `${minseo} closed with 'Let's go with that then' without advocating for any compromise check.`,
          reflectionPrompt: ko
            ? "동료가 '어쩔 수 없을까요?'처럼 스스로 한 발 뺄 때, 본심의 입장을 한 번 더 물어볼 틈이 보였나요?"
            : "When a teammate pre-hedged their preference, did you take it as low conviction or caution?",
          starterIntents: ko
            ? [
                "그로스 지표 요청이 우선순위가 높아 타협 여지가 없다고 봤다",
                "본인도 동의하며 확인만 구하는 말투라고 받아들였다",
                "첫 작업 뒤 안과 A/B 비교를 꺼낼 기회를 놓쳤다",
              ]
            : [
                "Growth's metric target felt non-negotiable for this sprint",
                "I heard the trailing question as light curiosity, not a real objection",
                "I missed asking how we could protect opt-out UX alongside completion",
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
          title: ko ? "동료의 말끝이 끊긴 순간 초안 오너십 전체 회수" : "Took full draft ownership mid-hedge",
          signalType: "cut-off-entry",
          observation: ko
            ? `${minseo} 님이 '제가 봐도 되는데, 동현 님이 흐름을—' 하고 머뭇거리는 순간 곧바로 '제가 초안까지 잡겠다'며 QA 리뷰만 남겼어요.`
            : `As ${minseo} trailed off ('I could take a pass, or since Donghyun knows—'), you stepped in immediately to own the whole draft and shifted them to QA.`,
          otherSpeakerShift: ko
            ? `${minseo} 님은 카피 참여 제안 없이 '네, 알겠습니다' 한 줄로 역할 배분을 마쳤어요.`
            : `${minseo} exited with a minimal 'Okay, sounds good' while handing over creative execution.`,
          reflectionPrompt: ko
            ? "초안을 직접 맡으신 건 팀 부담을 덜어주려는 배려였나요, 아니면 작업 속도를 위한 판단이었나요?"
            : "Was taking the entire draft meant to save your teammate workload, or protect delivery speed?",
          starterIntents: ko
            ? [
                "전체 흐름을 내가 짜는 편이 수정 왕복을 줄인다고 판단했다",
                "민서 님이 선뜻 넘겨주길 바라는 눈치로 들렸다",
                "실제로는 카피와 인터랙션 분업을 먼저 제안해볼 걸 그랬다",
              ]
            : [
                "Owning end-to-end avoided handoff lag before QA",
                "It sounded like they preferred handing the load over",
                "Offering a split (flow vs. microcopy) would have invited co-ownership",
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
          ? "이번 회의에서 당신은 명쾌한 추진자였지만, 배려형 동료가 열어둔 작은 양보의 문마다 그대로 결정을 잠갔어요."
          : "You brought sharp metric clarity, yet turned every tentative caveat from a gentler partner into an instant closure.",
        signature: ko
          ? "수치와 요청 근거로 논점을 빠르게 정리하지만, 조심스럽게 던진 이견이나 역할 완충 표현을 '동의'로 해석해 후속 탐색이 잘리지 않도록 점검할 필요가 있습니다."
          : "You converge fast with quantitative reasons; when paired with a hesitant partner, hedging signals can get mistaken for consent.",
        strengths: [
          {
            text: ko
              ? "퍼널 데이터와 팀 목표를 근거로 온보딩 개편 쟁점을 20분 안에 실행 단계로 옮겼어요."
              : "Anchored sprint decisions in explicit funnel metrics rather than subjective taste.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "상대가 말끝을 흐리거나 조건을 낮출 때 '진짜 본심'을 묻지 않고 바로 결론을 확정하는 패턴이 보였어요."
              : "Accepted tentative trailing caveats as consensus without pausing to check what the designer still worried about.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "내가 초안까지 다 맡겠다고 나선 배려가 상대에겐 협업 기회를 닫고 QA로 밀려난 경험으로 남을 수 있어요."
              : "Stepping in to draft everything can unintentionally sideline a collaborator into a review-only role.",
            evidenceMomentIds: ["moment-3"],
          },
        ],
        openQuestions: ko
          ? ["동료가 '어쩔 수 없을까요'처럼 조심스럽게 물러설 때, 진짜 우려를 20초만 다시 여는 질문은 무엇일까요?"]
          : ["When a teammate yields with a hedge, what short question keeps their core UX concern in the design?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "데이터로 내 안을 설명한 직후 동료가 너무 빨리 '그럼 그렇게 가죠' 할 때"
            : "Right after my metric explanation makes a teammate fold in a single turn",
          thenMove: ko
            ? "수치 방향은 이쪽이지만, 방금 짚으신 사용자 부담을 줄일 최소 장치를 시안에 뭘 넣으면 좋을까요?"
            : "Data backs testing this track—what is one safeguard from your UX concern we should bake into the draft?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "속도와 지표 논리를 지키면서도 디자이너의 실질적 문제 의식이 시안에 살아남습니다."
            : "Keeps metric momentum while drawing out concrete design solutions from quieter peers.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "담당을 나눌 때 동료가 '더 잘 아시니까' 하고 말을 흐릴 때"
            : "When a partner trails off while deferring task ownership to me",
          thenMove: ko
            ? "전체 골격은 제가 빠르게 잡을 테니, 첫 화면 카피와 톤은 민서 님이 직접 잡아주시면 딱 맞을 것 같아요."
            : "Let me sketch the structure fast while you take direct ownership of the first-screen copy and micro-interactions.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "선한 배려가 단독 독점으로 흐르지 않고 공동 오너십을 지킵니다."
            : "Turns polite deferral into concrete shared authorship.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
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
      meetingTitle: ko ? "연구실 논문 범위 미팅" : "Lab Paper Scope Meeting",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "리뷰어 설득력을 높이는 조건들을 빠르게 묶었지만, 가벼운 아이디어와 선배의 동조가 합쳐지며 1저자의 일정·IRB 경고는 순응으로 닫혔어요.",
            strengthSide:
              "세 번째 베이스라인과 정성 데이터를 결합해 리뷰어가 요구할 논리적 구멍을 선제적으로 메웠어요.",
            costSide:
              "범위가 두 번 커지는 동안 '대신 무엇을 뺄지' 논의 없이 1저자의 세 차례 우려가 모두 '네, 알겠습니다'로 종료됐어요.",
          }
        : {
            tradeoffSummary:
              "You strengthened the paper's experimental story, yet casual scope ideas sounded like mandates and closed the first author's timeline cautions.",
            strengthSide:
              "Protected reviewer-facing rigor across both baseline coverage and qualitative depth.",
            costSide:
              "Three separate feasibility alerts from the first author folded into brief compliance without trimming anything.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: student,
        evidence: ko
          ? `${student} 님은 11:05 범위 조정 시도에서 3초 만에 끊긴 뒤, 모든 결정을 '네, 알겠습니다 / 감사합니다' 같은 짧은 순응으로 닫았어요.`
          : `${student} was cut off +3s into proposing a trade-off at 11:05 and closed every phase with brief compliance ('Sure, got it / Okay, thanks').`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "탐색 질문이 선배 동조를 거쳐 범위 확정으로 굳어짐"
            : "Casual question turned into scope lock",
          signalType: "deferred-concern",
          observation: ko
            ? `'추가하면 어떨까요?'라는 아이디어에 ${student} 님이 3주 일정 부담을 꺼냈지만, ${senior} 님의 즉석 지원에 곧바로 '다 돌려보자'로 목표가 고정됐어요.`
            : `After asking 'what if we add a third baseline?', ${student} raised 3-week tightness, yet ${senior}'s offer prompted an immediate 'let's aim for all three'.`,
          otherSpeakerShift: ko
            ? `${student} 님은 일정 계산을 더 꺼내지 않고 '네, 알겠습니다'로 수용했어요.`
            : `${student} dropped workload math immediately and answered 'Sure, got it.'`,
          reflectionPrompt: ko
            ? "그 순간 '어떨까요?'는 선택 가능한 아이디어였나요, 아니면 꼭 넣어야 할 지시로 전달됐을까요?"
            : "Did you intend 'what if' as an optional brainstorm, or realize it landed as a non-negotiable requirement?",
          starterIntents: ko
            ? [
                "성민이가 도와준다고 해서 현실적으로 가능하다고 봤다",
                "아이디어 수준이었지 1저자에게 무리한 부담을 줄 뜻은 아니었다",
                "무엇을 빼야 가능한지 조건을 역으로 물어봤어야 했다",
              ]
            : [
                "Since Sungmin offered his script, the extra run sounded low-cost",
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
            ? "실행 부담을 줄이려던 1저자의 타협 제안이 3초 만에 차단됨"
            : "Student's trade-off pitch closed without trimming",
          signalType: "cut-off-entry",
          observation: ko
            ? `11:05에 ${student} 님이 인터뷰 문항 축소를 제안하려다 ${senior} 님에게 3초 만에 끊겼고, 당신도 정성 데이터 유지를 지지하며 '컴팩트하게'만 주문했어요.`
            : `At 11:05 ${student} tried to trim interview prompts to offset the third baseline, got cut off in 3s by ${senior}, and you backed keeping both.`,
          otherSpeakerShift: ko
            ? `${student} 님은 '음... 네, 맞춰보겠습니다'라며 실제 시간 배분 논의를 포기했어요.`
            : `${student} retreated to 'Okay, I'll try' without clarifying which hours were unrealistic.`,
          reflectionPrompt: ko
            ? "'질문 순서는 유지하고 컴팩트하게'라고 답할 때, 실무 부담이 실제로 줄 수 있다고 보셨나요?"
            : "When asking to run the same prompts 'compactly,' did that resolve the time crunch for the runner?",
          starterIntents: ko
            ? [
                "정성 인용구가 탈락 리스크를 막아주는 안전장치라 우선했다",
                "1저자가 구체적 시간을 다시 말해줄 줄 알았다",
                "발언이 끊긴 흐름을 짚고 1저자안을 끝까지 들어봤어야 했다",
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
            ? "종료 직전 꺼낸 IRB 기간 우려를 '빨리 나온다'로 일축"
            : "IRB amendment worry dismissed at meeting close",
          signalType: "softened-stance",
          observation: ko
            ? `마무리 확인 때 ${student} 님이 말끝을 흐리며 IRB 승인 1주 소요를 짚었지만, 긴급 심사 메일만 지시하며 회의를 종료했어요.`
            : `During final alignment ${student} trailed off warning about 1-week IRB wait; you advised asking for expedited review and wrapped up.`,
          otherSpeakerShift: ko
            ? `${student} 님은 비상 플랜(2조건 우선 진행 등)을 꺼내지 못한 채 '네, 감사합니다'로 마쳤어요.`
            : `${student} closed with 'Okay, thanks' with zero fallback plan if IRB took longer.`,
          reflectionPrompt: ko
            ? "긴급 심사가 지연될 때 '2조건으로 돌린다'는 플랜 B를 정하지 않고 끝낸 점이 짚이시나요?"
            : "Did ending with 'email expedited review' leave the team exposed without a fallback plan?",
          starterIntents: ko
            ? [
                "행정실이 평소보다 빨리 처리해 줄 거라고 낙관했다",
                "회의 끝이라 추가 일정을 다시 열기엔 시간이 애매했다",
                "안 되면 2조건으로 간다는 안전장치 한 줄만 정했으면 좋았겠다",
              ]
            : [
                "I genuinely expected expedited review would clear in a couple days",
                "With wrap-up underway I wanted a motivating closing nudge",
                "Naming a fallback cutoff date would have taken 20 seconds",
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
          ? "이번 회의에서 당신은 논문 완성도를 높이는 멘토였지만, 위계 구조 속에서 '아이디어'와 '필수 범위'의 경계가 지워졌어요."
          : "You raised the paper's scholarly bar, yet hierarchy turned exploratory ideas into unnegotiated scope expansion.",
        signature: ko
          ? "리뷰어 관점의 보완점을 빠르게 포착하지만, 선배 연구원이 호응하는 순간 1저자의 현실적 제약 제기가 조기 순응으로 닫히는 경향이 보입니다."
          : "You spot reviewer strengths fast; once a senior co-author seconds an idea, junior feasibility pushback disappears into compliance.",
        strengths: [
          {
            text: ko
              ? "마감 3주 전 리뷰어가 공격할 만한 베이스라인과 정성 깊이 공백을 정확히 짚어냈어요."
              : "Spotted reviewer vulnerabilities in baseline comparisons and qualitative depth early enough to act.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "확장 제안만 있고 '그 대신 무엇을 빼거나 늦출지'를 묻지 않아 모든 부담이 1저자의 묵묵한 수용으로 쌓였어요."
              : "Added requirements twice without asking what gets subtracted, leaving the first author to absorb the overflow silently.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "1저자의 '네, 알겠습니다 / 맞춰보겠습니다'가 현실적 합의가 아니라 위계 앞의 예의 있는 침묵일 수 있어요."
              : "Brief politeness ('Sure, got it / Okay, I'll try') in an advising hierarchy can mask unresolved schedule breaks.",
            evidenceMomentIds: ["moment-2", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["새 조건을 제안할 때, 1저자가 눈치 보지 않고 '대신 무엇을 줄일지' 말하게 하는 첫 질문은 무엇일까요?"]
          : ["When proposing an addition before a deadline, what question gives the first author permission to propose cuts?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "마감 전 회의에서 내가 '여기에 조건 하나만 더 넣으면 어떨까?' 하고 새 아이디어를 꺼낼 때"
            : "When I suggest an extra condition or depth check close to a paper deadline",
          thenMove: ko
            ? "이건 필수 지시가 아니라 후보 아이디어예요. 만약 이걸 넣으면 지금 계획에서 어떤 부분을 빼야 일정이 맞을까요?"
            : "Treat this as a wishlist option first—if we include it, which piece of our current scope would need to shrink?",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "학생이 '안 된다'는 말 대신 구체적인 트레이드오프 대안을 편하게 테이블 위에 올릴 수 있습니다."
            : "Replaces silent compliance with honest trade-off planning.",
        },
        {
          id: "trigger-2",
          whenCue: ko
            ? "학생이 말끝을 흐리며 일정·IRB 같은 행정 리스크를 꺼내고 바로 물러날 때"
            : "When a student trails off mentioning an operational hurdle before agreeing briefly",
          thenMove: ko
            ? "만약 그게 일주일 넘게 걸리면, 올해 제출본은 2조건 기준으로 잠근다는 데드라인 날짜부터 정해둡시다."
            : "If approval slips past a clear cutoff date, let's pre-agree right now to lock the submission on two conditions.",
          motivatedByMomentIds: ["moment-3"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "낙관적 마무리 대신 실행 가능한 플랜 B 안전선을 함께 확보합니다."
            : "Creates an explicit safety valve instead of silent overload.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // First-author lens (Seoyeon) or Senior co-author (Sungmin)
  return {
    meetingTitle: ko ? "연구실 논문 범위 미팅" : "Lab Paper Scope Meeting",
    focusPerson,
    oneLineMirror: ko
      ? isSenior
        ? {
            tradeoffSummary:
              "적극적인 코드 지원으로 지도교수의 제안을 현실화했지만, 1저자가 부담과 인터뷰 축소를 꺼낼 때마다 틈을 메우며 정작 실행 부하를 키웠어요.",
            strengthSide: "지난 학기 베이스라인 스크립트 공유와 리뷰어 관점 방어로 팀 사기를 끌어올렸어요.",
            costSide: `11:05에 ${student} 님이 낸 조정 시도를 3초 만에 잘라내며 합의 대신 단독 부담이 쌓였어요.`,
          }
        : {
            tradeoffSummary:
              "핵심 실행 리스크(3주 일정·IRB 승인)를 매번 정확히 짚었지만, 위계와 선배의 동조가 겹치는 순간 끝까지 버티지 못하고 짧은 순응으로 닫았어요.",
            strengthSide: "추가 실험에 따른 모집·전처리·IRB 지연이라는 실제 병목을 전부 테이블에 올렸어요.",
            costSide: "세 번의 결정 모두 '네, 알겠습니다 / 맞춰보겠습니다'로 물러나면서 현실적 트레이드오프가 합의 조건에 들어가지 못했어요.",
          }
      : isSenior
        ? {
            tradeoffSummary:
              "Your helpful eagerness energized the advisor's pitch, yet cutting off your co-author's trim proposal left her carrying unnegotiated load.",
            strengthSide: "Offered reusable baseline scripts and defended qualitative reviewer appeal.",
            costSide: `Cut off ${student}'s trade-off entry within 3 seconds at 11:05 before scope hours were balanced.`,
          }
        : {
            tradeoffSummary:
              "You spotted every real execution bottleneck (3-week timeline, interview load, IRB), yet folded into polite compliance after one counter-turn.",
            strengthSide: "Raised concrete operational risks calmly instead of staying completely silent.",
            costSide: "Never pushed for a subtraction ('what gets dropped') when scope doubled, ending every turn with brief compliance.",
          },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: student,
      evidence: ko
        ? `${student} 님은 11:05 타협 제안이 3초 만에 끊긴 뒤, 세 차례 모두 '네, 알겠습니다 / 음... 네, 맞춰보겠습니다'로 수용했어요.`
        : `${student} was interrupted +3s into proposing an interview trim at 11:05 and closed each topic with minimal compliance.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "3주 일정 우려를 꺼냈지만 선배의 낙관 앞에 접힘"
          : "Timeline objection folded after senior's optimism",
        signalType: "deferred-concern",
        observation: ko
          ? `${advisor} 교수가 세 번째 베이스라인을 제안하자 ${student} 님이 모집·전처리 일정을 짚었지만, ${senior} 님의 스크립트 지원과 교수의 목표 확정에 곧바로 '네, 알겠습니다'로 물러났어요.`
          : `After ${advisor} floated a third baseline, ${student} flagged tight recruitment, yet ${senior}'s offer and the lock decision ended discussion in one reply.`,
        otherSpeakerShift: ko
          ? `${advisor} 교수와 ${senior} 님은 스크립트만 얹으면 추가 비용이 크지 않다고 보고 즉시 3조건으로 잠갔어요.`
          : `Both co-authors treated the script reuse as solving the whole bottleneck and moved forward.`,
        reflectionPrompt: ko
          ? "스크립트가 있다는 말을 들었을 때, 진짜 병목은 코드가 아니라 참가자 모집이라는 점을 다시 말하기가 왜 어려웠나요?"
          : "When script reuse was offered, what stopped you from clarifying that recruitment—not code—was the bottleneck?",
        starterIntents: ko
          ? [
              "선배가 선뜻 돕겠다는데 초치는 것처럼 보일까 봐 삼켰다",
              "교수님이 이미 목표로 못 박아서 다시 열 수 없다고 느꼈다",
              "코드 외에 참가자 모집 시간까지 구체적 숫자로 말했어야 했다",
            ]
          : [
              "I worried countering a generous script offer would sound ungrateful",
              "Once the advisor aimed for all three, reopening felt above my paygrade",
              "I wanted to clarify recruiting hours vs. script hours but let it pass",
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
          ? "인터뷰 문항 축소 타협안이 +3초 만에 끊김"
          : "Interview trim trade-off interrupted after +3s",
        signalType: "cut-off-entry",
        observation: ko
          ? `11:05에 ${student} 님이 늘어나는 실험 조건 대신 정성 문항 축소를 꺼내려다 '줄—'에서 끊겼고, ${advisor} 교수가 정성 유지를 지지하자 '맞춰보겠습니다'로 닫았어요.`
          : `At 11:05 ${student} tried trading qualitative prompts for the added baseline, got interrupted at +3s, and yielded to 'Okay, I'll try'.`,
        otherSpeakerShift: ko
          ? "양적 조건은 늘고 정성 범위도 그대로 남아 실제 작업량 배분은 전혀 조정되지 않았어요."
          : "Experimental conditions grew while interview length stayed identical, locking quiet overload.",
        reflectionPrompt: ko
          ? "'맞춰보겠습니다'라고 답한 순간, 실제로 3주 안에 가능하다고 보셨나요 아니면 버겁지만 수긍하신 건가요?"
          : "When saying 'Okay, I'll try,' did the plan actually look feasible, or did you simply absorb the risk?",
        starterIntents: ko
          ? [
              "둘 다 중요하다는 말에 논리로 맞서기 어렵다고 느꼈다",
              "속으론 무리라고 봤지만 당장 대안을 제시할 틈이 끊겼다",
              "조건 3개면 참가자 수나 세션 길이 조정이라도 요구하고 싶었다",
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
          ? "마감 직전 IRB 지연 우려를 꺼냈으나 감사 인사로 마무리"
          : "Raised IRB wait softly, exited with polite thanks",
        signalType: "softened-stance",
        observation: ko
          ? `19:40에 IRB 승인 기간을 언급하며 말끝을 흐렸고, ${advisor} 교수의 긴급 심사 권유 뒤 후속 조건 없이 '네, 감사합니다'로 회의를 닫았어요.`
          : `Near closing at 19:40 you hedged an IRB wait warning trailing off, accepted the email suggestion, and closed with 'Okay, thanks'.`,
        otherSpeakerShift: ko
          ? "팀은 일정 리스크가 해결됐다고 받아들였지만, 승인 지연 시의 플랜 B 기준은 정해지지 않았어요."
          : "Co-authors left assuming schedule risk was handled, with zero fallback date set.",
        reflectionPrompt: ko
          ? "회의를 닫기 전에 'IRB가 언제까지 안 나오면 2조건으로 돌리자'고 선을 그어두고 싶진 않으셨나요?"
          : "Before thanking everyone and wrapping up, was there one deadline gate you wished you had anchored?",
        starterIntents: ko
          ? [
              "긴급 심사가 정말 안 될 경우를 말하면 의욕 없어 보일까 걱정됐다",
              "이미 끝나는 분위기라 '플랜 B 날짜'를 꺼내지 못했다",
              "메일 결과 본 뒤 랩미팅에서 다시 얘기하려 마음먹었다",
            ]
          : [
              "Naming a fallback right after encouragement felt pessimistic",
              "Closing momentum made asking for a deadline gate feel heavy",
              "I planned to flag it only later if the email bounced back",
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
          ? "이번 회의에서 당신은 추진력 있는 선배 조력자였지만, 선의의 스크립트 지원과 즉각적인 방어가 1저자의 현실 조율 발언을 막았어요."
          : "이번 회의에서 당신은 현실 병목을 다 본 1저자였지만, '무엇을 뺄지' 협상하기 전에 예의 바른 순응으로 매번 퇴로를 닫았어요."
        : isSenior
          ? "You brought constructive momentum, yet rescuing the pitch with your script drowned out real scheduling constraints."
          : "You saw every real bottleneck in the study, yet hedged and complied before forcing any concrete subtraction.",
      signature: ko
        ? isSenior
          ? "부분 해결책(코드 지원)을 빠르게 얹어 합의 속도를 높이지만, 실행 주체의 인력·일정 제약을 끝까지 듣는 호흡은 짧은 편입니다."
          : "모집·시간·승인 같은 실제 제약을 조용히 포착하지만, 위계적 동의가 모이는 순간 숫자나 트레이드오프 대신 짧은 수긍으로 회의를 넘깁니다."
        : isSenior
          ? "Solves technical friction fast with reusable assets, while missing non-technical bottlenecks like recruitment and IRB lag."
          : "Spots real execution limits early, then converts objections into polite compliance once senior momentum locks.",
      strengths: [
        {
          text: ko
            ? "베이스라인 확장, 인터뷰 부하, IRB 승인 기간까지 논문 완주의 실제 걸림돌을 빠짐없이 짚었어요."
            : "Identified every structural bottleneck—recruitment hours, session load, and IRB approval lag.",
          evidenceMomentIds: ["moment-1", "moment-3"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "'힘들 것 같다'는 우려만 조심스레 꺼내고 'A를 넣으려면 B를 빼야 한다'는 계산을 함께 들이밀지 못했어요."
            : "Voiced difficulty tentatively without pairing every new addition with an explicit subtraction request.",
          evidenceMomentIds: ["moment-1", "moment-2"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "'맞춰보겠습니다 / 감사합니다'처럼 공손히 닫으면 지도교수와 선배는 현실적으로도 무리가 없다고 믿은 채 회의를 끝냅니다."
            : "Polite wrap-up phrases signal to seniors that your schedule worries were minor and fully resolved.",
          evidenceMomentIds: ["moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["교수님과 선배의 열의에 반대하지 않으면서도, '시간표상 딱 하나를 빼야 한다'는 사실을 수치로 보여주는 한 마디는 무엇일까요?"]
        : ["How can you affirm the goal's quality while pinning down the concrete hours and asking what drops?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "지도교수나 선배가 새 조건을 추가하자고 하며 '금방 될 것'이라 할 때"
          : "When seniors add scope and assume reusable assets solve the timeline",
        thenMove: ko
          ? "스크립트 지원 너무 감사해요. 다만 코드가 아니라 참가자 모집에 N일이 추가로 걸려서, 3조건을 다 가려면 기존 문항 중 하나는 줄여야 3주 안에 나옵니다."
          : "Reusing the script saves coding time—since recruiting adds 5 extra days, what should we cut from the session so we still hit the 3-week deadline?",
        motivatedByMomentIds: ["moment-1", "moment-2"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "'반대'가 아니라 '공동 일정 계산'으로 프레임을 바꿔 감정을 상하지 않고 트레이드오프를 협상할 수 있습니다."
          : "Reframes pushback from reluctance into shared math about finite calendar days.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "IRB나 외부 승인 같은 변수를 말했는데 '빨리 될 것'이라며 회의가 닫히려 할 때"
          : "When an external dependency is brushed off optimistically at close",
        thenMove: ko
          ? "오늘 바로 긴급 심사 메일 보낼게요. 다만 다음 주 수요일까지 답이 안 오면 자동으로 2조건으로 잠그고 진행해도 될까요?"
          : "I'll send the expedited email today—if approval isn't back by next Wednesday, can we pre-lock Plan B with two conditions?",
        motivatedByMomentIds: ["moment-3"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "회의 끝 분위기를 깨지 않으면서도 나 혼자 책임을 떠안는 사태를 막는 기준선이 생깁니다."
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
      meetingTitle: ko ? "결제 장애 회고 회의" : "Checkout Incident Postmortem",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "백오프 핫픽스를 책임지고 바로 수용하면서도 API 계약 기준을 방어했지만, 슬로우 쿼리가 백로그로 밀린 직후 더 싸우지 않고 '알겠습니다'로 대화를 접었어요.",
            strengthSide:
              "즉각 실행 가능한 재시도 백오프 작업과 백엔드 지연 모니터링 연계를 함께 제안했어요.",
            costSide:
              "초반 원인 공방에 에너지가 소모된 뒤, 본인이 제안한 핵심 모니터링 조건이 제외되자 짧은 순응으로 논의에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You owned the immediate backoff fix while defending the 2s API contract, yet folded into a clipped 'Fine' once slow-query alerts got deferred.",
            strengthSide:
              "Paired immediate client mitigation with systemic slow-query monitoring proposal.",
            costSide:
              "After initial blame defense, conceded in a single clipped line when backend work moved to backlog.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: boram,
        evidence: ko
          ? `${boram} 님은 DB 커넥션 상한을 꺼내려다 2초 만에 끊긴 뒤, 마지막 회고 질문에도 '아니요, 괜찮아요'로 침묵 이탈했어요.`
          : `${boram} was cut off +2s into naming DB pool limits and declined the closing invite with 'No, sounds good.'`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "프론트–백엔드 책임 방어 사이 인프라 진단이 끊김"
            : "Frontend–backend counter-blame sidelined infra signal",
          signalType: "deferred-concern",
          observation: ko
            ? `${jinwoo} 님이 재시도 루프와 지난 PR 코멘트를 짚자 ${focusPerson} 님은 '2초 계약 대비 8초 지연'으로 맞받았고, 그 공방 속에서 ${boram} 님의 DB 상한 언급이 2초 만에 끊겼어요.`
            : `When ${jinwoo} blamed retry loops and an unfixed PR, you countered with 8s latency vs. the 2s contract—amid which ${boram}'s DB cap insight was cut off.`,
          otherSpeakerShift: ko
            ? `${boram} 님은 '네, 알겠어요'만 남기고 원인 논의에서 완전히 빠졌어요.`
            : `${boram} stepped out with a flat 'Okay' and offered zero infra diagnosis afterward.`,
          reflectionPrompt: ko
            ? "초반 PR 코멘트 지적이 나왔을 때, 방어 대신 공동 원인을 묶을 여유가 남아 있었나요?"
            : "When the PR comment came up, did you feel cornered into defending your team before looking wider?",
          starterIntents: ko
            ? [
                "8초 백엔드 지연이 선행됐는데 프론트 탓만 되는 것 같아 짚어야 했다",
                "공방이 길어지다 보니 인프라 쪽 발언이 끊긴 걸 놓쳤다",
                "원인보다 시스템 전체 병목부터 같이 보자고 끊었으면 좋았겠다",
              ]
            : [
                "Leaving 8s backend latency unmentioned felt unfair to Frontend",
                "I was focused on defending our contract and missed Boram getting cut off",
                "Calling out the shared DB saturation layer together would have helped",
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
            ? "슬로우 쿼리 모니터링 연계가 백로그로 밀리자 한 턴 만에 접음"
            : "Gave up slow-query pairing with a clipped 'Fine'",
          signalType: "quick-concession",
          observation: ko
            ? `백오프 적용 조건으로 슬로우 쿼리 알림을 같이 잡자고 제안했지만 ${jinwoo} 님이 피처 일정을 이유로 백로그로 미루자 '아, 백로그로요. 알겠습니다'로 물러났어요.`
            : `You conditioned backoff on slow-query alerts, yet folded with 'Backlog, right. Fine.' as soon as ${jinwoo} cited sprint feature slip.`,
          otherSpeakerShift: ko
            ? `${pm} 님은 합의된 액션으로 정리하며 백엔드 튜닝 없이 회의를 닫았어요.`
            : `${pm} logged it cleanly into next sprint without any interim backend mitigation.`,
          reflectionPrompt: ko
            ? "'아, 백로그로요. 알겠습니다'라고 닫은 건 진짜 동의였나요, 아니면 더 말해봐야 안 바뀔 거라는 단념이었나요?"
            : "Was 'Backlog, right. Fine.' real agreement, or stepping out because pushing seemed futile?",
          starterIntents: ko
            ? [
                "더 싸우면 감정싸움만 될 것 같아 그 자리에서 멈췄다",
                "최소한 알림 임계치 설정만이라도 이번 주에 넣자고 못 했다",
                "정말 당장 급한 건 백오프 핫픽스라는 점엔 동의했다",
              ]
            : [
                "Pressing harder felt like starting another conflict",
                "I wished I asked for just an alert threshold instead of full query tuning",
                "Shipping backoff first was urgent, even if incomplete",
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
            ? "제3자 침묵 이탈 속 반쪽짜리 방어안으로 종료"
            : "Closed with half a fix while infra stayed silent",
          signalType: "silent-exit",
          observation: ko
            ? `마무리 때 ${boram} 님이 아무 말 없이 빠지는 동안에도 초반에 끊긴 커넥션 상한 논의를 다시 꺼내지 않고 종료했어요.`
            : `When ${boram} silently declined to add anything at wrap-up, the room never reopened DB pool caps.`,
          otherSpeakerShift: ko
            ? "프론트 백오프만 배포되고 백엔드·DB 쪽 구조적 재발 방지선은 빠진 채 마무리됐어요."
            : "Only frontend retry shipped while backend latency & DB limits stayed unguarded.",
          reflectionPrompt: ko
            ? "회고 끝나고 나서 '인프라 쪽 얘기를 한 번 더 들어볼 걸' 하고 찝찝함이 남지는 않았나요?"
            : "After closing, did leaving infra's interrupted diagnosis unexamined feel unfinished?",
          starterIntents: ko
            ? [
                "내 쪽 핫픽스 챙기기 바빠서 다른 팀 침묵까지 못 살폈다",
                "회고 분위기가 이미 가라앉아 다시 판을 열기 부담스러웠다",
                "마지막에 보람 님 아까 하려던 말씀을 물었으면 좋았겠다",
              ]
            : [
                "I was focused on my immediate fix rather than silent bystanders",
                "The tension in the room made reopening infra feel heavy",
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
          ? "이번 회고에서 당신은 계약 기준과 실행 책임을 지켰지만, 초반 공방 이후 제안이 막히자 냉각된 수긍으로 대화에서 빠져버렸어요."
          : "You stood up for API contracts and shipped the urgent fix, yet retreated into clipped compliance once backend pairing slipped.",
        signature: ko
          ? "책임 귀속이 쏠릴 땐 수치로 강하게 맞서지만, 막상 해결책 협상에서 상대가 일정으로 밀어내면 타협선을 찾기보다 짧은 수긍으로 대화를 접습니다."
          : "You counter attribution strongly with contract facts, then withdraw fast into terse 'Fine' compliance if systemic fixes hit pushback.",
        strengths: [
          {
            text: ko
              ? "프론트엔드 백오프 책임을 회피하지 않으면서도 슬로우 쿼리 알림 같은 재발 방지 연계를 짚었어요."
              : "Committed to shipping the backoff guard immediately while naming upstream monitoring needs.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "전체 튜닝이 백로그로 밀리자 '알림 1개만 먼저 걸자'는 절반 타협안을 내지 않고 한 번에 수긍해버렸어요."
              : "Accepted full deferral to backlog instead of separating zero-cost alert thresholds from heavy query rewrites.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "초반 공방에 집중하는 사이 인프라 담당자의 핵심 진입이 끊긴 흐름을 놓쳤어요."
              : "Dyadic pushback with Backend obscured that SRE had already been interrupted and exited silently.",
            evidenceMomentIds: ["moment-1", "moment-3"],
          },
        ],
        openQuestions: ko
          ? ["'전부 다음 스프린트'라는 답이 돌아왔을 때, 30분 안에 걸 수 있는 최소 관측 지표 하나를 분리해내는 문장은 무엇일까요?"]
          : ["When a systemic fix gets pushed to backlog, how can you split out one lightweight alert guard for this week?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "상대가 일정 때문에 내 연계 제안을 통째로 백로그로 빼려 해 내가 '알겠습니다'로 접고 싶을 때"
            : "When an adjacent safeguard gets pushed to backlog and I feel ready to say 'Fine'",
          thenMove: ko
            ? "쿼리 튜닝은 다음 스프린트로 빼도 좋아요. 대신 오늘 장애 같은 8초 지연 알림 임계치 한 줄만 이번 주에 같이 걸 수 있을까요?"
            : "Fine keeping query refactoring in backlog—can we ship just one latency alert threshold this week alongside my backoff?",
          motivatedByMomentIds: ["moment-2"],
          motivatedByPortraitBullet: "pressures",
          expectedShift: ko
            ? "감정적 소모나 체념 대신 가벼운 안전장치 합의를 끌어냅니다."
            : "Avoids cooled resignation while securing low-cost visibility.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  if (isBoram) {
    return {
      meetingTitle: ko ? "결제 장애 회고 회의" : "Checkout Incident Postmortem",
      focusPerson,
      oneLineMirror: ko
        ? {
            tradeoffSummary:
              "시스템 병목(DB 커넥션 상한·알람 임계치)을 정확히 보고 있었지만, 초반 2초 끊김 이후 다시 들어가지 못해 인프라 관점이 아예 빠졌어요.",
            strengthSide:
              "프론트·백엔드 공방 사이에서 전체 장애를 설명하는 공통 시스템 레이어를 포착했어요.",
            costSide:
              "4:22에 끊긴 뒤 마무리 질문에서도 '아니요, 괜찮아요'로 물러나며 실제 커넥션 포화 대책이 액션에서 빠졌어요.",
          }
        : {
            tradeoffSummary:
              "You held the crucial systemic diagnosis (DB pool limits & alerts), yet after one 2-second cutoff you stayed quiet through closing.",
            strengthSide:
              "Tried bridging the Frontend–Backend finger-pointing toward shared DB saturation limits.",
            costSide:
              "After yielding at 04:22 and saying 'No, sounds good' at close, systemic pool guards never made the action list.",
          },
      dissentClosedCount: 3,
      constrainedVoice: {
        speaker: focusPerson,
        evidence: ko
          ? `${focusPerson} 님은 04:20 첫 진입이 2초 만에 끊긴 뒤, 04:41 '네, 알겠어요'와 18:30 '아니요, 괜찮아요' 두 마디만 남겼어요.`
          : `${focusPerson} had their only diagnostic entry cut off in 2s at 04:20, leaving just 'Okay' and 'No, sounds good' thereafter.`,
      },
      moments: [
        {
          id: "moment-1",
          ...w1,
          title: ko
            ? "DB 커넥션 진단 진입이 핫픽스 우선 논리에 2초 만에 끊김"
            : "Systemic DB entry cut off in +2s for hotfix focus",
          signalType: "cut-off-entry",
          observation: ko
            ? `04:20에 '실은 DB 커넥션 상한이랑 알람 임계치도—' 하고 들어갔지만 2초 뒤 ${jinwoo} 님이 핫픽스 우선을 강조하며 말을 잘랐고, '네, 알겠어요'로 바로 물러났어요.`
            : `At 04:20 you started naming DB caps and alert thresholds, got paused 2s later by ${jinwoo} prioritizing the retry hotfix, and retreated to 'Okay'.`,
          otherSpeakerShift: ko
            ? "이후 액션 아이템 정리가 프론트 백오프와 백엔드 쿼리 논쟁만으로 좁혀졌어요."
            : "Postmortem fixes narrowed solely to app-level retries vs. queries.",
          reflectionPrompt: ko
            ? "그 자리에서 바로 물러나신 건 핫픽스가 먼저 맞다고 동의해서였나요, 아니면 공방 분위기를 뚫기 어려워서였나요?"
            : "When conceding immediately at 04:41, did you agree hotfix came first, or avoid stepping into high tension?",
          starterIntents: ko
            ? [
                "두 팀 감정이 격해서 시스템 얘기를 꺼낼 타이밍이 아니라고 봤다",
                "어차피 핫픽스는 급하니 끝부분 액션 논의 때 다시 말하려고 참았다",
                "그냥 내 판단이 지금 핵심과 어긋났나 싶어 접었다",
              ]
            : [
                "Tension between Frontend and Backend made jumping back in feel messy",
                "I planned to re-raise DB limits during action items later",
                "I second-guessed whether infra config mattered immediately",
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
            ? "PM의 마지막 초대에도 '아니요, 괜찮아요'로 침묵 이탈"
            : "Declined final check-in with minimal 'No, sounds good'",
          signalType: "silent-exit",
          observation: ko
            ? `18:10에 ${pm} 님이 추가로 볼 부분이 없는지 직접 물어줬지만, 아까 못 다 한 커넥션 상한·알람 임계치를 꺼내지 않고 '아니요, 괜찮아요'로 마쳤어요.`
            : `Even when ${pm} explicitly invited infra input at 18:10, you replied 'No, sounds good' instead of surfacing your cut-off warning.`,
          otherSpeakerShift: ko
            ? "팀은 인프라 리스크가 없다고 오해한 채 회고를 공식 종료했어요."
            : "The room closed assuming no infra safeguards were needed.",
          reflectionPrompt: ko
            ? "직접 발언 기회를 줬던 18:30에조차 아까 말을 꺼내지 못하게 만든 가장 큰 장벽은 무엇이었나요?"
            : "Even with an explicit floor invitation at 18:10, what held back the DB pool point?",
          starterIntents: ko
            ? [
                "이미 다들 지치고 끝내는 분위기라 지금 열면 민폐 같았다",
                "슬랙으로 나중에 따로 공유하는 편이 낫다고 넘겼다",
                "딱 한 줄(알람 임계치만 확인)이라도 말했으면 액션에 올랐을 텐데 아쉽다",
              ]
            : [
                "Everyone looked drained and ready to close, so reopening felt awkward",
                "I figured dropping a note in Slack afterward would be smoother",
                "Even naming a 1-line infra check would have logged it on the board",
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
          ? "이번 회고에서 당신은 공방을 넘어서는 시스템 관점을 쥐고 있었지만, 한 번 끊긴 뒤 끝까지 침묵을 지키며 안전망을 놓쳤어요."
          : "You saw the systemic bottleneck behind the blame fight, yet stayed silent after one cutoff—even when explicitly invited back.",
        signature: ko
          ? "갈등이 높아진 자리에서는 한 번 흐름이 막히면 추가 개입을 멈추고 나중에 따로 풀려 하지만, 회고 액션 보드에는 그 기록이 남지 않게 됩니다."
          : "You step back completely after friction or interruption, leaving critical operational findings off the postmortem record.",
        strengths: [
          {
            text: ko
              ? "어플리케이션 책임 공방을 넘어서 DB 커넥션 풀 상한과 알람 임계치라는 공통 원인을 짚으려 했어요."
              : "Looked past individual team blame toward systemic pool saturation and alert gaps.",
            evidenceMomentIds: ["moment-1"],
          },
        ],
        pressures: [
          {
            text: ko
              ? "초반에 끊긴 말을 '액션 정할 때 다시 말하자'고 미루다 결국 종료 직전엔 분위기 때문에 접어버렸어요."
              : "Deferred reclaiming your point until closing, where wrap-up momentum made speaking up harder.",
            evidenceMomentIds: ["moment-1", "moment-2"],
          },
        ],
        blindSpots: [
          {
            text: ko
              ? "초대받은 턴에서 '괜찮아요'라고 답하면 동료들은 진짜로 인프라 이슈가 없었다고 확신한 채 다음 배포로 넘어갑니다."
              : "Saying 'No, sounds good' when invited signals zero infra risk rather than 'let's talk async'.",
            evidenceMomentIds: ["moment-2"],
          },
        ],
        openQuestions: ko
          ? ["긴장된 회고 막바지에 길게 설명하지 않고 '일단 점검 티켓 한 줄만 걸자'고 던질 수 있는 최소 문장은 무엇일까요?"]
          : ["How can you put one unblocked infra check onto the action board in 15 seconds without dragging out a tense retro?"],
      },
      triggers: [
        {
          id: "trigger-1",
          whenCue: ko
            ? "내 시스템 진단이 끊긴 뒤 회고 마지막 확인에서 '더 볼 거 없죠?'라는 질문을 받을 때"
            : "When an earlier diagnosis was cut off and the facilitator asks 'Anything else before we close?'",
          thenMove: ko
            ? "긴 논의는 아니구요, 핫픽스랑 별개로 DB 커넥션 상한이랑 알람 임계치 점검 티켓 하나만 이번 주 보드에 올려둘게요."
            : "One quick addition—independent of the retry hotfix, let me log one ticket to audit DB pool caps and alert thresholds this week.",
          motivatedByMomentIds: ["moment-1", "moment-2"],
          motivatedByPortraitBullet: "blindSpots",
          expectedShift: ko
            ? "공방을 재점화하지 않으면서도 핵심 인프라 안전망이 공식 액션에 포함됩니다."
            : "Lands systemic protection cleanly onto the team's action board without reviving conflict.",
        },
      ],
      modelUsed: "mock",
      usedMock: true,
    };
  }

  // Default: Jinwoo / 진우 (Backend Tech Lead)
  return {
    meetingTitle: ko ? "결제 장애 회고 회의" : "Checkout Incident Postmortem",
    focusPerson,
    oneLineMirror: ko
      ? {
          tradeoffSummary:
            "가장 급한 재시도 루프 핫픽스를 빠르게 잠가 재발 출혈을 끊었지만, PR 책임 지적과 일정 방어 과정에서 인프라 진단과 백엔드 모니터링 합의가 모두 닫혔어요.",
          strengthSide:
            "모호한 장애 상황에서 즉시 배포 가능한 재발 차단 패치(프론트 백오프)를 최우선 액션으로 확정했어요.",
          costSide:
            `PR 책임 지적이 방어 공방을 부르면서 ${boram} 님의 DB 상한 진단이 2초 만에 끊기고, ${daeun} 님의 모니터링 조건도 백로그로 닫혔어요.`,
        }
      : {
          tradeoffSummary:
            "You locked the urgent retry hotfix fast, yet PR attribution friction cut off SRE's infra check in 2s and shut down monitoring alignment.",
          strengthSide:
            "Prioritized stopping cascading failures immediately with concrete backoff guard ownership.",
          costSide:
            `Pointing to an unaddressed PR comment triggered team defense, cutting off ${boram} (+2s) and pushing ${daeun} into clipped 'Fine' withdrawal.`,
        },
    dissentClosedCount: 3,
    constrainedVoice: {
      speaker: boram,
      evidence: ko
        ? `${boram} 님은 04:20에 DB 커넥션 상한을 꺼내려다 2초 만에 끊긴 뒤 끝내 추가 진단 없이 '아니요, 괜찮아요'로 퇴장했어요.`
        : `${boram} was interrupted 2 seconds into flagging DB pool limits at 04:20 and stayed silent until declining at close.`,
    },
    moments: [
      {
        id: "moment-1",
        ...w1,
        title: ko
          ? "PR 코멘트 지적 공방 중 인프라 담당자 진입을 +2초 만에 차단"
          : "Cut off SRE infra check (+2s) amid PR blame exchange",
        signalType: "cut-off-entry",
        observation: ko
          ? `03:22 재시도 루프 지적과 04:02 지난 PR 코멘트 언급으로 ${daeun} 님과 공방이 붙은 직후, 04:20에 들어온 ${boram} 님의 'DB 커넥션 상한' 발언을 '핫픽스부터 막자'며 2초 만에 끊었어요.`
          : `Right after sparring with ${daeun} over retry loops and PR review comments, you interrupted ${boram}'s DB pool cap diagnosis after 2 seconds to push the hotfix.`,
        otherSpeakerShift: ko
          ? `${boram} 님은 '네, 알겠어요'로 물러난 뒤 14분 뒤 회고가 끝날 때까지 더 이상 시스템 원인을 꺼내지 않았어요.`
          : `${boram} withdrew with 'Okay' and offered zero architectural input for the rest of the postmortem.`,
        reflectionPrompt: ko
          ? "그 순간 정말 인프라 설정이 나중 문제라고 보셨나요, 아니면 두 팀 공방을 빨리 끊고 싶어서 넘어가셨나요?"
          : "At 04:22, did you see DB limits as secondary, or were you trying to cut the blame tension fast?",
        starterIntents: ko
          ? [
              "당장 재발을 막으려면 재시도 핫픽스가 제일 시급하다고 판단했다",
              "프론트와 원인 논쟁에 집중하느라 보람 님 말이 핵심인지 못 들었다",
              "지난 PR 코멘트 얘기까지 꺼낸 건 불필요하게 방어감을 키웠다",
            ]
          : [
              "Stopping the live retry storm felt far more urgent than config limits",
              "Being locked into defending our latency made me gloss over Boram's entry",
              "Bringing up the older PR comment escalated defensiveness unnecessarily",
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
          ? "일정 프레임으로 슬로우 쿼리 모니터링을 백로그로 미뤄 동료가 냉각됨"
          : "Pushed slow-query alerts to backlog, cooling teammate alignment",
        signalType: "deferred-concern",
        observation: ko
          ? `${daeun} 님이 백오프와 함께 결제 쿼리 슬로우 쿼리 알림 구성을 요청했지만, 피처 일정을 들어 다음 스프린트 백로그로 뺐어요.`
          : `${daeun} paired shipping backoff with slow-query monitoring alerts, yet you deferred query work to next sprint's backlog citing feature schedules.`,
        otherSpeakerShift: ko
          ? `${daeun} 님은 '아, 백로그로요. 알겠습니다'라며 협상 없이 대화를 즉시 닫았어요.`
          : `${daeun} shut down immediately ('Backlog, right. Fine.') without negotiating lightweight alerts.`,
        reflectionPrompt: ko
          ? "쿼리 튜닝 전체는 못 넣더라도, '알림 한 줄'까지 같이 백로그로 보낸 건 의도한 결정이었나요?"
          : "While heavy query tuning took time, did you notice you also pushed out lightweight failure alerts?",
        starterIntents: ko
          ? [
              "슬로우 쿼리 작업까지 넣으면 이번 주 배포가 진짜 밀린다고 봤다",
              "튜닝과 단순 알림 설정을 분리해서 받을 생각을 못 했다",
              "상대의 '알겠습니다'를 순순한 동의가 아니라 서운한 철회로 못 읽었다",
            ]
          : [
              "Adding database refactoring genuinely risked this sprint's release",
              "I conflated heavy query tuning with simple monitoring alerts",
              "I read 'Fine' as closing consent rather than silent frustration",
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
          ? "인프라 담당자의 침묵 이탈을 확인하지 않고 핫픽스로 마무리"
          : "Wrapped on hotfix while infra stayed silent",
        signalType: "silent-exit",
        observation: ko
          ? `18:30에 ${boram} 님이 '아니요, 괜찮아요'로 입을 닫은 채 끝나는데도, 초반에 끊긴 커넥션 상한 이야기를 다시 청하지 않고 머지 공유로 마무리했어요.`
          : `When ${boram} opted out silently at 18:30 ('No, sounds good'), you wrapped with channel updates without inviting back their cut-off point.`,
        otherSpeakerShift: ko
          ? "인프라와 백엔드 쪽 근본 방지선 없이 프론트엔드 패치만 들고 회고가 종료됐어요."
          : "Postmortem closed with client mitigation only and zero DB-level ceiling guard.",
        reflectionPrompt: ko
          ? "회고를 닫기 전에 보람 님과 다은 님이 왜 말수를 줄였는지 잠깐이라도 걸리는 지점이 있었나요?"
          : "Before closing on your hotfix merge note, did the sudden quiet from two leads register?",
        starterIntents: ko
          ? [
              "핫픽스 합의가 났으니 회고가 잘 끝났다고 생각했다",
              "보람 님이 '괜찮아요'라고 해서 진짜 이슈가 없는 줄 알았다",
              "아까 끊은 걸 기억해서 마지막에 한 번 더 물어줬어야 했다",
            ]
          : [
              "Since the urgent hotfix owner was set, the retro felt successful",
              "I took 'No, sounds good' literally at face value",
              "Remembering the 04:20 cutoff at close would have fixed the blind spot",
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
        ? "이번 회고에서 당신은 즉시 실행에 강한 테크 리드였지만, 방어와 일정 프레임이 겹치며 타 팀의 구조적 진단을 모두 닫았어요."
        : "You drove rapid incident containment, yet PR blame defense and sprint urgency closed both SRE and Frontend safeguards.",
      signature: ko
        ? "장애 회고를 '가장 빠른 핫픽스 1개 잠그기'로 몰아가는 추진력이 있지만, 그 과정에서 과거 PR 책임을 짚거나 연계 제안을 통째로 백로그로 미뤄 협업 에너지를 식힙니다."
        : "You focus postmortems sharply on one quick patch, yet past-PR attribution and all-or-nothing backlog pushes freeze cross-team ownership.",
      strengths: [
        {
          text: ko
            ? "18분 장애 회고에서 공방이 길어질 뻔한 흐름을 즉각 배포 가능한 재시도 가드 액션으로 수렴시켰어요."
            : "Prevented open-ended finger-pointing from stalling urgent backoff mitigation.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      pressures: [
        {
          text: ko
            ? "과거 PR 코멘트를 꺼낸 직후 논의가 '시스템 문제'에서 '누가 안 고쳤나'로 미끄러지며 방어전이 붙었어요."
            : "Citing an unaddressed PR review shifted the room from shared system behavior to team defensiveness.",
          evidenceMomentIds: ["moment-1"],
        },
      ],
      blindSpots: [
        {
          text: ko
            ? "인프라 담당자의 진입을 2초 만에 자르고 백엔드 알림까지 미루는 사이, 두 동료는 동의가 아니라 냉각·침묵으로 회의를 떠났어요."
            : "Cutting off SRE (+2s) and pushing monitoring to backlog converted collaboration into terse silent exit.",
          evidenceMomentIds: ["moment-1", "moment-2", "moment-3"],
        },
      ],
      openQuestions: ko
        ? ["긴급 핫픽스부터 잡자고 정리할 때도, '인프라 상한·알림은 놓치지 않고 같이 묻겠다'는 신호를 어떻게 남길 수 있을까요?"]
        : ["When prioritizing a fast hotfix, how do you pause 10 seconds to save—rather than drop—SRE and monitoring inputs?"],
    },
    triggers: [
      {
        id: "trigger-1",
        whenCue: ko
          ? "회고 중 '지난번 PR에도 말씀드렸는데'처럼 과거 책임 지적이 입에 올라올 때"
          : "When I feel the urge in a postmortem to cite who missed a past PR comment",
        thenMove: ko
          ? "누구 탓을 떠나서, 어제 DB 커넥션 풀이 차던 순간 전체 시스템 흐름을 인프라 쪽 시선으로도 1분만 먼저 보죠."
          : "Setting past commits aside—let's hear what Infra saw at DB pool level right before latency spiked.",
        motivatedByMomentIds: ["moment-1"],
        motivatedByPortraitBullet: "pressures",
        expectedShift: ko
          ? "방어 공방 대신 사각지대였던 인프라·시스템 계층이 테이블에 올라옵니다."
          : "Replaces defensive attribution with shared architectural visibility.",
      },
      {
        id: "trigger-2",
        whenCue: ko
          ? "백엔드 수정안이 커서 다음 스프린트 백로그로 밀어야 할 때"
          : "When heavy backend work genuinely must move to next sprint's backlog",
        thenMove: ko
          ? "쿼리 튜닝은 다음 스프린트로 미루되, 다은 님 말씀하신 8초 지연 알람 임계치만 오늘 핫픽스랑 같이 묶어서 걸겠습니다."
          : "Query tuning moves to backlog, and let's pair one latency alert threshold this week right next to your backoff fix.",
        motivatedByMomentIds: ["moment-2"],
        motivatedByPortraitBullet: "blindSpots",
        expectedShift: ko
          ? "상대의 '알겠습니다' 체념 대신 상호 책임 균형이 살아납니다."
          : "Protects mutual buy-in instead of one-sided deferral.",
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
