import { computeCadencePhases } from "./cadence";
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
  type DivergenceHotspot,
  type MirrorMode,
  type PacketActionPolarity,
  type PinFeel,
  type ScenarioRashomonPack,
} from "./rashomon";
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

export type OpenConditionItem = {
  id: string;
  label: string;
  why: string;
  evidenceTurnIds: string[];
  timestamps: string[];
};

export type LedgerRowStatus = "pending-recall" | "settled" | "needs-check" | "contested";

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
  recordedSource: "ai-summary-draft" | "custom-notes";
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
  selectedCounterfactuals?: Record<string, string>;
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
  label: LocalizedText;
  why: LocalizedText;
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
      ko: "다음 주 파일럿 방향과 첫 화면 논의",
      en: "Pilot direction and first-screen flow",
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
      ko: "다음 주 파일럿 시작을 앞두고 구현 트랙과 사전 검증, 첫 화면 흐름을 맞추는 자리예요.",
      en: "A team check-in to align on the prototype track, pre-checks, and first-screen flow before next week's pilot.",
    },
    decisionNeeded: {
      ko: "구현이 빠른 A안으로 바로 갈지, 사전 검증 기준과 B안의 데이터 비교 구조를 어떻게 챙길지",
      en: "Whether to start directly with Option A or pin down pre-check criteria and Option B's cleaner comparison setup",
    },
    sceneSynopsis: [
      {
        ko: "다음 주 초 파일럿 시작 일정이 외부에 이미 공유된 상태예요.",
        en: "Next week's pilot start window has already been shared externally.",
      },
      {
        ko: "빠른 구현(A안)과 데이터 비교 분리(B안), 사전 검증 시간이 함께 논의돼요.",
        en: "The team weighs faster Option A, cleaner data separation in Option B, and pre-check time.",
      },
      {
        ko: "마무리 단계에서 첫 화면 흐름과 참가자 모집 준비 사항을 점검해요.",
        en: "Late in the call, screen flow and participant recruitment prep come up.",
      },
    ],
    attendees: [
      {
        koName: "태윤",
        enName: "Taeyun",
        roleType: "lead",
        roleTag: { ko: "프로젝트 리드", en: "Project lead" },
        stake: {
          ko: "파일럿 일정과 다음 주 데모 마감 담당",
          en: "Owns pilot schedule and next week's demo deadline",
        },
        pressure: {
          ko: "지도교수에게 다음 주 시작 일정을 이미 보고한 상태",
          en: "Already committed next week's pilot start date",
        },
        seatHint: {
          ko: "일정을 지키는 쪽으로 빠르게 모으는 자리에서 어떤 확인 기준이 빠지기 쉬운지 보게 돼요.",
          en: "Shows how fast schedule framing can leave verification rules behind.",
        },
      },
      {
        koName: "지수",
        enName: "Jisu",
        roleType: "practitioner",
        roleTag: { ko: "ML 엔지니어", en: "ML engineer" },
        stake: {
          ko: "프롬프트 품질과 실험 해석 신뢰도 담당",
          en: "Owns prompt quality and validity of study results",
        },
        pressure: {
          ko: "지난주 검증 없이 나갔다가 결과 해석이 흐려진 경험이 있음",
          en: "Saw last week's results turn ambiguous after skipping prompt checks",
        },
        seatHint: {
          ko: "검증 기준과 모집 편향 위험을 먼저 짚지만 일정 압박 앞에서 멈춰 서게 돼요.",
          en: "Spots prompt check and bias risks early, then pulls back under timeline pressure.",
        },
      },
      {
        koName: "민준",
        enName: "Minjun",
        roleType: "practitioner",
        roleTag: { ko: "프로덕트 디자이너", en: "Product designer" },
        stake: {
          ko: "화면 흐름과 비교 데이터 구조 설계 담당",
          en: "Owns screen flow and clean comparison setup",
        },
        pressure: {
          ko: "나중에 데이터를 비교하기 편한 조건 분리를 지키고 싶음",
          en: "Wants clean condition separation for later data comparison",
        },
        seatHint: {
          ko: "대안의 장점을 꺼냈다가 외부 일정 얘기가 나오면 금방 접게 돼요.",
          en: "Raises cleaner setup options, then yields quickly once external dates appear.",
        },
      },
      {
        koName: "현아",
        enName: "Hyunah",
        roleType: "practitioner",
        roleTag: { ko: "UX 리서처", en: "UX researcher" },
        stake: {
          ko: "참가자 모집과 파일럿 실험 진행 담당",
          en: "Owns participant recruitment and pilot session runs",
        },
        pressure: {
          ko: "마무리 직전 질문을 꺼내려다 흐름이 닫히는 상황",
          en: "Trying to raise a late question right as wrap-up begins",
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
          ko: "파일럿 진행 트랙과 사전 검증 일정",
          en: "Pilot track and pre-check timing",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5", "turn-6", "turn-7"],
        recordedAs: {
          ko: "다음 주 파일럿은 구현 속도가 빠른 A안을 기본 트랙으로 진행하기로 정함",
          en: "Agreed to run next week's pilot on Option A as the primary track",
        },
        openConditions: [
          {
            id: "pilot-cond-1",
            label: {
              ko: "파일럿 전 프롬프트 최소 확인 기준과 점검 시점",
              en: "Minimum prompt check criteria and pre-pilot timing",
            },
            why: {
              ko: "지난주처럼 해석이 흐려지지 않게 시작 전에 어떤 기준으로 점검할지는 아직 정해지지 않았어요.",
              en: "Before starting next week, what quick check prevents ambiguous results isn't settled yet.",
            },
            evidenceTurnIds: ["turn-2", "turn-5", "turn-6"],
          },
          {
            id: "pilot-cond-2",
            label: {
              ko: "더미 기록 점검 반나절 일정 확보 여부",
              en: "Whether a short pre-check slot fits before Monday",
            },
            why: {
              ko: "주간 일정을 넘기지 않으면서 최소 점검 시간을 어디에 넣을지는 아직 비어 있어요.",
              en: "Where a brief dummy-transcript check fits into this week's schedule isn't pinned down yet.",
            },
            evidenceTurnIds: ["turn-4", "turn-5"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "A안·B안 데이터 비교 구조와 일정",
          en: "Option A vs. B data setup and timeline",
        },
        turnIds: ["turn-8", "turn-9", "turn-10", "turn-11", "turn-12"],
        recordedAs: {
          ko: "보고된 외부 일정을 고려해 B안 대신 A안으로 방향을 모음",
          en: "Confirmed Option A over Option B to match the committed pilot date",
        },
        openConditions: [
          {
            id: "pilot-cond-3",
            label: {
              ko: "A안 안에서 비교 조건 데이터를 나누는 기준",
              en: "How Option A will keep comparison data cleanly separated",
            },
            why: {
              ko: "일정 때문에 B안을 접었지만, 나중에 데이터를 깔끔하게 비교할 기준을 A안에 어떻게 남길지는 아직 정해지지 않았어요.",
              en: "How to preserve clean comparison conditions inside Option A within the timeline isn't defined yet.",
            },
            evidenceTurnIds: ["turn-8", "turn-9", "turn-11"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "첫 화면 흐름과 참가자 모집 기준",
          en: "First-screen flow and participant recruitment",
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
          ko: "첫 화면에서 바로 분석을 띄우는 흐름으로 정리하고 나머지 이슈는 다음 주 셋업에서 챙기기로 함",
          en: "Wrapped up with direct analysis cards on the first screen and remaining items moved to setup",
        },
        openConditions: [
          {
            id: "pilot-cond-4",
            label: {
              ko: "참가자 모집 편향 방지 기준과 점검 시점",
              en: "Participant recruitment bias guardrail and check timing",
            },
            why: {
              ko: "체크리스트에 올리기로 했지만, 모집 전에 어떤 편향 기준을 확인할지는 아직 구체적으로 정해지지 않았어요.",
              en: "Adding it to the setup list was noted, though the exact check before recruiting isn't set yet.",
            },
            evidenceTurnIds: ["turn-17", "turn-18"],
          },
          {
            id: "pilot-cond-5",
            label: {
              ko: "마무리 직전 못 다 한 화면 흐름 질문 확인",
              en: "Any remaining questions on the first-screen flow",
            },
            why: {
              ko: "정리 뒤에 받기로 했던 첫 화면 관련 질문이 아직 오가지 않았어요.",
              en: "A question started right before closing hasn't had a turn to be checked yet.",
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
      ko: "온보딩 개편 시안 디자인 리뷰",
      en: "Onboarding redesign critique",
    },
    categoryLabel: {
      ko: "디자인 리뷰 · 3명",
      en: "Design review · 3 people",
    },
    durationLabel: {
      ko: "약 16분 (03:12–18:45)",
      en: "~16 min (03:12–18:45)",
    },
    contextLine: {
      ko: "새 온보딩 시안의 첫 화면 구성, 알림 시점, 작업 분담을 맞추는 리뷰 자리예요.",
      en: "Reviewing first-screen guidance, notification timing, and sprint ownership for onboarding.",
    },
    decisionNeeded: {
      ko: "첫 화면 가이드 비중, 알림 권한 요청 시점, 세부 카피·인터랙션 담당 배분",
      en: "First-screen guide weight, notification timing, and copy ownership",
    },
    sceneSynopsis: [
      {
        ko: "퍼널 데이터에서 첫 행동까지 시간이 길어 3단계 가이드 시안이 올라왔어요.",
        en: "A three-step first-screen guide is proposed based on slow time-to-first-action data.",
      },
      {
        ko: "마케팅 지표 요청에 따라 알림 권한 요청 시점을 정해야 해요.",
        en: "The team weighs asking for notification permission at sign-up vs. after the first task.",
      },
      {
        ko: "마무리 단계에서 세부 카피와 QA 검수 역할을 나눠요.",
        en: "Before wrapping up, copy drafting and QA review roles are divided.",
      },
    ],
    attendees: [
      {
        koName: "동현",
        enName: "Donghyun",
        roleType: "lead",
        roleTag: { ko: "리드 디자이너 · 시안 주도", en: "Lead designer · redesign driver" },
        stake: {
          ko: "온보딩 이탈률 개선과 이번 스프린트 지표 달성 담당",
          en: "Owns onboarding conversion and this sprint's funnel target",
        },
        pressure: {
          ko: "마케팅 팀의 가입 직후 알림 지표 요청을 맞춰야 함",
          en: "Needs to hit early opt-in numbers requested by Growth",
        },
        seatHint: {
          ko: "숫자 근거로 방향을 빠르게 정할 때 완충된 질문이 어떻게 동의로 들리는지 보게 돼요.",
          en: "Shows how funnel metrics can make gentle questions sound like full agreement.",
        },
      },
      {
        koName: "유나",
        enName: "Yuna",
        roleType: "lead",
        roleTag: { ko: "디자인 리드 · 진행자", en: "Design lead · facilitator" },
        stake: {
          ko: "스프린트 범위 정리와 담당 배분 조율 담당",
          en: "Owns sprint scope clarity and task handoff",
        },
        pressure: {
          ko: "정해진 리뷰 시간 안에 이번 주 실행 범위를 잠가야 함",
          en: "Needs to lock sprint ownership within the review slot",
        },
        seatHint: {
          ko: "매끄럽게 안건을 넘기지만 완충 표현 뒤의 망설임은 지나치기 쉬워요.",
          en: "Keeps the review moving cleanly while missing hedged hesitation.",
        },
      },
      {
        koName: "민서",
        enName: "Minseo",
        roleType: "practitioner",
        roleTag: { ko: "프로덕트 디자이너", en: "Product designer" },
        stake: {
          ko: "첫 사용자 경험 부담과 세부 카피 완성도 담당",
          en: "Owns first-time user comfort and detailed interface copy",
        },
        pressure: {
          ko: "숫자와 다른 팀 요청 앞에서 사용성 걱정을 질문으로 돌리게 됨",
          en: "Softens usability worries into questions against metric requests",
        },
        seatHint: {
          ko: "조심스럽게 꺼낸 걱정이 첫 답변 뒤에 어떻게 접히고 역할까지 넘어가는지 보게 돼요.",
          en: "Shows how soft usability questions give way and shift task ownership.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "첫 화면 3단계 온보딩 가이드 구성",
          en: "First-screen three-step onboarding guide",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5"],
        recordedAs: {
          ko: "첫 화면 이탈률을 줄이기 위해 3단계 온보딩 가이드를 바로 노출하기로 정함",
          en: "Adopted the three-step onboarding guide on the first screen to reduce drop-off",
        },
        openConditions: [
          {
            id: "critique-cond-1",
            label: {
              ko: "신규 사용자 첫 화면 문구 부담을 확인하는 기준",
              en: "Check on whether first-screen guide copy feels heavy",
            },
            why: {
              ko: "첫 행동 시간 데이터는 확인됐지만, 처음 들어온 사용자가 문구를 길게 느끼지 않는지 살필 기준은 아직 비어 있어요.",
              en: "Funnel speed backed the three-step guide, though how to verify first-impression clarity isn't set yet.",
            },
            evidenceTurnIds: ["turn-3", "turn-4"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "알림 권한 요청 시점 배치",
          en: "Notification permission timing",
        },
        turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
        recordedAs: {
          ko: "온보딩 완주율 지표를 묶어 보기 위해 알림 권한 요청을 가입 직후에 두기로 함",
          en: "Placed notification permission right after sign-up to measure onboarding opt-in",
        },
        openConditions: [
          {
            id: "critique-cond-2",
            label: {
              ko: "가입 직후 알림 거부율이 높을 때 시점을 옮길 기준선",
              en: "Threshold for moving notification prompt if early opt-outs spike",
            },
            why: {
              ko: "가입 직후 배치로 지표는 보기로 했지만, 거부율이 높을 때 언제 첫 작업 뒤로 조정할지는 아직 정해지지 않았어요.",
              en: "While starting right after sign-up, what opt-out rate would trigger switching to after-first-task isn't settled yet.",
            },
            evidenceTurnIds: ["turn-7", "turn-8"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "세부 카피·인터랙션 담당 배분",
          en: "Detailed copy and micro-interaction ownership",
        },
        turnIds: ["turn-10", "turn-11", "turn-12", "turn-13", "turn-14"],
        recordedAs: {
          ko: "이번 스프린트 온보딩 초안 작성과 마지막 검수 역할을 배분하고 범위를 마침",
          en: "Locked sprint scope with end-to-end drafting and final review assignments",
        },
        openConditions: [
          {
            id: "critique-cond-3",
            label: {
              ko: "세부 카피·마이크로인터랙션 검토 시점과 공동 수정 범위",
              en: "Timing and scope for reviewing detailed copy and micro-interactions",
            },
            why: {
              ko: "초안 공유와 QA 확인 순서는 잡혔지만, 첫 화면 문구와 움직임을 언제 함께 다듬을지는 아직 구체화되지 않았어요.",
              en: "Whether first-screen copy gets a joint pass before final QA isn't settled yet.",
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
      ko: "학회 마감 3주 전 실험 범위 미팅",
      en: "Study scope check 3 weeks before deadline",
    },
    categoryLabel: {
      ko: "연구 미팅 · 3명",
      en: "Research meeting · 3 people",
    },
    durationLabel: {
      ko: "약 18분 (02:10–20:03)",
      en: "~18 min (02:10–20:03)",
    },
    contextLine: {
      ko: "파일럿 결과를 바탕으로 추가 실험 조건과 인터뷰 분량, 마감 전 일정을 점검하는 자리예요.",
      en: "Checking extra baseline ideas, interview load, and 3-week submission timing.",
    },
    decisionNeeded: {
      ko: "세 번째 베이스라인 포함 여부, 인터뷰 문항 유지 범위, 연구 승인 지연 시 대응 기준",
      en: "Whether to add a third baseline, adjust interview scope, and handle approval timing",
    },
    sceneSynopsis: [
      {
        ko: "파일럿 결과가 긍정적으로 나와 심사 설득력을 높이는 아이디어가 올라와요.",
        en: "Promising pilot results prompt discussion of strengthening reviewer evidence.",
      },
      {
        ko: "실험 조건 추가와 정성 인터뷰 깊이, 3주 남은 일정 사이의 균형을 다뤄요.",
        en: "The team discusses balancing a third condition, qualitative depth, and a 3-week clock.",
      },
      {
        ko: "금요일 프로토콜 정리 일정과 연구 승인 변경 절차가 함께 논의돼요.",
        en: "Friday protocol prep and ethics amendment timing come up before wrap-up.",
      },
    ],
    attendees: [
      {
        koName: "박교수",
        enName: "Prof. Park",
        roleType: "lead",
        roleTag: { ko: "지도교수", en: "Faculty advisor" },
        stake: {
          ko: "논문 심사 설득력과 연구 방향 총괄",
          en: "Owns paper framing and reviewer readiness",
        },
        pressure: {
          ko: "학회 마감 3주 전 리뷰어가 짚을 만한 약점을 줄여야 함",
          en: "Wants reviewer objections covered 3 weeks before submission",
        },
        seatHint: {
          ko: "좋은 아이디어를 보태는 사이 아래에서는 거절하기 어려운 과제로 굳어지기 쉬워요.",
          en: "Shows how brainstorm ideas can harden into fixed workload under hierarchy.",
        },
      },
      {
        koName: "성민",
        enName: "Sungmin",
        roleType: "practitioner",
        roleTag: { ko: "선배 연구원 · 공동저자", en: "Senior researcher · co-author" },
        stake: {
          ko: "실험 코드 지원과 정성 분석 깊이 자문",
          en: "Supports baseline script reuse and qualitative framing",
        },
        pressure: {
          ko: "기존 스크립트가 있어 구현 추가 부담이 작다고 판단함",
          en: "Believes reusing last semester's script makes the extra run easy",
        },
        seatHint: {
          ko: "해결책을 빨리 보태지만 실행 당사자의 시간 한계 이야기는 넘기기 쉬워요.",
          en: "Jumps in with helpful code while glossing over recruiting and session hours.",
        },
      },
      {
        koName: "서연",
        enName: "Seoyeon",
        roleType: "practitioner",
        roleTag: { ko: "제1저자 대학원생", en: "First-author PhD student" },
        stake: {
          ko: "참가자 모집, 실험 진행, 연구 승인 일정 총괄",
          en: "Owns recruiting, study execution, and ethics approval timeline",
        },
        pressure: {
          ko: "3주 마감 안에 모집·인터뷰·행정 승인을 혼자 소화해야 함",
          en: "Carrying recruiting, interviews, and approval wait inside 3 weeks",
        },
        seatHint: {
          ko: "현실 한계를 여러 번 짚지만 위계 앞에서 공손한 답으로 닫는 자리를 보게 돼요.",
          en: "Flags concrete bottlenecks, then closes politely under senior momentum.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "세 번째 베이스라인 조건과 준비 일정",
          en: "Third baseline condition and prep timeline",
        },
        turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5"],
        recordedAs: {
          ko: "심사 설득력을 높이기 위해 기존 스크립트를 활용해 세 번째 베이스라인까지 돌리기로 함",
          en: "Agreed to add a third baseline condition using the existing script",
        },
        openConditions: [
          {
            id: "advisor-cond-1",
            label: {
              ko: "세 조건 기준으로 늘어나는 참가자 모집·전처리 시간과 조정 항목",
              en: "Recruiting hours for three conditions and what can be trimmed",
            },
            why: {
              ko: "스크립트 재사용은 확인됐지만, 3주 안에 모집과 전처리를 맞추기 위해 무엇을 조정할지는 아직 정해지지 않았어요.",
              en: "Code setup is covered, though how recruiting and preprocessing fit inside three weeks isn't worked out yet.",
            },
            evidenceTurnIds: ["turn-2", "turn-3"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "인터뷰 문항 분량과 주간 프로토콜 일정",
          en: "Interview prompt scope and weekly schedule",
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
          ko: "정성 인터뷰 문항 순서는 유지하고 진행만 컴팩트하게 잡아 금요일에 프로토콜을 공유하기로 함",
          en: "Kept the full qualitative interview prompts and set Friday for the updated protocol draft",
        },
        openConditions: [
          {
            id: "advisor-cond-2",
            label: {
              ko: "인터뷰 문항을 유지할 때 회당 진행 시간 또는 세션 수 한도",
              en: "Session time cap or sample limit while keeping all interview questions",
            },
            why: {
              ko: "문항을 모두 살리면서 전체 일정을 맞추기 위한 세션 길이·분량 기준이 아직 정해지지 않았어요.",
              en: "How to keep session duration realistic with every prompt intact isn't pinned down yet.",
            },
            evidenceTurnIds: ["turn-6", "turn-8", "turn-9"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "마감 3주 범위와 행정 심사 일정",
          en: "Three-week scope and ethics approval timing",
        },
        turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-17"],
        recordedAs: {
          ko: "마감 3주 전 실험 범위를 정리하고 연구 승인 변경은 긴급 심사로 요청하기로 마침",
          en: "Locked the three-week study scope and noted an expedited ethics amendment email",
        },
        openConditions: [
          {
            id: "advisor-cond-3",
            label: {
              ko: "연구 승인 변경이 1주일 넘게 지연될 때의 기준 날짜와 대안",
              en: "Fallback date and reduced scope if ethics amendment approval takes over a week",
            },
            why: {
              ko: "긴급 심사를 요청하기로 했지만, 일정 안에 승인이 나오지 않을 때 어떤 기준으로 범위를 줄일지는 아직 비어 있어요.",
              en: "If expedited approval doesn't arrive in time, what backup cutoff triggers a smaller plan isn't set yet.",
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
      ko: "결제 타임아웃 장애 회고 미팅",
      en: "Checkout timeout outage review",
    },
    categoryLabel: {
      ko: "장애 회고 · 4명",
      en: "Outage review · 4 people",
    },
    durationLabel: {
      ko: "약 16분 (03:05–18:50)",
      en: "~16 min (03:05–18:50)",
    },
    contextLine: {
      ko: "어제 18분간 발생한 결제 타임아웃 장애의 원인과 재발 방지 액션을 정리하는 회고 자리예요.",
      en: "Reviewing yesterday's 18-minute checkout timeout causes and prevention tasks.",
    },
    decisionNeeded: {
      ko: "장애 원인 우선순위, 이번 주 배포할 수정과 다음 스프린트로 넘길 작업 범위",
      en: "Primary outage triggers and what ships this sprint vs. next backlog",
    },
    sceneSynopsis: [
      {
        ko: "프론트 재시도 루프, 응답 지연, DB 연결 임계치가 함께 얽힌 18분 장애를 다뤄요.",
        en: "The review looks at retry loops, 8s backend latency, and shared pool/alert thresholds.",
      },
      {
        ko: "즉시 배포할 핫픽스와 슬로우 쿼리·알림 작업의 스프린트 배치를 논의해요.",
        en: "The team weighs shipping backoff hotfix now vs. scheduling slow-query monitoring.",
      },
      {
        ko: "인프라 점검 사항과 회고 마무리 확인으로 이어져요.",
        en: "Infra follow-up items and closing checks round out the session.",
      },
    ],
    attendees: [
      {
        koName: "현석",
        enName: "Hyunseok",
        roleType: "lead",
        roleTag: { ko: "프로덕트 매니저 · 회고 진행", en: "Product manager · retro lead" },
        stake: {
          ko: "장애 타임라인 정리와 재발 방지 티켓 마감 담당",
          en: "Owns outage timeline wrap-up and follow-up ticket tracking",
        },
        pressure: {
          ko: "회의 시간 안에 원인 문서화와 할 일 분배를 마쳐야 함",
          en: "Needs documented causes and action items before the retro closes",
        },
        seatHint: {
          ko: "빠르게 할 일을 정리하지만 형식적인 마지막 확인 뒤 침묵을 동의로 읽기 쉬워요.",
          en: "Wraps up tickets briskly and may take a polite final reply as all clear.",
        },
      },
      {
        koName: "진우",
        enName: "Jinwoo",
        roleType: "lead",
        roleTag: { ko: "백엔드 테크 리드", en: "Backend tech lead" },
        stake: {
          ko: "결제 API 안정성과 이번 주 피처 일정 방어 담당",
          en: "Owns checkout API stability and this sprint's backend schedule",
        },
        pressure: {
          ko: "지연과 일정 압박 속에서 당장 급한 재시도 수정부터 막아야 함",
          en: "Focused on stopping the retry storm without slipping sprint features",
        },
        seatHint: {
          ko: "급한 수정에 집중하다 지난 코드 이야기를 꺼내 다른 시선을 닫는 장면을 보게 돼요.",
          en: "Pushes the urgent fix fast while older review points narrow the room.",
        },
      },
      {
        koName: "다은",
        enName: "Daeun",
        roleType: "practitioner",
        roleTag: { ko: "프론트엔드 엔지니어", en: "Frontend engineer" },
        stake: {
          ko: "결제 화면 재시도 제어와 응답 지연 알림 연계 담당",
          en: "Owns client retry backoff and response-delay safeguards",
        },
        pressure: {
          ko: "백엔드 지연 상황에서 재시도 책임만 부각되는 흐름을 방어해야 함",
          en: "Defending client behavior while asking for backend delay alerts",
        },
        seatHint: {
          ko: "초반 공방 뒤에 핵심 알림 제안이 밀리자 짧게 접고 나오는 흐름을 보게 돼요.",
          en: "Folds quietly once delay alerts move to backlog after early tension.",
        },
      },
      {
        koName: "보람",
        enName: "Boram",
        roleType: "practitioner",
        roleTag: { ko: "인프라 · DB 엔지니어", en: "Infra · database engineer" },
        stake: {
          ko: "DB 커넥션 상한과 시스템 알람 임계치 담당",
          en: "Owns database pool caps and system alert thresholds",
        },
        pressure: {
          ko: "두 팀 공방 사이에서 시스템 공통 한도를 꺼내려다 흐름이 끊김",
          en: "Trying to flag shared database limits amid team blame",
        },
        seatHint: {
          ko: "말이 끊긴 뒤 끝내 마지막 질문에서도 시스템 점검을 다시 꺼내지 못하게 돼요.",
          en: "Holds back from reopening system checks even when asked at the end.",
        },
      },
    ],
    topics: [
      {
        id: "topic-1",
        order: 1,
        neutralTitle: {
          ko: "결제 타임아웃 장애 경위와 원인 범위",
          en: "Outage timeline and contributing factors",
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
          ko: "프론트엔드 재시도 루프 핫픽스를 우선 적용하고 양측 로그 수치를 문서에 남기기로 함",
          en: "Prioritized the frontend retry-loop hotfix and noted attaching metric logs to the doc",
        },
        openConditions: [
          {
            id: "incident-cond-1",
            label: {
              ko: "결제 API 응답 지연(8초)과 DB 커넥션 상한·알람 임계치 공동 점검",
              en: "Joint check on backend 8s latency, DB connection cap, and alert thresholds",
            },
            why: {
              ko: "핫픽스 우선순위는 정해졌지만, 응답 지연과 DB 연결 상한·알람 기준을 언제 함께 볼지는 아직 비어 있어요.",
              en: "Hotfix order was set, though when shared DB caps and latency causes will be checked isn't decided yet.",
            },
            evidenceTurnIds: ["turn-3", "turn-5", "turn-6"],
          },
        ],
      },
      {
        id: "topic-2",
        order: 2,
        neutralTitle: {
          ko: "재시도 제어 배포와 쿼리 모니터링 일정",
          en: "Retry guard release and query monitoring schedule",
        },
        turnIds: ["turn-9", "turn-10", "turn-11", "turn-12", "turn-13"],
        recordedAs: {
          ko: "지수 백오프 핫픽스를 오늘 배포하고 슬로우 쿼리 튜닝은 다음 스프린트 티켓으로 넘김",
          en: "Scheduled the backoff hotfix today and moved slow-query work to next sprint's backlog",
        },
        openConditions: [
          {
            id: "incident-cond-2",
            label: {
              ko: "무거운 튜닝 외에 결제 승인 지연 알림만 이번 주에 먼저 붙일지 여부",
              en: "Whether a lightweight checkout delay alert ships this week alongside backoff",
            },
            why: {
              ko: "전체 쿼리 튜닝은 다음으로 넘겼지만, 재발을 막는 가벼운 지연 알림 기준을 이번 주에 넣을지는 아직 정해지지 않았어요.",
              en: "Heavy query tuning moved to backlog, while a minimal delay alert rule for this week remains unsettled.",
            },
            evidenceTurnIds: ["turn-10", "turn-11", "turn-12"],
          },
        ],
      },
      {
        id: "topic-3",
        order: 3,
        neutralTitle: {
          ko: "인프라 점검 항목과 회고 후속 조치",
          en: "Infra check items and postmortem wrap-up",
        },
        turnIds: ["turn-14", "turn-15", "turn-16", "turn-17"],
        recordedAs: {
          ko: "핫픽스 머지 후 공유하는 것으로 정리하고 추가 인프라 안건 없이 회고를 마침",
          en: "Closed the postmortem to share once the hotfix merges, with no extra infra items logged",
        },
        openConditions: [
          {
            id: "incident-cond-3",
            label: {
              ko: "DB 커넥션 풀 상한 및 경보 임계치 확인 티켓 등록 여부",
              en: "Whether a follow-up ticket is needed for DB pool cap and alert thresholds",
            },
            why: {
              ko: "초반에 언급됐던 연결 상한과 알람 임계치를 점검할 별도 티켓이 아직 열리지 않았어요.",
              en: "The pool cap and alert threshold mentioned early on still aren't tracked as a follow-up task.",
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
    ko: "리드는 A안 고정으로 닫았고, 실무자는 검증 기준을 걱정했다.",
    en: "Lead closed on Option A; engineers worried no test bar was set.",
  },
  "design-critique": {
    ko: "시안은 그대로 닫혔고, 디자이너는 알림·이탈 우려를 삼켰다.",
    en: "Redesign shipped as-is; a designer held back drop-off concerns.",
  },
  "advisor-scope": {
    ko: "교수는 실험 추가를 잡았고, 학생은 마감·심사 일정을 걱정했다.",
    en: "Advisor added a baseline; the student worried about deadlines.",
  },
  "incident-retro": {
    ko: "리드는 핫픽스로 닫았고, 인프라는 DB 한도 점검이 끊겼다.",
    en: "Tech lead closed on a hotfix; infra's DB cap check got cut off.",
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
  /(?:[?？]\s*$|\b(?:when|who|how|where|what\s+about|which|should\s+we|can\s+we|could\s+we|will\s+we)\b|(?:언제|누가|어디까지|어떻게|될까요|할까요|인가요|어떨까요|맞을까요))/i;

const TOPIC_SHIFT_OR_DEFERRAL_RE =
  /(?:\b(?:mov(?:e|ing)\s+on|next\s+topic|chang(?:e|ing)\s+gears|anyway,|on\s+another\s+note|later|backlog|skip|table\s+this|parking\s+lot|revisit\s+later|let's\s+talk\s+about|switch(?:ing)?\s+to)\b|(?:다음\s*안건|다음\s*스프린트|다음\s*주제로|넘어가서|넘어가죠|넘어가시죠|넘어가|다른\s*얘기로|그건\s*그렇고|나중에|미루|백로그|일단\s*넘기|추후))/i;

const EXPLICIT_TOPIC_SHIFT_RE =
  /(?:\b(?:mov(?:e|ing)\s+on|next\s+topic|chang(?:e|ing)\s+gears|anyway,|on\s+another\s+note|let's\s+talk\s+about|switch(?:ing)?\s+to)\b|(?:다음\s*안건|다음\s*주제로|넘어가서|넘어가죠|넘어가시죠|다른\s*얘기로|그건\s*그렇고))/i;

const SCHEDULE_CATEGORY_RE =
  /(?:\b(?:when|schedul\w*|timeline|deadline|date|timing|friday|monday|tuesday|wednesday|thursday|tomorrow|noon)\b|(?:언제|일정|마감|기한|시점|요일))/i;
const OWNER_CATEGORY_RE =
  /(?:\b(?:who|owner\w*|assign\w*|handle|responsible)\b|(?:누가|담당|맡|오너))/i;
const SCOPE_CATEGORY_RE =
  /(?:\b(?:scope|include|exclude|only|phase|backlog)\b|(?:어디까지|범위|포함|제외|백로그))/i;
const VALIDATION_CATEGORY_RE =
  /(?:\b(?:qa|test\w*|validat\w*|check|criteria|verify|benchmark)\b|(?:검증|테스트|기준|확인))/i;

const SCHEDULE_ANSWER_RE =
  /(?:\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|noon|morning|afternoon|evening|before\s+deploy\w*|after\s+\w+|at\s+\d|by\s+(?:monday|tuesday|wednesday|thursday|friday|tomorrow|today|noon|eod)|next\s+week|\d{1,2}\s*(?:am|pm))\b|(?:월요일|화요일|수요일|목요일|금요일|토요일|일요일|내일|오늘|오전|오후|정오|배포\s*전|다음\s*주|\d+\s*시))/i;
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
    typedItems.push({
      id: `${topic.id}-cond-1-${defCat}`,
      label: ko
        ? `${prefix}보류된 결정 재확인`
        : `Reconfirm deferred ${prefix}decision`.replace(/\s+/g, " ").trim(),
      why: ko
        ? `${ts} 무렵 앞선 결정이 보류·연기되어 다시 확정할 시점과 기준이 필요해요.`
        : `An earlier decision was deferred around ${ts} and still needs final confirmation.`,
      evidenceTurnIds: [deferralTurn.id],
      timestamps: [ts].filter(Boolean),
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
      typedItems.push({
        id: `${topic.id}-cond-${typedItems.length + 1}-${category}`,
        label,
        why,
        evidenceTurnIds: [turn.id],
        timestamps: [turn.timestamp || topic.timestampStart].filter(Boolean),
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
    return [
      {
        id: `${topic.id}-cond-1-validation`,
        label: ko
          ? `${topic.neutralTitle} 실행 기준과 예외 확인`
          : `Specific check criteria and edge cases for ${topic.neutralTitle}`,
        why: cleanTitle
          ? ko
            ? `${cleanTitle} 구간에서 세부 실행 기준과 시점이 아직 정해지지 않았어요.`
            : `Around "${cleanTitle}", exact criteria and timing still aren't set yet.`
          : ko
            ? "이 안건의 세부 실행 기준과 확인 시점이 아직 정해지지 않았어요."
            : "Exact criteria and check timing for this topic aren't set yet.",
        evidenceTurnIds,
        timestamps,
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

    return [
      {
        id: `${topic.id}-cond-1-general`,
        label: ko
          ? `${topic.neutralTitle} 후속 기준과 담당 확인`
          : `Follow-up criteria and owner check for ${topic.neutralTitle}`,
        why: ko
          ? "빠르게 넘어간 논의의 확인 기준과 예외 처리가 아직 정해지지 않았어요."
          : "Verification criteria and edge handling from this quick wrap-up aren't settled yet.",
        evidenceTurnIds,
        timestamps,
      },
    ];
  }

  if (!hasExplicitDecision) {
    const lastTurn = topicTurns[topicTurns.length - 1];
    return [
      {
        id: `${topic.id}-cond-1-owner`,
        label: ko
          ? "구체적인 결론·담당 확인"
          : "Confirm concrete conclusion and owner",
        why: ko
          ? "이 구간에서는 명시적인 결정 문장 없이 다음 이야기로 넘어갔어요."
          : "This part moved on without an explicit decision statement or owner.",
        evidenceTurnIds: lastTurn ? [lastTurn.id] : topic.turnIds.slice(-1),
        timestamps: lastTurn?.timestamp
          ? [lastTurn.timestamp]
          : [topic.timestampEnd || topic.timestampStart].filter(Boolean),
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
    revealComparison,
    lang,
  } = params;

  const turns = parsedTranscript.turns;
  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const turnIndexById = new Map(turns.map((t, idx) => [t.id, idx]));
  const allSpeakers = parsedTranscript.speakers.map((s) => s.name);
  const effectivePresetId = resolveEffectivePresetId(presetId, parsedTranscript);
  const spec = PRESET_META_MAP[effectivePresetId];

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

  return topics.map((topic) => {
    const rowId = `decision-${topic.order}`;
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
        order: topic.order,
        topicTitle: topic.neutralTitle,
        displayTitle: topic.neutralTitle,
        timestampRange: topic.timestampRange,
        linkedMomentId,
        linkedHotspotId,
        recordedAs: "",
        recordedSource: "ai-summary-draft",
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
    const recordedAs = presetTopicSpec
      ? presetTopicSpec.recordedAs[lang]
      : customRecorded!.recordedAs;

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
          return {
            id: cond.id,
            label: cond.label[lang],
            why: cond.why[lang],
            evidenceTurnIds: fallbackEvidence,
            timestamps: fallbackTs,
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

    return {
      id: rowId,
      topicId: topic.id,
      order: topic.order,
      topicTitle: topic.neutralTitle,
      displayTitle,
      timestampRange: topic.timestampRange,
      linkedMomentId,
      linkedHotspotId,
      recordedAs,
      recordedSource: "ai-summary-draft",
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
  });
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
  lang: "en" | "ko";
}): MinutesPatchOutput {
  const { rows, brief, selectedCounterfactuals, lang } = params;
  const ko = lang === "ko";
  const hasCounterfactualFilter = selectedCounterfactuals !== undefined;

  const blocks: MinutesPatchBlock[] = [];

  if (hasCounterfactualFilter) {
    for (const row of rows) {
      if (row.resolution.status === "resolved") continue;
      const chosenLines: string[] = [];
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
          chosenLines.push(opt.patchLine);
        }
      }
      if (chosenLines.length === 0) continue;
      blocks.push({
        rowId: row.id,
        topicTitle: row.topicTitle,
        recordedAs:
          row.recordedAs ||
          (ko ? "기존 회의록 결정 요약" : "Existing minutes summary"),
        addedConditions: chosenLines,
        statusLabel: ko ? "선택한 보완 제안" : "Selected proposal",
      });
    }
  } else {
    const targetRows = rows.filter(
      (r) =>
        r.resolution.status !== "resolved" &&
        (r.openConditions.length > 0 || r.ledgerStatus !== "settled"),
    );

    for (const row of targetRows) {
      const addedConditions =
        row.openConditions.length > 0
          ? row.openConditions.map((c) => c.label)
          : [
              ko
                ? "실행 전 기준과 확인 시점 재확인"
                : "Re-confirm criteria and timing before starting",
            ];

      const statusLabel =
        row.ledgerStatus === "contested"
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
        topicTitle: row.topicTitle,
        recordedAs:
          row.recordedAs ||
          (ko ? "기존 회의록 결정 요약" : "Existing minutes summary"),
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
  const noStrategySelectedYet =
    hasCounterfactualFilter && blocks.length === 0 && !allTrulyResolved;

  const heading = ko
    ? `### ${brief.title} · 회의록 보완 패치`
    : `### ${brief.title} · Minutes Patch`;

  if (blocks.length === 0) {
    return {
      blocks: [],
      markdownText: `${heading}\n\n${
        noStrategySelectedYet
          ? ko
            ? "> 아직 선택한 보완 제안(+ 칩)이 없어요. 확인할 실행 조건이 남아 있으니 회의록에서 추가할 제안을 골라 주세요."
            : "> No patch proposals (+ chips) selected yet. Open conditions remain—pick a proposal on the note to include it."
          : ko
            ? "모든 실행 조건이 확인 완료되어 추가할 보완 줄이 없어요."
            : "All execution conditions are confirmed—no pending patch lines needed."
      }`,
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
    "박교수", "성민", "서연",
    "Prof. Park", "Park", "Sungmin", "Seongmin", "Seoyeon", "Suyeon",
  ],
  "incident-retro": [
    "현석", "진우", "보람",
    "Hyunseok", "Hyeonseok", "Jinwoo", "Jinu", "Boram",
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
    selectedCounterfactuals,
    attendeeNames = [],
    parsedTranscript,
    lang,
  } = options;
  const ko = lang === "ko";
  const isLead = focusProfile.roleType === "lead";
  const isGentle = tone === "gentle";
  const hasCounterfactualFilter = selectedCounterfactuals !== undefined;

  const selectedPatchClauses: FollowUpClauseItem[] = [];
  if (hasCounterfactualFilter) {
    const seenClauses = new Set<string>();
    for (const row of rows) {
      if (row.resolution.status === "resolved") continue;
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

  const unresolvedOpenRows = rows.filter(
    (r) =>
      r.resolution.status !== "resolved" &&
      (r.openConditions.length > 0 ||
        r.ledgerStatus === "needs-check" ||
        r.ledgerStatus === "contested"),
  );
  const allTrulyResolved = unresolvedOpenRows.length === 0;
  const hasSelectedPatches =
    hasCounterfactualFilter && selectedPatchClauses.length > 0;

  if (allTrulyResolved) {
    let opener = "";
    let closer = "";
    let plainText = "";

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
          r.resolution.status !== "resolved" &&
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
      const presetSpec = PRESET_META_MAP[brief.presetId];
      const allKnownSpeakers: string[] = [
        ...attendeeNames,
        ...(parsedTranscript?.speakers.map((s) => s.name) ?? []),
        focusProfile.name,
        ...(presetSpec
          ? presetSpec.attendees.flatMap((a) => [a.koName, a.enName])
          : []),
        ...(PRESET_SPEAKER_VARIANTS[brief.presetId] ?? []),
      ];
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
    const opener = ko ? openerKo : openerEn;
    const plainText = ko
      ? `${openerKo} ${askKo}${contestedAddendum}`
      : `${openerEn} ${askEn}${contestedAddendum}`;
    return {
      opener,
      clauses,
      closer: "",
      plainText,
      isAllResolved: false,
      hasSelectedPatches,
    };
  }

  if (channel === "email") {
    if (ko) {
      const subject = `제목: [${brief.title}] 실행 전 확인이 필요한 기준 안내`;
      const greeting =
        audience === "team-channel" ? "안녕하세요, 팀 여러분." : "안녕하세요.";
      const bullets = hasSelectedPatches
        ? selectedTexts.map((item) => `- ${item}`).join("\n")
        : conditionLabels.length > 0
          ? conditionLabels.map((item) => `- ${item}`).join("\n")
          : `- ${conditionsPhrase}`;
      const closingAsk = isGentle
        ? "바쁘시겠지만 시작 전에 위 항목의 기준과 확인 시점을 짧게 맞춰 볼 수 있으면 좋겠습니다."
        : "실행 일정이 어긋나지 않도록 위 항목의 기준과 시점을 오늘 중 확인 부탁드립니다.";
      const plainText = [
        subject,
        "",
        greeting,
        openerKo,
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
        opener: openerKo,
        clauses,
        closer: closingAsk,
        plainText,
        isAllResolved: false,
        hasSelectedPatches,
      };
    }

    const subject = `Subject: [${brief.title}] Quick check on open execution criteria`;
    const greeting = audience === "team-channel" ? "Hi everyone," : "Hi,";
    const bullets = hasSelectedPatches
      ? selectedTexts.map((item) => `- ${item}`).join("\n")
      : conditionLabels.length > 0
        ? conditionLabels.map((item) => `- ${item}`).join("\n")
        : `- ${conditionsPhrase}`;
    const closingAsk = isGentle
      ? "Could we confirm the check criteria and timing for the items above before starting?"
      : "Please let me know what criteria and timing we should lock for the items above before kickoff.";
    const plainText = [
      subject,
      "",
      greeting,
      openerEn,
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
      opener: openerEn,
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
    const tail = isGentle
      ? "시작 전에 위 기준과 시점만 짧게 맞춰 볼 수 있을까요?"
      : "실행 전에 위 항목 기준과 확인 시점만 확정하고 넘어가시죠.";
    const plainText = [
      openerKo,
      bulletBlock,
      contestedAddendum ? contestedAddendum.trim() : "",
      tail,
    ]
      .filter(Boolean)
      .join("\n");
    return {
      opener: openerKo,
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
  const tail = isGentle
    ? "Could we align briefly on the criteria and timing for these before we start?"
    : "Let's lock criteria and timing on these items before starting.";
  const plainText = [
    openerEn,
    bulletBlock,
    contestedAddendum ? contestedAddendum.trim() : "",
    tail,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    opener: openerEn,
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
        firstStep: { ko: "기준 검증", en: "Run check" },
        secondStep: { ko: "A안 구현", en: "Build A" },
      },
      actionOptions: [
        {
          id: "p1-build-now",
          label: { ko: "바로 구현", en: "Build now" },
          trackVisual: {
            firstStep: { ko: "A안 구현", en: "Build A" },
            secondStep: { ko: "사후 점검", en: "Tune later" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p1-validate-first",
          label: { ko: "사전 검증", en: "Check first" },
          trackVisual: {
            firstStep: { ko: "기준 검증", en: "Run check" },
            secondStep: { ko: "A안 구현", en: "Build A" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p1-wait",
          label: { ko: "확인 대기", en: "Hold start" },
          trackVisual: {
            firstStep: { ko: "재논의", en: "Reopen" },
            secondStep: { ko: "트랙 결정", en: "Lock track" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "데이터 구조 범위는?", en: "What data scope ships?" },
      altTrack: {
        firstStep: { ko: "비교 분리", en: "Split tags" },
        secondStep: { ko: "A안 실행", en: "Run A" },
      },
      actionOptions: [
        {
          id: "p2-a-only",
          label: { ko: "A안만", en: "Option A only" },
          trackVisual: {
            firstStep: { ko: "단일 구조", en: "Single flow" },
            secondStep: { ko: "바로 시작", en: "Start A" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p2-keep-split",
          label: { ko: "비교 분리", en: "Keep split" },
          trackVisual: {
            firstStep: { ko: "비교 기준", en: "Split rules" },
            secondStep: { ko: "A안 적용", en: "Apply to A" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p2-reopen",
          label: { ko: "재논의", en: "Reopen B" },
          trackVisual: {
            firstStep: { ko: "트랙 재검토", en: "Revisit B" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "timing",
      questionPrompt: { ko: "화면·모집 진행은?", en: "Flow & recruiting order?" },
      altTrack: {
        firstStep: { ko: "편향 점검", en: "Bias check" },
        secondStep: { ko: "모집 시작", en: "Recruit" },
      },
      actionOptions: [
        {
          id: "p3-screen-only",
          label: { ko: "첫 화면만", en: "Ship screen" },
          trackVisual: {
            firstStep: { ko: "화면 고정", en: "Lock UI" },
            secondStep: { ko: "다음 주 보완", en: "Fix later" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "p3-bias-first",
          label: { ko: "모집 기준부터", en: "Set bias rule" },
          trackVisual: {
            firstStep: { ko: "모집 기준", en: "Bias rule" },
            secondStep: { ko: "파일럿 준비", en: "Prep pilot" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "p3-ask-again",
          label: { ko: "질문 다시", en: "Reopen Qs" },
          trackVisual: {
            firstStep: { ko: "질문 수렴", en: "Open Qs" },
            secondStep: { ko: "흐름 확정", en: "Finalize UI" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "p3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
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
      questionPrompt: { ko: "첫 화면 가이드는?", en: "First-screen guide plan?" },
      altTrack: {
        firstStep: { ko: "문구 점검", en: "Copy test" },
        secondStep: { ko: "시안 반영", en: "Ship guide" },
      },
      actionOptions: [
        {
          id: "c1-ship-as-is",
          label: { ko: "그대로 적용", en: "Ship as-is" },
          trackVisual: {
            firstStep: { ko: "3단계 반영", en: "Ship 3-step" },
            secondStep: { ko: "배포", en: "Release" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c1-trim-copy",
          label: { ko: "문구 점검 후", en: "Check copy" },
          trackVisual: {
            firstStep: { ko: "부담 점검", en: "Copy check" },
            secondStep: { ko: "가이드 반영", en: "Ship guide" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c1-rethink",
          label: { ko: "구성 재논의", en: "Rethink UI" },
          trackVisual: {
            firstStep: { ko: "대안 비교", en: "Compare UI" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "c1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "timing",
      questionPrompt: { ko: "알림 요청 시점은?", en: "When do alerts ask?" },
      altTrack: {
        firstStep: { ko: "전환 기준선", en: "Set cutoff" },
        secondStep: { ko: "가입 직후", en: "Run test" },
      },
      actionOptions: [
        {
          id: "c2-signup-now",
          label: { ko: "가입 직후", en: "At sign-up" },
          trackVisual: {
            firstStep: { ko: "가입 직후", en: "At sign-up" },
            secondStep: { ko: "수치 관찰", en: "Watch rate" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c2-rollback-rule",
          label: { ko: "기준선 먼저", en: "Set guard" },
          trackVisual: {
            firstStep: { ko: "거부율 기준", en: "Opt-out cap" },
            secondStep: { ko: "시점 실험", en: "Run prompt" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c2-after-task",
          label: { ko: "시점 재논의", en: "After task" },
          trackVisual: {
            firstStep: { ko: "첫 작업 뒤", en: "After task" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "c2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "owner",
      questionPrompt: { ko: "세부 카피 담당은?", en: "Who shapes micro-copy?" },
      altTrack: {
        firstStep: { ko: "공동 리뷰", en: "Joint pass" },
        secondStep: { ko: "최종 검수", en: "Final QA" },
      },
      actionOptions: [
        {
          id: "c3-solo-draft",
          label: { ko: "초안 단독", en: "Single draft" },
          trackVisual: {
            firstStep: { ko: "초안 완료", en: "Full draft" },
            secondStep: { ko: "QA 확인", en: "QA check" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "c3-mid-review",
          label: { ko: "중간 공동수정", en: "Mid review" },
          trackVisual: {
            firstStep: { ko: "문구 조율", en: "Copy pass" },
            secondStep: { ko: "QA 완료", en: "Final QA" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "c3-resplit",
          label: { ko: "역할 재조정", en: "Re-split" },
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
      questionPrompt: { ko: "세 번째 조건 진행은?", en: "Third baseline plan?" },
      altTrack: {
        firstStep: { ko: "모집 시산", en: "Size hours" },
        secondStep: { ko: "범위 확정", en: "Lock scope" },
      },
      actionOptions: [
        {
          id: "a1-run-all-3",
          label: { ko: "3조건 착수", en: "Run all 3" },
          trackVisual: {
            firstStep: { ko: "3조건 세팅", en: "Setup 3" },
            secondStep: { ko: "바로 모집", en: "Recruit" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a1-trim-first",
          label: { ko: "일정 계산 후", en: "Size first" },
          trackVisual: {
            firstStep: { ko: "시간 계산", en: "Check hours" },
            secondStep: { ko: "조건 조정", en: "Trim scope" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a1-keep-2",
          label: { ko: "범위 재논의", en: "Reopen scope" },
          trackVisual: {
            firstStep: { ko: "2조건 우선", en: "Keep 2" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "인터뷰 분량 기준은?", en: "Interview length plan?" },
      altTrack: {
        firstStep: { ko: "시간 한도", en: "Cap length" },
        secondStep: { ko: "금요 초안", en: "Fri draft" },
      },
      actionOptions: [
        {
          id: "a2-full-prompts",
          label: { ko: "전 문항 유지", en: "Keep all Qs" },
          trackVisual: {
            firstStep: { ko: "전 문항", en: "All prompts" },
            secondStep: { ko: "금요 공유", en: "Fri share" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a2-cap-time",
          label: { ko: "시간 한도 먼저", en: "Set time cap" },
          trackVisual: {
            firstStep: { ko: "회당 한도", en: "Time cap" },
            secondStep: { ko: "프로토콜", en: "Draft plan" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a2-trim-qs",
          label: { ko: "문항 재조정", en: "Trim Qs" },
          trackVisual: {
            firstStep: { ko: "핵심 문항만", en: "Core Qs" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "timing",
      questionPrompt: { ko: "심사 지연 대비는?", en: "Approval delay plan?" },
      altTrack: {
        firstStep: { ko: "기준일 합의", en: "Cutoff date" },
        secondStep: { ko: "대안 전환", en: "Backup plan" },
      },
      actionOptions: [
        {
          id: "a3-expedite-only",
          label: { ko: "긴급 요청만", en: "Email only" },
          trackVisual: {
            firstStep: { ko: "긴급 메일", en: "Send email" },
            secondStep: { ko: "원안 진행", en: "Keep plan" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "a3-cutoff-date",
          label: { ko: "기준일 먼저", en: "Set cutoff" },
          trackVisual: {
            firstStep: { ko: "금요 기준일", en: "Fri cutoff" },
            secondStep: { ko: "대안 전환", en: "Fallback" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "a3-replan",
          label: { ko: "일정 재논의", en: "Reopen plan" },
          trackVisual: {
            firstStep: { ko: "일정 재설계", en: "Re-scope" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "a3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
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
      questionPrompt: { ko: "장애 원인 점검 순서는?", en: "Root-cause check order?" },
      altTrack: {
        firstStep: { ko: "공통 한도", en: "Check limits" },
        secondStep: { ko: "핫픽스", en: "Ship fix" },
      },
      actionOptions: [
        {
          id: "i1-hotfix-only",
          label: { ko: "핫픽스부터", en: "Hotfix first" },
          trackVisual: {
            firstStep: { ko: "재시도 수정", en: "Retry fix" },
            secondStep: { ko: "문서화", en: "Log notes" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i1-joint-check",
          label: { ko: "지연·DB 같이", en: "Joint check" },
          trackVisual: {
            firstStep: { ko: "DB·지연 점검", en: "Pool check" },
            secondStep: { ko: "재시도 수정", en: "Retry fix" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i1-reopen-cause",
          label: { ko: "원인 재논의", en: "Reopen cause" },
          trackVisual: {
            firstStep: { ko: "전체 타임라인", en: "Full review" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i1-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-2": {
      dimension: "scope",
      questionPrompt: { ko: "이번 주 배포 범위는?", en: "What ships this week?" },
      altTrack: {
        firstStep: { ko: "지연 알림", en: "Add alert" },
        secondStep: { ko: "백오프 배포", en: "Ship guard" },
      },
      actionOptions: [
        {
          id: "i2-backoff-only",
          label: { ko: "백오프만", en: "Backoff only" },
          trackVisual: {
            firstStep: { ko: "백오프 배포", en: "Ship guard" },
            secondStep: { ko: "다음 주 쿼리", en: "Next sprint" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i2-add-alert",
          label: { ko: "알림도 같이", en: "Plus alert" },
          trackVisual: {
            firstStep: { ko: "8초 알림", en: "8s alert" },
            secondStep: { ko: "백오프 배포", en: "Ship guard" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i2-reopen-scope",
          label: { ko: "범위 재논의", en: "Reopen scope" },
          trackVisual: {
            firstStep: { ko: "튜닝 재배치", en: "Re-prioritize" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i2-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
          trackVisual: { firstStep: { ko: "확인 필요", en: "Unclear" } },
          impliedFeel: "unsure",
          impliedPlan: "unset",
          polarity: "unsure",
        },
      ],
    },
    "topic-3": {
      dimension: "owner",
      questionPrompt: { ko: "인프라 후속 조치는?", en: "Infra follow-up plan?" },
      altTrack: {
        firstStep: { ko: "한도 티켓", en: "Log ticket" },
        secondStep: { ko: "회고 종료", en: "Close retro" },
      },
      actionOptions: [
        {
          id: "i3-close-now",
          label: { ko: "이대로 종료", en: "Close as-is" },
          trackVisual: {
            firstStep: { ko: "머지 공유", en: "Share merge" },
            secondStep: { ko: "종료", en: "Close" },
          },
          impliedFeel: "settled",
          impliedPlan: "start-now",
          polarity: "proceed",
        },
        {
          id: "i3-open-ticket",
          label: { ko: "점검 티켓 추가", en: "Add ticket" },
          trackVisual: {
            firstStep: { ko: "한도 티켓", en: "Pool ticket" },
            secondStep: { ko: "알람 점검", en: "Alert check" },
          },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        {
          id: "i3-reopen-infra",
          label: { ko: "인프라 재논의", en: "Reopen infra" },
          trackVisual: {
            firstStep: { ko: "임계치 회의", en: "Review caps" },
          },
          impliedFeel: "unspoken",
          impliedPlan: "reopen",
          polarity: "defer",
        },
        {
          id: "i3-unsure",
          label: { ko: "잘 모름", en: "Not sure" },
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
      chipLabel: { ko: "+ 시작 전 검증", en: "+ Check first" },
      patchLine: {
        ko: "제안: 파일럿 시작 전 프롬프트 최소 통과 기준을 먼저 정하고 점검 후 착수 (확인 필요)",
        en: "Proposal: agree on a minimum prompt pass check before starting next week's pilot (to confirm)",
      },
      followUpClause: {
        ko: "파일럿 착수 전에 프롬프트 최소 통과 기준부터 먼저 맞추고 시작할 수 있을까요?",
        en: "Could we agree on a quick minimum prompt check before starting next week's pilot?",
      },
      resolvedTrack: {
        firstStep: { ko: "최소 검증", en: "Quick check" },
        secondStep: { ko: "A안 구현", en: "Build A" },
      },
      effectBadge: { ko: "순서 충돌 해소 가능", en: "Can align order" },
      sideCheckBadge: { ko: "시작 일정 재확인", en: "Re-check start" },
    },
    {
      id: "cf-pilot-1-parallel",
      chipLabel: { ko: "+ 병행·기준만", en: "+ Parallel guard" },
      patchLine: {
        ko: "제안: A안 구현은 바로 시작하되, 첫 테스트 직전 30분 기준 점검 게이트를 병행 배치 (확인 필요)",
        en: "Proposal: start Option A now while pairing a 30-minute pass-criteria gate right before the first run (to confirm)",
      },
      followUpClause: {
        ko: "A안 구현은 일정대로 진행하되, 첫 실행 직전 30분 기준 점검 게이트만 병행해서 잡아 둘까요?",
        en: "If we start Option A right away, can we add a 30-minute criteria gate right before the first run?",
      },
      resolvedTrack: {
        firstStep: { ko: "A안 병행", en: "Build A" },
        secondStep: { ko: "30분 게이트", en: "30m gate" },
      },
      effectBadge: { ko: "일정·기준 절충 가능", en: "Balances speed" },
      sideCheckBadge: { ko: "점검 담당 확인", en: "Confirm owner" },
    },
  ],
  "pilot-cond-2": [
    {
      id: "cf-pilot-2-halfday",
      chipLabel: { ko: "+ 반나절 확보", en: "+ Book half-day" },
      patchLine: {
        ko: "제안: 이번 주 안에 더미 기록 점검용 반나절 슬롯을 먼저 확보 (일정 확인 필요)",
        en: "Proposal: reserve a half-day slot this week for dummy-transcript validation (timing to confirm)",
      },
      followUpClause: {
        ko: "이번 주 일정 안에 더미 기록 점검용 반나절 시간을 먼저 비워 둘 수 있을까요?",
        en: "Could we reserve a half-day slot this week to run dummy-transcript checks first?",
      },
      resolvedTrack: {
        firstStep: { ko: "더미 점검", en: "Dummy run" },
        secondStep: { ko: "파일럿 착수", en: "Launch" },
      },
      effectBadge: { ko: "검증 시간 확보 가능", en: "Secures check time" },
      sideCheckBadge: { ko: "마감 여유 확인", en: "Check buffer" },
    },
    {
      id: "cf-pilot-2-micro",
      chipLabel: { ko: "+ 1시간 축약", en: "+ 1-hour smoke" },
      patchLine: {
        ko: "제안: 반나절 대신 핵심 샘플 2건으로 1시간 내 약식 점검만 선행 (범위 확인 필요)",
        en: "Proposal: run a compact 1-hour smoke check on two key samples instead of a full half-day (scope to confirm)",
      },
      followUpClause: {
        ko: "반나절이 부담스럽다면 핵심 샘플로 1시간 약식 점검만 먼저 돌려 보는 건 어떨까요?",
        en: "If half a day is too tight, could we run a compact 1-hour smoke check before starting?",
      },
      resolvedTrack: {
        firstStep: { ko: "1시간 점검", en: "1h smoke" },
        secondStep: { ko: "A안 진행", en: "Run A" },
      },
      effectBadge: { ko: "일정 부담 최소화", en: "Keeps timeline" },
      sideCheckBadge: { ko: "샘플 선정 확인", en: "Pick samples" },
    },
  ],
  "pilot-cond-3": [
    {
      id: "cf-pilot-3-tag",
      chipLabel: { ko: "+ A안 태그 분리", en: "+ Tag inside A" },
      patchLine: {
        ko: "제안: 백엔드 분기 없이 A안 로그에 비교 조건 태그만 추가해 데이터 구분 유지 (확인 필요)",
        en: "Proposal: keep Option A's timeline while logging comparison tags so analysis stays separable (to confirm)",
      },
      followUpClause: {
        ko: "백엔드 분기 대신 A안 로그에 비교 조건 태그만 넣어서 나중에 깔끔하게 나눌 수 있을까요?",
        en: "Without adding a backend branch, could we log comparison tags inside Option A for clean analysis?",
      },
      resolvedTrack: {
        firstStep: { ko: "태그 추가", en: "Add tags" },
        secondStep: { ko: "A안 진행", en: "Run A" },
      },
      effectBadge: { ko: "범위 충돌 해소 가능", en: "Can align scope" },
      sideCheckBadge: { ko: "로그 형식 확인", en: "Confirm schema" },
    },
    {
      id: "cf-pilot-3-phase2",
      chipLabel: { ko: "+ 2차 실험 분리", en: "+ Split phase 2" },
      patchLine: {
        ko: "제안: 1차 파일럿은 A안 단일 구조로 진행하고 비교 조건 분리는 2차 일정으로 명시 (확인 필요)",
        en: "Proposal: run Phase 1 purely on Option A and schedule separate comparison conditions for Phase 2 (to confirm)",
      },
      followUpClause: {
        ko: "이번 파일럿은 A안 단일 구조로 가고, 비교 조건 분리는 2차 실험 범위로 명확히 남겨 둘까요?",
        en: "Should we scope this pilot strictly to Option A and schedule separated conditions for Phase 2?",
      },
      resolvedTrack: {
        firstStep: { ko: "1차 A안", en: "Phase 1 A" },
        secondStep: { ko: "2차 비교", en: "Phase 2" },
      },
      effectBadge: { ko: "단계별 범위 명확화", en: "Clarifies phases" },
      sideCheckBadge: { ko: "분석 한계 공유", en: "Note limits" },
    },
  ],
  "pilot-cond-4": [
    {
      id: "cf-pilot-4-screen",
      chipLabel: { ko: "+ 모집 전 필터", en: "+ Screen rule" },
      patchLine: {
        ko: "제안: 참가자 모집 시작 전 편향 점검 기준 2가지를 체크리스트 상단에 확정 (확인 필요)",
        en: "Proposal: define a brief recruitment bias filter before sending participant invites (to confirm)",
      },
      followUpClause: {
        ko: "참가자 모집을 열기 전에 편향 방지 확인 기준부터 짧게 정해 두고 시작할까요?",
        en: "Before opening participant sign-ups, could we agree on a short recruitment bias filter?",
      },
      resolvedTrack: {
        firstStep: { ko: "편향 기준", en: "Bias filter" },
        secondStep: { ko: "참가자 모집", en: "Recruit" },
      },
      effectBadge: { ko: "모집 리스크 예방", en: "Guards sampling" },
      sideCheckBadge: { ko: "모집 시점 확인", en: "Check timing" },
    },
    {
      id: "cf-pilot-4-audit",
      chipLabel: { ko: "+ 중간 표본 점검", en: "+ Mid-run check" },
      patchLine: {
        ko: "제안: 모집은 예정대로 열되 초반 응답 접수 직후 표본 치우침을 중간 점검 (확인 필요)",
        en: "Proposal: open recruiting on schedule and run a quick balance check after the first batch (to confirm)",
      },
      followUpClause: {
        ko: "모집은 일정대로 시작하되, 초반 응답이 모이면 표본 편향 여부를 중간에 한 번 점검해 볼까요?",
        en: "If recruiting opens on schedule, can we run a quick sample-balance check after the first batch?",
      },
      resolvedTrack: {
        firstStep: { ko: "모집 시작", en: "Open invites" },
        secondStep: { ko: "중간 점검", en: "Balance check" },
      },
      effectBadge: { ko: "일정·점검 균형 가능", en: "Keeps pace" },
      sideCheckBadge: { ko: "점검 기준 확인", en: "Set rule" },
    },
  ],
  "pilot-cond-5": [
    {
      id: "cf-pilot-5-async",
      chipLabel: { ko: "+ 5분 비동기 질문", en: "+ 5m chat thread" },
      patchLine: {
        ko: "제안: 첫 화면 구현 착수 전 채널 스레드에서 못 다 한 화면 흐름 질문을 먼저 수렴 (확인 필요)",
        en: "Proposal: collect remaining first-screen flow questions in a quick chat thread before building (to confirm)",
      },
      followUpClause: {
        ko: "첫 화면 구현에 들어가기 전에, 마무리 때 못 다 한 화면 흐름 질문을 스레드로 5분만 먼저 모아 볼까요?",
        en: "Before locking the first-screen flow, could we open a quick thread for any remaining questions?",
      },
      resolvedTrack: {
        firstStep: { ko: "질문 수렴", en: "Gather Qs" },
        secondStep: { ko: "화면 구현", en: "Build flow" },
      },
      effectBadge: { ko: "누락 질문 회수 가능", en: "Catches open Qs" },
      sideCheckBadge: { ko: "마감 시각 안내", en: "Set reply time" },
    },
    {
      id: "cf-pilot-5-walk",
      chipLabel: { ko: "+ 목업 10분 점검", en: "+ 10m mockup pass" },
      patchLine: {
        ko: "제안: 초안 목업 공유 시점에 10분간 첫 화면 흐름 의문점을 함께 확인 (확인 필요)",
        en: "Proposal: include a 10-minute flow Q&A when the first mockup draft is shared (to confirm)",
      },
      followUpClause: {
        ko: "첫 화면 목업 초안이 나올 때 10분 정도 흐름 관련 질문을 같이 짚고 넘어갈 수 있을까요?",
        en: "When the initial mockup is ready, could we spend 10 minutes walking through open flow questions?",
      },
      resolvedTrack: {
        firstStep: { ko: "목업 공유", en: "Share draft" },
        secondStep: { ko: "10분 Q&A", en: "10m Q&A" },
      },
      effectBadge: { ko: "시각 자료로 조율", en: "Aligns on visual" },
      sideCheckBadge: { ko: "공유 시점 확인", en: "Set draft time" },
    },
  ],
  "critique-cond-1": [
    {
      id: "cf-critique-1-light",
      chipLabel: { ko: "+ 문구 경량 테스트", en: "+ Test light copy" },
      patchLine: {
        ko: "제안: 3단계 가이드를 유지하되 신규 사용자 부담을 줄인 짧은 문구 안을 먼저 비교 점검 (확인 필요)",
        en: "Proposal: keep the 3-step guide and compare a lighter copy variant before finalizing (to confirm)",
      },
      followUpClause: {
        ko: "3단계 가이드 방향은 유지하되, 첫 화면 문구 부담을 줄인 짧은 안도 배포 전에 한 번 비교해 볼까요?",
        en: "Keeping the 3-step guide, could we compare a lighter first-screen copy variant before shipping?",
      },
      resolvedTrack: {
        firstStep: { ko: "문구 비교", en: "Test copy" },
        secondStep: { ko: "시안 확정", en: "Ship guide" },
      },
      effectBadge: { ko: "사용성 우려 반영 가능", en: "Addresses weight" },
      sideCheckBadge: { ko: "일정 영향 확인", en: "Check timing" },
    },
    {
      id: "cf-critique-1-skip",
      chipLabel: { ko: "+ 접기 버튼 추가", en: "+ Add skip link" },
      patchLine: {
        ko: "제안: 첫 화면 3단계 가이드는 바로 적용하되 즉시 건너뛰기/접기 동선을 함께 배치 (확인 필요)",
        en: "Proposal: ship the 3-step guide as planned while adding an immediate dismiss or skip option (to confirm)",
      },
      followUpClause: {
        ko: "3단계 가이드는 예정대로 넣되, 부담스러운 사용자가 바로 넘길 수 있는 건너뛰기 옵션만 함께 둘까요?",
        en: "If we ship the 3-step guide as planned, could we include a clear skip option for users who want less text?",
      },
      resolvedTrack: {
        firstStep: { ko: "가이드 반영", en: "Ship guide" },
        secondStep: { ko: "건너뛰기 추가", en: "Add skip" },
      },
      effectBadge: { ko: "지표·부담 균형 가능", en: "Balances metrics" },
      sideCheckBadge: { ko: "동선 위치 확인", en: "Check placement" },
    },
  ],
  "critique-cond-2": [
    {
      id: "cf-critique-2-threshold",
      chipLabel: { ko: "+ 거부율 기준선", en: "+ Opt-out cutoff" },
      patchLine: {
        ko: "제안: 가입 직후 알림 요청을 먼저 적용하되 거부율 상한을 넘으면 첫 작업 뒤로 이동 (기준 확인 필요)",
        en: "Proposal: start with post-signup prompts and move after first task if opt-outs cross a preset cutoff (to confirm)",
      },
      followUpClause: {
        ko: "가입 직후 요청으로 먼저 시작하되, 알림 거부율이 얼마를 넘으면 첫 작업 뒤로 옮길지 기준선을 미리 정해 둘까요?",
        en: "If we start asking right after sign-up, can we set an opt-out threshold that triggers moving it after the first task?",
      },
      resolvedTrack: {
        firstStep: { ko: "기준선 합의", en: "Set cutoff" },
        secondStep: { ko: "가입 직후 실험", en: "Run prompt" },
      },
      effectBadge: { ko: "시점 충돌 해소 가능", en: "Can align timing" },
      sideCheckBadge: { ko: "점검 주기 확인", en: "Set review day" },
    },
    {
      id: "cf-critique-2-ab",
      chipLabel: { ko: "+ 두 시점 병행 비교", en: "+ Split timing test" },
      patchLine: {
        ko: "제안: 가입 직후와 첫 작업 뒤 두 시점을 짧은 기간 병행 비교해 수치를 확인 (확인 필요)",
        en: "Proposal: run a brief side-by-side comparison between post-signup and after-first-task timing (to confirm)",
      },
      followUpClause: {
        ko: "가입 직후와 첫 작업 뒤 두 시점을 짧게 병행 비교해서 실제 수락률과 거부율을 같이 확인해 볼까요?",
        en: "Could we briefly compare post-signup vs. after-first-task timing to check both opt-in and rejection?",
      },
      resolvedTrack: {
        firstStep: { ko: "병행 비교", en: "Run split" },
        secondStep: { ko: "시점 선택", en: "Pick timing" },
      },
      effectBadge: { ko: "근거 기반 결정 가능", en: "Data-backed pick" },
      sideCheckBadge: { ko: "개발 공수 확인", en: "Check effort" },
    },
  ],
  "critique-cond-3": [
    {
      id: "cf-critique-3-split",
      chipLabel: { ko: "+ 초안·카피 분담", en: "+ Split flow & copy" },
      patchLine: {
        ko: "제안: 전체 흐름 초안과 첫 화면 세부 카피·움직임 담당을 QA 전 단계에서 명확히 분담 (확인 필요)",
        en: "Proposal: split overall flow drafting and first-screen micro-copy ownership before final QA (to confirm)",
      },
      followUpClause: {
        ko: "전체 흐름 초안과 첫 화면 세부 카피·마이크로인터랙션 담당을 QA 전 단계에서 나눠 맡는 건 어떨까요?",
        en: "Could we divide overall flow drafting and first-screen micro-copy before final QA?",
      },
      resolvedTrack: {
        firstStep: { ko: "흐름·카피 분담", en: "Split work" },
        secondStep: { ko: "합본 QA", en: "Joint QA" },
      },
      effectBadge: { ko: "담당 충돌 해소 가능", en: "Can align owners" },
      sideCheckBadge: { ko: "마감 일정 확인", en: "Confirm handoff" },
    },
    {
      id: "cf-critique-3-checkpoint",
      chipLabel: { ko: "+ 중간 카피 리뷰", en: "+ Mid-sprint pass" },
      patchLine: {
        ko: "제안: 초안 담당은 유지하되 QA 이전 중간 시점에 세부 문구 공동 리뷰 슬롯을 추가 (확인 필요)",
        en: "Proposal: keep single-owner drafting and add a mid-sprint joint copy polish checkpoint before QA (to confirm)",
      },
      followUpClause: {
        ko: "초안 진행은 그대로 두되, QA 전에 세부 카피와 인터랙션을 함께 다듬는 중간 리뷰 시점을 하나 잡아 둘까요?",
        en: "Keeping the draft plan as-is, could we schedule a mid-sprint copy polish pass before final QA?",
      },
      resolvedTrack: {
        firstStep: { ko: "초안 작성", en: "Draft flow" },
        secondStep: { ko: "중간 리뷰", en: "Copy pass" },
      },
      effectBadge: { ko: "협업 지점 확보 가능", en: "Adds polish pass" },
      sideCheckBadge: { ko: "리뷰 날짜 확인", en: "Set review date" },
    },
  ],
  "advisor-cond-1": [
    {
      id: "cf-advisor-1-trade",
      chipLabel: { ko: "+ 기존 항목 축소", en: "+ Trade scope" },
      patchLine: {
        ko: "제안: 세 번째 조건을 포함하되 3주 마감을 맞추기 위해 줄일 기존 항목을 먼저 확정 (확인 필요)",
        en: "Proposal: include the third condition only alongside an explicit scope trim to fit the 3-week deadline (to confirm)",
      },
      followUpClause: {
        ko: "세 번째 조건을 포함하려면 3주 안에 모집과 전처리가 맞도록 기존 계획에서 무엇을 줄일지 먼저 정해 볼까요?",
        en: "To fit the third condition inside three weeks of recruiting, what part of the original scope can we trim?",
      },
      resolvedTrack: {
        firstStep: { ko: "범위 조정", en: "Trim scope" },
        secondStep: { ko: "3조건 진행", en: "Run 3" },
      },
      effectBadge: { ko: "범위 충돌 해소 가능", en: "Can align scope" },
      sideCheckBadge: { ko: "주간 공수 확인", en: "Check hours" },
    },
    {
      id: "cf-advisor-1-optional",
      chipLabel: { ko: "+ 3조건 선택 배치", en: "+ Stage 3rd run" },
      patchLine: {
        ko: "제안: 핵심 두 조건을 우선 완료한 뒤 남은 일정이 확보될 때 세 번째 조건을 추가 (확인 필요)",
        en: "Proposal: complete the first two conditions first and run the third condition if schedule remains (to confirm)",
      },
      followUpClause: {
        ko: "핵심 두 조건 데이터부터 먼저 확보하고, 남은 시간 안에 가능할 때 세 번째 조건을 이어서 붙이는 순서는 어떨까요?",
        en: "Could we lock the first two conditions first and add the third baseline only if recruiting stays on schedule?",
      },
      resolvedTrack: {
        firstStep: { ko: "2조건 우선", en: "Run core 2" },
        secondStep: { ko: "여유 시 3조건", en: "Add 3rd" },
      },
      effectBadge: { ko: "마감 리스크 완화", en: "Protects deadline" },
      sideCheckBadge: { ko: "중간 판단일 확인", en: "Set check day" },
    },
  ],
  "advisor-cond-2": [
    {
      id: "cf-advisor-2-cap",
      chipLabel: { ko: "+ 회당 시간 상한", en: "+ Cap session time" },
      patchLine: {
        ko: "제안: 인터뷰 문항은 유지하되 회당 진행 시간 상한과 표본 수를 현실적으로 고정 (확인 필요)",
        en: "Proposal: keep all interview prompts while setting a strict per-session time cap and sample ceiling (to confirm)",
      },
      followUpClause: {
        ko: "정성 인터뷰 문항을 모두 살린다면, 회당 진행 시간 상한과 목표 표본 수를 어디까지로 잡으면 현실적일까요?",
        en: "If we keep every interview prompt, what strict per-session time cap and sample size keep the schedule realistic?",
      },
      resolvedTrack: {
        firstStep: { ko: "시간 상한", en: "Cap length" },
        secondStep: { ko: "인터뷰 진행", en: "Run study" },
      },
      effectBadge: { ko: "깊이·일정 균형 가능", en: "Balances depth" },
      sideCheckBadge: { ko: "금요 초안 반영", en: "Put in draft" },
    },
    {
      id: "cf-advisor-2-tier",
      chipLabel: { ko: "+ 핵심·선택 구분", en: "+ Core vs optional" },
      patchLine: {
        ko: "제안: 인터뷰 질문지를 필수 핵심 문항과 시간 여유 시 묻는 선택 문항으로 이원화 (확인 필요)",
        en: "Proposal: tag interview prompts into required core questions and optional follow-ups when time allows (to confirm)",
      },
      followUpClause: {
        ko: "질문지 전체를 두되 필수 핵심 문항과 여유 시 묻는 선택 문항으로 나눠 프로토콜을 잡아 봐도 될까요?",
        en: "Could we split the interview guide into required core prompts and optional follow-ups when sessions run tight?",
      },
      resolvedTrack: {
        firstStep: { ko: "필수·선택 구분", en: "Tier prompts" },
        secondStep: { ko: "금요 공유", en: "Share Fri" },
      },
      effectBadge: { ko: "진행 유연성 확보", en: "Adds flexibility" },
      sideCheckBadge: { ko: "핵심 문항 확인", en: "Confirm core" },
    },
  ],
  "advisor-cond-3": [
    {
      id: "cf-advisor-3-cutoff",
      chipLabel: { ko: "+ 금요 기준일 설정", en: "+ Friday cutoff" },
      patchLine: {
        ko: "제안: 긴급 심사 회신이 금요일까지 없을 경우 기존 승인 범위로 자동 전환하는 기준일 명시 (확인 필요)",
        en: "Proposal: set Friday as the cutoff date to revert to the already-approved scope if amendment approval stalls (to confirm)",
      },
      followUpClause: {
        ko: "긴급 심사를 요청하되, 금요일까지 회신이 안 오면 기존 승인 범위로 진행한다는 기준선을 미리 정해 둘까요?",
        en: "While requesting expedited review, can we set Friday as the cutoff to proceed with the already-approved scope?",
      },
      resolvedTrack: {
        firstStep: { ko: "긴급 요청", en: "Expedite" },
        secondStep: { ko: "금요 기준선", en: "Fri cutoff" },
      },
      effectBadge: { ko: "지연 충돌 해소 가능", en: "Guards delay" },
      sideCheckBadge: { ko: "전환 조건 확인", en: "Confirm rule" },
    },
    {
      id: "cf-advisor-3-prep",
      chipLabel: { ko: "+ 기존 범위 선준비", en: "+ Prep base scope" },
      patchLine: {
        ko: "제안: 심사 대기 동안 기존 승인된 조건으로 모집 준비를 병행해 일정 공백 방지 (확인 필요)",
        en: "Proposal: prepare recruiting materials for the existing approved conditions while awaiting amendment sign-off (to confirm)",
      },
      followUpClause: {
        ko: "변경 심사 결과를 기다리는 동안 일정이 비지 않게 기존 승인 범위 기준으로 준비를 먼저 병행해 둘까요?",
        en: "While waiting on the amendment reply, should we prep recruiting on the already-approved conditions in parallel?",
      },
      resolvedTrack: {
        firstStep: { ko: "기존 범위 준비", en: "Prep base" },
        secondStep: { ko: "심사 반영", en: "Add new" },
      },
      effectBadge: { ko: "일정 공백 최소화", en: "Avoids idle wait" },
      sideCheckBadge: { ko: "안내 문안 확인", en: "Check notice" },
    },
  ],
  "incident-cond-1": [
    {
      id: "cf-incident-1-joint",
      chipLabel: { ko: "+ 배포 전 합동점검", en: "+ Pre-fix check" },
      patchLine: {
        ko: "제안: 재시도 핫픽스 배포 직전 8초 응답 지연 원인과 DB 연결 상한·알람을 함께 점검 (확인 필요)",
        en: "Proposal: check backend 8s latency alongside DB pool caps and alert thresholds before closing the fix (to confirm)",
      },
      followUpClause: {
        ko: "재시도 핫픽스를 반영하기 전에 8초 지연 원인과 DB 연결 상한·알람 임계치를 짧게 합동 점검할 수 있을까요?",
        en: "Before wrapping the retry hotfix, could we do a quick joint check on the 8s latency and DB pool limits?",
      },
      resolvedTrack: {
        firstStep: { ko: "DB·지연 점검", en: "Check limits" },
        secondStep: { ko: "핫픽스 배포", en: "Ship fix" },
      },
      effectBadge: { ko: "순서 충돌 해소 가능", en: "Can align order" },
      sideCheckBadge: { ko: "점검 시각 확인", en: "Set check time" },
    },
    {
      id: "cf-incident-1-follow",
      chipLabel: { ko: "+ 핫픽스 후 즉시점검", en: "+ Fix then audit" },
      patchLine: {
        ko: "제안: 재시도 핫픽스를 먼저 배포하되 직후 당일 내로 지연·DB 상한 합동 확인 슬롯을 고정 (확인 필요)",
        en: "Proposal: ship the retry hotfix first and lock a same-day follow-up audit on latency and DB pool limits (to confirm)",
      },
      followUpClause: {
        ko: "급한 재시도 핫픽스부터 먼저 나가되, 바로 이어서 오늘 안에 지연과 DB 연결 상한을 점검할 시간을 잡아 둘까요?",
        en: "If we ship the retry hotfix first, can we book a same-day check on latency and DB pool caps right after?",
      },
      resolvedTrack: {
        firstStep: { ko: "핫픽스 우선", en: "Hotfix now" },
        secondStep: { ko: "당일 합동점검", en: "Same-day audit" },
      },
      effectBadge: { ko: "긴급 대응·점검 병행", en: "Keeps urgency" },
      sideCheckBadge: { ko: "담당·시각 확인", en: "Set owner" },
    },
  ],
  "incident-cond-2": [
    {
      id: "cf-incident-2-alert",
      chipLabel: { ko: "+ 8초 알림만 선반영", en: "+ Ship 8s alert" },
      patchLine: {
        ko: "제안: 슬로우 쿼리 튜닝은 다음 스프린트로 두되 결제 승인 8초 지연 알림만 이번 주 함께 반영 (확인 필요)",
        en: "Proposal: keep full query tuning in backlog while shipping a lightweight 8s checkout delay alert this week (to confirm)",
      },
      followUpClause: {
        ko: "무거운 쿼리 튜닝은 다음 스프린트로 빼더라도, 이번 주 백오프 배포 때 8초 지연 알림 한 줄만 같이 넣을 수 있을까요?",
        en: "Keeping heavy query tuning for next sprint, could we add a lightweight 8s delay alert alongside backoff this week?",
      },
      resolvedTrack: {
        firstStep: { ko: "백오프+알림", en: "Guard+alert" },
        secondStep: { ko: "다음 주 튜닝", en: "Tune later" },
      },
      effectBadge: { ko: "범위 충돌 해소 가능", en: "Can align scope" },
      sideCheckBadge: { ko: "알림 임계치 확인", en: "Set threshold" },
    },
    {
      id: "cf-incident-2-dash",
      chipLabel: { ko: "+ 대시보드 일일확인", en: "+ Daily watch" },
      patchLine: {
        ko: "제안: 이번 주는 백오프만 배포하되 다음 스프린트 튜닝 전까지 결제 지연 대시보드 일일 점검 지정 (확인 필요)",
        en: "Proposal: ship backoff only this week with an explicit daily latency dashboard check until tuning starts (to confirm)",
      },
      followUpClause: {
        ko: "이번 주 일정상 알림 추가가 어렵다면, 다음 스프린트 튜닝 전까지 결제 지연 지표를 매일 확인할 기준만 정해 둘까요?",
        en: "If adding an alert slips this week's schedule, could we agree on a daily latency check until next sprint's tuning?",
      },
      resolvedTrack: {
        firstStep: { ko: "백오프 배포", en: "Ship guard" },
        secondStep: { ko: "일일 모니터링", en: "Daily check" },
      },
      effectBadge: { ko: "일정 보호·감시 보완", en: "Protects sprint" },
      sideCheckBadge: { ko: "확인 담당 지정", en: "Assign check" },
    },
  ],
  "incident-cond-3": [
    {
      id: "cf-incident-3-ticket",
      chipLabel: { ko: "+ 한도 점검 티켓", en: "+ Open cap ticket" },
      patchLine: {
        ko: "제안: 회고 후속 목록에 DB 커넥션 풀 상한 및 경보 임계치 점검 티켓을 별도 등록 (확인 필요)",
        en: "Proposal: log a dedicated follow-up ticket to verify DB connection pool caps and alert thresholds (to confirm)",
      },
      followUpClause: {
        ko: "회고 후속 항목에 DB 커넥션 상한과 알람 임계치를 점검하는 별도 티켓 하나만 같이 올려 둘까요?",
        en: "Should we add a dedicated follow-up ticket to verify DB pool caps and alert thresholds?",
      },
      resolvedTrack: {
        firstStep: { ko: "티켓 등록", en: "Log ticket" },
        secondStep: { ko: "임계치 점검", en: "Audit caps" },
      },
      effectBadge: { ko: "누락 안전장치 보완", en: "Covers blind spot" },
      sideCheckBadge: { ko: "목표 기한 확인", en: "Set due date" },
    },
    {
      id: "cf-incident-3-review",
      chipLabel: { ko: "+ 다음 주 점검 예약", en: "+ Next-week check" },
      patchLine: {
        ko: "제안: 핫픽스 안정화 직후 다음 주 정기 점검 안건 첫 줄에 인프라 임계치 확인을 추가 (확인 필요)",
        en: "Proposal: place DB pool and alert threshold review at the top of next week's check-in once the hotfix stabilizes (to confirm)",
      },
      followUpClause: {
        ko: "핫픽스가 안정화된 뒤 다음 주 정기 점검 첫 안건으로 인프라 연결 한도와 알람 기준을 확인해 볼까요?",
        en: "Once the hotfix settles, could we put DB pool and alert thresholds at the top of next week's check-in?",
      },
      resolvedTrack: {
        firstStep: { ko: "핫픽스 안정화", en: "Stabilize" },
        secondStep: { ko: "차주 점검", en: "Next review" },
      },
      effectBadge: { ko: "후속 추적 경로 확보", en: "Tracks follow-up" },
      sideCheckBadge: { ko: "회의 안건 반영", en: "Add to agenda" },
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
        chipLabel: ko ? "+ 착수 전 일정 확정" : "+ Lock timing first",
        patchLine: ko
          ? `제안: 실행 전 '${shortLabel}'의 구체적 날짜·마감 시점을 먼저 확정 (확인 필요)`
          : `Proposal: lock the exact date and timing for '${shortLabel}' before kickoff (to confirm)`,
        followUpClause: ko
          ? `작업을 시작하기 전에 '${shortLabel}'의 정확한 진행 날짜와 마감 시점부터 확정할 수 있을까요?`
          : `Before kicking off, could we lock the exact date and deadline for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "일정 확정" : "Lock timing",
          secondStep: ko ? "실행 착수" : "Start work",
        },
        effectBadge: ko ? "일정 충돌 해소 가능" : "Aligns schedule",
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
          firstStep: ko ? "작업 착수" : "Start work",
          secondStep: ko ? "점검일 확인" : "Checkpoint",
        },
        effectBadge: ko ? "속도·일정 절충 가능" : "Balances timing",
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
          ? `제안: 착수 전 '${shortLabel}'을 맡을 주 담당자와 확인 시점을 먼저 지정 (확인 필요)`
          : `Proposal: assign a primary owner for '${shortLabel}' before work starts (to confirm)`,
        followUpClause: ko
          ? `시작 전에 '${shortLabel}'을 챙길 담당자와 확인 시점을 먼저 정해 두고 갈까요?`
          : `Before starting, could we assign a clear owner for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "담당 지정" : "Assign owner",
          secondStep: ko ? "실행 착수" : "Start work",
        },
        effectBadge: ko ? "담당 공백 해소 가능" : "Clarifies owner",
        sideCheckBadge: ko ? "업무 여력 확인" : "Check capacity",
      },
      {
        id: `cf-${cond.id}-shared-check`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 공동 확인 창구" : "+ Shared check-in",
        patchLine: ko
          ? `제안: 각자 준비를 진행하되 '${shortLabel}' 확인용 짧은 공동 점검 창구를 지정 (확인 필요)`
          : `Proposal: proceed in parallel and set a brief shared check-in for '${shortLabel}' (to confirm)`,
        followUpClause: ko
          ? `각자 맡은 준비를 시작하면서 '${shortLabel}'을 함께 확인할 짧은 체크인 창구를 잡아 둘까요?`
          : `While we start preparing, could we schedule a brief shared check-in to cover '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "준비 병행" : "Start prep",
          secondStep: ko ? "공동 점검" : "Shared check",
        },
        effectBadge: ko ? "누락 방지 가능" : "Prevents drop",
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
          ? `제안: 착수 전 '${shortLabel}'의 포함·제외 항목을 한 줄로 먼저 확정 (확인 필요)`
          : `Proposal: write down exact in-scope and out-of-scope bounds for '${shortLabel}' before starting (to confirm)`,
        followUpClause: ko
          ? `시작 전에 '${shortLabel}'에서 이번에 포함할 항목과 뺄 항목부터 한 줄로 맞춰 둘까요?`
          : `Before starting, could we confirm what is in and out of scope for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "범위 확정" : "Lock scope",
          secondStep: ko ? "실행 착수" : "Start work",
        },
        effectBadge: ko ? "범위 어긋남 방지" : "Aligns scope",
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
          secondStep: ko ? "실행 착수" : "Start work",
        },
        effectBadge: ko ? "검증 공백 해소 가능" : "Closes check gap",
        sideCheckBadge: ko ? "검증 일정 확인" : "Check timing",
      },
      {
        id: `cf-${cond.id}-parallel-qa`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 병행 검증 추가" : "+ Add parallel check",
        patchLine: ko
          ? `제안: 작업은 예정대로 진행하되 '${shortLabel}' 병행 검증 체크리스트를 추가 (확인 필요)`
          : `Proposal: proceed as planned while attaching a parallel verification checklist for '${shortLabel}' (to confirm)`,
        followUpClause: ko
          ? `일정대로 진행하면서 '${shortLabel}'을 함께 점검할 병행 검증 체크리스트만 먼저 붙여 둘까요?`
          : `While moving ahead on schedule, can we attach a parallel check list for '${shortLabel}'?`,
        resolvedTrack: {
          firstStep: ko ? "작업 병행" : "Start work",
          secondStep: ko ? "병행 검증" : "Parallel check",
        },
        effectBadge: ko ? "속도·품질 절충 가능" : "Balances speed",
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
          secondStep: ko ? "실행 착수" : "Start work",
        },
        effectBadge: ko ? "묻힌 우려 회수 가능" : "Recovers concern",
        sideCheckBadge: ko ? "재확인 시점 지정" : "Pick check slot",
      },
      {
        id: `cf-${cond.id}-async-note`,
        conditionId: cond.id,
        posture: "parallel",
        chipLabel: ko ? "+ 비동기 메모 수집" : "+ Collect async note",
        patchLine: ko
          ? `제안: 작업을 유지하되 '${shortLabel}'의 남은 의견을 스레드 메모로 먼저 취합 (확인 필요)`
          : `Proposal: keep momentum while collecting remaining concerns from '${shortLabel}' in a thread note (to confirm)`,
        followUpClause: ko
          ? `진행은 유지하면서 '${shortLabel}' 때 미처 다 나오지 못한 조건만 스레드 메모로 먼저 모아 볼까요?`
          : `While keeping momentum, could we collect any unfinished notes on '${shortLabel}' in a quick thread?`,
        resolvedTrack: {
          firstStep: ko ? "작업 유지" : "Keep pace",
          secondStep: ko ? "메모 취합" : "Async note",
        },
        effectBadge: ko ? "부담 없이 회수 가능" : "Low-friction sync",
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
        ? `제안: 실행 착수 전 '${shortLabel}' 기준과 담당을 먼저 확인 (확인 필요)`
        : `Proposal: confirm '${shortLabel}' criteria and owner before starting work (to confirm)`,
      followUpClause: ko
        ? `본격적으로 시작하기 전에 '${shortLabel}' 기준과 담당부터 먼저 맞춰 볼 수 있을까요?`
        : `Before kicking off, could we align on the criteria and owner for '${shortLabel}'?`,
      resolvedTrack: {
        firstStep: ko ? "기준 확인" : "Confirm rule",
        secondStep: ko ? "실행 착수" : "Start work",
      },
      effectBadge: ko ? "선행 충돌 해소 가능" : "Can align order",
      sideCheckBadge: ko ? "착수 시점 확인" : "Check timing",
    },
    {
      id: `cf-${cond.id}-parallel`,
      conditionId: cond.id,
      posture: "parallel",
      chipLabel: ko ? "+ 병행·기준만" : "+ Guard in parallel",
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
      effectBadge: ko ? "일정·확인 절충 가능" : "Balances pace",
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
        label: ko ? "바로 착수" : "Start now",
        trackVisual: {
          firstStep: ko ? "바로 착수" : "Start now",
          secondStep: ko ? "추후 보완" : "Adjust later",
        },
        impliedFeel: "settled",
        impliedPlan: "start-now",
        polarity: "proceed",
      },
      {
        id: `${topic.id}-gate`,
        label: ko ? "기준 확인 후" : "Check first",
        trackVisual: {
          firstStep: ko ? "기준 확인" : "Check rule",
          secondStep: ko ? "실행 착수" : "Start work",
        },
        impliedFeel: "conditional",
        impliedPlan: "check-first",
        polarity: "gate",
      },
      {
        id: `${topic.id}-defer`,
        label: ko ? "다시 논의" : "Reopen",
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
        teamSignalLabel = ko ? "팀 계획 갈림" : "Team plans split";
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
      /^(?:Prof\.?|Professor|Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+([A-Za-z][\w-]*)$/i,
    );
    if (enTitleMatch) {
      const surname = enTitleMatch[1];
      pushVariant(`Professor ${surname}`, alias);
      pushVariant(`Prof. ${surname}`, alias);
      pushVariant(`Prof ${surname}`, alias);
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
    const ansId = answeredTurnIds.get(questionCandidate.id);
    if (ansId) {
      pickTurn(turnsById.get(ansId), "answer");
    }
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
        value: { ko: "A안을 기본 트랙으로 고정", en: "Lock Option A as primary track" },
        evidenceTurnIds: ["turn-6"],
      },
      {
        id: "pilot-1-stated-timing",
        kind: "timing",
        label: { ko: "시작 시점", en: "Start timing" },
        value: { ko: "다음 주 초 파일럿 테스트 착수", en: "Start pilot testing early next week" },
        evidenceTurnIds: ["turn-1"],
      },
    ],
    "topic-2": [
      {
        id: "pilot-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "백엔드 분기 없이 A안으로 진행", en: "Proceed with Option A without a B branch" },
        evidenceTurnIds: ["turn-9"],
      },
      {
        id: "pilot-2-stated-timing",
        kind: "timing",
        label: { ko: "일정 기준", en: "Schedule anchor" },
        value: { ko: "지도교수 보고 기준 다음 주 시작", en: "Next-week start already reported to advisor" },
        evidenceTurnIds: ["turn-9"],
      },
    ],
    "topic-3": [
      {
        id: "pilot-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "첫 화면 분석→결과 카드 흐름으로 정리", en: "Input straight into analysis cards" },
        evidenceTurnIds: ["turn-12", "turn-14"],
      },
      {
        id: "pilot-3-stated-timing",
        kind: "timing",
        label: { ko: "후속 시점", en: "Follow-up" },
        value: { ko: "남은 이슈는 다음 주 셋업에서 반영", en: "Track remaining setup details next week" },
        evidenceTurnIds: ["turn-15", "turn-17"],
      },
    ],
  },
  "design-critique": {
    "topic-1": [
      {
        id: "critique-1-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "첫 화면에 3단계 온보딩 가이드 배치", en: "Place 3-step onboarding guide on first screen" },
        evidenceTurnIds: ["turn-1", "turn-4"],
      },
      {
        id: "critique-1-stated-scope",
        kind: "scope",
        label: { ko: "적용 범위", en: "Scope" },
        value: { ko: "신규 사용자 첫 행동 단축용 3줄 안내", en: "Three-line guide to lift first action" },
        evidenceTurnIds: ["turn-4"],
      },
    ],
    "topic-2": [
      {
        id: "critique-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "알림 권한 요청을 가입 직후에 배치", en: "Ask for notifications right after sign-up" },
        evidenceTurnIds: ["turn-8"],
      },
      {
        id: "critique-2-stated-timing",
        kind: "timing",
        label: { ko: "확인 방식", en: "Check timing" },
        value: { ko: "가입 직후 배치 후 온보딩 수치 확인", en: "Ship after sign-up and inspect completion data" },
        evidenceTurnIds: ["turn-8"],
      },
    ],
    "topic-3": [
      {
        id: "critique-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "전체 흐름·세부 카피 초안 일괄 작성", en: "Draft full flow and copy pass then share" },
        evidenceTurnIds: ["turn-12"],
      },
      {
        id: "critique-3-stated-owner",
        kind: "owner",
        label: { ko: "진행 순서", en: "Handoff" },
        value: { ko: "초안 공유 후 QA 단계에서 리뷰", en: "Review after initial draft during QA" },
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
        value: { ko: "세 번째 베이스라인 조건 포함해 3조건 진행", en: "Aim to run all three baseline conditions" },
        evidenceTurnIds: ["turn-4"],
      },
      {
        id: "advisor-1-stated-timing",
        kind: "timing",
        label: { ko: "마감 시점", en: "Deadline" },
        value: { ko: "학회 마감 3주 내 완료 목표", en: "Three weeks remaining to deadline" },
        evidenceTurnIds: ["turn-2"],
      },
    ],
    "topic-2": [
      {
        id: "advisor-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "정성 인터뷰 문항 세트 유지", en: "Keep qualitative interview prompt set intact" },
        evidenceTurnIds: ["turn-8"],
      },
      {
        id: "advisor-2-stated-timing",
        kind: "timing",
        label: { ko: "중간 마감", en: "Milestone" },
        value: { ko: "이번 주 금요일 랩미팅 프로토콜 초안 공유", en: "Bring updated protocol draft to Friday lab meeting" },
        evidenceTurnIds: ["turn-11"],
      },
    ],
    "topic-3": [
      {
        id: "advisor-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "3주 범위 확정 및 변경 심사 긴급 요청", en: "Lock 3-week scope and request expedited review" },
        evidenceTurnIds: ["turn-13", "turn-16"],
      },
      {
        id: "advisor-3-stated-timing",
        kind: "timing",
        label: { ko: "실행 시점", en: "Action timing" },
        value: { ko: "오늘 중 행정실 긴급 심사 메일 발송", en: "Send expedited review request email today" },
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
        value: { ko: "프론트 재시도 루프 핫픽스 우선 적용", en: "Hotfix frontend retry loop first" },
        evidenceTurnIds: ["turn-6"],
      },
      {
        id: "incident-1-stated-scope",
        kind: "scope",
        label: { ko: "기록 작업", en: "Documentation" },
        value: { ko: "양쪽 로그 타임스탬프를 회고 문서에 첨부", en: "Attach metric timestamps to postmortem doc" },
        evidenceTurnIds: ["turn-8"],
      },
    ],
    "topic-2": [
      {
        id: "incident-2-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "지수 백오프 핫픽스 우선 배포", en: "Ship exponential backoff hotfix today" },
        evidenceTurnIds: ["turn-10", "turn-13"],
      },
      {
        id: "incident-2-stated-timing",
        kind: "timing",
        label: { ko: "후속 배치", en: "Deferral" },
        value: { ko: "슬로우 쿼리 작업은 다음 스프린트 티켓으로 이동", en: "Push slow-query tuning to next sprint backlog" },
        evidenceTurnIds: ["turn-11", "turn-13"],
      },
    ],
    "topic-3": [
      {
        id: "incident-3-stated-what",
        kind: "what",
        label: { ko: "결정 내용", en: "Decision" },
        value: { ko: "핫픽스 머지 후 채널 공유 및 회고 마무리", en: "Ping channel after hotfix merge and close retro" },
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
    label: { ko: "프롬프트 통과 기준", en: "Prompt pass criteria" },
  },
  "pilot-cond-2": {
    kind: "timing",
    label: { ko: "선행 검증 시점", en: "Pre-check timing" },
  },
  "pilot-cond-3": {
    kind: "scope",
    label: { ko: "비교 데이터 분리 방식", en: "Comparison data split" },
  },
  "pilot-cond-4": {
    kind: "criteria",
    label: { ko: "참가자 모집 편향 기준", en: "Recruitment bias check" },
  },
  "pilot-cond-5": {
    kind: "scope",
    label: { ko: "첫 화면 미완료 질문", en: "Open first-screen question" },
  },
  "critique-cond-1": {
    kind: "criteria",
    label: { ko: "신규 사용자 문구 부담 기준", en: "First-screen copy weight" },
  },
  "critique-cond-2": {
    kind: "criteria",
    label: { ko: "알림 거부율 전환 기준선", en: "Opt-out shift threshold" },
  },
  "critique-cond-3": {
    kind: "owner",
    label: { ko: "세부 카피 협업·검토 시점", en: "Copy ownership & handoff" },
  },
  "advisor-cond-1": {
    kind: "scope",
    label: { ko: "3주 마감 범위 조정", en: "3-week scope trade-off" },
  },
  "advisor-cond-2": {
    kind: "criteria",
    label: { ko: "인터뷰 시간·표본 상한", en: "Session cap & sample size" },
  },
  "advisor-cond-3": {
    kind: "precondition",
    label: { ko: "심사 지연 시 전환 기준일", en: "Approval delay fallback" },
  },
  "incident-cond-1": {
    kind: "precondition",
    label: { ko: "8초 지연·DB 상한 합동 점검", en: "Joint 8s latency & DB cap check" },
  },
  "incident-cond-2": {
    kind: "criteria",
    label: { ko: "백로그 전 지연 알림 기준", en: "Interim latency alert guard" },
  },
  "incident-cond-3": {
    kind: "owner",
    label: { ko: "인프라 임계치 점검 담당", en: "Infra threshold audit owner" },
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
  /(?:고정하고\s*가죠|목표\s*잡아|부터\s*막아야|꼭\s*필요했|바로\s*넣겠|우선\s*배포|적용하|확정하겠|마무리하겠|마무리합시다|그대로\s*가죠|넣고\s*수치\s*보죠|초안까지\s*한\s*번에|보고가\s*들어갔|바로\s*적어둘게요|긴급\s*심사로\s*요청하면|살려두는\s*게\s*안전|다\s*가져가야지|딱\s*맞겠네요|\b(?:let's\s+aim\s+to|we\s+have\s+to\s+hotfix|hotfix\s+.*\s+first|let's\s+place\s+it|i'll\s+draft|let's\s+lock|ships?\s+first|so\s+we\s+are\s+aligned|drop\s+them\s+an\s+email|keep\s+the\s+qualitative\s+depth|won't\s+feel\s+heavy|already\s+committed\s+to\s+starting|add\s+that\s+to\s+the\s+setup\s+checklist|push\s+that\s+into\s+next\s+sprint|what\s+sell\s+this\s+venue|timeline\s+lines\s+up)\b)/i;

const AUDIT_CONCERN_CUE_RE =
  /(?:느끼지는\s*않을까|어쩔\s*수\s*없을까요|치솟았잖아요|같이\s*잡아야|메리트가\s*있다고|분리되어\s*있으니까|걸리긴\s*하는데|기준\s*없이\s*바로\s*돌리면|반나절이면\s*윤곽|빠듯해서\s*3주\s*안에|1주일\s*넘게\s*걸려서|부담은|조금\s*줄—|\b(?:could\s+a\s+brand-new\s+user\s+feel|fits\s+the\s+context\s+better|spiked\s+past|only\s+holds\s+if|still\s+think\s+option\s+b|separates\s+the\s+comparison|slightly\s+uneasy|bit\s+worried|takes\s+over\s+a\s+week|skip\s+checks\s+again|take\s+about\s+half\s+a\s+day|already\s+tight\s+with\s+only\s+three\s+weeks)\b)/i;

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
      ? `${tsPrefix}닫는 발언 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} closing remark`
        : "Based on closing remark";
  }
  if (basis === "cutoff") {
    return ko
      ? `${tsPrefix}말 끊긴 발언 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} cut-off remark`
        : "Based on cut-off remark";
  }
  if (basis === "concern") {
    return ko
      ? `${tsPrefix}우려·조건 발언 기준`.trim()
      : timestamp
        ? `Based on ${timestamp} concern raised`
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

  const allConditionsRepaired =
    row?.resolution.status === "resolved" ||
    (openConditions.length > 0 &&
      openConditions.every((c) => Boolean(selectedCounterfactuals[c.id])));

  let verdict: MinutesExecutionAudit["verdict"];
  if (allConditionsRepaired) {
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
      ? ko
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
        ? "한쪽은 바로 착수할 준비로, 다른 쪽은 선행 확인 후 진행으로 읽었어요."
        : "One reading starts immediately while the other expects a check before starting."
      : ko
        ? "같은 방향이라도 세부 선행 조건과 확인 시점이 아직 비어 있어요."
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
    title: LocalizedText;
    recordedLine: LocalizedText;
    missingSlotLabel: LocalizedText;
    missingLine: LocalizedText;
  }
> = {
  "pilot-direction": {
    situationLabel: { ko: "결정 회의", en: "Decision meeting" },
    title: { ko: "마감 앞두고 급하게 정한 파일럿 방향", en: "Rushed pilot track decision" },
    recordedLine: {
      ko: "A안을 기본 트랙으로 고정하고 다음 주 초 파일럿 착수",
      en: "Lock Option A as primary track and start pilot early next week",
    },
    missingSlotLabel: { ko: "선행 검증 시점", en: "Pre-check timing" },
    missingLine: {
      ko: "프롬프트 최소 통과 기준과 반나절 더미 점검 시점이 비어 있음",
      en: "Minimum prompt pass bar and half-day dummy check timing stayed unset",
    },
  },
  "design-critique": {
    situationLabel: { ko: "디자인 리뷰", en: "Design review" },
    title: { ko: "걱정을 질문으로 돌린 온보딩 시안 리뷰", en: "Onboarding critique with softened worries" },
    recordedLine: {
      ko: "첫 화면 3단계 가이드와 가입 직후 알림 요청으로 시안 확정",
      en: "Lock 3-step first-screen guide and post-signup notification prompt",
    },
    missingSlotLabel: { ko: "거부율 기준선", en: "Opt-out cutoff" },
    missingLine: {
      ko: "신규 사용자 문구 부담 기준과 알림 시점 전환 기준선이 비어 있음",
      en: "Copy weight bar and opt-out threshold to shift alert timing stayed open",
    },
  },
  "advisor-scope": {
    situationLabel: { ko: "연구 미팅", en: "Research meeting" },
    title: { ko: "마감 3주 전 실험 범위가 커진 랩미팅", en: "Lab meeting with expanding study scope" },
    recordedLine: {
      ko: "세 번째 베이스라인과 전체 인터뷰 문항을 모두 포함해 진행",
      en: "Include third baseline condition and keep full interview prompt set",
    },
    missingSlotLabel: { ko: "3주 범위 조정", en: "3-week scope trim" },
    missingLine: {
      ko: "3주 마감 내 줄일 기존 항목과 변경 심사 지연 시 대안이 비어 있음",
      en: "Scope trade-off for 3-week fit and ethics approval fallback stayed unset",
    },
  },
  "incident-retro": {
    situationLabel: { ko: "장애 회고", en: "Outage review" },
    title: { ko: "책임 공방 사이 인프라 점검이 끊긴 회고", en: "Outage retro where infra check got cut off" },
    recordedLine: {
      ko: "프론트 백오프 핫픽스를 먼저 배포하고 쿼리 튜닝은 백로그로 이동",
      en: "Ship frontend backoff hotfix first and move query tuning to backlog",
    },
    missingSlotLabel: { ko: "인프라 합동 점검", en: "Infra cap check" },
    missingLine: {
      ko: "8초 응답 지연 원인과 DB 커넥션 상한·알람 임계치 점검 시점이 비어 있음",
      en: "Joint check on 8s latency and DB pool/alert caps stayed unscheduled",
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
    title: cardSpec.title[lang],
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
