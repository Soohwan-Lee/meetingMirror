import { computeCadencePhases } from "./cadence";
import {
  evaluateLiveMinutesRewrite,
  extractConciseRewriteValue,
  type LiveRedlineEvaluation,
} from "./continuity";
import type {
  AnalysisResult,
  Moment,
  MomentStance,
  UserPrediction,
} from "./meetingmirror";
import {
  computeTranscriptHash,
  createSamplePeerPackets,
  getHotspotCounts,
  isHotspotRevisit,
  isHotspotSplit,
  type BlindPinPacket,
  type ConditionalActionStance,
  type DivergenceHotspot,
  type MirrorMode,
  type PacketActionPolarity,
  type PinFeel,
  type ScenarioRashomonPack,
} from "./rashomon";
export type { ConditionalActionStance };
import {
  matchExactPresetId,
  parseTranscript,
  TRANSCRIPT_PRESETS,
  type ParsedTranscript,
  type TranscriptTurn,
} from "./transcript";

export type RoleKind = "lead" | "practitioner";

export type AttendeeProfile = {
  name: string;
  roleTag: string;
  roleType: RoleKind;
  stake: string;
  pressure?: string;
  seatHint: string;
  isSuggested?: boolean;
};

export type CustomAttendeeRoleInput = {
  roleTag: string;
  stake: string;
  roleType?: RoleKind;
};

export type MeetingBrief = {
  presetId: string;
  title: string;
  categoryLabel: string;
  durationLabel: string;
  shortDurationLabel: string;
  hookLine: string;
  contextLine: string;
  goal: string;
  decisionNeeded: string;
  sceneSynopsis: string[];
};

export type TopicFeel = "unset" | "settled" | "conditional" | "unspoken" | "unsure";

export type NextActionPlan = "unset" | "start-now" | "check-first" | "reopen" | "custom";

export type TopicChapter = {
  id: string;
  order: number;
  neutralTitle: string;
  turnIds: string[];
  startTurnIndex: number;
  endTurnIndex: number;
  timestampStart: string;
  timestampEnd: string;
  timestampRange: string;
  speakers: string[];
};

export type ConditionOrigin =
  | "undecided"
  | "deferred-or-unadopted"
  | "omitted-detail"
  | "wording-ambiguity";

export type TwoWayReading = {
  readingA: string;
  readingB: string;
  origin: ConditionOrigin;
  originLabel: string;
};

export function formatConditionOriginLabel(
  origin: ConditionOrigin,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  if (origin === "deferred-or-unadopted") {
    return ko ? "논의됐으나 채택 안 됨" : "Raised, not adopted";
  }
  if (origin === "omitted-detail") {
    return ko ? "세부 기준 생략" : "Detail omitted";
  }
  if (origin === "wording-ambiguity") {
    return ko ? "문장 해석 갈림" : "Two ways to read this line";
  }
  return ko ? "회의에서 결론 없음" : "Left undecided";
}

export type OpenConditionItem = {
  id: string;
  label: string;
  why: string;
  evidenceTurnIds: string[];
  timestamps: string[];
  origin?: ConditionOrigin;
  twoWayReading?: TwoWayReading;
  defaultCheckQuestion?: string;
};

export type OpenCondition = OpenConditionItem;

export type LedgerRowStatus =
  | "pending-recall"
  | "settled"
  | "aligned"
  | "needs-check"
  | "contested";

export type DecisionResolutionStatus = "needs-check" | "sent" | "resolved";

export type DecisionResolutionRecord = {
  status: DecisionResolutionStatus;
  note: string;
  updatedAt: string | null;
};

export type LedgerTeamSignal =
  | "hidden-until-compare"
  | "split"
  | "revisit"
  | "matched"
  | "unverified"
  | "solo";

export type LedgerAssumptionGap =
  | "hidden-until-compare"
  | "aligned-plan"
  | "divergent-plan"
  | "unknown";

export type DecisionLedgerRow = {
  id: string;
  topicId: string;
  order: number;
  topicTitle: string;
  displayTitle: string;
  timestampRange: string;
  linkedMomentId: string | null;
  linkedHotspotId: string | null;
  recordedAs: string;
  recordedSource:
    | "actual-minutes"
    | "draft-extracted"
    | "ai-summary-draft"
    | "custom-notes";
  inputOrigin?: "transcript" | "actual-minutes" | "notes-only";
  twoWayReading?: TwoWayReading;
  defaultCheckQuestion?: string;
  actualMinutesMatchedTurnIds?: string[];
  actualMinutesGrounded?: boolean;
  myMemoryFeel: TopicFeel;
  myPinSummary: {
    pinnedCount: number;
    dominantFeel: "aligned" | "unresolved" | "cutoff" | null;
  };
  myNextStepLabel: string;
  openConditions: OpenConditionItem[];
  teamSignal: LedgerTeamSignal;
  assumptionGap: LedgerAssumptionGap;
  myStance: MomentStance;
  myCounterReason: string;
  ledgerStatus: LedgerRowStatus;
  resolution: DecisionResolutionRecord;
};

export type MinutesPatchBlock = {
  rowId: string;
  topicTitle: string;
  recordedAs: string;
  addedConditions: string[];
  statusLabel: string;
};

export type MinutesPatchOutput = {
  blocks: MinutesPatchBlock[];
  markdownText: string;
  unifiedPlainText: string;
  questionsOnlyText: string;
};

export type FollowUpAudience = "team-channel" | "lead-1on1" | "owner-peer";
export type FollowUpTone = "gentle" | "clear";
export type FollowUpChannel = "slack" | "email" | "spoken";

export type FollowUpDraftOptions = {
  rows: DecisionLedgerRow[];
  brief: MeetingBrief;
  focusProfile: AttendeeProfile;
  audience: FollowUpAudience;
  tone: FollowUpTone;
  channel: FollowUpChannel;
  includeContestedReason?: boolean;
  neutralMirrorFrame?: boolean;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  attendeeNames?: string[];
  parsedTranscript?: ParsedTranscript;
  lang: "en" | "ko";
};

export type PresetBriefBundle = {
  presetId: string;
  brief: MeetingBrief;
  attendees: AttendeeProfile[];
  defaultFocus: string;
  sampleTurns: TranscriptTurn[];
};

export type CollisionDimension = "order" | "scope" | "timing" | "owner";

export type TopicActionOption = {
  id: string;
  label: string;
  shortPair?: [string, string];
  trackVisual: {
    firstStep: string;
    secondStep?: string;
  };
  impliedFeel: TopicFeel;
  impliedPlan: NextActionPlan;
  polarity: "proceed" | "gate" | "defer" | "unsure";
};

export type CounterfactualOption = {
  id: string;
  conditionId: string;
  posture: "gate" | "parallel";
  requiredProbeStance?: "gate" | "proceed" | "clarify" | "unverifiable";
  chipLabel: string;
  patchLine: string;
  followUpClause: string;
  resolvedTrack: {
    firstStep: string;
    secondStep?: string;
  };
  effectBadge: string;
  sideCheckBadge?: string;
};

export type RowCollisionKind =
  | "hidden-gap"
  | "plan-split"
  | "buried-concern"
  | "confirmed-gap"
  | "memory-fill"
  | "aligned";

export type RowCollisionResult = {
  rowId: string;
  topicId: string;
  order: number;
  topicTitle: string;
  displayTitle: string;
  recordedAs: string;
  kind: RowCollisionKind;
  dimension: CollisionDimension;
  strength: number;
  badgeLabel: string;
  headline: string;
  questionPrompt: string;
  myChoiceLabel: string;
  saidSignalLabel: string;
  teamSignalLabel: string;
  myTrack: { label: string; firstStep: string; secondStep?: string } | null;
  altTrack: {
    label: string;
    firstStep: string;
    secondStep?: string;
    source: "transcript" | "team";
  } | null;
  conflictPinLabel: string;
  evidenceTurnIds: string[];
  timestamps: string[];
  actionOptions: TopicActionOption[];
  selectedActionId: string | null;
  counterfactuals: CounterfactualOption[];
};

export type CustomConditionCategory =
  | "schedule"
  | "owner"
  | "scope"
  | "validation"
  | "cutoff"
  | "general";

export type ProofQuoteRole =
  | "closure"
  | "concern"
  | "cutoff"
  | "question"
  | "answer";

export type ProofQuoteItem = {
  turnId: string;
  timestamp: string;
  speaker: string;
  roleTag?: string;
  role: ProofQuoteRole;
  roleLabel: string;
  excerpt: string;
  truncated: boolean;
  answered?: boolean;
};

export type PresetDemoXray = {
  presetId: string;
  hookLine: string;
  rows: Array<{ order: number; title: string; aligned: boolean }>;
  crack: {
    rowOrder: number;
    badgeLabel: string;
    quotes: ProofQuoteItem[];
    meTrack: { label: string; firstStep: string; secondStep?: string };
    otherTrack: { label: string; firstStep: string; secondStep?: string };
    conflictPinLabel: string;
    counterfactuals: CounterfactualOption[];
  };
};

export type MyPlanTrackStop = {
  topicId: string;
  order: number;
  topicTitle: string;
  optionId: string | null;
  choiceLabel: string | null;
  firstStep?: string;
  secondStep?: string;
  polarity?: "proceed" | "gate" | "defer" | "unsure";
};

export type ConditionPatchProvenance = {
  conditionId: string;
  selectedOption: CounterfactualOption;
  timestamp: string | null;
  turnId: string | null;
};

export type RowRepairEvaluation = {
  rowId: string;
  activePatches: ConditionPatchProvenance[];
  composedTrack: { firstStep: string; secondStep?: string } | null;
  effectBadges: string[];
  sideCheckBadges: string[];
  hasInternalOrderConflict: boolean;
  conflictNotice: string | null;
};

export type FollowUpClauseItem = {
  id: string;
  rowId: string;
  rowOrder: number;
  conditionId: string | null;
  cfId: string | null;
  text: string;
  sideCheckText?: string;
  timestamps: string[];
  turnIds: string[];
  tone: "patch" | "open" | "contested";
};

export type RoleFollowUpClausesOutput = {
  opener: string;
  clauses: FollowUpClauseItem[];
  closer: string;
  plainText: string;
  isAllResolved: boolean;
  hasSelectedPatches: boolean;
};

const CITATION_TOKEN_RE = /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g;

function stripCitationTokensLocal(text: string): string {
  return text.replace(CITATION_TOKEN_RE, " ").replace(/\s+/g, " ").trim();
}

const TIMESTAMP_PATTERN = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
const HEADCOUNT_LEAK_RE =
  /(?:\b\d+\s*(?:participants?|speakers?|members?|reads?|recalls?|aligned|split|unresolved|strained|merged|people|persons?|of\s+\d+)\b|\d+\s*(?:명|인)\b|\d+\s*(?:명|인)(?=[\s.,)의은는이가을를에과와]|$)|\b\d+\s*[:/]\s*\d+\b|\b(?:multiple|single|sole|unanimous)\s+(?:blind\s+)?(?:recalls?|reads?|pins?)\b|(?:단독|복수의|다수의|만장일치)\s*(?:블라인드\s*)?(?:회상|시선|핀|표시|재검토|합의)?)/i;
const THEORY_LEAK_RE = /\b(IPA|TKI|FIT|Belbin)\b/;
const EMOJI_LEAK_RE = /\p{Extended_Pictographic}/u;

export const BANNED_TOPIC_OUTCOME_WORDS_RE =
  /(?:합의|확정|결정|승인|채택|기각|보류|반대|갈림|결렬|양보|끊김|무시|일방|충돌|논란|\b(?:agreed|locked|approved|decided|adopted|chosen|rejected|split|cut-off|cutoff|ignored|conceded|disputed|clash|unresolved)\b)/i;

const BANNED_TOPIC_STRIP_RE =
  /(?:(?:합의|확정|결정|승인|채택|기각|보류|반대|갈림|결렬|양보|끊김|무시|일방|충돌|논란)(?:적인|적|하[고면며는기다]?|되[고면며는기다]?|된|될|한|할|이|가|은|는|을|를|의|에|로|으로|과|와)?(?=\s|$|[.,;:·/])|(?:합의|확정|결정|승인|채택|기각|보류|반대|갈림|결렬|양보|끊김|무시|일방|충돌|논란)|\b(?:agreed|locked|approved|decided|adopted|chosen|rejected|split|cut-off|cutoff|ignored|conceded|disputed|clash|unresolved)\b)/gi;

export function hasBannedTopicOutcomeWord(title: string): boolean {
  return BANNED_TOPIC_OUTCOME_WORDS_RE.test(title);
}

export function sanitizeNeutralTopicTitle(
  raw: string,
  order: number,
  lang: "en" | "ko",
): string {
  const fallback = lang === "ko" ? `안건 ${order}` : `Topic ${order}`;
  if (!raw || !raw.trim()) return fallback;

  let cleaned = raw.replace(BANNED_TOPIC_STRIP_RE, " ");
  cleaned = cleaned.replace(/[\s]+/g, " ").trim();
  cleaned = cleaned.replace(/^[\s·\-–—:,./|"'()[\]]+|[\s·\-–—:,./|"'()[\]]+$/g, "").trim();

  if (lang === "en") {
    cleaned = cleaned
      .replace(/^(?:and|or|vs\.?|with|for|to|of|the|a|an)\b\s*/i, "")
      .replace(/\s*\b(?:and|or|vs\.?|with|for|to|of|the|a|an)$/i, "")
      .trim();
  } else {
    cleaned = cleaned
      .replace(/^(?:및|과|와|의|은|는|이|가|을|를|에|로|으로)\s+/g, "")
      .replace(/\s+(?:및|과|와|의)$/g, "")
      .trim();
  }

  cleaned = cleaned.replace(/^[\s·\-–—:,./|]+|[\s·\-–—:,./|]+$/g, "").trim();

  const minLen = lang === "ko" ? 3 : 4;
  if (!cleaned || cleaned.length < minLen || hasBannedTopicOutcomeWord(cleaned)) {
    return fallback;
  }
  return cleaned;
}

type LocalizedText = {
  ko: string;
  en: string;
};

type PresetAttendeeSpec = {
  koName: string;
  enName: string;
  roleType: RoleKind;
  roleTag: LocalizedText;
  stake: LocalizedText;
  pressure: LocalizedText;
  seatHint: LocalizedText;
};

type PresetConditionSpec = {
  id: string;
  origin: ConditionOrigin;
  label: LocalizedText;
  why: LocalizedText;
  readingA: LocalizedText;
  readingB: LocalizedText;
  defaultCheckQuestion: LocalizedText;
  evidenceTurnIds: string[];
};

type PresetTopicSpec = {
  id: string;
  order: number;
  neutralTitle: LocalizedText;
  turnIds: string[];
  recordedAs: LocalizedText;
  openConditions: PresetConditionSpec[];
};

type PresetMetaSpec = {
  id: string;
  title: LocalizedText;
  categoryLabel: LocalizedText;
  durationLabel: LocalizedText;
  contextLine: LocalizedText;
  decisionNeeded: LocalizedText;
  sceneSynopsis: [LocalizedText, LocalizedText, LocalizedText];
  attendees: PresetAttendeeSpec[];
  topics: [PresetTopicSpec, PresetTopicSpec, PresetTopicSpec];
};

const PRESET_META_SPECS: PresetMetaSpec[] = [
  {
    id: "pilot-direction",
    title: {
      ko: "다음 주 고객 체험 행사 준비",
      en: "Planning next week's open demo event",
    },
    categoryLabel: {
      ko: "결정 회의 · 4명",
      en: "Decision · 4 people",
    },
    durationLabel: {
      ko: "약 25분 (04:10–29:12)",
      en: "~25 min (04:10–29:12)",
    },
    contextLine: {
      ko: "다음 주 고객 체험 행사를 앞두고 장소와 좌석·마이크 확인, 당일 진행 순서를 맞추는 자리예요.",
      en: "A team check-in to pick the venue, plan seating and sound checks, and align on next week's open demo event.",
    },
    decisionNeeded: {
      ko: "사내 라운지로 바로 안내를 보낼지, 좌석·마이크 확인 시점과 주차·인원 제한 기준을 먼저 정할지",
      en: "Whether to send office lounge invites right away or first set chair/mic checks, directions, and a guest cap",
    },
    sceneSynopsis: [
      {
        ko: "다음 주 수요일 행사 날짜가 임원진에 이미 공유된 상태예요.",
        en: "Next Wednesday's event date has already been shared with leadership.",
      },
      {
        ko: "준비가 빠른 사내 라운지와 손님 맞기 좋은 외부 카페, 사전 확인 시간이 함께 논의돼요.",
        en: "The team weighs the fast office lounge, a nicer outside cafe, and morning prep checks.",
      },
      {
        ko: "마무리 단계에서 당일 진행 순서와 선착순 인원 제한이 올라와요.",
        en: "Late in the call, event-day order and a guest headcount cap come up.",
      },
    ],
    attendees: [
      {
        koName: "태윤",
        enName: "Taeyun",
        roleType: "lead",
        roleTag: { ko: "팀장", en: "Team lead" },
        stake: {
          ko: "행사 전체 일정과 초대 안내 발송 담당",
          en: "Owns overall event schedule and invite timing",
        },
        pressure: {
          ko: "임원진에게 다음 주 수요일 행사 일정을 이미 공유한 상태",
          en: "Already shared next Wednesday's date with leadership",
        },
        seatHint: {
          ko: "일정을 지키는 쪽으로 빠르게 모으는 자리에서 어떤 확인 기준이 빠지기 쉬운지 보게 돼요.",
          en: "Shows how fast schedule framing can leave basic prep checks behind.",
        },
      },
      {
        koName: "지수",
        enName: "Jisu",
        roleType: "practitioner",
        roleTag: { ko: "행사 운영", en: "Event ops" },
        stake: {
          ko: "좌석 배치, 마이크 점검, 당일 현장 운영 담당",
          en: "Owns seating layout, microphones, and event-day setup",
        },
        pressure: {
          ko: "지난 행사에서 확인 없이 안내부터 보냈다가 현장이 엉켰던 경험이 있음",
          en: "Saw last event turn chaotic after invites went out before checking gear",
        },
        seatHint: {
          ko: "좌석·마이크 확인과 인원 제한 걱정을 먼저 짚지만 일정 압박 앞에서 멈춰 서게 돼요.",
          en: "Spots seating, sound, and guest-cap risks early, then pulls back under timeline pressure.",
        },
      },
      {
        koName: "민준",
        enName: "Minjun",
        roleType: "practitioner",
        roleTag: { ko: "홍보 담당", en: "Communications" },
        stake: {
          ko: "초대 안내, 행사 사진 분위기, 찾아오는 길 안내 담당",
          en: "Owns guest invites, event photos, and entrance directions",
        },
        pressure: {
          ko: "손님들이 편하게 찾아오고 보기 좋은 자리를 챙기고 싶음",
          en: "Wants guests to arrive smoothly at a welcoming venue",
        },
        seatHint: {
          ko: "외부 카페의 장점을 꺼냈다가 공유된 날짜 얘기가 나오면 금방 접게 돼요.",
          en: "Raises guest-friendly venue points, then yields quickly once shared dates appear.",
        },
      },
      {
        koName: "현아",
        enName: "Hyunah",
        roleType: "practitioner",
        roleTag: { ko: "현장 진행", en: "On-site host" },
        stake: {
          ko: "당일 손님 맞이, 체험 부스 안내, 현장 질문 응대 담당",
          en: "Owns guest welcome, demo booth flow, and on-site questions",
        },
        pressure: {
          ko: "마무리 직전 질문을 꺼내려다 흐름이 닫히는 상황",
          en: "Trying to raise a late floor question right as wrap-up begins",
        },
        seatHint: {
          ko: "말이 한 번 끊긴 뒤에는 분위기를 맞추려 짧은 답만 남기게 돼요.",
          en: "Keeps to brief replies once an opening question gets cut short.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "행사 장소와 사전 준비 일정",
          en: "Event venue and pre-check timing",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5", "turn-6", "turn-7"],
        recordedAs: {
          ko: "다음 주 행사는 사내 라운지에서 열기로 정하고 초대 안내를 바로 준비하기로 함",
          en: "Agreed to hold next week's event in the office lounge and move ahead with invites",
        },
        openConditions: [
          {
            id: "pilot-cond-1",
            origin: "deferred-or-unadopted",
            label: {
              ko: "안내 보내기 전 좌석·마이크 확인 기준과 시점",
              en: "Checking seats and microphones before sending invites",
            },
            why: {
              ko: "사전 점검이 제안됐지만 일정 때문에 채택되지 않아, 안내를 바로 보낼지 먼저 확인할지 해석이 갈릴 수 있어요.",
              en: "A pre-check was proposed but not adopted due to schedule, so it can be read either as sending now or checking first.",
            },
            readingA: {
              ko: "사내 라운지로 확정됐으니 초대 안내를 바로 발송해요.",
              en: "Send the event invites right away since the office lounge is picked.",
            },
            readingB: {
              ko: "초대 안내를 보내기 전에 좌석 배치와 마이크 작동부터 확인해요.",
              en: "Check seating layout and microphones before sending the invites.",
            },
            defaultCheckQuestion: {
              ko: "초대 안내를 바로 보낼까요, 아니면 좌석과 마이크를 먼저 확인한 뒤 보낼까요?",
              en: "Should invites go out now, or after checking chairs and microphones first?",
            },
            evidenceTurnIds: ["turn-2", "turn-5", "turn-6"],
          },
          {
            id: "pilot-cond-2",
            origin: "deferred-or-unadopted",
            label: {
              ko: "내일 오전 두 시간 사전 점검 일정 확보 여부",
              en: "Whether two hours tomorrow morning fit for setup checks",
            },
            why: {
              ko: "내일 오전 점검 제안이 일정 부담으로 채택되지 않아, 행사 당일 아침에 할지 별도 시간을 잡을지 비어 있어요.",
              en: "The tomorrow-morning check slot was declined under schedule pressure, leaving when room checks happen unconfirmed.",
            },
            readingA: {
              ko: "사전 점검 없이 행사 당일 아침에 현장을 정리해요.",
              en: "Skip a separate pre-check and set up the room on the morning of the event.",
            },
            readingB: {
              ko: "행사 전날이나 내일 오전에 별도 사전 점검 시간을 먼저 잡아요.",
              en: "Reserve a separate check slot before the event day.",
            },
            defaultCheckQuestion: {
              ko: "현장 점검은 행사 당일 아침에 할까요, 아니면 그전에 따로 시간을 잡을까요?",
              en: "Will room setup checks happen on event morning, or in an earlier slot?",
            },
            evidenceTurnIds: ["turn-4", "turn-5"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "사내 라운지·외부 카페 비교와 일정",
          en: "Office lounge vs. outside cafe and schedule",
        },
        turnIds: ["turn-8", "turn-9", "turn-10", "turn-11", "turn-12"],
        recordedAs: {
          ko: "외부 카페 대신 사내 라운지로 유지하고 오시는 길과 주차 안내는 따로 챙기기로 함",
          en: "Kept the office lounge to match Wednesday's date, leaving parking and directions to add later",
        },
        openConditions: [
          {
            id: "pilot-cond-3",
            origin: "undecided",
            label: {
              ko: "사내 라운지 진행 시 주차·찾아오는 길 안내 기준",
              en: "Parking and entrance directions for office lounge guests",
            },
            why: {
              ko: "날짜 때문에 외부 카페를 접었지만, 손님들이 헷갈리지 않게 주차와 출입구를 어떻게 안내할지는 아직 정해지지 않았어요.",
              en: "How to share clear parking and entrance directions for the office lounge isn't defined yet.",
            },
            readingA: {
              ko: "초대장부터 먼저 보내고 주차·출입구 안내는 나중에 따로 알려요.",
              en: "Send the invite first and share parking and entrance directions separately later.",
            },
            readingB: {
              ko: "주차와 찾아오는 길 안내 문구를 먼저 정리해서 초대장에 함께 넣어요.",
              en: "Include clear parking and entrance directions inside the initial invite.",
            },
            defaultCheckQuestion: {
              ko: "주차와 찾아오는 길 안내를 초대장에 같이 넣을까요, 나중에 따로 보낼까요?",
              en: "Should parking and entrance directions go inside the invite or follow later?",
            },
            evidenceTurnIds: ["turn-8", "turn-9", "turn-11"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "당일 행사 순서와 선착순 인원 기준",
          en: "Event-day flow and guest headcount limit",
        },
        turnIds: [
          "turn-13",
          "turn-14",
          "turn-15",
          "turn-16",
          "turn-17",
          "turn-18",
          "turn-19",
          "turn-20",
        ],
        recordedAs: {
          ko: "손님이 들어오면 체험 부스로 안내하는 순서로 정리하고 남은 준비 사항은 다음 주 준비 목록으로 넘김",
          en: "Agreed to send guests straight to the demo booths and move leftover details to next week's prep list",
        },
        openConditions: [
          {
            id: "pilot-cond-4",
            origin: "undecided",
            label: {
              ko: "선착순 인원 제한 기준과 신청 마감 시점",
              en: "Guest headcount cap and sign-up closing point",
            },
            why: {
              ko: "준비 목록에 올리기로 했지만, 공간에 맞게 몇 명까지 받고 언제 닫을지는 아직 정해지지 않았어요.",
              en: "Adding it to the prep list was noted, though the exact guest cap before opening sign-ups isn't set yet.",
            },
            readingA: {
              ko: "인원 제한 없이 선착순 신청부터 먼저 열고, 세부 기준은 다음 주에 정해요.",
              en: "Open sign-ups without a cap first and sort out the limit next week.",
            },
            readingB: {
              ko: "수용 가능한 최대 인원과 마감 기준을 먼저 정한 뒤 신청을 열어요.",
              en: "Set the maximum guest headcount and cutoff before opening sign-ups.",
            },
            defaultCheckQuestion: {
              ko: "신청을 열기 전에 선착순 인원 상한과 마감 시점을 먼저 정할까요?",
              en: "Should we set a guest headcount cap and sign-up cutoff before opening registration?",
            },
            evidenceTurnIds: ["turn-17", "turn-18"],
          },
          {
            id: "pilot-cond-5",
            origin: "undecided",
            label: {
              ko: "마무리 직전 못 다 한 현장 진행 질문 확인",
              en: "Remaining on-site question cut short before wrap-up",
            },
            why: {
              ko: "전체 순서 정리 뒤에 받기로 했던 현장 진행 관련 질문이 아직 오가지 않았어요.",
              en: "A question started right before closing hasn't had a turn to be heard yet.",
            },
            readingA: {
              ko: "손님이 들어오면 별도 질의응답 순서 없이 바로 체험 부스로 안내해요.",
              en: "Guide guests straight to the demo booths with no separate Q&A slot.",
            },
            readingB: {
              ko: "체험 부스 앞뒤로 현장 질문을 받는 짧은 시간을 따로 넣어요.",
              en: "Include a short Q&A slot in the event-day run-of-show.",
            },
            defaultCheckQuestion: {
              ko: "당일 진행 순서에 손님 질문 받는 시간을 따로 넣을까요?",
              en: "Should the event-day schedule include a short slot for guest questions?",
            },
            evidenceTurnIds: ["turn-14", "turn-15"],
          },
        ],
      },
    ],
  },
  {
    id: "design-critique",
    title: {
      ko: "봄맞이 할인 이벤트 안내 정하기",
      en: "Planning the spring sale announcement",
    },
    categoryLabel: {
      ko: "이벤트 기획 · 3명",
      en: "Event planning · 3 people",
    },
    durationLabel: {
      ko: "약 16분 (03:12–18:45)",
      en: "~16 min (03:12–18:45)",
    },
    contextLine: {
      ko: "봄맞이 할인 페이지의 상단 안내 구성, 쿠폰 팝업 시점, 문구·이미지 담당을 맞추는 자리예요.",
      en: "Aligning on the spring sale page guide, coupon pop-up timing, and who edits final wording and images.",
    },
    decisionNeeded: {
      ko: "상단 3단계 안내 길이, 쿠폰 팝업 노출 시점, 최종 문구와 이미지 담당 배분",
      en: "Top three-step guide weight, coupon pop-up timing, and wording/image ownership",
    },
    sceneSynopsis: [
      {
        ko: "지난 할인 때 참여 방법을 놓친 손님이 많아 상단 3단계 안내가 올라왔어요.",
        en: "A three-step top guide is proposed after visitors missed how to join the last sale.",
      },
      {
        ko: "홍보 팀의 첫 화면 클릭 요청 때문에 쿠폰 팝업을 언제 띄울지 정해야 해요.",
        en: "The team weighs showing the coupon pop-up immediately vs. after browsing one item.",
      },
      {
        ko: "마무리 단계에서 최종 안내 문구와 이벤트 이미지 담당을 나눠요.",
        en: "Before wrapping up, drafting and final-check roles are divided.",
      },
    ],
    attendees: [
      {
        koName: "동현",
        enName: "Donghyun",
        roleType: "lead",
        roleTag: { ko: "이벤트 기획", en: "Event planner" },
        stake: {
          ko: "봄맞이 할인 페이지 참여율과 일정 진행 담당",
          en: "Owns sale participation flow and launch schedule",
        },
        pressure: {
          ko: "홍보 팀이 요청한 첫 화면 쿠폰 클릭을 맞춰야 함",
          en: "Needs to deliver first-screen coupon clicks requested by the promo team",
        },
        seatHint: {
          ko: "지난 사례와 목표를 들어 방향을 빠르게 정할 때 완충된 질문이 어떻게 동의로 들리는지 보게 돼요.",
          en: "Shows how quick goals can make gentle questions sound like full agreement.",
        },
      },
      {
        koName: "유나",
        enName: "Yuna",
        roleType: "lead",
        roleTag: { ko: "팀장", en: "Team lead" },
        stake: {
          ko: "이벤트 안내 범위 정리와 담당 배분 조율 담당",
          en: "Owns plan clarity and smooth task handoff",
        },
        pressure: {
          ko: "정해진 회의 시간 안에 봄맞이 이벤트 구성을 잠가야 함",
          en: "Needs to lock the announcement plan within the review slot",
        },
        seatHint: {
          ko: "매끄럽게 안건을 넘기지만 돌려 말한 걱정 뒤의 망설임은 지나치기 쉬워요.",
          en: "Keeps the review moving cleanly while missing hedged hesitation.",
        },
      },
      {
        koName: "민서",
        enName: "Minseo",
        roleType: "practitioner",
        roleTag: { ko: "안내문 디자인", en: "Visual designer" },
        stake: {
          ko: "처음 보는 손님이 편하게 읽는 화면과 문구 완성도 담당",
          en: "Owns welcoming first-time readability and final visual wording",
        },
        pressure: {
          ko: "지난 사례와 홍보 요청 앞에서 걱정을 질문으로 돌리게 됨",
          en: "Softens visitor-comfort worries into questions against promo requests",
        },
        seatHint: {
          ko: "조심스럽게 꺼낸 걱정이 첫 답변 뒤에 어떻게 접히고 역할까지 넘어가는지 보게 돼요.",
          en: "Shows how soft questions give way and shift editing ownership.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "이벤트 페이지 상단 3단계 참여 안내",
          en: "Top three-step participation guide",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5"],
        recordedAs: {
          ko: "손님이 헷갈리지 않도록 이벤트 페이지 맨 위에 3단계 참여 안내를 바로 넣기로 정함",
          en: "Placed a three-step participation guide right at the top of the spring sale page",
        },
        openConditions: [
          {
            id: "critique-cond-1",
            origin: "undecided",
            label: {
              ko: "글 길이·손님 반응 보고 문구를 줄일 기준",
              en: "Max text length and rule to shorten if visitors drop off",
            },
            why: {
              ko: "지난 할인 사례는 확인됐지만, 처음 보는 손님이 길게 느끼지 않는지 보고 줄일 기준은 아직 비어 있어요.",
              en: "Last sale's confusion backed the guide, though when to shorten the text if visitors drop off isn't set yet.",
            },
            readingA: {
              ko: "3단계 안내 시안을 그대로 올리고, 수정 기준은 나중에 반응을 본 뒤 생각해요.",
              en: "Publish the three-step guide as drafted and revisit only if issues come up later.",
            },
            readingB: {
              ko: "올리기 전에 문구를 줄이거나 접을 판단 기준부터 먼저 정해 둬요.",
              en: "Agree on the length limit or drop-off rule for shortening the guide before publishing.",
            },
            defaultCheckQuestion: {
              ko: "상단 3단계 안내가 길게 느껴질 때 줄이는 기준을 미리 정해 둘까요?",
              en: "Should we set a clear criterion for shortening the top guide if visitors leave early?",
            },
            evidenceTurnIds: ["turn-3", "turn-4"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "할인 쿠폰 팝업 노출 시점",
          en: "Coupon pop-up timing",
        },
        turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
        recordedAs: {
          ko: "첫 화면 쿠폰 클릭을 보기 위해 할인 쿠폰 팝업을 페이지 열자마자 띄우기로 함",
          en: "Set the coupon pop-up to appear right when visitors open the sale page",
        },
        openConditions: [
          {
            id: "critique-cond-2",
            origin: "undecided",
            label: {
              ko: "팝업을 바로 닫는 사람이 많을 때 시점을 미룰 기준",
              en: "Rule to delay the pop-up if visitors close it right away",
            },
            why: {
              ko: "열자마자 띄워 반응을 보기로 했지만, 손님들이 바로 닫을 때 언제 상품 둘러본 뒤로 옮길지는 아직 정해지지 않았어요.",
              en: "While starting right on page load, when to wait until after one item if visitors keep closing it isn't settled yet.",
            },
            readingA: {
              ko: "페이지 열자마자 쿠폰 팝업을 띄우고, 당분간 시점을 바꾸지 않아요.",
              en: "Keep the coupon pop-up on page load with no preset trigger to change it.",
            },
            readingB: {
              ko: "바로 닫는 비율이 일정 수준을 넘으면 상품 하나 본 뒤로 띄우는 시점을 옮겨요.",
              en: "Switch the pop-up to appear after one browsed item if immediate closes cross a threshold.",
            },
            defaultCheckQuestion: {
              ko: "팝업을 바로 닫는 비율이 높으면 언제 시점을 옮길지 기준을 정해 둘까요?",
              en: "What close-rate signal would trigger moving the coupon pop-up until after one item?",
            },
            evidenceTurnIds: ["turn-7", "turn-8"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "안내 문구와 이벤트 이미지 담당 분배",
          en: "Final wording and image editing ownership",
        },
        turnIds: ["turn-10", "turn-11", "turn-12", "turn-13", "turn-14"],
        recordedAs: {
          ko: "초안 전체를 먼저 작성해 공유하고 올리기 직전에 한 번 확인하기로 마침",
          en: "Locked the plan with one full draft pass followed by a quick check before publishing",
        },
        openConditions: [
          {
            id: "critique-cond-3",
            origin: "omitted-detail",
            label: {
              ko: "초안 공유 시점과 안내 문구·이미지 수정 범위",
              en: "Draft handoff timing and edit scope before publishing",
            },
            why: {
              ko: "초안을 먼저 공유하고 올리기 전에 확인하기로 했지만, 언제 넘겨서 어디까지 함께 고칠지는 아직 구체화되지 않았어요.",
              en: "When the draft gets handed off and how much wording or imagery can be edited isn't settled yet.",
            },
            readingA: {
              ko: "초안을 마친 뒤 올리기 직전에 오타 정도만 빠르게 확인하고 발행해요.",
              en: "Do a quick final typo check right before publishing the draft.",
            },
            readingB: {
              ko: "발행 전에 초안을 미리 넘겨 문구와 이미지를 충분히 다듬은 뒤 발행해요.",
              en: "Hand off the draft early enough to edit wording and images before publishing.",
            },
            defaultCheckQuestion: {
              ko: "초안은 언제 공유하고, 발행 전에 문구와 이미지를 어디까지 수정할 수 있나요?",
              en: "When will the draft be shared, and how much wording or imagery stays open to edit?",
            },
            evidenceTurnIds: ["turn-11", "turn-12"],
          },
        ],
      },
    ],
  },
  {
    id: "advisor-scope",
    title: {
      ko: "팀장님 아이디어로 커진 팀 워크숍",
      en: "When the manager's ideas grew the team offsite",
    },
    categoryLabel: {
      ko: "워크숍 준비 · 3명",
      en: "Offsite prep · 3 people",
    },
    durationLabel: {
      ko: "약 18분 (02:10–20:03)",
      en: "~18 min (02:10–20:03)",
    },
    contextLine: {
      ko: "다음 달 팀 워크숍을 3주 앞두고 저녁 행사 추가, 오후 토론 분량, 강당 예약 일정을 점검하는 자리예요.",
      en: "Reviewing extra evening activities, afternoon discussion time, and hall booking three weeks before the team offsite.",
    },
    decisionNeeded: {
      ko: "저녁 팀 퀴즈 추가 여부, 오후 토론 질문 유지 범위, 강당 예약 지연 시 대체 공간 기준",
      en: "Whether to add the evening quiz, how to pace group discussion, and a backup room if hall approval slips",
    },
    sceneSynopsis: [
      {
        ko: "워크숍 계획이 잘 잡힌 가운데 분위기를 띄울 저녁 퀴즈 아이디어가 올라와요.",
        en: "With the offsite plan set, an evening team quiz idea comes up to boost energy.",
      },
      {
        ko: "저녁 순서 추가와 오후 조별 토론, 3주 남은 준비 일정 사이의 균형을 다뤄요.",
        en: "The team balances the new quiz, full discussion questions, and a three-week prep clock.",
      },
      {
        ko: "금요일 일정표 초안과 강당 예약 변경 대기가 함께 논의돼요.",
        en: "Friday's updated schedule draft and a slow venue-hall change come up before close.",
      },
    ],
    attendees: [
      {
        koName: "박팀장",
        enName: "Manager Park",
        roleType: "lead",
        roleTag: { ko: "부서 팀장", en: "Department manager" },
        stake: {
          ko: "팀 워크숍 분위기와 전체 방향 총괄",
          en: "Owns team energy and overall offsite direction",
        },
        pressure: {
          ko: "3주 남은 워크숍을 활기차고 알차게 만들고 싶음",
          en: "Wants an engaging, lively offsite in three weeks",
        },
        seatHint: {
          ko: "좋은 아이디어를 보태는 사이 아래에서는 거절하기 어려운 할 일로 굳어지기 쉬워요.",
          en: "Shows how casual ideas can harden into fixed extra work under hierarchy.",
        },
      },
      {
        koName: "성민",
        enName: "Sungmin",
        roleType: "practitioner",
        roleTag: { ko: "선임 담당자", en: "Senior coordinator" },
        stake: {
          ko: "작년 퀴즈 자료 지원과 워크숍 분위기 조언",
          en: "Supports quiz slide reuse and discussion flow ideas",
        },
        pressure: {
          ko: "작년 자료가 있어 준비 부담이 작다고 판단함",
          en: "Believes reusing last year's quiz slides makes adding it easy",
        },
        seatHint: {
          ko: "해결책을 빨리 보태지만 실제 준비하는 사람의 시간 한계 이야기는 넘기기 쉬워요.",
          en: "Jumps in with slides while glossing over lodging, meals, and run-time pressure.",
        },
      },
      {
        koName: "서연",
        enName: "Seoyeon",
        roleType: "practitioner",
        roleTag: { ko: "워크숍 담당자", en: "Offsite coordinator" },
        stake: {
          ko: "숙소·식사 예약, 일정표 정리, 강당 변경 실무 담당",
          en: "Owns lodging, meals, schedule drafts, and venue-hall bookings",
        },
        pressure: {
          ko: "3주 마감 안에 예약·일정·인쇄·대관 변경을 혼자 소화해야 함",
          en: "Carrying bookings, printouts, and venue changes inside three weeks",
        },
        seatHint: {
          ko: "현실 한계를 여러 번 짚지만 윗사람 앞에서 공손한 답으로 닫는 자리를 보게 돼요.",
          en: "Flags concrete bottlenecks, then closes politely under senior momentum.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "저녁 팀 퀴즈 추가와 준비 일정",
          en: "Evening team quiz and prep schedule",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5"],
        recordedAs: {
          ko: "작년 자료를 활용해 워크숍 일정에 저녁 팀 퀴즈 게임을 추가하기로 함",
          en: "Agreed to add an evening team quiz game using last year's slides",
        },
        openConditions: [
          {
            id: "advisor-cond-1",
            origin: "undecided",
            label: {
              ko: "퀴즈 준비 분담 범위와 기존 일정 중 줄일 순서",
              en: "Quiz prep ownership and what to trim from existing schedule",
            },
            why: {
              ko: "작년 자료 재사용은 확인됐지만, 누가 어디까지 맡고 숙소·식사 외에 무엇을 줄일지는 아직 정해지지 않았어요.",
              en: "Reusing slides is covered, though who runs prep and which current item gets trimmed isn't worked out yet.",
            },
            readingA: {
              ko: "기존 준비 항목을 모두 유지한 채 저녁 퀴즈 준비까지 그대로 덧붙여요.",
              en: "Add the evening quiz on top of the full existing prep workload as-is.",
            },
            readingB: {
              ko: "저녁 퀴즈를 넣는 대신 기존 일정에서 줄이거나 나눠 맡을 범위를 먼저 정해요.",
              en: "Agree on prep ownership and what to trim from the schedule to fit the quiz.",
            },
            defaultCheckQuestion: {
              ko: "저녁 퀴즈 준비는 어디까지 나눠 맡고, 기존 일정에서 줄일 항목이 있나요?",
              en: "How will quiz prep be split, and should anything be trimmed from the current plan?",
            },
            evidenceTurnIds: ["turn-2", "turn-3"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "오후 조별 토론 질문과 주간 준비표",
          en: "Afternoon group discussion and weekly checklist",
        },
        turnIds: [
          "turn-6",
          "turn-7",
          "turn-8",
          "turn-9",
          "turn-10",
          "turn-11",
          "turn-12",
        ],
        recordedAs: {
          ko: "조별 토론 질문은 모두 유지하고 진행만 알차게 잡아 금요일에 일정표 초안을 공유하기로 함",
          en: "Kept all group discussion questions and set Friday for the updated schedule draft",
        },
        openConditions: [
          {
            id: "advisor-cond-2",
            origin: "undecided",
            label: {
              ko: "시간이 넘칠 때 건너뛸 질문 우선순위와 진행 한도",
              en: "Which questions to skip if afternoon discussion runs over",
            },
            why: {
              ko: "질문을 모두 살리기로 했지만, 시간이 밀릴 때 어느 순서부터 줄일지는 아직 정해지지 않았어요.",
              en: "Which questions can be skipped first if the schedule runs late isn't pinned down yet.",
            },
            readingA: {
              ko: "시간이 빠듯해도 모든 조별 토론 질문을 끝까지 순서대로 다 진행해요.",
              en: "Run every group discussion question in full even if the afternoon runs tight.",
            },
            readingB: {
              ko: "오후 일정이 밀릴 때 건너뛸 선택 질문 우선순위를 미리 정해 둬요.",
              en: "Mark lower-priority questions to skip first if the afternoon runs over.",
            },
            defaultCheckQuestion: {
              ko: "오후 조별 토론이 예상보다 길어지면 건너뛸 질문 우선순위를 정해 둘까요?",
              en: "If afternoon discussion runs long, which questions should we skip first?",
            },
            evidenceTurnIds: ["turn-6", "turn-8", "turn-9"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "워크숍 전체 일정과 강당 예약 변경",
          en: "Offsite schedule and hall booking update",
        },
        turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-17"],
        recordedAs: {
          ko: "다음 달 워크숍 일정을 정리하고 강당 예약 변경은 대관 담당자에게 직접 전화해 확인하기로 마침",
          en: "Locked the offsite plan and noted calling the venue office directly about the hall change",
        },
        openConditions: [
          {
            id: "advisor-cond-3",
            origin: "omitted-detail",
            label: {
              ko: "강당 변경이 늦어질 때 쓸 대체 공간과 마감 기준일",
              en: "Backup room and cutoff date if hall approval slips",
            },
            why: {
              ko: "직접 전화해 보기로 했지만, 예약 변경이 늦어질 때 언제 어떤 대체 공간으로 돌릴지는 아직 비어 있어요.",
              en: "If the venue change doesn't clear in time, what backup room and date apply isn't set yet.",
            },
            readingA: {
              ko: "직접 전화하면 확정될 거라 보고 별도 대체 공간 없이 일정표를 공유해요.",
              en: "Share the updated schedule assuming the phone call secures the hall in time.",
            },
            readingB: {
              ko: "회신 마감일과 그때까지 답이 없을 때 쓸 대체 공간을 미리 적어 둬요.",
              en: "Set a confirmation deadline and backup room before finalizing the schedule.",
            },
            defaultCheckQuestion: {
              ko: "강당 변경 회신이 며칠 안에 안 오면 어떤 대체 공간으로 돌릴까요?",
              en: "By what date do we need hall confirmation, and what backup room will we use if it slips?",
            },
            evidenceTurnIds: ["turn-15", "turn-16"],
          },
        ],
      },
    ],
  },
  {
    id: "incident-retro",
    title: {
      ko: "배송 지연 뒤 서로 탓하다 끝난 점검",
      en: "A late-delivery review that turned into blame",
    },
    categoryLabel: {
      ko: "문제 점검 · 4명",
      en: "Issue review · 4 people",
    },
    durationLabel: {
      ko: "약 16분 (03:05–18:50)",
      en: "~16 min (03:05–18:50)",
    },
    contextLine: {
      ko: "어제 오후 주문 40건이 하루 늦게 나간 원인과 재발 방지 방법을 정리하는 자리예요.",
      en: "Reviewing why 40 afternoon orders shipped a day late and locking simple prevention steps.",
    },
    decisionNeeded: {
      ko: "배송 지연 원인 정리, 당장 바꿀 주문 마감 안내와 대량 주문 알림·창고 확인 일정",
      en: "Core late-delivery causes, immediate deadline notice update, and bulk-order alert plus warehouse checks",
    },
    sceneSynopsis: [
      {
        ko: "마감 직전 대량 주문, 1시 30분 조기 마감, 창고 박스·수거 시간이 함께 얽혀 있어요.",
        en: "The review touches a last-minute bulk batch, early label closing at 1:30 PM, and box stock/pickup times.",
      },
      {
        ko: "주문 마감 변경 안내를 바로 올릴지, 대량 주문 알림도 함께 잡을지 논의해요.",
        en: "The team weighs posting the earlier deadline notice now vs. adding a bulk-order alert alongside it.",
      },
      {
        ko: "창고 쪽 추가 확인 사항과 점검 마무리 확인으로 이어져요.",
        en: "Warehouse follow-up items and closing checks round out the session.",
      },
    ],
    attendees: [
      {
        koName: "현석",
        enName: "Hyunseok",
        roleType: "lead",
        roleTag: { ko: "운영 매니저", en: "Operations manager" },
        stake: {
          ko: "배송 지연 경위 정리와 재발 방지 할 일 마감 담당",
          en: "Owns timeline wrap-up and tracking prevention tasks",
        },
        pressure: {
          ko: "회의 시간 안에 원인 문서화와 할 일 분배를 마쳐야 함",
          en: "Needs documented causes and follow-up owners before close",
        },
        seatHint: {
          ko: "빠르게 할 일을 정리하지만 형식적인 마지막 확인 뒤 침묵을 동의로 읽기 쉬워요.",
          en: "Wraps up tasks briskly and may take a polite final reply as all clear.",
        },
      },
      {
        koName: "진우",
        enName: "Jinwoo",
        roleType: "lead",
        roleTag: { ko: "물류 담당", en: "Shipping lead" },
        stake: {
          ko: "송장 출력 마감과 이번 주 배송 일정 방어 담당",
          en: "Owns label printing cutoffs and this week's shipping schedule",
        },
        pressure: {
          ko: "배송 지연 압박 속에서 당장 주문 마감 시간부터 앞당겨야 함",
          en: "Focused on stopping late batches fast without pushing other shipments",
        },
        seatHint: {
          ko: "급한 조치에 집중하다 지난주 안내 이야기를 꺼내 다른 시선을 닫는 장면을 보게 돼요.",
          en: "Pushes the urgent fix fast while older complaints narrow the room.",
        },
      },
      {
        koName: "다은",
        enName: "Daeun",
        roleType: "practitioner",
        roleTag: { ko: "주문 담당", en: "Orders lead" },
        stake: {
          ko: "주문 마감 공지와 대량 주문 미리 알림 연계 담당",
          en: "Owns order cutoff announcements and bulk-order heads-ups",
        },
        pressure: {
          ko: "물류 쪽 조기 마감 상황에서 주문 팀 탓만 부각되는 흐름을 방어해야 함",
          en: "Defending the agreed 2 PM rule while asking for bulk-order alerts",
        },
        seatHint: {
          ko: "초반 공방 뒤에 핵심 알림 제안이 다음 달로 밀리자 짧게 접고 나오는 흐름을 보게 돼요.",
          en: "Folds quietly once bulk-order alerts move to next month after early tension.",
        },
      },
      {
        koName: "보람",
        enName: "Boram",
        roleType: "practitioner",
        roleTag: { ko: "창고 담당", en: "Warehouse coordinator" },
        stake: {
          ko: "포장 박스 재고와 택배 기사 수거 시간 담당",
          en: "Owns packing box stock and courier pickup windows",
        },
        pressure: {
          ko: "두 팀 공방 사이에서 창고 원인을 꺼내려다 흐름이 끊김",
          en: "Trying to flag box stock and pickup timing amid team blame",
        },
        seatHint: {
          ko: "말이 끊긴 뒤 끝내 마지막 질문에서도 창고 확인을 다시 꺼내지 못하게 돼요.",
          en: "Holds back from reopening warehouse checks even when asked at the end.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "오후 배송 지연 경위와 원인 범위",
          en: "Late-delivery timeline and causes",
        },
        turnIds: [
          "turn-1",
          "turn-2",
          "turn-3",
          "turn-4",
          "turn-5",
          "turn-6",
          "turn-7",
          "turn-8",
        ],
        recordedAs: {
          ko: "주문 마감 시간을 먼저 앞당기기로 하고 양측 시간 기록을 공유 문서에 남기기로 함",
          en: "Prioritized moving up the order cutoff and noted attaching timestamps to the review notes",
        },
        openConditions: [
          {
            id: "incident-cond-1",
            origin: "undecided",
            label: {
              ko: "창고 박스 재고·택배 수거 시간 공동 확인 시점",
              en: "When to check packing box stock and courier pickup time",
            },
            why: {
              ko: "주문 마감 앞당기기는 정해졌지만, 조기 마감 배경과 창고 박스·수거 시간을 언제 함께 볼지는 아직 비어 있어요.",
              en: "When box stock and courier pickup timing will be checked alongside early closing isn't decided yet.",
            },
            readingA: {
              ko: "주문 마감 시간부터 먼저 앞당기고, 창고 박스·수거 시간은 따로 다루지 않아요.",
              en: "Move up the order cutoff first without reviewing box stock or courier pickup timing.",
            },
            readingB: {
              ko: "마감 시간을 바꾸기 전에 창고 박스 재고와 택배 수거 시간 기록부터 같이 확인해요.",
              en: "Check packing box stock and courier pickup timing together before changing the cutoff.",
            },
            defaultCheckQuestion: {
              ko: "마감 시간을 바꾸기 전에 창고 박스 재고와 택배 수거 시간도 함께 확인할까요?",
              en: "Should we check packing box stock and courier pickup timing before changing the cutoff?",
            },
            evidenceTurnIds: ["turn-3", "turn-5", "turn-6"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "주문 마감 안내 변경과 대량 주문 알림",
          en: "Order deadline update and bulk-order alert",
        },
        turnIds: ["turn-9", "turn-10", "turn-11", "turn-12", "turn-13"],
        recordedAs: {
          ko: "주문 마감 변경 안내를 오늘 먼저 올리고 대량 주문 알림은 다음 달 계획에 넣기로 함",
          en: "Scheduled the earlier cutoff notice today and moved the bulk-order alert to next month's list",
        },
        openConditions: [
          {
            id: "incident-cond-2",
            origin: "deferred-or-unadopted",
            label: {
              ko: "마감 변경과 함께 간단한 대량 주문 알림을 이번 주에 넣을지 여부",
              en: "Whether a simple bulk-order alert starts this week alongside the notice",
            },
            why: {
              ko: "대량 주문 알림이 제안됐으나 다음 달로 미뤄져, 이번 주에 임시 알림을 둘지 마감 변경만 먼저 올릴지 확인이 필요해요.",
              en: "Bulk-order alerts were proposed then pushed to next month, leaving whether to add a temporary heads-up this week unconfirmed.",
            },
            readingA: {
              ko: "이번 주에는 변경된 마감 안내만 올리고, 대량 주문 알림은 다음 달까지 기다려요.",
              en: "Post only the earlier cutoff notice now and wait until next month for any bulk-order alert.",
            },
            readingB: {
              ko: "정식 알림 전이라도 이번 주 대량 주문만 미리 알리는 간단한 규칙을 같이 올려요.",
              en: "Pair the cutoff notice with a lightweight temporary heads-up for bulk orders this week.",
            },
            defaultCheckQuestion: {
              ko: "대량 주문 알림은 다음 달로 두되, 이번 주 대량 주문만 미리 알릴 임시 방법이 필요할까요?",
              en: "While full alerts wait until next month, do we need a simple heads-up rule for bulk orders this week?",
            },
            evidenceTurnIds: ["turn-10", "turn-11", "turn-12"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "창고 확인 사항과 점검 마무리",
          en: "Warehouse check items and review wrap-up",
        },
        turnIds: ["turn-14", "turn-15", "turn-16", "turn-17"],
        recordedAs: {
          ko: "바뀐 마감 안내가 올라가면 공유하기로 정리하고 추가 창고 안건 없이 점검을 마침",
          en: "Closed the review to ping the team once the notice posts, with no extra warehouse items logged",
        },
        openConditions: [
          {
            id: "incident-cond-3",
            origin: "omitted-detail",
            label: {
              ko: "말이 끊긴 창고 박스·택배 수거 시간 별도 확인 일정",
              en: "Follow-up check on packing box stock and courier pickup time",
            },
            why: {
              ko: "초반에 꺼내려던 박스 재고와 택배 수거 시간을 언제 따로 챙길지가 아직 할 일에 없어요.",
              en: "The cut-off box stock and pickup concern still isn't tracked as a follow-up check.",
            },
            readingA: {
              ko: "추가 창고 확인 없이 바뀐 마감 안내 공유만으로 점검을 마쳐요.",
              en: "Close the review once the cutoff notice goes out, with no separate warehouse check.",
            },
            readingB: {
              ko: "바뀐 마감 안내를 적용하기 전에 창고 쪽 수거 시간과 박스 재고 이상 없음을 한 번 더 확인해요.",
              en: "Confirm warehouse pickup timing and box stock before rolling out the updated cutoff.",
            },
            defaultCheckQuestion: {
              ko: "바뀐 마감 안내를 적용하기 전에 창고 수거 시간과 박스 재고도 한 번 더 확인할까요?",
              en: "Should we do a quick follow-up check on warehouse pickup timing and box stock before rollout?",
            },
            evidenceTurnIds: ["turn-5", "turn-14", "turn-15"],
          },
        ],
      },
    ],
  },
];

const PRESET_META_MAP: Record<string, PresetMetaSpec> = Object.fromEntries(
  PRESET_META_SPECS.map((spec) => [spec.id, spec]),
);

export function resolveEffectivePresetId(
  _presetId: string,
  parsedTranscript: ParsedTranscript,
): string {
  void _presetId;
  return matchExactPresetId(parsedTranscript.turns) ?? "custom";
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isSameSpeakerName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

const KO_HONORIFIC_PAT = "(?:교수님|선생님|팀장님|박사님|님|씨)";
const KO_PARTICLE_PAT =
  "(?:에게서|한테서|에게는|한테는|에게도|한테도|에게|한테|에서|이랑|랑|하고|과|와|께서|께|조차|마저|만은|만|도|은|는|이|가|을|를|의|로|으로)";

function buildSpeakerMatchRegex(
  speaker: string,
  options: { consumeParticles: boolean; global: boolean },
): RegExp | null {
  const sp = speaker.trim();
  if (!sp) return null;
  const escaped = escapeRegExp(sp);

  if (/[\uAC00-\uD7A3]/.test(sp)) {
    const isCommonDemonstrative = sp === "이" || sp === "그" || sp === "저";
    if (sp.length === 1 && isCommonDemonstrative) {
      const demoParticles = "(?:에게는|한테는|에게도|한테도|에게|한테|께서|께|가|는|도|랑|와)";
      const tail = options.consumeParticles
        ? `(?:\\s*${KO_HONORIFIC_PAT}(?:${KO_PARTICLE_PAT})?|${demoParticles})`
        : `(?:\\s*${KO_HONORIFIC_PAT}(?=(?:${KO_PARTICLE_PAT})?(?![\\uAC00-\\uD7A3]))|(?=${demoParticles}(?![\\uAC00-\\uD7A3])))`;
      return new RegExp(
        `(?<![\\uAC00-\\uD7A3])${escaped}${tail}(?![\\uAC00-\\uD7A3])`,
        options.global ? "g" : "",
      );
    }
    if (options.consumeParticles) {
      const rightGuard = sp.length === 1 ? "(?![\\uAC00-\\uD7A3])" : "";
      return new RegExp(
        `(?<![\\uAC00-\\uD7A3])${escaped}(?:\\s*${KO_HONORIFIC_PAT})?(?:${KO_PARTICLE_PAT})?${rightGuard}`,
        options.global ? "g" : "",
      );
    }
    const rightGuard =
      sp.length === 1
        ? `(?=(?:${KO_PARTICLE_PAT})?(?![\\uAC00-\\uD7A3]))`
        : "";
    return new RegExp(
      `(?<![\\uAC00-\\uD7A3])${escaped}(?:\\s*${KO_HONORIFIC_PAT})?${rightGuard}`,
      options.global ? "g" : "",
    );
  }

  const leftGuard =
    sp.length === 1
      ? "(?<!(?:Option|Plan|Track|Participant)\\s)(?<![A-Za-z0-9_])"
      : /^\w/.test(sp)
        ? "(?<![A-Za-z0-9_])"
        : "(?:^|(?<=\\s|[(\"'“‘\\[,]))";
  const rightTail = options.consumeParticles
    ? "(?:(?:'s|’s)(?![A-Za-z0-9_])|(?:\\s*(?:님|씨))?(?:에게|한테|에서|이랑|랑|하고|과|와|이|가|은|는|을|를|의)?(?![A-Za-z0-9_\\uAC00-\\uD7A3]))"
    : /\w$/.test(sp)
      ? "(?:(?:'s|’s)(?![A-Za-z0-9_])|(?![A-Za-z0-9_]))"
      : "(?=$|\\s|[.,!?:;)\\]\"'”’])";
  const planKoGuard = sp.length === 1 ? "(?!\\s*안)" : "";

  if (sp.length === 1 && /^a$/i.test(sp)) {
    return new RegExp(
      `${leftGuard}A${rightTail}${planKoGuard}`,
      options.global ? "g" : "",
    );
  }
  if (sp.length === 1 && /^i$/i.test(sp)) {
    const iGuard =
      "(?!\\s+(?:want|would|will|think|can|could|need|am|have|had|should|just|also)\\b|'(?:d|m|ll|ve)\\b|’(?!s\\b)(?:d|m|ll|ve)\\b)";
    return new RegExp(
      `${leftGuard}I${iGuard}${rightTail}${planKoGuard}`,
      options.global ? "g" : "",
    );
  }
  return new RegExp(
    `${leftGuard}${escaped}${rightTail}${planKoGuard}`,
    options.global ? "gi" : "i",
  );
}

function containsSpeakerName(text: string, speaker: string): boolean {
  const re = buildSpeakerMatchRegex(speaker, {
    consumeParticles: false,
    global: false,
  });
  return re ? re.test(text) : false;
}

function scrubUnsafeRepairText(
  text: string,
  allSpeakerNames: string[],
  lang: "en" | "ko",
): string {
  let clean = text;
  const ko = lang === "ko";
  const placeholder = ko ? "담당자" : "the owner";
  const sortedSpeakers = [...allSpeakerNames]
    .map((s) => s.trim())
    .filter((s) => s.length >= 1)
    .sort((a, b) => b.length - a.length);

  for (const sp of sortedSpeakers) {
    const re = buildSpeakerMatchRegex(sp, {
      consumeParticles: false,
      global: true,
    });
    if (re) {
      clean = clean.replace(re, placeholder);
    }
  }

  clean = clean
    .replace(new RegExp(THEORY_LEAK_RE.source, "g"), "")
    .replace(new RegExp(EMOJI_LEAK_RE.source, "gu"), "");

  // Scrub accidental headcount/ratio patterns while preserving timestamps
  const preservedTs: string[] = [];
  clean = clean.replace(TIMESTAMP_PATTERN, (match) => {
    const token = `__TS_${preservedTs.length}__`;
    preservedTs.push(match);
    return token;
  });
  clean = clean.replace(new RegExp(HEADCOUNT_LEAK_RE.source, "gi"), ko ? "일부" : "some");
  clean = clean.replace(/__TS_(\d+)__/g, (_, idxStr) => preservedTs[Number(idxStr)] ?? "");

  return clean.replace(/\s+/g, " ").trim();
}

function uniqueSpeakersInOrder(turns: TranscriptTurn[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of turns) {
    if (!seen.has(t.speaker)) {
      seen.add(t.speaker);
      out.push(t.speaker);
    }
  }
  return out;
}

function formatTsRange(start: string, end: string): string {
  if (!start && !end) return "";
  if (!end || start === end) return start;
  return `${start}–${end}`;
}

function resolveTurnTimestamps(
  turnIds: string[],
  turnsById: Map<string, TranscriptTurn>,
): { evidenceTurnIds: string[]; timestamps: string[] } {
  const validIds: string[] = [];
  const timestamps: string[] = [];
  const seenTs = new Set<string>();
  for (const tid of turnIds) {
    const t = turnsById.get(tid);
    if (!t) continue;
    validIds.push(t.id);
    if (t.timestamp && !seenTs.has(t.timestamp)) {
      seenTs.add(t.timestamp);
      timestamps.push(t.timestamp);
    }
  }
  return { evidenceTurnIds: validIds, timestamps };
}

const PRESET_SHORT_DURATION: Record<string, LocalizedText> = {
  "pilot-direction": { ko: "약 25분", en: "~25m" },
  "design-critique": { ko: "약 16분", en: "~16m" },
  "advisor-scope": { ko: "약 18분", en: "~18m" },
  "incident-retro": { ko: "약 16분", en: "~16m" },
};

const PRESET_HOOK_MAP: Record<string, LocalizedText> = {
  "pilot-direction": {
    ko: "팀장은 사내 라운지로 닫았고, 담당자는 좌석·마이크 확인을 걱정했다.",
    en: "Lead locked the office lounge; ops worried seats and mics went unchecked.",
  },
  "design-critique": {
    ko: "안내는 그대로 닫혔고, 디자이너는 손님 부담 우려를 삼켰다.",
    en: "Sale page locked as-is; designer held back worries about pushy pop-ups.",
  },
  "advisor-scope": {
    ko: "팀장은 저녁 퀴즈를 더했고, 담당자는 일정·강당 예약을 걱정했다.",
    en: "Manager added an evening quiz; coordinator worried about schedule and venue.",
  },
  "incident-retro": {
    ko: "물류는 마감 변경으로 닫았고, 창고의 박스·수거 확인은 끊겼다.",
    en: "Shipping closed on earlier cutoff; warehouse box and pickup check got cut off.",
  },
};

export function getPresetHook(presetId: string, lang: "en" | "ko"): string {
  const matched = PRESET_HOOK_MAP[presetId];
  if (matched) return matched[lang];
  return lang === "ko"
    ? "겉보기 요약 뒤에 남은 실행 조건을 원문 발언과 나란히 짚어요."
    : "Compare surface minutes with open checks beside verbatim quotes.";
}

function deriveCustomShortDuration(
  turns: TranscriptTurn[],
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  if (turns.length === 0) return ko ? "새 회의" : "New";
  const firstSec = turns[0]?.seconds ?? null;
  const lastSec = turns[turns.length - 1]?.seconds ?? null;
  if (firstSec !== null && lastSec !== null && lastSec >= firstSec) {
    const mins = Math.round((lastSec - firstSec) / 60);
    if (mins >= 1) {
      return ko ? `약 ${mins}분` : `~${mins}m`;
    }
  }
  return ko ? `${turns.length}개 발언` : `${turns.length} turns`;
}

export function buildMeetingBrief(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  meetingGoal?: string;
  decisionNeeded?: string;
  lang: "en" | "ko";
}): MeetingBrief {
  const { presetId, parsedTranscript, meetingGoal, decisionNeeded, lang } = params;
  const ko = lang === "ko";
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const spec = PRESET_META_MAP[effectivePresetId];
  const presetObj = TRANSCRIPT_PRESETS.find((p) => p.id === effectivePresetId);

  if (spec && presetObj) {
    const defaultGoal = ko ? presetObj.meetingGoalKo : presetObj.meetingGoalEn;
    return {
      presetId: spec.id,
      title: spec.title[lang],
      categoryLabel: spec.categoryLabel[lang],
      durationLabel: spec.durationLabel[lang],
      shortDurationLabel:
        PRESET_SHORT_DURATION[spec.id]?.[lang] ?? spec.durationLabel[lang],
      hookLine: getPresetHook(spec.id, lang),
      contextLine: spec.contextLine[lang],
      goal: meetingGoal?.trim() || defaultGoal,
      decisionNeeded: decisionNeeded?.trim() || spec.decisionNeeded[lang],
      sceneSynopsis: spec.sceneSynopsis.map((item) => item[lang]),
    };
  }

  const turns = parsedTranscript.turns;
  const speakerCount = parsedTranscript.speakers.length;
  const firstTs = turns[0]?.timestamp ?? "00:00";
  const lastTs = turns[turns.length - 1]?.timestamp ?? firstTs;
  const tsSpan = formatTsRange(firstTs, lastTs);

  return {
    presetId: effectivePresetId,
    title: ko ? "회의 결정 및 실행 조건 점검" : "Meeting decisions and open checks",
    categoryLabel:
      speakerCount > 0
        ? ko
          ? `참석자 ${speakerCount}명`
          : `${speakerCount} participants`
        : ko
          ? "직접 입력"
          : "Custom transcript",
    durationLabel:
      turns.length > 0
        ? ko
          ? `${tsSpan} · ${turns.length}개 발언`
          : `${tsSpan} · ${turns.length} remarks`
        : ko
          ? "대화 없음"
          : "No remarks yet",
    shortDurationLabel: deriveCustomShortDuration(turns, lang),
    hookLine: getPresetHook("custom", lang),
    contextLine:
      turns.length > 0
        ? ko
          ? `참석자 ${speakerCount}명의 대화 기록을 흐름대로 정리했어요.`
          : `Structured from ${speakerCount} participants' remarks across ${tsSpan}.`
        : ko
          ? "회의록을 불러오면 결정 문장과 남은 조건을 나란히 정리해 드려요."
          : "Load a transcript to compare recorded decisions with open execution conditions.",
    goal:
      meetingGoal?.trim() ||
      (ko
        ? "대화에서 정해진 방향과 확인이 필요한 조건 정리"
        : "Review recorded decisions and open execution conditions"),
    decisionNeeded:
      decisionNeeded?.trim() ||
      (ko
        ? "이야기된 안건 중 아직 기준·담당·시점이 비어 있는 항목 확인"
        : "Which discussed items still lack clear criteria, owner, or timing"),
    sceneSynopsis: ko
      ? [
          turns.length > 0
            ? `${tsSpan} 구간 동안 ${speakerCount}명의 발언이 이어졌어요.`
            : "회의록을 입력하면 시간 흐름에 따라 안건 구간을 나눠요.",
          "먼저 내 기억을 표시한 뒤, 겉보기 요약과 남은 조건을 나란히 대조합니다.",
          "확인이 필요한 조건은 회의록 보완 패치와 후속 메시지로 바로 정리할 수 있어요.",
        ]
      : [
          turns.length > 0
            ? `${speakerCount} participants spoke across ${tsSpan}.`
            : "Add a transcript to split the conversation into neutral topic chapters.",
          "Record your memory first, then compare apparent summary lines with open conditions.",
          "Turn any open checks into a minutes patch and send-ready follow-up drafts.",
        ],
  };
}

export function getAttendeeProfiles(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  customAttendeeRoles?: Record<string, CustomAttendeeRoleInput>;
  lang: "en" | "ko";
}): AttendeeProfile[] {
  const { presetId, parsedTranscript, customAttendeeRoles, lang } = params;
  const ko = lang === "ko";
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const spec = PRESET_META_MAP[effectivePresetId];
  const speakers = parsedTranscript.speakers;

  if (speakers.length === 0) return [];

  // Identify most-active speaker in case parsedTranscript.speakers is unsorted
  let topSpeakerName = speakers[0].name;
  let topTurns = speakers[0].turnCount;
  let topChars = speakers[0].charCount;
  for (const sp of speakers) {
    if (
      sp.turnCount > topTurns ||
      (sp.turnCount === topTurns && sp.charCount > topChars)
    ) {
      topSpeakerName = sp.name;
      topTurns = sp.turnCount;
      topChars = sp.charCount;
    }
  }

  const findCustomOverride = (name: string): CustomAttendeeRoleInput | undefined => {
    if (!customAttendeeRoles) return undefined;
    if (customAttendeeRoles[name]) return customAttendeeRoles[name];
    const matchedKey = Object.keys(customAttendeeRoles).find((k) =>
      isSameSpeakerName(k, name),
    );
    return matchedKey ? customAttendeeRoles[matchedKey] : undefined;
  };

  return speakers.map((sp) => {
    const custom = findCustomOverride(sp.name);
    const hasCustomTag = Boolean(custom?.roleTag && custom.roleTag.trim());
    const hasCustomStake = Boolean(custom?.stake && custom.stake.trim());
    const hasCustomRoleType = Boolean(custom?.roleType);
    const hasAnyCustom = hasCustomTag || hasCustomStake || hasCustomRoleType;

    const presetAttendee = spec?.attendees.find(
      (a) =>
        isSameSpeakerName(a.koName, sp.name) ||
        isSameSpeakerName(a.enName, sp.name),
    );

    if (presetAttendee) {
      return {
        name: sp.name,
        roleTag: hasCustomTag
          ? custom!.roleTag.trim()
          : presetAttendee.roleTag[lang],
        roleType: custom?.roleType ?? presetAttendee.roleType,
        stake: hasCustomStake
          ? custom!.stake.trim()
          : presetAttendee.stake[lang],
        pressure: presetAttendee.pressure[lang],
        seatHint: presetAttendee.seatHint[lang],
        isSuggested: false,
      };
    }

    const isLeadCandidate = isSameSpeakerName(sp.name, topSpeakerName);
    const defaultRoleType: RoleKind = isLeadCandidate ? "lead" : "practitioner";
    const defaultRoleTag = isLeadCandidate
      ? ko
        ? "진행 · 리드(제안)"
        : "Lead (suggested)"
      : ko
        ? "참석자"
        : "Attendee";
    const defaultStake = isLeadCandidate
      ? ko
        ? "대화 흐름과 안건 마무리를 이끄는 역할"
        : "Guiding discussion flow and wrap-up"
      : ko
        ? "맡은 실무 기준으로 일정과 조건을 살피는 역할"
        : "Checking practical constraints and criteria";
    const defaultHint = isLeadCandidate
      ? ko
        ? "발언 비중을 기준으로 리드 역할을 제안했어요. 필요하면 직접 수정해 주세요."
        : "Suggested as lead from speaking turns; adjust if needed."
      : ko
        ? "대화 흐름에 참여하는 실무 역할로 표시했어요. 필요하면 역할을 수정해 주세요."
        : "Listed as an attendee; add a specific role if helpful.";

    return {
      name: sp.name,
      roleTag: hasCustomTag ? custom!.roleTag.trim() : defaultRoleTag,
      roleType: custom?.roleType ?? defaultRoleType,
      stake: hasCustomStake ? custom!.stake.trim() : defaultStake,
      seatHint: defaultHint,
      isSuggested: !hasAnyCustom,
    };
  });
}

export function getPresetBriefBundle(
  presetId: string,
  lang: "en" | "ko",
): PresetBriefBundle {
  const resolvedId = PRESET_META_MAP[presetId]
    ? presetId
    : TRANSCRIPT_PRESETS[0].id;
  const presetObj =
    TRANSCRIPT_PRESETS.find((p) => p.id === resolvedId) ?? TRANSCRIPT_PRESETS[0];
  const rawTranscript =
    lang === "ko" ? presetObj.transcriptKo : presetObj.transcriptEn;
  const parsed = parseTranscript(rawTranscript);
  const brief = buildMeetingBrief({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });
  const attendees = getAttendeeProfiles({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });
  const defaultFocus =
    lang === "ko" ? presetObj.defaultFocusKo : presetObj.defaultFocusEn;

  return {
    presetId: resolvedId,
    brief,
    attendees,
    defaultFocus,
    sampleTurns: parsed.turns,
  };
}

function buildStructuralCustomTopicTitle(
  order: number,
  lang: "en" | "ko",
): string {
  return lang === "ko" ? `논의 구간 ${order}` : `Discussion part ${order}`;
}

function splitTurnsDeterministically(
  turns: TranscriptTurn[],
): Array<{ startIdx: number; endIdx: number }> {
  const n = turns.length;
  if (n === 0) return [];
  if (n <= 2) return [{ startIdx: 0, endIdx: n - 1 }];

  if (n <= 5) {
    let bestGapIdx = -1;
    let bestGap = -1;
    for (let i = 1; i < n; i += 1) {
      const gap = turns[i].gapFromPrevSec ?? 0;
      if (gap >= 60 && gap > bestGap) {
        bestGap = gap;
        bestGapIdx = i;
      }
    }
    if (bestGapIdx > 0 && bestGapIdx < n) {
      return [
        { startIdx: 0, endIdx: bestGapIdx - 1 },
        { startIdx: bestGapIdx, endIdx: n - 1 },
      ];
    }
    if (n >= 4) {
      const mid = Math.floor(n / 2);
      return [
        { startIdx: 0, endIdx: mid - 1 },
        { startIdx: mid, endIdx: n - 1 },
      ];
    }
    return [{ startIdx: 0, endIdx: n - 1 }];
  }

  // n >= 6: check computeCadencePhases first if it yields 3 or 4 clean chapters
  const phases = computeCadencePhases(turns);
  if (phases.length >= 3 && phases.length <= 4) {
    return phases.map((p) => ({ startIdx: p.startIdx, endIdx: p.endIdx }));
  }

  // Collect strong >= 60s time boundaries keeping >= 2 turns per segment
  const gapCandidates: Array<{ idx: number; gap: number }> = [];
  for (let i = 2; i <= n - 2; i += 1) {
    const gap = turns[i].gapFromPrevSec;
    if (gap !== null && gap >= 60) {
      gapCandidates.push({ idx: i, gap });
    }
  }
  gapCandidates.sort((a, b) => b.gap - a.gap || a.idx - b.idx);

  const selectedBoundaries: number[] = [];
  for (const cand of gapCandidates) {
    if (selectedBoundaries.length >= 3) break;
    const okSpacing = selectedBoundaries.every(
      (b) => Math.abs(b - cand.idx) >= 2,
    );
    if (okSpacing) {
      selectedBoundaries.push(cand.idx);
    }
  }
  selectedBoundaries.sort((a, b) => a - b);

  const ranges: Array<{ startIdx: number; endIdx: number }> = [];
  let cursor = 0;
  for (const b of selectedBoundaries) {
    ranges.push({ startIdx: cursor, endIdx: b - 1 });
    cursor = b;
  }
  ranges.push({ startIdx: cursor, endIdx: n - 1 });

  const targetCount = n >= 16 ? 4 : 3;
  while (ranges.length < targetCount) {
    let longestIdx = -1;
    let longestLen = 0;
    for (let i = 0; i < ranges.length; i += 1) {
      const len = ranges[i].endIdx - ranges[i].startIdx + 1;
      if (len >= 4 && len > longestLen) {
        longestLen = len;
        longestIdx = i;
      }
    }
    if (longestIdx < 0) break;
    const seg = ranges[longestIdx];
    const mid = seg.startIdx + Math.floor(longestLen / 2);
    ranges.splice(
      longestIdx,
      1,
      { startIdx: seg.startIdx, endIdx: mid - 1 },
      { startIdx: mid, endIdx: seg.endIdx },
    );
  }

  return ranges;
}

export function extractNeutralTopics(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  lang: "en" | "ko";
}): TopicChapter[] {
  const { presetId, parsedTranscript, lang } = params;
  const turns = parsedTranscript.turns;
  if (turns.length === 0) return [];

  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const spec = PRESET_META_MAP[effectivePresetId];

  if (spec) {
    const resolvedChapters: TopicChapter[] = [];
    let allValid = true;
    for (const tSpec of spec.topics) {
      const matched = tSpec.turnIds
        .map((tid) => turnsById.get(tid))
        .filter((t): t is TranscriptTurn => Boolean(t));
      if (matched.length === 0) {
        allValid = false;
        break;
      }
      const startTurnIndex = matched[0].index;
      const endTurnIndex = matched[matched.length - 1].index;
      const timestampStart = matched[0].timestamp;
      const timestampEnd = matched[matched.length - 1].timestamp;
      resolvedChapters.push({
        id: tSpec.id,
        order: tSpec.order,
        neutralTitle: sanitizeNeutralTopicTitle(
          tSpec.neutralTitle[lang],
          tSpec.order,
          lang,
        ),
        turnIds: matched.map((t) => t.id),
        startTurnIndex,
        endTurnIndex,
        timestampStart,
        timestampEnd,
        timestampRange: formatTsRange(timestampStart, timestampEnd),
        speakers: uniqueSpeakersInOrder(matched),
      });
    }
    if (allValid && resolvedChapters.length === 3) {
      return resolvedChapters;
    }
  }

  const ranges = splitTurnsDeterministically(turns);

  return ranges.map((range, idx) => {
    const order = idx + 1;
    const slice = turns.slice(range.startIdx, range.endIdx + 1);
    const timestampStart = slice[0]?.timestamp ?? "00:00";
    const timestampEnd = slice[slice.length - 1]?.timestamp ?? timestampStart;
    return {
      id: `topic-${order}`,
      order,
      neutralTitle: buildStructuralCustomTopicTitle(order, lang),
      turnIds: slice.map((t) => t.id),
      startTurnIndex: slice[0]?.index ?? range.startIdx,
      endTurnIndex: slice[slice.length - 1]?.index ?? range.endIdx,
      timestampStart,
      timestampEnd,
      timestampRange: formatTsRange(timestampStart, timestampEnd),
      speakers: uniqueSpeakersInOrder(slice),
    };
  });
}

function findBestTurnEntityMatch<T extends { id: string; turnIds: string[] }>(
  topic: TopicChapter,
  entities: T[],
  turnIndexById: Map<string, number>,
  usedIds: Set<string>,
): T | null {
  if (entities.length === 0) return null;
  const topicIdSet = new Set(topic.turnIds);

  const scored = entities
    .map((item) => {
      const overlap = item.turnIds.filter((tid) => topicIdSet.has(tid)).length;
      const itemIndices = item.turnIds
        .map((tid) => turnIndexById.get(tid))
        .filter((idx): idx is number => idx !== undefined);
      let minDist = Number.POSITIVE_INFINITY;
      for (const idx of itemIndices) {
        if (idx >= topic.startTurnIndex && idx <= topic.endTurnIndex) {
          minDist = 0;
          break;
        }
        const dist =
          idx < topic.startTurnIndex
            ? topic.startTurnIndex - idx
            : idx - topic.endTurnIndex;
        if (dist < minDist) minDist = dist;
      }
      return {
        item,
        overlap,
        minDist,
        unusedBonus: usedIds.has(item.id) ? 0 : 1,
      };
    })
    .sort(
      (a, b) =>
        b.overlap - a.overlap ||
        a.minDist - b.minDist ||
        b.unusedBonus - a.unusedBonus,
    );

  const top = scored[0];
  if (!top) return null;
  if (top.overlap > 0 || top.minDist <= 2) {
    usedIds.add(top.item.id);
    return top.item;
  }
  return null;
}

function summarizeTopicPins(
  topic: TopicChapter,
  prediction: UserPrediction,
): {
  pinnedCount: number;
  dominantFeel: "aligned" | "unresolved" | "cutoff" | null;
} {
  const topicSet = new Set(topic.turnIds);
  const uniquePinnedInTopic = Array.from(
    new Set(prediction.markedTurnIds.filter((tid) => topicSet.has(tid))),
  );
  if (uniquePinnedInTopic.length === 0) {
    return { pinnedCount: 0, dominantFeel: null };
  }

  const counts: Record<PinFeel, number> = {
    cutoff: 0,
    unresolved: 0,
    aligned: 0,
  };
  for (const tid of uniquePinnedInTopic) {
    const raw = prediction.pinFeels[tid];
    const feel: PinFeel =
      raw === "aligned" || raw === "unresolved" || raw === "cutoff"
        ? raw
        : "unresolved";
    counts[feel] += 1;
  }

  // Pick mode with tie-break priority: cutoff > unresolved > aligned
  const order: PinFeel[] = ["cutoff", "unresolved", "aligned"];
  let dominantFeel: PinFeel = "unresolved";
  let bestCount = -1;
  for (const feel of order) {
    if (counts[feel] > bestCount) {
      bestCount = counts[feel];
      dominantFeel = feel;
    }
  }

  return {
    pinnedCount: uniquePinnedInTopic.length,
    dominantFeel,
  };
}

function formatNextStepLabel(
  plan: NextActionPlan,
  note: string,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  const trimmedNote = note.trim();
  if (plan === "custom") {
    return trimmedNote || (ko ? "직접 정한 다음 단계" : "Custom next step");
  }
  const baseMap: Record<Exclude<NextActionPlan, "custom">, string> = {
    unset: "",
    "start-now": ko ? "지금 바로 시작" : "Start as planned",
    "check-first": ko ? "먼저 조건 확인" : "Check conditions first",
    reopen: ko ? "다음 회의에서 다시 확인" : "Reopen in next meeting",
  };
  const base = baseMap[plan] ?? "";
  if (!base) return trimmedNote;
  return trimmedNote ? `${base} · ${trimmedNote}` : base;
}

const DECISION_CUE_RE =
  /(?:결정했|결정됐|결정합|합의했|합의됐|합의합|확정했|확정됐|확정합|정리하겠|정리합|정리했|진행하죠|진행합시다|진행하기로|하기로\s*했|맞추죠|가기로|가죠|고정하|배포하죠|배포합시다|배포하기로|승인했|승인됐|\b(?:approved|approve|decided\s+(?:to|on)|we\s+decided|agreed\s+(?:to|on)|we\s+agreed|locked\s+in|let's\s+lock|lock\s+(?:this|option|plan|it)|proceed\s+with|let's\s+proceed|go\s+with|let's\s+ship|we\s+will\s+ship|ship\s+(?:this|today|first|it|option|plan)|finalized|let's\s+finalize)\b)/i;

const QUESTION_DECISION_REJECT_RE =
  /(?:\?\s*$|할까요|될까요|어떨까요|맞을까요|정할까요|갈까요|\b(?:should we|shall we|could we|what if|whether to|do we want to)\b)/i;

const NEGATION_OR_DEFERRAL_REJECT_RE =
  /(?:결정하지\s*않|결정되지\s*않|결정\s*안|결정\s*못|못\s*정|안\s*정|정하지\s*않|정해지지\s*않|합의되지\s*않|합의하지\s*않|합의\s*못|확정되지\s*않|확정하지\s*않|확정\s*안|승인되지\s*않|승인하지\s*않|승인\s*안|아닙니다|아니에요|아니다|아니라|아닌\s*것|없습니다|없어요|않습니다|않았습니다|않아요|않았어요|않고|미정|보류|반대|이견|나중에\s*정|다음에\s*정|아직\s*(?:안|못|미|결정|확정|합의)|\b(?:not|never|no|neither|without|haven't|hasn't|hadn't|didn't|don't|doesn't|wasn't|weren't|isn't|aren't|won't|wouldn't|can't|cannot|couldn't|shouldn't|disagree|disagreed|disagreement|undecided|unsettled|unapproved|unresolved|pending|postpone|postponed|defer|deferred|tbd)\b)/i;

const HYPOTHETICAL_DECISION_REJECT_RE =
  /(?:결정한다면|합의한다면|확정한다면|\b(?:if we decide|if we agree|if we approve|suppose we)\b)/i;

export function isAffirmativeDecisionUtterance(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (QUESTION_DECISION_REJECT_RE.test(trimmed)) return false;
  if (NEGATION_OR_DEFERRAL_REJECT_RE.test(trimmed)) return false;
  if (HYPOTHETICAL_DECISION_REJECT_RE.test(trimmed)) return false;
  return DECISION_CUE_RE.test(trimmed);
}

const CHAPTER_DEFERRAL_WITHDRAWAL_RE =
  /(?:결정\s*보류|보류(?:합시다|하죠|할게요|해요|하자|로|하기로|됐|했|하)|미루(?:죠|시죠|자|고|기|기로|겠)|미뤄(?:두|서|보|야)?|다시\s*논의|재논의|확정하지\s*않|결정하지\s*않|다음에\s*정하|잠깐\s*멈추|철회|\b(?:postpone|postponed|defer|deferred|hold\s+off|revisit|wait\s+until|not\s+decided|table\s+this|on\s+hold|let's\s+pause|put\s+(?:this|it|the\s+decision)\s+on\s+hold|walk\s+back|withdraw)\b)/i;

function findChapterDecisionState(topicTurns: TranscriptTurn[]): {
  decisionTurn: TranscriptTurn | null;
  deferralTurn: TranscriptTurn | null;
  hasExplicitDecision: boolean;
} {
  let lastDecisionIdx = -1;
  for (let i = topicTurns.length - 1; i >= 0; i -= 1) {
    const t = topicTurns[i];
    if (!t.isMinimalResponse && isAffirmativeDecisionUtterance(t.text)) {
      lastDecisionIdx = i;
      break;
    }
  }
  if (lastDecisionIdx < 0) {
    return { decisionTurn: null, deferralTurn: null, hasExplicitDecision: false };
  }

  let deferralTurn: TranscriptTurn | null = null;
  for (let j = lastDecisionIdx + 1; j < topicTurns.length; j += 1) {
    const later = topicTurns[j];
    if (CHAPTER_DEFERRAL_WITHDRAWAL_RE.test(later.text)) {
      deferralTurn = later;
    }
  }

  if (deferralTurn) {
    return {
      decisionTurn: topicTurns[lastDecisionIdx],
      deferralTurn,
      hasExplicitDecision: false,
    };
  }

  return {
    decisionTurn: topicTurns[lastDecisionIdx],
    deferralTurn: null,
    hasExplicitDecision: true,
  };
}

function buildCustomRecordedAs(
  topic: TopicChapter,
  turnsById: Map<string, TranscriptTurn>,
  allSpeakers: string[],
  lang: "en" | "ko",
): {
  recordedAs: string;
  hasExplicitDecision: boolean;
  deferralTurn: TranscriptTurn | null;
} {
  const ko = lang === "ko";
  const topicTurns = topic.turnIds
    .map((tid) => turnsById.get(tid))
    .filter((t): t is TranscriptTurn => Boolean(t));

  const { decisionTurn, deferralTurn, hasExplicitDecision } =
    findChapterDecisionState(topicTurns);

  if (deferralTurn) {
    return {
      recordedAs: ko
        ? "결정 논의 뒤 보류·연기되어 다시 확인이 필요한 구간이에요"
        : "An earlier decision was deferred and still needs confirmation",
      hasExplicitDecision: false,
      deferralTurn,
    };
  }

  if (!decisionTurn || !hasExplicitDecision) {
    return {
      recordedAs: ko
        ? "명시적으로 정리된 결정 문장 없이 넘어간 구간이에요"
        : "Moved past this part without an explicit decision statement",
      hasExplicitDecision: false,
      deferralTurn: null,
    };
  }

  const scrubbed = scrubUnsafeRepairText(decisionTurn.text, allSpeakers, lang)
    .replace(/["“”]/g, "")
    .trim();
  const shortSnippet =
    scrubbed.length > 56 ? `${scrubbed.slice(0, 56).trim()}…` : scrubbed;

  return {
    recordedAs: ko
      ? `${topic.neutralTitle}: "${shortSnippet}" 방향으로 정리함`
      : `${topic.neutralTitle}: closed around "${shortSnippet}"`,
    hasExplicitDecision: true,
    deferralTurn: null,
  };
}

const CUSTOM_STOPWORDS_EN = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "about", "after",
  "before", "when", "where", "what", "which", "who", "how", "why", "will", "would",
  "could", "should", "shall", "can", "may", "might", "must", "have", "has", "had",
  "are", "was", "were", "been", "being", "is", "am", "be", "do", "does", "did",
  "let", "lets", "we", "our", "us", "you", "your", "they", "their", "them", "she",
  "he", "it", "its", "not", "yes", "no", "ok", "okay", "great", "good", "fine",
  "sure", "move", "next", "topic", "today", "tomorrow", "friday", "monday",
  "tuesday", "wednesday", "thursday", "noon", "morning", "afternoon", "just",
  "only", "then", "than", "also", "very", "more", "most", "some", "any", "all",
  "agreed", "decided", "approved", "locked", "ship", "proceed", "start",
]);

const CUSTOM_STOPWORDS_KO = new Set([
  "이번", "다음", "우선", "일단", "그냥", "우리", "오늘", "내일", "어제", "모두",
  "다들", "지금", "나중에", "추후", "저기", "혹시", "정말", "조금", "많이", "부분",
  "쪽은", "관련", "대해", "해서", "하고", "하는", "하면", "해서", "정도", "같은",
  "있어요", "없어요", "합니다", "했어요", "할게요", "좋습니다", "알겠어요", "괜찮으시죠",
  "미루시죠", "끝내죠", "보시죠", "합의", "결정", "확정", "승인", "진행",
]);

const DOMAIN_TERM_RULES: Array<{
  re: RegExp;
  ko: string;
  en: string;
}> = [
  { re: /\bqa\b/i, ko: "QA", en: "QA" },
  { re: /\be2e\b/i, ko: "E2E 테스트", en: "E2E tests" },
  { re: /\b(?:deploy\w*|release|rollout)\b|배포|출시/i, ko: "배포", en: "deployment" },
  { re: /\b(?:pric\w*|billing)\b|가격|요금/i, ko: "가격", en: "pricing" },
  { re: /\b(?:schedul\w*|timeline|deadline|timing)\b|일정|시점|마감/i, ko: "일정", en: "schedule" },
  { re: /\b(?:checkout|payment)\b|결제/i, ko: "결제", en: "checkout" },
  { re: /\b(?:login|auth\w*)\b|로그인|인증/i, ko: "로그인", en: "login" },
  { re: /\b(?:onboard\w*)\b|온보딩/i, ko: "온보딩", en: "onboarding" },
  { re: /\b(?:api|backend|database|db|infra\w*)\b|인프라|백엔드/i, ko: "인프라", en: "infrastructure" },
  { re: /\b(?:design|copy|ui|ux)\b|디자인|시안|카피/i, ko: "디자인", en: "design" },
  { re: /\b(?:budget|cost)\b|예산|비용/i, ko: "예산", en: "budget" },
  { re: /\b(?:security|privacy)\b|보안/i, ko: "보안", en: "security" },
  { re: /\b(?:scope|backlog)\b|범위|백로그/i, ko: "범위", en: "scope" },
  { re: /\b(?:owner\w*|assign\w*)\b|담당|오너/i, ko: "담당", en: "ownership" },
  { re: /\b(?:test\w*|validat\w*|benchmark)\b|테스트|검증/i, ko: "검증", en: "validation" },
  { re: /\b(?:pilot|experiment|study)\b|파일럿|실험/i, ko: "파일럿", en: "pilot" },
  { re: /\b(?:sprint|ci|build)\b|스프린트|빌드/i, ko: "스프린트", en: "sprint" },
];

function extractConcreteCustomDisplayTitle(
  topic: TopicChapter,
  turnsById: Map<string, TranscriptTurn>,
  allSpeakers: string[],
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  const topicTurns = topic.turnIds
    .map((tid) => turnsById.get(tid))
    .filter((t): t is TranscriptTurn => Boolean(t));
  if (topicTurns.length === 0) return topic.neutralTitle;

  const combinedRaw = topicTurns.map((t) => t.text).join(" ");
  const scrubbed = scrubUnsafeRepairText(combinedRaw, allSpeakers, lang);
  const speakerKeys = new Set(allSpeakers.map((s) => s.trim().toLowerCase()));

  const hits: string[] = [];
  for (const rule of DOMAIN_TERM_RULES) {
    if (rule.re.test(scrubbed)) {
      const label = rule[lang];
      if (!hits.includes(label)) {
        hits.push(label);
      }
      if (hits.length >= 2) break;
    }
  }

  if (hits.length === 0) {
    const rawTokens = scrubbed
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2 && !/^\d+$/.test(w));

    const freq = new Map<string, { display: string; count: number }>();
    for (const tok of rawTokens) {
      const lower = tok.toLowerCase();
      if (
        speakerKeys.has(lower) ||
        CUSTOM_STOPWORDS_EN.has(lower) ||
        CUSTOM_STOPWORDS_KO.has(tok) ||
        BANNED_TOPIC_OUTCOME_WORDS_RE.test(tok)
      ) {
        continue;
      }
      const prev = freq.get(lower);
      if (prev) {
        prev.count += 1;
      } else {
        freq.set(lower, { display: tok, count: 1 });
      }
    }
    const topTokens = Array.from(freq.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 2)
      .map((item) => item.display);
    hits.push(...topTokens);
  }

  if (hits.length === 0) return topic.neutralTitle;

  const candidate = ko
    ? hits.length >= 2
      ? `${hits[0]}·${hits[1]} 논의`
      : `${hits[0]} 논의`
    : hits.length >= 2
      ? `${hits[0]} & ${hits[1]}`
      : `${hits[0]} discussion`;

  const maxLen = ko ? 24 : 36;
  const trimmed =
    candidate.length > maxLen
      ? `${candidate.slice(0, maxLen - 1).trimEnd()}…`
      : candidate;
  return trimmed || topic.neutralTitle;
}

const QUESTION_TURN_RE =
  /(?:[?？]\s*$|\b(?:(?:when|who|how|where|which)\s+(?:do|does|did|is|are|was|were|will|would|can|could|should|shall|long)|what\s+about|should\s+we|can\s+we|could\s+we|will\s+we)\b|(?:언제|누가|어디까지|어떻게|될까요|할까요|인가요|어떨까요|맞을까요))/i;

const TOPIC_SHIFT_OR_DEFERRAL_RE =
  /(?:\b(?:mov(?:e|ing)\s+on|next\s+topic|chang(?:e|ing)\s+gears|anyway,|on\s+another\s+note|later|backlog|skip|table\s+this|parking\s+lot|revisit\s+later|let's\s+talk\s+about|switch(?:ing)?\s+to)\b|(?:다음\s*안건|다음\s*스프린트|다음\s*주제로|넘어가서|넘어가죠|넘어가시죠|넘어가|다른\s*얘기로|그건\s*그렇고|나중에|미루|백로그|일단\s*넘기|추후))/i;

const EXPLICIT_TOPIC_SHIFT_RE =
  /(?:\b(?:mov(?:e|ing)\s+on|next\s+topic|chang(?:e|ing)\s+gears|anyway,|on\s+another\s+note|let's\s+talk\s+about|switch(?:ing)?\s+to)\b|(?:다음\s*안건|다음\s*주제로|넘어가서|넘어가죠|넘어가시죠|다른\s*얘기로|그건\s*그렇고))/i;

const SCHEDULE_CATEGORY_RE =
  /(?:\b(?:when|how\s+long|schedul\w*|timeline|deadline|date|timing|friday|monday|tuesday|wednesday|thursday|tomorrow|noon)\b|(?:언제|일정|마감|기한|시점|요일|시간|얼마나))/i;
const OWNER_CATEGORY_RE =
  /(?:\b(?:who|owner\w*|assign\w*|handle|responsible)\b|(?:누가|담당|맡|오너))/i;
const SCOPE_CATEGORY_RE =
  /(?:\b(?:scope|include|exclude|only|phase|backlog)\b|(?:어디까지|범위|포함|제외|백로그))/i;
const VALIDATION_CATEGORY_RE =
  /(?:\b(?:qa|test\w*|validat\w*|check|criteria|verify|benchmark)\b|(?:검증|테스트|기준|확인))/i;

const SCHEDULE_ANSWER_RE =
  /(?:\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|noon|morning|afternoon|evening|two\s+hours|half\s+a\s+day|before\s+deploy\w*|after\s+\w+|at\s+\d|by\s+(?:monday|tuesday|wednesday|thursday|friday|tomorrow|today|noon|eod)|next\s+week|\d{1,2}\s*(?:am|pm))\b|(?:월요일|화요일|수요일|목요일|금요일|토요일|일요일|내일|오늘|오전|오후|정오|두\s*시간|세\s*시간|한\s*시간|반나절|배포\s*전|다음\s*주|\d+\s*시))/i;
const OWNER_ANSWER_RE =
  /(?:\b(?:(?:i\s+will|i'll|i\s+can|i'm\s+going\s+to|i\s+am\s+going\s+to)\s+(?:own|take|handle|lead|run|manage|drive|cover|do|be\s+responsible\s+for)|i'm\s+(?:taking|owning|handling|leading)|is\s+(?:taking|owning|handling|leading)|will\s+(?:own|take|handle|lead)|takes?\s+ownership|own(?:s|ed|ing)?\s+(?:it|this|that|\w+)|assigned\s+to|responsible\s+for)\b|(?:제가\s*(?:맡|담당|챙기|리드|진행하)|담당(?:하겠|할게|할게요|합니다|해요|은\s*\S+)|맡(?:겠|을게|을게요|기로|습니다)|오너(?:는|로)))/i;
const SCOPE_ANSWER_RE =
  /(?:\b(?:only|just|includes?|excludes?|out\s+of\s+scope|in\s+scope|phase\s*\d|first\s+\d)\b|(?:만\s*포함|제외하|범위는|까지로|만\s*먼저))/i;
const VALIDATION_ANSWER_RE =
  /(?:\b(?:pass\s+criteria|checklist|before\s+deploy\w*|test\s+suite|benchmark|smoke\s+test|verify\s+with)\b|(?:통과\s*기준|체크리스트|테스트\s*후|검증\s*기준|배포\s*전\s*확인))/i;

const QA_SUBJECT_STOPWORDS = new Set([
  ...CUSTOM_STOPWORDS_EN,
  ...CUSTOM_STOPWORDS_KO,
  "review", "check", "does", "finish", "finishes", "finished", "end", "ends",
  "own", "owns", "owned", "owning", "ownership", "take", "taking", "handle",
  "lead", "manage", "run", "drive", "cover", "assigned", "responsible",
  "scheduled", "schedule", "timing", "timeline", "deadline", "when", "who",
  "what", "where", "how", "will", "going", "need", "needs", "want", "think",
  "누가", "언제", "어디", "어떻게", "제가", "확인", "검토", "담당", "맡을게요",
  "맡겠습니다", "끝나나요", "끝납니다", "일정", "시점",
]);

const ANAPHORA_RE =
  /(?:\b(?:it|this|that|them|those)\b|(?:그건|그것은|그\s*부분|그거|여기|이건|이것은))/i;

function extractSubjectDomains(text: string): string[] {
  const hits: string[] = [];
  for (const rule of DOMAIN_TERM_RULES) {
    if (
      rule.en === "schedule" ||
      rule.en === "ownership" ||
      rule.en === "scope" ||
      rule.en === "validation"
    ) {
      continue;
    }
    if (rule.re.test(text)) {
      hits.push(rule.en);
    }
  }
  return hits;
}

function extractSubjectTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((tok) => tok.trim())
    .filter((tok) => {
      if (!tok || /^\d+$/.test(tok)) return false;
      const isHangul = /[\uAC00-\uD7A3]/.test(tok);
      if (isHangul ? tok.length < 2 : tok.length < 3) return false;
      return !QA_SUBJECT_STOPWORDS.has(tok);
    });
}

function hasSharedSubjectStem(qTokens: string[], rTokens: string[]): boolean {
  for (const qt of qTokens) {
    const qStem = qt.length >= 5 ? qt.slice(0, 5) : qt;
    for (const rt of rTokens) {
      if (qt === rt) return true;
      const rStem = rt.length >= 5 ? rt.slice(0, 5) : rt;
      if (qStem.length >= 4 && (rt.startsWith(qStem) || qt.startsWith(rStem))) {
        return true;
      }
    }
  }
  return false;
}

function areQuestionAndReplySubjectCompatible(
  qText: string,
  replyText: string,
  category: CustomConditionCategory,
): boolean {
  const qDomains = extractSubjectDomains(qText);
  const rDomains = extractSubjectDomains(replyText);

  const sharedDomain = qDomains.some((d) => rDomains.includes(d));
  if (sharedDomain) return true;

  const qTokens = extractSubjectTokens(qText);
  const rTokens = extractSubjectTokens(replyText);
  const sharedToken = hasSharedSubjectStem(qTokens, rTokens);
  if (sharedToken) return true;

  // Disjoint explicit domain nouns with zero shared stems -> incompatible topic!
  if (qDomains.length > 0 && rDomains.length > 0) {
    return false;
  }

  // Schedule questions are often answered concisely with just a time/day ("목요일에 끝납니다.", "Friday at noon.")
  if (category === "schedule") {
    return true;
  }

  // For owner/scope/validation/general questions with a concrete subject, allow anaphora ("it"/"that"/"제가 맡을게요")
  // or short direct answer without introducing unrelated subject nouns
  if (qDomains.length > 0 || qTokens.length > 0) {
    if (ANAPHORA_RE.test(replyText)) return true;
    if (rTokens.length === 0) return true;
    return false;
  }

  return true;
}

function isCutoffLikeTurn(turn: TranscriptTurn): boolean {
  return turn.isCutoffCandidate || /(\.\.\.|…|—|--)\s*$/.test(turn.text.trim());
}

function isQuestionTurn(turn: TranscriptTurn): boolean {
  return QUESTION_TURN_RE.test(turn.text.trim());
}

function classifyCustomConditionCategory(
  text: string,
  isCutoff: boolean,
): CustomConditionCategory {
  if (isCutoff && !QUESTION_TURN_RE.test(text)) return "cutoff";
  if (SCHEDULE_CATEGORY_RE.test(text)) return "schedule";
  if (OWNER_CATEGORY_RE.test(text)) return "owner";
  if (SCOPE_CATEGORY_RE.test(text)) return "scope";
  if (VALIDATION_CATEGORY_RE.test(text)) return "validation";
  if (isCutoff) return "cutoff";
  return "general";
}

function extractCategorySubject(
  text: string,
  allSpeakers: string[],
  lang: "en" | "ko",
): string {
  const scrubbed = scrubUnsafeRepairText(text, allSpeakers, lang);
  for (const rule of DOMAIN_TERM_RULES) {
    if (
      rule.en === "schedule" ||
      rule.en === "ownership" ||
      rule.en === "scope" ||
      rule.en === "validation"
    ) {
      continue;
    }
    if (rule.re.test(scrubbed)) {
      return rule[lang];
    }
  }
  return "";
}

export function matchQuestionAnswerInChapter(
  topicTurns: TranscriptTurn[],
  qIdx: number,
  category: CustomConditionCategory,
): { answered: boolean; answerTurnId: string | null; dismissalTurnId: string | null } {
  const qTurn = topicTurns[qIdx];
  if (!qTurn) {
    return { answered: false, answerTurnId: null, dismissalTurnId: null };
  }
  let dismissalTurnId: string | null = null;
  const limit = Math.min(topicTurns.length - 1, qIdx + 3);
  for (let j = qIdx + 1; j <= limit; j += 1) {
    const reply = topicTurns[j];
    const replyText = reply.text.trim();
    if (!replyText) continue;

    // Immediately terminate scan on any explicit topic-shift cue
    if (EXPLICIT_TOPIC_SHIFT_RE.test(replyText)) {
      if (!dismissalTurnId) dismissalTurnId = reply.id;
      break;
    }

    if (isSameSpeakerName(reply.speaker, qTurn.speaker)) continue;

    if (TOPIC_SHIFT_OR_DEFERRAL_RE.test(replyText)) {
      if (!dismissalTurnId) dismissalTurnId = reply.id;
      continue;
    }
    if (
      QUESTION_DECISION_REJECT_RE.test(replyText) ||
      NEGATION_OR_DEFERRAL_REJECT_RE.test(replyText) ||
      reply.isMinimalResponse
    ) {
      continue;
    }

    const matchesCategory =
      category === "schedule"
        ? SCHEDULE_ANSWER_RE.test(replyText)
        : category === "owner"
          ? OWNER_ANSWER_RE.test(replyText)
          : category === "scope"
            ? isAffirmativeDecisionUtterance(replyText) ||
              SCOPE_ANSWER_RE.test(replyText)
            : category === "validation"
              ? isAffirmativeDecisionUtterance(replyText) ||
                VALIDATION_ANSWER_RE.test(replyText)
              : isAffirmativeDecisionUtterance(replyText) ||
                replyText.length >= 18;

    if (
      matchesCategory &&
      areQuestionAndReplySubjectCompatible(qTurn.text, replyText, category)
    ) {
      return { answered: true, answerTurnId: reply.id, dismissalTurnId: null };
    }
  }

  return { answered: false, answerTurnId: null, dismissalTurnId };
}

function buildTypedConditionLabelAndWhy(params: {
  category: CustomConditionCategory;
  subject: string;
  timestamp: string;
  wasTopicShifted: boolean;
  lang: "en" | "ko";
}): { label: string; why: string } {
  const { category, subject, timestamp, wasTopicShifted, lang } = params;
  const ko = lang === "ko";
  const prefix = subject ? `${subject} ` : "";

  if (category === "schedule") {
    return {
      label: ko ? `${prefix}진행 시점 미확정` : `${prefix}timing left unanswered`,
      why: ko
        ? wasTopicShifted
          ? `${timestamp} 무렵 제기된 일정 질문이 다른 안건으로 넘어가며 확정되지 않았어요.`
          : `${timestamp} 무렵 제기된 일정·시점이 구체적으로 정해지지 않았어요.`
        : wasTopicShifted
          ? `The timing question around ${timestamp} was brushed past by a topic shift.`
          : `Specific timing around ${timestamp} was left unsettled.`,
    };
  }
  if (category === "owner") {
    return {
      label: ko ? `${prefix}담당자 미확정` : `${prefix}owner left unassigned`,
      why: ko
        ? `${timestamp} 무렵 나온 담당 확인 질문에 맡을 사람이 정해지지 않았어요.`
        : `No concrete owner was assigned after the question around ${timestamp}.`,
    };
  }
  if (category === "scope") {
    return {
      label: ko ? `${prefix}포함 범위 미확정` : `${prefix}scope boundary left open`,
      why: ko
        ? `${timestamp} 무렵 제기된 포함·제외 범위가 구체적으로 닫히지 않았어요.`
        : `The scope boundary raised around ${timestamp} was never explicitly closed.`,
    };
  }
  if (category === "validation") {
    return {
      label: ko ? `${prefix}검증 기준 미확정` : `${prefix}verification criteria left open`,
      why: ko
        ? `${timestamp} 무렵 언급된 검증·확인 기준이 정해지지 않았어요.`
        : `Verification criteria raised around ${timestamp} stayed unspecified.`,
    };
  }
  if (category === "cutoff") {
    return {
      label: ko
        ? `${prefix}끊긴 우려·조건 재확인`
        : `${prefix}concern cut short before closing`,
      why: ko
        ? `${timestamp} 무렵 발언이 끝맺지 못한 채 다음 흐름으로 넘어갔어요.`
        : `A remark around ${timestamp} was cut short before its condition was settled.`,
    };
  }
  return {
    label: ko
      ? `${prefix}답변 없이 넘어간 질문 확인`
      : `${prefix}question left unanswered`,
    why: ko
      ? `${timestamp} 무렵 나온 질문에 명확한 답 없이 다음 논의로 넘어갔어요.`
      : `The question raised around ${timestamp} moved on without a clear answer.`,
  };
}

function synthesizeCustomReadingAndQuestion(params: {
  label: string;
  origin: ConditionOrigin;
  allSpeakers: string[];
  lang: "en" | "ko";
}): { twoWayReading: TwoWayReading; defaultCheckQuestion: string } {
  const { label, origin, allSpeakers, lang } = params;
  const ko = lang === "ko";
  const safeLabel = scrubUnsafeRepairText(label, allSpeakers, lang) || (ko ? "확인 기준" : "open condition");
  const originLabel = formatConditionOriginLabel(origin, lang);

  if (origin === "deferred-or-unadopted") {
    return {
      twoWayReading: {
        readingA: ko
          ? "지금 적힌 방향대로 바로 진행하고, 미뤄 둔 항목은 다음 단계로 넘겨요."
          : "Move ahead as written now and leave the deferred item for later.",
        readingB: ko
          ? `'${safeLabel}'에 대한 처리 기준과 시점을 먼저 정한 뒤 시작해요.`
          : `Confirm how and when '${safeLabel}' is handled before starting.`,
        origin,
        originLabel,
      },
      defaultCheckQuestion: ko
        ? `'${safeLabel}'은 다음으로 미루고 바로 시작할까요, 아니면 먼저 기준을 정할까요?`
        : `Should we move ahead and defer '${safeLabel}', or align on it before starting?`,
    };
  }

  return {
    twoWayReading: {
      readingA: ko
        ? "추가 확인 없이 적힌 문장대로 바로 작업을 시작해요."
        : "Start right away as written without an extra pre-check.",
      readingB: ko
        ? `'${safeLabel}'을 먼저 확인해 맞춘 뒤 작업을 시작해요.`
        : `Confirm '${safeLabel}' first before starting.`,
      origin,
      originLabel,
    },
    defaultCheckQuestion: ko
      ? `시작하기 전에 '${safeLabel}' 기준을 먼저 맞춰 둘까요?`
      : `Should we align on '${safeLabel}' before getting started?`,
  };
}

function buildCustomOpenConditions(
  topic: TopicChapter,
  linkedMoment: Moment | null,
  linkedHotspot: DivergenceHotspot | null,
  turnsById: Map<string, TranscriptTurn>,
  allSpeakers: string[],
  hasExplicitDecision: boolean,
  deferralTurn: TranscriptTurn | null,
  lang: "en" | "ko",
): OpenConditionItem[] {
  const ko = lang === "ko";
  const topicTurns = topic.turnIds
    .map((tid) => turnsById.get(tid))
    .filter((t): t is TranscriptTurn => Boolean(t));

  // 1. Deterministic Question-Response & Cutoff scan across chapter turns
  const typedItems: OpenConditionItem[] = [];
  const usedCategories = new Set<CustomConditionCategory>();
  let answeredQuestionCount = 0;

  if (deferralTurn) {
    const defCat: CustomConditionCategory = SCHEDULE_CATEGORY_RE.test(
      deferralTurn.text,
    )
      ? "schedule"
      : "general";
    usedCategories.add(defCat);
    const subject = extractCategorySubject(deferralTurn.text, allSpeakers, lang);
    const prefix = subject ? `${subject} ` : "";
    const ts = deferralTurn.timestamp || topic.timestampEnd || topic.timestampStart;
    const defLabel = ko
      ? `${prefix}보류된 결정 재확인`
      : `Reconfirm deferred ${prefix}decision`.replace(/\s+/g, " ").trim();
    const defMeta = synthesizeCustomReadingAndQuestion({
      label: defLabel,
      origin: "deferred-or-unadopted",
      allSpeakers,
      lang,
    });
    typedItems.push({
      id: `${topic.id}-cond-1-${defCat}`,
      label: defLabel,
      why: ko
        ? `${ts} 무렵 앞선 결정이 보류·연기되어 다시 확정할 시점과 기준이 필요해요.`
        : `An earlier decision was deferred around ${ts} and still needs final confirmation.`,
      evidenceTurnIds: [deferralTurn.id],
      timestamps: [ts].filter(Boolean),
      origin: "deferred-or-unadopted",
      twoWayReading: defMeta.twoWayReading,
      defaultCheckQuestion: defMeta.defaultCheckQuestion,
    });
  }

  for (let i = 0; i < topicTurns.length; i += 1) {
    const turn = topicTurns[i];
    const cutoff = isCutoffLikeTurn(turn);
    const question = isQuestionTurn(turn);
    if (!question && !cutoff) continue;

    const category = classifyCustomConditionCategory(turn.text, cutoff);

    if (question) {
      const qa = matchQuestionAnswerInChapter(topicTurns, i, category);
      if (qa.answered) {
        answeredQuestionCount += 1;
        continue;
      }
      if (usedCategories.has(category)) continue;
      usedCategories.add(category);
      const subject = extractCategorySubject(turn.text, allSpeakers, lang);
      const evidenceIds = qa.dismissalTurnId
        ? [turn.id, qa.dismissalTurnId]
        : [turn.id];
      const resolved = resolveTurnTimestamps(evidenceIds, turnsById);
      const { label, why } = buildTypedConditionLabelAndWhy({
        category,
        subject,
        timestamp: turn.timestamp || topic.timestampStart,
        wasTopicShifted: Boolean(qa.dismissalTurnId),
        lang,
      });
      const qOrigin: ConditionOrigin = "undecided";
      const qMeta = synthesizeCustomReadingAndQuestion({
        label,
        origin: qOrigin,
        allSpeakers,
        lang,
      });
      typedItems.push({
        id: `${topic.id}-cond-${typedItems.length + 1}-${category}`,
        label,
        why,
        evidenceTurnIds:
          resolved.evidenceTurnIds.length > 0 ? resolved.evidenceTurnIds : [turn.id],
        timestamps:
          resolved.timestamps.length > 0
            ? resolved.timestamps
            : [turn.timestamp || topic.timestampStart].filter(Boolean),
        origin: qOrigin,
        twoWayReading: qMeta.twoWayReading,
        defaultCheckQuestion: qMeta.defaultCheckQuestion,
      });
    } else if (cutoff) {
      if (usedCategories.has(category)) continue;
      usedCategories.add(category);
      const subject = extractCategorySubject(turn.text, allSpeakers, lang);
      const { label, why } = buildTypedConditionLabelAndWhy({
        category,
        subject,
        timestamp: turn.timestamp || topic.timestampStart,
        wasTopicShifted: false,
        lang,
      });
      const cOrigin: ConditionOrigin = "undecided";
      const cMeta = synthesizeCustomReadingAndQuestion({
        label,
        origin: cOrigin,
        allSpeakers,
        lang,
      });
      typedItems.push({
        id: `${topic.id}-cond-${typedItems.length + 1}-${category}`,
        label,
        why,
        evidenceTurnIds: [turn.id],
        timestamps: [turn.timestamp || topic.timestampStart].filter(Boolean),
        origin: cOrigin,
        twoWayReading: cMeta.twoWayReading,
        defaultCheckQuestion: cMeta.defaultCheckQuestion,
      });
    }

    if (typedItems.length >= 2) break;
  }

  if (typedItems.length > 0) {
    return typedItems;
  }

  // 2. If a question in this chapter WAS explicitly answered and an affirmative decision was closed
  //    (and no real peer split/revisit hotspot disputes it), do NOT fabricate a generic open condition!
  const hasRealHotspotDispute = Boolean(
    linkedHotspot &&
      (isHotspotSplit(linkedHotspot) || isHotspotRevisit(linkedHotspot)),
  );
  if (answeredQuestionCount > 0 && hasExplicitDecision && !hasRealHotspotDispute) {
    return [];
  }

  if (hasRealHotspotDispute && linkedHotspot) {
    const resolved = resolveTurnTimestamps(
      linkedHotspot.turnIds.length > 0 ? linkedHotspot.turnIds : topic.turnIds,
      turnsById,
    );
    const evidenceTurnIds =
      resolved.evidenceTurnIds.length > 0
        ? resolved.evidenceTurnIds
        : topic.turnIds.slice(0, 2);
    const timestamps =
      resolved.timestamps.length > 0
        ? resolved.timestamps
        : [topic.timestampStart];

    const cleanTitle = scrubUnsafeRepairText(
      linkedHotspot.title || topic.neutralTitle,
      allSpeakers,
      lang,
    );
    const hsLabel = ko
      ? `${topic.neutralTitle} 실행 기준과 예외 확인`
      : `Specific check criteria and edge cases for ${topic.neutralTitle}`;
    const hsMeta = synthesizeCustomReadingAndQuestion({
      label: hsLabel,
      origin: "omitted-detail",
      allSpeakers,
      lang,
    });
    return [
      {
        id: `${topic.id}-cond-1-validation`,
        label: hsLabel,
        why: cleanTitle
          ? ko
            ? `${cleanTitle} 구간에서 세부 실행 기준과 시점이 아직 정해지지 않았어요.`
            : `Around "${cleanTitle}", exact criteria and timing still aren't set yet.`
          : ko
            ? "이 안건의 세부 실행 기준과 확인 시점이 아직 정해지지 않았어요."
            : "Exact criteria and check timing for this topic aren't set yet.",
        evidenceTurnIds,
        timestamps,
        origin: "omitted-detail",
        twoWayReading: hsMeta.twoWayReading,
        defaultCheckQuestion: hsMeta.defaultCheckQuestion,
      },
    ];
  }

  if (linkedMoment) {
    const resolved = resolveTurnTimestamps(linkedMoment.turnIds, turnsById);
    const evidenceTurnIds =
      resolved.evidenceTurnIds.length > 0
        ? resolved.evidenceTurnIds
        : topic.turnIds.slice(0, 2);
    const timestamps =
      resolved.timestamps.length > 0
        ? resolved.timestamps
        : [topic.timestampStart];
    const lmLabel = ko
      ? `${topic.neutralTitle} 후속 기준과 담당 확인`
      : `Follow-up criteria and owner check for ${topic.neutralTitle}`;
    const lmMeta = synthesizeCustomReadingAndQuestion({
      label: lmLabel,
      origin: "omitted-detail",
      allSpeakers,
      lang,
    });

    return [
      {
        id: `${topic.id}-cond-1-general`,
        label: lmLabel,
        why: ko
          ? "빠르게 넘어간 논의의 확인 기준과 예외 처리가 아직 정해지지 않았어요."
          : "Verification criteria and edge handling from this quick wrap-up aren't settled yet.",
        evidenceTurnIds,
        timestamps,
        origin: "omitted-detail",
        twoWayReading: lmMeta.twoWayReading,
        defaultCheckQuestion: lmMeta.defaultCheckQuestion,
      },
    ];
  }

  if (!hasExplicitDecision) {
    const lastTurn = topicTurns[topicTurns.length - 1];
    const noDecLabel = ko
      ? "구체적인 결론·담당 확인"
      : "Confirm concrete conclusion and owner";
    const noDecMeta = synthesizeCustomReadingAndQuestion({
      label: noDecLabel,
      origin: "omitted-detail",
      allSpeakers,
      lang,
    });
    return [
      {
        id: `${topic.id}-cond-1-owner`,
        label: noDecLabel,
        why: ko
          ? "이 구간에서는 명시적인 결정 문장 없이 다음 이야기로 넘어갔어요."
          : "This part moved on without an explicit decision statement or owner.",
        evidenceTurnIds: lastTurn ? [lastTurn.id] : topic.turnIds.slice(-1),
        timestamps: lastTurn?.timestamp
          ? [lastTurn.timestamp]
          : [topic.timestampEnd || topic.timestampStart].filter(Boolean),
        origin: "omitted-detail",
        twoWayReading: noDecMeta.twoWayReading,
        defaultCheckQuestion: noDecMeta.defaultCheckQuestion,
      },
    ];
  }

  return [];
}

function computeTopicAssumptionAndFeelSignals(params: {
  topicId: string;
  focusSpeaker?: string;
  myMemoryFeel: TopicFeel;
  nextActionPlan: NextActionPlan;
  peerPackets: BlindPinPacket[];
}): {
  assumptionGap: LedgerAssumptionGap;
  topicSettledCount: number;
  topicHoldCount: number;
  distinctParticipantCount: number;
} {
  const { topicId, focusSpeaker, myMemoryFeel, nextActionPlan, peerPackets } = params;
  if (peerPackets.length === 0) {
    return {
      assumptionGap: "unknown",
      topicSettledCount: 0,
      topicHoldCount: 0,
      distinctParticipantCount: 1,
    };
  }

  const participants = new Map<
    string,
    { topicFeel?: TopicFeel; nextActionPlan?: NextActionPlan }
  >();

  const selfKey = focusSpeaker?.trim().toLowerCase() || "__self__";
  participants.set(selfKey, {
    topicFeel: myMemoryFeel,
    nextActionPlan,
  });

  for (const pkt of peerPackets) {
    const peerKey = pkt.speaker.trim().toLowerCase();
    if (!peerKey || participants.has(peerKey)) continue;
    participants.set(peerKey, {
      topicFeel: pkt.topicFeels?.[topicId],
      nextActionPlan: pkt.nextActionPlan,
    });
  }

  if (participants.size < 2) {
    return {
      assumptionGap: "unknown",
      topicSettledCount: 0,
      topicHoldCount: 0,
      distinctParticipantCount: participants.size,
    };
  }

  // Per-topic feel counts (routed into teamSignal, NEVER assumptionGap)
  let topicSettledCount = 0;
  let topicHoldCount = 0;
  // Next-action plan counts (EXCLUSIVELY drives assumptionGap)
  let planGoCount = 0;
  let planHoldCount = 0;

  for (const entry of participants.values()) {
    if (entry.topicFeel === "settled") {
      topicSettledCount += 1;
    } else if (
      entry.topicFeel === "conditional" ||
      entry.topicFeel === "unspoken"
    ) {
      topicHoldCount += 1;
    }

    if (entry.nextActionPlan === "start-now") {
      planGoCount += 1;
    } else if (
      entry.nextActionPlan === "check-first" ||
      entry.nextActionPlan === "reopen"
    ) {
      planHoldCount += 1;
    }
  }

  let assumptionGap: LedgerAssumptionGap = "unknown";
  if (planGoCount >= 1 && planHoldCount >= 1) {
    assumptionGap = "divergent-plan";
  } else if (planGoCount + planHoldCount >= 2) {
    assumptionGap = "aligned-plan";
  }

  return {
    assumptionGap,
    topicSettledCount,
    topicHoldCount,
    distinctParticipantCount: participants.size,
  };
}

const MINUTES_BULLET_PREFIX_RE =
  /^(?:[-*•·‣▪▫◦—–]\s+|\[\s*[xX ]?\s*\]\s+|\d+[.)]\s+|#+\s+)/;
const MINUTES_DIVIDER_RE = /^[-=_*·\s]+$/;
const MINUTES_HEADING_ONLY_RE =
  /^(?:회의록|결정\s*사항|결정|요약|안건|메모|meeting\s*notes|minutes|decisions|summary|action\s*items|notes)\s*[:：]?$/i;
const KO_PARTICLE_SUFFIX_RE =
  /(?:에서|에게|으로|부터|까지|처럼|보다|은|는|이|가|을|를|에|의|로|도|만|과|와)$/;

export function parseActualMinutesLines(actualMinutes: string): string[] {
  if (!actualMinutes || !actualMinutes.trim()) return [];
  const rawLines = actualMinutes.replace(/\r\n/g, "\n").split(/\n+/);
  const out: string[] = [];
  for (const raw of rawLines) {
    let cleaned = raw.trim();
    if (!cleaned || MINUTES_DIVIDER_RE.test(cleaned)) continue;
    while (MINUTES_BULLET_PREFIX_RE.test(cleaned)) {
      cleaned = cleaned.replace(MINUTES_BULLET_PREFIX_RE, "").trim();
    }
    cleaned = cleaned.replace(/\s+/g, " ").trim();
    if (cleaned.length < 2) continue;
    if (MINUTES_DIVIDER_RE.test(cleaned) || MINUTES_HEADING_ONLY_RE.test(cleaned)) {
      continue;
    }
    out.push(cleaned);
  }
  return out;
}

function tokenizeMinutesMatch(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((tok) => tok.trim())
    .filter(Boolean);

  const out = new Set<string>();
  for (const tok of cleaned) {
    if (/^\d+$/.test(tok)) continue;
    const isHangul = /[\uAC00-\uD7A3]/.test(tok);
    if (isHangul ? tok.length < 2 : tok.length < 3) continue;
    if (CUSTOM_STOPWORDS_EN.has(tok) || CUSTOM_STOPWORDS_KO.has(tok)) continue;
    out.add(tok);
    if (isHangul && tok.length >= 3) {
      const stem = tok.replace(KO_PARTICLE_SUFFIX_RE, "");
      if (stem.length >= 2 && !CUSTOM_STOPWORDS_KO.has(stem)) {
        out.add(stem);
      }
    }
  }
  return Array.from(out);
}

function countMinutesTokenOverlap(lineTokens: string[], targetTokens: string[]): number {
  if (lineTokens.length === 0 || targetTokens.length === 0) return 0;
  let score = 0;
  const matched = new Set<string>();
  for (const lt of lineTokens) {
    if (matched.has(lt)) continue;
    const ltHangul = /[\uAC00-\uD7A3]/.test(lt);
    const minSub = ltHangul ? 2 : 4;
    const hit = targetTokens.some((tt) => {
      if (lt === tt) return true;
      if (lt.length >= minSub && tt.length >= minSub) {
        return lt.startsWith(tt) || tt.startsWith(lt);
      }
      return false;
    });
    if (hit) {
      matched.add(lt);
      score += 1;
    }
  }
  return score;
}

function matchMinutesLineToTurns(
  line: string,
  topicTurns: TranscriptTurn[],
  allTurns: TranscriptTurn[],
): { matchedTurnIds: string[]; grounded: boolean } {
  const lineTokens = tokenizeMinutesMatch(line);
  if (lineTokens.length === 0) {
    return { matchedTurnIds: [], grounded: false };
  }

  const scoreTurns = (pool: TranscriptTurn[]): string[] => {
    const scored: Array<{ id: string; score: number; idx: number }> = [];
    for (const turn of pool) {
      if (turn.isMinimalResponse) continue;
      const turnTokens = tokenizeMinutesMatch(turn.text);
      const score = countMinutesTokenOverlap(lineTokens, turnTokens);
      if (score >= 1) {
        scored.push({ id: turn.id, score, idx: turn.index });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    return scored.slice(0, 3).map((s) => s.id);
  };

  const topicHits = scoreTurns(topicTurns);
  if (topicHits.length > 0) {
    return { matchedTurnIds: topicHits, grounded: true };
  }
  const allHits = scoreTurns(allTurns);
  if (allHits.length > 0) {
    return { matchedTurnIds: allHits, grounded: true };
  }
  return { matchedTurnIds: [], grounded: false };
}

function matchActualMinutesLinesToTopics(params: {
  lines: string[];
  topics: TopicChapter[];
  turnsById: Map<string, TranscriptTurn>;
  presetTopics?: PresetTopicSpec[];
  lang: "en" | "ko";
}): Map<number, number> {
  const { lines, topics, turnsById, presetTopics, lang } = params;
  const lineToTopic = new Map<number, number>();
  if (lines.length === 0 || topics.length === 0) return lineToTopic;

  const lineTokenList = lines.map((line) => tokenizeMinutesMatch(line));
  const topicTokenList = topics.map((topic) => {
    const topicText = topic.turnIds
      .map((tid) => turnsById.get(tid)?.text ?? "")
      .join(" ");
    const presetSpec = presetTopics?.find(
      (pt) => pt.id === topic.id || pt.order === topic.order,
    );
    const combined = [
      topic.neutralTitle,
      presetSpec?.recordedAs[lang] ?? "",
      topicText,
    ].join(" ");
    return tokenizeMinutesMatch(combined);
  });

  const pairs: Array<{ topicIdx: number; lineIdx: number; score: number }> = [];
  for (let lIdx = 0; lIdx < lines.length; lIdx += 1) {
    for (let tIdx = 0; tIdx < topics.length; tIdx += 1) {
      const score = countMinutesTokenOverlap(
        lineTokenList[lIdx],
        topicTokenList[tIdx],
      );
      if (score > 0) {
        pairs.push({ topicIdx: tIdx, lineIdx: lIdx, score });
      }
    }
  }
  pairs.sort(
    (a, b) =>
      b.score - a.score || a.lineIdx - b.lineIdx || a.topicIdx - b.topicIdx,
  );

  const usedTopics = new Set<number>();
  const usedLines = new Set<number>();
  for (const pair of pairs) {
    if (usedTopics.has(pair.topicIdx) || usedLines.has(pair.lineIdx)) continue;
    usedTopics.add(pair.topicIdx);
    usedLines.add(pair.lineIdx);
    lineToTopic.set(pair.lineIdx, pair.topicIdx);
  }

  return lineToTopic;
}

const NOTES_CONCRETE_TIME_RE =
  /(?:오늘|내일|모레|월요일|화요일|수요일|목요일|금요일|토요일|일요일|\d{1,2}월\s*\d{1,2}일|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}\/\d{1,2}|오전\s*\d{1,2}시|오후\s*\d{1,2}시|\d{1,2}시(?:\s*\d{1,2}분)?(?:\s*까지)?|\d{1,2}:\d{2}|\b(?:no\s+later\s+than\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|\d{1,2}(?::\d{2})?\s*(?:am|pm))|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|today|tomorrow|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{4}-\d{2}-\d{2}|eod|cob)\b)/i;

const NOTES_EXPLICIT_SEQUENCE_RE =
  /(?:완료한\s*뒤|끝낸\s*뒤|확인한\s*뒤|점검한\s*뒤|검토한\s*뒤|승인한\s*뒤|마친\s*뒤|거친\s*뒤|끝난\s*뒤|완료\s*후|확인\s*후|점검\s*후|승인\s*후|검토\s*후|전에\s*(?:완료|확인|점검|검토|승인)|\b(?:before\s+(?:deploying|sending|shipping|publishing|launching|opening|releasing|starting|moving|announcing|rolling)|after\s+(?:finishing|completing|checking|confirming|reviewing|approving|verifying)|once\s+[^,.]+\s+(?:is|are)\s+(?:done|complete|completed|verified|checked|approved))\b)/i;

const NOTES_DEFERRED_VAGUE_RE =
  /(?:추후|나중에|다음\s*주(?!\s*(?:월요일|화요일|수요일|목요일|금요일|토요일|일요일|[월화수목금토일](?=[\s,에까지])|\d{1,2}월|\d{1,2}일|오전|오후|\d{1,2}시))|따로|별도로?|미정|검토하기로|보류|남은\s*건|세부\s*사항은?\s*(?:나중|추후|따로|별도)|일단\s+[^,.]*(?:하고|두고|진행)|적절히|상황\s*봐서|가능하면|필요\s*시|알아서|적당히|유연하게|(?<!\bno\s+)\blater\b(?!\s+than\b)|\btbd\b|\bto\s+be\s+determined\b|(?<!\b(?:the|a|an|this|that|our|my)\s+)\bfollow\s*-?\s*up\b(?!\s+(?:email|mail|note|notes|message|call|meeting|session|deck|doc|document|summary|report|invite|letter|ping|post|check-in|thread|item|task)s?\b)|\bnext\s+week\b(?!\s*(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}(?::\d{2})?\s*(?:am|pm)))|\b(?:separately|offline|revisit|for\s+now|as\s+needed|at\s+some\s+point|circle\s+back|as\s+appropriate|if\s+needed|if\s+possible|when\s+ready)\b)/i;

const NOTES_VAGUE_IMMEDIATE_RE =
  /(?:바로|즉시|먼저|우선|조속히|빠르게|진행한다|진행하기로|준비한다|준비하기로|확정한다|확정하기로|보낸다|보내기로|열기로|올리기로|적용한다|적용하기로|배포한다|배포하기로|공유한다|공유하기로|시작한다|시작하기로|띄우기로|\b(?:asap|right\s+away|immediately|soon|quickly|promptly|proceed|move\s+ahead|move\s+forward|go\s+ahead|prepare|send\s+out|send|launch|ship|publish|roll\s+out|start|finalize)\b)/i;

const NOTES_NON_OWNER_KO_SUBJECTS = new Set([
  "행사",
  "일정",
  "안내",
  "초대",
  "회의",
  "회의록",
  "자료",
  "페이지",
  "팝업",
  "문구",
  "이미지",
  "예약",
  "마감",
  "주문",
  "배송",
  "창고",
  "결과",
  "내용",
  "준비",
  "진행",
  "확인",
  "작업",
  "문제",
  "계획",
  "기준",
  "조건",
  "방안",
  "안건",
  "결정",
  "사항",
  "부분",
  "시안",
  "초안",
  "배포",
  "공유",
  "변경",
  "적용",
  "발송",
  "추가",
  "유지",
]);

function hasExplicitOwnerInNoteLine(line: string): boolean {
  if (/(?:담당\s*[:：]\s*\S+|\bowner\s*[:：]\s*\S+|\bassigned\s+to\s+\S+)/i.test(line)) {
    return true;
  }
  if (/[가-힣A-Za-z0-9]+(?:팀|파트|부서|담당자?)(?:이|가|은|는|에서)\s/.test(line)) {
    return true;
  }
  const koPersonMatches = line.matchAll(
    /(?:^|\s)([가-힣]{2,4})(?:님|씨)?(?:이|가|께서)\s/g,
  );
  for (const m of koPersonMatches) {
    const candidate = m[1];
    if (candidate && !NOTES_NON_OWNER_KO_SUBJECTS.has(candidate)) {
      return true;
    }
  }
  const enOwnerRe =
    /\b(?:[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\s+(?:will|finishes|completes|reviews|checks|sends|publishes|shares|owns|confirms|updates|runs|verifies|signs|approves|deploys|prepares|drafts|handles)\b/;
  const enMatch = line.match(enOwnerRe);
  if (enMatch) {
    const firstWord = enMatch[0].split(/\s+/)[0]?.toLowerCase() ?? "";
    const nonActors = new Set([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
      "today",
      "tomorrow",
      "this",
      "that",
      "the",
      "we",
      "they",
      "it",
    ]);
    if (!nonActors.has(firstWord)) {
      return true;
    }
  }
  return false;
}

function buildNotesLineShortTitle(line: string, order: number, lang: "en" | "ko"): string {
  const cleaned = line
    .replace(/[.!?。]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) {
    return lang === "ko" ? `항목 ${order}` : `Item ${order}`;
  }
  const maxLen = lang === "ko" ? 34 : 44;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function buildSingleNotesLineRow(params: {
  line: string;
  order: number;
  lang: "en" | "ko";
  inputOrigin: "notes-only" | "actual-minutes";
  topicIdOverride?: string;
  resolution?: DecisionResolutionRecord;
  includeUnmatchedGrounding?: boolean;
}): DecisionLedgerRow {
  const {
    line,
    order,
    lang,
    inputOrigin,
    topicIdOverride,
    resolution,
    includeUnmatchedGrounding = false,
  } = params;
  const ko = lang === "ko";
  const rowId = `decision-${order}`;
  const topicId = topicIdOverride ?? `topic-${order}`;
  const title = buildNotesLineShortTitle(line, order, lang);
  const resolvedRecord: DecisionResolutionRecord = resolution ?? {
    status: "needs-check",
    note: "",
    updatedAt: null,
  };

  const hasDeferredVagueness = NOTES_DEFERRED_VAGUE_RE.test(line);
  const hasConcreteTime = NOTES_CONCRETE_TIME_RE.test(line);
  const hasExplicitSequence = NOTES_EXPLICIT_SEQUENCE_RE.test(line);
  const hasExplicitOwner = hasExplicitOwnerInNoteLine(line);
  const hasVagueImmediate = NOTES_VAGUE_IMMEDIATE_RE.test(line);

  const isClearlySpecified =
    !hasDeferredVagueness &&
    hasConcreteTime &&
    (hasExplicitSequence || hasExplicitOwner);

  const isFlagged =
    !isClearlySpecified &&
    (hasDeferredVagueness || hasVagueImmediate);

  if (!isFlagged) {
    return {
      id: rowId,
      topicId,
      order,
      topicTitle: title,
      displayTitle: title,
      timestampRange: "",
      linkedMomentId: null,
      linkedHotspotId: null,
      recordedAs: line,
      recordedSource: "actual-minutes",
      inputOrigin,
      ...(includeUnmatchedGrounding
        ? {
            actualMinutesMatchedTurnIds: [],
            actualMinutesGrounded: false,
          }
        : {}),
      myMemoryFeel: "unset",
      myPinSummary: { pinnedCount: 0, dominantFeel: null },
      myNextStepLabel: "",
      openConditions: [],
      teamSignal: "solo",
      assumptionGap: "unknown",
      myStance: "unset",
      myCounterReason: "",
      ledgerStatus:
        resolvedRecord.status === "resolved" ? "settled" : "aligned",
      resolution: resolvedRecord,
    };
  }

  const origin: ConditionOrigin = "wording-ambiguity";
  const originLabel = formatConditionOriginLabel(origin, lang);
  const condId = `notes-cond-${order}`;
  const shortQuoted =
    line.length > 42 ? `${line.slice(0, 41).trim()}…` : line;

  let condLabel: string;
  let condWhy: string;
  let readingA: string;
  let readingB: string;
  let defaultCheckQuestion: string;

  if (hasDeferredVagueness) {
    condLabel = ko
      ? "미뤄 둔 항목의 담당·시점 기준"
      : "Owner and timing for the deferred part";
    condWhy = ko
      ? `'${shortQuoted}' 문장에 미루거나 따로 챙기는 표현이 있어, 바로 시작할지 먼저 정리할지 다르게 읽힐 수 있어요.`
      : `The phrasing in "${shortQuoted}" leaves follow-up timing or ownership open, so readers can interpret next steps differently.`;
    readingA = ko
      ? "앞부분부터 바로 시작하고, 미뤄 둔 내용은 나중에 따로 챙겨요."
      : "Start the main task now and handle the deferred part separately later.";
    readingB = ko
      ? "미뤄 둔 내용의 담당과 기한을 먼저 정한 뒤 작업을 시작해요."
      : "Confirm the owner and timing for the deferred part before starting.";
    defaultCheckQuestion = ko
      ? `'${shortQuoted}'에서 미뤄 둔 부분의 담당과 시점을 먼저 정할까요, 아니면 바로 시작할까요?`
      : `For "${shortQuoted}", should we confirm who handles the deferred part and when before starting?`;
  } else {
    condLabel =
      !hasConcreteTime && !hasExplicitOwner
        ? ko
          ? "시작 시점·담당과 사전 확인 여부"
          : "Start timing, owner, and pre-check condition"
        : !hasConcreteTime
          ? ko
            ? "구체적인 시점과 사전 확인 기준"
            : "Concrete timing and pre-check rule"
          : ko
            ? "실행 담당과 선행 확인 순서"
            : "Owner and prerequisite order before starting";
    condWhy = ko
      ? `'${shortQuoted}' 문장만으로는 별도 확인 없이 바로 움직일지, 기준이나 시점을 먼저 맞출지 다르게 읽힐 수 있어요.`
      : `"${shortQuoted}" does not state concrete timing, owner, or prerequisites, so it can be read two ways.`;
    readingA = ko
      ? "별도 사전 확인 없이 지금 적힌 내용대로 바로 시작해요."
      : "Begin right away as written without an extra pre-check.";
    readingB = ko
      ? "시작하기 전에 담당·기한이나 빠진 확인 기준을 먼저 맞춘 뒤 진행해요."
      : "Confirm the owner, timing, or prerequisites first before starting.";
    defaultCheckQuestion = ko
      ? `'${shortQuoted}' 항목은 바로 시작할까요, 아니면 먼저 확인할 기준이나 시점을 정할까요?`
      : `For "${shortQuoted}", should we start right away or confirm timing and prerequisites first?`;
  }

  const twoWayReading: TwoWayReading = {
    readingA,
    readingB,
    origin,
    originLabel,
  };

  const openCondition: OpenConditionItem = {
    id: condId,
    label: condLabel,
    why: condWhy,
    evidenceTurnIds: [],
    timestamps: [],
    origin,
    twoWayReading,
    defaultCheckQuestion,
  };

  return {
    id: rowId,
    topicId,
    order,
    topicTitle: title,
    displayTitle: title,
    timestampRange: "",
    linkedMomentId: null,
    linkedHotspotId: null,
    recordedAs: line,
    recordedSource: "actual-minutes",
    inputOrigin,
    twoWayReading,
    defaultCheckQuestion,
    ...(includeUnmatchedGrounding
      ? {
          actualMinutesMatchedTurnIds: [],
          actualMinutesGrounded: false,
        }
      : {}),
    myMemoryFeel: "unset",
    myPinSummary: { pinnedCount: 0, dominantFeel: null },
    myNextStepLabel: "",
    openConditions: [openCondition],
    teamSignal: "solo",
    assumptionGap: "unknown",
    myStance: "unset",
    myCounterReason: "",
    ledgerStatus:
      resolvedRecord.status === "resolved" ? "settled" : "needs-check",
    resolution: resolvedRecord,
  };
}

export function buildNotesOnlyDecisionLedger({
  actualMinutes,
  lang,
}: {
  actualMinutes: string;
  lang: "en" | "ko";
}): DecisionLedgerRow[] {
  const lines = parseActualMinutesLines(actualMinutes);
  if (lines.length === 0) return [];
  return lines.map((line, idx) =>
    buildSingleNotesLineRow({
      line,
      order: idx + 1,
      lang,
      inputOrigin: "notes-only",
    }),
  );
}

export function buildDecisionLedger(params: {
  presetId: string;
  topics: TopicChapter[];
  parsedTranscript: ParsedTranscript;
  analysis: AnalysisResult | null;
  rashomonPack: ScenarioRashomonPack | null;
  mirrorMode: MirrorMode;
  focusPerson?: string;
  prediction: UserPrediction;
  topicFeels: Record<string, TopicFeel>;
  nextActionPlan: NextActionPlan;
  nextActionNote: string;
  reflections: Record<
    string,
    { stance: MomentStance; intent: string; context: string; refined: boolean }
  >;
  decisionResolutions: Record<string, DecisionResolutionRecord>;
  peerPackets?: BlindPinPacket[];
  actualMinutes?: string;
  revealComparison: boolean;
  lang: "en" | "ko";
}): DecisionLedgerRow[] {
  const {
    presetId,
    topics,
    parsedTranscript,
    analysis,
    rashomonPack,
    mirrorMode,
    focusPerson,
    prediction,
    topicFeels,
    nextActionPlan,
    nextActionNote,
    reflections,
    decisionResolutions,
    peerPackets,
    actualMinutes,
    revealComparison,
    lang,
  } = params;

  const turns = parsedTranscript.turns;
  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const turnIndexById = new Map(turns.map((t, idx) => [t.id, idx]));
  const allSpeakers = parsedTranscript.speakers.map((s) => s.name);
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const spec = PRESET_META_MAP[effectivePresetId];
  const actualMinutesLines = actualMinutes?.trim()
    ? parseActualMinutesLines(actualMinutes)
    : [];

  const moments = analysis?.moments ?? [];
  const hotspots = rashomonPack?.hotspots ?? [];
  const usedMomentIds = new Set<string>();
  const usedHotspotIds = new Set<string>();
  const nextStepLabel = formatNextStepLabel(nextActionPlan, nextActionNote, lang);

  const effectivePeerPackets: BlindPinPacket[] =
    revealComparison
      ? peerPackets && peerPackets.length > 0
        ? peerPackets
        : mirrorMode === "rashomon" && effectivePresetId !== "custom"
          ? createSamplePeerPackets(
              turns,
              effectivePresetId,
              analysis?.focusPerson ?? "",
              analysis,
              lang,
            )
          : []
      : [];

  const buildTopicRow = (
    topic: TopicChapter,
    overrideOrder?: number,
    matchedActualLine?: string,
    actualMinutesMatch?: { matchedTurnIds: string[]; grounded: boolean } | null,
  ): DecisionLedgerRow => {
    const order = overrideOrder ?? topic.order;
    const rowId = `decision-${order}`;
    const linkedMoment = findBestTurnEntityMatch(
      topic,
      moments,
      turnIndexById,
      usedMomentIds,
    );
    const linkedHotspot = findBestTurnEntityMatch(
      topic,
      hotspots,
      turnIndexById,
      usedHotspotIds,
    );

    const linkedMomentId = linkedMoment?.id ?? null;
    const linkedHotspotId = linkedHotspot?.id ?? null;
    const myMemoryFeel: TopicFeel = topicFeels[topic.id] ?? "unset";
    const myPinSummary = summarizeTopicPins(topic, prediction);

    const reflection = linkedMomentId ? reflections[linkedMomentId] : undefined;
    const myStance: MomentStance = reflection?.stance ?? "unset";
    const myCounterReason =
      myStance === "contested" ? (reflection?.context ?? "").trim() : "";

    const resolution: DecisionResolutionRecord = decisionResolutions[rowId] ?? {
      status: "needs-check",
      note: "",
      updatedAt: null,
    };

    if (!revealComparison) {
      return {
        id: rowId,
        topicId: topic.id,
        order,
        topicTitle: topic.neutralTitle,
        displayTitle: topic.neutralTitle,
        timestampRange: topic.timestampRange,
        linkedMomentId,
        linkedHotspotId,
        recordedAs: "",
        recordedSource: "draft-extracted",
        myMemoryFeel,
        myPinSummary,
        myNextStepLabel: nextStepLabel,
        openConditions: [],
        teamSignal: "hidden-until-compare",
        assumptionGap: "hidden-until-compare",
        myStance: "unset",
        myCounterReason: "",
        ledgerStatus: "pending-recall",
        resolution,
      };
    }

    const presetTopicSpec = spec?.topics.find(
      (t) => t.id === topic.id || t.order === topic.order,
    );

    const customRecorded = presetTopicSpec
      ? null
      : buildCustomRecordedAs(topic, turnsById, allSpeakers, lang);
    const recordedAs = matchedActualLine
      ? matchedActualLine
      : presetTopicSpec
        ? presetTopicSpec.recordedAs[lang]
        : customRecorded!.recordedAs;
    const recordedSource: DecisionLedgerRow["recordedSource"] = matchedActualLine
      ? "actual-minutes"
      : "draft-extracted";

    const openConditions: OpenConditionItem[] = presetTopicSpec
      ? presetTopicSpec.openConditions.map((cond) => {
          const resolved = resolveTurnTimestamps(cond.evidenceTurnIds, turnsById);
          const fallbackEvidence =
            resolved.evidenceTurnIds.length > 0
              ? resolved.evidenceTurnIds
              : topic.turnIds.slice(0, 1);
          const fallbackTs =
            resolved.timestamps.length > 0
              ? resolved.timestamps
              : [topic.timestampStart].filter(Boolean);
          const twoWayReading: TwoWayReading = {
            readingA: cond.readingA[lang],
            readingB: cond.readingB[lang],
            origin: cond.origin,
            originLabel: formatConditionOriginLabel(cond.origin, lang),
          };
          return {
            id: cond.id,
            label: cond.label[lang],
            why: cond.why[lang],
            evidenceTurnIds: fallbackEvidence,
            timestamps: fallbackTs,
            origin: cond.origin,
            twoWayReading,
            defaultCheckQuestion: cond.defaultCheckQuestion[lang],
          };
        })
      : buildCustomOpenConditions(
          topic,
          linkedMoment,
          linkedHotspot,
          turnsById,
          allSpeakers,
          customRecorded?.hasExplicitDecision ?? false,
          customRecorded?.deferralTurn ?? null,
          lang,
        );

    const {
      assumptionGap,
      topicSettledCount,
      topicHoldCount,
      distinctParticipantCount,
    } = computeTopicAssumptionAndFeelSignals({
      topicId: topic.id,
      focusSpeaker: focusPerson ?? analysis?.focusPerson ?? "",
      myMemoryFeel,
      nextActionPlan,
      peerPackets: effectivePeerPackets,
    });

    let teamSignal: LedgerTeamSignal = "solo";
    if (mirrorMode === "rashomon") {
      if (linkedHotspot && isHotspotSplit(linkedHotspot)) {
        teamSignal = "split";
      } else if (linkedHotspot && isHotspotRevisit(linkedHotspot)) {
        teamSignal = "revisit";
      } else if (
        rashomonPack !== null &&
        rashomonPack.origin !== "fallback" &&
        linkedHotspot !== null &&
        getHotspotCounts(linkedHotspot).aligned >= 2
      ) {
        teamSignal = "matched";
      } else {
        teamSignal = "unverified";
      }

      if (distinctParticipantCount >= 2) {
        if (topicSettledCount >= 1 && topicHoldCount >= 1) {
          teamSignal = "split";
        } else if (topicHoldCount >= 1 && teamSignal !== "split") {
          teamSignal = "revisit";
        } else if (
          topicSettledCount >= 2 &&
          topicHoldCount === 0 &&
          teamSignal === "unverified"
        ) {
          teamSignal = "matched";
        }
      }
    }

    const hasValidContested =
      myStance === "contested" &&
      Boolean(reflection?.refined) &&
      stripCitationTokensLocal(reflection?.context ?? "").trim().length >= 8;

    const hasPositiveSettlementEvidence =
      myMemoryFeel === "settled" ||
      teamSignal === "matched" ||
      (myPinSummary.pinnedCount > 0 && myPinSummary.dominantFeel === "aligned");

    let ledgerStatus: LedgerRowStatus;
    if (hasValidContested) {
      ledgerStatus = "contested";
    } else if (resolution.status === "resolved") {
      ledgerStatus = "settled";
    } else if (
      myMemoryFeel !== "unsure" &&
      myMemoryFeel !== "conditional" &&
      myMemoryFeel !== "unspoken" &&
      openConditions.length === 0 &&
      teamSignal !== "split" &&
      teamSignal !== "revisit" &&
      assumptionGap !== "divergent-plan" &&
      hasPositiveSettlementEvidence &&
      !(effectivePresetId === "custom" && myMemoryFeel === "unset" && teamSignal !== "matched")
    ) {
      ledgerStatus = "settled";
    } else {
      ledgerStatus = "needs-check";
    }

    const displayTitle = presetTopicSpec
      ? topic.neutralTitle
      : extractConcreteCustomDisplayTitle(topic, turnsById, allSpeakers, lang);

    const primaryTwoWayReading = openConditions[0]?.twoWayReading;
    const primaryCheckQuestion = openConditions[0]?.defaultCheckQuestion;

    return {
      id: rowId,
      topicId: topic.id,
      order,
      topicTitle: topic.neutralTitle,
      displayTitle,
      timestampRange: topic.timestampRange,
      linkedMomentId,
      linkedHotspotId,
      recordedAs,
      recordedSource,
      inputOrigin: matchedActualLine ? "actual-minutes" : "transcript",
      ...(primaryTwoWayReading ? { twoWayReading: primaryTwoWayReading } : {}),
      ...(primaryCheckQuestion ? { defaultCheckQuestion: primaryCheckQuestion } : {}),
      ...(actualMinutesMatch
        ? {
            actualMinutesMatchedTurnIds: actualMinutesMatch.matchedTurnIds,
            actualMinutesGrounded: actualMinutesMatch.grounded,
          }
        : {}),
      myMemoryFeel,
      myPinSummary,
      myNextStepLabel: nextStepLabel,
      openConditions,
      teamSignal,
      assumptionGap,
      myStance,
      myCounterReason,
      ledgerStatus,
      resolution,
    };
  };

  // When actualMinutes is supplied on reveal, preserve EVERY pasted line in its exact original order.
  // Matched lines attach transcript provenance; unmatched lines are evaluated honestly via notes-only text analysis.
  if (revealComparison && actualMinutesLines.length > 0) {
    const matchedTopicByLineIdx = matchActualMinutesLinesToTopics({
      lines: actualMinutesLines,
      topics,
      turnsById,
      presetTopics: spec?.topics,
      lang,
    });
    return actualMinutesLines.map((line, lIdx) => {
      const order = lIdx + 1;
      const rowId = `decision-${order}`;
      const matchedTopicIdx = matchedTopicByLineIdx.get(lIdx);
      if (matchedTopicIdx !== undefined && topics[matchedTopicIdx]) {
        const topic = topics[matchedTopicIdx];
        const topicTurnsForMatch = topic.turnIds
          .map((tid) => turnsById.get(tid))
          .filter((t): t is TranscriptTurn => Boolean(t));
        const actualMinutesMatch = matchMinutesLineToTurns(
          line,
          topicTurnsForMatch,
          turns,
        );
        if (actualMinutesMatch.grounded) {
          return buildTopicRow(topic, order, line, actualMinutesMatch);
        }
      }
      return buildSingleNotesLineRow({
        line,
        order,
        lang,
        inputOrigin: "actual-minutes",
        topicIdOverride: `minutes-line-${order}`,
        resolution: decisionResolutions[rowId],
        includeUnmatchedGrounding: true,
      });
    });
  }

  return topics.map((topic) => buildTopicRow(topic));
}

function formatTopicFeelLabel(
  row: DecisionLedgerRow,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  const feelMap: Record<TopicFeel, string> = ko
    ? {
        settled: "깔끔히 정리됨",
        conditional: "조건이 남은 느낌",
        unspoken: "못 꺼낸 말이 있음",
        unsure: "기억이 애매함",
        unset: "표시 전",
      }
    : {
        settled: "Felt settled",
        conditional: "Conditions still open",
        unspoken: "Left something unsaid",
        unsure: "Not sure",
        unset: "Not marked",
      };

  const base = feelMap[row.myMemoryFeel];
  if (row.myPinSummary.dominantFeel === "cutoff") {
    return ko ? `${base} · 말 끊김 메모` : `${base} · cut-off note`;
  }
  if (row.myPinSummary.dominantFeel === "unresolved") {
    return ko ? `${base} · 걸리는 점 메모` : `${base} · open-worry note`;
  }
  return base;
}

function formatLedgerStatusLabel(
  status: LedgerRowStatus,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  if (status === "settled") return ko ? "확인 완료" : "Settled";
  if (status === "aligned") return ko ? "명확함" : "Clear";
  if (status === "contested") return ko ? "다르게 봄" : "Seen differently";
  if (status === "pending-recall") return ko ? "회상 대기" : "Pending recall";
  return ko ? "확인 필요" : "Needs check";
}

function escapeTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

export function formatDecisionLedgerMarkdown(params: {
  rows: DecisionLedgerRow[];
  brief: MeetingBrief;
  focusPerson: string;
  lang: "en" | "ko";
}): string {
  const { rows, brief, lang } = params;
  const ko = lang === "ko";

  const heading = ko
    ? `### ${brief.title} · 회의 대조표`
    : `### ${brief.title} · Decision Ledger`;
  const tableHeader = ko
    ? "| 안건 | 일반 요약 (겉보기 결정) | 내가 기억한 전제 | 확인이 필요한 실행 조건 | 상태 |"
    : "| Topic | Apparent summary | What I remembered | Open execution conditions | Status |";
  const divider = "| --- | --- | --- | --- | --- |";

  const lines = [heading, "", tableHeader, divider];

  for (const row of rows) {
    const colTopic = escapeTableCell(
      `${row.order}. ${row.topicTitle} (${row.timestampRange})`,
    );
    const colSummary = escapeTableCell(
      row.recordedAs || (ko ? "회상 완료 후 표시" : "Shown after recall"),
    );
    const colMemory = escapeTableCell(formatTopicFeelLabel(row, lang));
    const colConditions = escapeTableCell(
      row.openConditions.length > 0
        ? row.openConditions.map((c) => c.label).join(" / ")
        : ko
          ? "추가 확인 없음"
          : "None open",
    );
    const colStatus = escapeTableCell(
      formatLedgerStatusLabel(row.ledgerStatus, lang),
    );
    lines.push(
      `| ${colTopic} | ${colSummary} | ${colMemory} | ${colConditions} | ${colStatus} |`,
    );
  }

  return lines.join("\n");
}

export function buildMinutesPatch(params: {
  rows: DecisionLedgerRow[];
  brief: MeetingBrief;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  attachedQuestions?: Record<string, string>;
  attendeeNames?: string[];
  protectSpeakerNames?: boolean;
  lang: "en" | "ko";
}): MinutesPatchOutput {
  const {
    rows,
    brief,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    attendeeNames = [],
    protectSpeakerNames = false,
    lang,
  } = params;
  const ko = lang === "ko";
  const hasCounterfactualFilter = selectedCounterfactuals !== undefined;
  const presetSpecForPatch = PRESET_META_MAP[brief.presetId];
  const patchSpeakerNames = Array.from(
    new Set([
      ...attendeeNames,
      ...(presetSpecForPatch
        ? presetSpecForPatch.attendees.flatMap((a) => [a.koName, a.enName])
        : []),
      ...(PRESET_SPEAKER_VARIANTS[brief.presetId] ?? []),
    ]),
  );
  const lockedAliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(patchSpeakerNames, lang)
    : {};
  const maskIfProtected = (text: string): string => {
    if (!text) return "";
    if (!protectSpeakerNames || patchSpeakerNames.length === 0) return text;
    return maskLockedSpeakerNamesInText(
      text,
      patchSpeakerNames,
      lang,
      lockedAliasMap,
    );
  };
  const sanitizeQuestionText = (raw: string): string => {
    let clean = raw.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    if (protectSpeakerNames) {
      clean = maskIfProtected(clean);
    }
    if (!validateRepairTextSafety(clean, protectSpeakerNames ? patchSpeakerNames : []).safe) {
      clean = scrubUnsafeRepairText(
        clean,
        protectSpeakerNames ? patchSpeakerNames : [],
        lang,
      );
    }
    return clean;
  };
  const buildSafeRewriteLine = (row: DecisionLedgerRow): string | null => {
    const rawDraft = customMinutesRewrites?.[row.id];
    if (!rawDraft || !rawDraft.trim()) return null;
    const redline = evaluateLiveMinutesRewrite({
      presetId: brief.presetId,
      row,
      draftText: rawDraft,
      lang,
    });
    if (!redline.isEdited || !redline.addedDeltaText) return null;
    let safeText = redline.addedDeltaText;
    if (!validateRepairTextSafety(safeText, patchSpeakerNames).safe) {
      safeText = scrubUnsafeRepairText(safeText, patchSpeakerNames, lang);
    }
    if (!safeText || !validateRepairTextSafety(safeText, patchSpeakerNames).safe) {
      safeText = ko
        ? "실행 전 확인 기준을 직접 보완함"
        : "Pre-check detail edited directly";
    }
    return ko ? `직접 수정: ${safeText}` : `Edited: ${safeText}`;
  };
  const getSafeAttachedQuestion = (row: DecisionLedgerRow): string | null => {
    const rawQ = attachedQuestions?.[row.id]?.trim();
    if (!rawQ) return null;
    const safeQ = sanitizeQuestionText(rawQ);
    return safeQ || null;
  };

  const blocks: MinutesPatchBlock[] = [];
  const unifiedLines: string[] = [];
  const unifiedQuestions: string[] = [];

  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx];
    const rowNum = idx + 1;
    const safeRecorded = maskIfProtected(
      row.recordedAs ||
        (ko ? "기존 회의록 결정 요약" : "Existing minutes summary"),
    );
    const rawDraft = customMinutesRewrites?.[row.id];
    const rewriteRedline =
      rawDraft && rawDraft.trim()
        ? evaluateLiveMinutesRewrite({
            presetId: brief.presetId,
            row,
            draftText: rawDraft,
            lang,
          })
        : null;
    const hasActiveRewrite = Boolean(
      rewriteRedline?.isEdited && rewriteRedline.addedDeltaText,
    );

    const selectedPatchLines: string[] = [];
    if (!hasActiveRewrite && selectedCounterfactuals) {
      for (const cond of row.openConditions) {
        const chosenId = selectedCounterfactuals[cond.id];
        if (!chosenId) continue;
        const opt = resolveSelectedCounterfactualOption(
          cond,
          row.topicTitle,
          chosenId,
          lang,
        );
        if (opt) {
          selectedPatchLines.push(maskIfProtected(opt.patchLine));
        }
      }
    }

    const safeAttachedQ =
      !hasActiveRewrite && selectedPatchLines.length === 0
        ? getSafeAttachedQuestion(row)
        : null;

    const alreadyQualifiedRe =
      /(?:^\s*(?:제안|Proposal)\s*[:：]|\((?:확인\s*필요|to\s+confirm|수정안[^)]*|draft[^)]*)\))/i;

    if (hasActiveRewrite && rawDraft) {
      const safeFullRewrite = maskIfProtected(
        rawDraft.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim(),
      );
      unifiedLines.push(
        alreadyQualifiedRe.test(safeFullRewrite)
          ? `${rowNum}. ${safeFullRewrite}`
          : ko
            ? `${rowNum}. ${safeFullRewrite} (수정안 · 팀 확인 전)`
            : `${rowNum}. ${safeFullRewrite} (Draft edit · awaiting team check)`,
      );
    } else if (selectedPatchLines.length > 0) {
      const draftTag = ko ? "수정안 · 팀 확인 전" : "Draft · unconfirmed";
      const subLines = selectedPatchLines
        .map((line) =>
          alreadyQualifiedRe.test(line)
            ? `   - ${line}`
            : `   - ${line} (${draftTag})`,
        )
        .join("\n");
      unifiedLines.push(`${rowNum}. ${safeRecorded}\n${subLines}`);
    } else if (safeAttachedQ) {
      const qPrefix = ko ? "확인 필요" : "To confirm";
      unifiedLines.push(`${rowNum}. ${safeRecorded}\n   - ${qPrefix}: ${safeAttachedQ}`);
      unifiedQuestions.push(safeAttachedQ);
    } else {
      unifiedLines.push(`${rowNum}. ${safeRecorded}`);
    }
  }

  const unifiedHeader = maskIfProtected(brief.title);
  const unifiedSections: string[] = [];
  if (unifiedHeader) {
    unifiedSections.push(unifiedHeader);
  }
  if (unifiedLines.length > 0) {
    unifiedSections.push(unifiedLines.join("\n"));
  }
  const unifiedPlainText = unifiedSections.join("\n\n");
  const questionsOnlyText =
    unifiedQuestions.length > 0
      ? [
          ko
            ? "시작 전 확인할 질문"
            : "Questions to check before starting",
          ...unifiedQuestions.map((q) => `- ${q}`),
        ].join("\n")
      : "";

  if (hasCounterfactualFilter) {
    for (const row of rows) {
      const rewriteLine = buildSafeRewriteLine(row);
      const chosenLines: string[] = [];
      let isAttachedQuestionBlock = false;
      if (rewriteLine) {
        // An active edited rewrite supersedes stale card selections on the same row.
        chosenLines.push(rewriteLine);
      } else {
        for (const cond of row.openConditions) {
          const chosenId = selectedCounterfactuals[cond.id];
          if (!chosenId) continue;
          const opt = resolveSelectedCounterfactualOption(
            cond,
            row.topicTitle,
            chosenId,
            lang,
          );
          if (opt) {
            chosenLines.push(maskIfProtected(opt.patchLine));
          }
        }
        if (chosenLines.length === 0) {
          const safeQ = getSafeAttachedQuestion(row);
          if (safeQ) {
            chosenLines.push(ko ? `확인 필요: ${safeQ}` : `To confirm: ${safeQ}`);
            isAttachedQuestionBlock = true;
          }
        }
      }
      if (chosenLines.length === 0) continue;
      blocks.push({
        rowId: row.id,
        topicTitle: maskIfProtected(row.topicTitle),
        recordedAs: maskIfProtected(
          row.recordedAs ||
            (ko ? "기존 회의록 결정 요약" : "Existing minutes summary"),
        ),
        addedConditions: chosenLines,
        statusLabel: rewriteLine
          ? ko
            ? "직접 보완됨"
            : "Rewritten"
          : isAttachedQuestionBlock
            ? ko
              ? "확인 질문 붙임 · 팀 확인 전"
              : "Question attached · unconfirmed"
            : ko
              ? "선택한 보완 제안"
              : "Selected proposal",
      });
    }
  } else {
    const targetRows = rows.filter(
      (r) =>
        r.resolution.status !== "resolved" &&
        (r.openConditions.length > 0 ||
          (r.ledgerStatus !== "settled" && r.ledgerStatus !== "aligned") ||
          Boolean(customMinutesRewrites?.[r.id]?.trim()) ||
          Boolean(attachedQuestions?.[r.id]?.trim())),
    );

    for (const row of targetRows) {
      const rewriteLine = buildSafeRewriteLine(row);
      const safeQ = !rewriteLine ? getSafeAttachedQuestion(row) : null;
      const addedConditions = safeQ
        ? [ko ? `확인 필요: ${safeQ}` : `To confirm: ${safeQ}`]
        : row.openConditions.length > 0
          ? row.openConditions.map((c) => maskIfProtected(c.label))
          : [
              ko
                ? "실행 전 기준과 확인 시점 재확인"
                : "Re-confirm criteria and timing before starting",
            ];
      if (rewriteLine) {
        addedConditions.push(rewriteLine);
      }

      const statusLabel = safeQ
        ? ko
          ? "확인 질문 붙임 · 팀 확인 전"
          : "Question attached · unconfirmed"
        : row.ledgerStatus === "contested"
          ? ko
            ? "다르게 본 항목 · 기준 재확인 필요"
            : "Seen differently · needs check"
          : row.ledgerStatus === "pending-recall"
            ? ko
              ? "확인 대기"
              : "Pending check"
            : ko
              ? "보완 확인 필요"
              : "Still to confirm";

      blocks.push({
        rowId: row.id,
        topicTitle: maskIfProtected(row.topicTitle),
        recordedAs: maskIfProtected(
          row.recordedAs ||
            (ko ? "기존 회의록 결정 요약" : "Existing minutes summary"),
        ),
        addedConditions,
        statusLabel,
      });
    }
  }

  const unresolvedOpenRows = rows.filter(
    (r) =>
      r.resolution.status !== "resolved" &&
      (r.openConditions.length > 0 ||
        r.ledgerStatus === "needs-check" ||
        r.ledgerStatus === "contested"),
  );
  const allTrulyResolved = unresolvedOpenRows.length === 0;
  const hasSelfMarkedUncovered = rows.some(
    (r) => r.resolution.status === "resolved" && r.openConditions.length > 0,
  );
  const noStrategySelectedYet =
    hasCounterfactualFilter && blocks.length === 0 && !allTrulyResolved;

  const heading = ko
    ? `### ${unifiedHeader} · 회의록 보완 패치`
    : `### ${unifiedHeader} · Minutes Patch`;

  if (blocks.length === 0) {
    return {
      blocks: [],
      markdownText: `${heading}\n\n${
        noStrategySelectedYet
          ? ko
            ? "> 아직 선택한 보완 제안(+ 칩)이 없어요. 확인할 실행 조건이 남아 있으니 회의록에서 추가할 제안을 골라 주세요."
            : "> No patch proposals (+ chips) selected yet. Open conditions remain—pick a proposal on the note to include it."
          : hasSelfMarkedUncovered
            ? ko
              ? "직접 완료 표시한 줄만 있어 추가할 보완 줄이 없어요."
              : "Only self-marked lines remain—no pending patch lines to add."
            : ko
              ? "모든 실행 조건이 확인 완료되어 추가할 보완 줄이 없어요."
              : "All execution conditions are confirmed—no pending patch lines needed."
      }`,
      unifiedPlainText,
      questionsOnlyText,
    };
  }

  const blockMarkdown = blocks
    .map((block) => {
      if (hasCounterfactualFilter) {
        const addedLines = block.addedConditions
          .map((line) => `> + ${line}`)
          .join("\n");
        if (ko) {
          return [
            `**${block.topicTitle}** (${block.statusLabel})`,
            `> 기존 요약: ${block.recordedAs}`,
            addedLines,
          ].join("\n");
        }
        return [
          `**${block.topicTitle}** (${block.statusLabel})`,
          `> Existing summary: ${block.recordedAs}`,
          addedLines,
        ].join("\n");
      }
      const joinedConditions = block.addedConditions.join(" · ");
      if (ko) {
        return [
          `**${block.topicTitle}** (${block.statusLabel})`,
          `> 기존 요약: ${block.recordedAs}`,
          `> + 보완 확인 필요: ${joinedConditions} (담당·시점 확인 대기)`,
        ].join("\n");
      }
      return [
        `**${block.topicTitle}** (${block.statusLabel})`,
        `> Existing summary: ${block.recordedAs}`,
        `> + Still to confirm: ${joinedConditions} (owner & timing TBD)`,
      ].join("\n");
    })
    .join("\n\n");

  return {
    blocks,
    markdownText: `${heading}\n\n${blockMarkdown}`,
    unifiedPlainText,
    questionsOnlyText,
  };
}

export function getDefaultFollowUpAudience(roleType: RoleKind): FollowUpAudience {
  return roleType === "lead" ? "team-channel" : "lead-1on1";
}

function joinConditionList(items: string[], lang: "en" | "ko"): string {
  if (items.length === 0) {
    return lang === "ko"
      ? "세부 실행 기준과 확인 시점"
      : "check criteria and timing";
  }
  if (items.length === 1) return items[0];
  if (lang === "ko") {
    return `${items.slice(0, -1).join(", ")} 및 ${items[items.length - 1]}`;
  }
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const PRESET_SPEAKER_VARIANTS: Record<string, string[]> = {
  "pilot-direction": [
    "태윤", "지수", "민준", "현아",
    "Taeyun", "Taeyoon", "Jisu", "Jisoo", "Minjun", "Minjoon", "Hyunah", "Hyuna",
  ],
  "design-critique": [
    "동현", "유나", "민서",
    "Donghyun", "Donghyeon", "Yuna", "Yoona", "Minseo",
  ],
  "advisor-scope": [
    "박팀장", "박 팀장", "성민", "서연",
    "Manager Park", "Park", "Sungmin", "Seongmin", "Seoyeon", "Suyeon",
  ],
  "incident-retro": [
    "현석", "진우", "다은", "보람",
    "Hyunseok", "Hyeonseok", "Jinwoo", "Jinu", "Daeun", "Boram",
  ],
};

export function sanitizeContestedReasonForFollowUp(
  rawReason: string,
  speakerNames: string[],
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  let clean = stripCitationTokensLocal(rawReason)
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean) {
    return ko
      ? "실행 전 추가 확인이 필요한 맥락"
      : "additional context worth confirming before starting";
  }

  const sortedSpeakers = Array.from(
    new Set(
      speakerNames
        .map((s) => s.trim())
        .filter((s) => s.length >= 1),
    ),
  ).sort((a, b) => b.length - a.length);

  for (const sp of sortedSpeakers) {
    const re = buildSpeakerMatchRegex(sp, {
      consumeParticles: true,
      global: true,
    });
    if (re) {
      clean = clean.replace(re, ko ? "회의 중" : "during the discussion");
    }
  }

  // Neutralize blame-oriented wording into forward-looking neutral prose
  if (ko) {
    clean = clean
      .replace(/일방적으로|독단적으로/g, "빠르게")
      .replace(/무시(?:했|하고|하|된|돼)/g, "충분히 다루지 못해")
      .replace(/강요(?:했|하고|하)|밀어붙(?:였|이)/g, "서둘러 진행해")
      .replace(/잘못(?:했|하)|책임\s*회피|탓(?:을|이|으로)?/g, "기준이 덜 맞춰져")
      .replace(/(?:회의 중\s*){2,}/g, "회의 중 ");
  } else {
    clean = clean
      .replace(/\b(?:unilaterally|unilateral)\b/gi, "quickly")
      .replace(/\b(?:ignored|dismissed|steamrolled|railroaded|cut\s+off)\b/gi, "moved past quickly")
      .replace(/\b(?:forced|blamed|fault)\b/gi, "rushed")
      .replace(/(?:during the discussion\s*){2,}/gi, "during the discussion ");
  }

  // Strip theory tokens, emojis, and accidental headcount leaks
  clean = clean
    .replace(new RegExp(THEORY_LEAK_RE.source, "g"), "")
    .replace(new RegExp(EMOJI_LEAK_RE.source, "gu"), "");

  const preservedTs: string[] = [];
  clean = clean.replace(TIMESTAMP_PATTERN, (match) => {
    const token = `__TS_${preservedTs.length}__`;
    preservedTs.push(match);
    return token;
  });
  clean = clean.replace(
    new RegExp(HEADCOUNT_LEAK_RE.source, "gi"),
    ko ? "일부" : "some",
  );
  clean = clean.replace(
    /__TS_(\d+)__/g,
    (_, idxStr) => preservedTs[Number(idxStr)] ?? "",
  );

  clean = clean.replace(/\s+/g, " ").trim();
  if (clean.length < 3) {
    return ko
      ? "실행 전 추가 확인이 필요한 맥락"
      : "additional context worth confirming before starting";
  }
  return clean;
}

export function buildRoleFollowUpClauses(
  options: FollowUpDraftOptions,
): RoleFollowUpClausesOutput {
  const {
    rows,
    brief,
    focusProfile,
    audience,
    tone,
    channel,
    includeContestedReason = false,
    neutralMirrorFrame = false,
    selectedCounterfactuals,
    customMinutesRewrites,
    attendeeNames = [],
    parsedTranscript,
    lang,
  } = options;
  const ko = lang === "ko";
  const isLead = focusProfile.roleType === "lead";
  const isGentle = tone === "gentle";
  const hasCounterfactualFilter = selectedCounterfactuals !== undefined;
  const presetSpecForFollowUp = PRESET_META_MAP[brief.presetId];
  const allKnownSpeakers: string[] = Array.from(
    new Set([
      ...attendeeNames,
      ...(parsedTranscript?.speakers.map((s) => s.name) ?? []),
      focusProfile.name,
      ...(presetSpecForFollowUp
        ? presetSpecForFollowUp.attendees.flatMap((a) => [a.koName, a.enName])
        : []),
      ...(PRESET_SPEAKER_VARIANTS[brief.presetId] ?? []),
    ]),
  );

  const selectedPatchClauses: FollowUpClauseItem[] = [];
  const rewriteRowIds = new Set<string>();
  const activeEditedRowIds = new Set<string>();
  if (customMinutesRewrites) {
    for (const row of rows) {
      const rawDraft = customMinutesRewrites[row.id];
      if (!rawDraft || !rawDraft.trim()) continue;
      if (
        evaluateLiveMinutesRewrite({
          presetId: brief.presetId,
          row,
          draftText: rawDraft,
          lang,
        }).isEdited
      ) {
        activeEditedRowIds.add(row.id);
      }
    }
  }
  const seenClauses = new Set<string>();
  if (hasCounterfactualFilter) {
    for (const row of rows) {
      if (activeEditedRowIds.has(row.id)) continue;
      for (const cond of row.openConditions) {
        const chosenId = selectedCounterfactuals[cond.id];
        if (!chosenId) continue;
        const opt = resolveSelectedCounterfactualOption(
          cond,
          row.topicTitle,
          chosenId,
          lang,
        );
        if (
          opt &&
          opt.followUpClause.trim() &&
          !seenClauses.has(opt.followUpClause.trim())
        ) {
          const cleanClause = opt.followUpClause.trim();
          seenClauses.add(cleanClause);
          selectedPatchClauses.push({
            id: `clause-${cond.id}-${opt.id}`,
            rowId: row.id,
            rowOrder: row.order,
            conditionId: cond.id,
            cfId: opt.id,
            text: cleanClause,
            ...(opt.sideCheckBadge ? { sideCheckText: opt.sideCheckBadge } : {}),
            timestamps: [...cond.timestamps],
            turnIds: [...cond.evidenceTurnIds],
            tone: "patch",
          });
        }
      }
    }
  }

  if (customMinutesRewrites) {
    for (const row of rows) {
      const rawDraft = customMinutesRewrites[row.id];
      if (!rawDraft || !rawDraft.trim()) continue;
      const redline = evaluateLiveMinutesRewrite({
        presetId: brief.presetId,
        row,
        draftText: rawDraft,
        lang,
      });
      if (!redline.isEdited || !redline.addedDeltaText) continue;

      const satisfiedConds = redline.checks
        .filter((c) => c.satisfied && c.conditionId)
        .map((c) => c.conditionId as string);
      const targetCondIds =
        satisfiedConds.length > 0
          ? satisfiedConds
          : row.openConditions.map((c) => c.id);

      let safeDelta = redline.addedDeltaText;
      if (!validateRepairTextSafety(safeDelta, allKnownSpeakers).safe) {
        safeDelta = scrubUnsafeRepairText(safeDelta, allKnownSpeakers, lang);
      }
      if (!safeDelta || !validateRepairTextSafety(safeDelta, allKnownSpeakers).safe) {
        safeDelta = ko
          ? "실행 전 확인 기준을 한 줄 더 분명히 맞추는 방향"
          : "tightening the pre-check detail in one line before kickoff";
      }
      const clauseText = ko
        ? isGentle
          ? `회의록 문장은 "${safeDelta}"로 맞춰 두면 어떨지 한 번 확인 부탁드려요.`
          : `회의록 문장을 "${safeDelta}"로 보완해 기준을 맞추고 진행하겠습니다.`
        : isGentle
          ? `Could we confirm updating the note line to "${safeDelta}" before we start?`
          : `I would like to update the note line to "${safeDelta}" so our check criteria stay aligned.`;
      if (seenClauses.has(clauseText)) continue;
      seenClauses.add(clauseText);

      const linkedCond =
        row.openConditions.find(
          (c) => targetCondIds.includes(c.id) && !selectedCounterfactuals?.[c.id],
        ) ??
        row.openConditions.find((c) => targetCondIds.includes(c.id)) ??
        row.openConditions[0];
      rewriteRowIds.add(row.id);
      selectedPatchClauses.push({
        id: `clause-rewrite-${row.id}`,
        rowId: row.id,
        rowOrder: row.order,
        conditionId: linkedCond?.id ?? null,
        cfId: null,
        text: clauseText,
        timestamps: linkedCond ? [...linkedCond.timestamps] : [],
        turnIds: linkedCond ? [...linkedCond.evidenceTurnIds] : [],
        tone: "patch",
      });
    }
  }

  const unresolvedOpenRows = rows.filter(
    (r) =>
      r.resolution.status !== "resolved" &&
      (r.openConditions.length > 0 ||
        r.ledgerStatus === "needs-check" ||
        r.ledgerStatus === "contested"),
  );
  const allTrulyResolved = unresolvedOpenRows.length === 0;
  const hasSelfMarkedUncovered = rows.some(
    (r) => r.resolution.status === "resolved" && r.openConditions.length > 0,
  );
  const hasSelectedPatches = selectedPatchClauses.length > 0;

  if (allTrulyResolved && !hasSelectedPatches) {
    let opener = "";
    let closer = "";
    let plainText = "";

    if (hasSelfMarkedUncovered) {
      if (channel === "spoken") {
        opener = ko
          ? `오늘 "${brief.title}" 항목은 직접 완료 표시해 두었어요. 혹시 빠진 확인 기준이 있으면 시작 전에 알려 주세요.`
          : `I marked the items from "${brief.title}" done on my end. Let me know before kickoff if anything still needs a quick check.`;
        plainText = opener;
      } else if (channel === "email") {
        if (ko) {
          const subject = `제목: [${brief.title}] 직접 완료 표시 공유`;
          const greeting =
            audience === "team-channel" ? "안녕하세요, 팀 여러분." : "안녕하세요.";
          const body = `오늘 "${brief.title}" 항목은 우선 직접 완료 표시해 두었어요. 시작 전에 함께 더 볼 기준이 있다면 편하게 알려 주세요.`;
          opener = body;
          closer = "감사합니다.";
          plainText = [subject, "", greeting, body, "", closer].join("\n");
        } else {
          const subject = `Subject: [${brief.title}] Marked done on my end`;
          const greeting = audience === "team-channel" ? "Hi everyone," : "Hi,";
          const body = `I marked the items from "${brief.title}" done on my end. Let me know before kickoff if anything still needs a quick check.`;
          opener = body;
          closer = "Thanks,";
          plainText = [subject, "", greeting, body, "", closer].join("\n");
        }
      } else {
        opener = ko
          ? `오늘 "${brief.title}" 항목은 직접 완료 표시해 두었어요. 시작 전에 더 맞춰 볼 기준이 있다면 편하게 알려 주세요.`
          : `I marked the items from "${brief.title}" done on my end. Let me know before kickoff if anything still needs a quick check.`;
        plainText = opener;
      }

      return {
        opener,
        clauses: [],
        closer,
        plainText,
        isAllResolved: true,
        hasSelectedPatches: false,
      };
    }

    if (channel === "spoken") {
      opener = ko
        ? isGentle
          ? `오늘 "${brief.title}"에서 짚었던 실행 기준은 모두 정리돼서, 예정된 흐름대로 바로 진행하면 될 것 같아요.`
          : `오늘 "${brief.title}"의 실행 기준이 모두 확인되어 예정된 일정대로 바로 진행하겠습니다.`
        : isGentle
          ? `Everything from "${brief.title}" looks confirmed on my end, so I am ready to move ahead as planned.`
          : `All execution conditions from "${brief.title}" are confirmed, so I will move ahead on the agreed schedule.`;
      plainText = opener;
    } else if (channel === "email") {
      if (ko) {
        const subject = `제목: [${brief.title}] 실행 기준 확인 완료 공유`;
        const greeting =
          audience === "team-channel" ? "안녕하세요, 팀 여러분." : "안녕하세요.";
        const body = isLead
          ? isGentle
            ? `오늘 "${brief.title}"에서 논의한 실행 기준이 모두 확인되어 공유드립니다. 예정된 일정대로 진행하면 될 것 같아요.`
            : `오늘 "${brief.title}"의 실행 기준 확인이 완료되었습니다. 정리된 방향대로 진행하겠습니다.`
          : isGentle
            ? `오늘 "${brief.title}"에서 확인이 필요했던 기준들이 모두 정리되어 공유드립니다. 말씀 주신 방향대로 준비 시작할게요.`
            : `오늘 "${brief.title}" 후속 기준 확인이 완료되어 예정된 범위대로 작업을 시작하겠습니다.`;
        opener = body;
        closer = "감사합니다.";
        plainText = [subject, "", greeting, body, "", closer].join("\n");
      } else {
        const subject = `Subject: [${brief.title}] Execution criteria confirmed`;
        const greeting = audience === "team-channel" ? "Hi everyone," : "Hi,";
        const body = isLead
          ? isGentle
            ? `Quick note after "${brief.title}": all execution conditions are confirmed, so we are good to proceed as planned.`
            : `All execution conditions from "${brief.title}" are confirmed. We will proceed on the planned schedule.`
          : isGentle
            ? `Quick update after "${brief.title}": all execution checks are confirmed, so I will get started as planned.`
            : `All execution checks from "${brief.title}" are confirmed. I am moving ahead with the planned work.`;
        opener = body;
        closer = "Thanks,";
        plainText = [subject, "", greeting, body, "", closer].join("\n");
      }
    } else {
      opener = ko
        ? isLead
          ? isGentle
            ? `오늘 "${brief.title}"에서 짚었던 실행 기준은 모두 확인됐어요. 정리된 방향대로 진행해 보겠습니다.`
            : `오늘 "${brief.title}"의 실행 기준 확인이 완료되었습니다. 예정된 일정대로 진행하겠습니다.`
          : isGentle
            ? `오늘 "${brief.title}"에서 확인이 필요했던 기준들이 모두 정리됐어요. 예정된 방향대로 준비 시작할게요.`
            : `오늘 "${brief.title}" 후속 기준이 모두 확인되어 예정된 범위대로 시작하겠습니다.`
        : isLead
          ? isGentle
            ? `Quick update on "${brief.title}": all execution checks look confirmed, so we are ready to move ahead as planned.`
            : `All execution checks from "${brief.title}" are confirmed. Moving ahead as planned.`
          : isGentle
            ? `Quick update on "${brief.title}": all execution checks are confirmed, so I am ready to start as planned.`
            : `All execution checks from "${brief.title}" are confirmed. Starting the planned work now.`;
      plainText = opener;
    }

    return {
      opener,
      clauses: [],
      closer,
      plainText,
      isAllResolved: true,
      hasSelectedPatches: false,
    };
  }

  const pendingRows = hasSelectedPatches
    ? rows.filter(
        (r) =>
          rewriteRowIds.has(r.id) ||
          r.openConditions.some((c) => Boolean(selectedCounterfactuals?.[c.id])),
      )
    : unresolvedOpenRows;

  const openClauses: FollowUpClauseItem[] = [];
  const conditionLabels: string[] = [];
  const seenLabels = new Set<string>();
  for (const row of pendingRows) {
    for (const cond of row.openConditions) {
      const clean = cond.label.trim();
      if (clean && !seenLabels.has(clean)) {
        seenLabels.add(clean);
        conditionLabels.push(clean);
        openClauses.push({
          id: `clause-open-${cond.id}`,
          rowId: row.id,
          rowOrder: row.order,
          conditionId: cond.id,
          cfId: null,
          text: clean,
          timestamps: [...cond.timestamps],
          turnIds: [...cond.evidenceTurnIds],
          tone: "open",
        });
      }
      if (conditionLabels.length >= 3) break;
    }
    if (conditionLabels.length >= 3) break;
  }

  const conditionsPhrase = joinConditionList(conditionLabels, lang);

  const clauses: FollowUpClauseItem[] = hasSelectedPatches
    ? [...selectedPatchClauses]
    : [...openClauses];

  if (clauses.length === 0 && pendingRows.length > 0) {
    const firstPending = pendingRows[0];
    clauses.push({
      id: `clause-open-${firstPending.id}`,
      rowId: firstPending.id,
      rowOrder: firstPending.order,
      conditionId: null,
      cfId: null,
      text: conditionsPhrase,
      timestamps: [],
      turnIds: [],
      tone: "open",
    });
  }

  let contestedAddendum = "";
  if (includeContestedReason) {
    const contestedRow = pendingRows.find(
      (r) => r.ledgerStatus === "contested" && r.myCounterReason.trim().length > 0,
    );
    if (contestedRow) {
      const reason = sanitizeContestedReasonForFollowUp(
        contestedRow.myCounterReason,
        allKnownSpeakers,
        lang,
      );
      contestedAddendum = ko
        ? isGentle
          ? ` 참고로 제 입장에서는 "${reason}" 부분도 함께 짚고 넘어가면 마음이 편할 것 같아요.`
          : ` 덧붙여 "${reason}" 맥락까지 같이 맞추고 가면 좋겠습니다.`
        : isGentle
          ? ` For context from my side, it would also help to account for "${reason}".`
          : ` From my side, we should also factor in "${reason}".`;
      const primaryCond = contestedRow.openConditions[0];
      clauses.push({
        id: `clause-contested-${contestedRow.id}`,
        rowId: contestedRow.id,
        rowOrder: contestedRow.order,
        conditionId: null,
        cfId: null,
        text: contestedAddendum.trim(),
        timestamps: primaryCond ? [...primaryCond.timestamps] : [],
        turnIds: primaryCond ? [...primaryCond.evidenceTurnIds] : [],
        tone: "contested",
      });
    }
  }

  const openerKo =
    isLead && audience === "team-channel"
      ? isGentle
        ? `오늘 "${brief.title}"에서 큰 방향을 잡았는데, 본격적으로 시작하기 전에 몇 가지만 가볍게 같이 맞추고 가고 싶어요.`
        : `오늘 "${brief.title}" 방향을 바탕으로, 실행에 들어가기 전 아래 기준만 먼저 확정하고 가려 합니다.`
      : isLead && audience === "lead-1on1"
        ? isGentle
          ? `오늘 "${brief.title}"에서 정한 흐름이 현장에서 어긋나지 않게, 진행 전 몇 가지만 잠깐 맞춰 보고 싶어요.`
          : `오늘 "${brief.title}" 이후 실행 리스크를 줄이려고 아래 기준만 직접 맞추고 가려 합니다.`
        : isLead && audience === "owner-peer"
          ? isGentle
            ? `오늘 "${brief.title}" 관련해서 바로 맡아 주신 부분이 무리 없이 굴러가도록, 몇 가지만 미리 맞춰 두고 싶어요.`
            : `오늘 "${brief.title}" 실행 담당 진행 전에 아래 확인 기준과 시점만 명확히 맞춰 두겠습니다.`
          : !isLead && audience === "team-channel"
            ? isGentle
              ? `오늘 "${brief.title}"에서 정한 방향을 잘 맞춰 가려고, 시작 전에 확인이 필요한 기준 몇 가지만 조심스럽게 남겨 봅니다.`
              : `오늘 "${brief.title}" 방향대로 준비하면서, 실행 전에 함께 맞춰 두면 좋을 확인 항목을 공유합니다.`
            : !isLead && audience === "lead-1on1"
              ? isGentle
                ? `오늘 "${brief.title}" 방향대로 준비하는 중에, 미리 기준만 맞춰 두면 일정 안에 매끄럽게 갈 것 같아 잠깐 여쭤봅니다.`
                : `오늘 "${brief.title}" 후속 준비를 일정 안에 맞추기 위해 아래 확인 기준만 먼저 여쭙고자 합니다.`
              : isGentle
                ? `오늘 "${brief.title}" 이후 같이 이어갈 작업을 준비하면서, 서로 기준이 어긋나지 않게 몇 가지만 가볍게 맞춰 보고 싶어요.`
                : `오늘 "${brief.title}" 후속 작업을 시작하기 전에 아래 실행 기준과 시점만 함께 맞추고 싶습니다.`;

  const openerEn =
    isLead && audience === "team-channel"
      ? isGentle
        ? `Following up on "${brief.title}", I want to quickly check a couple of open details with everyone before we kick off.`
        : `Following up on "${brief.title}", let's pin down these execution checks across the team before starting.`
      : isLead && audience === "lead-1on1"
        ? isGentle
          ? `After "${brief.title}", could we do a quick check-in to make sure our open details line up smoothly before we start?`
          : `After "${brief.title}", let's align directly on these open execution checks before moving ahead.`
        : isLead && audience === "owner-peer"
          ? isGentle
            ? `Following "${brief.title}", I want to make sure the workload and guardrails feel realistic before you dive in.`
            : `Before starting work from "${brief.title}", let's confirm these exact guardrails and timing.`
          : !isLead && audience === "team-channel"
            ? isGentle
              ? `To help us deliver smoothly on "${brief.title}", I wanted to share a couple of open conditions worth pinning down first.`
              : `As we prepare next steps from "${brief.title}", here are the open criteria we should confirm before starting.`
            : !isLead && audience === "lead-1on1"
              ? isGentle
                ? `As I prepare next steps from "${brief.title}", checking a couple of quick details with you now would keep our timeline clean.`
                : `To stay on schedule after "${brief.title}", I'd like to confirm these exact checks with you before starting.`
              : isGentle
                ? `As we coordinate next steps from "${brief.title}", could we quickly align on a couple of details so nothing slips between us?`
                : `Before kicking off next steps from "${brief.title}", let's align on these specific checks and timing.`;

  const neutralOpenerKo = isGentle
    ? `오늘 "${brief.title}" 회의록을 정리해 보니, 시작 전에 아래 항목만 같이 맞춰 두면 내일 엇갈림을 줄일 수 있어 공유드려요.`
    : `오늘 "${brief.title}" 회의록 점검 결과, 실행 전 아래 항목의 순서와 기준만 확정하면 바로 진행할 수 있습니다.`;
  const neutralSlackOpenerKo = isGentle
    ? `[${brief.title}] 시작 전 아래 순서만 같이 확인 부탁드려요.`
    : `[${brief.title}] 시작 전 아래 확인 사항만 맞춰 두고 진행해요.`;
  const neutralCloserKo = isGentle
    ? "시작 전에 한 번만 훑어보고 의견 주시면 바로 반영해 둘게요."
    : "오늘 중 확인 주시면 확정본으로 정리해 두겠습니다.";

  const neutralOpenerEn = isGentle
    ? `Sharing a quick notes check from "${brief.title}" — lining up these details before we start will help us avoid mixed next steps tomorrow.`
    : `Notes check from "${brief.title}": locking these open conditions before kickoff will keep tomorrow's work aligned.`;
  const neutralSlackOpenerEn = isGentle
    ? `[${brief.title}] Quick check on these steps before we start tomorrow:`
    : `[${brief.title}] Let's confirm these steps before kicking off:`;
  const neutralCloserEn = isGentle
    ? "Take a quick look before kickoff and reply if anything should be adjusted."
    : "Please confirm these details today so we can finalize the notes.";

  const effectiveOpenerKo = neutralMirrorFrame ? neutralOpenerKo : openerKo;
  const effectiveOpenerEn = neutralMirrorFrame ? neutralOpenerEn : openerEn;
  const effectiveSlackOpenerKo = neutralMirrorFrame
    ? neutralSlackOpenerKo
    : openerKo;
  const effectiveSlackOpenerEn = neutralMirrorFrame
    ? neutralSlackOpenerEn
    : openerEn;

  const selectedTexts = selectedPatchClauses.map((c) => c.text);

  const askKo = hasSelectedPatches
    ? selectedTexts.join(" ")
    : isGentle
      ? `구체적으로는 ${conditionsPhrase} 부분을 언제 어떤 기준으로 확인할지 함께 정해 볼 수 있을까요?`
      : `확인할 항목은 ${conditionsPhrase}입니다. 시작 전에 적용할 기준과 확인 시점을 정해 주세요.`;

  const askEn = hasSelectedPatches
    ? selectedTexts.join(" ")
    : isGentle
      ? `Specifically, could we agree on criteria and timing for ${conditionsPhrase}?`
      : `Specifically, let's lock clear criteria and timing for ${conditionsPhrase} before kickoff.`;

  if (channel === "spoken") {
    const opener = ko ? effectiveOpenerKo : effectiveOpenerEn;
    const closer = neutralMirrorFrame
      ? ko
        ? neutralCloserKo
        : neutralCloserEn
      : "";
    const baseSpoken = ko
      ? `${effectiveOpenerKo} ${askKo}${contestedAddendum}`
      : `${effectiveOpenerEn} ${askEn}${contestedAddendum}`;
    const plainText = closer ? `${baseSpoken} ${closer}` : baseSpoken;
    return {
      opener,
      clauses,
      closer,
      plainText,
      isAllResolved: false,
      hasSelectedPatches,
    };
  }

  if (channel === "email") {
    if (ko) {
      const subject = neutralMirrorFrame
        ? `제목: [${brief.title}] 회의록 점검 · 시작 전 확인 항목`
        : `제목: [${brief.title}] 실행 전 확인이 필요한 기준 안내`;
      const greeting =
        audience === "team-channel" ? "안녕하세요, 팀 여러분." : "안녕하세요.";
      const bullets = hasSelectedPatches
        ? selectedTexts.map((item) => `- ${item}`).join("\n")
        : conditionLabels.length > 0
          ? conditionLabels.map((item) => `- ${item}`).join("\n")
          : `- ${conditionsPhrase}`;
      const closingAsk = neutralMirrorFrame
        ? neutralCloserKo
        : isGentle
          ? "바쁘시겠지만 시작 전에 위 항목의 기준과 확인 시점을 짧게 맞춰 볼 수 있으면 좋겠습니다."
          : "실행 일정이 어긋나지 않도록 위 항목의 기준과 시점을 오늘 중 확인 부탁드립니다.";
      const plainText = [
        subject,
        "",
        greeting,
        effectiveOpenerKo,
        "",
        bullets,
        contestedAddendum ? contestedAddendum.trim() : "",
        closingAsk,
        "",
        "감사합니다.",
      ]
        .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
        .join("\n");
      return {
        opener: effectiveOpenerKo,
        clauses,
        closer: closingAsk,
        plainText,
        isAllResolved: false,
        hasSelectedPatches,
      };
    }

    const subject = neutralMirrorFrame
      ? `Subject: [${brief.title}] Notes check before kickoff`
      : `Subject: [${brief.title}] Quick check on open execution criteria`;
    const greeting = audience === "team-channel" ? "Hi everyone," : "Hi,";
    const bullets = hasSelectedPatches
      ? selectedTexts.map((item) => `- ${item}`).join("\n")
      : conditionLabels.length > 0
        ? conditionLabels.map((item) => `- ${item}`).join("\n")
        : `- ${conditionsPhrase}`;
    const closingAsk = neutralMirrorFrame
      ? neutralCloserEn
      : isGentle
        ? "Could we confirm the check criteria and timing for the items above before starting?"
        : "Please let me know what criteria and timing we should lock for the items above before kickoff.";
    const plainText = [
      subject,
      "",
      greeting,
      effectiveOpenerEn,
      "",
      bullets,
      contestedAddendum ? contestedAddendum.trim() : "",
      closingAsk,
      "",
      "Thanks,",
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n");
    return {
      opener: effectiveOpenerEn,
      clauses,
      closer: closingAsk,
      plainText,
      isAllResolved: false,
      hasSelectedPatches,
    };
  }

  // Default: slack
  if (ko) {
    const bulletBlock = hasSelectedPatches
      ? selectedTexts.map((item) => `• ${item}`).join("\n")
      : conditionLabels.length > 0
        ? conditionLabels.map((item) => `• ${item}`).join("\n")
        : `• ${conditionsPhrase}`;
    const tail = neutralMirrorFrame
      ? neutralCloserKo
      : isGentle
        ? "시작 전에 위 기준과 시점만 짧게 맞춰 볼 수 있을까요?"
        : "실행 전에 위 항목 기준과 확인 시점만 확정하고 넘어가시죠.";
    const plainText = [
      effectiveSlackOpenerKo,
      bulletBlock,
      contestedAddendum ? contestedAddendum.trim() : "",
      tail,
    ]
      .filter(Boolean)
      .join("\n");
    return {
      opener: effectiveSlackOpenerKo,
      clauses,
      closer: tail,
      plainText,
      isAllResolved: false,
      hasSelectedPatches,
    };
  }

  const bulletBlock = hasSelectedPatches
    ? selectedTexts.map((item) => `- ${item}`).join("\n")
    : conditionLabels.length > 0
      ? conditionLabels.map((item) => `- ${item}`).join("\n")
      : `- ${conditionsPhrase}`;
  const tail = neutralMirrorFrame
    ? neutralCloserEn
    : isGentle
      ? "Could we align briefly on the criteria and timing for these before we start?"
      : "Let's lock criteria and timing on these items before starting.";
  const plainText = [
    effectiveSlackOpenerEn,
    bulletBlock,
    contestedAddendum ? contestedAddendum.trim() : "",
    tail,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    opener: effectiveSlackOpenerEn,
    clauses,
    closer: tail,
    plainText,
    isAllResolved: false,
    hasSelectedPatches,
  };
}

export function buildRoleFollowUpDraft(options: FollowUpDraftOptions): string {
  return buildRoleFollowUpClauses(options).plainText;
}

export function validateRepairTextSafety(
  text: string,
  otherSpeakerNames: string[],
): { safe: boolean; violations: string[] } {
  const violations: string[] = [];
  const seenSpeakers = new Set<string>();

  for (const rawName of otherSpeakerNames) {
    const name = rawName.trim();
    if (name.length < 1) continue;
    const key = name.toLowerCase();
    if (seenSpeakers.has(key)) continue;
    if (containsSpeakerName(text, name)) {
      seenSpeakers.add(key);
      violations.push(`speaker-leak:${name}`);
    }
  }

  const withoutTimestamps = text.replace(TIMESTAMP_PATTERN, " ");
  if (HEADCOUNT_LEAK_RE.test(withoutTimestamps)) {
    violations.push("headcount-leak");
  }

  if (THEORY_LEAK_RE.test(text)) {
    violations.push("theory-leak");
  }

  if (EMOJI_LEAK_RE.test(text)) {
    violations.push("emoji-leak");
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

const KNOWN_STANCE_CHIPS = new Set([
  "일정 안에 결론 내리기",
  "불필요한 마찰 줄이기",
  "걱정을 완충해 전달",
  "흐름 따라 반응",
  "Keep schedule & decide",
  "Avoid unnecessary friction",
  "Soften concerns politely",
  "Follow the room flow",
  "preset-stance",
  "custom",
]);

function countCitationTimestampsLocal(text: string): number {
  const matches = text.match(CITATION_TOKEN_RE);
  return matches ? matches.length : 0;
}

export type SanitizedStudyReflection = {
  stance: MomentStance;
  refined: boolean;
  intent: string;
  context: string;
  hasIntent: boolean;
  rationaleLength: number;
  citationCount: number;
};

export type SanitizedStudyAuditItem = {
  momentId: string;
  timestamp: string;
  title: string;
  counterRationale: string;
  rationaleLength: number;
  citationCount: number;
  applied: boolean;
};

export type SanitizedStudyTrigger = {
  id: string;
  whenCue: string;
  thenMove: string;
  isCustomEdited: boolean;
};

export type SanitizedStudyCheckIn = {
  outcome: "unset" | "tried" | "missed" | "no-chance";
  note: string;
  noteLength: number;
  saved: boolean;
};

export function sanitizeStudyExportFields(params: {
  speakerOrder: string[];
  participantId: string;
  focusPerson: string;
  prediction: UserPrediction;
  reflections: Record<
    string,
    { stance: MomentStance; intent: string; context: string; refined: boolean }
  >;
  moments: Array<{ id: string; timestampStart: string; timestampEnd: string }>;
  chosenTrigger: { id: string; whenCue: string; thenMove: string } | null;
  customWhenCue: string;
  customThenMove: string;
  checkIn: {
    outcome: "unset" | "tried" | "missed" | "no-chance";
    note: string;
    saved: boolean;
  };
}): {
  participantId: string;
  focusPerson: string;
  prediction: UserPrediction;
  reflections: Record<string, SanitizedStudyReflection>;
  contestedAuditTrail: SanitizedStudyAuditItem[];
  chosenTrigger: SanitizedStudyTrigger | null;
  checkIn: SanitizedStudyCheckIn;
} {
  const slotMap = new Map<string, string>();
  params.speakerOrder.forEach((sp, idx) => {
    const key = sp.trim().toLowerCase();
    if (key && !slotMap.has(key)) {
      slotMap.set(key, `speaker-${idx + 1}`);
    }
  });

  const mapSpeakerToSlot = (raw: string): string => {
    const key = raw.trim().toLowerCase();
    if (!key) return "none";
    return slotMap.get(key) ?? "speaker-other";
  };

  const sanitizeStance = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    return KNOWN_STANCE_CHIPS.has(trimmed) ? trimmed : "custom";
  };

  const sanitizedReflections: Record<string, SanitizedStudyReflection> = {};
  for (const [momentId, r] of Object.entries(params.reflections)) {
    sanitizedReflections[momentId] = {
      stance: r.stance,
      refined: Boolean(r.refined),
      intent: "",
      context: "",
      hasIntent: Boolean((r.intent ?? "").trim()),
      rationaleLength: stripCitationTokensLocal(r.context ?? "").length,
      citationCount: countCitationTimestampsLocal(r.context ?? ""),
    };
  }

  const contestedAuditTrail: SanitizedStudyAuditItem[] = Object.entries(
    params.reflections,
  )
    .filter(([, r]) => r.stance === "contested")
    .map(([momentId, r]) => {
      const m = params.moments.find((item) => item.id === momentId);
      const rawReason = (r.context ?? "").trim() || (r.intent ?? "").trim();
      return {
        momentId,
        timestamp: m ? `${m.timestampStart}-${m.timestampEnd}` : "",
        title: "",
        counterRationale: "",
        rationaleLength: stripCitationTokensLocal(rawReason).length,
        citationCount: countCitationTimestampsLocal(rawReason),
        applied: Boolean(r.refined),
      };
    });

  const chosenTrigger: SanitizedStudyTrigger | null = params.chosenTrigger
    ? {
        id: params.chosenTrigger.id,
        whenCue: "",
        thenMove: "",
        isCustomEdited: Boolean(
          (params.customWhenCue.trim() &&
            params.customWhenCue.trim() !== params.chosenTrigger.whenCue.trim()) ||
            (params.customThenMove.trim() &&
              params.customThenMove.trim() !== params.chosenTrigger.thenMove.trim()),
        ),
      }
    : null;

  return {
    participantId: params.participantId.trim() || "anon",
    focusPerson: mapSpeakerToSlot(params.focusPerson),
    prediction: {
      predictedDissentClosed: params.prediction.predictedDissentClosed,
      predictedQuietSpeaker: mapSpeakerToSlot(
        params.prediction.predictedQuietSpeaker,
      ),
      intendedStance: sanitizeStance(params.prediction.intendedStance),
      intendedNote: "",
      markedTurnIds: [...params.prediction.markedTurnIds],
      pinFeels: { ...params.prediction.pinFeels },
      peekedTranscript: Boolean(params.prediction.peekedTranscript),
    },
    reflections: sanitizedReflections,
    contestedAuditTrail,
    chosenTrigger,
    checkIn: {
      outcome: params.checkIn.outcome,
      note: "",
      noteLength: params.checkIn.note.trim().length,
      saved: Boolean(params.checkIn.saved),
    },
  };
}

export function computeTranscriptSwitchPatch(params: {
  prevPresetId: string;
  prevTranscriptHash?: string;
  nextTranscript: string;
  prevFocusPerson: string;
  prevMeetingGoal: string;
  prevDecisionNeeded: string;
  prevRole: string;
  prevHierarchy: string;
}): {
  nextPresetId: string;
  nextHash: string;
  shouldInvalidateSession: boolean;
  nextFocusPerson: string;
  nextMeetingGoal: string;
  nextDecisionNeeded: string;
  nextRole: string;
  nextHierarchy: string;
} {
  const nextParsed = parseTranscript(params.nextTranscript);
  const nextHash = computeTranscriptHash(nextParsed.turns);
  const matchedPresetId = matchExactPresetId(nextParsed.turns);
  const nextPresetId = matchedPresetId ?? "custom";

  let nextMeetingGoal = params.prevMeetingGoal;
  let nextDecisionNeeded = params.prevDecisionNeeded;
  let nextRole = params.prevRole;
  let nextHierarchy = params.prevHierarchy;

  if (!matchedPresetId) {
    if (
      TRANSCRIPT_PRESETS.some(
        (p) =>
          p.meetingGoalKo === params.prevMeetingGoal ||
          p.meetingGoalEn === params.prevMeetingGoal,
      )
    ) {
      nextMeetingGoal = "";
    }
    if (
      TRANSCRIPT_PRESETS.some(
        (p) =>
          getPresetBriefBundle(p.id, "ko").brief.decisionNeeded ===
            params.prevDecisionNeeded ||
          getPresetBriefBundle(p.id, "en").brief.decisionNeeded ===
            params.prevDecisionNeeded,
      )
    ) {
      nextDecisionNeeded = "";
    }
    if (
      TRANSCRIPT_PRESETS.some(
        (p) => p.roleKo === params.prevRole || p.roleEn === params.prevRole,
      )
    ) {
      nextRole = "";
    }
    if (
      TRANSCRIPT_PRESETS.some(
        (p) =>
          p.hierarchyKo === params.prevHierarchy ||
          p.hierarchyEn === params.prevHierarchy,
      )
    ) {
      nextHierarchy = "";
    }
  }

  const shouldInvalidateSession =
    (params.prevTranscriptHash !== undefined &&
      nextHash !== params.prevTranscriptHash) ||
    nextPresetId !== params.prevPresetId ||
    !matchedPresetId;

  const focusValid =
    params.prevFocusPerson.trim().length > 0 &&
    nextParsed.speakers.some((sp) =>
      isSameSpeakerName(sp.name, params.prevFocusPerson),
    );
  const nextFocusPerson = focusValid
    ? params.prevFocusPerson
    : (nextParsed.speakers[0]?.name ?? "");

  return {
    nextPresetId,
    nextHash,
    shouldInvalidateSession,
    nextFocusPerson,
    nextMeetingGoal,
    nextDecisionNeeded,
    nextRole,
    nextHierarchy,
  };
}

export function shouldResetOnIdentitySwitch(params: {
  prevCondition: string | null;
  nextCondition: string | null;
  prevPid: string;
  nextPid: string;
  prevTeam: string;
  nextTeam: string;
  hasActiveProgress: boolean;
}): boolean {
  if (params.prevCondition !== params.nextCondition) {
    return true;
  }
  const pidChanged = params.prevPid.trim() !== params.nextPid.trim();
  const teamChanged = params.prevTeam.trim() !== params.nextTeam.trim();
  return (pidChanged || teamChanged) && params.hasActiveProgress;
}

export function computeSessionStartTelemetryCount(params: {
  preserveExampleSkimCount?: boolean;
  prevExampleSkimOpenedCount: number;
}): number {
  if (params.preserveExampleSkimCount) {
    return Math.max(0, Math.floor(params.prevExampleSkimOpenedCount));
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* R4: Per-Topic Execution Collision & Counterfactual Repair Engine    */
/* ------------------------------------------------------------------ */

type LocalizedActionOptionSpec = {
  id: string;
  label: LocalizedText;
  shortPair: {
    ko: [string, string];
    en: [string, string];
  };
  trackVisual: {
    firstStep: LocalizedText;
    secondStep?: LocalizedText;
  };
  impliedFeel: TopicFeel;
  impliedPlan: NextActionPlan;
  polarity: "proceed" | "gate" | "defer" | "unsure";
};

type PresetTopicExecutionSpec = {
  dimension: CollisionDimension;
  questionPrompt: LocalizedText;
  altTrack: {
    firstStep: LocalizedText;
    secondStep?: LocalizedText;
  };
  actionOptions: [
    LocalizedActionOptionSpec,
    LocalizedActionOptionSpec,
    LocalizedActionOptionSpec,
    LocalizedActionOptionSpec,
  ];
};

type LocalizedCounterfactualSpec = {
  id: string;
  posture?: "gate" | "parallel";
  requiredProbeStance: "gate" | "proceed" | "clarify" | "unverifiable";
  chipLabel: LocalizedText;
  patchLine: LocalizedText;
  followUpClause: LocalizedText;
  resolvedTrack: {
    firstStep: LocalizedText;
    secondStep?: LocalizedText;
  };
  effectBadge: LocalizedText;
  sideCheckBadge?: LocalizedText;
};

const PRESET_EXECUTION_SPECS: Record<string, Record<string, PresetTopicExecutionSpec>> = {
  "pilot-direction": {
    "topic-1": {
      dimension: "order",
      questionPrompt: { ko: "내일 무엇부터 할까요?", en: "What starts tomorrow?" },
      altTrack: {
        firstStep: { ko: "좌석·마이크 확인", en: "Check chairs & mics" },
        secondStep: { ko: "안내 메일 발송", en: "Send invites" },
      },
      actionOptions: [
        {
          id: "p1-build-now",
          label: { ko: "안내부터 발송", en: "Send invites now" },
          shortPair: { ko: ["발송", "정리"], en: ["Send", "Fix later"] },
          trackVisual: {
            firstStep: { ko: "안내 메일 발송", en: "Send invites" },
            secondStep: { ko: "행사 날 현장 정리", en: "Fix on the day" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p1-validate-first",
          label: { ko: "사전 확인부터", en: "Check room first" },
          shortPair: { ko: ["확인", "발송"], en: ["Check", "Send"] },
          trackVisual: {
            firstStep: { ko: "좌석·마이크 확인", en: "Check chairs & mics" },
            secondStep: { ko: "안내 메일 발송", en: "Send invites" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p1-wait",
          label: { ko: "장소 재논의", en: "Reopen venue" },
          shortPair: { ko: ["재논의", "확정"], en: ["Reopen", "Lock"] },
          trackVisual: {
            firstStep: { ko: "장소 재논의", en: "Reopen venue" },
            secondStep: { ko: "일정 확정", en: "Lock venue" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "안내에 뭘 담을까요?", en: "What goes in invites?" },
      altTrack: {
        firstStep: { ko: "주차·길 안내 추가", en: "Add directions" },
        secondStep: { ko: "라운지 진행", en: "Host in lounge" },
      },
      actionOptions: [
        {
          id: "p2-a-only",
          label: { ko: "장소만 안내", en: "Venue only" },
          shortPair: { ko: ["공지", "준비"], en: ["Post", "Prep"] },
          trackVisual: {
            firstStep: { ko: "라운지 공지", en: "Announce lounge" },
            secondStep: { ko: "행사 준비", en: "Start prep" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p2-keep-split",
          label: { ko: "주차·길 안내 같이", en: "Add directions" },
          shortPair: { ko: ["약도", "공지"], en: ["Map", "Post"] },
          trackVisual: {
            firstStep: { ko: "주차·길 안내", en: "Parking guide" },
            secondStep: { ko: "라운지 공지", en: "Send lounge info" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p2-reopen",
          label: { ko: "카페 재검토", en: "Revisit cafe" },
          shortPair: { ko: ["재검토", "확정"], en: ["Revisit", "Lock"] },
          trackVisual: {
            firstStep: { ko: "외부 카페 재검토", en: "Revisit cafe" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "timing",
      questionPrompt: { ko: "인원·질문 순서는?", en: "Cap & question order?" },
      altTrack: {
        firstStep: { ko: "인원 기준 확정", en: "Set guest cap" },
        secondStep: { ko: "신청 열기", en: "Open sign-ups" },
      },
      actionOptions: [
        {
          id: "p3-screen-only",
          label: { ko: "순서만 고정", en: "Keep order" },
          shortPair: { ko: ["순서", "보완"], en: ["Order", "Tweak"] },
          trackVisual: {
            firstStep: { ko: "진행 순서 확정", en: "Set the order" },
            secondStep: { ko: "다음 주 보완", en: "Tweak later" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p3-bias-first",
          label: { ko: "인원 기준부터", en: "Set guest cap" },
          shortPair: { ko: ["정원", "신청"], en: ["Cap", "Open"] },
          trackVisual: {
            firstStep: { ko: "인원 기준", en: "Guest cap" },
            secondStep: { ko: "행사 준비", en: "Prep event" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p3-ask-again",
          label: { ko: "질문 먼저 듣기", en: "Take questions" },
          shortPair: { ko: ["질문", "마무리"], en: ["Q&A", "Wrap"] },
          trackVisual: {
            firstStep: { ko: "현장 질문 듣기", en: "Take questions" },
            secondStep: { ko: "순서 마무리", en: "Then wrap up" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
  },
  "design-critique": {
    "topic-1": {
      dimension: "scope",
      questionPrompt: { ko: "상단 3단계 안내는?", en: "Top 3-step guide plan?" },
      altTrack: {
        firstStep: { ko: "문구 길이 점검", en: "Test short text" },
        secondStep: { ko: "페이지 반영", en: "Publish guide" },
      },
      actionOptions: [
        {
          id: "c1-ship-as-is",
          label: { ko: "그대로 게시", en: "Publish as-is" },
          shortPair: { ko: ["반영", "게시"], en: ["Add", "Publish"] },
          trackVisual: {
            firstStep: { ko: "3단계 반영", en: "Add 3 steps" },
            secondStep: { ko: "바로 게시", en: "Publish" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c1-trim-copy",
          label: { ko: "문구 점검 후", en: "Check length" },
          shortPair: { ko: ["길이", "게시"], en: ["Trim", "Publish"] },
          trackVisual: {
            firstStep: { ko: "글 길이 점검", en: "Length check" },
            secondStep: { ko: "페이지 반영", en: "Publish guide" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c1-rethink",
          label: { ko: "구성 재논의", en: "Rethink top" },
          shortPair: { ko: ["배치", "비교"], en: ["Rethink", "Compare"] },
          trackVisual: {
            firstStep: { ko: "다른 배치 비교", en: "Compare layout" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "c1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "timing",
      questionPrompt: { ko: "쿠폰 팝업 시점은?", en: "When does pop-up show?" },
      altTrack: {
        firstStep: { ko: "바로 닫을 때 기준", en: "Set hold rule" },
        secondStep: { ko: "팝업 시점 결정", en: "Pick timing" },
      },
      actionOptions: [
        {
          id: "c2-signup-now",
          label: { ko: "열자마자 노출", en: "Show right away" },
          shortPair: { ko: ["노출", "확인"], en: ["Show", "Watch"] },
          trackVisual: {
            firstStep: { ko: "첫 화면 쿠폰 팝업", en: "Pop-up right away" },
            secondStep: { ko: "클릭 반응 확인", en: "Watch clicks" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c2-rollback-rule",
          label: { ko: "미룰 기준 먼저", en: "Set hold rule" },
          shortPair: { ko: ["기준", "노출"], en: ["Rule", "Show"] },
          trackVisual: {
            firstStep: { ko: "바로 닫을 때 기준", en: "Set hold rule" },
            secondStep: { ko: "팝업 시점 결정", en: "Pick timing" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c2-after-task",
          label: { ko: "둘러본 뒤 노출", en: "After one item" },
          shortPair: { ko: ["둘러봄", "노출"], en: ["Browse", "Show"] },
          trackVisual: {
            firstStep: { ko: "상품 둘러본 뒤", en: "After one item" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "c2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "owner",
      questionPrompt: { ko: "문구·이미지 담당은?", en: "Who edits copy & art?" },
      altTrack: {
        firstStep: { ko: "초안 공유·수정", en: "Joint edit pass" },
        secondStep: { ko: "최종 게시", en: "Publish" },
      },
      actionOptions: [
        {
          id: "c3-solo-draft",
          label: { ko: "초안 혼자 완성", en: "Single draft" },
          shortPair: { ko: ["초안", "확인"], en: ["Draft", "Glance"] },
          trackVisual: {
            firstStep: { ko: "초안 완료", en: "Full draft" },
            secondStep: { ko: "직전 확인", en: "Last check" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c3-mid-review",
          label: { ko: "중간 공동 수정", en: "Mid edit pass" },
          shortPair: { ko: ["수정", "게시"], en: ["Edit", "Publish"] },
          trackVisual: {
            firstStep: { ko: "문구·이미지 수정", en: "Edit pass" },
            secondStep: { ko: "최종 게시", en: "Publish" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c3-resplit",
          label: { ko: "역할 다시 나누기", en: "Re-split roles" },
          shortPair: { ko: ["분담", "진행"], en: ["Split", "Start"] },
          trackVisual: {
            firstStep: { ko: "담당 재분배", en: "Split work" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "c3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
  },
  "advisor-scope": {
    "topic-1": {
      dimension: "scope",
      questionPrompt: { ko: "저녁 퀴즈 진행은?", en: "Evening quiz plan?" },
      altTrack: {
        firstStep: { ko: "줄일 순서 합의", en: "Pick what to trim" },
        secondStep: { ko: "퀴즈 분담 확정", en: "Split quiz prep" },
      },
      actionOptions: [
        {
          id: "a1-run-all-3",
          label: { ko: "퀴즈 바로 추가", en: "Add quiz now" },
          shortPair: { ko: ["추가", "진행"], en: ["Add", "Run"] },
          trackVisual: {
            firstStep: { ko: "저녁 퀴즈 추가", en: "Add evening quiz" },
            secondStep: { ko: "전체 일정 진행", en: "Run full plan" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a1-trim-first",
          label: { ko: "줄일 것 먼저", en: "Trim first" },
          shortPair: { ko: ["축소", "분담"], en: ["Trim", "Split"] },
          trackVisual: {
            firstStep: { ko: "줄일 순서 합의", en: "Pick what to trim" },
            secondStep: { ko: "퀴즈 분담 확정", en: "Split quiz prep" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a1-keep-2",
          label: { ko: "기존 일정만", en: "Reopen scope" },
          shortPair: { ko: ["제외", "유지"], en: ["Skip", "Keep"] },
          trackVisual: {
            firstStep: { ko: "퀴즈 제외 검토", en: "Keep base plan" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "토론 질문 분량은?", en: "Discussion question plan?" },
      altTrack: {
        firstStep: { ko: "건너뛸 순서 정하기", en: "Rank skip order" },
        secondStep: { ko: "금요 일정표 공유", en: "Share Fri draft" },
      },
      actionOptions: [
        {
          id: "a2-full-prompts",
          label: { ko: "전 질문 유지", en: "Keep all Qs" },
          shortPair: { ko: ["유지", "공유"], en: ["Keep", "Share"] },
          trackVisual: {
            firstStep: { ko: "전체 질문 유지", en: "All questions" },
            secondStep: { ko: "금요 공유", en: "Fri share" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a2-cap-time",
          label: { ko: "건너뛸 순서 먼저", en: "Set skip order" },
          shortPair: { ko: ["순위", "작성"], en: ["Rank", "Draft"] },
          trackVisual: {
            firstStep: { ko: "질문 우선순위", en: "Skip priority" },
            secondStep: { ko: "일정표 작성", en: "Draft schedule" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a2-trim-qs",
          label: { ko: "질문 수 줄이기", en: "Trim questions" },
          shortPair: { ko: ["핵심", "진행"], en: ["Core", "Run"] },
          trackVisual: {
            firstStep: { ko: "핵심 질문만", en: "Core Qs only" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "timing",
      questionPrompt: { ko: "강당 예약 지연 대비는?", en: "Hall delay plan?" },
      altTrack: {
        firstStep: { ko: "대체 공간 기준일", en: "Backup cutoff" },
        secondStep: { ko: "공간 전환", en: "Switch room" },
      },
      actionOptions: [
        {
          id: "a3-expedite-only",
          label: { ko: "전화 요청만", en: "Call venue only" },
          shortPair: { ko: ["전화", "진행"], en: ["Call", "Keep"] },
          trackVisual: {
            firstStep: { ko: "사무실 전화", en: "Call venue" },
            secondStep: { ko: "원안 진행", en: "Keep plan" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a3-cutoff-date",
          label: { ko: "대체 공간 먼저", en: "Set backup room" },
          shortPair: { ko: ["기준일", "대기"], en: ["Cutoff", "Wait"] },
          trackVisual: {
            firstStep: { ko: "대체 공간 기준일", en: "Backup cutoff" },
            secondStep: { ko: "강당 변경 대기", en: "Wait reply" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a3-replan",
          label: { ko: "일정 다시 짜기", en: "Reopen plan" },
          shortPair: { ko: ["조정", "확정"], en: ["Adjust", "Lock"] },
          trackVisual: {
            firstStep: { ko: "워크숍 일정 조정", en: "Adjust date" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
  },
  "incident-retro": {
    "topic-1": {
      dimension: "order",
      questionPrompt: { ko: "원인 확인 순서는?", en: "Check order?" },
      altTrack: {
        firstStep: { ko: "박스·수거 확인", en: "Check box & pickup" },
        secondStep: { ko: "마감 시간 변경", en: "Move cutoff" },
      },
      actionOptions: [
        {
          id: "i1-hotfix-only",
          label: { ko: "마감 변경부터", en: "Move cutoff first" },
          shortPair: { ko: ["마감", "정리"], en: ["Cutoff", "Notes"] },
          trackVisual: {
            firstStep: { ko: "마감 시간 앞당김", en: "Move cutoff up" },
            secondStep: { ko: "기록 정리", en: "Save notes" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i1-joint-check",
          label: { ko: "창고까지 같이", en: "Check warehouse" },
          shortPair: { ko: ["창고", "마감"], en: ["Stock", "Cutoff"] },
          trackVisual: {
            firstStep: { ko: "박스·수거 확인", en: "Box & pickup check" },
            secondStep: { ko: "마감 시간 변경", en: "Move cutoff" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i1-reopen-cause",
          label: { ko: "원인 다시 점검", en: "Reopen cause" },
          shortPair: { ko: ["점검", "조치"], en: ["Review", "Act"] },
          trackVisual: {
            firstStep: { ko: "전체 흐름 점검", en: "Full review" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "이번 주 할 일 범위는?", en: "What happens this week?" },
      altTrack: {
        firstStep: { ko: "대량 주문 알림 합의", en: "Agree bulk alert" },
        secondStep: { ko: "마감 변경 공지", en: "Post cutoff notice" },
      },
      actionOptions: [
        {
          id: "i2-backoff-only",
          label: { ko: "마감 안내만", en: "Notice only" },
          shortPair: { ko: ["공지", "다음달"], en: ["Post", "Later"] },
          trackVisual: {
            firstStep: { ko: "마감 변경 바로 공지", en: "Post earlier cutoff" },
            secondStep: { ko: "다음 달 알림 검토", en: "Alerts next month" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i2-add-alert",
          label: { ko: "알림도 같이", en: "Plus bulk alert" },
          shortPair: { ko: ["알림", "공지"], en: ["Alert", "Post"] },
          trackVisual: {
            firstStep: { ko: "대량 주문 알림 합의", en: "Agree bulk alert" },
            secondStep: { ko: "마감 변경 공지", en: "Post cutoff notice" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i2-reopen-scope",
          label: { ko: "일정 다시 잡기", en: "Reopen plan" },
          shortPair: { ko: ["일정", "조정"], en: ["Replan", "Post"] },
          trackVisual: {
            firstStep: { ko: "알림 일정 재조정", en: "Re-schedule" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "owner",
      questionPrompt: { ko: "창고 후속 확인은?", en: "Warehouse follow-up?" },
      altTrack: {
        firstStep: { ko: "창고 확인 예약", en: "Book box check" },
        secondStep: { ko: "점검 종료", en: "Close review" },
      },
      actionOptions: [
        {
          id: "i3-close-now",
          label: { ko: "이대로 마무리", en: "Close as-is" },
          shortPair: { ko: ["공유", "종료"], en: ["Share", "Close"] },
          trackVisual: {
            firstStep: { ko: "안내 공유", en: "Share notice" },
            secondStep: { ko: "종료", en: "Close" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i3-open-ticket",
          label: { ko: "창고 확인 추가", en: "Add check" },
          shortPair: { ko: ["재고", "수거"], en: ["Stock", "Pickup"] },
          trackVisual: {
            firstStep: { ko: "박스 재고 확인", en: "Box stock check" },
            secondStep: { ko: "수거 시간 점검", en: "Pickup check" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i3-reopen-infra",
          label: { ko: "창고 재논의", en: "Reopen warehouse" },
          shortPair: { ko: ["재논의", "확정"], en: ["Reopen", "Lock"] },
          trackVisual: {
            firstStep: { ko: "창고 기준 회의", en: "Review pickup" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          shortPair: { ko: ["모름", "확인"], en: ["Unsure", "Check"] },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
  },
};

const PRESET_COUNTERFACTUALS_MAP: Record<
  string,
  [LocalizedCounterfactualSpec, LocalizedCounterfactualSpec]
> = {
  "pilot-cond-1": [
    {
      id: "cf-pilot-1-precheck",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 확인 후 안내", en: "+ Check first" },
      patchLine: {
        ko: "제안: 초대 안내를 보내기 전 사내 라운지 좌석과 마이크를 먼저 점검하고 발송 (확인 필요)",
        en: "Proposal: check lounge chairs and microphones before sending event invites (to confirm)",
      },
      followUpClause: {
        ko: "초대 안내를 보내기 전에 좌석 배치와 마이크 작동부터 먼저 확인하고 보낼 수 있을까요?",
        en: "Could we quickly check the seating and microphones before sending out the invites?",
      },
      resolvedTrack: {
        firstStep: { ko: "좌석·마이크 확인", en: "Check room" },
        secondStep: { ko: "안내 발송", en: "Send invites" },
      },
      effectBadge: { ko: "모두 같은 순서로 시작해요", en: "Everyone starts the same way" },
      sideCheckBadge: { ko: "발송 시점 재확인", en: "Re-check timing" },
    },
    {
      id: "cf-pilot-1-parallel",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 발송 전 30분 점검", en: "+ 30-min check before sending" },
      patchLine: {
        ko: "제안: 안내 초안은 오늘 준비하되 발송 직전 30분 좌석·마이크 점검을 함께 배치 (확인 필요)",
        en: "Proposal: draft invites today while scheduling a 30-minute chair and sound check right before sending (to confirm)",
      },
      followUpClause: {
        ko: "안내 문구는 오늘 먼저 준비하되, 실제로 보내기 직전 30분 점검 시간만 같이 잡아 둘까요?",
        en: "If we draft invites today, can we add a 30-minute room and mic check right before sending?",
      },
      resolvedTrack: {
        firstStep: { ko: "안내 초안", en: "Draft invite" },
        secondStep: { ko: "30분 점검", en: "30m check" },
      },
      effectBadge: { ko: "일정도 지키고 확인도 해요", en: "Keeps the date, still checks" },
      sideCheckBadge: { ko: "점검 담당 확인", en: "Confirm owner" },
    },
  ],
  "pilot-cond-2": [
    {
      id: "cf-pilot-2-halfday",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 내일 오전 확보", en: "+ Book morning" },
      patchLine: {
        ko: "제안: 내일 오전 두 시간 동안 좌석 배치와 음향 점검 시간을 먼저 확보 (일정 확인 필요)",
        en: "Proposal: reserve two hours tomorrow morning for seating layout and microphone testing (timing to confirm)",
      },
      followUpClause: {
        ko: "내일 오전 두 시간만 먼저 비워 두고 좌석과 마이크를 같이 확인해 볼 수 있을까요?",
        en: "Could we reserve two hours tomorrow morning to check seating and test the microphones?",
      },
      resolvedTrack: {
        firstStep: { ko: "오전 점검", en: "Morning check" },
        secondStep: { ko: "안내 발송", en: "Send invites" },
      },
      effectBadge: { ko: "점검할 시간을 미리 잡아요", en: "Secures check time" },
      sideCheckBadge: { ko: "준비 여유 확인", en: "Check buffer" },
    },
    {
      id: "cf-pilot-2-micro",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 30분만 빠르게 확인", en: "+ Quick 30-min check" },
      patchLine: {
        ko: "제안: 두 시간이 부담스럽다면 의자 수와 마이크 소리만 30분 내로 먼저 점검 (범위 확인 필요)",
        en: "Proposal: if two hours feels tight, run a 30-minute quick check on chair count and mic audio (scope to confirm)",
      },
      followUpClause: {
        ko: "두 시간이 빠듯하다면 의자 수와 마이크 소리만 30분 정도 짧게 확인하고 넘어가는 건 어떨까요?",
        en: "If two hours is too tight, could we run a quick 30-minute check on chairs and mic sound first?",
      },
      resolvedTrack: {
        firstStep: { ko: "30분 점검", en: "30m check" },
        secondStep: { ko: "안내 진행", en: "Send invites" },
      },
      effectBadge: { ko: "일정 부담 최소화", en: "Keeps timeline" },
      sideCheckBadge: { ko: "확인 목록 정리", en: "List checks" },
    },
  ],
  "pilot-cond-3": [
    {
      id: "cf-pilot-3-tag",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 주차·길 안내 추가", en: "+ Add directions" },
      patchLine: {
        ko: "제안: 사내 라운지 초대 안내에 주차 방법과 건물 출입구 약도를 함께 첨부 (확인 필요)",
        en: "Proposal: keep the office lounge venue while adding parking tips and entrance directions to the invite (to confirm)",
      },
      followUpClause: {
        ko: "사내 라운지로 안내할 때 손님들이 헤매지 않도록 주차 방법과 입구 안내를 같이 넣어 둘까요?",
        en: "Could we include clear parking info and entrance directions in the office lounge invite?",
      },
      resolvedTrack: {
        firstStep: { ko: "주차·길 안내", en: "Add directions" },
        secondStep: { ko: "라운지 공지", en: "Send invites" },
      },
      effectBadge: { ko: "손님이 길 찾다 헤매지 않아요", en: "Covers arrival" },
      sideCheckBadge: { ko: "약도 최신 확인", en: "Check map" },
    },
    {
      id: "cf-pilot-3-phase2",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 전날 리마인드", en: "+ Day-before note" },
      patchLine: {
        ko: "제안: 1차 초대엔 날짜와 장소만 보내고 주차·입구 안내는 행사 전날 별도 메시지로 발송 (확인 필요)",
        en: "Proposal: send date and venue first, then follow up with parking and entrance tips the day before (to confirm)",
      },
      followUpClause: {
        ko: "첫 안내는 일정대로 먼저 보내고, 주차와 찾아오는 길은 행사 전날 안내 메시지로 따로 챙길까요?",
        en: "Should we send the initial invite now and share parking and entrance directions the day before?",
      },
      resolvedTrack: {
        firstStep: { ko: "일정 공지", en: "Send date" },
        secondStep: { ko: "전날 길 안내", en: "Day-before note" },
      },
      effectBadge: { ko: "발송 단계 명확화", en: "Clarifies steps" },
      sideCheckBadge: { ko: "발송 시각 지정", en: "Set send time" },
    },
  ],
  "pilot-cond-4": [
    {
      id: "cf-pilot-4-screen",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 인원 제한 먼저", en: "+ Set guest cap" },
      patchLine: {
        ko: "제안: 신청 링크를 열기 전 사내 라운지 좌석 기준 선착순 인원 제한을 먼저 확정 (확인 필요)",
        en: "Proposal: set a seat-based guest headcount cap before opening event sign-ups (to confirm)",
      },
      followUpClause: {
        ko: "신청을 받기 전에 사내 라운지 좌석 수에 맞춘 선착순 인원 제한부터 정해 두고 열까요?",
        en: "Before opening sign-ups, could we agree on a guest headcount cap based on lounge seating?",
      },
      resolvedTrack: {
        firstStep: { ko: "인원 제한", en: "Guest cap" },
        secondStep: { ko: "신청 열기", en: "Open sign-ups" },
      },
      effectBadge: { ko: "현장 혼잡 예방", en: "Avoids crowding" },
      sideCheckBadge: { ko: "마감 기준 확인", en: "Check cutoff" },
    },
    {
      id: "cf-pilot-4-audit",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 중간 신청 확인", en: "+ Mid-way count" },
      patchLine: {
        ko: "제안: 신청은 일정대로 열되 첫날 접수 상황을 보고 추가 마감 여부를 중간 확인 (확인 필요)",
        en: "Proposal: open sign-ups on schedule and check attendee count after day one to decide when to close (to confirm)",
      },
      followUpClause: {
        ko: "신청은 바로 열되, 첫날 모인 인원을 보고 마감 시점을 중간에 한 번 맞춰 볼까요?",
        en: "If sign-ups open on schedule, can we review the count after day one before deciding whether to close?",
      },
      resolvedTrack: {
        firstStep: { ko: "신청 시작", en: "Open sign-ups" },
        secondStep: { ko: "중간 확인", en: "Count check" },
      },
      effectBadge: { ko: "일정·인원 균형 가능", en: "Keeps pace" },
      sideCheckBadge: { ko: "확인 기준 정하기", en: "Set rule" },
    },
  ],
  "pilot-cond-5": [
    {
      id: "cf-pilot-5-async",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 5분 채팅 질문", en: "+ 5m chat thread" },
      patchLine: {
        ko: "제안: 당일 순서표 확정 전 채팅 스레드에서 못 다 한 현장 진행 질문을 먼저 모으기 (확인 필요)",
        en: "Proposal: gather remaining event-day floor questions in a quick chat thread before locking the plan (to confirm)",
      },
      followUpClause: {
        ko: "진행 순서표를 확정하기 전에, 마무리 때 못 다 한 현장 질문을 채팅으로 5분만 먼저 모아 볼까요?",
        en: "Before locking the event-day plan, could we open a quick thread for any remaining floor questions?",
      },
      resolvedTrack: {
        firstStep: { ko: "질문 모으기", en: "Gather questions" },
        secondStep: { ko: "순서표 확정", en: "Set the order" },
      },
      effectBadge: { ko: "못 다 한 질문을 챙겨요", en: "Picks up leftover questions" },
      sideCheckBadge: { ko: "마감 시각 안내", en: "Set reply time" },
    },
    {
      id: "cf-pilot-5-walk",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 10분 질문 시간", en: "+ 10m walk-through" },
      patchLine: {
        ko: "제안: 현장 동선을 맞출 때 10분간 부스 안내와 질문 응대 의문점을 함께 확인 (확인 필요)",
        en: "Proposal: set aside 10 minutes during room setup to walk through booth questions together (to confirm)",
      },
      followUpClause: {
        ko: "현장 동선을 점검할 때 10분 정도 체험 부스 진행 질문을 같이 짚고 넘어갈 수 있을까요?",
        en: "When we walk the lounge setup, could we spend 10 minutes on open floor questions?",
      },
      resolvedTrack: {
        firstStep: { ko: "현장 동선 점검", en: "Walk lounge" },
        secondStep: { ko: "10분 질문 시간", en: "10m check" },
      },
      effectBadge: { ko: "현장 기준으로 조율", en: "Aligns on-site" },
      sideCheckBadge: { ko: "점검 시각 확인", en: "Set walk time" },
    },
  ],
  "critique-cond-1": [
    {
      id: "cf-critique-1-light",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 짧은 문구 비교", en: "+ Test shorter copy" },
      patchLine: {
        ko: "제안: 3단계 안내는 유지하되 처음 보는 손님이 읽기 쉬운 짧은 문구 안을 먼저 비교 (확인 필요)",
        en: "Proposal: keep the 3-step guide and compare a shorter wording version before publishing (to confirm)",
      },
      followUpClause: {
        ko: "3단계 안내는 유지하되, 상단 글이 길게 느껴지지 않게 더 짧은 문구 안도 올리기 전에 비교해 볼까요?",
        en: "Keeping the 3-step guide, could we compare a shorter wording version before publishing?",
      },
      resolvedTrack: {
        firstStep: { ko: "문구 비교", en: "Compare copy" },
        secondStep: { ko: "페이지 게시", en: "Publish" },
      },
      effectBadge: { ko: "길이 걱정 반영 가능", en: "Addresses length" },
      sideCheckBadge: { ko: "일정 영향 확인", en: "Check timing" },
    },
    {
      id: "cf-critique-1-skip",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 접기 버튼 추가", en: "+ Add collapse link" },
      patchLine: {
        ko: "제안: 상단 3단계 안내는 그대로 넣되 바로 접거나 넘기는 버튼을 함께 배치 (확인 필요)",
        en: "Proposal: publish the 3-step guide as planned while adding a quick hide or skip link (to confirm)",
      },
      followUpClause: {
        ko: "3단계 안내는 예정대로 두되, 빠르게 둘러보고 싶은 손님이 바로 접을 수 있는 버튼만 함께 둘까요?",
        en: "If we publish the 3-step guide as planned, could we include a simple link to collapse or skip it?",
      },
      resolvedTrack: {
        firstStep: { ko: "안내 반영", en: "Add guide" },
        secondStep: { ko: "접기 버튼", en: "Add collapse" },
      },
      effectBadge: { ko: "가독·속도 균형 가능", en: "Balances clarity" },
      sideCheckBadge: { ko: "버튼 위치 확인", en: "Check placement" },
    },
  ],
  "critique-cond-2": [
    {
      id: "cf-critique-2-threshold",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 바로 닫으면 늦추기", en: "+ Hold if closed" },
      patchLine: {
        ko: "제안: 열자마자 쿠폰 팝업을 띄우되 바로 닫는 사람이 많으면 상품 둘러본 뒤로 이동 (기준 확인 필요)",
        en: "Proposal: show the coupon pop-up on load first and move it after one item if visitors keep closing it right away (to confirm)",
      },
      followUpClause: {
        ko: "페이지 열자마자 먼저 띄우되, 바로 닫는 손님이 얼마나 많으면 상품 둘러본 뒤로 옮길지 기준을 미리 정해 둘까요?",
        en: "If we show the pop-up right away, can we agree on when to hold it until after one item if visitors keep closing it?",
      },
      resolvedTrack: {
        firstStep: { ko: "미룰 기준 합의", en: "Set hold rule" },
        secondStep: { ko: "첫 화면 노출", en: "Run pop-up" },
      },
      effectBadge: { ko: "언제 바꿀지 미리 맞춰요", en: "Agrees when to change" },
      sideCheckBadge: { ko: "확인 주기 지정", en: "Set review day" },
    },
    {
      id: "cf-critique-2-ab",
      posture: "parallel",
      requiredProbeStance: "unverifiable",
      chipLabel: { ko: "+ 두 시점 짧은 비교", en: "+ Compare both" },
      patchLine: {
        ko: "제안: 열자마자 노출과 상품 둘러본 뒤 노출 두 가지를 짧게 비교해 클릭·닫기 반응 확인 (확인 필요)",
        en: "Proposal: run a brief side-by-side comparison of immediate vs. after-one-item pop-ups (to confirm)",
      },
      followUpClause: {
        ko: "열자마자와 상품 둘러본 뒤 두 방식을 짧게 비교해서 클릭과 닫기 반응을 같이 확인해 볼까요?",
        en: "Could we briefly compare showing it immediately vs. after one item to check both clicks and closes?",
      },
      resolvedTrack: {
        firstStep: { ko: "두 방식 비교", en: "Run split" },
        secondStep: { ko: "시점 확정", en: "Pick timing" },
      },
      effectBadge: { ko: "반응 보고 결정 가능", en: "Data-backed pick" },
      sideCheckBadge: { ko: "준비 시간 확인", en: "Check effort" },
    },
  ],
  "critique-cond-3": [
    {
      id: "cf-critique-3-split",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 흐름·문구 분담", en: "+ Split flow & copy" },
      patchLine: {
        ko: "제안: 전체 구성 초안과 최종 안내 문구·이미지 수정 범위를 게시 전 단계에서 나눠 맡기 (확인 필요)",
        en: "Proposal: split page flow drafting from final wording and image edits before publishing (to confirm)",
      },
      followUpClause: {
        ko: "전체 흐름 초안과 최종 안내 문구·이미지 편집을 올리기 전 단계에서 명확히 나눠 맡는 건 어떨까요?",
        en: "Could we divide overall flow drafting from final wording and image editing before publishing?",
      },
      resolvedTrack: {
        firstStep: { ko: "흐름·문구 분담", en: "Split work" },
        secondStep: { ko: "최종 게시", en: "Publish" },
      },
      effectBadge: { ko: "누가 어디까지 맡는지 분명해져요", en: "Makes roles clear" },
      sideCheckBadge: { ko: "공유 시각 확인", en: "Confirm handoff" },
    },
    {
      id: "cf-critique-3-checkpoint",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 중간 함께 보기", en: "+ Mid edit pass" },
      patchLine: {
        ko: "제안: 초안 담당은 유지하되 올리기 직전이 아닌 중간 시점에 문구·이미지를 함께 수정 (확인 필요)",
        en: "Proposal: keep single-owner drafting and add a mid-way shared edit pass before the final check (to confirm)",
      },
      followUpClause: {
        ko: "초안 작업은 그대로 두되, 올리기 직전이 아니라 중간에 문구와 이미지를 함께 다듬는 시간을 잡아 둘까요?",
        en: "Keeping the draft plan as-is, could we add a mid-way editing pass before the final pre-publish check?",
      },
      resolvedTrack: {
        firstStep: { ko: "초안 작성", en: "Draft page" },
        secondStep: { ko: "중간 공동 수정", en: "Edit pass" },
      },
      effectBadge: { ko: "함께 다듬을 틈 확보", en: "Adds edit pass" },
      sideCheckBadge: { ko: "공유 날짜 확인", en: "Set review date" },
    },
  ],
  "advisor-cond-1": [
    {
      id: "cf-advisor-1-trade",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 기존 순서 축소", en: "+ Trim old item" },
      patchLine: {
        ko: "제안: 저녁 팀 퀴즈를 넣되 3주 안에 맞추기 위해 줄일 기존 일정과 담당을 먼저 확정 (확인 필요)",
        en: "Proposal: add the evening quiz alongside an explicit schedule trim and clear prep owner (to confirm)",
      },
      followUpClause: {
        ko: "저녁 팀 퀴즈를 넣는다면, 3주 안에 준비가 맞도록 기존 순서 중 무엇을 줄이고 누가 맡을지 먼저 정해 볼까요?",
        en: "To fit the evening quiz inside three weeks, who handles quiz prep and what existing item should shrink?",
      },
      resolvedTrack: {
        firstStep: { ko: "줄일 순서 확정", en: "Trim plan" },
        secondStep: { ko: "퀴즈 추가", en: "Add quiz" },
      },
      effectBadge: { ko: "일정이 넘치지 않게 맞춰요", en: "Keeps the schedule realistic" },
      sideCheckBadge: { ko: "준비 시간 확인", en: "Check hours" },
    },
    {
      id: "cf-advisor-1-optional",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 퀴즈 선택 진행", en: "+ Make quiz optional" },
      patchLine: {
        ko: "제안: 숙소·식사 예약을 먼저 끝내고 준비 여유가 남을 때 저녁 팀 퀴즈를 추가 (확인 필요)",
        en: "Proposal: lock lodging and meals first, and add the evening quiz if prep stays on track (to confirm)",
      },
      followUpClause: {
        ko: "숙소와 식사 예약부터 먼저 마무리하고, 남은 일정에 여유가 있을 때 저녁 퀴즈를 붙이는 순서는 어떨까요?",
        en: "Could we lock lodging and meals first and add the evening quiz only if prep stays on schedule?",
      },
      resolvedTrack: {
        firstStep: { ko: "필수 예약 완료", en: "Lock basics" },
        secondStep: { ko: "여유 시 퀴즈", en: "Add quiz" },
      },
      effectBadge: { ko: "마감 부담 완화", en: "Protects deadline" },
      sideCheckBadge: { ko: "중간 점검일 확인", en: "Set check day" },
    },
  ],
  "advisor-cond-2": [
    {
      id: "cf-advisor-2-cap",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 토론 시간 상한", en: "+ Cap time limit" },
      patchLine: {
        ko: "제안: 조별 토론 질문은 유지하되 조별 진행 시간 상한과 넘칠 때 규칙을 미리 고정 (확인 필요)",
        en: "Proposal: keep all discussion questions while setting a strict time limit per table (to confirm)",
      },
      followUpClause: {
        ko: "조별 토론 질문을 모두 남긴다면, 한 조당 진행 시간 상한을 몇 분으로 잡아야 저녁 일정이 안 밀릴까요?",
        en: "If we keep every discussion question, what strict time limit keeps the evening on schedule?",
      },
      resolvedTrack: {
        firstStep: { ko: "시간 상한", en: "Cap length" },
        secondStep: { ko: "토론 진행", en: "Run session" },
      },
      effectBadge: { ko: "분량·시간 균형 가능", en: "Balances time" },
      sideCheckBadge: { ko: "금요 초안 반영", en: "Put in draft" },
    },
    {
      id: "cf-advisor-2-tier",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 필수·선택 구분", en: "+ Core vs optional" },
      patchLine: {
        ko: "제안: 조별 토론 질문을 필수 질문과 시간 남을 때 묻는 선택 질문으로 미리 구분 (확인 필요)",
        en: "Proposal: mark discussion questions into required core prompts and optional ones to skip if running late (to confirm)",
      },
      followUpClause: {
        ko: "질문을 다 살리되 필수 질문과 시간 넘칠 때 건너뛸 선택 질문으로 나눠 일정표를 짜도 될까요?",
        en: "Could we label core questions and optional ones to skip if afternoon discussion runs over?",
      },
      resolvedTrack: {
        firstStep: { ko: "필수·선택 구분", en: "Rank Qs" },
        secondStep: { ko: "금요 공유", en: "Share Fri" },
      },
      effectBadge: { ko: "진행 유연성 확보", en: "Adds flexibility" },
      sideCheckBadge: { ko: "필수 질문 확인", en: "Confirm core" },
    },
  ],
  "advisor-cond-3": [
    {
      id: "cf-advisor-3-cutoff",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 마감 기준일 설정", en: "+ Set cutoff date" },
      patchLine: {
        ko: "제안: 특정 날짜까지 강당 변경 답이 없으면 대체 공간으로 전환하는 기준일 명시 (확인 필요)",
        en: "Proposal: set a clear cutoff date to switch to a backup room if venue approval slips (to confirm)",
      },
      followUpClause: {
        ko: "강당 담당 사무실에 전화해 보되, 정해진 날짜까지 답이 없으면 대체 공간으로 옮긴다는 기준을 미리 정해 둘까요?",
        en: "While calling the venue office, can we set a cutoff date to move to a backup room if approval stalls?",
      },
      resolvedTrack: {
        firstStep: { ko: "전화 확인", en: "Call venue" },
        secondStep: { ko: "전환 기준일", en: "Cutoff date" },
      },
      effectBadge: { ko: "답이 늦어도 다음 할 일이 정해져요", en: "A plan B if the reply is late" },
      sideCheckBadge: { ko: "대체 공간 확인", en: "Check room" },
    },
    {
      id: "cf-advisor-3-prep",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 기존 공간 병행 준비", en: "+ Prep backup room" },
      patchLine: {
        ko: "제안: 강당 변경 답을 기다리는 동안 기존 예약 공간 기준으로 준비를 병행 (확인 필요)",
        en: "Proposal: keep logistics ready for the current booked room while waiting on the hall change (to confirm)",
      },
      followUpClause: {
        ko: "변경 결과를 기다리는 동안 일정이 비지 않게 기존 예약 공간 기준으로 자리 준비를 병행해 둘까요?",
        en: "While waiting on the hall change reply, should we keep prep ready for the already-booked space in parallel?",
      },
      resolvedTrack: {
        firstStep: { ko: "기존 공간 준비", en: "Prep current" },
        secondStep: { ko: "변경 시 반영", en: "Update hall" },
      },
      effectBadge: { ko: "일정 공백 최소화", en: "Avoids idle wait" },
      sideCheckBadge: { ko: "안내 문안 확인", en: "Check notice" },
    },
  ],
  "incident-cond-1": [
    {
      id: "cf-incident-1-joint",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 창고 먼저 합동확인", en: "+ Check box stock" },
      patchLine: {
        ko: "제안: 주문 마감 시간을 바꾸기 전 창고 박스 재고와 택배 수거 시간을 함께 확인 (확인 필요)",
        en: "Proposal: check packing box stock and courier pickup timing alongside early closing before changing the deadline (to confirm)",
      },
      followUpClause: {
        ko: "마감 시간을 앞당기기 전에 창고 박스 재고와 택배 수거 시간도 짧게 같이 확인해 볼 수 있을까요?",
        en: "Before moving up the order cutoff, could we quickly check packing box stock and courier pickup timing too?",
      },
      resolvedTrack: {
        firstStep: { ko: "박스·수거 확인", en: "Check stock" },
        secondStep: { ko: "마감 변경", en: "Move cutoff" },
      },
      effectBadge: { ko: "모두 같은 순서로 시작해요", en: "Everyone starts the same way" },
      sideCheckBadge: { ko: "확인 시각 정하기", en: "Set check time" },
    },
    {
      id: "cf-incident-1-follow",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 변경 후 당일 점검", en: "+ Same-day check" },
      patchLine: {
        ko: "제안: 마감 변경 안내를 먼저 올리되 당일 안에 창고 박스·택배 수거 시간 확인을 고정 (확인 필요)",
        en: "Proposal: post the cutoff update first and lock a same-day check on box stock and courier pickup times (to confirm)",
      },
      followUpClause: {
        ko: "급한 마감 안내부터 먼저 올리되, 오늘 안에 창고 박스 재고와 수거 시간을 같이 확인할 시간을 잡아 둘까요?",
        en: "If we post the deadline update first, can we book a same-day check on box stock and pickup times right after?",
      },
      resolvedTrack: {
        firstStep: { ko: "마감 변경 우선", en: "Post notice" },
        secondStep: { ko: "당일 창고 확인", en: "Same-day check" },
      },
      effectBadge: { ko: "긴급 대응·확인 병행", en: "Keeps urgency" },
      sideCheckBadge: { ko: "담당·시각 확인", en: "Set owner" },
    },
  ],
  "incident-cond-2": [
    {
      id: "cf-incident-2-alert",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 간단한 알림 병행", en: "+ Add quick alert" },
      patchLine: {
        ko: "제안: 정식 알림 규칙은 다음 달로 두되 대량 주문 시 간단한 미리 알림만 이번 주 함께 반영 (확인 필요)",
        en: "Proposal: keep full alert rules for next month while adding a simple bulk-order heads-up this week (to confirm)",
      },
      followUpClause: {
        ko: "정식 알림 규칙은 다음 달로 빼더라도, 이번 주에 대량 주문 미리 알림 한 줄만 같이 합의해 둘 수 있을까요?",
        en: "Keeping full alert rules for next month, could we agree on a simple bulk-order heads-up message this week?",
      },
      resolvedTrack: {
        firstStep: { ko: "마감+알림 합의", en: "Notice+alert" },
        secondStep: { ko: "다음 달 정식화", en: "Automate later" },
      },
      effectBadge: { ko: "이번 주 할 일을 딱 맞춰요", en: "Aligns this week's scope" },
      sideCheckBadge: { ko: "알림 기준 확인", en: "Set batch size" },
    },
    {
      id: "cf-incident-2-dash",
      posture: "parallel",
      requiredProbeStance: "proceed",
      chipLabel: { ko: "+ 하루 한 번 확인", en: "+ Daily check-in" },
      patchLine: {
        ko: "제안: 이번 주는 마감 안내만 바꾸되 다음 달 알림 전까지 오후 주문량 매일 확인 (확인 필요)",
        en: "Proposal: change only the cutoff notice this week with a daily afternoon bulk-order check until next month (to confirm)",
      },
      followUpClause: {
        ko: "이번 주 일정상 알림 추가가 어렵다면, 다음 달 적용 전까지 오후 대량 주문 여부를 매일 확인할 기준만 정해 둘까요?",
        en: "If alert rules push this week's schedule, could we agree on a quick daily afternoon check until next month?",
      },
      resolvedTrack: {
        firstStep: { ko: "마감 안내 변경", en: "Post notice" },
        secondStep: { ko: "매일 주문 확인", en: "Daily check" },
      },
      effectBadge: { ko: "일정 보호·확인 보완", en: "Protects week" },
      sideCheckBadge: { ko: "확인 담당 지정", en: "Assign check" },
    },
  ],
  "incident-cond-3": [
    {
      id: "cf-incident-3-ticket",
      posture: "gate",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 창고 확인 추가", en: "+ Add check task" },
      patchLine: {
        ko: "제안: 점검 후속 목록에 창고 박스 재고와 택배 수거 시간 확인 할 일을 별도 등록 (확인 필요)",
        en: "Proposal: add a separate follow-up task to check packing box stock and courier pickup time (to confirm)",
      },
      followUpClause: {
        ko: "후속 할 일에 창고 박스 재고와 택배 수거 시간을 확인하는 항목 하나만 같이 올려 둘까요?",
        en: "Should we add a separate follow-up task to verify packing box stock and courier pickup windows?",
      },
      resolvedTrack: {
        firstStep: { ko: "할 일 등록", en: "Add task" },
        secondStep: { ko: "재고·수거 확인", en: "Check stock" },
      },
      effectBadge: { ko: "누락 확인 사항 보완", en: "Covers blind spot" },
      sideCheckBadge: { ko: "목표 기한 확인", en: "Set due date" },
    },
    {
      id: "cf-incident-3-review",
      posture: "parallel",
      requiredProbeStance: "gate",
      chipLabel: { ko: "+ 다음 주 확인 예약", en: "+ Next-week check" },
      patchLine: {
        ko: "제안: 마감 안내 공유 뒤 다음 주 정기 점검 첫 안건으로 창고 박스·수거 시간 확인을 예약 (확인 필요)",
        en: "Proposal: put box stock and courier pickup time review at the top of next week's check-in (to confirm)",
      },
      followUpClause: {
        ko: "안내 변경이 자리 잡은 뒤 다음 주 정기 점검 첫 순서로 창고 박스 재고와 수거 시간을 같이 확인해 볼까요?",
        en: "Once the updated notice settles, could we put box stock and pickup times at the top of next week's check-in?",
      },
      resolvedTrack: {
        firstStep: { ko: "안내 반영", en: "Post notice" },
        secondStep: { ko: "다음 주 확인", en: "Next check-in" },
      },
      effectBadge: { ko: "후속 확인 경로 확보", en: "Tracks follow-up" },
      sideCheckBadge: { ko: "안건 목록 반영", en: "Add to agenda" },
    },
  ],
};

function inferCustomCategoryFromCondition(
  cond: OpenConditionItem,
): CustomConditionCategory {
  const idMatch = cond.id.match(
    /-(schedule|owner|scope|validation|cutoff|general)$/,
  );
  if (idMatch) {
    return idMatch[1] as CustomConditionCategory;
  }
  const text = `${cond.label} ${cond.why}`;
  if (/끊긴|cut\s*short/i.test(text)) return "cutoff";
  if (SCHEDULE_CATEGORY_RE.test(text)) return "schedule";
  if (OWNER_CATEGORY_RE.test(text)) return "owner";
  if (SCOPE_CATEGORY_RE.test(text)) return "scope";
  if (VALIDATION_CATEGORY_RE.test(text)) return "validation";
  return "general";
}

function buildCustomCounterfactualsForCondition(
  cond: OpenConditionItem,
  topicTitle: string,
  lang: "en" | "ko",
): [CounterfactualOption, CounterfactualOption] {
  const ko = lang === "ko";
  const cleanLabel = scrubUnsafeRepairText(cond.label || topicTitle, [], lang);
  const shortLabel =
    cleanLabel.length > 36 ? `${cleanLabel.slice(0, 36).trim()}…` : cleanLabel;
  const category = inferCustomCategoryFromCondition(cond);

  if (category === "schedule") {
    return [
      {
        id: `cf-${cond.id}-lock-timing`,
        conditionId: cond.id,
        posture: "gate",
        chipLabel: ko ? "+ 시작 전 일정 확정" : "+ Lock timing first",
        patchLine: ko
          ? `제안: 시작 전 '${shortLabel}'의 구체적 날짜·마감 시점을 먼저 확정 (확인 필요)`
          : `Proposal: lock the exact date and timing for '${shortLabel}' before kickoff (to confirm)`,
        followUpClause: ko
          ? `작업을 시작하기 전에 '${shortLabel}'의 정확한 진행 날짜와 마감 시점부터 확정할 수 있을까요?`
          : `Before kicking off, could we lock the exact date and deadline for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "일정 확정" : "Lock timing",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        effectBadge: ko ? "일정이 어긋나지 않게 맞춰요" : "Aligns schedule",
        sideCheckBadge: ko ? "마감 여유 확인" : "Check buffer",
      },
      {
        id: `cf-${cond.id}-checkpoint-date`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 중간 점검일 지정" : "+ Set checkpoint date",
        patchLine: ko
          ? `제안: 작업을 먼저 진행하되 '${shortLabel}'을 확인할 중간 점검일을 고정 (확인 필요)`
          : `Proposal: start work now and pin a checkpoint date to confirm '${shortLabel}' (to confirm)`,
        followUpClause: ko
          ? `준비는 바로 진행하되 '${shortLabel}' 일정을 확정할 중간 점검 날짜만 먼저 지정해 둘까요?`
          : `Can we move ahead now while pinning a checkpoint date to lock '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "바로 시작" : "Start work",
          secondStep: ko ? "점검일 확인" : "Checkpoint",
        },
        effectBadge: ko ? "일정도 지키고 확인도 해요" : "Keeps the date, still checks",
        sideCheckBadge: ko ? "점검 주체 확인" : "Confirm host",
      },
    ];
  }

  if (category === "owner") {
    return [
      {
        id: `cf-${cond.id}-assign-owner`,
        conditionId: cond.id,
        posture: "gate",
        chipLabel: ko ? "+ 담당 먼저 지정" : "+ Assign owner first",
        patchLine: ko
          ? `제안: 시작 전 '${shortLabel}'을 맡을 주 담당자와 확인 시점을 먼저 지정 (확인 필요)`
          : `Proposal: assign a primary owner for '${shortLabel}' before work starts (to confirm)`,
        followUpClause: ko
          ? `시작 전에 '${shortLabel}'을 챙길 담당자와 확인 시점을 먼저 정해 두고 갈까요?`
          : `Before starting, could we assign a clear owner for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "담당 지정" : "Assign owner",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        effectBadge: ko ? "누가 맡는지 분명해져요" : "Makes ownership clear",
        sideCheckBadge: ko ? "업무 여력 확인" : "Check capacity",
      },
      {
        id: `cf-${cond.id}-shared-check`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 같이 확인하는 10분" : "+ Quick 10-min sync",
        patchLine: ko
          ? `제안: 각자 준비를 진행하되 '${shortLabel}'을 함께 확인하는 짧은 시간을 지정 (확인 필요)`
          : `Proposal: proceed in parallel and set a quick 10-minute sync for '${shortLabel}' (to confirm)`,
        followUpClause: ko
          ? `각자 맡은 준비를 시작하면서 '${shortLabel}'을 함께 확인할 짧게 맞춰 보는 10분을 잡아 둘까요?`
          : `While we start preparing, could we schedule a quick 10-minute sync to cover '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "준비 병행" : "Start prep",
          secondStep: ko ? "공동 점검" : "Shared check",
        },
        effectBadge: ko ? "빠지는 일 없이 챙겨요" : "Prevents drops",
        sideCheckBadge: ko ? "창구 시점 확인" : "Confirm slot",
      },
    ];
  }

  if (category === "scope") {
    return [
      {
        id: `cf-${cond.id}-lock-scope`,
        conditionId: cond.id,
        posture: "gate",
        chipLabel: ko ? "+ 포함 범위 확정" : "+ Lock scope first",
        patchLine: ko
          ? `제안: 시작 전 '${shortLabel}'의 포함·제외 항목을 한 줄로 먼저 확정 (확인 필요)`
          : `Proposal: write down exact in-scope and out-of-scope bounds for '${shortLabel}' before starting (to confirm)`,
        followUpClause: ko
          ? `시작 전에 '${shortLabel}'에서 이번에 포함할 항목과 뺄 항목부터 한 줄로 맞춰 둘까요?`
          : `Before starting, could we confirm what is in and out of scope for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "범위 확정" : "Lock scope",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        effectBadge: ko ? "어디까지 할지 딱 맞춰요" : "Aligns scope",
        sideCheckBadge: ko ? "제외 항목 기록" : "Log exclusions",
      },
      {
        id: `cf-${cond.id}-phase-split`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 단계 분리 진행" : "+ Split phases",
        patchLine: ko
          ? `제안: 핵심 범위만 먼저 진행하고 '${shortLabel}' 나머지 항목은 후속 단계로 분리 (확인 필요)`
          : `Proposal: start with the core slice now and move remaining items from '${shortLabel}' to a follow-up phase (to confirm)`,
        followUpClause: ko
          ? `핵심 범위만 먼저 진행하고 '${shortLabel}'의 나머지 항목은 다음 단계로 분리해 두는 편이 좋을까요?`
          : `Should we start with the core slice now and place the rest of '${shortLabel}' in a follow-up phase?`,
        resolvedTrack: {
          firstStep: ko ? "핵심 먼저" : "Core first",
          secondStep: ko ? "후속 분리" : "Next phase",
        },
        effectBadge: ko ? "일정 보호 가능" : "Protects pace",
        sideCheckBadge: ko ? "후속 시점 기록" : "Log next date",
      },
    ];
  }

  if (category === "validation") {
    return [
      {
        id: `cf-${cond.id}-criteria-first`,
        conditionId: cond.id,
        posture: "gate",
        chipLabel: ko ? "+ 통과 기준 먼저" : "+ Set criteria first",
        patchLine: ko
          ? `제안: 실행 전 '${shortLabel}'의 최소 통과 기준과 확인 방식을 먼저 합의 (확인 필요)`
          : `Proposal: confirm minimum pass criteria and verification method for '${shortLabel}' before kickoff (to confirm)`,
        followUpClause: ko
          ? `본격 진행 전에 '${shortLabel}'의 최소 통과 기준과 확인 방식부터 먼저 정해 볼 수 있을까요?`
          : `Before diving in, could we align on the minimum pass criteria for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "기준 확정" : "Set criteria",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        effectBadge: ko ? "확인 기준을 미리 맞춰요" : "Closes check gap",
        sideCheckBadge: ko ? "확인 일정 잡기" : "Check timing",
      },
      {
        id: `cf-${cond.id}-parallel-qa`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 확인 목록 붙이기" : "+ Add check list",
        patchLine: ko
          ? `제안: 작업은 예정대로 진행하되 '${shortLabel}'을 함께 확인할 목록을 추가 (확인 필요)`
          : `Proposal: proceed as planned while attaching a shared list to check '${shortLabel}' together (to confirm)`,
        followUpClause: ko
          ? `일정대로 진행하면서 '${shortLabel}'을 함께 확인할 목록만 먼저 붙여 둘까요?`
          : `While moving ahead on schedule, can we attach a shared list to check '${shortLabel}' together?`,
        resolvedTrack: {
          firstStep: ko ? "작업 병행" : "Start work",
          secondStep: ko ? "함께 확인" : "Shared check",
        },
        effectBadge: ko ? "일정도 지키고 확인도 해요" : "Keeps the date, still checks",
        sideCheckBadge: ko ? "체크 담당 확인" : "Confirm owner",
      },
    ];
  }

  if (category === "cutoff") {
    return [
      {
        id: `cf-${cond.id}-reopen-point`,
        conditionId: cond.id,
        posture: "gate",
        chipLabel: ko ? "+ 끊긴 안건 재확인" : "+ Reopen cut point",
        patchLine: ko
          ? `제안: 실행 전 '${shortLabel}'에서 끝맺지 못한 조건을 짧게 다시 확인 (확인 필요)`
          : `Proposal: briefly reopen the unfinished point from '${shortLabel}' before work starts (to confirm)`,
        followUpClause: ko
          ? `회의 중 끝맺지 못하고 넘어간 '${shortLabel}' 부분을 시작 전에 잠깐만 다시 확인해 볼 수 있을까요?`
          : `Could we briefly revisit the point cut short around '${shortLabel}' before we start?`,
        resolvedTrack: {
          firstStep: ko ? "안건 재확인" : "Reopen point",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        effectBadge: ko ? "못 다 한 걱정을 챙겨요" : "Picks up missed concerns",
        sideCheckBadge: ko ? "재확인 시점 지정" : "Pick check slot",
      },
      {
        id: `cf-${cond.id}-async-note`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 채팅으로 마저 듣기" : "+ Collect chat note",
        patchLine: ko
          ? `제안: 작업을 유지하되 '${shortLabel}'의 남은 의견을 스레드 메모로 먼저 취합 (확인 필요)`
          : `Proposal: keep momentum while collecting remaining concerns from '${shortLabel}' in a thread note (to confirm)`,
        followUpClause: ko
          ? `진행은 유지하면서 '${shortLabel}' 때 미처 다 나오지 못한 조건만 스레드 메모로 먼저 모아 볼까요?`
          : `While keeping momentum, could we collect any unfinished notes on '${shortLabel}' in a quick thread?`,
        resolvedTrack: {
          firstStep: ko ? "작업 유지" : "Keep pace",
          secondStep: ko ? "의견 모으기" : "Chat note",
        },
        effectBadge: ko ? "부담 없이 의견을 모아요" : "Low-friction sync",
        sideCheckBadge: ko ? "마감 시간 공지" : "Set cutoff time",
      },
    ];
  }

  return [
    {
      id: `cf-${cond.id}-gate`,
      conditionId: cond.id,
      posture: "gate",
      chipLabel: ko ? "+ 시작 전 확인" : "+ Check first",
      patchLine: ko
        ? `제안: 시작 전 '${shortLabel}' 기준과 담당을 먼저 확인 (확인 필요)`
        : `Proposal: confirm '${shortLabel}' criteria and owner before starting work (to confirm)`,
      followUpClause: ko
        ? `본격적으로 시작하기 전에 '${shortLabel}' 기준과 담당부터 먼저 맞춰 볼 수 있을까요?`
        : `Before kicking off, could we align on the criteria and owner for '${shortLabel}'?`,
      resolvedTrack: {
        firstStep: ko ? "기준 확인" : "Confirm rule",
        secondStep: ko ? "바로 시작" : "Start work",
      },
      effectBadge: ko ? "모두 같은 순서로 시작해요" : "Everyone starts the same way",
      sideCheckBadge: ko ? "시작 시점 확인" : "Check timing",
    },
    {
      id: `cf-${cond.id}-parallel`,
      conditionId: cond.id,
      posture: "parallel",
      chipLabel: ko ? "+ 진행하며 확인" : "+ Guard in parallel",
      patchLine: ko
        ? `제안: 예정된 작업은 진행하되 '${shortLabel}' 중간 점검 시점을 병행 지정 (확인 필요)`
        : `Proposal: proceed on schedule while pairing a checkpoint for '${shortLabel}' (to confirm)`,
      followUpClause: ko
        ? `예정된 작업은 그대로 진행하되 '${shortLabel}' 부분을 점검할 중간 확인 시점만 함께 잡아 둘까요?`
        : `If we move ahead on schedule, can we set a clear checkpoint to verify '${shortLabel}' in parallel?`,
      resolvedTrack: {
        firstStep: ko ? "작업 병행" : "Start work",
        secondStep: ko ? "중간 점검" : "Checkpoint",
      },
      effectBadge: ko ? "일정도 지키고 확인도 해요" : "Keeps the date, still checks",
      sideCheckBadge: ko ? "점검 담당 확인" : "Confirm owner",
    },
  ];
}

function resolveSelectedCounterfactualOption(
  cond: OpenConditionItem,
  topicTitle: string,
  selectedOptionId: string,
  lang: "en" | "ko",
): CounterfactualOption | null {
  const presetPair = PRESET_COUNTERFACTUALS_MAP[cond.id];
  if (presetPair) {
    const foundIdx = presetPair.findIndex((item) => item.id === selectedOptionId);
    if (foundIdx >= 0) {
      const found = presetPair[foundIdx];
      return {
        id: found.id,
        conditionId: cond.id,
        posture: found.posture ?? (foundIdx === 0 ? "gate" : "parallel"),
        requiredProbeStance: found.requiredProbeStance,
        chipLabel: found.chipLabel[lang],
        patchLine: found.patchLine[lang],
        followUpClause: found.followUpClause[lang],
        resolvedTrack: {
          firstStep: found.resolvedTrack.firstStep[lang],
          ...(found.resolvedTrack.secondStep
            ? { secondStep: found.resolvedTrack.secondStep[lang] }
            : {}),
        },
        effectBadge: found.effectBadge[lang],
        ...(found.sideCheckBadge
          ? { sideCheckBadge: found.sideCheckBadge[lang] }
          : {}),
      };
    }
  }
  const customPair = buildCustomCounterfactualsForCondition(cond, topicTitle, lang);
  return customPair.find((item) => item.id === selectedOptionId) ?? null;
}

function trimShortPairStep(raw: string, lang: "en" | "ko"): string {
  const cleaned = raw.replace(/\s+/g, " ").trim().replace(/[.。·,:;]+$/g, "");
  if (!cleaned) return lang === "ko" ? "확인" : "Check";
  if (lang === "ko") {
    const words = cleaned.split(/\s+/);
    const candidate = words[0].length >= 2 ? words[0] : cleaned;
    return candidate.length <= 6 ? candidate : candidate.slice(0, 6);
  }
  const words = cleaned.split(/\s+/).slice(0, 2).join(" ");
  return words.length <= 14 ? words : words.slice(0, 14).trim();
}

export function getTopicActionShortPair(
  opt: TopicActionOption,
  lang: "en" | "ko",
): [string, string] {
  if (opt.shortPair && opt.shortPair[0]?.trim() && opt.shortPair[1]?.trim()) {
    return [opt.shortPair[0].trim(), opt.shortPair[1].trim()];
  }
  const ko = lang === "ko";
  const firstRaw = opt.trackVisual.firstStep?.trim() ?? "";
  if (firstRaw.includes("→")) {
    const parts = firstRaw
      .split("→")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return [
        trimShortPairStep(parts[0], lang),
        trimShortPairStep(parts[1], lang),
      ];
    }
  }
  const first = trimShortPairStep(firstRaw || opt.label, lang);
  const secondFallback =
    opt.polarity === "unsure"
      ? ko
        ? "확인"
        : "Check"
      : opt.polarity === "defer"
        ? ko
          ? "확정"
          : "Lock"
        : opt.polarity === "gate"
          ? ko
            ? "시작"
            : "Start"
          : ko
            ? "보완"
            : "Adjust";
  const second = opt.trackVisual.secondStep?.trim()
    ? trimShortPairStep(opt.trackVisual.secondStep, lang)
    : secondFallback;
  return [first, second];
}

const TRIGGER_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "will",
  "have",
  "been",
  "were",
  "what",
  "when",
  "where",
  "about",
  "there",
  "their",
  "they",
  "would",
  "could",
  "should",
  "your",
  "just",
  "then",
  "than",
  "also",
  "very",
  "really",
  "기준",
  "시점",
  "여부",
  "관련",
  "부분",
  "대한",
  "정도",
  "우리",
  "지금",
  "일단",
  "그냥",
  "조금",
  "아까",
  "진행",
  "확정",
]);

const TRIGGER_CUE_KO_RE =
  /(?:먼저|전[에]?|확인|점검|기준|제한|상한|마감|질문|주차|약도|출입구|좌석|마이크|팝업|길이|분담|대체|박스|재고|수거|알림|잠깐|혹시|아직|그런데|모자라|늦어|밀리|줄이|건너뛰|바로|우선|빠듯|다음\s*주|다음\s*달|나중에|그대로)/;
const TRIGGER_CUE_EN_RE =
  /\b(?:before|first|check|checking|verify|cap|limit|backup|cutoff|delay|skip|question|questions|parking|entrance|chairs?|seats?|mics?|microphones?|pop-?up|shorter|trim|split|box|boxes|stock|pickup|alert|heads-?up|wait|unless|actually|two\s+hours|at\s+risk|lock|right\s+away|next\s+week|next\s+month|later|as-?is)\b/i;

export function extractQuoteTriggerPhrase(
  quote: string,
  conditionLabel: string,
  lang: "ko" | "en",
): string | null {
  const raw = quote ?? "";
  if (raw.trim().length < 8) return null;

  const words: Array<{ text: string; start: number; end: number }> = [];
  const wordRe = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = wordRe.exec(raw)) !== null) {
    words.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  if (words.length < 3) return null;

  const condTokens = Array.from(
    new Set(
      (conditionLabel ?? "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= (lang === "ko" ? 2 : 3) && !TRIGGER_STOP_WORDS.has(t)),
    ),
  );

  const minW = 2;
  const maxW = Math.min(lang === "ko" ? 4 : 5, words.length - 1);
  if (maxW < minW) return null;
  const maxCharLen = Math.max(18, Math.floor(raw.length * 0.72));

  let bestPhrase: string | null = null;
  let bestScore = 0;

  for (let i = 0; i < words.length; i += 1) {
    for (let len = minW; len <= maxW && i + len <= words.length; len += 1) {
      const slice = raw.slice(words[i].start, words[i + len - 1].end);
      if (slice.length > maxCharLen) continue;
      const lower = slice.toLowerCase();

      let score = 0;
      const matchedCond = new Set<string>();
      for (const tok of condTokens) {
        const stem = lang === "ko" ? tok.slice(0, Math.min(tok.length, 3)) : tok.slice(0, Math.min(tok.length, 5));
        if (lower.includes(tok) || (stem.length >= (lang === "ko" ? 2 : 4) && lower.includes(stem))) {
          matchedCond.add(tok);
        }
      }
      score += matchedCond.size * 5;

      const cueHit = lang === "ko" ? TRIGGER_CUE_KO_RE.test(slice) : TRIGGER_CUE_EN_RE.test(slice);
      if (cueHit) score += 2;

      if (score <= 0) continue;

      // Prefer cohesive phrases without crossing sentence boundaries
      if (/[.?!]\s/.test(slice)) score -= 3;
      // Slight preference for compact 2-3 word spans when scores tie
      const compactnessBonus = len <= 3 ? 0.5 : 0;
      const totalScore = score + compactnessBonus;

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestPhrase = slice;
      }
    }
  }

  if (!bestPhrase) return null;

  const trimmed = bestPhrase
    .replace(/^["'“”‘’(]+/, "")
    .replace(/["'“”‘’.,!?;:)]+$/, "")
    .trim();
  const candidate = trimmed.length >= 3 && raw.includes(trimmed) ? trimmed : bestPhrase;
  return candidate.length >= 3 && raw.includes(candidate) ? candidate : null;
}

export function getTopicExecutionSpec(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  topic: TopicChapter;
  lang: "en" | "ko";
}): {
  dimension: CollisionDimension;
  questionPrompt: string;
  actionOptions: TopicActionOption[];
} {
  const { presetId, parsedTranscript, topic, lang } = params;
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const presetTopicSpec =
    PRESET_EXECUTION_SPECS[effectivePresetId]?.[topic.id] ??
    PRESET_EXECUTION_SPECS[effectivePresetId]?.[`topic-${topic.order}`];

  if (presetTopicSpec) {
    return {
      dimension: presetTopicSpec.dimension,
      questionPrompt: presetTopicSpec.questionPrompt[lang],
      actionOptions: presetTopicSpec.actionOptions.map((opt) => ({
        id: opt.id,
        label: opt.label[lang],
        shortPair: opt.shortPair[lang],
        trackVisual: {
          firstStep: opt.trackVisual.firstStep[lang],
          ...(opt.trackVisual.secondStep
            ? { secondStep: opt.trackVisual.secondStep[lang] }
            : {}),
        },
        impliedFeel: opt.impliedFeel,
        impliedPlan: opt.impliedPlan,
        polarity: opt.polarity,
      })),
    };
  }

  const ko = lang === "ko";
  return {
    dimension: "order",
    questionPrompt: ko ? "다음 행동은 무엇인가요?" : "What happens next?",
    actionOptions: [
      {
        id: `${topic.id}-proceed`,
        label: ko ? "바로 시작" : "Start now",
        shortPair: ko ? ["시작", "보완"] : ["Start", "Adjust"],
        trackVisual: {
          firstStep: ko ? "바로 시작" : "Start now",
          secondStep: ko ? "나중에 다듬기" : "Adjust later",
        },
        impliedFeel: "settled",
        impliedPlan: "start-now",
        polarity: "proceed",
      },
      {
        id: `${topic.id}-gate`,
        label: ko ? "기준 확인 후" : "Check first",
        shortPair: ko ? ["확인", "시작"] : ["Check", "Start"],
        trackVisual: {
          firstStep: ko ? "기준 확인" : "Check rule",
          secondStep: ko ? "바로 시작" : "Start work",
        },
        impliedFeel: "conditional",
        impliedPlan: "check-first",
        polarity: "gate",
      },
      {
        id: `${topic.id}-defer`,
        label: ko ? "다시 논의" : "Reopen",
        shortPair: ko ? ["재논의", "확정"] : ["Reopen", "Lock"],
        trackVisual: {
          firstStep: ko ? "다시 논의" : "Reopen",
        },
        impliedFeel: "unspoken",
        impliedPlan: "reopen",
        polarity: "defer",
      },
      {
        id: `${topic.id}-unsure`,
        label: ko ? "잘 모름" : "Not sure",
        shortPair: ko ? ["모름", "확인"] : ["Unsure", "Check"],
        trackVisual: {
          firstStep: ko ? "확인 필요" : "Unclear",
        },
        impliedFeel: "unsure",
        impliedPlan: "unset",
        polarity: "unsure",
      },
    ],
  };
}

export function getRowCounterfactuals(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  row: DecisionLedgerRow;
  lang: "en" | "ko";
}): CounterfactualOption[] {
  const { presetId, parsedTranscript, row, lang } = params;
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const out: CounterfactualOption[] = [];

  for (const cond of row.openConditions) {
    const presetPair =
      effectivePresetId !== "custom" ? PRESET_COUNTERFACTUALS_MAP[cond.id] : undefined;
    if (presetPair) {
      presetPair.forEach((spec, idx) => {
        out.push({
          id: spec.id,
          conditionId: cond.id,
          posture: spec.posture ?? (idx === 0 ? "gate" : "parallel"),
          requiredProbeStance: spec.requiredProbeStance,
          chipLabel: spec.chipLabel[lang],
          patchLine: spec.patchLine[lang],
          followUpClause: spec.followUpClause[lang],
          resolvedTrack: {
            firstStep: spec.resolvedTrack.firstStep[lang],
            ...(spec.resolvedTrack.secondStep
              ? { secondStep: spec.resolvedTrack.secondStep[lang] }
              : {}),
          },
          effectBadge: spec.effectBadge[lang],
          ...(spec.sideCheckBadge
            ? { sideCheckBadge: spec.sideCheckBadge[lang] }
            : {}),
        });
      });
    } else {
      const [optA, optB] = buildCustomCounterfactualsForCondition(
        cond,
        row.topicTitle,
        lang,
      );
      out.push(optA, optB);
    }
  }

  return out;
}

function conflictPinLabelForDimension(
  dimension: CollisionDimension,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  if (dimension === "scope") return ko ? "범위 미정" : "Scope open";
  if (dimension === "timing") return ko ? "시점 미정" : "Timing open";
  if (dimension === "owner") return ko ? "담당 미정" : "Owner open";
  return ko ? "순서 미정" : "Order open";
}

function badgeLabelForKind(kind: RowCollisionKind, lang: "en" | "ko"): string {
  const ko = lang === "ko";
  if (kind === "hidden-gap") return ko ? "숨은 공백" : "Hidden gap";
  if (kind === "plan-split") return ko ? "계획 갈림" : "Plan split";
  if (kind === "buried-concern") return ko ? "묻힌 우려" : "Cut short";
  if (kind === "confirmed-gap") return ko ? "빈 조건" : "Open check";
  if (kind === "memory-fill") return ko ? "기억 보충" : "Recall fill";
  return ko ? "일치" : "Aligned";
}

function inferPeerActionPolarity(
  pkt: BlindPinPacket,
  topicId: string,
  topicTurnIds: string[],
): PacketActionPolarity | null {
  const direct = pkt.topicActions?.[topicId];
  if (direct) return direct;
  const feel = pkt.topicFeels?.[topicId];
  if (feel === "settled") return "proceed";
  if (feel === "conditional") return "gate";
  if (feel === "unspoken") return "defer";
  if (feel === "unsure") return "unsure";

  // Strictly per-topic explicit pins only — NEVER read meeting-wide nextActionPlan
  if (topicTurnIds.length > 0 && pkt.pinFeels) {
    let sawCutoff = false;
    let sawUnresolved = false;
    let sawAligned = false;
    for (const tid of topicTurnIds) {
      const pinFeel = pkt.pinFeels[tid];
      if (pinFeel === "cutoff") sawCutoff = true;
      else if (pinFeel === "unresolved") sawUnresolved = true;
      else if (pinFeel === "aligned") sawAligned = true;
    }
    if (sawCutoff) return "defer";
    if (sawUnresolved) return "gate";
    if (sawAligned) return "proceed";
  }

  return null;
}

export function computeRowCollisions(params: {
  presetId: string;
  rows: DecisionLedgerRow[];
  topics: TopicChapter[];
  topicActionChoices: Record<string, string>;
  peerPackets?: BlindPinPacket[];
  parsedTranscript: ParsedTranscript;
  prediction: UserPrediction;
  mirrorMode: MirrorMode;
  studyCondition?: "C0" | "C1" | "C2" | null;
  focusPerson?: string;
  analysis?: AnalysisResult | null;
  rashomonPack?: ScenarioRashomonPack | null;
  lang: "en" | "ko";
}): RowCollisionResult[] {
  const {
    presetId,
    rows,
    topics,
    topicActionChoices,
    peerPackets,
    parsedTranscript,
    prediction,
    mirrorMode,
    studyCondition = null,
    focusPerson = "",
    analysis = null,
    rashomonPack = null,
    lang,
  } = params;

  const ko = lang === "ko";
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const turnsById = new Map(parsedTranscript.turns.map((t) => [t.id, t]));
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const selfSpeakerKey = (focusPerson || analysis?.focusPerson || "")
    .trim()
    .toLowerCase();

  const allowTeamLane = mirrorMode === "rashomon" && studyCondition !== "C1";

  const rawPeerPackets: BlindPinPacket[] = !allowTeamLane
    ? []
    : peerPackets && peerPackets.length > 0
      ? peerPackets
      : effectivePresetId !== "custom" && rashomonPack?.origin !== "fallback"
        ? createSamplePeerPackets(
            parsedTranscript.turns,
            effectivePresetId,
            focusPerson || analysis?.focusPerson || "",
            analysis,
            lang,
          )
        : [];

  // Deduplicate distinct peers (excluding self)
  const verifiedPeers: BlindPinPacket[] = [];
  const seenPeers = new Set<string>();
  for (const pkt of rawPeerPackets) {
    const key = pkt.speaker.trim().toLowerCase();
    if (!key || key === selfSpeakerKey || seenPeers.has(key)) continue;
    seenPeers.add(key);
    verifiedPeers.push(pkt);
  }

  const hasVerifiedPeers = allowTeamLane && verifiedPeers.length > 0;

  return rows.map((row) => {
    const topic: TopicChapter = topicById.get(row.topicId) ?? {
      id: row.topicId,
      order: row.order,
      neutralTitle: row.topicTitle,
      turnIds: [],
      startTurnIndex: 0,
      endTurnIndex: 0,
      timestampStart: "",
      timestampEnd: "",
      timestampRange: row.timestampRange,
      speakers: [],
    };

    const execSpec = getTopicExecutionSpec({
      presetId: effectivePresetId,
      parsedTranscript,
      topic,
      lang,
    });
    const presetExecRaw =
      PRESET_EXECUTION_SPECS[effectivePresetId]?.[topic.id] ??
      PRESET_EXECUTION_SPECS[effectivePresetId]?.[`topic-${topic.order}`];

    const counterfactuals = getRowCounterfactuals({
      presetId: effectivePresetId,
      parsedTranscript,
      row,
      lang,
    });

    const explicitChoiceId = topicActionChoices[row.topicId] ?? null;
    let selectedOption = explicitChoiceId
      ? execSpec.actionOptions.find((o) => o.id === explicitChoiceId) ?? null
      : null;

    if (!selectedOption && row.myMemoryFeel !== "unset") {
      const feelToPolarity: Record<
        Exclude<TopicFeel, "unset">,
        TopicActionOption["polarity"]
      > = {
        settled: "proceed",
        conditional: "gate",
        unspoken: "defer",
        unsure: "unsure",
      };
      const targetPol = feelToPolarity[row.myMemoryFeel];
      selectedOption =
        execSpec.actionOptions.find((o) => o.polarity === targetPol) ?? null;
    }

    const selfPolarity: TopicActionOption["polarity"] | "unset" =
      selectedOption?.polarity ?? "unset";

    // Inspect distinct peer polarities strictly for this topic
    let peerHasProceed = false;
    let peerHasGate = false;
    let peerHasDefer = false;
    for (const pkt of verifiedPeers) {
      const pPol = inferPeerActionPolarity(pkt, row.topicId, topic.turnIds);
      if (pPol === "proceed") peerHasProceed = true;
      else if (pPol === "gate") peerHasGate = true;
      else if (pPol === "defer") peerHasDefer = true;
    }

    const peerOpposesSelf =
      hasVerifiedPeers &&
      ((selfPolarity === "proceed" && (peerHasGate || peerHasDefer)) ||
        ((selfPolarity === "gate" || selfPolarity === "defer") &&
          peerHasProceed));

    const peerAllCompatibleWithSelf =
      hasVerifiedPeers &&
      !peerOpposesSelf &&
      ((selfPolarity === "proceed" && peerHasProceed) ||
        (selfPolarity === "gate" && peerHasGate) ||
        (selfPolarity === "defer" && peerHasDefer));

    // Transcript evidence & cut-off detection
    const topicTurns = topic.turnIds
      .map((tid) => turnsById.get(tid))
      .filter((t): t is TranscriptTurn => Boolean(t));
    const cutoffTurn = topicTurns.find((t) => t.isCutoffCandidate) ?? null;
    const pinnedCutoff = topic.turnIds.some(
      (tid) =>
        prediction.markedTurnIds.includes(tid) &&
        prediction.pinFeels[tid] === "cutoff",
    );
    const hasCutoffCue = Boolean(cutoffTurn) || pinnedCutoff;

    const evidenceTurnSet = new Set<string>();
    const timestamps: string[] = [];
    const seenTs = new Set<string>();
    const addTurnRef = (tid: string) => {
      const t = turnsById.get(tid);
      if (!t) return;
      evidenceTurnSet.add(t.id);
      if (t.timestamp && !seenTs.has(t.timestamp)) {
        seenTs.add(t.timestamp);
        timestamps.push(t.timestamp);
      }
    };
    for (const cond of row.openConditions) {
      for (const tid of cond.evidenceTurnIds) addTurnRef(tid);
    }
    if (cutoffTurn) addTurnRef(cutoffTurn.id);
    if (evidenceTurnSet.size === 0 && topicTurns.length > 0) {
      addTurnRef(topicTurns[topicTurns.length - 1].id);
    }

    const openCount = row.openConditions.length;
    const isResolved = row.resolution.status === "resolved";

    // Determine collision kind, strength, and concise headline (<= 26 chars KO / <= 11 words EN)
    let kind: RowCollisionKind;
    let strength: number;
    let headline: string;

    if (isResolved) {
      kind = "aligned";
      strength = 10;
      headline = ko
        ? "확인 완료로 정리된 항목이에요"
        : "Confirmed and ready to move ahead";
    } else if (selfPolarity === "proceed" && openCount > 0) {
      kind = "hidden-gap";
      strength = 100;
      headline = ko
        ? "바로 시작하려 했지만 기준이 비어 있어요"
        : "Ready to start, yet key checks stay open";
    } else if (peerOpposesSelf) {
      kind = "plan-split";
      strength = 85;
      headline = ko
        ? "착수 전제·순서가 다를 수 있어 확인이 필요해요"
        : "Start assumptions differ—worth confirming order";
    } else if (
      hasCutoffCue &&
      (selfPolarity === "defer" ||
        row.myMemoryFeel === "unspoken" ||
        pinnedCutoff)
    ) {
      kind = "buried-concern";
      strength = 70;
      headline = ko
        ? "말이 끊긴 채 넘어간 지점이에요"
        : "A concern was cut short before closing";
    } else if (
      (selfPolarity === "gate" ||
        selfPolarity === "defer" ||
        row.myMemoryFeel === "conditional" ||
        row.myMemoryFeel === "unspoken") &&
      openCount > 0
    ) {
      kind = "confirmed-gap";
      strength = 55;
      headline = ko
        ? "짚으신 대로 실행 전 확인이 필요해요"
        : "Matches your read—checks are still open";
    } else if (selfPolarity === "unsure" || selfPolarity === "unset") {
      kind = "memory-fill";
      strength = 30;
      headline = ko
        ? "놓친 논의 흐름을 여기서 확인해요"
        : "Check what stayed open in this part";
    } else if (
      openCount === 0 &&
      !peerOpposesSelf &&
      row.teamSignal !== "split" &&
      row.teamSignal !== "revisit"
    ) {
      kind = "aligned";
      strength = 10;
      headline = ko
        ? "지금은 같은 방향으로 맞춰져 있어요"
        : "Aligned—no open conditions left";
    } else {
      kind = "confirmed-gap";
      strength = 55;
      headline = ko
        ? "실행 전 확인 조건이 남아 있어요"
        : "Execution conditions still need a check";
    }

    const myChoiceLabel =
      selectedOption?.label ?? (ko ? "미선택" : "Unset");

    const saidSignalLabel =
      openCount > 0
        ? ko
          ? `기준 ${openCount}개 미정`
          : `${openCount} ${openCount === 1 ? "check" : "checks"} open`
        : cutoffTurn
          ? ko
            ? `말 끊김 ${cutoffTurn.timestamp}`
            : `Cut off ${cutoffTurn.timestamp}`
          : ko
            ? "비어 있는 조건 없음"
            : "No open checks";

    let teamSignalLabel = "";
    if (hasVerifiedPeers) {
      if (peerOpposesSelf || row.teamSignal === "split") {
        teamSignalLabel = ko ? "사람마다 계획이 달라요" : "Plans differ";
      } else if (row.teamSignal === "revisit") {
        teamSignalLabel = ko ? "다시 확인 필요" : "Worth revisiting";
      } else if (peerAllCompatibleWithSelf || row.teamSignal === "matched") {
        teamSignalLabel = ko ? "팀 해석 같음" : "Team aligned";
      } else {
        teamSignalLabel = ko ? "미확인" : "Unverified";
      }
    }

    const myTrack = selectedOption
      ? {
          label: ko ? "내 계획" : "My plan",
          firstStep: selectedOption.trackVisual.firstStep,
          ...(selectedOption.trackVisual.secondStep
            ? { secondStep: selectedOption.trackVisual.secondStep }
            : {}),
        }
      : null;

    let altTrack: RowCollisionResult["altTrack"] = null;
    if (hasVerifiedPeers && peerOpposesSelf) {
      const opposingOption =
        selfPolarity === "proceed"
          ? execSpec.actionOptions.find((o) =>
              peerHasGate ? o.polarity === "gate" : o.polarity === "defer",
            )
          : execSpec.actionOptions.find((o) => o.polarity === "proceed");
      if (opposingOption) {
        altTrack = {
          label: ko ? "다른 계획" : "Other plan",
          firstStep: opposingOption.trackVisual.firstStep,
          ...(opposingOption.trackVisual.secondStep
            ? { secondStep: opposingOption.trackVisual.secondStep }
            : {}),
          source: "team",
        };
      }
    } else if (openCount > 0) {
      const fallbackAltFirst = presetExecRaw
        ? presetExecRaw.altTrack.firstStep[lang]
        : ko
          ? "기준 확인"
          : "Check rule";
      const fallbackAltSecond = presetExecRaw?.altTrack.secondStep
        ? presetExecRaw.altTrack.secondStep[lang]
        : ko
          ? "실행 착수"
          : "Start work";
      altTrack = {
        label: ko ? "발언 속 조건" : "Transcript check",
        firstStep: fallbackAltFirst,
        secondStep: fallbackAltSecond,
        source: "transcript",
      };
    }

    return {
      rowId: row.id,
      topicId: row.topicId,
      order: row.order,
      topicTitle: row.topicTitle,
      displayTitle: row.displayTitle,
      recordedAs: row.recordedAs,
      kind,
      dimension: execSpec.dimension,
      strength,
      badgeLabel: badgeLabelForKind(kind, lang),
      headline,
      questionPrompt: execSpec.questionPrompt,
      myChoiceLabel,
      saidSignalLabel,
      teamSignalLabel,
      myTrack,
      altTrack,
      conflictPinLabel: conflictPinLabelForDimension(execSpec.dimension, lang),
      evidenceTurnIds: Array.from(evidenceTurnSet),
      timestamps,
      actionOptions: execSpec.actionOptions,
      selectedActionId: selectedOption?.id ?? null,
      counterfactuals,
    };
  });
}

/* ============================================================================
 * R5 Overhaul: Verbatim Proof Engine, Scenario Demo X-Ray, Blind Plan Track
 * & Multi-Counterfactual Composition Evaluator
 * ========================================================================== */

function proofRoleLabel(role: ProofQuoteRole, lang: "en" | "ko"): string {
  const ko = lang === "ko";
  if (role === "closure") return ko ? "닫은 말" : "Closed with";
  if (role === "cutoff") return ko ? "끊긴 말" : "Cut short";
  if (role === "question") return ko ? "남은 질문" : "Asked";
  if (role === "answer") return ko ? "답변" : "Answered";
  return ko ? "묻힌 말" : "Raised";
}

function extractVerbatimPrefix(
  rawText: string,
  lang: "en" | "ko",
): { excerpt: string; truncated: boolean } {
  const full = rawText.trim();
  const maxLen = lang === "ko" ? 52 : 84;
  if (full.length <= maxLen) {
    return { excerpt: full, truncated: false };
  }
  let cut = full.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxLen * 0.55)) {
    cut = cut.slice(0, lastSpace);
  }
  cut = cut.trimEnd();
  if (!cut) {
    cut = full.slice(0, maxLen);
  }
  return {
    excerpt: cut,
    truncated: cut.length < full.length,
  };
}

const CONCERN_LEXICON_RE =
  /(?:걱정|우려|부담|걸리|무리|위험|리스크|애매|부족|빠지|놓치|이탈|지연|기준\s*없|먼저\s*확인|근데|다만|하지만|\b(?:worry|worried|concern|risk|tight|missing|unclear|without|drop-?off|before\s+we|wait|actually|but|however|tight\s+timeline|not\s+sure)\b)/i;

const POLITE_SIGNOFF_OR_GREETING_RE =
  /^(?:(?:thanks|thank\s+you|bye|goodbye|see\s+you|take\s+care|have\s+a\s+(?:good|great)\s+(?:day|one|weekend)|sounds\s+good|all\s+good|got\s+it|hi|hello|good\s+morning|good\s+afternoon)(?:\s+(?:everyone|all|folks|team|everybody))?[.!~]*|(?:감사합니다|고맙습니다|수고하셨습니다|고생하셨습니다|수고하세요|고생하세요|이만\s*마칩니다|이만\s*마무리하겠습니다|안녕하세요|좋은\s*하루\s*되세요|네\s*알겠습니다|알겠습니다|좋습니다)[.!~]*)$/i;

function isPoliteSignOff(text: string): boolean {
  return POLITE_SIGNOFF_OR_GREETING_RE.test(text.trim());
}

function hasSubstantiveConcernContent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || isPoliteSignOff(trimmed)) return false;
  return (
    CONCERN_LEXICON_RE.test(trimmed) ||
    CHAPTER_DEFERRAL_WITHDRAWAL_RE.test(trimmed) ||
    NEGATION_OR_DEFERRAL_REJECT_RE.test(trimmed) ||
    TOPIC_SHIFT_OR_DEFERRAL_RE.test(trimmed) ||
    SCHEDULE_CATEGORY_RE.test(trimmed) ||
    OWNER_CATEGORY_RE.test(trimmed) ||
    SCOPE_CATEGORY_RE.test(trimmed) ||
    VALIDATION_CATEGORY_RE.test(trimmed)
  );
}

function indexToAliasLetter(index: number): string {
  let n = index;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function buildLockedSpeakerAliasMap(
  speakers: string[],
  lang: "en" | "ko",
): Record<string, string> {
  const prefix = lang === "ko" ? "참석자" : "Participant";
  const map: Record<string, string> = {};
  let nextIdx = 0;
  for (const raw of speakers) {
    const key = raw.trim().toLowerCase();
    if (!key || key in map) continue;
    map[key] = `${prefix} ${indexToAliasLetter(nextIdx)}`;
    nextIdx += 1;
  }
  return map;
}

export function maskLockedSpeakerNamesInText(
  text: string,
  speakers: string[],
  lang: "en" | "ko",
  aliasMapOverride?: Record<string, string>,
): string {
  if (!text) return text;
  const aliasMap = aliasMapOverride ?? buildLockedSpeakerAliasMap(speakers, lang);
  type VariantRule = {
    variant: string;
    alias: string;
    source: string;
    caseSensitiveUpperOnly: boolean;
  };
  const rules: VariantRule[] = [];
  const seenVariants = new Set<string>();

  const pushVariant = (rawVariant: string, alias: string) => {
    const v = rawVariant.trim();
    if (!v) return;
    const vKey = v.toLowerCase();
    if (seenVariants.has(vKey)) return;
    seenVariants.add(vKey);
    const esc = escapeRegExp(v);

    if (/[\uAC00-\uD7A3]/.test(v)) {
      if (v.length === 1 && (v === "이" || v === "그" || v === "저")) {
        const demoParticles = "(?:에게는|한테는|에게도|한테도|에게|한테|께서|께|가|는|도|랑|와)";
        rules.push({
          variant: v,
          alias,
          source: `(?<![\\uAC00-\\uD7A3])${esc}(?:\\s*${KO_HONORIFIC_PAT}(?=(?:${KO_PARTICLE_PAT})?(?![\\uAC00-\\uD7A3]))|(?=${demoParticles}(?![\\uAC00-\\uD7A3])))`,
          caseSensitiveUpperOnly: false,
        });
        return;
      }
      const honorificOrVocative = `(?:\\s*${KO_HONORIFIC_PAT}|[아]|이(?=(?:가|랑|는|도|\\s|[.,!?])))?`;
      const rightGuard =
        v.length === 1
          ? `(?=(?:${KO_PARTICLE_PAT})?(?![\\uAC00-\\uD7A3]))`
          : "";
      rules.push({
        variant: v,
        alias,
        source: `(?<![\\uAC00-\\uD7A3])${esc}${honorificOrVocative}${rightGuard}`,
        caseSensitiveUpperOnly: false,
      });
      return;
    }

    if (v.length === 1) {
      const iGuard = /^i$/i.test(v)
        ? "(?!\\s+(?:want|would|will|think|can|could|need|am|have|had|should|just|also|was)\\b|'(?:d|m|ll|ve)\\b|’(?!s\\b)(?:d|m|ll|ve)\\b)"
        : "";
      rules.push({
        variant: v,
        alias,
        source: `(?<!(?:Option|Plan|Track|Participant)\\s)(?<![A-Za-z0-9_])${esc}${iGuard}(?![A-Za-z0-9_])(?!\\s*안)`,
        caseSensitiveUpperOnly: /^[ai]$/i.test(v),
      });
      return;
    }

    const leftGuard = /^\w/.test(v) ? "(?<![A-Za-z0-9_])" : "";
    const rightGuard = /\w$/.test(v) ? "(?![A-Za-z0-9_])" : "";
    rules.push({
      variant: v,
      alias,
      source: `${leftGuard}${esc}${rightGuard}`,
      caseSensitiveUpperOnly: false,
    });
  };

  for (const rawSpeaker of speakers) {
    const sp = rawSpeaker.trim();
    if (!sp) continue;
    const alias = aliasMap[sp.toLowerCase()];
    if (!alias) continue;
    pushVariant(sp, alias);

    const koTitleMatch = sp.match(/^([\uAC00-\uD7A3]{1,4})(교수|팀장|리드|원장|박사)$/);
    if (koTitleMatch) {
      pushVariant(`${koTitleMatch[1]} ${koTitleMatch[2]}`, alias);
      if (koTitleMatch[1].length >= 2) {
        pushVariant(koTitleMatch[1], alias);
      }
    }

    const enTitleMatch = sp.match(
      /^(?:Prof\.?|Professor|Dr\.?|Mr\.?|Ms\.?|Mrs\.?|Manager|Mgr\.?)\s+([A-Za-z][\w-]*)$/i,
    );
    if (enTitleMatch) {
      const surname = enTitleMatch[1];
      pushVariant(`Professor ${surname}`, alias);
      pushVariant(`Prof. ${surname}`, alias);
      pushVariant(`Prof ${surname}`, alias);
      pushVariant(`Manager ${surname}`, alias);
      pushVariant(`Mgr. ${surname}`, alias);
      if (surname.length >= 2) {
        pushVariant(surname, alias);
      }
    }
  }

  if (rules.length === 0) return text;
  rules.sort((a, b) => b.variant.length - a.variant.length);

  const combined = new RegExp(
    rules.map((r, idx) => `(?<g${idx}>${r.source})`).join("|"),
    "gi",
  );

  return text.replace(combined, (matched, ...args) => {
    const groups = args[args.length - 1] as Record<string, string | undefined>;
    for (let i = 0; i < rules.length; i += 1) {
      if (groups[`g${i}`] !== undefined) {
        const rule = rules[i];
        if (rule.caseSensitiveUpperOnly && matched !== rule.variant.toUpperCase()) {
          return matched;
        }
        return rule.alias;
      }
    }
    return matched;
  });
}

function resolveChapterTurnsForProof(params: {
  row?: DecisionLedgerRow;
  collision: RowCollisionResult;
  turns: TranscriptTurn[];
  topics?: TopicChapter[];
  topicTurnIds?: string[];
}): TranscriptTurn[] | null {
  const { row, collision, turns, topics, topicTurnIds } = params;
  const turnsById = new Map(turns.map((t) => [t.id, t]));

  if (topicTurnIds && topicTurnIds.length > 0) {
    const explicit = topicTurnIds
      .map((tid) => turnsById.get(tid))
      .filter((t): t is TranscriptTurn => Boolean(t))
      .sort((a, b) => a.index - b.index);
    if (explicit.length > 0) return explicit;
  }

  const targetTopicId = row?.topicId ?? collision.topicId;
  const targetOrder = row?.order ?? collision.order;

  if (topics && topics.length > 0) {
    const matched =
      topics.find((t) => t.id === targetTopicId) ??
      topics.find((t) => t.order === targetOrder);
    if (matched) {
      const chTurns = matched.turnIds
        .map((tid) => turnsById.get(tid))
        .filter((t): t is TranscriptTurn => Boolean(t))
        .sort((a, b) => a.index - b.index);
      if (chTurns.length > 0) return chTurns;
    }
  }

  // Reconstruct chapter deterministically when caller omitted `topics`
  const exactPresetId = matchExactPresetId(turns);
  if (exactPresetId && PRESET_META_MAP[exactPresetId]) {
    const presetSpec = PRESET_META_MAP[exactPresetId];
    const tSpec =
      presetSpec.topics.find((t) => t.id === targetTopicId) ??
      presetSpec.topics.find((t) => t.order === targetOrder);
    if (tSpec) {
      const chTurns = tSpec.turnIds
        .map((tid) => turnsById.get(tid))
        .filter((t): t is TranscriptTurn => Boolean(t))
        .sort((a, b) => a.index - b.index);
      if (chTurns.length > 0) return chTurns;
    }
  }

  const ranges = splitTurnsDeterministically(turns);
  if (ranges.length > 0) {
    const rangeIdx =
      targetOrder >= 1 && targetOrder <= ranges.length ? targetOrder - 1 : -1;
    if (rangeIdx >= 0) {
      const seg = ranges[rangeIdx];
      return turns.slice(seg.startIdx, seg.endIdx + 1);
    }
  }

  return null;
}

export function getRowProofQuotes(params: {
  row?: DecisionLedgerRow;
  collision: RowCollisionResult;
  turns: TranscriptTurn[];
  topics?: TopicChapter[];
  topicTurnIds?: string[];
  attendeeProfiles?: AttendeeProfile[];
  protectSpeakerNames?: boolean;
  lang: "en" | "ko";
}): { items: ProofQuoteItem[] } {
  const {
    row,
    collision,
    turns,
    topics,
    topicTurnIds,
    attendeeProfiles = [],
    protectSpeakerNames = false,
    lang,
  } = params;

  if (turns.length === 0) return { items: [] };

  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const profileBySpeaker = new Map<string, AttendeeProfile>();
  for (const profile of attendeeProfiles) {
    profileBySpeaker.set(profile.name.trim().toLowerCase(), profile);
  }
  const lockedAliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(
        turns.map((t) => t.speaker),
        lang,
      )
    : {};

  const chapterTurns = resolveChapterTurnsForProof({
    row,
    collision,
    turns,
    topics,
    topicTurnIds,
  });
  const chapterTurnIdSet = chapterTurns
    ? new Set(chapterTurns.map((t) => t.id))
    : null;

  const evidenceIds: string[] = [];
  const seenEv = new Set<string>();
  const addEv = (tid: string) => {
    if (!tid || seenEv.has(tid) || !turnsById.has(tid)) return;
    if (chapterTurnIdSet && !chapterTurnIdSet.has(tid)) return;
    seenEv.add(tid);
    evidenceIds.push(tid);
  };
  for (const tid of collision.evidenceTurnIds) addEv(tid);
  if (row) {
    for (const cond of row.openConditions) {
      for (const tid of cond.evidenceTurnIds) addEv(tid);
    }
  }

  const evidenceTurns = evidenceIds
    .map((tid) => turnsById.get(tid))
    .filter((t): t is TranscriptTurn => Boolean(t))
    .sort((a, b) => a.index - b.index);

  // Strictly clamp windowTurns to the row's own chapter whenever chapter boundaries exist
  let windowTurns: TranscriptTurn[] = [];
  if (chapterTurns && chapterTurns.length > 0) {
    windowTurns = chapterTurns;
  } else if (evidenceTurns.length > 0) {
    const minIdx = evidenceTurns[0].index;
    const maxIdx = evidenceTurns[evidenceTurns.length - 1].index;
    const startIdx = Math.max(0, minIdx - 2);
    const endIdx = Math.min(turns.length - 1, maxIdx + 2);
    windowTurns = turns.slice(startIdx, endIdx + 1);
  } else {
    windowTurns = turns.slice(0, Math.min(4, turns.length));
  }

  // Detect any Q->A pairs inside the chapter window
  const answeredTurnIds = new Map<string, string>();
  for (let i = 0; i < windowTurns.length; i += 1) {
    const t = windowTurns[i];
    if (!isQuestionTurn(t)) continue;
    const cat = classifyCustomConditionCategory(t.text, isCutoffLikeTurn(t));
    const qa = matchQuestionAnswerInChapter(windowTurns, i, cat);
    if (qa.answered && qa.answerTurnId) {
      answeredTurnIds.set(t.id, qa.answerTurnId);
    }
  }

  const picked = new Map<string, { turn: TranscriptTurn; role: ProofQuoteRole }>();

  const pickTurn = (turn: TranscriptTurn | undefined, role: ProofQuoteRole) => {
    if (!turn || picked.has(turn.id) || picked.size >= 3) return;
    if (!turn.text.trim()) return;
    picked.set(turn.id, { turn, role });
  };

  // 1. Highest-priority cutoff turn in evidence/window
  const cutoffCandidate =
    evidenceTurns.find((t) => isCutoffLikeTurn(t)) ??
    windowTurns.find((t) => isCutoffLikeTurn(t));
  if (cutoffCandidate) {
    pickTurn(cutoffCandidate, "cutoff");
  }

  // 2. Unanswered or explicit question turn in evidence/window
  const questionCandidate =
    evidenceTurns.find((t) => !picked.has(t.id) && isQuestionTurn(t)) ??
    windowTurns.find((t) => !picked.has(t.id) && isQuestionTurn(t));
  if (questionCandidate) {
    pickTurn(questionCandidate, "question");
  }

  // 3. Closure / affirmative decision turn strictly inside this chapter window
  const existingSpeakers = new Set(
    Array.from(picked.values()).map((p) => p.turn.speaker.trim().toLowerCase()),
  );
  const closureCandidates = [...windowTurns]
    .reverse()
    .filter(
      (t) =>
        !picked.has(t.id) &&
        !t.isMinimalResponse &&
        !isPoliteSignOff(t.text) &&
        isAffirmativeDecisionUtterance(t.text),
    );
  const closureTurn =
    closureCandidates.find(
      (t) => !existingSpeakers.has(t.speaker.trim().toLowerCase()),
    ) ?? closureCandidates[0];
  if (closureTurn) {
    pickTurn(closureTurn, "closure");
  }

  // 3b. If the picked question was answered and a slot remains, include the answer turn
  if (questionCandidate && picked.size < 3) {
    const ansId = answeredTurnIds.get(questionCandidate.id);
    if (ansId) {
      pickTurn(turnsById.get(ansId), "answer");
    }
  }

  // 4. Concern / evidence turns from evidenceTurns (never mislabeling polite sign-offs as concern)
  for (const evTurn of evidenceTurns) {
    if (picked.size >= 3) break;
    if (picked.has(evTurn.id) || evTurn.isMinimalResponse || isPoliteSignOff(evTurn.text)) {
      continue;
    }
    const role: ProofQuoteRole = isCutoffLikeTurn(evTurn)
      ? "cutoff"
      : isQuestionTurn(evTurn)
        ? "question"
        : isAffirmativeDecisionUtterance(evTurn.text)
          ? "closure"
          : "concern";
    pickTurn(evTurn, role);
  }

  if (picked.size < 2) {
    const concernFallback = windowTurns.find(
      (t) =>
        !picked.has(t.id) &&
        !t.isMinimalResponse &&
        !isPoliteSignOff(t.text) &&
        hasSubstantiveConcernContent(t.text),
    );
    if (concernFallback) {
      pickTurn(concernFallback, "concern");
    }
  }

  // Fallback contrasting turn: ONLY pick turns with genuine closure/cutoff/question/concern content;
  // NEVER mislabel polite sign-offs ("Thanks everyone." / "수고하셨습니다.") as "concern"!
  if (picked.size < 2) {
    const currentSpeakers = new Set(
      Array.from(picked.values()).map((p) => p.turn.speaker.trim().toLowerCase()),
    );
    const classifyVerifiedRole = (t: TranscriptTurn): ProofQuoteRole | null => {
      if (isPoliteSignOff(t.text)) return null;
      if (isAffirmativeDecisionUtterance(t.text)) return "closure";
      if (isCutoffLikeTurn(t)) return "cutoff";
      if (isQuestionTurn(t)) return "question";
      if (hasSubstantiveConcernContent(t.text)) return "concern";
      return null;
    };
    const contrasting =
      windowTurns.find(
        (t) =>
          !picked.has(t.id) &&
          !t.isMinimalResponse &&
          !currentSpeakers.has(t.speaker.trim().toLowerCase()) &&
          classifyVerifiedRole(t) !== null,
      ) ??
      windowTurns.find(
        (t) =>
          !picked.has(t.id) &&
          !t.isMinimalResponse &&
          classifyVerifiedRole(t) !== null,
      );
    if (contrasting) {
      const role = classifyVerifiedRole(contrasting);
      if (role) {
        pickTurn(contrasting, role);
      }
    }
  }

  // Last-resort guarantee: if 0 turns were picked in a valid chapter, pick the first non-signoff turn
  if (picked.size === 0) {
    const firstValid =
      windowTurns.find((t) => t.text.trim() && !isPoliteSignOff(t.text)) ??
      windowTurns.find((t) => t.text.trim());
    if (firstValid) {
      const role: ProofQuoteRole = isAffirmativeDecisionUtterance(firstValid.text)
        ? "closure"
        : isCutoffLikeTurn(firstValid)
          ? "cutoff"
          : isQuestionTurn(firstValid)
            ? "question"
            : "concern";
      pickTurn(firstValid, role);
    }
  }

  const ordered = Array.from(picked.values()).sort(
    (a, b) => a.turn.index - b.turn.index,
  );

  const allTranscriptSpeakers = turns.map((t) => t.speaker);
  const items: ProofQuoteItem[] = ordered.map(({ turn, role }) => {
    const { excerpt: rawExcerpt, truncated } = extractVerbatimPrefix(turn.text, lang);
    const excerpt = protectSpeakerNames
      ? maskLockedSpeakerNamesInText(rawExcerpt, allTranscriptSpeakers, lang, lockedAliasMap)
      : rawExcerpt;
    const speakerKey = turn.speaker.trim().toLowerCase();
    const profile = profileBySpeaker.get(speakerKey);
    const protectedAlias =
      lockedAliasMap[speakerKey] ?? (lang === "ko" ? "참석자 A" : "Participant A");
    return {
      turnId: turn.id,
      timestamp: turn.timestamp,
      speaker: protectSpeakerNames ? protectedAlias : turn.speaker,
      ...(protectSpeakerNames
        ? {}
        : profile?.roleTag
          ? { roleTag: profile.roleTag }
          : {}),
      role,
      roleLabel: proofRoleLabel(role, lang),
      excerpt,
      truncated,
      ...(role === "question" ? { answered: answeredTurnIds.has(turn.id) } : {}),
    };
  });

  return { items };
}

export function getPresetDemoXray(
  presetId: string,
  lang: "en" | "ko",
  focusSpeaker?: string,
): PresetDemoXray {
  const ko = lang === "ko";
  const resolvedId = PRESET_META_MAP[presetId]
    ? presetId
    : TRANSCRIPT_PRESETS[0].id;
  const presetObj =
    TRANSCRIPT_PRESETS.find((p) => p.id === resolvedId) ?? TRANSCRIPT_PRESETS[0];
  const rawTranscript = ko ? presetObj.transcriptKo : presetObj.transcriptEn;
  const parsed = parseTranscript(rawTranscript);
  const attendees = getAttendeeProfiles({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });
  const topics = extractNeutralTopics({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });

  const effectiveFocus =
    focusSpeaker?.trim() ||
    (ko ? presetObj.defaultFocusKo : presetObj.defaultFocusEn);
  const focusAttendee =
    attendees.find((a) => isSameSpeakerName(a.name, effectiveFocus)) ??
    attendees[0];
  const isLeadSeat = focusAttendee?.roleType === "lead";

  const emptyPred: UserPrediction = {
    predictedDissentClosed: null,
    predictedQuietSpeaker: "",
    intendedStance: "",
    intendedNote: "",
    markedTurnIds: [],
    pinFeels: {},
    peekedTranscript: false,
  };

  const ledgerRows = buildDecisionLedger({
    presetId: resolvedId,
    topics,
    parsedTranscript: parsed,
    analysis: null,
    rashomonPack: null,
    mirrorMode: "rashomon",
    focusPerson: focusAttendee?.name ?? effectiveFocus,
    prediction: emptyPred,
    topicFeels: {},
    nextActionPlan: "unset",
    nextActionNote: "",
    reflections: {},
    decisionResolutions: {},
    revealComparison: true,
    lang,
  });

  const crackTopic = topics[0];
  const crackRow = ledgerRows[0];
  const execSpec = getTopicExecutionSpec({
    presetId: resolvedId,
    parsedTranscript: parsed,
    topic: crackTopic,
    lang,
  });

  const proceedOpt =
    execSpec.actionOptions.find((o) => o.polarity === "proceed") ??
    execSpec.actionOptions[0];
  const gateOpt =
    execSpec.actionOptions.find((o) => o.polarity === "gate") ??
    execSpec.actionOptions[1] ??
    execSpec.actionOptions[0];

  const chosenSelfOption = isLeadSeat ? proceedOpt : gateOpt;
  const opposingOption = isLeadSeat ? gateOpt : proceedOpt;

  const collisions = computeRowCollisions({
    presetId: resolvedId,
    rows: ledgerRows,
    topics,
    topicActionChoices: crackTopic
      ? { [crackTopic.id]: chosenSelfOption.id }
      : {},
    peerPackets: createSamplePeerPackets(
      parsed.turns,
      resolvedId,
      focusAttendee?.name ?? effectiveFocus,
      null,
      lang,
    ),
    parsedTranscript: parsed,
    prediction: emptyPred,
    mirrorMode: "rashomon",
    studyCondition: null,
    focusPerson: focusAttendee?.name ?? effectiveFocus,
    analysis: null,
    rashomonPack: null,
    lang,
  });

  const crackCollision = collisions[0];
  const { items: quotes } = getRowProofQuotes({
    row: crackRow,
    collision: crackCollision,
    turns: parsed.turns,
    attendeeProfiles: attendees,
    protectSpeakerNames: false,
    lang,
  });

  const firstCondition = crackRow?.openConditions[0];
  const allCfs = crackRow
    ? getRowCounterfactuals({
        presetId: resolvedId,
        parsedTranscript: parsed,
        row: crackRow,
        lang,
      })
    : [];
  const demoCounterfactuals = firstCondition
    ? allCfs.filter((cf) => cf.conditionId === firstCondition.id).slice(0, 2)
    : allCfs.slice(0, 2);

  const otherAttendee =
    attendees.find(
      (a) =>
        !isSameSpeakerName(a.name, focusAttendee?.name ?? effectiveFocus) &&
        a.roleType !== focusAttendee?.roleType,
    ) ??
    attendees.find(
      (a) => !isSameSpeakerName(a.name, focusAttendee?.name ?? effectiveFocus),
    );

  const meTrack = {
    label: focusAttendee?.name ?? (ko ? "나" : "Me"),
    firstStep: chosenSelfOption.trackVisual.firstStep,
    ...(chosenSelfOption.trackVisual.secondStep
      ? { secondStep: chosenSelfOption.trackVisual.secondStep }
      : {}),
  };

  const otherTrack = {
    label: otherAttendee?.name ?? (ko ? "다른 관점" : "Other view"),
    firstStep: opposingOption.trackVisual.firstStep,
    ...(opposingOption.trackVisual.secondStep
      ? { secondStep: opposingOption.trackVisual.secondStep }
      : {}),
  };

  return {
    presetId: resolvedId,
    hookLine: getPresetHook(resolvedId, lang),
    rows: ledgerRows.map((r) => ({
      order: r.order,
      title: r.recordedAs || r.displayTitle,
      aligned: r.order !== crackRow.order && r.openConditions.length === 0,
    })),
    crack: {
      rowOrder: crackRow?.order ?? 1,
      badgeLabel: isLeadSeat
        ? badgeLabelForKind("hidden-gap", lang)
        : badgeLabelForKind("plan-split", lang),
      quotes,
      meTrack,
      otherTrack,
      conflictPinLabel: crackCollision.conflictPinLabel,
      counterfactuals: demoCounterfactuals,
    },
  };
}

export function getMyPlanTrack(params: {
  topics: TopicChapter[];
  specs:
    | Map<string, { actionOptions: TopicActionOption[] }>
    | Record<string, { actionOptions: TopicActionOption[] }>;
  topicActionChoices: Record<string, string>;
}): MyPlanTrackStop[] {
  const { topics, specs, topicActionChoices } = params;
  const sorted = [...topics].sort((a, b) => a.order - b.order);

  return sorted.map((topic) => {
    const spec =
      specs instanceof Map ? specs.get(topic.id) : specs[topic.id];
    const chosenId = topicActionChoices[topic.id] ?? null;
    const option =
      chosenId && spec
        ? spec.actionOptions.find((o) => o.id === chosenId) ?? null
        : null;

    return {
      topicId: topic.id,
      order: topic.order,
      topicTitle: topic.neutralTitle,
      optionId: option?.id ?? null,
      choiceLabel: option?.label ?? null,
      ...(option
        ? {
            firstStep: option.trackVisual.firstStep,
            ...(option.trackVisual.secondStep
              ? { secondStep: option.trackVisual.secondStep }
              : {}),
            polarity: option.polarity,
          }
        : {}),
    };
  });
}

const GATE_POSTURE_ID_RE =
  /(?:precheck|gate|lock-timing|assign-owner|lock-scope|criteria-first|reopen-point|before|hold|verify|confirm|first|split-test|align|freeze|pre-?check|cap-?first|owner-?first|halfday|tag|screen|async|light|threshold|split|trade|cap|cutoff|joint|alert|ticket)/i;
const PARALLEL_POSTURE_ID_RE =
  /(?:parallel|checkpoint|keep-pace|proceed|ship|as-is|async-note|phase-split|review|next-week|backlog|keep-?as-?is|go-?ahead|later|micro|phase2|audit|walk|skip|ab|optional|tier|prep|follow|dash)/i;

function classifyCounterfactualPosture(
  opt: CounterfactualOption,
): "gate" | "parallel" | "neutral" {
  // Language-independent explicit posture first; ID-only fallback (NEVER localized display text!)
  if (opt.posture === "gate" || opt.posture === "parallel") {
    return opt.posture;
  }
  if (GATE_POSTURE_ID_RE.test(opt.id)) return "gate";
  if (PARALLEL_POSTURE_ID_RE.test(opt.id)) return "parallel";
  return "neutral";
}

export function evaluateRowRepairState(params: {
  row: DecisionLedgerRow | undefined;
  collision: RowCollisionResult;
  selectedCounterfactuals: Record<string, string>;
  lang: "en" | "ko";
}): RowRepairEvaluation {
  const { row, collision, selectedCounterfactuals, lang } = params;
  const ko = lang === "ko";

  const activePatches: ConditionPatchProvenance[] = [];
  const effectBadges: string[] = [];
  const sideCheckBadges: string[] = [];
  const seenEffects = new Set<string>();
  const seenSideChecks = new Set<string>();

  const conditions = row?.openConditions ?? [];
  const seenConditionIds = new Set<string>();

  const pushPatch = (
    conditionId: string,
    selectedOption: CounterfactualOption,
    timestamp: string | null,
    turnId: string | null,
  ) => {
    activePatches.push({
      conditionId,
      selectedOption,
      timestamp,
      turnId,
    });
    if (
      selectedOption.effectBadge &&
      !seenEffects.has(selectedOption.effectBadge)
    ) {
      seenEffects.add(selectedOption.effectBadge);
      effectBadges.push(selectedOption.effectBadge);
    }
    if (
      selectedOption.sideCheckBadge &&
      !seenSideChecks.has(selectedOption.sideCheckBadge)
    ) {
      seenSideChecks.add(selectedOption.sideCheckBadge);
      sideCheckBadges.push(selectedOption.sideCheckBadge);
    }
  };

  for (const cond of conditions) {
    seenConditionIds.add(cond.id);
    const chosenId = selectedCounterfactuals[cond.id];
    if (!chosenId) continue;
    const matched = collision.counterfactuals.find(
      (cf) => cf.conditionId === cond.id && cf.id === chosenId,
    );
    if (!matched) continue;
    pushPatch(
      cond.id,
      matched,
      cond.timestamps[0] ?? null,
      cond.evidenceTurnIds[0] ?? null,
    );
  }

  // Fallback when row is undefined or collision has extra condition counterfactuals
  for (const cf of collision.counterfactuals) {
    if (seenConditionIds.has(cf.conditionId)) continue;
    const chosenId = selectedCounterfactuals[cf.conditionId];
    if (!chosenId || chosenId !== cf.id) continue;
    seenConditionIds.add(cf.conditionId);
    pushPatch(
      cf.conditionId,
      cf,
      collision.timestamps[0] ?? null,
      collision.evidenceTurnIds[0] ?? null,
    );
  }

  let hasGate = false;
  let hasParallel = false;
  let firstGatePatch: ConditionPatchProvenance | null = null;
  let firstParallelPatch: ConditionPatchProvenance | null = null;

  for (const patch of activePatches) {
    const posture = classifyCounterfactualPosture(patch.selectedOption);
    if (posture === "gate") {
      hasGate = true;
      if (!firstGatePatch) firstGatePatch = patch;
    } else if (posture === "parallel") {
      hasParallel = true;
      if (!firstParallelPatch) firstParallelPatch = patch;
    }
  }

  const hasInternalOrderConflict =
    activePatches.length >= 2 && hasGate && hasParallel;
  const conflictNotice = hasInternalOrderConflict
    ? ko
      ? "선택한 제안 중 선행 확인과 병행 착수가 섞여 있어요. 순서를 하나로 맞추면 더 명확해요."
      : "Selected proposals mix pre-start gating and parallel launch—aligning the order avoids friction."
    : null;

  let composedTrack: { firstStep: string; secondStep?: string } | null = null;
  if (activePatches.length === 1) {
    const single = activePatches[0].selectedOption.resolvedTrack;
    composedTrack = {
      firstStep: single.firstStep,
      ...(single.secondStep ? { secondStep: single.secondStep } : {}),
    };
  } else if (activePatches.length >= 2) {
    const leadPatch = firstGatePatch ?? activePatches[0];
    const followPatch =
      (firstParallelPatch && firstParallelPatch !== leadPatch
        ? firstParallelPatch
        : activePatches.find((p) => p !== leadPatch)) ?? activePatches[1];
    const firstStep = leadPatch.selectedOption.resolvedTrack.firstStep;
    const secondCandidate =
      followPatch.selectedOption.resolvedTrack.secondStep ??
      followPatch.selectedOption.resolvedTrack.firstStep ??
      leadPatch.selectedOption.resolvedTrack.secondStep;
    composedTrack = {
      firstStep,
      ...(secondCandidate && secondCandidate !== firstStep
        ? { secondStep: secondCandidate }
        : leadPatch.selectedOption.resolvedTrack.secondStep
          ? { secondStep: leadPatch.selectedOption.resolvedTrack.secondStep }
          : {}),
    };
  }

  return {
    rowId: row?.id ?? collision.rowId,
    activePatches,
    composedTrack,
    effectBadges,
    sideCheckBadges,
    hasInternalOrderConflict,
    conflictNotice,
  };
}

/* ============================================================================
 * R7 Phase 02 (T02): Concrete Minutes Execution Audit, Utterance-Grounded Role
 * Readings, Preset Bento Card Summaries, Seat Defaults & Divergence Hero
 * ========================================================================== */

export type ExecutionSlotKind =
  | "what"
  | "precondition"
  | "timing"
  | "owner"
  | "criteria"
  | "scope";

export type ExecutionSlotState = "stated" | "raised-unsettled";

export type ExecutionSlot = {
  id: string;
  kind: ExecutionSlotKind;
  state: ExecutionSlotState;
  label: string;
  value: string | null;
  blankPrompt: string | null;
  conditionId: string | null;
  evidenceTurnIds: string[];
  timestamps: string[];
};

export type RoleReadingBasis =
  | "closure"
  | "concern"
  | "question"
  | "cutoff"
  | "minimal-only"
  | "self-choice"
  | "team-packet";

export type RoleReading = {
  speaker: string;
  roleTag?: string;
  isFocus: boolean;
  basis: RoleReadingBasis;
  basisLabel: string;
  basisTimestamp: string | null;
  basisTurnId: string | null;
  polarity: "proceed" | "gate" | "defer" | "unknown";
  firstStep: string | null;
  secondStep?: string;
  source: "transcript" | "self" | "team";
};

export type MinutesExecutionAudit = {
  rowId: string;
  topicId: string;
  order: number;
  minutesLine: string;
  verdict: "executable" | "underspecified" | "unclosed" | "repaired";
  verdictLabel: string;
  slots: ExecutionSlot[];
  readings: RoleReading[];
  primaryPair: {
    mine: RoleReading;
    counterpart: RoleReading;
    splitReason: string;
  } | null;
  unknownReaders: RoleReading[];
  auditStrength: number;
};

export type PresetCardSummary = {
  presetId: string;
  situationLabel: string;
  durationLabel: string;
  title: string;
  recordedLine: string;
  missingSlotLabel: string;
  missingLine: string;
  gapCount: number;
  attendees: Array<{ name: string; roleTag: string }>;
};

export type DivergenceHeroSpec = {
  rowId: string;
  topicId: string;
  order: number;
  minutesLine: string;
  mine: RoleReading;
  counterpart: RoleReading;
  causeQuote: ProofQuoteItem | null;
  causeSummary: string;
  totalRows: number;
  splitRowCount: number;
};

type PresetStatedSlotSpec = {
  id: string;
  kind: ExecutionSlotKind;
  label: LocalizedText;
  value: LocalizedText;
  evidenceTurnIds: string[];
};

const PRESET_STATED_SLOTS: Record<
  string,
  Record<string, PresetStatedSlotSpec[]>
> = {
  "pilot-direction": {
    "topic-1": [
      {
        id: "pilot-1-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "사내 라운지로 장소 확정", en: "Hold event in the office lounge" },
        evidenceTurnIds: ["turn-6"],
      },
      {
        id: "pilot-1-stated-timing",
        kind: "timing",
        label: { ko: "진행 시점", en: "Start timing" },
        value: { ko: "오늘 확정 후 초대 안내 바로 발송", en: "Send invites right after locking venue" },
        evidenceTurnIds: ["turn-1", "turn-6"],
      },
    ],
    "topic-2": [
      {
        id: "pilot-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "외부 카페 대신 사내 라운지로 진행", en: "Keep office lounge instead of outside cafe" },
        evidenceTurnIds: ["turn-10"],
      },
      {
        id: "pilot-2-stated-timing",
        kind: "timing",
        label: { ko: "일정 기준", en: "Schedule anchor" },
        value: { ko: "임원진 공유 기준 다음 주 수요일 행사", en: "Next Wednesday date already shared" },
        evidenceTurnIds: ["turn-10"],
      },
    ],
    "topic-3": [
      {
        id: "pilot-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "입장 후 바로 체험 부스로 안내하는 순서", en: "Guide guests straight to hands-on booths" },
        evidenceTurnIds: ["turn-13", "turn-15"],
      },
      {
        id: "pilot-3-stated-timing",
        kind: "timing",
        label: { ko: "후속 시점", en: "Follow-up" },
        value: { ko: "남은 준비 사항은 다음 주 준비 목록에 반영", en: "Track remaining details in next week's prep list" },
        evidenceTurnIds: ["turn-16", "turn-18"],
      },
    ],
  },
  "design-critique": {
    "topic-1": [
      {
        id: "critique-1-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "이벤트 페이지 맨 위에 3단계 참여 안내 배치", en: "Place 3-step guide at the top of sale page" },
        evidenceTurnIds: ["turn-1", "turn-4"],
      },
      {
        id: "critique-1-stated-scope",
        kind: "scope",
        label: { ko: "적용 범위", en: "Scope" },
        value: { ko: "참여 방법 안내용 짧은 3줄 구성", en: "Three short lines explaining how to join" },
        evidenceTurnIds: ["turn-4"],
      },
    ],
    "topic-2": [
      {
        id: "critique-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "페이지 열자마자 할인 쿠폰 팝업 노출", en: "Show coupon pop-up right on page load" },
        evidenceTurnIds: ["turn-8"],
      },
      {
        id: "critique-2-stated-timing",
        kind: "timing",
        label: { ko: "확인 방식", en: "Check timing" },
        value: { ko: "열자마자 띄운 뒤 첫 화면 클릭 반응 확인", en: "Watch first-screen clicks after launch" },
        evidenceTurnIds: ["turn-8"],
      },
    ],
    "topic-3": [
      {
        id: "critique-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "문구와 이미지 초안 전체를 한 번에 작성 후 공유", en: "Draft full wording and images then share" },
        evidenceTurnIds: ["turn-12"],
      },
      {
        id: "critique-3-stated-owner",
        kind: "owner",
        label: { ko: "진행 순서", en: "Handoff" },
        value: { ko: "초안 공유 후 올리기 직전 최종 확인", en: "Quick check right before publishing" },
        evidenceTurnIds: ["turn-12", "turn-14"],
      },
    ],
  },
  "advisor-scope": {
    "topic-1": [
      {
        id: "advisor-1-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "저녁 일정에 팀 퀴즈 게임 추가", en: "Add evening team quiz game to offsite" },
        evidenceTurnIds: ["turn-4"],
      },
      {
        id: "advisor-1-stated-timing",
        kind: "timing",
        label: { ko: "남은 기간", en: "Deadline" },
        value: { ko: "워크숍까지 3주 일정 내 준비 목표", en: "Three weeks left before the offsite" },
        evidenceTurnIds: ["turn-2"],
      },
    ],
    "topic-2": [
      {
        id: "advisor-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "오후 조별 토론 질문 모두 유지", en: "Keep every group discussion question" },
        evidenceTurnIds: ["turn-8"],
      },
      {
        id: "advisor-2-stated-timing",
        kind: "timing",
        label: { ko: "중간 마감", en: "Milestone" },
        value: { ko: "이번 주 금요일 회의 때 바뀐 일정표 초안 공유", en: "Bring updated schedule draft to Friday check-in" },
        evidenceTurnIds: ["turn-11"],
      },
    ],
    "topic-3": [
      {
        id: "advisor-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "워크숍 일정 정리 및 강당 담당 사무실 전화 요청", en: "Lock plan and call venue office directly" },
        evidenceTurnIds: ["turn-13", "turn-16"],
      },
      {
        id: "advisor-3-stated-timing",
        kind: "timing",
        label: { ko: "실행 시점", en: "Action timing" },
        value: { ko: "오늘 중 대관 담당자에게 직접 전화", en: "Call venue office today" },
        evidenceTurnIds: ["turn-16"],
      },
    ],
  },
  "incident-retro": {
    "topic-1": [
      {
        id: "incident-1-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "주문 마감 시간 앞당김 우선 적용", en: "Move up the order cutoff first" },
        evidenceTurnIds: ["turn-6"],
      },
      {
        id: "incident-1-stated-scope",
        kind: "scope",
        label: { ko: "기록 작업", en: "Documentation" },
        value: { ko: "양쪽 시간 기록을 공유 문서에 정리", en: "Attach order timestamps to review notes" },
        evidenceTurnIds: ["turn-8"],
      },
    ],
    "topic-2": [
      {
        id: "incident-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "마감 변경 안내 오늘 우선 공지", en: "Post earlier cutoff notice today" },
        evidenceTurnIds: ["turn-10", "turn-13"],
      },
      {
        id: "incident-2-stated-timing",
        kind: "timing",
        label: { ko: "후속 배치", en: "Deferral" },
        value: { ko: "대량 주문 알림 규칙은 다음 달 계획으로 이동", en: "Move bulk-order alert to next month's list" },
        evidenceTurnIds: ["turn-11", "turn-13"],
      },
    ],
    "topic-3": [
      {
        id: "incident-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "바뀐 마감 안내 공유 및 오늘 점검 종료", en: "Share notice update and close review" },
        evidenceTurnIds: ["turn-16", "turn-17"],
      },
    ],
  },
};

const PRESET_CONDITION_SLOT_META: Record<
  string,
  { kind: ExecutionSlotKind; label: LocalizedText }
> = {
  "pilot-cond-1": {
    kind: "criteria",
    label: { ko: "좌석·마이크 확인 시점", en: "Seat & mic check timing" },
  },
  "pilot-cond-2": {
    kind: "timing",
    label: { ko: "오전 사전 점검 시간", en: "Morning check slot" },
  },
  "pilot-cond-3": {
    kind: "scope",
    label: { ko: "주차·길 안내 기준", en: "Parking & directions" },
  },
  "pilot-cond-4": {
    kind: "criteria",
    label: { ko: "선착순 인원 제한 기준", en: "Guest headcount cap" },
  },
  "pilot-cond-5": {
    kind: "scope",
    label: { ko: "못 다 한 현장 질문", en: "Guest question left unasked" },
  },
  "critique-cond-1": {
    kind: "criteria",
    label: { ko: "글 길이·줄일 기준", en: "Text length limit" },
  },
  "critique-cond-2": {
    kind: "criteria",
    label: { ko: "팝업 바로 닫을 때 기준", en: "Pop-up hold rule" },
  },
  "critique-cond-3": {
    kind: "owner",
    label: { ko: "초안 공유·수정 범위", en: "Handoff & edit scope" },
  },
  "advisor-cond-1": {
    kind: "scope",
    label: { ko: "퀴즈 분담·줄일 순서", en: "Quiz owner & scope trim" },
  },
  "advisor-cond-2": {
    kind: "criteria",
    label: { ko: "건너뛸 질문 우선순위", en: "Discussion skip order" },
  },
  "advisor-cond-3": {
    kind: "precondition",
    label: { ko: "대체 공간·마감 기준일", en: "Backup room & cutoff" },
  },
  "incident-cond-1": {
    kind: "precondition",
    label: { ko: "박스·수거 시간 공동 확인", en: "Box stock & pickup check" },
  },
  "incident-cond-2": {
    kind: "criteria",
    label: { ko: "이번 주 대량 주문 알림", en: "Interim bulk-order alert" },
  },
  "incident-cond-3": {
    kind: "owner",
    label: { ko: "창고 별도 확인 일정", en: "Warehouse follow-up" },
  },
};

function mapCustomCategoryToSlotKind(
  cat: CustomConditionCategory,
): ExecutionSlotKind {
  if (cat === "schedule") return "timing";
  if (cat === "owner") return "owner";
  if (cat === "scope") return "scope";
  if (cat === "validation") return "criteria";
  return "precondition";
}

function defaultSlotLabelForKind(
  kind: ExecutionSlotKind,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  if (kind === "what") return ko ? "결정 내용" : "Decision";
  if (kind === "timing") return ko ? "실행 시점" : "Timing";
  if (kind === "owner") return ko ? "담당자" : "Owner";
  if (kind === "criteria") return ko ? "통과 기준" : "Criteria";
  if (kind === "scope") return ko ? "적용 범위" : "Scope";
  return ko ? "선행 조건" : "Precondition";
}

const BRIEF_ACKNOWLEDGEMENT_RE =
  /^(?:(?:네|예|음|아|어|좋아요|알겠어요|알겠습니다|이해돼요|괜찮아요|아니요)[,.…\s]*(?:그렇구나[,.…\s]*)?(?:그럼\s*)?(?:일정\s*생각하면\s*이해돼요|알겠어요|알겠습니다|좋아요|괜찮아요|그렇게\s*가죠|맞겠네요|감사합니다|수고하셨습니다|고생하셨습니다|네|예)?[.!~]*|(?:okay|ok|sure|right|got\s+it|sounds\s+good|fine|no|yes|yeah)[,.…\s]*(?:got\s+it[,.…\s]*)?(?:that\s+makes\s+sense(?:\s+given\s+the\s+timeline)?|got\s+it|sounds\s+good|fine|thanks(?:\s+everyone)?|i'll\s+try|let's\s+go\s+with\s+that(?:\s+then)?)?[.!~]*)$/i;

function isBriefAcknowledgementOnly(turn: TranscriptTurn): boolean {
  const trimmed = turn.text.trim();
  if (!trimmed) return true;
  if (turn.isMinimalResponse || isPoliteSignOff(trimmed)) return true;
  return BRIEF_ACKNOWLEDGEMENT_RE.test(trimmed);
}

/** True ONLY for a cut-off VICTIM turn (never for the following interrupter turn!). */
function isCutoffVictimTurn(
  turn: TranscriptTurn,
  allTurns: TranscriptTurn[],
): boolean {
  if (/(?:—|--)\s*$/.test(turn.text.trim())) return true;
  const nextTurn = allTurns[turn.index + 1];
  return Boolean(
    nextTurn &&
      nextTurn.isCutoffCandidate &&
      !isSameSpeakerName(nextTurn.speaker, turn.speaker),
  );
}

/** Chapter-level cutoff event detector (either a victim ending or an interrupter candidate). */
function isHardCutoffTurn(turn: TranscriptTurn): boolean {
  return turn.isCutoffCandidate || /(?:—|--)\s*$/.test(turn.text.trim());
}

const CLOSURE_OR_COMMITMENT_CUE_RE =
  /(?:고정하고\s*가죠|목표\s*잡아|부터\s*(?:막아야|앞당겨야)|꼭\s*필요했|바로\s*(?:넣겠|올리겠|적어둘게요|안내\s*보내죠)|우선\s*(?:배포|올리고)|적용하|확정하겠|확정합시다|마무리하겠|마무리합시다|그대로\s*가죠|띄우고\s*반응\s*보죠|초안까지\s*한\s*번에|보고가\s*들어갔|직접\s*전화하면|전화\s*한\s*통\s*넣어|살려두는\s*게\s*(?:안전|좋)|다\s*가져가야(?:지|죠)|딱\s*맞겠네요|다음\s*달\s*계획으로\s*빼고\s*가죠|\b(?:let's\s+aim\s+to|move\s+up\s+the\s+order\s+cutoff\s+first|let's\s+show\s+it\s+right\s+away|i'll\s+draft|let's\s+lock|goes?\s+out\s+first|ships?\s+first|so\s+we(?:'ve|\s+are)\s+(?:aligned|agreed)|give\s+them\s+a\s+call|keep\s+the\s+group\s+discussion|keep\s+all\s+of\s+them|won't\s+feel\s+heavy|already\s+shared\s+.+\s+with\s+leadership|add\s+that\s+to\s+next\s+week's\s+(?:event\s+checklist|prep\s+list)|push\s+that\s+into\s+next\s+month|heart\s+of\s+this\s+offsite|timeline\s+lines\s+up|let's\s+close\s+the\s+review)\b)/i;

const AUDIT_CONCERN_CUE_RE =
  /(?:느끼지는\s*않을까|어쩔\s*수\s*없을까요|먼저\s*닫았잖아요|같이\s*잡아야|장점이\s*크다고\s*봐요|훨씬\s*좋거든요|훨씬\s*편하니까요|걸리긴\s*하는데|확인\s*없이\s*바로\s*보내면|오전\s*두\s*시간이면|빠듯해서\s*3주\s*안에|1주일\s*넘게\s*걸려서|조금\s*줄—|\b(?:(?:could\s+a\s+)?first-time\s+visitor\s+(?:might\s+)?feel|feels\s+less\s+pushy|closed\s+label\s+printing\s+at|only\s+holds\s+if|still\s+think\s+an\s+outside\s+cafe|much\s+easier\s+for\s+visitors|slightly\s+uneasy|bit\s+worried|takes\s+over\s+a\s+week|without\s+checking\s+space|two\s+hours\s+tomorrow\s+morning|already\s+tight\s+with\s+only\s+three\s+weeks)\b)/i;

const SAME_TURN_CONDITIONAL_GATE_RE =
  /(?:대신\s*.+?(?:같이|함께|먼저|해야|잡아야)|같이\s*잡아야|먼저\s*확인해야|전제로|조건으로|\b(?:only\s+holds\s+if|only\s+if|provided\s+that|as\s+long\s+as|contingent\s+on|needs\s+to\s+also)\b)/i;

function isAuditClosureTurn(turn: TranscriptTurn): boolean {
  const trimmed = turn.text.trim();
  if (!trimmed || isBriefAcknowledgementOnly(turn)) return false;
  if (QUESTION_DECISION_REJECT_RE.test(trimmed)) return false;
  if (CHAPTER_DEFERRAL_WITHDRAWAL_RE.test(trimmed)) return false;
  return (
    isAffirmativeDecisionUtterance(trimmed) ||
    CLOSURE_OR_COMMITMENT_CUE_RE.test(trimmed)
  );
}

function isAuditConcernTurn(turn: TranscriptTurn): boolean {
  const trimmed = turn.text.trim();
  if (!trimmed || isBriefAcknowledgementOnly(turn)) return false;
  return (
    CONCERN_LEXICON_RE.test(trimmed) ||
    AUDIT_CONCERN_CUE_RE.test(trimmed) ||
    CHAPTER_DEFERRAL_WITHDRAWAL_RE.test(trimmed) ||
    /\.\.\.\s*$|…\s*$/.test(trimmed)
  );
}

function buildReadingBasisLabel(
  basis: RoleReadingBasis,
  timestamp: string | null,
  lang: "en" | "ko",
): string {
  const ko = lang === "ko";
  const tsPrefix = timestamp ? `${timestamp} ` : "";
  if (basis === "self-choice") {
    return ko ? "내가 고른 내일 행동 기준" : "Based on your chosen next step";
  }
  if (basis === "team-packet") {
    return ko ? "제출된 해석 코드 기준" : "From submitted read code";
  }
  if (basis === "closure") {
    return ko
      ? `${tsPrefix}마지막 정리 말 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} wrap-up`
        : "Based on wrap-up remark";
  }
  if (basis === "cutoff") {
    return ko
      ? `${tsPrefix}말이 끊긴 순간 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} cut-off`
        : "Based on cut-off remark";
  }
  if (basis === "concern") {
    return ko
      ? `${tsPrefix}걱정한 말 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} concern`
        : "Based on concern raised";
  }
  if (basis === "question") {
    return ko
      ? "질문만 있어 입장을 알 수 없음"
      : "Unclear from question alone";
  }
  return ko ? "짧은 대답만 있어 알 수 없음" : "Unclear from brief reply alone";
}

function trackStepsForPolarity(
  polarity: "proceed" | "gate" | "defer" | "unknown",
  actionOptions: TopicActionOption[],
): { firstStep: string | null; secondStep?: string } {
  if (polarity === "unknown") {
    return { firstStep: null };
  }
  const matched =
    actionOptions.find((o) => o.polarity === polarity) ??
    (polarity === "defer"
      ? actionOptions.find((o) => o.polarity === "gate")
      : undefined);
  if (!matched) return { firstStep: null };
  return {
    firstStep: matched.trackVisual.firstStep,
    ...(matched.trackVisual.secondStep
      ? { secondStep: matched.trackVisual.secondStep }
      : {}),
  };
}

export function getRowExecutionAudit(params: {
  presetId: string;
  row: DecisionLedgerRow | undefined;
  collision: RowCollisionResult;
  turns: TranscriptTurn[];
  topics?: TopicChapter[];
  attendeeProfiles?: AttendeeProfile[];
  topicActionChoices?: Record<string, string>;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  peerPackets?: BlindPinPacket[];
  focusPerson?: string;
  allowTeamReadings?: boolean;
  protectSpeakerNames?: boolean;
  lang: "en" | "ko";
}): MinutesExecutionAudit {
  const {
    presetId,
    row,
    collision,
    turns,
    topics,
    attendeeProfiles = [],
    topicActionChoices = {},
    selectedCounterfactuals = {},
    customMinutesRewrites = {},
    peerPackets = [],
    focusPerson = "",
    allowTeamReadings = false,
    protectSpeakerNames = false,
    lang,
  } = params;

  const ko = lang === "ko";
  const parsedProxy: ParsedTranscript = {
    turns,
    speakers: Array.from(
      turns.reduce((acc, t) => {
        const prev = acc.get(t.speaker);
        if (prev) {
          prev.turnCount += 1;
          prev.charCount += t.charCount;
        } else {
          acc.set(t.speaker, {
            name: t.speaker,
            turnCount: 1,
            charCount: t.charCount,
          });
        }
        return acc;
      }, new Map<string, { name: string; turnCount: number; charCount: number }>())
        .values(),
    ),
  };

  const effectivePresetId = resolveEffectivePresetId(presetId, parsedProxy);
  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const topicId = row?.topicId ?? collision.topicId;
  const order = row?.order ?? collision.order;
  const rowId = row?.id ?? collision.rowId;
  const openConditions = row?.openConditions ?? [];
  const allSpeakers = turns.map((t) => t.speaker);
  const lockedAliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(allSpeakers, lang)
    : {};

  const profileBySpeaker = new Map<string, AttendeeProfile>();
  for (const p of attendeeProfiles) {
    profileBySpeaker.set(p.name.trim().toLowerCase(), p);
  }

  // 1. Build concrete ExecutionSlots (curated "stated" ONLY for presets — NEVER hallucinated on "custom"!)
  const slots: ExecutionSlot[] = [];
  if (effectivePresetId !== "custom") {
    const statedSpecs =
      PRESET_STATED_SLOTS[effectivePresetId]?.[topicId] ??
      PRESET_STATED_SLOTS[effectivePresetId]?.[`topic-${order}`] ??
      [];
    for (const sSpec of statedSpecs) {
      const resolved = resolveTurnTimestamps(sSpec.evidenceTurnIds, turnsById);
      slots.push({
        id: sSpec.id,
        kind: sSpec.kind,
        state: "stated",
        label: sSpec.label[lang],
        value: sSpec.value[lang],
        blankPrompt: null,
        conditionId: null,
        evidenceTurnIds: resolved.evidenceTurnIds,
        timestamps: resolved.timestamps,
      });
    }
  }

  for (const cond of openConditions) {
    const presetMeta =
      effectivePresetId !== "custom"
        ? PRESET_CONDITION_SLOT_META[cond.id]
        : undefined;
    const customCat = inferCustomCategoryFromCondition(cond);
    const kind = presetMeta?.kind ?? mapCustomCategoryToSlotKind(customCat);
    const label = presetMeta
      ? presetMeta.label[lang]
      : defaultSlotLabelForKind(kind, lang);
    slots.push({
      id: `slot-${cond.id}`,
      kind,
      state: "raised-unsettled",
      label,
      value: null,
      blankPrompt: cond.label,
      conditionId: cond.id,
      evidenceTurnIds: [...cond.evidenceTurnIds],
      timestamps: [...cond.timestamps],
    });
  }

  // 2. Chapter turns & execution options
  const chapterTurns =
    resolveChapterTurnsForProof({
      row,
      collision,
      turns,
      topics,
    }) ?? turns;
  const chapterTopic: TopicChapter = topics?.find((t) => t.id === topicId) ?? {
    id: topicId,
    order,
    neutralTitle: row?.topicTitle ?? collision.topicTitle,
    turnIds: chapterTurns.map((t) => t.id),
    startTurnIndex: chapterTurns[0]?.index ?? 0,
    endTurnIndex: chapterTurns[chapterTurns.length - 1]?.index ?? 0,
    timestampStart: chapterTurns[0]?.timestamp ?? "",
    timestampEnd: chapterTurns[chapterTurns.length - 1]?.timestamp ?? "",
    timestampRange: row?.timestampRange ?? "",
    speakers: uniqueSpeakersInOrder(chapterTurns),
  };

  const execSpec = getTopicExecutionSpec({
    presetId: effectivePresetId,
    parsedTranscript: parsedProxy,
    topic: chapterTopic,
    lang,
  });

  // 3. Determine verdict
  const hasCutoffInChapter = chapterTurns.some((t) => isHardCutoffTurn(t));
  const hasUnansweredQ = chapterTurns.some((t, idx) => {
    if (!isQuestionTurn(t)) return false;
    const cat = classifyCustomConditionCategory(t.text, isCutoffLikeTurn(t));
    return !matchQuestionAnswerInChapter(chapterTurns, idx, cat).answered;
  });

  const rawRewriteDraft = row ? customMinutesRewrites[row.id] : undefined;
  const liveRedline =
    row && rawRewriteDraft && rawRewriteDraft.trim().length > 0
      ? evaluateLiveMinutesRewrite({
          presetId: effectivePresetId,
          row,
          slots,
          draftText: rawRewriteDraft,
          lang,
        })
      : null;
  const satisfiedSlotIds = new Set<string>();
  const satisfiedConditionIds = new Set<string>();
  if (liveRedline?.isEdited && liveRedline.hasAnyClosed && row) {
    const checkBySlotId = new Map(
      liveRedline.checks.map((c) => [c.slotId, c]),
    );
    const checkByConditionId = new Map(
      liveRedline.checks
        .filter((c) => Boolean(c.conditionId))
        .map((c) => [c.conditionId as string, c]),
    );
    for (const c of liveRedline.checks) {
      if (!c.satisfied) continue;
      satisfiedSlotIds.add(c.slotId);
      if (c.conditionId) {
        satisfiedConditionIds.add(c.conditionId);
      }
    }
    for (const slot of slots) {
      if (
        satisfiedSlotIds.has(slot.id) ||
        (slot.conditionId && satisfiedConditionIds.has(slot.conditionId))
      ) {
        const matchedCheck =
          checkBySlotId.get(slot.id) ??
          (slot.conditionId
            ? checkByConditionId.get(slot.conditionId)
            : undefined);
        slot.state = "stated";
        slot.value = extractConciseRewriteValue(
          liveRedline.addedDeltaText,
          row.recordedAs,
          matchedCheck?.matchedCue,
          36,
        );
      }
    }
  }

  const repairEval = evaluateRowRepairState({
    row,
    collision,
    selectedCounterfactuals,
    lang,
  });
  const hasInternalOrderConflict = Boolean(repairEval.hasInternalOrderConflict);
  const coveredByPatch = new Set(
    repairEval.activePatches.map((p) => p.conditionId),
  );
  const rewriteActive = Boolean(liveRedline?.isEdited);
  const rewriteContradicted = Boolean(liveRedline?.hasContradiction);

  const allConditionsCovered = rewriteActive
    ? !rewriteContradicted &&
      (openConditions.length > 0
        ? openConditions.every((c) => satisfiedConditionIds.has(c.id))
        : Boolean(liveRedline?.allClosed))
    : !hasInternalOrderConflict &&
      openConditions.length > 0 &&
      openConditions.every((c) => coveredByPatch.has(c.id));
  const repairedByRewrite =
    rewriteActive && allConditionsCovered && openConditions.length > 0;

  let verdict: MinutesExecutionAudit["verdict"];
  if (allConditionsCovered) {
    verdict = "repaired";
  } else if (openConditions.length === 0) {
    verdict = "executable";
  } else if (hasCutoffInChapter || hasUnansweredQ) {
    verdict = "unclosed";
  } else {
    verdict = "underspecified";
  }

  const verdictLabel =
    verdict === "repaired"
      ? repairedByRewrite
        ? ko
          ? "직접 보완됨"
          : "Rewritten"
        : ko
          ? "보완 제안 반영됨"
          : "Patch proposal added"
      : verdict === "executable"
        ? ko
          ? "바로 실행 가능"
          : "Ready to execute"
        : verdict === "unclosed"
          ? ko
            ? "닫히지 않은 쟁점"
            : "Left unclosed"
          : ko
            ? "실행 조건 미정"
            : "Needs execution check";

  // 4. Derive utterance-grounded RoleReadings strictly from chapterTurns (zero role stereotyping!)
  const chapterSpeakerNames = uniqueSpeakersInOrder(chapterTurns);
  const focusKey = focusPerson.trim().toLowerCase();
  const displaySpeaker = (rawName: string): string => {
    if (!protectSpeakerNames) return rawName;
    const key = rawName.trim().toLowerCase();
    return lockedAliasMap[key] ?? (ko ? "참석자 A" : "Participant A");
  };

  // Verified peer packet map (strictly per-topic, ONLY when allowTeamReadings && !protectSpeakerNames)
  const verifiedPeerByKey = new Map<string, BlindPinPacket>();
  if (allowTeamReadings && !protectSpeakerNames && peerPackets.length > 0) {
    const currentHash = computeTranscriptHash(turns);
    for (const pkt of peerPackets) {
      const pKey = pkt.speaker.trim().toLowerCase();
      if (!pKey || pKey === focusKey) continue;
      if (pkt.transcriptHash && pkt.transcriptHash !== currentHash) continue;
      verifiedPeerByKey.set(pKey, pkt);
    }
  }

  const readings: RoleReading[] = chapterSpeakerNames.map((spName) => {
    const spKey = spName.trim().toLowerCase();
    const isFocus = Boolean(focusKey) && spKey === focusKey;
    const profile = profileBySpeaker.get(spKey);
    const spTurns = chapterTurns.filter((t) => isSameSpeakerName(t.speaker, spName));

    const cutoffTurn =
      spTurns.find((t) => isCutoffVictimTurn(t, turns)) ?? null;
    const concernTurn =
      spTurns.find(
        (t) => !isCutoffVictimTurn(t, turns) && isAuditConcernTurn(t),
      ) ?? null;
    const closureTurn =
      [...spTurns].reverse().find((t) => isAuditClosureTurn(t)) ?? null;
    const questionTurn = spTurns.find((t) => isQuestionTurn(t)) ?? null;
    const minimalTurn = spTurns[spTurns.length - 1] ?? null;

    let basis: RoleReadingBasis;
    let polarity: RoleReading["polarity"];
    let basisTurn: TranscriptTurn | null;

    if (cutoffTurn) {
      basis = "cutoff";
      polarity = "defer";
      basisTurn = cutoffTurn;
    } else if (concernTurn && !closureTurn) {
      basis = "concern";
      polarity = "gate";
      basisTurn = concernTurn;
    } else if (concernTurn && closureTurn) {
      // Later concern wins; on the SAME turn, only an explicit conditional dependency ("only holds if" / "대신 ... 같이 잡아야") overrides closure!
      if (
        concernTurn.index > closureTurn.index ||
        (concernTurn.index === closureTurn.index &&
          (SAME_TURN_CONDITIONAL_GATE_RE.test(concernTurn.text) ||
            CHAPTER_DEFERRAL_WITHDRAWAL_RE.test(concernTurn.text)))
      ) {
        basis = "concern";
        polarity = "gate";
        basisTurn = concernTurn;
      } else {
        basis = "closure";
        polarity = "proceed";
        basisTurn = closureTurn;
      }
    } else if (closureTurn) {
      basis = "closure";
      polarity = "proceed";
      basisTurn = closureTurn;
    } else if (questionTurn) {
      basis = "question";
      polarity = "unknown";
      basisTurn = questionTurn;
    } else {
      basis = "minimal-only";
      polarity = "unknown";
      basisTurn = minimalTurn;
    }

    let source: RoleReading["source"] = "transcript";
    let basisTimestamp: string | null = basisTurn?.timestamp ?? null;
    let basisTurnId: string | null = basisTurn?.id ?? null;
    let steps = trackStepsForPolarity(polarity, execSpec.actionOptions);
    let basisLabel = buildReadingBasisLabel(basis, basisTimestamp, lang);

    // Override focus speaker if user explicitly picked a Step 2 / inline action choice
    if (isFocus && topicActionChoices[topicId]) {
      const chosenOpt = execSpec.actionOptions.find(
        (o) => o.id === topicActionChoices[topicId],
      );
      if (chosenOpt) {
        source = "self";
        basis = "self-choice";
        polarity = chosenOpt.polarity === "unsure" ? "unknown" : chosenOpt.polarity;
        steps =
          polarity === "unknown"
            ? { firstStep: null }
            : {
                firstStep: chosenOpt.trackVisual.firstStep,
                ...(chosenOpt.trackVisual.secondStep
                  ? { secondStep: chosenOpt.trackVisual.secondStep }
                  : {}),
              };
        basisLabel =
          polarity === "unknown"
            ? ko
              ? "잘 모름으로 표시함"
              : "Marked as not sure"
            : buildReadingBasisLabel("self-choice", null, lang);
      }
    } else if (!isFocus && verifiedPeerByKey.has(spKey)) {
      const peerPkt = verifiedPeerByKey.get(spKey)!;
      const peerPol = inferPeerActionPolarity(
        peerPkt,
        topicId,
        chapterTopic.turnIds,
      );
      if (peerPol && peerPol !== "unsure") {
        source = "team";
        basis = "team-packet";
        polarity = peerPol;
        steps = trackStepsForPolarity(peerPol, execSpec.actionOptions);
        basisTimestamp = null;
        basisTurnId = null;
        basisLabel = buildReadingBasisLabel("team-packet", null, lang);
      }
    }

    return {
      speaker: displaySpeaker(spName),
      ...(protectSpeakerNames
        ? {}
        : profile?.roleTag
          ? { roleTag: profile.roleTag }
          : {}),
      isFocus,
      basis,
      basisLabel,
      basisTimestamp,
      basisTurnId,
      polarity,
      firstStep: steps.firstStep,
      ...(steps.secondStep ? { secondStep: steps.secondStep } : {}),
      source,
    };
  });

  // If focus speaker didn't speak in this chapter yet picked a self-choice, include their reading
  if (
    focusKey &&
    !readings.some((r) => r.isFocus) &&
    topicActionChoices[topicId]
  ) {
    const chosenOpt = execSpec.actionOptions.find(
      (o) => o.id === topicActionChoices[topicId],
    );
    if (chosenOpt) {
      const focusProf = profileBySpeaker.get(focusKey);
      const pol = chosenOpt.polarity === "unsure" ? "unknown" : chosenOpt.polarity;
      readings.unshift({
        speaker: displaySpeaker(focusPerson),
        ...(protectSpeakerNames
          ? {}
          : focusProf?.roleTag
            ? { roleTag: focusProf.roleTag }
            : {}),
        isFocus: true,
        basis: "self-choice",
        basisLabel:
          pol === "unknown"
            ? ko
              ? "잘 모름으로 표시함"
              : "Marked as not sure"
            : buildReadingBasisLabel("self-choice", null, lang),
        basisTimestamp: null,
        basisTurnId: null,
        polarity: pol,
        firstStep: pol === "unknown" ? null : chosenOpt.trackVisual.firstStep,
        ...(pol !== "unknown" && chosenOpt.trackVisual.secondStep
          ? { secondStep: chosenOpt.trackVisual.secondStep }
          : {}),
        source: "self",
      });
    }
  }

  const knownReadings = readings.filter((r) => r.polarity !== "unknown");
  const unknownReaders = readings.filter((r) => r.polarity === "unknown");

  // 5. Build primaryPair (concrete 2-lane contrast whenever >= 2 known contrasting readings exist)
  let primaryPair: MinutesExecutionAudit["primaryPair"] = null;
  const focusKnown = knownReadings.find((r) => r.isFocus) ?? null;
  const proceedReader = knownReadings.find((r) => r.polarity === "proceed") ?? null;
  const holdReader =
    knownReadings.find(
      (r) => r.polarity === "gate" || r.polarity === "defer",
    ) ?? null;

  let mine: RoleReading | null = null;
  let counterpart: RoleReading | null = null;

  if (focusKnown) {
    mine = focusKnown;
    counterpart =
      knownReadings.find(
        (r) =>
          r !== focusKnown &&
          ((focusKnown.polarity === "proceed" &&
            (r.polarity === "gate" || r.polarity === "defer")) ||
            ((focusKnown.polarity === "gate" ||
              focusKnown.polarity === "defer") &&
              r.polarity === "proceed")),
      ) ??
      knownReadings.find((r) => r !== focusKnown) ??
      null;
  } else if (proceedReader && holdReader) {
    mine = proceedReader;
    counterpart = holdReader;
  } else if (knownReadings.length >= 2) {
    mine = knownReadings[0];
    counterpart = knownReadings[1];
  }

  if (mine && counterpart) {
    const opposes =
      (mine.polarity === "proceed" &&
        (counterpart.polarity === "gate" || counterpart.polarity === "defer")) ||
      ((mine.polarity === "gate" || mine.polarity === "defer") &&
        counterpart.polarity === "proceed");
    const rawSplitReason = opposes
      ? ko
        ? "한쪽은 바로 시작할 준비로, 다른 쪽은 먼저 확인하고 시작하는 순서로 읽었어요."
        : "One reading starts right away while the other expects a check first."
      : ko
        ? "같은 방향이라도 먼저 확인할 조건과 시점이 아직 비어 있어요."
        : "Even on a shared track, concrete criteria and timing still remain open.";
    primaryPair = {
      mine,
      counterpart,
      splitReason: protectSpeakerNames
        ? maskLockedSpeakerNamesInText(rawSplitReason, allSpeakers, lang, lockedAliasMap)
        : rawSplitReason,
    };
  }

  // Deterministic ranking independent of whether topicActionChoices was filled
  let auditStrength = 10;
  if (verdict === "unclosed") {
    auditStrength = 95 + openConditions.length * 5;
  } else if (verdict === "underspecified") {
    auditStrength = 75 + openConditions.length * 5 + (primaryPair ? 10 : 0);
  } else if (verdict === "repaired") {
    auditStrength = 25;
  }

  return {
    rowId,
    topicId,
    order,
    minutesLine: row?.recordedAs || collision.recordedAs || collision.displayTitle,
    verdict,
    verdictLabel,
    slots,
    readings,
    primaryPair,
    unknownReaders,
    auditStrength,
  };
}

const PRESET_CARD_SUMMARIES: Record<
  string,
  {
    situationLabel: LocalizedText;
    recordedLine: LocalizedText;
    missingSlotLabel: LocalizedText;
    missingLine: LocalizedText;
  }
> = {
  "pilot-direction": {
    situationLabel: { ko: "결정 회의", en: "Decision meeting" },
    recordedLine: {
      ko: "사내 라운지에서 열기로 정함",
      en: "Hold next week's event in the office lounge",
    },
    missingSlotLabel: { ko: "좌석·마이크 확인", en: "Chair & mic check" },
    missingLine: {
      ko: "초대 보내기 전에 의자·마이크부터 확인할지 비어 있음",
      en: "Whether to check chairs and mics before sending invites is unset",
    },
  },
  "design-critique": {
    situationLabel: { ko: "이벤트 기획", en: "Event planning" },
    recordedLine: {
      ko: "열자마자 쿠폰 팝업을 띄우기로 함",
      en: "Show the coupon pop-up right when the page opens",
    },
    missingSlotLabel: { ko: "바로 닫을 때 기준", en: "When people close it" },
    missingLine: {
      ko: "손님이 바로 닫으면 언제 뒤로 미룰지 비어 있음",
      en: "When to delay the pop-up if visitors close it right away is unset",
    },
  },
  "advisor-scope": {
    situationLabel: { ko: "워크숍 준비", en: "Offsite prep" },
    recordedLine: {
      ko: "저녁 퀴즈를 넣고 오후 토론은 그대로 유지",
      en: "Add an evening quiz and keep all afternoon discussions",
    },
    missingSlotLabel: { ko: "줄일 순서·대체 공간", en: "What to cut & backup room" },
    missingLine: {
      ko: "시간이 모자라면 뭘 줄일지, 강당이 안 될 때 대안이 비어 있음",
      en: "What gets trimmed if time runs short and the backup room are unset",
    },
  },
  "incident-retro": {
    situationLabel: { ko: "문제 점검", en: "Issue review" },
    recordedLine: {
      ko: "주문 마감 시간부터 앞당기기로 함",
      en: "Move the daily order cutoff earlier first",
    },
    missingSlotLabel: { ko: "창고·수거 확인", en: "Boxes & pickup time" },
    missingLine: {
      ko: "창고 박스 재고와 택배 수거 시간을 언제 확인할지 비어 있음",
      en: "When to check box stock and courier pickup time is unset",
    },
  },
};

export function getPresetCardSummary(
  presetId: string,
  lang: "en" | "ko",
): PresetCardSummary {
  const resolvedId = PRESET_META_MAP[presetId]
    ? presetId
    : TRANSCRIPT_PRESETS[0].id;
  const spec = PRESET_META_MAP[resolvedId];
  const cardSpec = PRESET_CARD_SUMMARIES[resolvedId] ?? PRESET_CARD_SUMMARIES["pilot-direction"];
  const gapCount = spec.topics.reduce(
    (sum, t) => sum + t.openConditions.length,
    0,
  );

  return {
    presetId: resolvedId,
    situationLabel: cardSpec.situationLabel[lang],
    durationLabel:
      PRESET_SHORT_DURATION[resolvedId]?.[lang] ?? spec.durationLabel[lang],
    title: spec.title[lang],
    recordedLine: cardSpec.recordedLine[lang],
    missingSlotLabel: cardSpec.missingSlotLabel[lang],
    missingLine: cardSpec.missingLine[lang],
    gapCount,
    attendees: spec.attendees.map((a) => ({
      name: lang === "ko" ? a.koName : a.enName,
      roleTag: a.roleTag[lang],
    })),
  };
}

export function getSeatDefaultActionChoices(
  presetId: string,
  seatName: string,
  lang: "en" | "ko",
): Record<string, string> {
  const resolvedId = PRESET_META_MAP[presetId]
    ? presetId
    : TRANSCRIPT_PRESETS[0].id;
  const presetObj =
    TRANSCRIPT_PRESETS.find((p) => p.id === resolvedId) ?? TRANSCRIPT_PRESETS[0];
  const rawTranscript =
    lang === "ko" ? presetObj.transcriptKo : presetObj.transcriptEn;
  const parsed = parseTranscript(rawTranscript);
  const topics = extractNeutralTopics({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });
  const attendees = getAttendeeProfiles({
    presetId: resolvedId,
    parsedTranscript: parsed,
    lang,
  });
  const emptyPred: UserPrediction = {
    predictedDissentClosed: null,
    predictedQuietSpeaker: "",
    intendedStance: "",
    intendedNote: "",
    markedTurnIds: [],
    pinFeels: {},
    peekedTranscript: false,
  };
  const rows = buildDecisionLedger({
    presetId: resolvedId,
    topics,
    parsedTranscript: parsed,
    analysis: null,
    rashomonPack: null,
    mirrorMode: "solo",
    focusPerson: seatName,
    prediction: emptyPred,
    topicFeels: {},
    nextActionPlan: "unset",
    nextActionNote: "",
    reflections: {},
    decisionResolutions: {},
    revealComparison: true,
    lang,
  });
  const collisions = computeRowCollisions({
    presetId: resolvedId,
    rows,
    topics,
    topicActionChoices: {},
    peerPackets: [],
    parsedTranscript: parsed,
    prediction: emptyPred,
    mirrorMode: "solo",
    studyCondition: null,
    focusPerson: seatName,
    analysis: null,
    rashomonPack: null,
    lang,
  });

  const choices: Record<string, string> = {};
  for (let i = 0; i < topics.length; i += 1) {
    const topic = topics[i];
    const row = rows[i];
    const collision = collisions[i];
    if (!topic || !collision) continue;

    const audit = getRowExecutionAudit({
      presetId: resolvedId,
      row,
      collision,
      turns: parsed.turns,
      topics,
      attendeeProfiles: attendees,
      topicActionChoices: {},
      selectedCounterfactuals: {},
      peerPackets: [],
      focusPerson: seatName,
      allowTeamReadings: false,
      protectSpeakerNames: false,
      lang,
    });
    const seatReading = audit.readings.find((r) => r.isFocus);
    const execSpec = getTopicExecutionSpec({
      presetId: resolvedId,
      parsedTranscript: parsed,
      topic,
      lang,
    });

    if (seatReading && seatReading.polarity !== "unknown") {
      const matched = execSpec.actionOptions.find(
        (o) => o.polarity === seatReading.polarity,
      );
      if (matched) {
        choices[topic.id] = matched.id;
      }
    } else if (seatReading) {
      const unsureOpt = execSpec.actionOptions.find(
        (o) => o.polarity === "unsure",
      );
      if (unsureOpt) {
        choices[topic.id] = unsureOpt.id;
      }
    }
  }

  return choices;
}

export function getDivergenceHero(params: {
  presetId: string;
  rows: DecisionLedgerRow[];
  collisions: RowCollisionResult[];
  turns: TranscriptTurn[];
  topics?: TopicChapter[];
  attendeeProfiles?: AttendeeProfile[];
  topicActionChoices?: Record<string, string>;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  peerPackets?: BlindPinPacket[];
  focusPerson?: string;
  allowTeamReadings?: boolean;
  protectSpeakerNames?: boolean;
  lang: "en" | "ko";
}): DivergenceHeroSpec | null {
  const {
    presetId,
    rows,
    collisions,
    turns,
    topics,
    attendeeProfiles = [],
    topicActionChoices = {},
    selectedCounterfactuals = {},
    customMinutesRewrites = {},
    peerPackets = [],
    focusPerson = "",
    allowTeamReadings = false,
    protectSpeakerNames = false,
    lang,
  } = params;

  if (rows.length === 0 || collisions.length === 0) return null;

  const ko = lang === "ko";
  const rowsById = new Map(rows.map((r) => [r.id, r]));
  const allSpeakers = turns.map((t) => t.speaker);
  const lockedAliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(allSpeakers, lang)
    : {};

  const audited = collisions.map((collision) => {
    const row = rowsById.get(collision.rowId);
    const audit = getRowExecutionAudit({
      presetId,
      row,
      collision,
      turns,
      topics,
      attendeeProfiles,
      topicActionChoices,
      selectedCounterfactuals,
      customMinutesRewrites,
      peerPackets,
      focusPerson,
      allowTeamReadings,
      protectSpeakerNames,
      lang,
    });
    return { row, collision, audit };
  });

  const splitRowCount = audited.filter(
    ({ audit }) =>
      audit.verdict === "underspecified" || audit.verdict === "unclosed",
  ).length;

  const ranked = [...audited]
    .filter(({ audit }) => audit.primaryPair !== null)
    .sort((a, b) => {
      const aOpen =
        a.audit.verdict === "underspecified" || a.audit.verdict === "unclosed"
          ? 1
          : 0;
      const bOpen =
        b.audit.verdict === "underspecified" || b.audit.verdict === "unclosed"
          ? 1
          : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;

      const aPair = a.audit.primaryPair!;
      const bPair = b.audit.primaryPair!;
      const aContrasts =
        aPair.mine.polarity !== aPair.counterpart.polarity &&
        aPair.mine.firstStep !== aPair.counterpart.firstStep
          ? 1
          : 0;
      const bContrasts =
        bPair.mine.polarity !== bPair.counterpart.polarity &&
        bPair.mine.firstStep !== bPair.counterpart.firstStep
          ? 1
          : 0;
      if (aContrasts !== bContrasts) return bContrasts - aContrasts;

      return (
        b.audit.auditStrength - a.audit.auditStrength ||
        a.audit.order - b.audit.order
      );
    });

  const top = ranked[0];
  if (!top || !top.audit.primaryPair) return null;

  const { items: quotes } = getRowProofQuotes({
    row: top.row,
    collision: top.collision,
    turns,
    topics,
    attendeeProfiles,
    protectSpeakerNames,
    lang,
  });

  const rawCauseQuote =
    quotes.find((q) => q.role === "cutoff") ??
    quotes.find((q) => q.role === "concern") ??
    quotes.find((q) => q.role === "question") ??
    quotes[0] ??
    null;

  const causeQuote: ProofQuoteItem | null = rawCauseQuote
    ? {
        ...rawCauseQuote,
        excerpt: protectSpeakerNames
          ? maskLockedSpeakerNamesInText(
              rawCauseQuote.excerpt,
              allSpeakers,
              lang,
              lockedAliasMap,
            )
          : rawCauseQuote.excerpt,
      }
    : null;

  const rawCauseSummary = causeQuote
    ? ko
      ? `${causeQuote.timestamp} ${causeQuote.speaker}의 발언에서 꺼낸 조건이 닫히지 않아 해석이 갈렸어요.`
      : `A condition raised by ${causeQuote.speaker} at ${causeQuote.timestamp} stayed open, splitting next steps.`
    : top.audit.primaryPair.splitReason;

  const causeSummary = protectSpeakerNames
    ? maskLockedSpeakerNamesInText(
        rawCauseSummary,
        allSpeakers,
        lang,
        lockedAliasMap,
      )
    : rawCauseSummary;

  return {
    rowId: top.audit.rowId,
    topicId: top.audit.topicId,
    order: top.audit.order,
    minutesLine: top.audit.minutesLine,
    mine: top.audit.primaryPair.mine,
    counterpart: top.audit.primaryPair.counterpart,
    causeQuote,
    causeSummary,
    totalRows: rows.length,
    splitRowCount,
  };
}

/* ==========================================================================
 * Ver.20.0 — Turn Dot Map, Conditional Execution Probe, Execution
 * Compatibility & Strict 3-State Verification
 * ========================================================================== */

export type TurnDotState = "kept" | "dropped" | "waiting" | "passed";

export type TurnDotItem = {
  turnId: string;
  turnIndex: number;
  timestamp: string;
  topicId: string;
  rowId: string;
  rowOrder: number;
  state: TurnDotState;
  conditionId: string | null;
  label: string | null;
  excerpt: string;
  isMinimal: boolean;
  isCutoff: boolean;
};

export type TopicDotGroup = {
  rowId: string;
  topicId: string;
  order: number;
  recordedLine: string;
  dots: TurnDotItem[];
  keptCount: number;
  droppedCount: number;
  waitingCount: number;
  passedCount: number;
};

export type MeetingDotMap = {
  totalTurns: number;
  keptCount: number;
  droppedCount: number;
  waitingCount: number;
  passedCount: number;
  groups: TopicDotGroup[];
};

export type EvidenceSourceKind =
  | "observed-team"
  | "observed-self"
  | "sample-simulation"
  | "inferred-transcript";

export type VerificationStage =
  | "open"
  | "model-aligned"
  | "self-marked"
  | "recheck-verified";

export type ConditionalProbeOption = {
  stance: ConditionalActionStance;
  label: string;
  shortLabel: string;
  description: string;
};

export type TopicConditionalProbe = {
  rowId: string;
  topicId: string;
  order: number;
  minutesLine: string;
  vignette: string;
  question: string;
  options: ConditionalProbeOption[];
};

export type ExecutionCompatibilityStatus =
  | "incompatible"
  | "compatible"
  | "draft-mismatch"
  | "deadlock-risk"
  | "insufficient-data";

export type ExecutionCompatibilityResult = {
  rowId: string;
  status: ExecutionCompatibilityStatus;
  source: EvidenceSourceKind;
  observedCount: number;
  proceedCount: number;
  gateCount: number;
  clarifyCount: number;
  outOfScopeCount: number;
  headline: string;
  detail: string;
  protectsParticipantCounts: boolean;
};

export type RowVerificationState = {
  rowId: string;
  stage: VerificationStage;
  lineUpdated: boolean;
  modelAligned: boolean;
  teamRechecked: boolean;
  source: EvidenceSourceKind;
  statusLabel: string;
  detailLabel: string;
  canMarkVerified: boolean;
};

const PRESET_DOT_ANCHOR_TURN: Record<string, string> = {
  "pilot-cond-1": "turn-2",
  "pilot-cond-2": "turn-4",
  "pilot-cond-3": "turn-9",
  "pilot-cond-4": "turn-17",
  "pilot-cond-5": "turn-14",
  "critique-cond-1": "turn-3",
  "critique-cond-2": "turn-7",
  "critique-cond-3": "turn-11",
  "advisor-cond-1": "turn-2",
  "advisor-cond-2": "turn-6",
  "advisor-cond-3": "turn-15",
  "incident-cond-1": "turn-5",
  "incident-cond-2": "turn-10",
  "incident-cond-3": "turn-14",
};

function cleanDotExcerpt(text: string, maxLen = 110): string {
  const clean = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

export function buildTurnDotMap(params: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  topics: TopicChapter[];
  rows: DecisionLedgerRow[];
  audits?: Record<string, MinutesExecutionAudit>;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  rowVerificationStates?: Record<string, RowVerificationState>;
  protectSpeakerNames?: boolean;
  lang: "en" | "ko";
}): MeetingDotMap {
  const {
    presetId,
    parsedTranscript,
    topics,
    rows,
    audits = {},
    selectedCounterfactuals = {},
    customMinutesRewrites = {},
    rowVerificationStates = {},
    protectSpeakerNames = false,
    lang,
  } = params;

  const turns = parsedTranscript.turns;
  if (rows.length === 0) {
    return {
      totalTurns: turns.length,
      keptCount: 0,
      droppedCount: 0,
      waitingCount: 0,
      passedCount: turns.length,
      groups: [],
    };
  }

  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const allSpeakers = turns.map((t) => t.speaker);
  const lockedAliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(allSpeakers, lang)
    : {};
  const mask = (text: string): string =>
    protectSpeakerNames
      ? maskLockedSpeakerNamesInText(text, allSpeakers, lang, lockedAliasMap)
      : text;

  const turnsById = new Map<string, TranscriptTurn>(
    turns.map((t) => [t.id, t]),
  );

  const rowByTopicIndex = rows.map((row) => {
    const matchedTopic =
      topics.find((t) => t.id === row.topicId) ??
      topics.find((t) => t.order === row.order) ??
      null;
    return { row, topic: matchedTopic };
  });

  // Partition every turn into exactly one row bucket
  const assignedRowByTurnId = new Map<string, number>();
  rowByTopicIndex.forEach(({ topic }, rIdx) => {
    if (!topic) return;
    for (const tid of topic.turnIds) {
      if (turnsById.has(tid) && !assignedRowByTurnId.has(tid)) {
        assignedRowByTurnId.set(tid, rIdx);
      }
    }
  });

  for (const turn of turns) {
    if (assignedRowByTurnId.has(turn.id)) continue;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    rowByTopicIndex.forEach(({ topic }, rIdx) => {
      if (!topic) return;
      const start = topic.startTurnIndex;
      const end = topic.endTurnIndex;
      const dist =
        turn.index < start
          ? start - turn.index
          : turn.index > end
            ? turn.index - end
            : 0;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = rIdx;
      }
    });
    if (!Number.isFinite(bestDist)) {
      bestIdx = Math.min(
        rows.length - 1,
        Math.floor((turn.index / Math.max(1, turns.length)) * rows.length),
      );
    }
    assignedRowByTurnId.set(turn.id, bestIdx);
  }

  const bucketTurnsByRowIdx: TranscriptTurn[][] = rows.map(() => []);
  for (const turn of turns) {
    const rIdx = assignedRowByTurnId.get(turn.id) ?? 0;
    bucketTurnsByRowIdx[rIdx].push(turn);
  }

  let totalKept = 0;
  let totalDropped = 0;
  let totalWaiting = 0;
  let totalPassed = 0;

  const groups: TopicDotGroup[] = rowByTopicIndex.map(({ row }, rIdx) => {
    const groupTurns = bucketTurnsByRowIdx[rIdx];
    const groupTurnIdSet = new Set(groupTurns.map((t) => t.id));

    // Evaluate custom rewrite satisfaction for this row's open conditions
    const satisfiedConditionIds = new Set<string>();
    let rowRewriteActive = false;
    const rawDraft = customMinutesRewrites[row.id];
    if (rawDraft && rawDraft.trim().length > 0) {
      const redline = evaluateLiveMinutesRewrite({
        presetId: effectivePresetId,
        row,
        slots: audits[row.id]?.slots,
        draftText: rawDraft,
        lang,
      });
      if (redline.isEdited) {
        rowRewriteActive = true;
        for (const chk of redline.checks) {
          if (chk.satisfied && chk.conditionId) {
            satisfiedConditionIds.add(chk.conditionId);
          }
        }
      }
    }

    const isRowVerified =
      rowVerificationStates[row.id]?.stage === "recheck-verified";

    // Assign exactly one anchor turn per open condition on this row
    const anchorByTurnId = new Map<
      string,
      { conditionId: string; label: string; state: TurnDotState }
    >();
    const usedAnchorTurnIds = new Set<string>();

    for (const cond of row.openConditions) {
      let pickedTurn: TranscriptTurn | null = null;

      if (effectivePresetId !== "custom") {
        const presetAnchorId = PRESET_DOT_ANCHOR_TURN[cond.id];
        if (presetAnchorId && !usedAnchorTurnIds.has(presetAnchorId)) {
          const candidate = turnsById.get(presetAnchorId);
          if (
            candidate &&
            groupTurnIdSet.has(candidate.id) &&
            !candidate.isMinimalResponse
          ) {
            pickedTurn = candidate;
          }
        }
      }

      if (!pickedTurn) {
        for (const tid of cond.evidenceTurnIds) {
          if (usedAnchorTurnIds.has(tid)) continue;
          const candidate = turnsById.get(tid);
          if (
            candidate &&
            groupTurnIdSet.has(candidate.id) &&
            !candidate.isMinimalResponse
          ) {
            pickedTurn = candidate;
            break;
          }
        }
      }

      if (!pickedTurn) {
        for (const tid of cond.evidenceTurnIds) {
          if (usedAnchorTurnIds.has(tid)) continue;
          const candidate = turnsById.get(tid);
          if (candidate && !candidate.isMinimalResponse) {
            pickedTurn = candidate;
            break;
          }
        }
      }

      if (!pickedTurn) {
        const unusedNonMinimal = groupTurns.filter(
          (t) => !usedAnchorTurnIds.has(t.id) && !t.isMinimalResponse,
        );
        pickedTurn =
          unusedNonMinimal.find((t) => isHardCutoffTurn(t)) ??
          unusedNonMinimal.find((t) => isAuditConcernTurn(t)) ??
          unusedNonMinimal.find((t) => isQuestionTurn(t)) ??
          unusedNonMinimal[0] ??
          null;
      }

      if (!pickedTurn) continue;
      usedAnchorTurnIds.add(pickedTurn.id);

      let state: TurnDotState;
      if (isRowVerified) {
        state = "kept";
      } else if (
        rowRewriteActive
          ? satisfiedConditionIds.has(cond.id)
          : Boolean(selectedCounterfactuals[cond.id])
      ) {
        state = "waiting";
      } else {
        state = "dropped";
      }
      if (pickedTurn.isMinimalResponse && state === "dropped") {
        state = "passed";
      }

      anchorByTurnId.set(pickedTurn.id, {
        conditionId: cond.id,
        label: mask(cond.label),
        state,
      });
    }

    // Collect non-condition stated execution slot turn IDs
    const statedTurnIds = new Set<string>();
    if (effectivePresetId !== "custom") {
      const presetStated =
        PRESET_STATED_SLOTS[effectivePresetId]?.[row.topicId] ??
        PRESET_STATED_SLOTS[effectivePresetId]?.[`topic-${row.order}`] ??
        [];
      for (const spec of presetStated) {
        for (const tid of spec.evidenceTurnIds) {
          statedTurnIds.add(tid);
        }
      }
    }
    const rowAudit = audits[row.id];
    if (rowAudit) {
      for (const slot of rowAudit.slots) {
        if (slot.state === "stated" && !slot.conditionId) {
          for (const tid of slot.evidenceTurnIds) {
            statedTurnIds.add(tid);
          }
        }
      }
    }

    let keptCount = 0;
    let droppedCount = 0;
    let waitingCount = 0;
    let passedCount = 0;

    const dots: TurnDotItem[] = groupTurns.map((turn) => {
      const anchor = anchorByTurnId.get(turn.id);
      let state: TurnDotState;
      let conditionId: string | null = null;
      let label: string | null = null;

      if (anchor) {
        state = anchor.state;
        conditionId = anchor.conditionId;
        label = anchor.label;
      } else if (
        statedTurnIds.has(turn.id) ||
        (!turn.isMinimalResponse &&
          !isBriefAcknowledgementOnly(turn) &&
          isAffirmativeDecisionUtterance(turn.text))
      ) {
        state = "kept";
      } else {
        state = "passed";
      }

      if (turn.isMinimalResponse && state === "dropped") {
        state = "passed";
      }

      if (state === "kept") keptCount += 1;
      else if (state === "dropped") droppedCount += 1;
      else if (state === "waiting") waitingCount += 1;
      else passedCount += 1;

      return {
        turnId: turn.id,
        turnIndex: turn.index,
        timestamp: turn.timestamp,
        topicId: row.topicId,
        rowId: row.id,
        rowOrder: row.order,
        state,
        conditionId,
        label,
        excerpt: mask(cleanDotExcerpt(turn.text)),
        isMinimal: Boolean(turn.isMinimalResponse),
        isCutoff: isHardCutoffTurn(turn),
      };
    });

    totalKept += keptCount;
    totalDropped += droppedCount;
    totalWaiting += waitingCount;
    totalPassed += passedCount;

    return {
      rowId: row.id,
      topicId: row.topicId,
      order: row.order,
      recordedLine: mask(row.recordedAs),
      dots,
      keptCount,
      droppedCount,
      waitingCount,
      passedCount,
    };
  });

  return {
    totalTurns: turns.length,
    keptCount: totalKept,
    droppedCount: totalDropped,
    waitingCount: totalWaiting,
    passedCount: totalPassed,
    groups,
  };
}

type ConditionalProbeOptionSpec = {
  stance: ConditionalActionStance;
  label: LocalizedText;
  shortLabel: LocalizedText;
  description: LocalizedText;
};

type PresetConditionalProbeSpec = {
  vignette: LocalizedText;
  question: LocalizedText;
  options: [
    ConditionalProbeOptionSpec,
    ConditionalProbeOptionSpec,
    ConditionalProbeOptionSpec,
    ConditionalProbeOptionSpec,
  ];
};

const PRESET_CONDITIONAL_PROBES: Record<
  string,
  Record<string, PresetConditionalProbeSpec>
> = {
  "pilot-direction": {
    "topic-1": {
      vignette: {
        ko: "내일 오전 9시예요. 아직 사내 라운지 좌석·마이크 확인 결과가 나오지 않았어요.",
        en: "It is 9 AM tomorrow, and the office lounge chair and mic check is not finished yet.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: { ko: "초대 메일부터 바로 보내요", en: "Send the invites right away" },
          shortLabel: { ko: "바로 보내요", en: "Send now" },
          description: {
            ko: "장소는 정해졌으니 일정이 밀리지 않게 먼저 안내를 보내요.",
            en: "The venue is picked, so send invites now to keep the schedule moving.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "좌석·마이크 확인 끝날 때까지 멈춰요",
            en: "Hold invites until the room check finishes",
          },
          shortLabel: { ko: "확인 뒤 보내요", en: "Check first" },
          description: {
            ko: "현장 문제가 생기지 않게 좌석과 음향을 먼저 확인한 뒤 발송해요.",
            en: "Pause invites until seating and sound checks are confirmed ready.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "담당자에게 먼저 확인해 봐요",
            en: "Check with the owner first",
          },
          shortLabel: { ko: "먼저 물어봐요", en: "Ask first" },
          description: {
            ko: "점검을 언제 마칠 수 있는지 담당자에게 짧게 확인하고 정해요.",
            en: "Ask when the quick check can finish before deciding to send.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "초대 발송 시점은 직접 결정할 범위가 아니에요.",
            en: "Deciding invite timing sits outside my role here.",
          },
        },
      ],
    },
    "topic-2": {
      vignette: {
        ko: "사내 라운지 초대 메일을 보내기 직전이에요. 아직 주차 위치와 출입구 안내가 초안에 빠져 있어요.",
        en: "The office lounge invite is ready to send, and parking plus entrance directions are still missing.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "장소 이름만 적힌 안내를 바로 보내요",
            en: "Send the invite with just the lounge name",
          },
          shortLabel: { ko: "바로 보내요", en: "Send now" },
          description: {
            ko: "날짜가 급하니 오시는 길 안내는 나중에 따로 챙겨요.",
            en: "Send the date and venue now, and handle arrival notes later.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "주차·출입구 안내를 붙일 때까지 기다려요",
            en: "Wait until parking and door info are attached",
          },
          shortLabel: { ko: "붙인 뒤 보내요", en: "Attach first" },
          description: {
            ko: "손님이 헷갈리지 않게 약도와 주차 안내를 함께 넣어 한 번에 보내요.",
            en: "Attach parking and entrance directions so guests get one clear email.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "추가 안내를 함께 보낼지 먼저 맞춰요",
            en: "Check if directions should go in the first send",
          },
          shortLabel: { ko: "먼저 맞춰요", en: "Ask first" },
          description: {
            ko: "초대장에 바로 넣을지 전날 문자로 보낼지 짧게 확인해요.",
            en: "Confirm whether to bundle directions now or send a reminder later.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "안내문 구성이나 길 안내는 내가 맡는 일이 아니에요.",
            en: "Guest directions sit outside what I decide or own.",
          },
        },
      ],
    },
    "topic-3": {
      vignette: {
        ko: "행사 신청 링크를 열 시간이에요. 아직 선착순 인원 제한과 현장 질문 시간이 정해지지 않았어요.",
        en: "It is time to open the sign-up link, and the guest cap and Q&A slot are still blank.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "인원 제한 없이 신청 링크부터 열어요",
            en: "Open the sign-up link without a cap",
          },
          shortLabel: { ko: "바로 열어요", en: "Open now" },
          description: {
            ko: "일단 신청을 받고 남은 세부 사항은 다음 주 준비 때 정해요.",
            en: "Collect sign-ups now and sort out the limit in next week's prep.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "정원 상한을 걸 때까지 신청을 멈춰요",
            en: "Hold sign-ups until a seat cap is set",
          },
          shortLabel: { ko: "정원 정하고 열어요", en: "Set cap first" },
          description: {
            ko: "자리가 넘치지 않게 좌석 상한부터 정한 뒤 링크를 공개해요.",
            en: "Lock a seat-based limit first so the room does not overbook.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "빠진 질문과 마감 기준을 먼저 확인해요",
            en: "Check the closing rule and unasked question first",
          },
          shortLabel: { ko: "먼저 확인해요", en: "Ask first" },
          description: {
            ko: "몇 석까지 받을지와 못 다 한 현장 질문을 메신저로 먼저 맞춰요.",
            en: "Confirm the seat cap and any leftover floor question before opening.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "신청 폼 공개나 인원 기준은 내가 정하는 범위가 아니에요.",
            en: "Opening registration sits outside my role here.",
          },
        },
      ],
    },
  },
  "design-critique": {
    "topic-1": {
      vignette: {
        ko: "할인 페이지를 올릴 시점이에요. 모바일 첫 화면에서 상단 안내 문구를 줄일 기준이 아직 없어요.",
        en: "The sale page is ready to post, and there is still no rule for trimming the top guide on mobile.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "현재 상단 안내 그대로 바로 올려요",
            en: "Publish the top guide as drafted",
          },
          shortLabel: { ko: "바로 올려요", en: "Publish now" },
          description: {
            ko: "참여 방법을 놓치지 않는 게 우선이니 지금 문구로 먼저 게시해요.",
            en: "Keep the full three steps live so visitors see how to join.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "짧은 문구 안을 비교할 때까지 멈춰요",
            en: "Hold until we compare a shorter version",
          },
          shortLabel: { ko: "줄여 보고 올려요", en: "Trim first" },
          description: {
            ko: "휴대폰 화면에서 상품이 잘 보이는지 짧은 안을 먼저 확인해요.",
            en: "Compare a lighter mobile layout before pushing the page live.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "문구를 줄일 기준부터 같이 정해요",
            en: "Agree on when to shorten the wording first",
          },
          shortLabel: { ko: "기준부터 맞춰요", en: "Ask first" },
          description: {
            ko: "어느 정도 반응이면 접기 버튼이나 짧은 문구로 바꿀지 먼저 맞춰요.",
            en: "Confirm what drop-off or scroll cue triggers shorter text.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "상단 안내 구성이나 게시 시점은 내가 정하는 범위가 아니에요.",
            en: "Page copy length sits outside my role here.",
          },
        },
      ],
    },
    "topic-2": {
      vignette: {
        ko: "봄맞이 할인 페이지가 막 열렸어요. 첫 화면 쿠폰 팝업을 바로 닫는 손님이 늘고 있지만 미룰 기준은 비어 있어요.",
        en: "The spring sale page just went live, immediate pop-up closes are climbing, and there is no hold rule yet.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "열자마자 띄우는 설정을 그대로 유지해요",
            en: "Keep the pop-up showing right on load",
          },
          shortLabel: { ko: "그대로 둬요", en: "Keep live" },
          description: {
            ko: "첫 화면 클릭 목표를 지켜야 하니 우선 그대로 두고 더 봐요.",
            en: "Leave immediate timing on while watching first-screen clicks.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "기준이 정해질 때까지 노출을 미뤄요",
            en: "Delay the pop-up until a hold rule is set",
          },
          shortLabel: { ko: "잠깐 미뤄요", en: "Delay first" },
          description: {
            ko: "손님 이탈을 막으려고 상품 둘러본 뒤로 잠시 옮겨 둬요.",
            en: "Shift it after browsing one item until the team sets a clear rule.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "전환 기준부터 담당자들과 먼저 맞춰요",
            en: "Confirm the trigger for changing timing first",
          },
          shortLabel: { ko: "기준 확인해요", en: "Ask first" },
          description: {
            ko: "얼마나 닫히면 시점을 옮길지 홍보 요청과 함께 짧게 다시 확인해요.",
            en: "Align on what close pattern flips timing from load to post-browse.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "쿠폰 팝업 노출 시점은 내 결정 범위가 아니에요.",
            en: "Pop-up timing sits outside what I decide.",
          },
        },
      ],
    },
    "topic-3": {
      vignette: {
        ko: "초안 작업이 시작됐어요. 그런데 최종 문구와 이미지를 어디까지 함께 고칠지, 언제 넘길지가 아직 정해지지 않았어요.",
        en: "Drafting has started, and the handoff time and edit scope for wording and images are still unset.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "초안 전체를 끝까지 만들어 바로 넘겨요",
            en: "Finish the full draft solo before sharing",
          },
          shortLabel: { ko: "끝까지 만들어요", en: "Draft all now" },
          description: {
            ko: "속도를 맞추려고 일단 한 번에 완성한 뒤 올리기 직전에 확인받아요.",
            en: "Complete everything in one pass and review right before launch.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "수정 범위·중간 공유 시점부터 먼저 나눠요",
            en: "Pause until handoff timing and edits are split",
          },
          shortLabel: { ko: "범위부터 나눠요", en: "Split first" },
          description: {
            ko: "막판 재작업이 없도록 문구와 이미지 편집 역할을 먼저 구분해요.",
            en: "Set who edits wording and images before going deeper into the draft.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "어디까지 고쳐도 되는지 먼저 물어봐요",
            en: "Ask what can be edited at the mid-way check",
          },
          shortLabel: { ko: "먼저 물어봐요", en: "Ask first" },
          description: {
            ko: "최종 확인에서 단순 오타만 보는지 표현까지 손봐도 되는지 맞춰요.",
            en: "Confirm whether the review covers typos only or full wording edits.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "초안 작성과 편집 역할 분담은 내가 정할 일이 아니에요.",
            en: "Dividing draft and image edits sits outside my role.",
          },
        },
      ],
    },
  },
  "advisor-scope": {
    "topic-1": {
      vignette: {
        ko: "워크숍 준비 주간이 시작됐어요. 저녁 팀 퀴즈는 들어갔지만 기존 일정 중 무엇을 줄일지는 아직 비어 있어요.",
        en: "Offsite prep week has started, the evening quiz is on the list, and nothing has been trimmed yet.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "기존 일정과 저녁 퀴즈를 모두 진행해요",
            en: "Run both the full plan and the new quiz",
          },
          shortLabel: { ko: "다 같이 준비해요", en: "Keep all now" },
          description: {
            ko: "자료가 있으니 기존 순서는 그대로 두고 퀴즈까지 함께 준비해요.",
            en: "Start prepping everything as listed without cutting existing items.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "줄일 일정과 담당이 정해질 때까지 퀴즈를 보류해요",
            en: "Hold quiz prep until scope and owner are set",
          },
          shortLabel: { ko: "정리 뒤 추가해요", en: "Trim first" },
          description: {
            ko: "예약 일정이 밀리지 않게 퀴즈 담당과 축소 항목부터 먼저 확정해요.",
            en: "Pause quiz extras until an owner and one trimmed slot are locked.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "우선순위와 지원 범위를 먼저 물어봐요",
            en: "Check priorities and slide support scope first",
          },
          shortLabel: { ko: "먼저 확인해요", en: "Ask first" },
          description: {
            ko: "자료 전달 외에 당일 진행과 수정까지 맡아 줄지 먼저 맞춰요.",
            en: "Clarify whether help covers only slides or full quiz prep too.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "워크숍 순서 조정은 내가 결정하는 범위가 아니에요.",
            en: "Setting the offsite agenda sits outside my role.",
          },
        },
      ],
    },
    "topic-2": {
      vignette: {
        ko: "워크숍 오후 조별 토론 시간이 계획보다 늦어졌어요. 아직 건너뛸 질문 우선순위는 정해지지 않았어요.",
        en: "The afternoon group discussion is running behind, and there is no skip order for remaining questions.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "남은 질문을 빠짐없이 다 이어 가요",
            en: "Keep going through every question",
          },
          shortLabel: { ko: "다 진행해요", en: "Keep all" },
          description: {
            ko: "핵심 순서니 시간이 조금 늦어져도 질문을 모두 다뤄요.",
            en: "Finish every planned question even if the evening slides late.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "미리 정한 상한에서 선택 질문을 건너뛰어요",
            en: "Stop at the time cap and skip lower-priority prompts",
          },
          shortLabel: { ko: "일부 건너뛰어요", en: "Cap & skip" },
          description: {
            ko: "저녁 일정이 밀리지 않게 시간 한도에 맞춰 마지막 질문은 빼요.",
            en: "Protect dinner and evening slots by cutting optional prompts.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "어느 질문부터 뺄지 먼저 확인해요",
            en: "Check which questions are core vs optional first",
          },
          shortLabel: { ko: "순서부터 맞춰요", en: "Ask first" },
          description: {
            ko: "금요일 일정표 공유 전에 필수 질문과 선택 질문을 먼저 구분해요.",
            en: "Agree on priority order before printing Friday's schedule draft.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "토론 시간 조정이나 질문 축소는 내 역할이 아니에요.",
            en: "Trimming discussion prompts sits outside my role.",
          },
        },
      ],
    },
    "topic-3": {
      vignette: {
        ko: "강당 예약 변경 전화 뒤 아직 승인 답이 오지 않았어요. 대체 공간으로 옮길 마감 기준일도 아직 없어요.",
        en: "No approval reply has come back from the venue office yet, and there is no cutoff date to switch rooms.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "강당 승인 답이 올 때까지 계속 기다려요",
            en: "Keep waiting on the hall approval reply",
          },
          shortLabel: { ko: "계속 기다려요", en: "Keep waiting" },
          description: {
            ko: "직접 전화했으니 곧 나올 거라 보고 기존 준비를 그대로 이어 가요.",
            en: "Proceed assuming the direct call will clear approval in time.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "마감 기준일을 잡고 대체 공간을 준비해요",
            en: "Lock a cutoff date and hold a backup room",
          },
          shortLabel: { ko: "대체 공간 잡아요", en: "Hold backup" },
          description: {
            ko: "승인이 늦어져도 워크숍 장소가 비지 않게 예비 공간을 같이 챙겨요.",
            en: "Keep a fallback room ready if approval slips past the cutoff.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "언제까지 기다릴지 기준일부터 확인해요",
            en: "Confirm how long to wait before switching rooms",
          },
          shortLabel: { ko: "기준일 물어봐요", en: "Ask first" },
          description: {
            ko: "대관 담당자에게 답 예정일을 다시 묻고 전환 기준일을 맞춰요.",
            en: "Check the expected reply date and lock when to pivot.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "강당 대관 전환 결정은 내가 맡는 범위가 아니에요.",
            en: "Booking or switching the venue sits outside my role.",
          },
        },
      ],
    },
  },
  "incident-retro": {
    "topic-1": {
      vignette: {
        ko: "바뀐 주문 마감 시간을 바로 적용할 시점이에요. 아직 창고 박스 재고와 택배 수거 시간은 확인되지 않았어요.",
        en: "The earlier order cutoff is ready to apply, and packing box stock and courier pickup time are still unchecked.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "주문 마감 시간부터 바로 앞당겨요",
            en: "Apply the earlier order cutoff right away",
          },
          shortLabel: { ko: "바로 앞당겨요", en: "Move cutoff now" },
          description: {
            ko: "급한 지연부터 막도록 마감 시간 변경을 먼저 시작해요.",
            en: "Move the deadline up first to stop afternoon jams quickly.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "박스 재고·수거 시간을 본 뒤 적용해요",
            en: "Check box stock and pickup time before changing cutoff",
          },
          shortLabel: { ko: "창고 먼저 봐요", en: "Check stock first" },
          description: {
            ko: "다른 원인이 남지 않게 창고 병목부터 확인한 뒤 기준을 확정해요.",
            en: "Verify real warehouse constraints so the new cutoff actually holds.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "공동 확인 일정을 먼저 맞춰 봐요",
            en: "Line up a quick joint check time first",
          },
          shortLabel: { ko: "일정부터 맞춰요", en: "Ask first" },
          description: {
            ko: "언제 양측 시간 기록과 창고 상황을 같이 볼지 짧게 정해요.",
            en: "Confirm when timestamps and warehouse checks can be reviewed together.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "주문 마감 기준 변경은 내가 정하는 범위가 아니에요.",
            en: "Changing order cutoffs sits outside my role here.",
          },
        },
      ],
    },
    "topic-2": {
      vignette: {
        ko: "오늘 마감 변경 안내가 올라갔어요. 하지만 이번 주에 쓸 간단한 대량 주문 미리 알림은 아직 정해지지 않았어요.",
        en: "The earlier cutoff notice is posted, while a quick bulk-order heads-up for this week is still undecided.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "변경 안내만 두고 알림은 다음 달에 봐요",
            en: "Keep only the notice and defer alerts to next month",
          },
          shortLabel: { ko: "안내만 둬요", en: "Notice only" },
          description: {
            ko: "다른 배송 일정이 밀리지 않게 알림 규칙은 다음 달 계획에 둬요.",
            en: "Avoid extra rules this week and handle alerts next month.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "간단한 미리 알림을 이번 주에 함께 켜요",
            en: "Pair the notice with a quick heads-up alert this week",
          },
          shortLabel: { ko: "임시 알림 넣어요", en: "Add quick alert" },
          description: {
            ko: "정식 규칙 전까지 대량 주문이 들어오면 채팅으로 먼저 알려요.",
            en: "Use a lightweight chat ping this week to prevent surprise batches.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "어느 규모부터 미리 알릴지 먼저 맞춰요",
            en: "Agree on what counts as a bulk order first",
          },
          shortLabel: { ko: "기준부터 확인해요", en: "Ask first" },
          description: {
            ko: "번거롭지 않게 어떤 주문만 미리 공유할지 짧게 기준을 정해요.",
            en: "Check the minimum batch size worth pinging before setting a habit.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "대량 주문 알림 규칙은 내 담당 범위가 아니에요.",
            en: "Setting bulk-order alerts sits outside my role.",
          },
        },
      ],
    },
    "topic-3": {
      vignette: {
        ko: "점검 회의가 막 끝났어요. 초반에 말이 끊긴 창고 박스·수거 확인은 아직 할 일 목록에 없어요.",
        en: "The review just wrapped up, and the cut-off box stock and pickup check is still not on the task list.",
      },
      question: {
        ko: "이 상황에서 가장 먼저 무엇을 하실래요?",
        en: "What would you do first in this situation?",
      },
      options: [
        {
          stance: "proceed",
          label: {
            ko: "추가 항목 없이 점검을 그대로 닫아요",
            en: "Close the review with no extra tasks",
          },
          shortLabel: { ko: "그대로 닫아요", en: "Close as is" },
          description: {
            ko: "이미 마감 안내를 올리기로 했으니 필요하면 다음 점검 때 봐요.",
            en: "Leave the task list as-is and revisit only if issues return.",
          },
        },
        {
          stance: "gate",
          label: {
            ko: "창고 별도 확인 할 일을 바로 등록해요",
            en: "Log a separate warehouse follow-up check right away",
          },
          shortLabel: { ko: "할 일에 넣어요", en: "Log task first" },
          description: {
            ko: "조용히 지나간 원인이 재발하지 않도록 다음 확인 일정을 잡아요.",
            en: "Schedule the box and pickup check so the gap does not slip twice.",
          },
        },
        {
          stance: "clarify",
          label: {
            ko: "놓친 창고 얘기가 있는지 먼저 물어봐요",
            en: "Ask directly if any warehouse risk stayed unlogged",
          },
          shortLabel: { ko: "먼저 물어봐요", en: "Ask first" },
          description: {
            ko: "회의 끝에서 짧게 지나간 확인 항목을 메시지로 한 번 더 물어요.",
            en: "Follow up briefly to capture the cut-off warehouse point.",
          },
        },
        {
          stance: "out-of-scope",
          label: {
            ko: "내 역할이 아니거나 잘 모르겠어요",
            en: "Not my call or not sure",
          },
          shortLabel: { ko: "내 역할 아님", en: "Not my call" },
          description: {
            ko: "창고 후속 할 일 등록은 내가 결정하는 범위가 아니에요.",
            en: "Managing warehouse tasks sits outside my role.",
          },
        },
      ],
    },
  },
};

export function getTopicConditionalProbe(params: {
  presetId: string;
  row: DecisionLedgerRow;
  lang: "en" | "ko";
}): TopicConditionalProbe {
  const { presetId, row, lang } = params;
  const ko = lang === "ko";
  const resolvedId = PRESET_CONDITIONAL_PROBES[presetId] ? presetId : "custom";
  const presetSpec =
    resolvedId !== "custom"
      ? PRESET_CONDITIONAL_PROBES[resolvedId]?.[row.topicId] ??
        PRESET_CONDITIONAL_PROBES[resolvedId]?.[`topic-${row.order}`]
      : undefined;

  if (presetSpec) {
    return {
      rowId: row.id,
      topicId: row.topicId,
      order: row.order,
      minutesLine: row.recordedAs,
      vignette: presetSpec.vignette[lang],
      question: presetSpec.question[lang],
      options: presetSpec.options.map((opt) => ({
        stance: opt.stance,
        label: opt.label[lang],
        shortLabel: opt.shortLabel[lang],
        description: opt.description[lang],
      })),
    };
  }

  const openConditionLabel =
    row.openConditions[0]?.label?.trim() ||
    row.displayTitle?.trim() ||
    (ko ? "확인 기준" : "open check details");
  const topicSubject =
    row.displayTitle?.trim() || (ko ? "이 결정" : "this decision");

  return {
    rowId: row.id,
    topicId: row.topicId,
    order: row.order,
    minutesLine: row.recordedAs,
    vignette: ko
      ? `실행을 시작할 시간이에요. '${topicSubject}'에서 '${openConditionLabel}' 결과가 아직 나오지 않았어요.`
      : `It is time to start '${topicSubject}', and '${openConditionLabel}' is not settled yet.`,
    question: ko
      ? "이 상황에서 가장 먼저 무엇을 하실래요?"
      : "What would you do first in this situation?",
    options: [
      {
        stance: "proceed",
        label: ko ? "결정된 내용부터 바로 진행해요" : "Start as written right away",
        shortLabel: ko ? "바로 진행해요" : "Start now",
        description: ko
          ? "일정이 늦어지지 않게 회의록 문장대로 먼저 움직여요."
          : "Keep momentum going by starting from the minutes line as written.",
      },
      {
        stance: "gate",
        label: ko
          ? "확인 끝날 때까지 멈추고 기다려요"
          : "Hold until the open check finishes",
        shortLabel: ko ? "확인 뒤 시작해요" : "Check first",
        description: ko
          ? "다시 고치는 일이 없도록 빠진 기준을 먼저 확인하고 시작해요."
          : "Wait until the unsettled check is confirmed to avoid rework.",
      },
      {
        stance: "clarify",
        label: ko ? "관련 담당자에게 먼저 확인해 봐요" : "Check with the owner first",
        shortLabel: ko ? "먼저 물어봐요" : "Ask first",
        description: ko
          ? "바로 시작해도 괜찮은지 짧게 물어본 뒤 순서를 맞춰요."
          : "Ask briefly whether starting now is safe before moving ahead.",
      },
      {
        stance: "out-of-scope",
        label: ko
          ? "내 역할이 아니거나 잘 모르겠어요"
          : "Not my call or not sure",
        shortLabel: ko ? "내 역할 아님" : "Not my call",
        description: ko
          ? "이 결정의 실행 순서는 내가 정하는 범위가 아니에요."
          : "Choosing when to start this sits outside my role here.",
      },
    ],
  };
}

function isConditionalActionStance(
  val: unknown,
): val is ConditionalActionStance {
  return (
    val === "proceed" ||
    val === "gate" ||
    val === "clarify" ||
    val === "out-of-scope"
  );
}

const SKIP_CHECK_PROCEED_RE =
  /\b(?:do\s+not|don't|does\s+not|doesn't|never|no\s+need(?:\s+to)?|without(?:\s+(?:any|first))?|skip(?:ping)?)\s+(?:check(?:ing)?|verify(?:ing)?|confirm(?:ing)?|test(?:ing)?|wait(?:ing)?|hold(?:ing)?|set(?:ting)?\s+(?:a\s+)?(?:cap|limit)|add(?:ing)?|attach(?:ing)?|include|includ(?:ing))\b|\bbefore\s+(?:checking|testing|confirming|verifying|reviewing)\b|(?:확인|점검|테스트|검토|제한|상한|주차|약도)\s*(?:없이|하지\s*않|하지\s*말|하지\s*마|안\s*하|안\s*해|안\s*함|생략|건너뛰|전[에]?\s*바로)/i;

const AFTER_EXECUTION_PROCEED_RE =
  /\b(?:check|verify|confirm|test|review)\b[^.!?;\n]{0,80}\bafter\s+(?:sending|sent|starting|started|launching|launched|opening|opened|publishing|published|shipping|shipped|applying|applied)\b|\b(?:send|start|launch|open|publish|ship)(?:\s+(?:out|the|our|[a-z-]+)){0,3}\s+(?:first|immediately|right\s+away)\b[^.!?;\n]{0,80}\b(?:then|and|later)\b[^.!?;\n]{0,40}\b(?:check|verify|confirm|test|review)\b|(?:발송|보낸|보내고|시작|오픈|게시|적용)\s*(?:뒤|후|이후|하고\s*나서|한\s*뒤|한\s*후)[^.!?;\n]{0,60}(?:확인|점검|테스트|검토)|(?:먼저|바로|일단)(?:\s*[가-힣A-Za-z0-9]+){0,2}\s*(?:발송|보내|보낸|시작|진행|오픈|열|게시|올리|적용)(?:하고|한\s*(?:뒤|후)|고)[^.!?;\n]{0,80}(?:확인|점검|테스트|검토|준비)/i;

const REQUIRED_GATE_RE =
  /먼저\s*(?:확인|점검|테스트|확정|설정|비교|분담|등록)|확인\s*(?:뒤|후)|점검\s*(?:뒤|후)|발송\s*직전|시작\s*직전|게시\s*직전|오픈\s*직전|발송\s*전[에]?|보내기\s*전[에]?|시작\s*전[에]?|열기\s*전[에]?|게시\s*전[에]?|올리기\s*전[에]?|변경\s*전[에]?|바꾸기\s*전[에]?|기준.*먼저|승인\s*(?:뒤|후)|보류|멈추|확정\s*전|(?:확인|점검|테스트|검토|확정|설정|비교|분담|첨부)[^.!?;\n]{0,40}(?:한\s*(?:뒤|후)|하고\s*(?:나서)?|다음[에]?|후[에]?)[^.!?;\n]{0,30}(?:발송|보내|시작|진행|오픈|열|게시|적용)|\b(?:right\s+)?before\s+(?:sending|starting|launching|shipping|moving|announcing|posting|opening|publishing|changing|applying)\b|\bafter\s+(?:checking|confirming|verifying|reviewing|approving|testing|locking|setting)\b|\b(?:check|verify|confirm|test|review|set|lock|agree|assign|compare|attach|add)\b[^.!?;\n]{0,80}\b(?:and\s+then|then)\b[^.!?;\n]{0,50}\b(?:send|start|launch|ship|open|publish|move|proceed|apply|post|run|go\s+ahead)\b|\bhold\s+until\b|\bwait\s+until\b|\bcheck\s+first\b|\bverify\s+first\b|\bconfirm\s+first\b|\b(?:set|lock|assign|compare|split)\b[^.!?;\n]{0,40}\bbefore\b/i;

const REQUIRED_PROCEED_RE =
  /바로\s*(?:진행|시작|발송|배포|보내|열기|열고|띄우|앞당기|적용|게시|공개|올리)|먼저\s*(?:진행|시작|발송|배포|보내|움직|열기|열고|올리)|\bstart\s+(?:now|immediately|right\s+away)\b|\bproceed\s+(?:immediately|right\s+away|now)\b|\bgo\s+ahead\s+(?:now|immediately|right\s+away)\b|\bship\s+(?:immediately|right\s+away|now)\b|\bsend\s+(?:right\s+away|immediately|now)\b|\blaunch\s+(?:now|immediately|right\s+away)\b|\bopen\s+(?:right\s+away|immediately|now)\b|\bpublish\s+(?:immediately|right\s+away|now)\b|\bapply\s+(?:immediately|right\s+away|now)\b/i;

export function inferRequiredStanceForRow(params: {
  row: DecisionLedgerRow;
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  presetId?: string;
  lang: "en" | "ko";
}): "gate" | "proceed" | "unverifiable" | "any" {
  const {
    row,
    selectedCounterfactuals = {},
    customMinutesRewrites = {},
    presetId = "custom",
    lang,
  } = params;

  const rawRewrite = customMinutesRewrites[row.id]?.trim() ?? "";
  if (rawRewrite.length > 0) {
    if (SKIP_CHECK_PROCEED_RE.test(rawRewrite) || AFTER_EXECUTION_PROCEED_RE.test(rawRewrite)) {
      return "proceed";
    }
    if (REQUIRED_GATE_RE.test(rawRewrite)) return "gate";
    if (REQUIRED_PROCEED_RE.test(rawRewrite)) return "proceed";
    return "unverifiable";
  }

  // Strictly language-independent structured metadata for preset & custom counterfactuals (NEVER localized patchLine regex!)
  const activeRequiredStances: Array<"gate" | "proceed" | "clarify" | "unverifiable"> = [];
  for (const cond of row.openConditions) {
    const cfId = selectedCounterfactuals[cond.id];
    if (!cfId) continue;
    const presetPair =
      presetId !== "custom"
        ? PRESET_COUNTERFACTUALS_MAP[cond.id]
        : PRESET_COUNTERFACTUALS_MAP[cond.id];
    if (presetPair) {
      const idx = presetPair.findIndex((spec) => spec.id === cfId);
      if (idx >= 0) {
        const spec = presetPair[idx];
        activeRequiredStances.push(spec.requiredProbeStance);
        continue;
      }
    }
    const customPair = buildCustomCounterfactualsForCondition(
      cond,
      row.topicTitle,
      lang,
    );
    const matchedCustom = customPair.find((opt) => opt.id === cfId);
    if (matchedCustom) {
      activeRequiredStances.push(
        matchedCustom.requiredProbeStance ??
          (matchedCustom.posture === "gate" ? "gate" : "proceed"),
      );
    }
  }

  if (activeRequiredStances.length > 0) {
    if (activeRequiredStances.includes("unverifiable")) {
      return "unverifiable";
    }
    if (activeRequiredStances.includes("gate")) {
      return "gate";
    }
    if (activeRequiredStances.includes("proceed")) {
      return "proceed";
    }
  }

  return "any";
}

export function evaluateExecutionCompatibility(params: {
  rowId: string;
  selfChoice?: ConditionalActionStance | null;
  peerChoices?: Array<ConditionalActionStance | null | undefined>;
  requiredStance?: "gate" | "proceed" | "unverifiable" | "any";
  prerequisiteOwned?: boolean;
  sourceHint?: EvidenceSourceKind;
  protectSmallTeam?: boolean;
  lang: "en" | "ko";
}): ExecutionCompatibilityResult {
  const {
    rowId,
    selfChoice = null,
    peerChoices = [],
    requiredStance = "any",
    prerequisiteOwned,
    sourceHint,
    protectSmallTeam = true,
    lang,
  } = params;
  const ko = lang === "ko";

  const validSelf = isConditionalActionStance(selfChoice) ? selfChoice : null;
  const validPeers = peerChoices.filter(isConditionalActionStance);
  const allChoices = validSelf ? [validSelf, ...validPeers] : [...validPeers];

  let proceedCount = 0;
  let gateCount = 0;
  let clarifyCount = 0;
  let outOfScopeCount = 0;

  for (const choice of allChoices) {
    if (choice === "proceed") proceedCount += 1;
    else if (choice === "gate") gateCount += 1;
    else if (choice === "clarify") clarifyCount += 1;
    else outOfScopeCount += 1;
  }

  // out-of-scope is NEVER counted as conflict AND NEVER counted as agreement
  const observedCount = proceedCount + gateCount + clarifyCount;

  let source: EvidenceSourceKind;
  if (sourceHint === "sample-simulation") {
    source = "sample-simulation";
  } else if (sourceHint === "observed-team") {
    source =
      validPeers.length > 0
        ? "observed-team"
        : validSelf
          ? "observed-self"
          : "inferred-transcript";
  } else if (sourceHint === "observed-self" || sourceHint === "inferred-transcript") {
    source = sourceHint;
  } else if (validPeers.length > 0) {
    source = "observed-team";
  } else if (validSelf) {
    source = "observed-self";
  } else {
    source = "inferred-transcript";
  }

  const isUnownedPrerequisiteDeadlock =
    prerequisiteOwned === false &&
    requiredStance === "gate" &&
    observedCount >= 2 &&
    gateCount >= 1 &&
    proceedCount === 0;

  let status: ExecutionCompatibilityStatus;
  if (observedCount < 2) {
    status = "insufficient-data";
  } else if (proceedCount >= 1 && (gateCount >= 1 || clarifyCount >= 1)) {
    status = "incompatible";
  } else if (clarifyCount === observedCount) {
    status = "deadlock-risk";
  } else if (isUnownedPrerequisiteDeadlock) {
    status = "deadlock-risk";
  } else if (requiredStance === "unverifiable") {
    status = "insufficient-data";
  } else if (requiredStance === "gate" && gateCount === 0) {
    status = "draft-mismatch";
  } else if (requiredStance === "proceed" && proceedCount === 0) {
    status = "draft-mismatch";
  } else {
    status = "compatible";
  }

  let headline: string;
  let detail: string;

  if (status === "incompatible") {
    if (gateCount >= 1 && clarifyCount >= 1) {
      headline = ko
        ? "같은 상황에서 바로 진행하려는 쪽과 확인·조율을 먼저 하려는 쪽이 엇갈려요"
        : "Under the same trigger, moving ahead clashes with holding or checking first";
    } else if (gateCount >= 1) {
      headline = ko
        ? "같은 상황에서 바로 진행하려는 쪽과 확인 후 진행하려는 쪽이 엇갈려요"
        : "Under the same trigger, moving ahead clashes with waiting for a check";
    } else {
      headline = ko
        ? "같은 상황에서 바로 진행하려는 쪽과 먼저 물어보려는 쪽이 엇갈려요"
        : "Under the same trigger, moving ahead clashes with checking in first";
    }
    detail =
      source === "sample-simulation"
        ? ko
          ? "예시 비교 결과예요. 실제 팀 응답을 모으면 같은 상황에서 엇갈리는지 다시 확인할 수 있어요."
          : "This uses sample simulation answers. Collect real team replies to verify whether actions actually clash."
        : ko
          ? "누구의 느낌이나 성향 문제가 아니라, 지금 바로 시작할지 먼저 확인할지 실행 순서가 어긋나 있어요."
          : "This is not about feelings or style — the execution order itself splits between starting now and checking first.";
  } else if (status === "draft-mismatch") {
    if (requiredStance === "gate") {
      headline = ko
        ? "수정한 회의록은 확인이 먼저인데, 응답은 바로 진행으로 몰렸어요"
        : "The edited line asks to check first, yet replies chose to start now";
      detail = ko
        ? "문장의 확인 조건과 실제 실행 선택이 어긋나 있어요. 문장을 다시 보거나 팀과 순서를 맞춰 주세요."
        : "The written pre-check rule does not match the chosen action order. Revisit the note or align the sequence together.";
    } else {
      headline = ko
        ? "수정한 회의록은 바로 진행인데, 응답은 확인 후 시작으로 몰렸어요"
        : "The edited line says start now, yet replies chose to check first";
      detail = ko
        ? "바로 진행하자는 문장과 실제 실행 선택이 어긋나 있어요. 사전 확인 조건을 문장에 적거나 순서를 다시 맞춰 주세요."
        : "The start-now wording conflicts with the chosen hold step. Write the check condition in or re-align the order.";
    }
  } else if (status === "deadlock-risk") {
    if (isUnownedPrerequisiteDeadlock) {
      headline = ko
        ? "모두 선행 조건을 기다리지만 먼저 시작할 담당이 비어 있어요"
        : "Everyone is waiting on the prerequisite, with no one starting it";
      detail = ko
        ? "선행 확인을 마친 뒤 움직이기로 맞췄지만, 그 확인을 누가 언제 시작할지 정해지지 않아 일이 멈출 수 있어요. 확인 담당자와 시점을 한 줄 적어 주세요."
        : "Replies agree to wait for the prerequisite first, yet nobody is assigned to start it, so work can stall. Add who runs that check and when.";
    } else {
      headline = ko
        ? "먼저 물어보려는 응답만 모여 실행이 멈출 수 있어요"
        : "Every active reply waits to ask first, so work could stall";
      detail = ko
        ? "서로 확인을 기다리느라 먼저 움직이는 쪽이 비어 있어요. 누가 언제 확인할지 한 줄을 정해 주세요."
        : "No one is queued to take the first step yet. Add one owner and check time to keep work moving.";
    }
  } else if (status === "compatible") {
    if (proceedCount >= 2 && gateCount === 0 && clarifyCount === 0) {
      headline = ko
        ? "같은 상황에서 바로 진행하는 쪽으로 실행 순서가 맞아요"
        : "Under the same trigger, execution order lines up on moving ahead";
    } else {
      headline = ko
        ? "같은 상황에서 확인을 먼저 하는 쪽으로 실행 순서가 맞아요"
        : "Under the same trigger, execution order lines up on checking before starting";
    }
    detail =
      source === "sample-simulation"
        ? ko
          ? "예시 비교 기준으로는 순서가 맞지만, 실제 팀 재확인은 아직 남아 있어요."
          : "Order lines up in the sample simulation, though independent team recheck is still needed."
        : ko
          ? "같은 조건 아래 서로 부딪히는 행동 선택이 없었어요."
          : "No incompatible action order appeared under the same trigger.";
  } else {
    headline =
      requiredStance === "unverifiable"
        ? ko
          ? "지금 질문 선택지만으로는 이 문구의 실행 방식을 자동 검증할 수 없어요"
          : "Current probe choices cannot automatically verify this specific wording"
        : ko
          ? "순서가 맞는지 보려면 팀원 답이 더 필요해요"
          : "More independent answers are needed to check execution compatibility";
    detail =
      requiredStance === "unverifiable"
        ? ko
          ? "팀 메시지로 구체적인 실행 조건을 직접 맞춰 주세요. 자동 완료(재확인됨)로 표시하지 않았어요."
          : "Confirm the exact execution steps directly in your team message; this stays unverified rather than claiming recheck approval."
        : outOfScopeCount > 0 && observedCount === 0
          ? ko
            ? "역할 밖이거나 보류한 응답은 충돌이나 합의로 치지 않아요. 담당하는 쪽의 팀원 답을 더 모아 주세요."
          : "Out-of-scope answers do not count as conflict or agreement. Gather answers from roles involved in this step."
        : ko
          ? "실제로 움직일 팀원 답이 더 모여야 순서가 엇갈리는지 볼 수 있어요. 역할 밖 응답은 계산에서 빠져요."
          : "We need more independent action choices before calling alignment or conflict. Out-of-scope answers are excluded.";
  }

  return {
    rowId,
    status,
    source,
    observedCount,
    proceedCount,
    gateCount,
    clarifyCount,
    outOfScopeCount,
    headline,
    detail,
    protectsParticipantCounts: Boolean(protectSmallTeam),
  };
}

export function buildRowVerificationState(params: {
  row: DecisionLedgerRow;
  evaluation?: RowRepairEvaluation | null;
  liveRedline?: LiveRedlineEvaluation | null;
  attachedQuestion?: string | null;
  initialCompatibility?: ExecutionCompatibilityResult | null;
  recheckCompatibility?: ExecutionCompatibilityResult | null;
  hasRealPeers?: boolean;
  lang: "en" | "ko";
}): RowVerificationState {
  const {
    row,
    evaluation = null,
    liveRedline = null,
    attachedQuestion = null,
    initialCompatibility = null,
    recheckCompatibility = null,
    hasRealPeers = false,
    lang,
  } = params;
  const ko = lang === "ko";
  const hasAttachedQuestion = Boolean(
    attachedQuestion && attachedQuestion.trim().length > 0,
  );

  const coveredByPatch = new Set(
    (evaluation?.activePatches ?? []).map((p) => p.conditionId),
  );
  const rewriteActive = Boolean(liveRedline?.isEdited);
  const rewriteContradicted = Boolean(liveRedline?.hasContradiction);
  const coveredByRedline = new Set(
    rewriteActive && !rewriteContradicted
      ? liveRedline!.checks
          .filter((c) => c.satisfied && c.conditionId)
          .map((c) => c.conditionId as string)
      : [],
  );

  const lineUpdated = rewriteActive
    ? Boolean(!rewriteContradicted && liveRedline?.hasAnyClosed)
    : (evaluation?.activePatches.length ?? 0) > 0;

  // An active edited rewrite supersedes prior card selections, so stale card conflicts never lock out a valid rewrite.
  const hasInternalOrderConflict =
    !rewriteActive && Boolean(evaluation?.hasInternalOrderConflict);
  const hasBlockingConflict =
    hasInternalOrderConflict || (rewriteActive && rewriteContradicted);
  const allOpenCovered = rewriteActive
    ? !rewriteContradicted &&
      (row.openConditions.length > 0
        ? row.openConditions.every((c) => coveredByRedline.has(c.id))
        : true)
    : row.openConditions.length > 0
      ? row.openConditions.every((c) => coveredByPatch.has(c.id))
      : true;
  const modelAligned = !hasBlockingConflict && allOpenCovered;

  const hasObservedTeamRecheck = Boolean(
    modelAligned &&
      recheckCompatibility?.status === "compatible" &&
      recheckCompatibility.source === "observed-team" &&
      recheckCompatibility.observedCount >= 2 &&
      hasRealPeers !== false,
  );
  const teamRechecked = hasObservedTeamRecheck;

  // Unresolved order conflict or negated rewrite takes precedence over manual resolved mark
  const stage: VerificationStage = hasBlockingConflict
    ? "open"
    : hasObservedTeamRecheck
      ? "recheck-verified"
      : row.resolution.status === "resolved"
        ? "self-marked"
        : modelAligned || hasAttachedQuestion
          ? "model-aligned"
          : "open";

  let source: EvidenceSourceKind;
  if (
    recheckCompatibility &&
    (recheckCompatibility.observedCount > 0 ||
      recheckCompatibility.source === "observed-team")
  ) {
    source = recheckCompatibility.source;
  } else if (
    initialCompatibility &&
    (initialCompatibility.observedCount > 0 ||
      initialCompatibility.source === "sample-simulation")
  ) {
    source = initialCompatibility.source;
  } else if (hasRealPeers) {
    source = "observed-team";
  } else {
    source = "inferred-transcript";
  }

  let statusLabel: string;
  let detailLabel: string;

  if (stage === "recheck-verified") {
    statusLabel = ko ? "팀 재확인까지 끝났어요" : "Re-verified by team";
    detailLabel = ko
      ? "조건을 바꾼 뒤 같은 상황에서 다시 확인해 서로 부딪히는 순서가 없음을 봤어요."
      : "Independent recheck under the same trigger confirmed no conflicting execution order.";
  } else if (stage === "self-marked") {
    statusLabel = ko
      ? "직접 완료 표시 · 팀 재확인 전"
      : "Marked done · awaiting team recheck";
    detailLabel = ko
      ? "직접 완료로 표시했지만, 팀원 재확인은 아직 남아 있어요."
      : "Marked done locally; independent team recheck is still needed.";
  } else if (stage === "model-aligned") {
    if (hasAttachedQuestion && !lineUpdated) {
      statusLabel = ko
        ? "확인 질문 붙임 · 팀 확인 전"
        : "Question attached · unconfirmed";
      detailLabel = ko
        ? "회의록 문장은 그대로 두고 팀에 확인할 질문을 붙였어요. 팀이 답하기 전까지 확정으로 표시하지 않아요."
        : "Kept the recorded line intact and attached a question for the team. Stays unconfirmed until teammates answer.";
    } else {
      statusLabel = ko
        ? "조건을 넣었어요 · 팀 재확인 전"
        : "Line updated · awaiting team recheck";
      detailLabel =
        recheckCompatibility?.status === "incompatible"
          ? ko
            ? "문장은 채웠지만 재확인 응답에서 아직 실행 순서가 엇갈려요. 조건을 한 번 더 다듬어 주세요."
            : "The line is updated, yet recheck answers still clash. Refine the condition before closing."
          : recheckCompatibility?.status === "draft-mismatch"
            ? ko
              ? "문장은 채웠지만 재확인 응답이 수정한 기준과 어긋나요. 문장이나 실행 순서를 한 번 더 맞춰 주세요."
              : "The line is updated, yet recheck replies do not match the edited rule. Revisit the wording or order."
            : recheckCompatibility?.status === "deadlock-risk"
              ? ko
                ? "문장은 채웠지만 재확인 응답이 확인 대기에 머물러 있어요. 먼저 확인할 담당과 시점을 적어 주세요."
                : "The line is updated, yet recheck replies wait to clarify. Name who checks first and when."
              : ko
                ? "빠진 조건 문장은 채웠어요. 실제로 같은 순서로 움직이는지 팀 재확인이 아직 필요해요."
                : "The missing condition is written in. Independent team recheck is still needed before marking verified.";
    }
  } else {
    statusLabel = ko ? "아직 비어 있어요" : "Still open";
    detailLabel = hasInternalOrderConflict
      ? ko
        ? "선택한 제안 중 선행 확인과 병행 착수가 섞여 있어요. 순서를 하나로 맞춰 주세요."
        : "Selected proposals mix pre-start gating and parallel launch. Align the order first."
      : rewriteContradicted
        ? ko
          ? "직접 수정한 문장에 확인을 건너뛰는 표현이 있어 조건이 채워지지 않았어요."
          : "The edited line skips or negates a required check, so open conditions remain unfilled."
        : lineUpdated
          ? ko
            ? "일부 조건은 채웠지만 아직 비어 있는 확인 기준이 남아 있어요."
            : "Some checks are filled, though at least one open condition still remains."
          : ko
            ? "회의록 문장만으로는 시작 전 확인 기준이나 순서가 비어 있어요."
            : "The minutes line alone leaves pre-check timing or conditions open.";
  }

  return {
    rowId: row.id,
    stage,
    lineUpdated,
    modelAligned,
    teamRechecked,
    source,
    statusLabel,
    detailLabel,
    canMarkVerified: modelAligned || teamRechecked,
  };
}

const SAMPLE_PEER_PROBE_STANCES: Record<
  string,
  Record<string, ConditionalActionStance[]>
> = {
  "pilot-direction": {
    "topic-1": ["proceed", "gate", "gate"],
    "topic-2": ["proceed", "gate", "clarify"],
    "topic-3": ["proceed", "gate", "out-of-scope"],
  },
  "design-critique": {
    "topic-1": ["proceed", "gate"],
    "topic-2": ["proceed", "gate"],
    "topic-3": ["proceed", "clarify"],
  },
  "advisor-scope": {
    "topic-1": ["proceed", "gate"],
    "topic-2": ["proceed", "gate"],
    "topic-3": ["proceed", "clarify"],
  },
  "incident-retro": {
    "topic-1": ["proceed", "gate", "clarify"],
    "topic-2": ["proceed", "gate", "out-of-scope"],
    "topic-3": ["proceed", "gate", "clarify"],
  },
};

export function getSamplePeerProbeStances(
  presetId: string,
  row: DecisionLedgerRow,
  selfChoice?: ConditionalActionStance | null,
): ConditionalActionStance[] {
  const map = SAMPLE_PEER_PROBE_STANCES[presetId];
  if (!map) return [];
  const raw = map[row.topicId] ?? map[`topic-${row.order}`] ?? [];
  if (raw.length === 0) return [];
  if (!selfChoice || selfChoice === "out-of-scope") return [...raw];
  // Remove one matching entry when simulating the user's own seat so demo stays balanced
  const copy = [...raw];
  const idx = copy.indexOf(selfChoice);
  if (idx >= 0 && copy.length > 1) {
    copy.splice(idx, 1);
  }
  return copy;
}
