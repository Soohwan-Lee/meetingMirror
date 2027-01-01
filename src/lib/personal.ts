import {
  buildDecisionLedger,
  buildLockedSpeakerAliasMap,
  buildNotesOnlyDecisionLedger,
  extractNeutralTopics,
  extractQuoteTriggerPhrase,
  maskLockedSpeakerNamesInText,
  type DecisionLedgerRow,
  type ExecutionCompatibilityResult,
  type RowCollisionResult,
  type TopicChapter,
  type TopicConditionalProbe,
} from "./ledger";
import type { UserPrediction } from "./meetingmirror";
import type { ConditionalActionStance } from "./rashomon";
import {
  matchExactPresetId,
  parseTranscript,
  type ParsedTranscript,
  type TranscriptTurn,
} from "./transcript";

export const PROBE_VERSION = "mm-probe-v1";

export type RoomBelief = "same" | "different" | "unsure";
export type ConfidenceLevel = 50 | 75 | 90;

export type RoomExpectation = {
  belief: RoomBelief;
  confidence: ConfidenceLevel;
  timing: "before-mirror" | "after-mirror";
};

export type ComparisonBasis =
  | "observed-team"
  | "transcript"
  | "sample-simulation"
  | "none";

export type CalibrationOutcome =
  | "blind-spot"
  | "calibrated-split"
  | "calibrated-match"
  | "over-cautious"
  | "unsure"
  | "unobservable"
  | "unpredicted";

export type GroupFramingMode = "raw" | "anon" | "artifact";
export type SplitMirrorLens = "group" | "personal";
export type StudyViewMode = "split" | "group-only";

export type PersonalHabitDraft = {
  rowId: string;
  phrase: string;
  savedIntention: boolean;
  observedUse?: "unset" | "used" | "skipped";
  updatedAt: string;
};

export type DynamicProbeRow = {
  rowId: string;
  topicTitle: string;
  recordedLine: string;
  sourceKind: "actual-minutes" | "draft-extracted";
  missingCondition: string;
  probePrompt: string;
  proceedLabel: string;
  gateLabel: string;
  clarifyLabel: string;
  outOfScopeLabel: string;
  requiredStanceAfterFix: "gate" | "proceed" | "any";
  missedMomentTurnId: string | null;
  missedMomentQuote: string;
  missedMomentTimestamp: string;
  microHabitCue: string;
  microHabitPhrase: string;
};

export type DynamicProbeResponse = {
  source: "openai" | "fallback";
  probeVersion: string;
  inputHash: string;
  rows: DynamicProbeRow[];
};

export type PersonalCalibrationCard = {
  rowId: string;
  topicId: string;
  order: number;
  recordedLine: string;
  outcome: CalibrationOutcome;
  basis: ComparisonBasis;
  teamState: "split" | "aligned" | "unknown";
  shortTeamStateLabel?: string;
  myActionLabel: string | null;
  myExpectation: RoomExpectation | null;
  teamSplitSummary: string;
  calibrationHeadline: string;
  calibrationDetail: string;
  quoteHighlight?: string;
  missedMoment: {
    turnId: string;
    timestamp: string;
    quote: string;
    quoteHighlight?: string;
    speakerRoleNote: string;
    observation: string;
  } | null;
  microHabit: {
    cue: string;
    defaultPhrase: string;
    whyItWorks: string;
  };
};

export type GroupFramingView = {
  mode: GroupFramingMode;
  badge: string;
  headline: string;
  body: string;
  promptQuestion: string;
  entries?: Array<{ label: string; stanceLabel: string }>;
};

type LocalizedPair = { ko: string; en: string };

type PresetHabitTemplate = {
  cue: LocalizedPair;
  defaultPhrase: LocalizedPair;
  whyItWorks: LocalizedPair;
  missingCondition: LocalizedPair;
  probePrompt: LocalizedPair;
  proceedLabel: LocalizedPair;
  gateLabel: LocalizedPair;
  clarifyLabel: LocalizedPair;
  outOfScopeLabel: LocalizedPair;
  requiredStanceAfterFix: "gate" | "proceed" | "any";
  recordedDraft: LocalizedPair;
};

const PRESET_PERSONAL_TEMPLATES: Record<
  string,
  Record<string, PresetHabitTemplate>
> = {
  "pilot-direction": {
    "topic-1": {
      cue: {
        ko: "장소 결정을 닫고 바로 초대 안내를 보내자고 말하기 전에",
        en: "Before closing the venue pick and sending invites",
      },
      defaultPhrase: {
        ko: "장소는 사내 라운지로 두되, 안내 메일은 좌석과 마이크 확인 뒤에 보낼지 먼저 맞춰 볼까요?",
        en: "Let's keep the office lounge, and check whether invites wait until seats and mics are tested.",
      },
      whyItWorks: {
        ko: "결정 자체는 유지하면서 시작 전 확인 순서만 짧게 맞춰 줘요.",
        en: "Keeps the venue decision intact while aligning the check-before-send order.",
      },
      missingCondition: {
        ko: "초대 안내를 보내기 전 좌석·마이크 확인 시점과 기준",
        en: "When chairs and microphones get checked before invites go out",
      },
      probePrompt: {
        ko: "아직 좌석과 마이크 확인 결과가 없는 상태에서, 오늘 바로 초대 안내를 보내는 상황이면 먼저 무엇을 하실래요?",
        en: "Seats and microphones have not been checked yet, and invites are ready to send. What would you do first?",
      },
      proceedLabel: {
        ko: "장소가 정해졌으니 초대 안내부터 먼저 보내요",
        en: "Send invites now since the venue is picked",
      },
      gateLabel: {
        ko: "좌석과 마이크를 확인한 뒤 안내를 보내요",
        en: "Wait to send invites until seats and mics are checked",
      },
      clarifyLabel: {
        ko: "점검에 걸릴 시간을 먼저 물어보고 순서를 정해요",
        en: "Ask how long the quick check takes before deciding order",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "사내 라운지로 행사 장소를 정하고 초대 안내를 준비하기로 했어요.",
        en: "Picked the office lounge and planned to move ahead with invites.",
      },
    },
    "topic-2": {
      cue: {
        ko: "이미 정해진 날짜 때문에 다른 안을 바로 접을 때",
        en: "When a fixed date closes out an alternative option",
      },
      defaultPhrase: {
        ko: "날짜 때문에 사내 라운지로 가되, 아까 나온 주차와 출입구 안내 걱정은 초대장에 바로 챙길까요?",
        en: "Since we're keeping the lounge for the date, should we add parking and entrance directions right in the invite?",
      },
      whyItWorks: {
        ko: "다른 안을 접더라도 그 안에 있던 손님 배려 걱정은 잃지 않게 지켜 줘요.",
        en: "Drops the alternative venue without dropping the guest-arrival concern inside it.",
      },
      missingCondition: {
        ko: "사내 라운지 초대장에 넣을 주차·찾아오는 길 안내 기준",
        en: "Parking and entrance directions for the office lounge invite",
      },
      probePrompt: {
        ko: "사내 라운지로 유지하되 주차와 출입구 안내 문구가 아직 비어 있어요. 바로 초대장을 보내야 하면 어떻게 하실래요?",
        en: "The lounge stays, but parking and entrance directions are not drafted yet. What would you do first?",
      },
      proceedLabel: {
        ko: "초대장부터 먼저 보내고 길 안내는 나중에 덧붙여요",
        en: "Send the invite now and add directions later",
      },
      gateLabel: {
        ko: "주차와 출입구 안내를 먼저 적고 보내요",
        en: "Write parking and entrance directions before sending",
      },
      clarifyLabel: {
        ko: "주차 공간과 출입구 안내 담당을 먼저 물어봐요",
        en: "Check who can confirm parking and entrance notes first",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "공유된 날짜에 맞춰 외부 카페 대신 사내 라운지로 유지하기로 했어요.",
        en: "Kept the office lounge to match the already-shared date.",
      },
    },
    "topic-3": {
      cue: {
        ko: "회의를 닫기 직전 '이견 없으시죠?'라고 묻는 대신",
        en: "Right before wrapping up, instead of asking 'Any objections?'",
      },
      defaultPhrase: {
        ko: "끝내기 전에, 선착순 인원 제한 기준이나 아까 못 꺼낸 현장 질문 하나만 듣고 닫을까요?",
        en: "Before closing, can we set the guest cap or hear the one floor question we paused earlier?",
      },
      whyItWorks: {
        ko: "짧은 끝인사 뒤에 묻힌 질문과 인원 기준을 자연스럽게 꺼낼 틈을 열어 줘요.",
        en: "Creates space for a paused question and guest cap before polite goodbyes close the room.",
      },
      missingCondition: {
        ko: "선착순 인원 제한 기준과 마무리 전 보류된 현장 질문",
        en: "Guest headcount cap and the floor question paused before wrap-up",
      },
      probePrompt: {
        ko: "신청 링크를 열기 전인데 선착순 인원 제한 숫자와 질문 시간이 비어 있어요. 지금 가장 먼저 무엇을 하실래요?",
        en: "Sign-up is about to open, yet there is no guest cap and the paused question is unanswered. What first?",
      },
      proceedLabel: {
        ko: "우선 신청부터 열고 인원 제한은 나중에 챙겨요",
        en: "Open sign-ups now and handle the cap later",
      },
      gateLabel: {
        ko: "인원 상한과 질문 시간을 정한 뒤 신청을 열어요",
        en: "Set the guest cap and Q&A slot before opening sign-ups",
      },
      clarifyLabel: {
        ko: "현장 진행 쪽에 수용 인원과 질문을 먼저 물어봐요",
        en: "Ask the on-site host about room capacity and the paused question",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "부스 안내 순서로 정리하고 남은 세부 사항은 다음 주 준비 목록으로 넘겼어요.",
        en: "Wrapped with booth flow and pushed leftover setup details to next week's list.",
      },
    },
  },
  "design-critique": {
    "topic-1": {
      cue: {
        ko: "상단 안내 문구 걱정이 가볍게 지나가고 바로 확정할 때",
        en: "When a gentle worry about guide length gets waved past",
      },
      defaultPhrase: {
        ko: "3단계 안내는 두되, 첫 화면이 길다고 느껴질 때 줄일 기준도 한 줄 같이 적어 둘까요?",
        en: "Let's keep the three-step guide, and add one line on when we shorten it if visitors drop off.",
      },
      whyItWorks: {
        ko: "지난 사례의 장점은 살리면서 처음 보는 손님의 부담 걱정도 함께 남겨 줘요.",
        en: "Keeps the lesson from last sale while preserving the first-time visitor check.",
      },
      missingCondition: {
        ko: "상단 안내가 길게 느껴질 때 문구를 줄이는 기준",
        en: "Criterion for shortening the top guide if visitors leave early",
      },
      probePrompt: {
        ko: "상단 3단계 안내를 넣기로 했지만, 길다고 느껴질 때 고칠 기준이 아직 없어요. 어떻게 하실래요?",
        en: "The three-step guide is approved, but there is no rule yet for trimming it if it feels heavy. What first?",
      },
      proceedLabel: {
        ko: "일단 시안대로 바로 올리고 반응만 나중에 봐요",
        en: "Publish as drafted and review reactions later",
      },
      gateLabel: {
        ko: "짧게 줄일 기준을 먼저 적고 반영해요",
        en: "Set the shortening criterion before publishing",
      },
      clarifyLabel: {
        ko: "안내 문구 길이를 어떻게 볼지 팀과 먼저 맞춰요",
        en: "Check quickly how we will judge whether the guide feels long",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "이벤트 페이지 맨 위에 3단계 참여 안내를 넣기로 했어요.",
        en: "Placed a three-step participation guide at the top of the sale page.",
      },
    },
    "topic-2": {
      cue: {
        ko: "외부 요청 때문에 내 우려를 질문으로 접기 직전에",
        en: "Right before folding a worry into a question for another team's request",
      },
      defaultPhrase: {
        ko: "열자마자 띄우더라도, 바로 닫는 비율이 높으면 상품 둘러본 뒤로 옮기는 기준을 미리 정해 둘까요?",
        en: "If we show it right away, can we agree now on when we shift it after one item if people keep closing it?",
      },
      whyItWorks: {
        ko: "상대 목표를 거스르지 않으면서도 되돌릴 기준을 회의록에 분명히 남겨요.",
        en: "Honors the click goal while writing a concrete fallback trigger into the notes.",
      },
      missingCondition: {
        ko: "바로 닫는 손님이 늘 때 팝업 시점을 미루는 전환 기준",
        en: "Trigger to delay the coupon pop-up if visitors close it immediately",
      },
      probePrompt: {
        ko: "팝업을 열자마자 띄우되 언제 미룰지 기준이 비어 있어요. 오픈 전이라면 무엇부터 하실래요?",
        en: "The pop-up launches immediately, yet no fallback trigger is set. What would you do before launch?",
      },
      proceedLabel: {
        ko: "홍보 요청대로 열자마자 띄우고 오픈해요",
        en: "Launch with the immediate pop-up right away",
      },
      gateLabel: {
        ko: "언제 시점을 늦출지 전환 기준부터 정해요",
        en: "Lock the delay trigger before launching",
      },
      clarifyLabel: {
        ko: "바로 닫힘 비율을 며칠 볼지 먼저 물어봐요",
        en: "Ask how many days of close-rate data we will check first",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "첫 화면 클릭을 보기 위해 쿠폰 팝업을 열자마자 띄우기로 했어요.",
        en: "Set the coupon pop-up to appear right as the page opens.",
      },
    },
    "topic-3": {
      cue: {
        ko: "담당을 나눌 때 말끝을 흐리고 양보하려는 순간에",
        en: "When hedging while dividing who drafts and who edits",
      },
      defaultPhrase: {
        ko: "초안 흐름은 편하게 잡아 주시고, 문구와 이미지는 올리기 전 제가 직접 손볼 시간만 하루 남겨 둘까요?",
        en: "Feel free to draft the flow — could we reserve a day for me to edit the wording and images before publishing?",
      },
      whyItWorks: {
        ko: "고마운 제안을 받아들이면서 실제 작업 범위와 인계 시점을 또렷하게 나눠 줘요.",
        en: "Accepts the offer to draft while naming clear editing ownership and handoff timing.",
      },
      missingCondition: {
        ko: "초안 인계 시점과 최종 문구·이미지 편집 권한 범위",
        en: "Handoff time and scope for editing final wording and images",
      },
      probePrompt: {
        ko: "초안과 최종 확인 시점이 겹친 채 인계 날짜가 없어요. 작업 시작 전이라면 먼저 무엇을 하실래요?",
        en: "Drafting and final check roles are split, though no handoff time is set. What would you do first?",
      },
      proceedLabel: {
        ko: "초안이 끝나는 대로 올리기 직전에 짧게만 봐요",
        en: "Just do a quick glance right before publishing",
      },
      gateLabel: {
        ko: "초안 인계 시점과 편집 범위를 먼저 확정해요",
        en: "Confirm handoff timing and editing scope before starting",
      },
      clarifyLabel: {
        ko: "문구와 이미지를 직접 고칠 수 있는지 먼저 물어봐요",
        en: "Ask first whether wording and image edits stay open",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "전체 초안과 올리기 직전 확인으로 역할을 나눴어요.",
        en: "Split drafting and a quick pre-publish check.",
      },
    },
  },
  "advisor-scope": {
    "topic-1": {
      cue: {
        ko: "가벼운 아이디어가 추가 할 일로 바로 굳어질 때",
        en: "When a casual idea immediately turns into added scope",
      },
      defaultPhrase: {
        ko: "저녁 퀴즈는 좋은데, 3주 안에 챙기려면 기존 순서에서 무엇을 먼저 줄일지 같이 정해 볼까요?",
        en: "The evening quiz sounds fun — what should we trim from the current plan so three weeks stays realistic?",
      },
      whyItWorks: {
        ko: "제안을 거절하지 않고도 빠듯한 준비 시간을 자연스럽게 테이블 위에 올려요.",
        en: "Puts real prep limits on the table without pushing back on the idea itself.",
      },
      missingCondition: {
        ko: "저녁 퀴즈 추가 시 줄이거나 뺄 기존 준비 항목",
        en: "What gets trimmed from the existing plan to fit the added quiz",
      },
      probePrompt: {
        ko: "저녁 퀴즈는 추가됐는데 줄일 항목이 아직 없어요. 이번 주 준비를 시작할 때 먼저 무엇을 하실래요?",
        en: "The evening quiz was added with nothing trimmed yet. What would you do first this week?",
      },
      proceedLabel: {
        ko: "일단 다 넣는 걸로 두고 밤늦게라도 맞춰 봐요",
        en: "Keep everything in and try to squeeze prep in",
      },
      gateLabel: {
        ko: "줄일 항목과 준비 시간을 먼저 맞춘 뒤 확정해요",
        en: "Agree on what to trim before locking the extra quiz",
      },
      clarifyLabel: {
        ko: "자료 재사용 외에 예약·진행 공수를 먼저 물어봐요",
        en: "Check booking and hosting time beyond reusing slides",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "기존 퀴즈 자료를 활용해 저녁 퀴즈 순서까지 추가하기로 했어요.",
        en: "Added an evening team quiz reusing last year's slides.",
      },
    },
    "topic-2": {
      cue: {
        ko: "'알차게 다 가져가자'로 마무리돼 부담이 남을 때",
        en: "When keeping every item closes with 'Okay, I'll try'",
      },
      defaultPhrase: {
        ko: "토론 질문은 다 두되, 시간이 넘치면 건너뛸 질문 우선순위 두 개만 미리 골라 둘까요?",
        en: "Let's keep every question, and pick two we can skip first if the afternoon runs over.",
      },
      whyItWorks: {
        ko: "핵심 토론을 지키면서도 당일 시간이 밀릴 때 바로 쓸 안전장치를 만들어요.",
        en: "Protects the core discussion while setting a clean cut rule for the clock.",
      },
      missingCondition: {
        ko: "오후 일정이 밀릴 때 건너뛸 조별 토론 질문 우선순위",
        en: "Priority order of discussion questions to skip if time runs short",
      },
      probePrompt: {
        ko: "저녁 순서는 늘었는데 토론 질문은 그대로예요. 시간표 초안을 짜기 전에 먼저 무엇을 하실래요?",
        en: "Evening items grew while all discussion questions stayed. What would you do before drafting the schedule?",
      },
      proceedLabel: {
        ko: "모든 질문을 다 넣고 현장 속도로만 맞춰 봐요",
        en: "Keep every question and rely on tight pacing that day",
      },
      gateLabel: {
        ko: "넘칠 때 건너뛸 질문 순서부터 정해 둬요",
        en: "Set the skip priority before finalizing the schedule",
      },
      clarifyLabel: {
        ko: "핵심으로 남길 토론 질문이 무엇인지 먼저 물어봐요",
        en: "Ask which questions are must-keep vs. optional first",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "조별 토론 질문을 모두 남기고 진행을 알차게 잡기로 했어요.",
        en: "Kept all group discussion questions with a tight pace.",
      },
    },
    "topic-3": {
      cue: {
        ko: "예약 지연 위험이 '직접 전화하면 돼요'로 끝날 때",
        en: "When a booking-delay warning ends with 'Just give them a call'",
      },
      defaultPhrase: {
        ko: "오늘 바로 전화해 볼게요. 만약 며칠 안에 답이 안 오면 쓸 대체 공간만 같이 정해 둘까요?",
        en: "I'll call today — if they don't confirm in a few days, what backup room should we switch to?",
      },
      whyItWorks: {
        ko: "낙관적인 조언을 받으면서도 지연 시 바로 움직일 대체 계획을 확보해요.",
        en: "Follows up right away while locking a concrete fallback if confirmation slips.",
      },
      missingCondition: {
        ko: "강당 변경 회신 기한과 지연 시 사용할 대체 공간",
        en: "Confirmation deadline and backup room if the hall change slips",
      },
      probePrompt: {
        ko: "강당 예약 변경 답이 늦어질 때 쓸 대체 공간이 없어요. 오늘 일정 안내 전에 무엇부터 하실래요?",
        en: "There is no backup room if the hall change takes over a week. What would you do first?",
      },
      proceedLabel: {
        ko: "전화로 해결될 거라 보고 그대로 일정표를 보내요",
        en: "Send the updated schedule assuming the call resolves it",
      },
      gateLabel: {
        ko: "회신 기한과 대체 공간을 먼저 정하고 안내해요",
        en: "Set a confirmation cutoff and backup room first",
      },
      clarifyLabel: {
        ko: "지연 시 쓸 대체 공간 후보를 먼저 물어봐요",
        en: "Ask which backup room we could use if delayed",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "강당 담당자에게 직접 전화해 변경을 챙기기로 했어요.",
        en: "Agreed to call the venue office directly to expedite the hall change.",
      },
    },
  },
  "incident-retro": {
    "topic-1": {
      cue: {
        ko: "누구 잘못인지 오가다 다른 쪽 원인이 끊겼을 때",
        en: "When fault talk cuts short another operational factor",
      },
      defaultPhrase: {
        ko: "마감 시간 얘기는 잠시 두고, 아까 말씀하려던 박스 재고와 수거 시간부터 2분만 들어볼까요?",
        en: "Before adjusting the cutoff, could we take two minutes to hear the box-stock and pickup timing?",
      },
      whyItWorks: {
        ko: "누구 탓 공방을 멈추고 놓친 현장 원인을 먼저 회의 테이블에 올려 줘요.",
        en: "Shifts from blame back to facts by surfacing the paused bottleneck first.",
      },
      missingCondition: {
        ko: "창고 박스 재고와 택배 수거 시간 확인 결과",
        en: "Warehouse packing-box stock and courier pickup window check",
      },
      probePrompt: {
        ko: "창고 박스 재고와 수거 시간 확인이 빠진 채 마감 시간 얘기만 남았어요. 다음 조치 전에 무엇을 하실래요?",
        en: "Box stock and courier pickup timing were never checked before setting the cutoff. What first?",
      },
      proceedLabel: {
        ko: "일단 주문 마감 시간부터 앞당겨 적용해요",
        en: "Move up the order cutoff right away",
      },
      gateLabel: {
        ko: "박스 재고와 수거 시간을 먼저 확인하고 정해요",
        en: "Check box stock and pickup timing before changing cutoff",
      },
      clarifyLabel: {
        ko: "어제 수거 시각과 재고 기록을 먼저 물어봐요",
        en: "Ask for yesterday's pickup log and box count first",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "주문 마감 시간을 먼저 앞당기고 시간 기록을 공유 문서에 붙이기로 했어요.",
        en: "Planned to pull up the order cutoff and attach exact timestamps afterward.",
      },
    },
    "topic-2": {
      cue: {
        ko: "짝꿍 안전장치를 '다음 달로 미루자'로 닫으려 할 때",
        en: "When a paired safeguard gets deferred to next month",
      },
      defaultPhrase: {
        ko: "알림 규칙 전체는 다음 달에 하더라도, 이번 주 대량 주문만 확인할 임시 신호 하나를 먼저 정해 둘까요?",
        en: "Full alert rules can wait until next month — can we pick one simple heads-up for bulk orders this week?",
      },
      whyItWorks: {
        ko: "일정 부담은 덜면서 당장 이번 주 같은 지연이 반복되는 빈틈을 막아 줘요.",
        en: "Respects this week's workload while closing the immediate repeat-delay gap.",
      },
      missingCondition: {
        ko: "대량 주문 알림이 생기기 전 이번 주 임시 사전 공유 방법",
        en: "Temporary bulk-order heads-up rule before next month's alert system",
      },
      probePrompt: {
        ko: "마감 변경 안내만 나가고 대량 주문 알림은 다음 달로 빠졌어요. 오늘 바로 적용하기 전 무엇을 하실래요?",
        en: "Only the cutoff notice ships now while bulk-order alerts wait until next month. What would you do first?",
      },
      proceedLabel: {
        ko: "마감 변경 안내만 먼저 올리고 알림은 다음 달에 봐요",
        en: "Send the cutoff notice now and wait until next month for alerts",
      },
      gateLabel: {
        ko: "이번 주 임시 대량 주문 공유 규칙부터 정하고 올려요",
        en: "Add a temporary bulk-order heads-up rule before posting",
      },
      clarifyLabel: {
        ko: "대량 주문 기준 수량과 연락 채널을 먼저 물어봐요",
        en: "Ask what counts as a bulk batch and which channel to ping",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "변경된 마감 안내부터 올리고 대량 주문 알림은 다음 달 계획으로 넘겼어요.",
        en: "Shipped the earlier cutoff notice first and deferred bulk-order alerts to next month.",
      },
    },
    "topic-3": {
      cue: {
        ko: "조용해진 쪽에 '추가로 없으시죠?'로 끝내려는 순간에",
        en: "Instead of asking a quiet side 'Nothing else, right?'",
      },
      defaultPhrase: {
        ko: "닫기 전에 아까 멈췄던 수거 시간 쪽에서 내일 당장 막힐 것 하나만 꼽아 주실 수 있을까요?",
        en: "Before wrapping up, could you name one pickup or box detail most likely to snag tomorrow?",
      },
      whyItWorks: {
        ko: "예·아니오로 닫지 않고 구체적인 한 가지를 물어 실제 위험이 나오게 도와줘요.",
        en: "Replaces a yes/no closer with one concrete question so real snags surface.",
      },
      missingCondition: {
        ko: "마무리 전 보류된 창고 쪽 지연 원인 재확인",
        en: "Follow-up check on the warehouse pickup/stock factor left unsaid",
      },
      probePrompt: {
        ko: "창고 쪽은 괜찮다는 짧은 답으로만 끝났어요. 변경된 마감 안내를 실행하기 전에 먼저 무엇을 하실래요?",
        en: "Warehouse closed with a brief 'No, sounds good.' What would you do before running the new cutoff?",
      },
      proceedLabel: {
        ko: "이견이 없었으니 바뀐 마감 안내대로 바로 운영해요",
        en: "Run the new cutoff immediately since no one objected",
      },
      gateLabel: {
        ko: "창고 수거 시간과 박스 재고 이상 없음을 확인하고 적용해요",
        en: "Confirm pickup timing and box stock before going live",
      },
      clarifyLabel: {
        ko: "메시지로 따로 놓친 창고 변수나 일정이 있는지 물어봐요",
        en: "Send a short check-in asking if any warehouse snag remains",
      },
      outOfScopeLabel: {
        ko: "내 역할이 아니거나 잘 모르겠어요",
        en: "Not my call or not sure",
      },
      requiredStanceAfterFix: "gate",
      recordedDraft: {
        ko: "추가 의견 없이 바뀐 마감 안내 공유로 점검 회의를 마쳤어요.",
        en: "Closed the review with no extra items raised and shared the new cutoff notice.",
      },
    },
  },
};

const TIMESTAMP_PATTERN = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
const HEADCOUNT_LEAK_RE =
  /(?:\b\d+\s*(?:participants?|speakers?|members?|reads?|recalls?|aligned|split|unresolved|strained|merged|people|persons?|of\s+\d+)\b|\d+\s*(?:명|인)\b|\d+\s*(?:명|인)(?=[\s.,)의은는이가을를에과와]|$)|\b\d+\s*[:/]\s*\d+\b|\b(?:multiple|single|sole|unanimous)\s+(?:blind\s+)?(?:recalls?|reads?|pins?)\b|(?:단독|복수의|다수의|만장일치)\s*(?:블라인드\s*)?(?:회상|시선|핀|표시|재검토|합의)?)/i;
const THEORY_LEAK_RE = /\b(IPA|TKI|FIT|Belbin)\b/;
const EMOJI_LEAK_RE = /\p{Extended_Pictographic}/u;

export function containsProbeTextLeak(text: string): boolean {
  if (!text) return false;
  const withoutTimestamps = text.replace(TIMESTAMP_PATTERN, " ");
  return (
    HEADCOUNT_LEAK_RE.test(withoutTimestamps) ||
    THEORY_LEAK_RE.test(text) ||
    EMOJI_LEAK_RE.test(text)
  );
}

export function computeProbeInputHash(
  transcript: string,
  actualMinutes = "",
  lang = "ko",
): string {
  const normLang = lang === "en" ? "en" : "ko";
  const normTranscript = transcript.replace(/\r\n/g, "\n").trim();
  const normMinutes = actualMinutes.replace(/\r\n/g, "\n").trim();
  const basis = `${PROBE_VERSION}\n${normLang}\n${normTranscript}\n---MINUTES---\n${normMinutes}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function isSameSpeaker(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  return Boolean(left && right && left === right);
}

function isActiveStance(
  stance: ConditionalActionStance | null | undefined,
): stance is "proceed" | "gate" | "clarify" {
  return stance === "proceed" || stance === "gate" || stance === "clarify";
}

function isValidStance(val: unknown): val is ConditionalActionStance {
  return (
    val === "proceed" ||
    val === "gate" ||
    val === "clarify" ||
    val === "out-of-scope"
  );
}

function formatStanceLabel(
  stance: ConditionalActionStance | null,
  lang: "ko" | "en",
): string {
  const ko = lang === "ko";
  if (stance === "proceed") return ko ? "바로 진행" : "Start now";
  if (stance === "gate") return ko ? "확인 뒤 시작" : "Check first";
  if (stance === "clarify") return ko ? "먼저 물어보기" : "Ask first";
  if (stance === "out-of-scope") return ko ? "내 역할 아님" : "Not my call";
  return ko ? "선택 전" : "Not selected";
}

function scrubNonFocusSpeakers(
  text: string,
  allSpeakers: string[],
  focusPerson: string,
  lang: "ko" | "en",
): string {
  if (!text) return "";
  const nonFocus = allSpeakers.filter(
    (speaker) => speaker.trim().length > 0 && !isSameSpeaker(speaker, focusPerson),
  );
  if (nonFocus.length === 0) return text;
  const aliasMap = buildLockedSpeakerAliasMap(nonFocus, lang);
  return maskLockedSpeakerNamesInText(text, nonFocus, lang, aliasMap);
}

function clipExcerpt(text: string, maxLen = 220): string {
  const cleaned = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

function countUniqueMeetingSpeakers(parsed: ParsedTranscript): number {
  if (parsed.speakers.length > 0) {
    return new Set(
      parsed.speakers.map((s) => s.name.trim().toLowerCase()).filter(Boolean),
    ).size;
  }
  return new Set(
    parsed.turns.map((t) => t.speaker.trim().toLowerCase()).filter(Boolean),
  ).size;
}

function pickActionLabel(
  stance: ConditionalActionStance | null,
  probe: TopicConditionalProbe | undefined,
  customProbe: DynamicProbeRow | undefined,
  lang: "ko" | "en",
): string | null {
  if (!stance) return null;
  if (customProbe) {
    if (stance === "proceed" && customProbe.proceedLabel) return customProbe.proceedLabel;
    if (stance === "gate" && customProbe.gateLabel) return customProbe.gateLabel;
    if (stance === "clarify" && customProbe.clarifyLabel) return customProbe.clarifyLabel;
    if (stance === "out-of-scope" && customProbe.outOfScopeLabel) {
      return customProbe.outOfScopeLabel;
    }
  }
  const fromProbe = probe?.options.find((opt) => opt.stance === stance);
  if (fromProbe?.shortLabel) return fromProbe.shortLabel;
  if (fromProbe?.label) return fromProbe.label;
  return formatStanceLabel(stance, lang);
}

function buildMissedMomentForRow(params: {
  parsedTranscript: ParsedTranscript;
  topics: TopicChapter[];
  row: DecisionLedgerRow;
  collision?: RowCollisionResult;
  customProbe?: DynamicProbeRow;
  focusPerson: string;
  allSpeakers: string[];
  lang: "ko" | "en";
}): PersonalCalibrationCard["missedMoment"] {
  const {
    parsedTranscript,
    topics,
    row,
    collision,
    customProbe,
    focusPerson,
    allSpeakers,
    lang,
  } = params;
  const ko = lang === "ko";
  if (!focusPerson.trim() || parsedTranscript.turns.length === 0) return null;

  const turns = parsedTranscript.turns;
  const turnsById = new Map(turns.map((t) => [t.id, t]));
  const topic = topics.find(
    (ch) => ch.id === row.topicId || ch.order === row.order,
  );

  // Build row-scoped allowed turn ID set so we never grab an unrelated turn
  const allowedIds = new Set<string>();
  for (const cond of row.openConditions) {
    for (const tid of cond.evidenceTurnIds) allowedIds.add(tid);
  }
  for (const tid of collision?.evidenceTurnIds ?? []) allowedIds.add(tid);
  for (const tid of topic?.turnIds ?? []) allowedIds.add(tid);

  const isFocusTurn = (turn: TranscriptTurn | undefined): turn is TranscriptTurn =>
    Boolean(turn && isSameSpeaker(turn.speaker, focusPerson));

  let chosen: TranscriptTurn | null = null;

  // Priority 1: verified customProbe turnId belonging to focusPerson
  if (customProbe?.missedMomentTurnId) {
    const candidate = turnsById.get(customProbe.missedMomentTurnId);
    if (
      isFocusTurn(candidate) &&
      (allowedIds.size === 0 || allowedIds.has(candidate.id))
    ) {
      chosen = candidate;
    }
  }

  // Priority 2: focusPerson turn in open-condition / collision evidence
  if (!chosen) {
    const evidenceIds = new Set<string>([
      ...row.openConditions.flatMap((c) => c.evidenceTurnIds),
      ...(collision?.evidenceTurnIds ?? []),
    ]);
    const evidenceFocusTurns = turns.filter(
      (t) => evidenceIds.has(t.id) && isFocusTurn(t),
    );
    if (evidenceFocusTurns.length > 0) {
      chosen =
        evidenceFocusTurns.find(
          (t) =>
            t.isCutoffCandidate ||
            t.isMinimalResponse ||
            /(\.\.\.|…|—|-)\s*$/.test(t.text),
        ) ??
        evidenceFocusTurns[evidenceFocusTurns.length - 1] ??
        null;
    }
  }

  // Priority 3: focusPerson turn in the row's topic chapter
  if (!chosen && topic) {
    const chapterIds = new Set(topic.turnIds);
    const chapterFocusTurns = turns.filter(
      (t) => chapterIds.has(t.id) && isFocusTurn(t),
    );
    if (chapterFocusTurns.length > 0) {
      chosen =
        chapterFocusTurns.find(
          (t) =>
            t.isMinimalResponse ||
            t.isCutoffCandidate ||
            /(\.\.\.|…|—|-)\s*$/.test(t.text),
        ) ??
        chapterFocusTurns[chapterFocusTurns.length - 1] ??
        null;
    }
  }

  if (!chosen) return null;

  const nextTurn = turns[chosen.index + 1];
  const endedIncomplete = /(\.\.\.|…|—|-)\s*$/.test(chosen.text);
  const fastTopicShift = Boolean(
    nextTurn &&
      !isSameSpeaker(nextTurn.speaker, focusPerson) &&
      nextTurn.gapFromPrevSec !== null &&
      nextTurn.gapFromPrevSec <= 3,
  );

  let speakerRoleNote: string;
  let observation: string;
  const condLabelRaw =
    customProbe?.missingCondition?.trim() ||
    row.openConditions[0]?.label?.trim() ||
    "";
  const condLabel = scrubNonFocusSpeakers(condLabelRaw, allSpeakers, focusPerson, lang);

  if (endedIncomplete) {
    speakerRoleNote = ko
      ? "내가 말을 끝까지 못 맺고 넘어간 순간"
      : "A moment where your sentence stopped short";
    observation = condLabel
      ? ko
        ? `${chosen.timestamp} 무렵 문장이 끝나기 전에 대화가 다음으로 넘어가면서 '${condLabel}' 기준이 빠진 채 남았어요.`
        : `Around ${chosen.timestamp}, the topic moved on before your sentence finished, leaving '${condLabel}' open.`
      : ko
        ? `${chosen.timestamp} 무렵 문장이 끝나기 전에 대화가 다음으로 넘어가면서 확인할 기준이 비었어요.`
        : `Around ${chosen.timestamp}, the topic moved on before your sentence finished, leaving a check unconfirmed.`;
  } else if (chosen.isMinimalResponse) {
    speakerRoleNote = ko
      ? "내가 짧게 답하고 넘어간 순간"
      : "A moment where you replied briefly and moved on";
    observation = condLabel
      ? ko
        ? `${chosen.timestamp} 무렵 짧은 답으로 넘어가면서 '${condLabel}' 조건이 말로 확인되지 않은 채 남았어요.`
        : `Around ${chosen.timestamp}, a brief reply closed the moment before '${condLabel}' was checked aloud.`
      : ko
        ? `${chosen.timestamp} 무렵 짧은 답으로 넘어가면서 서로 다른 시작 순서가 가려졌어요.`
        : `Around ${chosen.timestamp}, a brief reply closed the moment before checking the starting order.`;
  } else if (fastTopicShift) {
    speakerRoleNote = ko
      ? "내 말 직후 바로 다음 이야기로 넘어간 순간"
      : "Right before the conversation moved on";
    observation = condLabel
      ? ko
        ? `${chosen.timestamp} 무렵 바로 다음 말로 이어지며 '${condLabel}'에 대한 확인이 비어 있게 됐어요.`
        : `Right after ${chosen.timestamp}, the call moved on quickly without confirming '${condLabel}'.`
      : ko
        ? `${chosen.timestamp} 무렵 바로 다음 말로 이어지며 실행 순서 확인이 생략됐어요.`
        : `Right after ${chosen.timestamp}, the call moved on quickly without confirming the execution order.`;
  } else {
    speakerRoleNote = ko
      ? "이 안건에서 내가 직접 한 말"
      : "What you said during this topic";
    observation = condLabel
      ? ko
        ? `${chosen.timestamp} 무렵 내 말만으로는 '${condLabel}'을 먼저 챙길지 바로 시작할지가 비어 있어요.`
        : `From ${chosen.timestamp} alone, whether '${condLabel}' happens before starting was left implicit.`
      : ko
        ? `${chosen.timestamp} 무렵 내 말만으로는 먼저 확인할지 바로 시작할지 기준이 비어 있어요.`
        : `From ${chosen.timestamp} alone, whether to check first or start right away was left implicit.`;
  }

  const scrubbedQuote = clipExcerpt(
    scrubNonFocusSpeakers(chosen.text, allSpeakers, focusPerson, lang),
  );
  const scrubbedObs = scrubNonFocusSpeakers(
    observation,
    allSpeakers,
    focusPerson,
    lang,
  );
  const rawHighlight = extractQuoteTriggerPhrase(
    scrubbedQuote,
    condLabel,
    lang,
  );
  const verifiedHighlight =
    rawHighlight &&
    scrubbedQuote.includes(rawHighlight) &&
    !containsProbeTextLeak(rawHighlight)
      ? rawHighlight
      : undefined;

  return {
    turnId: chosen.id,
    timestamp: chosen.timestamp,
    quote: scrubbedQuote,
    ...(verifiedHighlight ? { quoteHighlight: verifiedHighlight } : {}),
    speakerRoleNote,
    observation: containsProbeTextLeak(scrubbedObs)
      ? ko
        ? `${chosen.timestamp} 무렵 확인 기준이 말로 맞춰지지 않은 채 다음 순서로 넘어갔어요.`
        : `Around ${chosen.timestamp}, the conversation moved forward before checking the condition aloud.`
      : scrubbedObs,
  };
}

function buildMicroHabitForRow(params: {
  presetId: string;
  row: DecisionLedgerRow;
  customProbe?: DynamicProbeRow;
  allSpeakers: string[];
  focusPerson: string;
  lang: "ko" | "en";
}): PersonalCalibrationCard["microHabit"] {
  const { presetId, row, customProbe, allSpeakers, focusPerson, lang } = params;
  const ko = lang === "ko";
  const presetTemplate =
    PRESET_PERSONAL_TEMPLATES[presetId]?.[row.topicId] ??
    PRESET_PERSONAL_TEMPLATES[presetId]?.[`topic-${row.order}`];

  const conditionRaw =
    customProbe?.missingCondition?.trim() ||
    row.openConditions[0]?.label?.trim() ||
    row.displayTitle?.trim() ||
    (ko ? "빠진 확인 기준" : "the open check");
  const condition = scrubNonFocusSpeakers(
    conditionRaw,
    allSpeakers,
    focusPerson,
    lang,
  );

  const customCue = customProbe?.microHabitCue?.trim() ?? "";
  const customPhrase = customProbe?.microHabitPhrase?.trim() ?? "";

  if (customCue && customPhrase) {
    const cleanCue = scrubNonFocusSpeakers(
      customCue,
      allSpeakers,
      focusPerson,
      lang,
    );
    const cleanPhrase = scrubNonFocusSpeakers(
      customPhrase,
      allSpeakers,
      focusPerson,
      lang,
    );
    if (!containsProbeTextLeak(cleanCue) && !containsProbeTextLeak(cleanPhrase)) {
      return {
        cue: cleanCue,
        defaultPhrase: cleanPhrase,
        whyItWorks: presetTemplate
          ? presetTemplate.whyItWorks[lang]
          : ko
            ? "상대 의견을 막지 않으면서 시작 전 기준만 또렷하게 남겨 줘요."
            : "Clarifies the starting check without shutting down the conversation.",
      };
    }
  }

  if (presetTemplate) {
    return {
      cue: presetTemplate.cue[lang],
      defaultPhrase: presetTemplate.defaultPhrase[lang],
      whyItWorks: presetTemplate.whyItWorks[lang],
    };
  }

  const cleanCond = condition.replace(/\s*확인$/, "").trim() || condition;
  return {
    cue: ko
      ? "이 안건을 닫고 다음 이야기로 넘어가기 직전에"
      : "Right before closing this topic and moving on",
    defaultPhrase: ko
      ? `넘어가기 전에, '${cleanCond}' 부분을 먼저 확인할지 한 번만 맞춰 볼까요?`
      : `Before we move on, should we check '${cleanCond}' first?`,
    whyItWorks: ko
      ? "누구를 탓하지 않고 회의록의 빈 조건과 순서만 짧게 확인하게 해 줘요."
      : "Checks the missing condition and action order without blaming anyone.",
  };
}

function normalizeExpectation(
  raw: RoomExpectation | undefined,
): RoomExpectation | null {
  if (!raw) return null;
  const belief: RoomBelief =
    raw.belief === "same" || raw.belief === "different" || raw.belief === "unsure"
      ? raw.belief
      : "unsure";
  const timing: RoomExpectation["timing"] =
    raw.timing === "before-mirror" ? "before-mirror" : "after-mirror";
  const confidence: ConfidenceLevel =
    belief === "unsure"
      ? 50
      : raw.confidence === 90 || raw.confidence === 75 || raw.confidence === 50
        ? raw.confidence
        : 50;
  return { belief, confidence, timing };
}

function dedupeIndependentActivePeers(
  rawPeers: Array<{ speaker: string; stance: ConditionalActionStance }> | undefined,
  focusPerson: string,
): Array<{ speaker: string; stance: "proceed" | "gate" | "clarify" }> {
  if (!rawPeers || rawPeers.length === 0) return [];
  const bySpeaker = new Map<string, ConditionalActionStance>();
  for (const entry of rawPeers) {
    const key = entry.speaker.trim().toLowerCase();
    if (!key) continue;
    if (focusPerson.trim() && isSameSpeaker(entry.speaker, focusPerson)) continue;
    if (!isValidStance(entry.stance)) continue;
    bySpeaker.set(key, entry.stance);
  }
  const active: Array<{ speaker: string; stance: "proceed" | "gate" | "clarify" }> =
    [];
  for (const [speaker, stance] of bySpeaker.entries()) {
    if (isActiveStance(stance)) {
      active.push({ speaker, stance });
    }
  }
  return active;
}

function stancesClash(
  a: "proceed" | "gate" | "clarify",
  b: "proceed" | "gate" | "clarify",
): boolean {
  return (
    (a === "proceed" && (b === "gate" || b === "clarify")) ||
    (b === "proceed" && (a === "gate" || a === "clarify"))
  );
}

export function buildPersonalMirrorReport(args: {
  presetId: string;
  parsedTranscript: ParsedTranscript;
  focusPerson: string;
  decisionLedger: DecisionLedgerRow[];
  conditionalProbes: Record<string, ConditionalActionStance>;
  myTopicActionsByRow?: Record<
    string,
    { label: string; polarity: "proceed" | "gate" | "defer" | "unsure" }
  >;
  roomExpectations: Record<string, RoomExpectation>;
  rowCompatibilities: Record<string, ExecutionCompatibilityResult>;
  rowCollisions?: Record<string, RowCollisionResult>;
  peerStancesByRow?: Record<
    string,
    Array<{ speaker: string; stance: ConditionalActionStance }>
  >;
  probesByRow?: Record<string, TopicConditionalProbe>;
  customProbesByRow?: Record<string, DynamicProbeRow>;
  protectSpeakerNames?: boolean;
  lang: "ko" | "en";
}): PersonalCalibrationCard[] {
  const {
    presetId,
    parsedTranscript,
    focusPerson,
    decisionLedger,
    conditionalProbes,
    myTopicActionsByRow,
    roomExpectations,
    rowCompatibilities,
    rowCollisions,
    peerStancesByRow,
    probesByRow,
    customProbesByRow,
    lang,
  } = args;
  const ko = lang === "ko";

  const allSpeakers =
    parsedTranscript.speakers.length > 0
      ? parsedTranscript.speakers.map((s) => s.name)
      : Array.from(new Set(parsedTranscript.turns.map((t) => t.speaker)));
  const meetingSpeakerCount = countUniqueMeetingSpeakers(parsedTranscript);
  const resolvedPresetId =
    presetId && PRESET_PERSONAL_TEMPLATES[presetId]
      ? presetId
      : matchExactPresetId(parsedTranscript.turns) ?? "custom";
  const topics = extractNeutralTopics({
    presetId: resolvedPresetId,
    parsedTranscript,
    lang,
  });

  return decisionLedger.map((row) => {
    const rawMyStance = conditionalProbes[row.id];
    const myStance: ConditionalActionStance | null = isValidStance(rawMyStance)
      ? rawMyStance
      : null;
    const myActiveStance = isActiveStance(myStance) ? myStance : null;
    const step2Action = myTopicActionsByRow?.[row.id];
    const hasUnsureOwnAction = step2Action?.polarity === "unsure";
    const calibrationMyStance: "proceed" | "gate" | "clarify" | null =
      step2Action !== undefined
        ? step2Action.polarity === "proceed"
          ? "proceed"
          : step2Action.polarity === "gate"
            ? "gate"
            : step2Action.polarity === "defer"
              ? "clarify"
              : null
        : myActiveStance;
    const myExpectation = normalizeExpectation(roomExpectations[row.id]);
    const compat = rowCompatibilities[row.id];
    const compatStatus: string = compat?.status ?? "insufficient-data";
    const collision = rowCollisions?.[row.id];
    const customProbe = customProbesByRow?.[row.id];
    const probe = probesByRow?.[row.id];

    const activePeersFromMap = dedupeIndependentActivePeers(
      peerStancesByRow?.[row.id],
      focusPerson,
    );
    const hasPeerMap = peerStancesByRow !== undefined;
    const activePeerCountFallback =
      !hasPeerMap && compat?.source === "observed-team"
        ? Math.max(0, compat.observedCount - (myActiveStance ? 1 : 0))
        : 0;
    const hasEnoughIndependentPeers = hasPeerMap
      ? activePeersFromMap.length >= 2
      : activePeerCountFallback >= 2;

    const hasTranscriptGap = Boolean(
      collision &&
        ((collision.kind !== "aligned" && collision.kind !== "memory-fill") ||
          row.openConditions.length > 0),
    );

    // Small-group disclosure suppression:
    // Never classify as observed-team in <=2-speaker meetings or with <2 active peers.
    let basis: ComparisonBasis;
    if (meetingSpeakerCount > 2 && hasEnoughIndependentPeers) {
      basis = "observed-team";
    } else if (
      compat?.source === "sample-simulation" &&
      compat.observedCount >= 2
    ) {
      basis = "sample-simulation";
    } else if (hasTranscriptGap) {
      basis = "transcript";
    } else {
      basis = "none";
    }

    let teamState: PersonalCalibrationCard["teamState"] = "unknown";
    if (basis === "observed-team") {
      if (hasPeerMap) {
        const peerSet = new Set(activePeersFromMap.map((p) => p.stance));
        const peersProceedGateClash =
          peerSet.has("proceed") &&
          (peerSet.has("gate") || peerSet.has("clarify"));
        const differsFromMe = calibrationMyStance
          ? activePeersFromMap.some((p) =>
              stancesClash(p.stance, calibrationMyStance),
            )
          : false;
        if (differsFromMe || peersProceedGateClash) {
          teamState = "split";
        } else {
          teamState = "aligned";
        }
      } else if (compatStatus === "incompatible") {
        teamState = "split";
      } else if (compatStatus === "compatible") {
        teamState = "aligned";
      } else {
        teamState = "unknown";
      }
    } else if (basis === "sample-simulation") {
      if (compatStatus === "incompatible") {
        teamState = "split";
      } else if (compatStatus === "compatible") {
        teamState = "aligned";
      } else {
        teamState = "unknown";
      }
    } else if (basis === "transcript") {
      const hasActiveCollision = Boolean(
        collision &&
          (collision.kind === "hidden-gap" ||
            collision.kind === "plan-split" ||
            collision.kind === "buried-concern" ||
            collision.kind === "confirmed-gap"),
      );
      teamState =
        hasActiveCollision || row.openConditions.length > 0 ? "split" : "unknown";
    } else {
      teamState = "unknown";
    }

    let outcome: CalibrationOutcome;
    if (!myExpectation) {
      outcome = "unpredicted";
    } else if (myExpectation.belief === "unsure") {
      outcome = "unsure";
    } else if (
      basis !== "observed-team" ||
      teamState === "unknown" ||
      hasUnsureOwnAction
    ) {
      outcome = "unobservable";
    } else if (myExpectation.belief === "same" && teamState === "split") {
      outcome = "blind-spot";
    } else if (myExpectation.belief === "same" && teamState === "aligned") {
      outcome = "calibrated-match";
    } else if (myExpectation.belief === "different" && teamState === "split") {
      outcome = "calibrated-split";
    } else {
      outcome = "over-cautious";
    }

    const isSuppressedSmallRoom =
      meetingSpeakerCount <= 2 &&
      (compat?.source === "observed-team" || activePeersFromMap.length > 0);

    let teamSplitSummary: string;
    if (basis === "observed-team") {
      teamSplitSummary =
        teamState === "split"
          ? ko
            ? "이름을 가린 팀원 답에서 바로 시작과 확인 우선이 갈렸어요."
            : "Anonymized independent answers split between starting now and checking first."
          : teamState === "aligned"
            ? ko
              ? "이름을 가린 팀원 답이 같은 방향으로 맞았어요."
              : "Anonymized independent answers lined up on the same first step."
            : ko
              ? "이름을 가린 팀원 답만으로는 시작 순서가 같은지 아직 가리기 어려워요."
              : "Anonymized teammate answers do not yet settle whether first steps line up.";
    } else if (basis === "sample-simulation") {
      teamSplitSummary =
        teamState === "split"
          ? ko
            ? "실제 팀원 답이 아닌 예시 미리보기에서는 시작 순서가 갈렸어요."
            : "In the sample preview (not real team answers), the first step split."
          : teamState === "aligned"
            ? ko
              ? "실제 팀원 답이 아닌 예시 미리보기에서는 시작 순서가 같았어요."
              : "In the sample preview (not real team answers), the first step lined up."
            : ko
              ? "실제 팀원 답이 아닌 예시 미리보기에서는 시작 순서를 아직 단정하기 어려워요."
              : "In the sample preview (not real team answers), the first step is not settled yet.";
    } else if (basis === "transcript") {
      teamSplitSummary = isSuppressedSmallRoom
        ? ko
          ? "참석자가 적은 회의라 개별 답은 가렸고, 대화에서 빠진 조건만 먼저 보여 드려요."
          : "In a small room, teammate answers stay hidden; this shows only the open gap in the transcript."
        : ko
          ? "팀원 답이 아직 모자라 대화에서 빠진 조건만 먼저 보여 드려요."
          : "Without enough teammate replies yet, this shows only the open condition in the transcript.";
    } else {
      teamSplitSummary = isSuppressedSmallRoom
        ? ko
          ? "참석자가 적은 회의라 개별 비교는 숨겨 두었어요."
          : "Individual comparison is hidden in small meetings to protect privacy."
        : ko
          ? "비교할 팀원 답이 아직 모자라요."
          : "There are not enough teammate answers to compare yet.";
    }

    let calibrationHeadline: string;
    let calibrationDetail: string;

    if (outcome === "unpredicted") {
      calibrationHeadline = ko
        ? "내 예상을 먼저 적어 보세요"
        : "Record your read first";
      calibrationDetail =
        basis === "observed-team"
          ? ko
            ? "비교를 보기 전에 다른 사람들도 같게 이해했을지 먼저 떠올려 보면 다음 회의에 더 잘 남아요."
            : "Guessing whether others picked the same first step before peeking makes calibration easier next time."
          : ko
            ? "아직 내 예상이 없어요. 먼저 고른 뒤 비교하면 어떤 조건을 놓치기 쉬운지 보기 좋아요."
            : "Add your read first to see which missing conditions tend to surprise you.";
    } else if (outcome === "unobservable") {
      if (hasUnsureOwnAction && basis === "observed-team") {
        calibrationHeadline = ko
          ? "내 첫 행동이 아직 정해지지 않아 비교하기 어려워요"
          : "Your first step was unsure, so we can't compare yet";
        calibrationDetail = ko
          ? "내 첫 행동을 '잘 모르겠어요'로 두면 팀원 답과 같은지 다른지 정확히 맞출 수 없어요."
          : "When your own first step is unsure, we cannot score whether teammates matched it.";
      } else if (basis === "sample-simulation") {
        calibrationHeadline = ko
          ? "아직 팀의 생각은 알 수 없어요"
          : "We can't see the team's read yet";
        calibrationDetail =
          teamState === "split"
            ? ko
              ? "예시 미리보기에서는 시작 순서가 갈렸어요. 실제 팀원 답이 모이면 내 예상과 비교할 수 있어요."
              : "In the sample preview, the first step split. Real teammate replies are needed to score your read."
            : ko
              ? "예시 미리보기에서는 같은 방향으로 맞았어요. 실제 팀원 답이 모이면 내 예상과 비교할 수 있어요."
              : "In the sample preview, the first step lined up. Real teammate replies are needed to score your read.";
      } else if (basis === "transcript") {
        calibrationHeadline = ko
          ? "아직 팀의 생각은 알 수 없어요"
          : "We can't see the team's read yet";
        calibrationDetail = isSuppressedSmallRoom
          ? ko
            ? "참석자가 적은 회의라 팀 비교는 숨겼고, 대화에서 빠진 조건만 연습용으로 보여 드려요."
            : "Team comparison stays hidden in a small room; only the transcript's open condition is shown for practice."
          : ko
            ? "팀원 답이 아직 모자라 대화에서 빠진 조건만 먼저 보여 드려요. 실제 팀원 답이 모이면 내 예상과 비교할 수 있어요."
            : "Without enough teammate replies yet, only the open condition from the transcript is shown for practice.";
      } else {
        calibrationHeadline = ko
          ? "아직 팀의 생각은 알 수 없어요"
          : "We can't see the team's read yet";
        calibrationDetail = isSuppressedSmallRoom
          ? ko
            ? "적은 인원의 회의에서는 상대가 누구인지 바로 드러나지 않도록 팀 비교 결과를 숨겼어요."
            : "To avoid revealing who answered in a small room, the comparison stays hidden."
          : ko
            ? "역할 밖 답을 빼고도 팀원 답이 더 모여야 내 예상과 실제가 맞았는지 볼 수 있어요."
            : "More teammate answers (outside out-of-scope picks) are needed before comparing against your read.";
      }
    } else if (outcome === "unsure") {
      calibrationHeadline = ko ? "모르겠다고 했어요" : "You said you weren't sure";
      calibrationDetail =
        basis === "observed-team"
          ? teamState === "split"
            ? ko
              ? "확신하지 못했던 대로, 실제 팀원 답에서도 시작 순서가 갈렸어요."
              : "Just as it felt uncertain, teammate answers actually split on the first step."
            : ko
              ? "확신하지 못했던 안건인데, 실제 팀원 답에서는 같은 방향으로 맞았어요."
              : "Even though it felt uncertain, teammate answers lined up here."
          : basis === "sample-simulation"
            ? ko
              ? "예시 미리보기 기준 결과예요. 실제 팀원 답이 모이면 다시 비교할 수 있어요."
              : "This reflects the sample preview. Real teammate replies will let you calibrate directly."
            : ko
              ? "대화에서 빠진 조건이 보여요. 다음 회의에서 짧게 물어보면 확인이 쉬워져요."
              : "The transcript still leaves an open condition worth checking aloud next time.";
    } else if (outcome === "blind-spot") {
      calibrationHeadline = ko ? "예상과 달랐어요" : "Different from my read";
      calibrationDetail = ko
        ? "다들 같은 일을 먼저 할 거라고 예상했지만, 실제 팀원 답에서는 순서가 갈렸어요. 다음엔 닫기 전에 한 줄만 먼저 물어보세요."
        : "You expected everyone to start the same way, yet teammate replies split. Try asking one quick check before closing next time.";
    } else if (outcome === "calibrated-split") {
      calibrationHeadline = ko ? "예상대로였어요" : "As you expected";
      calibrationDetail = ko
        ? "서로 다를 수 있다고 본 예상이 실제 팀원 답과 맞았어요. 다음엔 그 느낌을 회의 안에서 먼저 꺼내 보세요."
        : "Your sense that views might differ matched teammate replies. Try raising that check before the meeting closes.";
    } else if (outcome === "calibrated-match") {
      calibrationHeadline = ko ? "예상대로였어요" : "As you expected";
      calibrationDetail = ko
        ? "같을 거라 본 예상대로 실제 팀원 답에서도 같은 시작 순서가 나왔어요."
        : "Just as you read, teammate replies lined up on the same first step.";
    } else {
      // over-cautious
      calibrationHeadline = ko
        ? "생각보다 잘 맞았어요"
        : "More aligned than I thought";
      calibrationDetail = ko
        ? "다를 수도 있다고 조심스럽게 봤지만, 실제 팀원 답은 같은 방향으로 맞았어요."
        : "You expected a split, yet teammate replies actually lined up on the same first step.";
    }

    const safeRecordedLine = scrubNonFocusSpeakers(
      customProbe?.recordedLine?.trim() || row.recordedAs,
      allSpeakers,
      focusPerson,
      lang,
    );

    const missedMoment = buildMissedMomentForRow({
      parsedTranscript,
      topics,
      row,
      collision,
      customProbe,
      focusPerson,
      allSpeakers,
      lang,
    });

    const microHabit = buildMicroHabitForRow({
      presetId: resolvedPresetId,
      row,
      customProbe,
      allSpeakers,
      focusPerson,
      lang,
    });

    const resolvedMyActionLabel = step2Action?.label?.trim()
      ? scrubNonFocusSpeakers(
          step2Action.label.trim(),
          allSpeakers,
          focusPerson,
          lang,
        )
      : pickActionLabel(myStance, probe, customProbe, lang);

    const shortTeamStateLabel =
      teamState === "split"
        ? ko
          ? "시작 순서 갈림"
          : "First steps split"
        : teamState === "aligned"
          ? ko
            ? "시작 순서 같음"
            : "First steps aligned"
          : ko
            ? "아직 알 수 없음"
            : "Not enough answers";

    const quoteHighlight =
      missedMoment?.quoteHighlight &&
      missedMoment.quote.includes(missedMoment.quoteHighlight)
        ? missedMoment.quoteHighlight
        : undefined;

    return {
      rowId: row.id,
      topicId: row.topicId,
      order: row.order,
      recordedLine: safeRecordedLine,
      outcome,
      basis,
      teamState,
      shortTeamStateLabel,
      myActionLabel: resolvedMyActionLabel,
      myExpectation,
      teamSplitSummary: scrubNonFocusSpeakers(
        teamSplitSummary,
        allSpeakers,
        focusPerson,
        lang,
      ),
      calibrationHeadline: scrubNonFocusSpeakers(
        calibrationHeadline,
        allSpeakers,
        focusPerson,
        lang,
      ),
      calibrationDetail: scrubNonFocusSpeakers(
        calibrationDetail,
        allSpeakers,
        focusPerson,
        lang,
      ),
      ...(quoteHighlight ? { quoteHighlight } : {}),
      missedMoment,
      microHabit,
    };
  });
}

export function buildGroupFramingView(args: {
  mode: GroupFramingMode;
  row: DecisionLedgerRow;
  compatibility: ExecutionCompatibilityResult;
  peerStances: Array<{ speaker: string; stance: ConditionalActionStance }>;
  myStance: ConditionalActionStance | null;
  focusPerson: string;
  lang: "ko" | "en";
}): GroupFramingView {
  const { mode, row, compatibility, peerStances, myStance, focusPerson, lang } =
    args;
  const ko = lang === "ko";
  const compatStatus: string = compatibility.status;
  const missingCondition =
    row.openConditions[0]?.label?.trim() ||
    row.displayTitle?.trim() ||
    (ko ? "시작 전 확인 기준" : "pre-check condition");

  if (mode === "artifact") {
    let headline: string;
    let body: string;
    let promptQuestion: string;

    if (compatStatus === "incompatible") {
      headline = ko
        ? "회의록 한 줄에 시작 순서가 비어 있어 행동이 갈려요"
        : "One line in the notes leaves the starting order open";
      body = ko
        ? `누가 맞고 틀린 문제가 아니라, '${missingCondition}'을 먼저 확인할지 바로 시작할지가 문장에 빠져 있어요.`
        : `This is not about who is right — the line omits whether '${missingCondition}' happens before starting.`;
      promptQuestion = ko
        ? `'${missingCondition}' 확인을 끝낸 뒤 시작하는 걸로 한 줄만 덧붙여 둘까요?`
        : `Should we add one line saying we confirm '${missingCondition}' before starting?`;
    } else if (compatStatus === "draft-mismatch") {
      headline = ko
        ? "고친 회의록 문장과 실행 선택이 아직 어긋나요"
        : "The edited note and planned first step do not match yet";
      body = ko
        ? `문장에 적은 조건과 실제 시작 순서가 달라요. '${missingCondition}'의 순서를 다시 맞춰 주세요.`
        : `The condition written in the notes conflicts with the chosen first step around '${missingCondition}'.`;
      promptQuestion = ko
        ? "회의록의 조건과 실제 움직일 순서 중 어느 쪽을 맞출지 정해 볼까요?"
        : "Should we adjust the note condition or the first step so they match?";
    } else if (compatStatus === "deadlock-risk") {
      headline = ko
        ? "모두 먼저 물어보기만 선택해 시작할 사람이 비어 있어요"
        : "Everyone chose to ask first, leaving no clear starter";
      body = ko
        ? `'${missingCondition}'을 확인할 사람과 시점을 정하지 않으면 다들 기다리기만 하게 돼요.`
        : `Without naming who checks '${missingCondition}' and when, everyone may end up waiting.`;
      promptQuestion = ko
        ? `'${missingCondition}' 확인을 누가 언제까지 마치고 알려 줄지 적어 둘까요?`
        : `Who should check '${missingCondition}' and share the result so the step can start?`;
    } else if (compatStatus === "compatible") {
      headline = ko
        ? "적어 둔 조건과 실행 순서가 서로 잘 맞아요"
        : "The written condition and first step line up";
      body =
        compatibility.source === "sample-simulation"
          ? ko
            ? "예시 기준으로는 순서가 맞아요. 실제 팀에서도 같은 순서인지 확인해 두면 더 안전해요."
            : "Order lines up in the sample preview. Real team confirmation keeps it solid."
          : ko
            ? "회의록의 조건을 바탕으로 시작 순서가 한 방향으로 맞았어요."
            : "The written condition keeps the first step aligned in one direction.";
      promptQuestion = ko
        ? "이 조건 그대로 공유해도 괜찮을지 한 번만 더 확인해 볼까요?"
        : "Is this wording ready to share with the team as-is?";
    } else {
      headline = ko
        ? `'${missingCondition}' 기준이 회의록에 아직 비어 있어요`
        : `'${missingCondition}' is still missing from the notes`;
      body = ko
        ? "응답이 더 모이기 전에도, 회의록 문장에 빠진 확인 기준을 먼저 적어 두면 오해를 줄일 수 있어요."
        : "Even before more replies arrive, adding the missing condition helps prevent split starts.";
      promptQuestion = ko
        ? `'${missingCondition}'을 시작 전에 확인할지 바로 진행할지 한 줄 적어 볼까요?`
        : `Can we note whether '${missingCondition}' comes before or after starting?`;
    }

    return {
      mode: "artifact",
      badge: ko ? "회의록 기준" : "Note framing",
      headline,
      body,
      promptQuestion,
    };
  }

  if (mode === "anon") {
    const uniqueStances: ConditionalActionStance[] = [];
    const seen = new Set<ConditionalActionStance>();
    const addStance = (s: ConditionalActionStance | null | undefined) => {
      if (!isValidStance(s) || seen.has(s)) return;
      seen.add(s);
      uniqueStances.push(s);
    };
    addStance(myStance);
    for (const entry of peerStances) {
      addStance(entry.stance);
    }

    const activeUnique = uniqueStances.filter(isActiveStance);
    const hasOutOfScope = uniqueStances.includes("out-of-scope");
    const activeLabels = ko
      ? ["한쪽 생각", "다른 생각", "또 다른 생각"]
      : ["One read", "Another read", "A third read"];

    const entries: Array<{ label: string; stanceLabel: string }> =
      activeUnique.map((stance, idx) => ({
        label: activeLabels[idx] ?? (ko ? "다른 생각" : "Another read"),
        stanceLabel: formatStanceLabel(stance, lang),
      }));
    if (hasOutOfScope) {
      entries.push({
        label: ko ? "역할 밖" : "Outside role",
        stanceLabel: formatStanceLabel("out-of-scope", lang),
      });
    }

    const headline =
      compatStatus === "incompatible"
        ? ko
          ? "이름을 가린 채 보니 실행 순서가 갈렸어요"
          : "With names hidden, first-step choices split"
        : compatStatus === "compatible"
          ? ko
            ? "이름을 가린 채 보니 실행 순서가 맞았어요"
            : "With names hidden, first-step choices lined up"
          : compatStatus === "draft-mismatch"
            ? ko
              ? "고친 문장과 선택된 행동이 서로 달라요"
              : "The edited note and chosen actions differ"
            : compatStatus === "deadlock-risk"
              ? ko
                ? "먼저 물어보려는 선택만 모여 멈출 수 있어요"
                : "Choices cluster on asking first, risking a stall"
              : ko
                ? "비교하기엔 아직 독립 응답이 더 필요해요"
                : "More independent answers are needed to compare";

    const body = ko
      ? "누가 골랐는지와 몇 명인지는 숨기고, 나온 행동 선택의 종류만 모아 보여드려요."
      : "Names and counts stay hidden — only the distinct action choices are shown.";
    const promptQuestion = ko
      ? `'${missingCondition}'을 먼저 확인할지 바로 시작할지 함께 한 방향으로 맞춰 볼까요?`
      : `How should we line up on whether '${missingCondition}' comes before starting?`;

    return {
      mode: "anon",
      badge: ko ? "익명 비교" : "Anonymous split",
      headline,
      body,
      promptQuestion,
      entries: entries.length > 0 ? entries : undefined,
    };
  }

  // mode === "raw" (research baseline only — speaker-attributed EMNLP baseline)
  const rawEntries: Array<{ label: string; stanceLabel: string }> = [];
  const seenSpeakers = new Set<string>();
  const pushSpeaker = (speaker: string, stance: ConditionalActionStance | null) => {
    const label = speaker.trim() || (ko ? "나" : "You");
    const key = label.toLowerCase();
    if (seenSpeakers.has(key)) return;
    seenSpeakers.add(key);
    rawEntries.push({
      label,
      stanceLabel: formatStanceLabel(stance, lang),
    });
  };
  if (focusPerson.trim() || myStance) {
    pushSpeaker(focusPerson || (ko ? "나" : "You"), myStance);
  }
  for (const peer of peerStances) {
    pushSpeaker(peer.speaker, peer.stance);
  }

  const headline =
    compatStatus === "incompatible"
      ? ko
        ? "참석자별 시작 순서 선택이 서로 달라요"
        : "First-step choices differ across speakers"
      : compatStatus === "compatible"
        ? ko
          ? "참석자별 시작 순서 선택이 같았어요"
          : "First-step choices matched across speakers"
        : ko
          ? "참석자별 응답을 모아 보는 기준선 화면이에요"
          : "Speaker-attributed baseline view of chosen first steps";

  return {
    mode: "raw",
    badge: ko ? "화자별 비교 (연구용)" : "By speaker (research)",
    headline,
    body: ko
      ? "연구 비교를 위해 각 참석자가 고른 시작 행동을 그대로 나란히 보여드려요."
      : "Shown for research baseline comparison, listing each speaker's chosen first step.",
    promptQuestion: ko
      ? `'${missingCondition}'을 먼저 확인할지 바로 시작할지 대화를 열어 볼까요?`
      : `Could the group align on '${missingCondition}' before moving ahead?`,
    entries: rawEntries.length > 0 ? rawEntries : undefined,
  };
}

function pickGroundedTurnForProbe(
  chapterTurns: TranscriptTurn[],
  focusPerson: string,
): TranscriptTurn | null {
  if (chapterTurns.length === 0) return null;
  if (focusPerson.trim()) {
    const focusTurns = chapterTurns.filter((t) =>
      isSameSpeaker(t.speaker, focusPerson),
    );
    if (focusTurns.length === 0) return null;
    return (
      focusTurns.find(
        (t) =>
          t.isCutoffCandidate ||
          t.isMinimalResponse ||
          /(\.\.\.|…|—|-)\s*$/.test(t.text),
      ) ?? focusTurns[focusTurns.length - 1]
    );
  }
  return (
    chapterTurns.find(
      (t) =>
        t.isCutoffCandidate ||
        t.isMinimalResponse ||
        /(\.\.\.|…|—|-)\s*$/.test(t.text),
    ) ??
    chapterTurns[Math.floor(chapterTurns.length / 2)] ??
    chapterTurns[0]
  );
}

function inferMissingConditionFromTurns(
  chapterTurns: TranscriptTurn[],
  lang: "ko" | "en",
): string {
  const ko = lang === "ko";
  const joined = chapterTurns.map((t) => t.text).join(" ");
  if (/(일정|날짜|마감|기한|deadline|schedule|date|timing|tomorrow|week)/i.test(joined)) {
    return ko
      ? "시작 전 일정과 완료 기준 확인"
      : "Timing and pre-check deadline before starting";
  }
  if (/(담당|역할|맡|owner|who will|assign|handoff)/i.test(joined)) {
    return ko
      ? "담당 범위와 인계 시점 확인"
      : "Who owns the next step and handoff timing";
  }
  if (/(예산|비용|견적|budget|cost|quote|price)/i.test(joined)) {
    return ko
      ? "비용 범위와 확인 조건"
      : "Budget scope and confirmation rule";
  }
  if (/(조건|확인|점검|테스트|check|verify|test|confirm)/i.test(joined)) {
    return ko
      ? "실행 전 필수 확인 기준과 시점"
      : "Pre-execution check criteria and timing";
  }
  return ko
    ? "바로 시작할지 먼저 확인할지 순서 기준"
    : "Order between checking first and starting right away";
}

const GENERIC_TOPIC_LABEL_RE =
  /^(?:논의\s*구간|안건|결정|topic|discussion|decision)\s*#?\d+$/i;

export function buildDynamicProbeFallback(args: {
  transcript: string;
  actualMinutes?: string;
  focusPerson?: string;
  lang?: "ko" | "en";
  presetId?: string;
}): DynamicProbeResponse {
  const transcript = args.transcript ?? "";
  const actualMinutes = args.actualMinutes ?? "";
  const focusPerson = args.focusPerson?.trim() ?? "";
  const lang: "ko" | "en" = args.lang === "en" ? "en" : "ko";
  const ko = lang === "ko";

  if (!transcript.trim() && actualMinutes.trim()) {
    const notesRows = buildNotesOnlyDecisionLedger({ actualMinutes, lang });
    const rows: DynamicProbeRow[] = notesRows.slice(0, 6).map((ledgerRow) => {
      const recordedLine = clipExcerpt(ledgerRow.recordedAs, 160);
      const subjectLabel =
        ledgerRow.displayTitle?.trim() ||
        ledgerRow.topicTitle?.trim() ||
        clipExcerpt(recordedLine, 48);
      const hasOpen = ledgerRow.openConditions.length > 0;
      const missingCondition = hasOpen
        ? ledgerRow.openConditions[0].label
        : ko
          ? "추가 확인 없음"
          : "No open condition";
      const safePrompt =
        ledgerRow.defaultCheckQuestion?.trim() ||
        (hasOpen
          ? ko
            ? `'${subjectLabel}'에서 '${missingCondition}'이 아직 정해지지 않았어요. 지금 바로 움직여야 한다면 먼저 무엇을 하실래요?`
            : `For '${subjectLabel}', '${missingCondition}' is still open. What would you do first right now?`
          : ko
            ? "현재 문장에서 실행 순서나 시점이 갈릴 만한 모호한 표현은 찾지 못했어요."
            : "No execution timing or handoff ambiguity was flagged in this line.");
      const safeHabitPhrase =
        ledgerRow.defaultCheckQuestion?.trim() ||
        (ko
          ? "이 항목을 시작하기 전에 확인할 기준이나 시점을 먼저 맞춰 볼까요?"
          : "Before starting this item, should we align on timing and prerequisites first?");

      return {
        rowId: ledgerRow.id,
        topicTitle: subjectLabel,
        recordedLine,
        sourceKind: "actual-minutes",
        missingCondition,
        probePrompt: safePrompt,
        proceedLabel: ko
          ? "적힌 내용대로 바로 진행해요"
          : "Start right away as written",
        gateLabel: ko
          ? "빠진 기준을 먼저 확인하고 시작해요"
          : "Check the missing condition before starting",
        clarifyLabel: ko
          ? "관련 담당자에게 짧게 먼저 물어봐요"
          : "Ask the owner briefly first",
        outOfScopeLabel: ko
          ? "내 역할이 아니거나 잘 모르겠어요"
          : "Not my call or not sure",
        requiredStanceAfterFix: hasOpen ? "gate" : "proceed",
        missedMomentTurnId: null,
        missedMomentQuote: "",
        missedMomentTimestamp: "",
        microHabitCue: ko
          ? "회의록을 팀에 공유하기 전에"
          : "Before sharing the meeting notes with the team",
        microHabitPhrase: safeHabitPhrase,
      };
    });

    return {
      source: "fallback",
      probeVersion: PROBE_VERSION,
      inputHash: computeProbeInputHash(transcript, actualMinutes, lang),
      rows,
    };
  }

  const parsed = parseTranscript(transcript);
  const allSpeakers = parsed.speakers.map((s) => s.name);
  const exactPreset = matchExactPresetId(parsed.turns);
  const resolvedPresetId =
    args.presetId && PRESET_PERSONAL_TEMPLATES[args.presetId]
      ? args.presetId
      : exactPreset ?? "custom";

  const topics = extractNeutralTopics({
    presetId: resolvedPresetId,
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
  const primaryLedgerRows = buildDecisionLedger({
    presetId: resolvedPresetId,
    topics,
    parsedTranscript: parsed,
    analysis: null,
    rashomonPack: null,
    mirrorMode: "solo",
    focusPerson,
    prediction: emptyPred,
    topicFeels: {},
    nextActionPlan: "unset",
    nextActionNote: "",
    reflections: {},
    decisionResolutions: {},
    actualMinutes: actualMinutes.trim() ? actualMinutes : undefined,
    revealComparison: true,
    lang,
  });
  let ledgerRows = primaryLedgerRows;
  if (actualMinutes.trim() && topics.length > 0) {
    const coveredTopicIds = new Set(primaryLedgerRows.map((r) => r.topicId));
    const draftTopicRows = buildDecisionLedger({
      presetId: resolvedPresetId,
      topics,
      parsedTranscript: parsed,
      analysis: null,
      rashomonPack: null,
      mirrorMode: "solo",
      focusPerson,
      prediction: emptyPred,
      topicFeels: {},
      nextActionPlan: "unset",
      nextActionNote: "",
      reflections: {},
      decisionResolutions: {},
      revealComparison: true,
      lang,
    });
    const extraDraftRows = draftTopicRows.filter(
      (r) => !coveredTopicIds.has(r.topicId),
    );
    if (extraDraftRows.length > 0) {
      ledgerRows = [
        ...primaryLedgerRows,
        ...extraDraftRows.map((r, idx) => ({
          ...r,
          id: `decision-${primaryLedgerRows.length + idx + 1}`,
          order: primaryLedgerRows.length + idx + 1,
        })),
      ];
    }
  }
  const turnsById = new Map(parsed.turns.map((t) => [t.id, t]));
  const topicsById = new Map(topics.map((t) => [t.id, t]));

  const rows: DynamicProbeRow[] = ledgerRows
    .slice(0, Math.max(4, primaryLedgerRows.length))
    .map((ledgerRow) => {
    const topic = topicsById.get(ledgerRow.topicId);
    const presetSpec =
      PRESET_PERSONAL_TEMPLATES[resolvedPresetId]?.[ledgerRow.topicId] ??
      PRESET_PERSONAL_TEMPLATES[resolvedPresetId]?.[`topic-${ledgerRow.order}`];
    const chapterTurns = (topic?.turnIds ?? [])
      .map((id) => turnsById.get(id))
      .filter((t): t is TranscriptTurn => Boolean(t));

    // Only matched ledger rows get "actual-minutes"; unmatched rows stay "draft-extracted" with their own recordedAs
    const rowSourceKind: DynamicProbeRow["sourceKind"] =
      ledgerRow.recordedSource === "actual-minutes"
        ? "actual-minutes"
        : "draft-extracted";
    const rawDraftLine =
      ledgerRow.recordedAs?.trim() ||
      presetSpec?.recordedDraft[lang] ||
      clipExcerpt(
        chapterTurns[chapterTurns.length - 1]?.text ??
          (ko ? "대화에서 정리된 결정 사항" : "Decision noted in the discussion"),
        110,
      );
    const recordedLine =
      rowSourceKind === "actual-minutes"
        ? clipExcerpt(ledgerRow.recordedAs, 160)
        : scrubNonFocusSpeakers(
            clipExcerpt(rawDraftLine, 160),
            allSpeakers,
            focusPerson,
            lang,
          );

    const ledgerCondition = ledgerRow.openConditions[0]?.label?.trim() ?? "";
    const missingCondition =
      presetSpec && rowSourceKind !== "actual-minutes"
        ? presetSpec.missingCondition[lang]
        : ledgerCondition
          ? scrubNonFocusSpeakers(ledgerCondition, allSpeakers, focusPerson, lang)
          : presetSpec
            ? presetSpec.missingCondition[lang]
            : inferMissingConditionFromTurns(chapterTurns, lang);

    const rawDisplayTitle = ledgerRow.displayTitle?.trim() || ledgerRow.topicTitle?.trim() || "";
    const subjectLabel =
      rawDisplayTitle && !GENERIC_TOPIC_LABEL_RE.test(rawDisplayTitle)
        ? scrubNonFocusSpeakers(rawDisplayTitle, allSpeakers, focusPerson, lang)
        : clipExcerpt(recordedLine, 48);

    const groundedTurn = pickGroundedTurnForProbe(chapterTurns, focusPerson);
    const missedMomentTurnId = groundedTurn ? groundedTurn.id : null;
    const missedMomentQuote = groundedTurn
      ? clipExcerpt(
          scrubNonFocusSpeakers(groundedTurn.text, allSpeakers, focusPerson, lang),
          220,
        )
      : "";
    const missedMomentTimestamp = groundedTurn ? groundedTurn.timestamp : "";

    const usePresetCopy = Boolean(presetSpec && rowSourceKind !== "actual-minutes");

    return {
      rowId: ledgerRow.id,
      topicTitle: subjectLabel || ledgerRow.topicTitle,
      recordedLine,
      sourceKind: rowSourceKind,
      missingCondition,
      probePrompt: usePresetCopy
        ? presetSpec!.probePrompt[lang]
        : ko
          ? `'${subjectLabel}'에서 '${missingCondition}'이 아직 정해지지 않았어요. 지금 바로 움직여야 한다면 먼저 무엇을 하실래요?`
          : `For '${subjectLabel}', '${missingCondition}' is still open. What would you do first right now?`,
      proceedLabel: usePresetCopy
        ? presetSpec!.proceedLabel[lang]
        : ko
          ? "적힌 내용대로 바로 진행해요"
          : "Start right away as written",
      gateLabel: usePresetCopy
        ? presetSpec!.gateLabel[lang]
        : ko
          ? "빠진 기준을 먼저 확인하고 시작해요"
          : "Check the missing condition before starting",
      clarifyLabel: usePresetCopy
        ? presetSpec!.clarifyLabel[lang]
        : ko
          ? "관련 담당자에게 짧게 먼저 물어봐요"
          : "Ask the owner briefly first",
      outOfScopeLabel: usePresetCopy
        ? presetSpec!.outOfScopeLabel[lang]
        : ko
          ? "내 역할이 아니거나 잘 모르겠어요"
          : "Not my call or not sure",
      requiredStanceAfterFix: presetSpec?.requiredStanceAfterFix ?? "gate",
      missedMomentTurnId,
      missedMomentQuote,
      missedMomentTimestamp,
      microHabitCue: usePresetCopy
        ? presetSpec!.cue[lang]
        : ko
          ? "이 안건을 닫고 다음 이야기로 넘어가기 직전에"
          : "Right before closing this topic and moving on",
      microHabitPhrase: usePresetCopy
        ? presetSpec!.defaultPhrase[lang]
        : ko
          ? `넘어가기 전에, '${missingCondition.replace(/\s*확인$/, "").trim() || missingCondition}' 부분을 먼저 확인할지 한 번만 맞춰 볼까요?`
          : `Before we move on, should we check '${missingCondition}' first?`,
    };
  });

  return {
    source: "fallback",
    probeVersion: PROBE_VERSION,
    inputHash: computeProbeInputHash(transcript, actualMinutes, lang),
    rows,
  };
}
