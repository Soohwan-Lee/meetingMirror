import {
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  resolveEffectivePresetId,
  type DecisionLedgerRow,
  type ExecutionSlot,
  type ExecutionSlotKind,
  type MinutesExecutionAudit,
  type RowCollisionResult,
  type RowRepairEvaluation,
  type RowVerificationState,
  type VerificationStage,
} from "./ledger";
import { parseTranscript, type TranscriptTurn } from "./transcript";

export type LiveSlotCheck = {
  slotId: string;
  conditionId?: string;
  label: string;
  satisfied: boolean;
  matchedCue?: string;
  hint: string;
};

export type LiveRedlineEvaluation = {
  isEdited: boolean;
  draftText: string;
  checks: LiveSlotCheck[];
  closedCount: number;
  totalOpenCount: number;
  allClosed: boolean;
  hasAnyClosed: boolean;
  hasContradiction?: boolean;
  statusLabel: string;
  addedDeltaText: string;
};

export type TomorrowBeat = {
  time: string;
  actor: string;
  action: string;
  verbChip?: string;
  tone: "neutral" | "friction" | "resolved";
  quote?: string;
};

export type TomorrowTrackStep = {
  slot: 0 | 1 | 2;
  time: string;
  label: string;
  tone: "neutral" | "friction" | "resolved";
};

export type TomorrowTrackRail = {
  actor: string;
  steps: TomorrowTrackStep[];
};

export type TomorrowDependencyLink = {
  fromRail: number;
  fromSlot: 0 | 1 | 2;
  toRail: number;
  toSlot: 0 | 1 | 2;
  direction: "backward" | "forward";
  label: string;
};

export type TomorrowTrack = {
  clockLabels: [string, string, string];
  rails: TomorrowTrackRail[];
  dependencyLink: TomorrowDependencyLink;
};

export type TomorrowStoryboard = {
  mode: "split" | "repaired";
  summaryLine: string;
  savedLabel?: string;
  beats: TomorrowBeat[];
  verificationStage: VerificationStage;
  isHypothetical: boolean;
  sourceLabel: string;
  track: TomorrowTrack;
  coveredOpenCount?: number;
  totalOpenCount?: number;
  hasOrderConflict?: boolean;
};

export type RealityCheckOutcome =
  | "unset"
  | "prevented"
  | "split-happened"
  | "pending";

export type DriftItemStatus = "held" | "slipped" | "recurred" | "unobserved";

export type DecisionDriftItem = {
  id: string;
  rowId: string;
  rowOrder: number;
  conditionId: string;
  conditionLabel: string;
  wasRepairedInWeek1: boolean;
  status: DriftItemStatus;
  statusLabel: string;
  explanation: string;
  evidenceQuote?: {
    turnId: string;
    timestamp: string;
    speaker: string;
    excerpt: string;
  };
};

export type NextMeetingDriftReport = {
  source: "demo-week2" | "custom-followup";
  week2Title: string;
  heldCount: number;
  slippedCount: number;
  recurredCount: number;
  unobservedCount: number;
  observableCount: number;
  summaryLine: string;
  items: DecisionDriftItem[];
};

export type Week2DemoPreset = {
  presetId: string;
  title: string;
  subtitle: string;
  transcript: string;
};

export type SessionContinuityRecord = {
  id: string;
  presetId: string;
  title: string;
  savedAt: string;
  totalRows: number;
  openConditionCount: number;
  repairedCount: number;
  deferredToLaterCount: number;
  cutoffQuestionCount: number;
  realityPreventedCount: number;
  realitySplitCount: number;
  driftHeldCount: number;
  driftSlippedCount: number;
  driftRecurredCount: number;
  driftUnobservedCount?: number;
  repairedTrackedCount: number;
  repairedHeldOrPreventedCount: number;
  unrepairedTrackedCount: number;
  unrepairedSplitOrRecurredCount: number;
};

export type RecurringPatternItem = {
  id: string;
  label: string;
  frequencyLabel: string;
  ratio: number;
  detail: string;
  actionTip: string;
};

export type TeamBlindSpotMap = {
  source: "session" | "sample-series";
  meetingCount: number;
  meetingTitles: string[];
  patterns: RecurringPatternItem[];
  causalImpact: {
    repairedTracked: number;
    repairedHeldOrPrevented: number;
    unrepairedTracked: number;
    unrepairedSplitOrRecurred: number;
    headline: string;
    detail: string;
  };
};

type LocalizedText = { ko: string; en: string };

type PresetConditionRule = {
  ko: RegExp | RegExp[];
  en: RegExp | RegExp[];
  hint: LocalizedText;
};

const PRESET_CONDITION_RULES: Record<string, PresetConditionRule> = {
  "pilot-cond-1": {
    ko: [
      /(?:좌석|의자|마이크|음향|장비)[^,.]{0,18}(?:먼저\s*)?(?:점검|확인|테스트)/,
      /(?:좌석|의자|마이크|음향|장비)[^,.]{0,18}(?:먼저|\S+\s+전[에]?(?=\s|[,.]|$))|(?:먼저|\S+\s+전[에]?(?=\s|[,.]|$)|점검|확인|테스트)[^,.]{0,18}(?:좌석|의자|마이크|음향|장비)/,
    ],
    en: /(?:check|test|confirm|verify).{0,28}(?:chair|seat|mic|sound|audio|gear)|(?:chair|seat|mic|sound|audio|gear).{0,28}(?:before|first|check|test|confirm)/i,
    hint: {
      ko: "예: '안내 보내기 전에 좌석과 마이크를 먼저 확인'",
      en: "e.g., 'check chairs and mics before sending invites'",
    },
  },
  "pilot-cond-2": {
    ko: /(?:내일\s*오전|오전\s*(?:두|2)\s*시간|오전\s*점검|(?:30분|2시간|두\s*시간|1시간|한\s*시간)[^,.]{0,10}(?:점검|확인|만)|점검\s*시간|확인\s*시간)/,
    en: /(?:tomorrow\s+morning|two\s+hours?|2[\s-]*hours?|30[\s-]*min(?:ute)?|1[\s-]*hour|morning\s+check|check\s+slot)/i,
    hint: {
      ko: "예: '내일 오전 2시간 점검 후 발송', '30분만 빠르게 확인'",
      en: "e.g., '2-hour morning check', 'quick 30-min check'",
    },
  },
  "pilot-cond-3": {
    ko: /(?:초대장|초대\s*안내|안내문|공지|메시지|문자).{0,28}(?:주차|약도|출입구|입구|오시는\s*길|길\s*안내)|(?:주차|약도|출입구|입구|오시는\s*길|길\s*안내).{0,28}(?:첨부|포함|함께\s*(?:넣|보내|안내)|같이\s*(?:넣|보내|안내)|전날|리마인드|약도|문자|메시지)/,
    en: /(?:include|attach|add|send|share).{0,28}(?:parking|entrance|map|directions?)|(?:parking|entrance|map|directions?).{0,28}(?:in\s+the\s+invite|attached|included|day\s+before|reminder|together|map)/i,
    hint: {
      ko: "예: '초대장에 주차와 출입구 약도를 함께 첨부'",
      en: "e.g., 'include parking info and entrance map in the invite'",
    },
  },
  "pilot-cond-4": {
    ko: /(?:선착순|정원|인원|좌석\s*수?).{0,16}(?:\d+\s*(?:명|석|좌석|인)|제한|상한|마감|기준)|(?:\d+\s*(?:명|석|좌석)|정원).{0,16}(?:제한|상한|마감|선착순)|(?:첫날|중간).{0,16}(?:인원|신청|접수).{0,12}(?:확인|마감)/,
    en: /(?:cap|limit|max(?:imum)?|close\s+sign[\s-]?ups?).{0,20}(?:\d+\s*(?:guests?|seats?|people|spots?)|headcount|cap|limit)|(?:\d+\s*(?:guests?|seats?|people|spots?)).{0,12}(?:cap|limit|max|first[\s-]?come)|day[\s-]?one\s+(?:count|check)/i,
    hint: {
      ko: "예: '선착순 40석으로 제한', '첫날 신청 수 보고 마감'",
      en: "e.g., 'cap at 40 guests', 'review count after day one'",
    },
  },
  "pilot-cond-5": {
    ko: /(?:질문\s*시간|질문\s*받는|Q&A|큐앤에이|현장\s*질문|못\s*다\s*한\s*질문|채팅.{0,14}질문).{0,18}(?:확보|추가|모으|받|시간|10분|5분|배정|포함)|(?:10분|5분).{0,12}(?:질문|Q&A)/,
    en: /(?:q\s*&\s*a|question\s*(?:slot|time|thread)|floor\s+questions?|guest\s+questions?).{0,20}(?:add|include|reserve|10[\s-]*min|5[\s-]*min|gather|open|thread)|(?:10[\s-]*min|5[\s-]*min|chat\s+thread).{0,18}(?:q\s*&\s*a|questions?)/i,
    hint: {
      ko: "예: '당일 질문 시간 10분 확보', '채팅으로 질문 먼저 받기'",
      en: "e.g., 'add a 10-minute Q&A slot', 'gather floor questions in chat'",
    },
  },
  "critique-cond-1": {
    ko: /(?:짧은\s*문구|문구.{0,14}(?:줄이|축소|비교|다듬)|글\s*길이.{0,14}(?:줄이|제한|상한|기준)|(?:\d+|두|2)\s*줄\s*(?:이내|로|이하)|접기\s*(?:버튼|링크)|넘기기\s*버튼|바로\s*접)/,
    en: /(?:shorter\s+(?:copy|text|wording)|(?:shorten|trim|cut|reduce|limit).{0,20}(?:copy|text|guide|length|wording)|(?:collapse|hide|skip)\s+(?:link|button)|2[\s-]*line|two[\s-]*line|max(?:imum)?\s+length)/i,
    hint: {
      ko: "예: '짧은 문구 비교 후 반영', '접기 버튼 함께 배치'",
      en: "e.g., 'compare shorter wording first', 'add a collapse link'",
    },
  },
  "critique-cond-2": {
    ko: /(?:닫는\s*사람|바로\s*닫|닫기\s*(?:비율|반응|률)|이탈.{0,14}(?:늘|많|높)).{0,24}(?:미루|미룬|늦추|옮기|보류|중단|상품.{0,8}본\s*뒤|뒤로)|(?:상품.{0,8}(?:둘러)?본\s*뒤|둘러본\s*뒤|두\s*시점.{0,10}비교).{0,18}(?:미루|미룬|띄우|전환|옮기|비교|확인)/,
    en: /(?:delay|hold|move|postpone|pause|shift).{0,28}(?:clos(?:e|es|ing)|after\s+(?:one|1)\s+item|browse|drop[\s-]?off)|(?:clos(?:e|es|ing)|keeps?\s+closing).{0,28}(?:delay|hold|move|after\s+(?:one|1)\s+item|browse)|side[\s-]*by[\s-]*side\s+compar/i,
    hint: {
      ko: "예: '바로 닫는 사람이 많으면 상품 본 뒤로 미룬다'",
      en: "e.g., 'delay if visitors keep closing it'",
    },
  },
  "critique-cond-3": {
    ko: /(?:문구|이미지|초안).{0,22}(?:나눠|분담|역할|중간.{0,10}(?:함께|공동|확인|수정)|공동\s*수정|(?:오전|오후|\d+시|내일|금요일|목요일|수요일).{0,10}(?:공유|전달|넘기))|(?:중간\s*(?:시점|단계).{0,16}(?:함께|공동|수정|확인))/,
    en: /(?:split|divide).{0,24}(?:copy|wording|image|draft|flow|edit)|mid[\s-]*way.{0,18}(?:edit|review|pass|check)|(?:handoff|share\s+draft).{0,20}(?:by\s+|tomorrow|monday|tuesday|wednesday|thursday|friday|\d{1,2}(?::\d{2})?\s*(?:am|pm))/i,
    hint: {
      ko: "예: '문구·이미지 분담 확정', '중간에 함께 수정하는 시간 추가'",
      en: "e.g., 'split copy and image edits', 'add a mid-way shared edit pass'",
    },
  },
  "advisor-cond-1": {
    ko: /(?:퀴즈|준비).{0,20}(?:담당|분담|맡|선택|여유\s*있을\s*때|예약.{0,10}끝|보류)|(?:기존\s*(?:일정|순서|항목)|다른\s*순서).{0,16}(?:줄이|축소|빼|교체)|(?:숙소|식사).{0,16}(?:먼저|끝낸\s*뒤).{0,16}퀴즈/,
    en: /(?:quiz.{0,22}(?:owner|optional|runs?\s+prep|handles?|if\s+prep|after\s+booking|stays?\s+on\s+track)|(?:trim|cut|drop|shrink).{0,22}(?:existing|old|current|item|schedule)|lock\s+lodging.{0,20}quiz)/i,
    hint: {
      ko: "예: '기존 일정 하나 줄이고 퀴즈 분담 확정', '여유 있을 때 추가'",
      en: "e.g., 'trim one existing item and assign quiz owner'",
    },
  },
  "advisor-cond-2": {
    ko: /(?:시간[이]?\s*(?:모자라|부족하|넘치|밀리|초과하|오버)|늦어지|길어지).{0,24}(?:건너뛴|건너뛰|생략|빼|줄이|마무리)|(?:마지막\s*질문|선택\s*질문|필수\s*질문|우선순위|시간\s*상한|조당\s*\d+분|한\s*조당\s*\d+분).{0,18}(?:건너뛰|생략|구분|나누|고정|제한|상한)/,
    en: /(?:skip|drop|cut|trim).{0,24}(?:last\s+\d+|optional|question|if\s+(?:it\s+|discussion\s+)?runs?\s+(?:over|late)|time\s+runs?)|(?:time\s+limit|core\s+(?:vs\.?|and)\s+optional|rank(?:ed)?\s+questions?|priority\s+order|\d+[\s-]*min(?:ute)?\s+cap)/i,
    hint: {
      ko: "예: '시간이 모자라면 마지막 질문 2개는 건너뛴다'",
      en: "e.g., 'skip the last 2 questions if discussion runs over'",
    },
  },
  "advisor-cond-3": {
    ko: /(?:대체\s*공간|예비\s*공간|대체\s*장소|다른\s*강당|기존\s*(?:예약\s*)?공간).{0,20}(?:전환|병행|준비|사용|옮기|유지)|(?:기준일|마감일|답[이]?\s*없으면|지연되?면|늦어지?면|승인.{0,10}늦).{0,22}(?:대체|전환|기존|옮기|결정)/,
    en: /(?:backup\s+(?:room|space|hall|venue)|current\s+(?:booked\s+)?(?:room|space)|cutoff\s+date|deadline\s+date).{0,24}(?:switch|move|parallel|if\s+|approval|slips?|delay|ready)|(?:if\s+(?:hall|venue|approval)\s+(?:slips?|delays?|stalls?)).{0,28}(?:backup|switch|move|existing|current)/i,
    hint: {
      ko: "예: '금요일까지 답 없으면 대체 공간으로 전환'",
      en: "e.g., 'switch to a backup room if no reply by Friday'",
    },
  },
  "incident-cond-1": {
    ko: [
      /(?:박스|재고|수거\s*시간|택배\s*수거|창고)[^,.]{0,20}(?:먼저\s*)?(?:확인|점검)/,
      /(?:박스|재고|수거\s*시간|택배\s*수거|창고)[^,.]{0,20}(?:먼저|\S+\s+전[에]?(?=\s|[,.]|$)|함께|같이|당일|오늘\s*안[에]?)|(?:먼저|함께|같이|당일|공동)[^,.]{0,20}(?:박스|재고|수거|창고)/,
    ],
    en: /(?:check|verify|review|confirm).{0,28}(?:box|stock|pickup|courier|warehouse)|(?:box|stock|pickup|courier|warehouse).{0,28}(?:first|before|same[\s-]*day|joint|together|check)/i,
    hint: {
      ko: "예: '창고 박스 재고와 수거 시간을 먼저 확인'",
      en: "e.g., 'check box stock and pickup time first'",
    },
  },
  "incident-cond-2": {
    ko: /(?:이번\s*주.{0,16}(?:알림|미리\s*알림|공유|확인)|간단한?\s*(?:대량\s*주문\s*)?알림|미리\s*알림|매일.{0,14}(?:주문|대량|오후).{0,10}확인|일일\s*점검|임시\s*알림|채팅.{0,12}알림)/,
    en: /(?:this\s+week.{0,22}(?:alert|heads[\s-]?up|ping|notice|message)|(?:simple|lightweight|quick|interim)\s+(?:bulk[\s-]*order\s+)?(?:alert|heads[\s-]?up|ping)|daily\s+(?:afternoon\s+)?(?:order|bulk|check)|heads[\s-]?up\s+(?:message|alert|this\s+week))/i,
    hint: {
      ko: "예: '이번 주는 간단한 대량 주문 미리 알림 병행'",
      en: "e.g., 'add a quick bulk-order heads-up this week'",
    },
  },
  "incident-cond-3": {
    ko: /(?:박스|재고|수거|창고).{0,24}(?:별도|할\s*일|등록|추가|다음\s*주|예약|정기\s*점검|확인\s*일정|점검\s*예약)|(?:별도\s*(?:확인|할\s*일)|후속\s*(?:목록|할\s*일).{0,16}(?:창고|박스|수거|재고))/,
    en: /(?:follow[\s-]?up\s+(?:task|check|item|review).{0,28}(?:box|stock|pickup|warehouse)|(?:add|log|schedule|book).{0,28}(?:box|stock|pickup|warehouse)|(?:box|stock|pickup|warehouse).{0,24}(?:next\s+week|follow[\s-]?up|separate\s+task|check[\s-]?in))/,
    hint: {
      ko: "예: '다음 주 점검 첫 안건으로 창고 박스·수거 확인 예약'",
      en: "e.g., 'schedule a follow-up task to check box stock and pickup'",
    },
  },
};

const CUSTOM_KIND_RULES: Record<ExecutionSlotKind, PresetConditionRule> = {
  precondition: {
    ko: /(?:먼저|\S+\s+전[에]?(?=\s|[,.]|$)|확인\s*후|점검\s*후|승인\s*후|완료\s*후|전제|조건|대체|예비)/,
    en: /\b(?:before|first|after\s+checking|once\s+confirmed|verify\s+first|check\s+first|precondition|backup|if\s+not)\b/i,
    hint: {
      ko: "예: '시작 전에 ~부터 먼저 확인'",
      en: "e.g., 'check ... before starting'",
    },
  },
  criteria: {
    ko: /(?:\d+\s*(?:명|석|건|개|분|시간|일|%|줄)|기준|상한|제한|이내|이상|이하|초과|건너뛰|미루|전환|멈추|중단)/,
    en: /\b(?:\d+\s*(?:guests?|seats?|items?|min(?:utes?)?|hours?|days?|%|lines?)|cap|limit|threshold|max(?:imum)?|at\s+most|skip\s+if|delay\s+if|pause\s+if|switch\s+if)\b/i,
    hint: {
      ko: "예: '기준 숫자나 넘칠 때 멈추는 조건 추가'",
      en: "e.g., 'add a clear cap or fallback rule'",
    },
  },
  timing: {
    ko: /(?:오늘|내일|모레|이번\s*주|다음\s*주|월요일|화요일|수요일|목요일|금요일|오전|오후|\d+시|\d+분|\d+시간|\d+일|전날|직전|마감일|기준일|당일)/,
    en: /\b(?:today|tomorrow|this\s+week|next\s+week|monday|tuesday|wednesday|thursday|friday|morning|afternoon|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d+[\s-]*(?:min|minute|hour|day)s?|day\s+before|cutoff|deadline|by\s+end\s+of)\b/i,
    hint: {
      ko: "예: '내일 오전 10시', '금요일까지', '발송 직전 30분'",
      en: "e.g., 'tomorrow morning', 'by Friday', '30 minutes before'",
    },
  },
  owner: {
    ko: /(?:담당|분담|맡아|맡기|맡는|챙기|주관|확인자|검토자|직접\s*확인|역할\s*나누)/,
    en: /\b(?:owner|owned\s+by|assigned\s+to|responsible|split\s+(?:between|work)|handles?|leads?\s+the|reviews?\s+by|checks?\s+by)\b/i,
    hint: {
      ko: "예: '누가 맡을지 역할·담당 한 줄 추가'",
      en: "e.g., 'name who owns the check or edit'",
    },
  },
  scope: {
    ko: /(?:포함|제외|빼고|줄이|제한|범위|핵심|필수|선택|첨부|별도|추가|함께\s*넣|같이\s*넣)/,
    en: /\b(?:include|exclude|trim|drop|skip|only|core|optional|attach|separate|scope|limit\s+to|keep\s+only)\b/i,
    hint: {
      ko: "예: '포함할 항목과 줄일 항목을 구분'",
      en: "e.g., 'state what is included vs trimmed'",
    },
  },
  what: {
    ko: /(?:확인|점검|제한|확보|결정|수정|공유|분담|추가|정리)/,
    en: /\b(?:check|confirm|verify|limit|cap|share|assign|add|trim|update|decide)\b/i,
    hint: {
      ko: "예: '무엇을 어떤 기준으로 실행할지 한 줄 보완'",
      en: "e.g., 'add one concrete action clause'",
    },
  },
};

const QUICK_REWRITES: Record<string, Record<string, LocalizedText>> = {
  "pilot-direction": {
    "topic-1": {
      ko: "사내 라운지로 정하되, 초대 안내를 보내기 전 내일 오전 2시간 동안 좌석과 마이크를 먼저 확인한다.",
      en: "Hold it in the office lounge, and check chairs and mics during a 2-hour tomorrow morning slot before sending invites.",
    },
    "topic-2": {
      ko: "사내 라운지로 유지하고, 초대장에 주차 안내와 건물 출입구 약도를 함께 첨부해 발송한다.",
      en: "Keep the office lounge, and include parking info and an entrance map in the invite.",
    },
    "topic-3": {
      ko: "입장 후 체험 부스로 안내하되, 신청 열기 전 선착순 40석으로 제한하고 당일 질문 시간 10분을 확보한다.",
      en: "Send guests to the demo booths, cap sign-ups at 40 seats, and add a 10-minute Q&A slot.",
    },
  },
  "design-critique": {
    "topic-1": {
      ko: "상단 3단계 안내는 넣되, 짧은 문구 비교 후 2줄 이내로 줄이고 접기 버튼을 함께 배치한다.",
      en: "Keep the 3-step guide, compare shorter wording first to stay within 2 lines, and add a collapse link.",
    },
    "topic-2": {
      ko: "쿠폰 팝업을 첫 화면에 띄우되, 바로 닫는 사람이 많으면 상품 둘러본 뒤로 미룬다.",
      en: "Show the coupon pop-up on load, and delay it until after one item if visitors keep closing it.",
    },
    "topic-3": {
      ko: "초안 흐름과 최종 문구·이미지 수정을 나눠 맡고, 게시 전 중간에 함께 수정하는 시간을 잡는다.",
      en: "Split overall flow drafting from copy and image edits, and add a mid-way shared edit pass before publishing.",
    },
  },
  "advisor-scope": {
    "topic-1": {
      ko: "저녁 팀 퀴즈를 추가하되, 숙소·식사 예약 뒤 기존 일정 하나를 줄이고 퀴즈 준비 담당을 정한다.",
      en: "Add the evening quiz, trim one existing item, and assign a clear quiz owner after locking lodging and meals.",
    },
    "topic-2": {
      ko: "조별 토론 질문을 유지하되, 시간이 모자라면 마지막 질문 2개는 건너뛰고 금요일에 초안을 공유한다.",
      en: "Keep the discussion questions, skip the last 2 questions if discussion runs over, and share the draft Friday.",
    },
    "topic-3": {
      ko: "강당 담당 사무실에 오늘 전화하되, 금요일까지 승인 답이 없으면 기존 예약 공간이나 대체 공간으로 전환한다.",
      en: "Call the venue office today, and switch to a backup room if approval slips past Friday.",
    },
  },
  "incident-retro": {
    "topic-1": {
      ko: "주문 마감 변경 전에 창고 박스 재고와 택배 수거 시간을 먼저 확인하고 시간 기록을 문서에 남긴다.",
      en: "Check box stock and courier pickup time first before moving up the order cutoff, and attach timestamps to notes.",
    },
    "topic-2": {
      ko: "오늘 마감 변경 안내를 올리고, 이번 주는 간단한 대량 주문 미리 알림을 채팅으로 병행한다.",
      en: "Post the earlier cutoff notice today, and add a simple bulk-order heads-up alert this week.",
    },
    "topic-3": {
      ko: "바뀐 마감 안내를 공유하고, 다음 주 정기 점검 첫 안건으로 창고 박스 재고·수거 확인을 예약한다.",
      en: "Share the updated notice, and schedule a follow-up task next week to check box stock and pickup time.",
    },
  },
};

function normalizeDraft(text: string): string {
  return text
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[.。!！]+$/g, "")
    .trim()
    .toLowerCase();
}

function sanitizeSingleLine(text: string): string {
  return text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function extractAddedSegment(draftText: string, recordedAs: string): string {
  const cleanDraft = sanitizeSingleLine(draftText);
  const cleanRec = sanitizeSingleLine(recordedAs).replace(/[.。]+$/g, "");
  if (!cleanRec) return cleanDraft;

  const draftLower = cleanDraft.toLowerCase();
  const recLower = cleanRec.toLowerCase();
  const idx = draftLower.indexOf(recLower);
  if (idx >= 0) {
    const before = cleanDraft.slice(0, idx).trim();
    const after = cleanDraft.slice(idx + cleanRec.length).trim();
    const combined = [before, after]
      .filter(Boolean)
      .join(" ")
      .replace(/^[,;:·\-–—.]+/, "")
      .trim();
    if (combined.length >= 2) return combined;
  }

  return cleanDraft;
}

function inferSlotKindFromCondition(
  conditionId: string,
  label: string,
): ExecutionSlotKind {
  if (conditionId.endsWith("-schedule")) return "timing";
  if (conditionId.endsWith("-owner")) return "owner";
  if (conditionId.endsWith("-scope")) return "scope";
  if (conditionId.endsWith("-validation")) return "criteria";
  if (conditionId.endsWith("-cutoff")) return "scope";
  if (/시점|시간|일정|마감|when|timing|date|slot/i.test(label)) return "timing";
  if (/담당|역할|owner|who/i.test(label)) return "owner";
  if (/범위|안내|질문|scope|question|directions/i.test(label)) return "scope";
  if (/기준|제한|상한|cap|limit|rule|threshold/i.test(label)) return "criteria";
  return "precondition";
}

function getEffectiveOpenSlots(
  row: DecisionLedgerRow,
  slots?: ExecutionSlot[],
): ExecutionSlot[] {
  if (slots && slots.length > 0) {
    const unsettled = slots.filter((s) => s.state === "raised-unsettled");
    if (unsettled.length > 0) return unsettled;
    // If slots were already upgraded to "stated" by a prior rewrite, preserve traceable condition slots
    const traceable = slots.filter((s) => Boolean(s.conditionId));
    if (traceable.length > 0) return traceable;
  }
  return row.openConditions.map((cond) => ({
    id: `slot-${cond.id}`,
    kind: inferSlotKindFromCondition(cond.id, cond.label),
    state: "raised-unsettled" as const,
    label: cond.label,
    value: null,
    blankPrompt: cond.label,
    conditionId: cond.id,
    evidenceTurnIds: [...cond.evidenceTurnIds],
    timestamps: [...cond.timestamps],
  }));
}

function extractMatchCue(text: string, re: RegExp): string | undefined {
  const m = text.match(re);
  if (!m || !m[0]) return undefined;
  const cleaned = m[0].replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.length > 24 ? `${cleaned.slice(0, 23).trim()}…` : cleaned;
}

const EN_CLAUSE_NEGATION_RE =
  /\b(?:do\s+not|don't|does\s+not|doesn't|did\s+not|didn't|won't|will\s+not|should\s+not|shouldn't|must\s+not|mustn't|never|no\s+need(?:\s+to)?|not\s+necessary(?:\s+to)?|not\s+needed|without(?:\s+(?:any|first))?|no\s+prior|omit(?:ting)?|bypass(?:ing)?|ignore|forgo|cancel(?:ling)?)\b|\bno\s+(?:check(?:s|ing)?|test(?:s|ing)?|cap|limit|q\s*&\s*a|questions?|parking|directions?|map|backup|cutoff|deadline|alert|heads[\s-]?up|delay|split|review|edit|trim|time\s+limit|morning\s+check|room\s+check|sound\s+check)\b|\bskip(?:ping)?\s+(?:the\s+)?(?:check|test|confirm|verify|chair|seat|mic|sound|room|morning|30[\s-]*min|2[\s-]*hour|parking|directions?|map|cap|limit|q\s*&\s*a|backup|cutoff|alert|heads[\s-]?up|warehouse|box|stock|pickup|review|edit|sync|comparison)\b|\bbefore\s+(?:checking|testing|confirming|verifying|reviewing|setting|locking|adding|attaching|splitting)\b|\b(?:instead\s+of|rather\s+than)\s+(?:checking|testing|confirming|verifying|waiting|holding|setting|adding|attaching)\b/i;

const EN_CLAUSE_NEGATED_SUFFIX_RE =
  /\b(?:is\s+not\s+needed|are\s+not\s+needed|not\s+needed|not\s+necessary|won't\s+be\s+(?:checked|done|needed|added|included|set)|will\s+not\s+be\s+(?:checked|done|needed|added|included|set))\b/i;

const KO_CLAUSE_NEGATION_RE =
  /(?:하지\s*않|하지\s*말|하지\s*마|할\s*필요\s*없|필요\s*없|안\s*(?:하|해|함|한|보|넣|붙|걸|잡|나누|줄|미루|확인|점검|테스트|설정|제한|추가|첨부|예약|등록)|않고(?=\s|$)|않는다|않음|않기로|말고(?=\s|$)|말자|맙시다|생략|패스|기다리지\s*않|멈추지\s*않|보류하지\s*않)|(?:확인|점검|테스트|검토|제한|상한|정원|주차|약도|질문\s*시간|Q&A|대체\s*공간|기준일|알림|분담|비교|재고|수거)\s*(?:없이|은\s*없|는\s*없|이\s*없|가\s*없|빼고|뺀\s*채|제외|건너뛰|전[에]?\s*바로)|(?:좌석|의자|마이크|음향|박스|재고|수거|창고|주차|약도|출입구|정원|인원|질문\s*시간|Q&A|문구|팝업|퀴즈|대체\s*공간|알림)[^.!?;\n]{0,24}(?:없이|하지\s*않|하지\s*말|하지\s*마|안\s*하|안\s*함|안\s*해|안\s*보|안\s*넣|안\s*붙|안\s*걸|안\s*잡|생략|제외|빼고|건너뛰|필요\s*없)|(?:바로\s*(?:발송|보내|진행|시작|배포|오픈|열|게시|올리|적용|앞당기|닫)|먼저\s*(?:발송|보내|진행|시작|배포|오픈|열))[^.!?;\n]{0,24}(?:하고\s*나중에|확인\s*없이|점검\s*없이|확인\s*전|점검\s*전|안\s*하고|하지\s*않고|생략)/;

const EN_AFTER_EXECUTION_RE =
  /\b(?:after|once|following)\s+(?:sending|sent|starting|started|launching|launched|opening|opened|publishing|published|shipping|shipped|applying|applied|going\s+live)\b|\b(?:send|start|launch|open|publish|ship)(?:\s+(?:out|the|our|[a-z-]+)){0,3}\s+(?:first|immediately|right\s+away)\b[^.!?;\n]{0,80}\b(?:then|and|later)\b[^.!?;\n]{0,40}\b(?:check|verify|confirm|test|review)\b/i;

const KO_AFTER_EXECUTION_RE =
  /(?:발송|보낸|보내고|시작|오픈|게시|적용)\s*(?:뒤|후|이후|하고\s*나서|한\s*뒤|한\s*후)[^.!?;\n]{0,60}(?:확인|점검|테스트|검토|준비)|(?:먼저|바로|일단)(?:\s*[가-힣A-Za-z0-9]+){0,2}\s*(?:발송|보내|보낸|시작|진행|오픈|열|게시|올리|적용)(?:하고|한\s*(?:뒤|후)|고)[^.!?;\n]{0,80}(?:확인|점검|테스트|검토|준비)|(?:확인|점검|테스트|검토|맞추|확정|정하|설정|제한|첨부)하기\s*전에[^.!?;\n]{0,60}(?:발송|보내|보낸|시작|진행|오픈|열|게시|올리|배포|적용)/;

const PREREQUISITE_SKIP_CLAUSE_RE =
  /\b(?:do\s+not|don't|does\s+not|doesn't|never|no\s+need(?:\s+to)?|without(?:\s+(?:any|first))?|skip(?:ping)?)\s+(?:the\s+)?(?:check(?:s|ing)?|verify(?:ing)?|confirm(?:ing)?|test(?:s|ing)?|wait(?:ing)?|hold(?:ing)?|set(?:ting)?\s+(?:a\s+)?(?:cap|limit)|add(?:ing)?|attach(?:ing)?|include|includ(?:ing)|chair|seat|mic|sound|room|morning|parking|directions?|map|backup|cutoff|alert)\b|\bbefore\s+(?:checking|testing|confirming|verifying|reviewing)\b|(?:확인|점검|테스트|검토|제한|상한|정원|주차|약도|질문\s*시간|Q&A|대체\s*공간|기준일|알림)\s*(?:없이|하지\s*않|하지\s*말|하지\s*마|안\s*하|안\s*해|안\s*함|생략|건너뛰|전[에]?\s*바로)|(?:확인|점검|테스트|검토|맞추|확정|정하|설정|제한|첨부)하기\s*전에[^.!?;\n]{0,60}(?:발송|보내|보낸|시작|진행|오픈|열|게시|올리|배포|적용)/i;

function isClauseAfterExecution(clause: string): boolean {
  return EN_AFTER_EXECUTION_RE.test(clause) || KO_AFTER_EXECUTION_RE.test(clause);
}

function splitRewriteClauses(text: string): string[] {
  return text
    .split(/[.!?;。\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function isClauseNegated(clause: string, lang: "en" | "ko"): boolean {
  if (lang === "ko") {
    return KO_CLAUSE_NEGATION_RE.test(clause) || EN_CLAUSE_NEGATION_RE.test(clause);
  }
  return (
    EN_CLAUSE_NEGATION_RE.test(clause) ||
    EN_CLAUSE_NEGATED_SUFFIX_RE.test(clause) ||
    KO_CLAUSE_NEGATION_RE.test(clause)
  );
}

function matchConditionPattern(
  text: string,
  pattern: RegExp | RegExp[],
  lang?: "en" | "ko",
): { matched: boolean; cue?: string; negated?: boolean } {
  const list = Array.isArray(pattern) ? pattern : [pattern];
  const clauses = splitRewriteClauses(text);
  const targets = clauses.length > 0 ? clauses : [text];
  let sawNegatedMatch = false;

  for (const clause of targets) {
    for (const re of list) {
      if (re.test(clause)) {
        if ((lang && isClauseNegated(clause, lang)) || isClauseAfterExecution(clause)) {
          sawNegatedMatch = true;
          continue;
        }
        return { matched: true, cue: extractMatchCue(clause, re) };
      }
    }
  }
  return { matched: false, negated: sawNegatedMatch };
}

function testConditionPattern(
  text: string,
  pattern: RegExp | RegExp[],
): boolean {
  const list = Array.isArray(pattern) ? pattern : [pattern];
  return list.some((re) => re.test(text));
}

export function extractConciseRewriteValue(
  draftText: string,
  recordedAs: string,
  matchedCue?: string,
  maxLen = 36,
): string {
  const candidate =
    matchedCue?.trim() || extractAddedSegment(draftText, recordedAs);
  const clean = sanitizeSingleLine(candidate).replace(/[.。]+$/g, "");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

function tokenizeContentWords(text: string): Set<string> {
  const STOP_WORDS = new Set([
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
    "before",
    "after",
    "first",
    "then",
    "just",
    "about",
    "there",
    "their",
    "they",
    "would",
    "could",
    "should",
    "we",
    "our",
    "you",
    "your",
    "are",
    "not",
    "but",
    "too",
    "can",
    "let",
    "all",
    "one",
    "two",
    "more",
    "also",
    "been",
    "still",
    "check",
    "confirm",
    "agreed",
    "notes",
    "plan",
    "next",
    "week",
    "meeting",
    "먼저",
    "다시",
    "같이",
    "함께",
    "지금",
    "바로",
    "조금",
    "그건",
    "이건",
    "우리",
    "이번",
    "다음",
    "정도",
    "확인",
    "정리",
    "결정",
    "진행",
    "예정",
    "기준",
    "시점",
    "여부",
    "관련",
    "부분",
    "대한",
  ]);
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

export function getLiveRewriteHints(
  presetId: string,
  row: DecisionLedgerRow,
  slots: ExecutionSlot[] | undefined,
  lang: "en" | "ko",
): Array<{ slotId: string; conditionId?: string; label: string; hint: string }> {
  const openSlots = getEffectiveOpenSlots(row, slots);
  return openSlots.map((slot) => {
    const presetRule =
      presetId !== "custom" && slot.conditionId
        ? PRESET_CONDITION_RULES[slot.conditionId]
        : undefined;
    const rule = presetRule ?? CUSTOM_KIND_RULES[slot.kind];
    return {
      slotId: slot.id,
      ...(slot.conditionId ? { conditionId: slot.conditionId } : {}),
      label: slot.label,
      hint: rule.hint[lang],
    };
  });
}

export function getSuggestedQuickRewrite(params: {
  presetId: string;
  row: DecisionLedgerRow;
  lang: "en" | "ko";
}): string {
  const { presetId, row, lang } = params;
  const ko = lang === "ko";
  const presetRow =
    QUICK_REWRITES[presetId]?.[row.topicId] ??
    QUICK_REWRITES[presetId]?.[`topic-${row.order}`];
  if (presetRow) return presetRow[lang];

  const base = sanitizeSingleLine(row.recordedAs || row.displayTitle).replace(
    /[.。]+$/g,
    "",
  );
  const firstCond = row.openConditions[0]?.label;
  if (!firstCond) return base;
  if (ko) {
    return `${base}. 단, 시작 전에 ${firstCond} 항목을 먼저 확인하고 진행한다.`;
  }
  return `${base}, and first confirm ${firstCond} before starting.`;
}

export function evaluateLiveMinutesRewrite(params: {
  presetId: string;
  row: DecisionLedgerRow;
  slots?: ExecutionSlot[];
  draftText: string;
  lang: "en" | "ko";
}): LiveRedlineEvaluation {
  const { presetId, row, slots, draftText, lang } = params;
  const ko = lang === "ko";
  const cleanDraft = sanitizeSingleLine(draftText ?? "");
  const cleanRecorded = sanitizeSingleLine(row.recordedAs ?? "");
  const isEdited =
    cleanDraft.length > 0 &&
    normalizeDraft(cleanDraft) !== normalizeDraft(cleanRecorded);

  const openSlots = getEffectiveOpenSlots(row, slots);
  const totalOpenCount = openSlots.length;

  if (!isEdited) {
    const checks: LiveSlotCheck[] = openSlots.map((slot) => {
      const presetRule =
        presetId !== "custom" && slot.conditionId
          ? PRESET_CONDITION_RULES[slot.conditionId]
          : undefined;
      const rule = presetRule ?? CUSTOM_KIND_RULES[slot.kind];
      return {
        slotId: slot.id,
        ...(slot.conditionId ? { conditionId: slot.conditionId } : {}),
        label: slot.label,
        satisfied: false,
        hint: rule.hint[lang],
      };
    });
    return {
      isEdited: false,
      draftText: cleanDraft,
      checks,
      closedCount: 0,
      totalOpenCount,
      allClosed: false,
      hasAnyClosed: false,
      statusLabel: ko ? "아직 수정 전" : "Not edited yet",
      addedDeltaText: "",
    };
  }

  const addedSegment = extractAddedSegment(cleanDraft, cleanRecorded);
  const recordedTokens = tokenizeContentWords(cleanRecorded);
  const draftTokens = tokenizeContentWords(cleanDraft);
  const hasNewWords = Array.from(draftTokens).some((t) => !recordedTokens.has(t));
  let hasContradiction = splitRewriteClauses(cleanDraft).some(
    (clause) => isClauseAfterExecution(clause) || PREREQUISITE_SKIP_CLAUSE_RE.test(clause),
  );

  const checks: LiveSlotCheck[] = openSlots.map((slot) => {
    const presetRule =
      presetId !== "custom" && slot.conditionId
        ? PRESET_CONDITION_RULES[slot.conditionId]
        : undefined;

    if (presetRule) {
      const pattern = presetRule[lang];
      const addedHit = matchConditionPattern(addedSegment, pattern, lang);
      const draftHit = addedHit.matched
        ? addedHit
        : matchConditionPattern(cleanDraft, pattern, lang);
      if (addedHit.negated || draftHit.negated) {
        hasContradiction = true;
      }
      const recordedAlreadyMatched = testConditionPattern(
        cleanRecorded,
        pattern,
      );
      // Satisfy if the draft matches AND either recordedAs didn't already match OR the newly added segment itself carries the cue
      const satisfied =
        !hasContradiction &&
        draftHit.matched &&
        (!recordedAlreadyMatched || addedHit.matched);
      return {
        slotId: slot.id,
        ...(slot.conditionId ? { conditionId: slot.conditionId } : {}),
        label: slot.label,
        satisfied,
        ...(satisfied && draftHit.cue ? { matchedCue: draftHit.cue } : {}),
        hint: presetRule.hint[lang],
      };
    }

    const customRule = CUSTOM_KIND_RULES[slot.kind];
    const pattern = customRule[lang];
    const addedHit = matchConditionPattern(addedSegment, pattern, lang);
    const fullHit = addedHit.matched
      ? addedHit
      : matchConditionPattern(cleanDraft, pattern, lang);
    if (addedHit.negated || fullHit.negated) {
      hasContradiction = true;
    }
    const recordedAlreadyMatched = testConditionPattern(cleanRecorded, pattern);
    const satisfied =
      !hasContradiction &&
      hasNewWords &&
      (addedHit.matched || (fullHit.matched && !recordedAlreadyMatched));
    return {
      slotId: slot.id,
      ...(slot.conditionId ? { conditionId: slot.conditionId } : {}),
      label: slot.label,
      satisfied,
      ...(satisfied && (addedHit.cue || fullHit.cue)
        ? { matchedCue: addedHit.cue ?? fullHit.cue }
        : {}),
      hint: customRule.hint[lang],
    };
  });

  const closedCount = checks.filter((c) => c.satisfied).length;
  const allClosed =
    !hasContradiction && totalOpenCount > 0 && closedCount === totalOpenCount;
  const hasAnyClosed = !hasContradiction && closedCount > 0;

  let statusLabel: string;
  if (hasContradiction) {
    statusLabel = ko
      ? "확인을 건너뛰는 표현이 있어 조건이 채워지지 않았어요"
      : "This draft skips or negates a required check";
  } else if (allClosed) {
    statusLabel = ko
      ? "빠진 조건이 모두 채워졌어요"
      : "All open checks filled";
  } else if (hasAnyClosed) {
    statusLabel = ko
      ? `빠진 조건 ${totalOpenCount}개 중 ${closedCount}개 채워졌어요`
      : `${closedCount} out of ${totalOpenCount} checks filled`;
  } else {
    statusLabel = ko
      ? "아직 빠진 확인 기준이 있어요"
      : "Key check details still missing";
  }

  return {
    isEdited: true,
    draftText: cleanDraft,
    checks,
    closedCount,
    totalOpenCount,
    allClosed,
    hasAnyClosed,
    hasContradiction,
    statusLabel,
    addedDeltaText: cleanDraft,
  };
}

type StoryboardBeatSpec = {
  time: string;
  actor: LocalizedText;
  action: LocalizedText;
  verbChip: LocalizedText;
  quote?: LocalizedText;
};

type StoryboardRepairedSpec = {
  summaryLine: LocalizedText;
  savedLabel: LocalizedText;
  beats: [
    Omit<StoryboardBeatSpec, "quote">,
    Omit<StoryboardBeatSpec, "quote">,
    Omit<StoryboardBeatSpec, "quote">,
  ];
};

type StoryboardPairSpec = {
  split: {
    summaryLine: LocalizedText;
    beats: [StoryboardBeatSpec, StoryboardBeatSpec, StoryboardBeatSpec];
  };
  repaired: StoryboardRepairedSpec;
  repairedParallel: StoryboardRepairedSpec;
  repairedByOptionId?: Record<string, StoryboardRepairedSpec>;
};

export function toConciseVerbChip(action: string, lang: "en" | "ko"): string {
  const clean = (action ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.。!！]+$/g, "");
  if (!clean) return lang === "ko" ? "다음 단계 진행" : "Moves to next step";
  if (lang === "ko") {
    const trimmed = clean
      .replace(/^(?:회의록대로|추가된 기준대로|보완된 기준\([^)]*\)[을를]?|예정된)\s*/g, "")
      .replace(/\s*(?:함|됨|임|음|해요|합니다|돼요)$/g, "")
      .trim();
    const base = trimmed || clean;
    if (base.length <= 18) return base;
    const words = base.split(/\s+/);
    let acc = "";
    for (const w of words) {
      const next = acc ? `${acc} ${w}` : w;
      if (next.length > 18) break;
      acc = next;
    }
    return acc.length >= 6 ? acc : `${base.slice(0, 17).trim()}…`;
  }
  const words = clean.split(/\s+/);
  const sliced = words.slice(0, 5).join(" ").replace(/[,;:]+$/, "");
  if (sliced.length <= 30) return sliced;
  return `${sliced.slice(0, 29).trim()}…`;
}

const PRESET_STORYBOARDS: Record<string, Record<string, StoryboardPairSpec>> = {
  "pilot-direction": {
    "topic-1": {
      split: {
        summaryLine: {
          ko: "사내 라운지 결정만 믿고 안내부터 나가면 오전 중 정정 공지가 생겨요.",
          en: "Sending lounge invites right away leads to a room scramble and correction email.",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "회의록대로 사내 라운지 초대 메일을 손님들에게 바로 발송함",
              en: "Sends the office lounge invite email to guests right away",
            },
            verbChip: {
              ko: "초대 메일 바로 발송",
              en: "Sends invite right away",
            },
          },
          {
            time: "09:40",
            actor: { ko: "지수", en: "Jisu" },
            action: {
              ko: "라운지 점검 중 의자 부족과 마이크 잡음을 발견함",
              en: "Finds missing chairs and mic static while checking the lounge",
            },
            verbChip: {
              ko: "좌석·마이크 문제 발견",
              en: "Finds missing chairs & mic",
            },
            quote: {
              ko: "어? 좌석 확인 전에 초대 메일이 벌써 나갔나요?",
              en: "Wait—did invites go out before we checked the chairs?",
            },
          },
          {
            time: "11:00",
            actor: { ko: "태윤 · 지수", en: "Taeyun & Jisu" },
            action: {
              ko: "급하게 장비 대여를 알아보고 손님에게 정정 안내를 다시 보냄",
              en: "Scrambles for rental gear and sends a correction notice to guests",
            },
            verbChip: {
              ko: "정정 안내 재발송",
              en: "Resends corrected invite",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "점검 순서를 한 줄 넣으면 초대 메일을 깔끔하게 한 번에 끝내요.",
          en: "One added check line keeps invites clean on the very first send.",
        },
        savedLabel: {
          ko: "정정 공지·현장 혼선 예방",
          en: "Prevents correction email and room scramble",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "지수", en: "Jisu" },
            action: {
              ko: "추가된 기준대로 라운지 좌석 배치와 마이크 작동을 먼저 점검함",
              en: "Checks lounge seating layout and microphone audio first",
            },
            verbChip: {
              ko: "좌석·마이크 먼저 점검",
              en: "Checks chairs & mic first",
            },
          },
          {
            time: "10:40",
            actor: { ko: "지수 · 태윤", en: "Jisu & Taeyun" },
            action: {
              ko: "수용 가능 좌석과 장비 준비 완료를 한 줄로 공유함",
              en: "Confirms ready seats and sound in one quick line",
            },
            verbChip: {
              ko: "준비 완료 한 줄 공유",
              en: "Shares ready status",
            },
          },
          {
            time: "11:00",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "확인된 내용으로 초대 메일을 깔끔하게 한 번에 발송함",
              en: "Sends the verified invite email cleanly in one pass",
            },
            verbChip: {
              ko: "확인된 초대 메일 발송",
              en: "Sends verified invite",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "초안은 먼저 준비하고 발송 직전 30분 점검을 붙이면 일정과 확인을 같이 챙겨요.",
          en: "Drafting invites early with a 30-min check right before sending keeps pace and accuracy.",
        },
        savedLabel: {
          ko: "일정 유지·발송 전 오류 예방",
          en: "Keeps pace and catches snags pre-send",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "태윤 · 지수", en: "Taeyun & Jisu" },
            action: {
              ko: "초대 메일 초안을 먼저 준비하고 발송 직전 30분 점검을 함께 잡음",
              en: "Drafts the invite early while booking a 30-min room check right before send",
            },
            verbChip: {
              ko: "초안 준비 + 직전 30분 점검",
              en: "Drafts invite + 30-min check",
            },
          },
          {
            time: "10:30",
            actor: { ko: "지수", en: "Jisu" },
            action: {
              ko: "발송 직전 30분 동안 의자 수와 마이크 소리만 빠르게 확인함",
              en: "Runs a quick 30-min check on chair count and mic sound",
            },
            verbChip: {
              ko: "직전 30분 빠르게 점검",
              en: "Runs quick 30-min check",
            },
          },
          {
            time: "11:00",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "점검 통과 직후 준비해 둔 초대 메일을 바로 발송함",
              en: "Sends the ready invite right after the check passes",
            },
            verbChip: {
              ko: "점검 통과 직후 발송",
              en: "Sends right after check",
            },
          },
        ],
      },
    },
    "topic-2": {
      split: {
        summaryLine: {
          ko: "주차와 출입구 안내가 빠진 채로 나가면 당일 아침 문의 전화가 몰려요.",
          en: "Leaving parking and entrance tips out triggers arrival confusion.",
        },
        beats: [
          {
            time: "09:30",
            actor: { ko: "민준", en: "Minjun" },
            action: {
              ko: "날짜와 라운지 이름만 적힌 안내문을 그대로 게시함",
              en: "Posts the invite listing only the date and lounge name",
            },
            verbChip: {
              ko: "장소만 적어 바로 공지",
              en: "Posts venue name only",
            },
          },
          {
            time: "13:15",
            actor: { ko: "현아", en: "Hyunah" },
            action: {
              ko: "외부 손님에게 주차 위치와 입구 출입증을 묻는 메일이 잇달아 도착함",
              en: "Gets repeated emails asking where to park and which entrance to use",
            },
            verbChip: {
              ko: "주차·입구 문의 폭주",
              en: "Parking & door questions",
            },
            quote: {
              ko: "건물 정문 말고 주차장 쪽으로 들어가도 되나요?",
              en: "Can guests park inside, and which door should we enter?",
            },
          },
          {
            time: "15:00",
            actor: { ko: "민준 · 현아", en: "Minjun & Hyunah" },
            action: {
              ko: "급하게 약도를 그려 개별 답장하며 행사 준비 시간이 밀림",
              en: "Draws a hasty map and replies individually, losing prep time",
            },
            verbChip: {
              ko: "약도 그려 개별 답장",
              en: "Sends hasty map replies",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "초대장에 약도와 주차를 함께 붙이면 손님 문의가 크게 줄어요.",
          en: "Attaching parking and entrance details prevents repeat guest questions.",
        },
        savedLabel: {
          ko: "길 찾기 문의·지각 혼선 예방",
          en: "Prevents arrival questions and late check-ins",
        },
        beats: [
          {
            time: "09:30",
            actor: { ko: "민준", en: "Minjun" },
            action: {
              ko: "주차 가능 구역과 건물 출입구 약도를 초대장에 바로 첨부함",
              en: "Attaches parking info and an entrance map right in the invite",
            },
            verbChip: {
              ko: "주차·출입구 약도 첨부",
              en: "Attaches parking & map",
            },
          },
          {
            time: "11:00",
            actor: { ko: "현아", en: "Hyunah" },
            action: {
              ko: "출입구 안내 문구를 실제 동선에 맞춰 한 번 확인함",
              en: "Verifies the door directions against the actual walk-in path",
            },
            verbChip: {
              ko: "실제 입구 동선 확인",
              en: "Verifies entrance path",
            },
          },
          {
            time: "14:00",
            actor: { ko: "민준 · 현아", en: "Minjun & Hyunah" },
            action: {
              ko: "별도 개별 안내 없이 초대 한 통으로 행사 안내를 마침",
              en: "Wraps guest guidance cleanly with zero extra follow-up messages",
            },
            verbChip: {
              ko: "추가 문의 없이 안내 끝",
              en: "Finishes in one invite",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "1차 초대는 일정대로 보내고 전날 주차·입구 리마인드를 예약하면 일정과 안내를 모두 챙겨요.",
          en: "Sending the date now and queuing a day-before arrival note keeps schedule and clarity.",
        },
        savedLabel: {
          ko: "일정 준수·전날 길 안내 확보",
          en: "Keeps send date with day-before map",
        },
        beats: [
          {
            time: "09:30",
            actor: { ko: "민준", en: "Minjun" },
            action: {
              ko: "날짜·장소 1차 초대를 먼저 보내고 전날 길 안내 발송을 예약함",
              en: "Sends date & venue invite and schedules a day-before arrival note",
            },
            verbChip: {
              ko: "1차 초대 + 전날 안내 예약",
              en: "Sends date + queues map",
            },
          },
          {
            time: "11:30",
            actor: { ko: "현아", en: "Hyunah" },
            action: {
              ko: "전날 보낼 주차·출입구 짧은 안내 문구를 미리 검수해 둠",
              en: "Prepares the short parking and door guide for the day-before note",
            },
            verbChip: {
              ko: "전날 리마인드 문구 준비",
              en: "Preps day-before directions",
            },
          },
          {
            time: "14:00",
            actor: { ko: "민준 · 현아", en: "Minjun & Hyunah" },
            action: {
              ko: "행사 전날 주차·출입구 리마인드가 자동 발송되어 혼선을 막음",
              en: "Delivers the day-before arrival note cleanly ahead of the event",
            },
            verbChip: {
              ko: "전날 길 안내 정시 발송",
              en: "Sends day-before reminder",
            },
          },
        ],
      },
    },
    "topic-3": {
      split: {
        summaryLine: {
          ko: "정원 제한과 질문 시간 없이 신청을 열면 당일 자리가 모자라고 흐름이 끊겨요.",
          en: "Opening sign-ups without a seat cap or Q&A slot crowds the room.",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "인원 제한 없이 체험 행사 신청 링크를 외부 채널에 바로 공개함",
              en: "Opens the event sign-up link with no seat limit",
            },
            verbChip: {
              ko: "정원 없이 신청 오픈",
              en: "Opens uncapped sign-ups",
            },
          },
          {
            time: "14:10",
            actor: { ko: "지수", en: "Jisu" },
            action: {
              ko: "라운지 좌석을 크게 넘는 신청이 몰려 현장 의자 배치가 막힘",
              en: "Sees sign-ups surge past lounge seats with nowhere to seat everyone",
            },
            verbChip: {
              ko: "좌석 초과·신청 폭주",
              en: "Sign-ups exceed seats",
            },
            quote: {
              ko: "좌석은 마흔 석인데 벌써 예순 건 넘게 신청이 들어왔어요.",
              en: "We only have 40 seats, and over 60 sign-ups already came in.",
            },
          },
          {
            time: "16:00",
            actor: { ko: "태윤 · 현아", en: "Taeyun & Hyunah" },
            action: {
              ko: "대기 전환 안내를 급히 올리고 현장 질문 응대 순서도 다시 짬",
              en: "Rushes out waitlist notices and rebuilds the Q&A order last minute",
            },
            verbChip: {
              ko: "대기 안내·순서 재조정",
              en: "Rushes waitlist & Q&A fix",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "선착순 좌석 상한과 5분 채팅 질문 스레드를 넣으면 접수부터 현장까지 안정적이에요.",
          en: "A seat cap plus a 5-minute chat thread for floor questions keeps sign-ups and the room calm.",
        },
        savedLabel: {
          ko: "좌석 초과·놓친 질문 혼선 예방",
          en: "Prevents overbooking and missed floor questions",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "지수", en: "Jisu" },
            action: {
              ko: "라운지 좌석 기준 선착순 상한을 신청 폼에 먼저 설정함",
              en: "Sets a seat-based cap directly on the sign-up form first",
            },
            verbChip: {
              ko: "좌석 기준 정원 먼저 설정",
              en: "Sets seat cap first",
            },
          },
          {
            time: "10:15",
            actor: { ko: "현아", en: "Hyunah" },
            action: {
              ko: "순서표 확정 전 5분 채팅 스레드를 열어 못 다 한 현장 질문을 먼저 모음",
              en: "Opens a 5-minute chat thread before locking the plan to gather floor questions",
            },
            verbChip: {
              ko: "5분 채팅으로 현장 질문 취합",
              en: "Gathers Qs in 5m chat thread",
            },
          },
          {
            time: "11:00",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "안심하고 신청 링크를 열고 마감 시점도 자동으로 관리함",
              en: "Opens sign-ups cleanly with automatic closing at capacity",
            },
            verbChip: {
              ko: "정원 맞춰 신청 링크 오픈",
              en: "Opens capped sign-ups",
            },
          },
        ],
      },
      repairedByOptionId: {
        "cf-pilot-5-async": {
          summaryLine: {
            ko: "선착순 좌석 상한과 5분 채팅 질문 스레드를 넣으면 접수부터 현장까지 안정적이에요.",
            en: "A seat cap plus a 5-minute chat thread for floor questions keeps sign-ups and the room calm.",
          },
          savedLabel: {
            ko: "좌석 초과·놓친 질문 혼선 예방",
            en: "Prevents overbooking and missed floor questions",
          },
          beats: [
            {
              time: "09:20",
              actor: { ko: "지수", en: "Jisu" },
              action: {
                ko: "라운지 좌석 기준 선착순 상한을 신청 폼에 먼저 설정함",
                en: "Sets a seat-based cap directly on the sign-up form first",
              },
              verbChip: {
                ko: "좌석 기준 정원 먼저 설정",
                en: "Sets seat cap first",
              },
            },
            {
              time: "10:15",
              actor: { ko: "현아", en: "Hyunah" },
              action: {
                ko: "순서표 확정 전 5분 채팅 스레드를 열어 못 다 한 현장 질문을 먼저 모음",
                en: "Opens a 5-minute chat thread before locking the plan to gather floor questions",
              },
              verbChip: {
                ko: "5분 채팅으로 현장 질문 취합",
                en: "Gathers Qs in 5m chat thread",
              },
            },
            {
              time: "11:00",
              actor: { ko: "태윤", en: "Taeyun" },
              action: {
                ko: "안심하고 신청 링크를 열고 마감 시점도 자동으로 관리함",
                en: "Opens sign-ups cleanly with automatic closing at capacity",
              },
              verbChip: {
                ko: "정원 맞춰 신청 링크 오픈",
                en: "Opens capped sign-ups",
              },
            },
          ],
        },
        "rewrite-10m-qa": {
          summaryLine: {
            ko: "선착순 좌석 상한과 10분 현장 질문 시간을 넣으면 접수부터 현장까지 안정적이에요.",
            en: "A clear seat cap and 10-minute Q&A slot keep sign-ups and the room calm.",
          },
          savedLabel: {
            ko: "좌석 초과·대기 혼선 예방",
            en: "Prevents overbooking and waitlist scramble",
          },
          beats: [
            {
              time: "09:20",
              actor: { ko: "지수", en: "Jisu" },
              action: {
                ko: "라운지 좌석 기준 선착순 상한을 신청 폼에 먼저 설정함",
                en: "Sets a seat-based cap directly on the sign-up form first",
              },
              verbChip: {
                ko: "좌석 기준 정원 먼저 설정",
                en: "Sets seat cap first",
              },
            },
            {
              time: "10:15",
              actor: { ko: "현아", en: "Hyunah" },
              action: {
                ko: "부스 안내 뒤 10분 현장 질문 시간을 당일 순서표에 넣어둠",
                en: "Adds a 10-minute guest Q&A slot right after booth demos",
              },
              verbChip: {
                ko: "10분 현장 질문 시간 배치",
                en: "Adds 10-min Q&A slot",
              },
            },
            {
              time: "11:00",
              actor: { ko: "태윤", en: "Taeyun" },
              action: {
                ko: "안심하고 신청 링크를 열고 마감 시점도 자동으로 관리함",
                en: "Opens sign-ups cleanly with automatic closing at capacity",
              },
              verbChip: {
                ko: "정원 맞춰 신청 링크 오픈",
                en: "Opens capped sign-ups",
              },
            },
          ],
        },
      },
      repairedParallel: {
        summaryLine: {
          ko: "신청은 제때 열되 첫날 중간 점검과 현장 10분 질문 시간을 붙이면 속도와 수용력을 같이 지켜요.",
          en: "Opening sign-ups on time with a day-one count check and 10-min Q&A keeps pace safe.",
        },
        savedLabel: {
          ko: "접수 속도 유지·중간 마감 확보",
          en: "Keeps pace with mid-way cap check",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "신청 링크를 일정대로 열고 첫날 중간 인원 점검 알람을 함께 설정함",
              en: "Opens sign-ups on schedule with a day-one headcount review alert",
            },
            verbChip: {
              ko: "신청 오픈 + 중간 점검 예약",
              en: "Opens + queues count check",
            },
          },
          {
            time: "11:30",
            actor: { ko: "지수 · 현아", en: "Jisu & Hyunah" },
            action: {
              ko: "첫날 접수 인원을 확인하고 현장 동선 점검 때 10분 질문 시간을 맞춤",
              en: "Checks day-one count and aligns the 10-min Q&A during lounge walk",
            },
            verbChip: {
              ko: "첫날 인원·현장 질문 점검",
              en: "Checks count & Q&A flow",
            },
          },
          {
            time: "14:00",
            actor: { ko: "태윤", en: "Taeyun" },
            action: {
              ko: "좌석 여유에 맞춰 마감 시점을 제때 닫아 혼선 없이 마무리함",
              en: "Closes sign-ups cleanly at capacity with zero overflow",
            },
            verbChip: {
              ko: "인원 맞춰 깔끔히 마감",
              en: "Closes cleanly at cap",
            },
          },
        ],
      },
    },
  },
  "design-critique": {
    "topic-1": {
      split: {
        summaryLine: {
          ko: "글 길이를 정하지 않고 바로 올리면 첫 화면이 답답해져 손님이 빨리 나가요.",
          en: "Publishing without a text limit clutters the top screen for new visitors.",
        },
        beats: [
          {
            time: "09:15",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "상단 3단계 참여 안내 설명을 긴 문장 그대로 페이지에 게시함",
              en: "Publishes the full-length three-step guide at the top of the page",
            },
            verbChip: {
              ko: "긴 안내문 그대로 게시",
              en: "Publishes long top guide",
            },
          },
          {
            time: "11:30",
            actor: { ko: "민서", en: "Minseo" },
            action: {
              ko: "휴대폰 화면에서 할인 상품이 스크롤 아래로 밀린 걸 확인함",
              en: "Sees mobile visitors have to scroll past text to reach sale items",
            },
            verbChip: {
              ko: "모바일 상품 화면 밀림",
              en: "Sale items pushed down",
            },
            quote: {
              ko: "첫 화면이 안내 글로만 차서 할인 상품이 안 보여요.",
              en: "The top screen is all instructions—the sale items aren't visible.",
            },
          },
          {
            time: "14:20",
            actor: { ko: "동현 · 유나", en: "Donghyun & Yuna" },
            action: {
              ko: "이벤트 진행 중에 급하게 문구를 다시 줄이고 배너를 재업로드함",
              en: "Trims the copy mid-launch and re-uploads the banner under pressure",
            },
            verbChip: {
              ko: "오픈 중 급히 문구 수정",
              en: "Reworks copy mid-launch",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "짧은 문구 안을 먼저 비교해 고르면 첫 화면 답답함을 미리 막아요.",
          en: "Comparing a shorter wording version upfront keeps the top screen light.",
        },
        savedLabel: {
          ko: "게시 후 재수정·화면 밀림 예방",
          en: "Prevents mid-launch copy rework",
        },
        beats: [
          {
            time: "09:15",
            actor: { ko: "동현 · 민서", en: "Donghyun & Minseo" },
            action: {
              ko: "3단계 안내의 짧은 2줄 안을 나란히 비교해 휴대폰 화면을 점검함",
              en: "Compares a tighter two-line version on mobile side by side",
            },
            verbChip: {
              ko: "짧은 2줄 문구 먼저 비교",
              en: "Compares 2-line copy first",
            },
          },
          {
            time: "10:10",
            actor: { ko: "유나", en: "Yuna" },
            action: {
              ko: "할인 상품이 첫 화면에 잘 보이도록 짧은 문구 안을 최종 확정함",
              en: "Locks the shorter wording version so sale items stay visible on load",
            },
            verbChip: {
              ko: "모바일 첫 화면 길이 확정",
              en: "Locks mobile text height",
            },
          },
          {
            time: "11:00",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "안내와 할인 상품이 첫 화면에 함께 보이게 깔끔히 게시함",
              en: "Launches once with both the guide and sale items clearly visible",
            },
            verbChip: {
              ko: "상품 보이게 한 번에 게시",
              en: "Publishes clean top screen",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "3단계 안내는 일정대로 올리되 바로 접기 버튼을 함께 두면 오픈 속도와 가독성을 챙겨요.",
          en: "Shipping the 3-step guide with a quick collapse link keeps launch speed and readability.",
        },
        savedLabel: {
          ko: "일정 유지·첫 화면 답답함 완화",
          en: "Keeps launch date with quick collapse",
        },
        beats: [
          {
            time: "09:15",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "3단계 안내를 일정대로 올리면서 상단 바로 접기 버튼을 함께 배치함",
              en: "Places the 3-step guide on schedule with a quick collapse link beside it",
            },
            verbChip: {
              ko: "안내 반영 + 접기 버튼 추가",
              en: "Adds guide + collapse link",
            },
          },
          {
            time: "10:20",
            actor: { ko: "민서 · 유나", en: "Minseo & Yuna" },
            action: {
              ko: "모바일에서 접기 동작과 상품 노출 위치를 직전에 확인함",
              en: "Checks the collapse link and mobile product visibility pre-launch",
            },
            verbChip: {
              ko: "모바일 접기 동작 점검",
              en: "Checks mobile collapse",
            },
          },
          {
            time: "11:00",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "지연 없이 오픈하고 손님이 원할 때 안내를 바로 접어 볼 수 있게 함",
              en: "Publishes on time with effortless guide folding for repeat visitors",
            },
            verbChip: {
              ko: "지연 없이 깔끔히 오픈",
              en: "Launches cleanly on time",
            },
          },
        ],
      },
    },
    "topic-2": {
      split: {
        summaryLine: {
          ko: "팝업을 미룰 기준 없이 띄우면 바로 닫고 나간 손님 대응이 하루씩 늦어져요.",
          en: "Without a rule to hold the pop-up, bounce spikes catch the team off guard.",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "이벤트 오픈과 동시에 페이지 열자마자 쿠폰 팝업을 띄움",
              en: "Turns on the coupon pop-up right on page load at launch",
            },
            verbChip: {
              ko: "열자마자 팝업 바로 노출",
              en: "Shows pop-up on load",
            },
          },
          {
            time: "13:00",
            actor: { ko: "민서", en: "Minseo" },
            action: {
              ko: "들어오자마자 팝업을 닫고 그냥 나간 방문이 크게 늘어난 걸 발견함",
              en: "Spots a jump in visitors closing the pop-up immediately and leaving",
            },
            verbChip: {
              ko: "바로 닫고 이탈 급증",
              en: "Immediate closes spike",
            },
            quote: {
              ko: "얼마나 닫아야 상품 본 뒤로 미루는지 기준이 없네요.",
              en: "We never decided when to move it after one item if people close it.",
            },
          },
          {
            time: "15:40",
            actor: { ko: "유나 · 동현", en: "Yuna & Donghyun" },
            action: {
              ko: "홍보 팀과 뒤늦게 노출 시점을 다시 논의하느라 오후 내내 대기함",
              en: "Stalls the afternoon re-debating pop-up timing with the promo team",
            },
            verbChip: {
              ko: "노출 시점 오후 재논의",
              en: "Re-debates timing all day",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "미룰 기준을 미리 적어두면 홍보 목표와 손님 편의를 같이 지켜요.",
          en: "Setting a hold rule upfront balances promo clicks and visitor comfort.",
        },
        savedLabel: {
          ko: "이탈 대응 지연·재논의 예방",
          en: "Prevents bounce-spike fire drills",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "유나 · 동현", en: "Yuna & Donghyun" },
            action: {
              ko: "바로 닫기 비중이 높으면 상품 본 뒤로 미룬다는 기준을 함께 공지함",
              en: "Posts the agreed rule to delay the pop-up if closes spike",
            },
            verbChip: {
              ko: "팝업 미룰 기준 먼저 합의",
              en: "Sets delay rule upfront",
            },
          },
          {
            time: "12:30",
            actor: { ko: "민서", en: "Minseo" },
            action: {
              ko: "초기 클릭과 닫기 반응을 짧은 표로 한 번에 확인함",
              en: "Checks early clicks and immediate closes in one quick glance",
            },
            verbChip: {
              ko: "클릭·닫기 반응 함께 확인",
              en: "Reviews clicks & closes",
            },
          },
          {
            time: "13:10",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "긴급 회의 없이 미리 정한 기준대로 노출 시점을 매끄럽게 조정함",
              en: "Adjusts timing smoothly by the pre-set rule with zero re-debate",
            },
            verbChip: {
              ko: "기준대로 시점 즉시 조정",
              en: "Adjusts timing by rule",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "두 노출 시점을 짧게 나란히 비교하면 논쟁 없이 실제 반응으로 시점을 골라요.",
          en: "Comparing both timings side by side settles the timing with real clicks and closes.",
        },
        savedLabel: {
          ko: "반응 기반 결정·재논의 예방",
          en: "Data-backed pick without stalls",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "열자마자 노출과 상품 둘러본 뒤 노출 두 방식을 짧게 나란히 오픈함",
              en: "Launches a short side-by-side test of load vs after-one-item pop-ups",
            },
            verbChip: {
              ko: "두 노출 시점 나란히 비교",
              en: "Tests both timings live",
            },
          },
          {
            time: "12:30",
            actor: { ko: "민서 · 유나", en: "Minseo & Yuna" },
            action: {
              ko: "두 방식의 클릭률과 즉시 닫기 비중을 함께 비교해 확인함",
              en: "Compares click rate and immediate closes across both groups",
            },
            verbChip: {
              ko: "두 방식 클릭·닫기 대조",
              en: "Compares both reactions",
            },
          },
          {
            time: "13:10",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "반응이 더 좋은 시점으로 바로 통일해 오후 운영을 이어감",
              en: "Switches cleanly to the winning timing without a meeting",
            },
            verbChip: {
              ko: "더 나은 시점으로 확정",
              en: "Locks winning timing",
            },
          },
        ],
      },
    },
    "topic-3": {
      split: {
        summaryLine: {
          ko: "중간 공유와 수정 범위가 없으면 게시 직전에 문구·이미지를 다시 뜯어고쳐요.",
          en: "Leaving edits until right before publish causes last-minute rework.",
        },
        beats: [
          {
            time: "10:00",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "혼자 문구와 이미지 초안을 끝까지 만든 뒤 게시 직전에 넘김",
              en: "Drafts all wording and images solo and shares right before launch",
            },
            verbChip: {
              ko: "초안 혼자 끝까지 작업",
              en: "Drafts everything solo",
            },
          },
          {
            time: "16:20",
            actor: { ko: "민서", en: "Minseo" },
            action: {
              ko: "화면 비율과 안내 톤이 어긋나지만 어디까지 고쳐도 될지 망설임",
              en: "Spots tone and layout mismatches unsure how much can be changed",
            },
            verbChip: {
              ko: "수정 범위 몰라 망설임",
              en: "Unsure what can change",
            },
            quote: {
              ko: "올리기 직전인데 문구랑 이미지를 다 다시 맞춰야 할까요?",
              en: "Launch is minutes away—am I allowed to edit the wording too?",
            },
          },
          {
            time: "17:10",
            actor: { ko: "유나 · 동현", en: "Yuna & Donghyun" },
            action: {
              ko: "결국 게시 시각을 미루고 저녁에 문구와 이미지를 급히 재작업함",
              en: "Delays launch to redo wording and visuals in an evening rush",
            },
            verbChip: {
              ko: "게시 지연·저녁 재작업",
              en: "Delays launch to redo",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "흐름·문구 분담과 중간 점검을 넣으면 게시 직전 급한 수정이 사라져요.",
          en: "Splitting roles with a mid-way check keeps publishing calm and on time.",
        },
        savedLabel: {
          ko: "게시 지연·야근 재작업 예방",
          en: "Prevents missed launch and rush edits",
        },
        beats: [
          {
            time: "10:00",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "페이지 흐름 초안을 먼저 올리고 문구·이미지 편집을 민서에게 넘김",
              en: "Shares the flow outline early and hands copy/image edits to Minseo",
            },
            verbChip: {
              ko: "흐름 초안·문구 편집 분담",
              en: "Splits flow & copy edits",
            },
          },
          {
            time: "13:30",
            actor: { ko: "민서 · 유나", en: "Minseo & Yuna" },
            action: {
              ko: "게시 몇 시간 전에 톤과 화면 비율을 함께 맞춰 한 번에 정리함",
              en: "Aligns wording tone and visuals hours ahead of publish",
            },
            verbChip: {
              ko: "문구·이미지 톤 맞춰 정리",
              en: "Aligns copy & visuals",
            },
          },
          {
            time: "15:00",
            actor: { ko: "유나", en: "Yuna" },
            action: {
              ko: "정해진 시각에 추가 수정 없이 봄맞이 이벤트를 깔끔하게 오픈함",
              en: "Publishes the spring sale page right on schedule",
            },
            verbChip: {
              ko: "재작업 없이 정시 오픈",
              en: "Publishes right on time",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "초안 담당은 유지하되 중간 공동 수정 시간을 잡으면 마감 직전 몰림을 줄여요.",
          en: "Keeping one drafter plus a mid-way edit pass avoids last-minute crunches.",
        },
        savedLabel: {
          ko: "초안 속도 유지·중간 조율 확보",
          en: "Keeps draft speed with mid edit pass",
        },
        beats: [
          {
            time: "10:00",
            actor: { ko: "동현", en: "Donghyun" },
            action: {
              ko: "전체 초안을 진행하면서 중간 공유 시각에 수정본을 함께 열어 둠",
              en: "Drafts the page while scheduling a mid-way shared edit checkpoint",
            },
            verbChip: {
              ko: "초안 진행 + 중간 수정 예약",
              en: "Drafts + books mid check",
            },
          },
          {
            time: "13:00",
            actor: { ko: "동현 · 민서", en: "Donghyun & Minseo" },
            action: {
              ko: "중간 시점에 문구와 이미지를 함께 다듬어 수정 범위를 바로 맞춤",
              en: "Edits wording and images together mid-way before final polish",
            },
            verbChip: {
              ko: "중간에 문구·이미지 공동 수정",
              en: "Joint mid-way copy edit",
            },
          },
          {
            time: "15:00",
            actor: { ko: "유나", en: "Yuna" },
            action: {
              ko: "직전 혼선 없이 예정 시각에 맞춰 페이지를 매끄럽게 게시함",
              en: "Publishes smoothly on schedule with zero last-minute rush",
            },
            verbChip: {
              ko: "혼선 없이 정시 게시",
              en: "Publishes smoothly on time",
            },
          },
        ],
      },
    },
  },
  "advisor-scope": {
    "topic-1": {
      split: {
        summaryLine: {
          ko: "줄일 일정 없이 저녁 퀴즈만 더해지면 담당자 준비가 마감 전에 몰려요.",
          en: "Adding the quiz without trimming scope piles extra prep onto one week.",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "박팀장", en: "Manager Park" },
            action: {
              ko: "저녁 퀴즈가 추가된 전체 워크숍 일정을 그대로 진행하도록 안내함",
              en: "Gives the green light on the full offsite plan with the quiz added",
            },
            verbChip: {
              ko: "퀴즈 더해 전체 일정 진행",
              en: "Greenlights full scope + quiz",
            },
          },
          {
            time: "11:20",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "숙소·식사 확정과 퀴즈 문항 갱신이 한 주에 겹치며 일정이 막힘",
              en: "Hits a crunch juggling lodging, meals, and updating quiz slides at once",
            },
            verbChip: {
              ko: "예약·퀴즈 준비 한꺼번에 겹침",
              en: "Bookings & quiz clash",
            },
            quote: {
              ko: "작년 퀴즈 자료도 다 고쳐야 하는데 숙소 계약이랑 겹쳤어요.",
              en: "Last year's slides still need updates right when bookings are due.",
            },
          },
          {
            time: "16:00",
            actor: { ko: "성민 · 서연", en: "Sungmin & Seoyeon" },
            action: {
              ko: "담당이 불분명해 급하게 야근하며 기존 순서를 다시 줄이게 됨",
              en: "Scrambles late in the week to reassign slides and cut items anyway",
            },
            verbChip: {
              ko: "급히 담당 재조정·야근",
              en: "Scrambles to cut & split",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "퀴즈 담당과 줄일 순서를 한 줄 넣으면 예약과 행사가 모두 제때 맞춰져요.",
          en: "Assigning the quiz owner and trimming one item protects the deadline.",
        },
        savedLabel: {
          ko: "마감 쏠림·담당 공백 예방",
          en: "Prevents prep overload and owner gaps",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "성민 · 서연", en: "Sungmin & Seoyeon" },
            action: {
              ko: "퀴즈 수정은 성민이, 숙소·식사 예약은 서연이 맡는 것으로 나눔",
              en: "Splits quiz updates to Sungmin and bookings to Seoyeon",
            },
            verbChip: {
              ko: "퀴즈·예약 담당 먼저 분담",
              en: "Splits quiz & booking roles",
            },
          },
          {
            time: "10:30",
            actor: { ko: "박팀장", en: "Manager Park" },
            action: {
              ko: "3주 일정에 맞춰 기존 오후 순서 하나를 가볍게 줄이는 데 동의함",
              en: "Confirms trimming one existing slot to fit three weeks",
            },
            verbChip: {
              ko: "기존 오후 순서 하나 축소",
              en: "Trims one afternoon slot",
            },
          },
          {
            time: "14:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "예약 마감과 퀴즈 준비를 겹침 없이 차분하게 진행함",
              en: "Moves through bookings and quiz prep cleanly without rush",
            },
            verbChip: {
              ko: "겹침 없이 제때 준비 완료",
              en: "Completes prep cleanly",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "숙소·식사 예약을 먼저 끝내고 여유가 남을 때 퀴즈를 붙이면 마감 부담을 줄여요.",
          en: "Locking bookings first and making the quiz optional protects the core deadline.",
        },
        savedLabel: {
          ko: "필수 예약 우선·마감 보호",
          en: "Protects core bookings first",
        },
        beats: [
          {
            time: "09:10",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "숙소·식사 예약부터 먼저 확정하고 퀴즈는 선택 항목으로 분리함",
              en: "Locks lodging and meals first while marking the quiz optional",
            },
            verbChip: {
              ko: "필수 예약 우선 + 퀴즈 선택",
              en: "Locks basics + quiz optional",
            },
          },
          {
            time: "11:00",
            actor: { ko: "성민 · 박팀장", en: "Sungmin & Manager Park" },
            action: {
              ko: "중간 점검일에 준비 여유를 보고 저녁 퀴즈 포함 여부를 결정함",
              en: "Checks mid-way bandwidth before confirming the evening quiz",
            },
            verbChip: {
              ko: "중간 점검 때 퀴즈 여부 결정",
              en: "Checks bandwidth mid-way",
            },
          },
          {
            time: "14:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "핵심 예약 일정에 차질 없이 워크숍 준비를 안정적으로 마무리함",
              en: "Finishes core offsite prep on time with zero overload",
            },
            verbChip: {
              ko: "무리 없이 핵심 준비 완료",
              en: "Finishes core prep calmly",
            },
          },
        ],
      },
    },
    "topic-2": {
      split: {
        summaryLine: {
          ko: "질문 건너뛸 순서가 없으면 당일 오후 토론이 밀려 저녁 일정까지 늦어져요.",
          en: "Keeping every question without a skip order pushes the evening late.",
        },
        beats: [
          {
            time: "09:40",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "우선순위 표시 없이 모든 조별 토론 질문을 시간표에 똑같이 넣음",
              en: "Lists every group discussion question equally with no skip rule",
            },
            verbChip: {
              ko: "우선순위 없이 전 질문 배치",
              en: "Lists all questions equally",
            },
          },
          {
            time: "15:10",
            actor: { ko: "성민", en: "Sungmin" },
            action: {
              ko: "금요일 점검에서 토론이 20분 넘기면 저녁 퀴즈를 줄여야 함을 발견함",
              en: "Notices on Friday review that 20 extra minutes eats into the evening",
            },
            verbChip: {
              ko: "토론 지연·저녁 일정 충돌",
              en: "Discussion crowds dinner",
            },
            quote: {
              ko: "이 질문 다 하면 저녁 식사랑 퀴즈 시작이 계속 밀릴 것 같은데요.",
              en: "If every question runs long, dinner and the quiz will slide late.",
            },
          },
          {
            time: "16:30",
            actor: { ko: "박팀장 · 서연", en: "Manager Park & Seoyeon" },
            action: {
              ko: "일정표 인쇄 직전에 다시 모여서 어떤 질문을 뺄지 급히 고름",
              en: "Re-meets right before printing handouts to cut questions hastily",
            },
            verbChip: {
              ko: "인쇄 직전 질문 급히 삭제",
              en: "Cuts questions pre-print",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "조별 진행 시간 상한을 미리 고정하면 토론의 깊이와 저녁 시간표를 함께 지켜요.",
          en: "Setting a strict per-table time limit protects both discussion and dinner.",
        },
        savedLabel: {
          ko: "일정 밀림·인쇄 재작업 예방",
          en: "Prevents schedule overrun and reprints",
        },
        beats: [
          {
            time: "09:40",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "조별 진행 시간 상한과 시간이 넘칠 때 마무리 규칙을 일정표에 고정함",
              en: "Locks a strict per-table time cap and overrun cutoff rule into the schedule",
            },
            verbChip: {
              ko: "토론 시간 상한 먼저 설정",
              en: "Sets strict time cap first",
            },
          },
          {
            time: "11:00",
            actor: { ko: "박팀장 · 성민", en: "Manager Park & Sungmin" },
            action: {
              ko: "조별 시간 상한과 종료 신호 기준을 금요일 초안에서 바로 확인하고 통과시킴",
              en: "Signs off on the per-table time cap and wrap rule during Friday review",
            },
            verbChip: {
              ko: "금요 초안에서 기준 확정",
              en: "Approves cap on Friday",
            },
          },
          {
            time: "14:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "안내지 수정 없이 워크숍 당일 진행 흐름을 깔끔하게 확정함",
              en: "Prints handouts once with a realistic schedule everyone trusts",
            },
            verbChip: {
              ko: "수정 없이 일정표 한 번에 인쇄",
              en: "Prints handouts once",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "모든 질문은 남기되 필수·선택 표시만 붙여 두면 현장에서 유연하게 속도를 맞춰요.",
          en: "Keeping all questions tagged core vs optional lets the room adjust live without cuts.",
        },
        savedLabel: {
          ko: "전 질문 유지·현장 유연성 확보",
          en: "Keeps all Qs with live skip tags",
        },
        beats: [
          {
            time: "09:40",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "모든 질문을 넣되 필수 질문과 시간 넘칠 때 건너뛸 선택 질문을 표시함",
              en: "Keeps every question while tagging core vs optional skip prompts",
            },
            verbChip: {
              ko: "전 질문 + 필수·선택 표시",
              en: "Tags core vs optional Qs",
            },
          },
          {
            time: "11:15",
            actor: { ko: "박팀장 · 성민", en: "Manager Park & Sungmin" },
            action: {
              ko: "핵심 질문 목록을 빠르게 확인하고 금요일 초안 공유에 반영함",
              en: "Confirms must-keep questions for the Friday schedule draft",
            },
            verbChip: {
              ko: "필수 질문 우선순위 확인",
              en: "Confirms core questions",
            },
          },
          {
            time: "14:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "당일 속도에 맞춰 선택 질문만 건너뛰며 저녁 일정을 제때 시작함",
              en: "Runs smoothly and starts dinner on time if discussion runs long",
            },
            verbChip: {
              ko: "저녁 지연 없이 유연 진행",
              en: "Keeps dinner on time",
            },
          },
        ],
      },
    },
    "topic-3": {
      split: {
        summaryLine: {
          ko: "강당 승인 지연 시 대체 공간 기준일이 없으면 워크숍 직전에 장소를 급히 찾아요.",
          en: "Without a backup cutoff date, a slow venue reply leaves zero fallback.",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "강당 담당 사무실에 전화를 걸었지만 내부 결재가 필요하다는 답만 받고 대기함",
              en: "Calls the venue office and waits on internal approval with no deadline",
            },
            verbChip: {
              ko: "전화 후 기한 없이 대기",
              en: "Calls and waits open-ended",
            },
          },
          {
            time: "14:30",
            actor: { ko: "박팀장", en: "Manager Park" },
            action: {
              ko: "며칠째 승인 소식이 없는데 대체 공간을 알아보지 않은 사실을 알게 됨",
              en: "Realizes approval stalled and no backup room was ever picked",
            },
            verbChip: {
              ko: "승인 지연·대체 공간 없음",
              en: "Approval stalls, no backup",
            },
            quote: {
              ko: "아직 답이 안 왔으면 지금 대체 공간이 남아 있긴 한가요?",
              en: "Approval still isn't here—do we even have a backup room left?",
            },
          },
          {
            time: "16:10",
            actor: { ko: "서연 · 성민", en: "Seoyeon & Sungmin" },
            action: {
              ko: "급하게 빈 회의실을 수소문하고 참석자 안내 일정까지 모두 늦어짐",
              en: "Scrambles for open rooms while attendee notices slip behind",
            },
            verbChip: {
              ko: "빈 공간 급구·안내 지연",
              en: "Scrambles for open rooms",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "전환 기준일 한 줄이 있으면 대관 답이 늦어도 워크숍 장소가 비지 않아요.",
          en: "One cutoff date guarantees a booked room even if approval stalls.",
        },
        savedLabel: {
          ko: "장소 공백·급한 재대관 예방",
          en: "Prevents venue gaps and rush booking",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "강당 담당 사무실 전화 확인과 함께 기존 예약 공간을 계속 유지해 둠",
              en: "Calls the venue while holding the already-booked space ready",
            },
            verbChip: {
              ko: "전화 확인·기존 공간 유지",
              en: "Calls & holds booked room",
            },
          },
          {
            time: "13:00",
            actor: { ko: "박팀장", en: "Manager Park" },
            action: {
              ko: "금요일까지 승인 답이 없으면 대체 공간으로 확정하는 기준일에 동의함",
              en: "Locks Friday as the cutoff date to switch to the backup room",
            },
            verbChip: {
              ko: "금요일 전환 기준일 확정",
              en: "Locks Friday cutoff date",
            },
          },
          {
            time: "15:00",
            actor: { ko: "서연 · 성민", en: "Seoyeon & Sungmin" },
            action: {
              ko: "승인 여부와 관계없이 안내지 인쇄와 자리 배치를 제때 마침",
              en: "Finishes handouts and seating prep smoothly regardless of approval",
            },
            verbChip: {
              ko: "장소 공백 없이 준비 끝",
              en: "Finishes prep with fallback",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "승인을 기다리는 동안 기존 예약 공간 준비를 병행하면 대기 시간 공백이 사라져요.",
          en: "Prepping the current booked room in parallel eliminates idle wait if approval slips.",
        },
        savedLabel: {
          ko: "대기 공백 제거·이중 안전망",
          en: "Zero idle wait with parallel prep",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "서연", en: "Seoyeon" },
            action: {
              ko: "강당 승인 답을 기다리면서 기존 예약 공간 기준으로 자리 준비를 병행함",
              en: "Preps logistics for the current room while waiting on the hall reply",
            },
            verbChip: {
              ko: "승인 대기 + 기존 공간 병행",
              en: "Waits + preps current room",
            },
          },
          {
            time: "13:00",
            actor: { ko: "성민", en: "Sungmin" },
            action: {
              ko: "장소만 바꿔 넣을 수 있게 안내 문안을 미리 정리해 둠",
              en: "Drafts flexible attendee notices ready for either room",
            },
            verbChip: {
              ko: "유연한 장소 안내 초안 준비",
              en: "Preps flexible room notice",
            },
          },
          {
            time: "15:00",
            actor: { ko: "박팀장 · 서연", en: "Manager Park & Seoyeon" },
            action: {
              ko: "승인이 나면 새 강당으로, 늦어지면 기존 공간으로 지연 없이 확정함",
              en: "Confirms either hall cleanly with zero schedule delay",
            },
            verbChip: {
              ko: "지연 없이 최종 공간 확정",
              en: "Locks final room smoothly",
            },
          },
        ],
      },
    },
  },
  "incident-retro": {
    "topic-1": {
      split: {
        summaryLine: {
          ko: "창고 박스 재고와 수거 시간을 안 보고 마감만 앞당기면 같은 지연이 다시 생겨요.",
          en: "Moving the deadline without checking boxes and pickup repeats the delay.",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "진우", en: "Jinwoo" },
            action: {
              ko: "주문 마감 시간을 앞당긴 기준을 바로 물류 일정표에 적용함",
              en: "Applies the earlier order cutoff to today's shipping schedule",
            },
            verbChip: {
              ko: "마감 시간만 바로 앞당김",
              en: "Moves order cutoff right away",
            },
          },
          {
            time: "13:15",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "포장 박스가 일찍 동나고 택배 수거도 앞당겨져 출고가 다시 멈춤",
              en: "Runs short on packing boxes ahead of pickup, stalling orders again",
            },
            verbChip: {
              ko: "박스 품절·수거 시간 충돌",
              en: "Boxes run out pre-pickup",
            },
            quote: {
              ko: "마감 시간은 앞당겼는데 박스 재고랑 수거 시간은 확인 안 했어요.",
              en: "We moved the cutoff, yet nobody checked box stock or pickup time.",
            },
          },
          {
            time: "15:30",
            actor: { ko: "현석 · 진우 · 보람", en: "Hyunseok, Jinwoo & Boram" },
            action: {
              ko: "오후 주문이 또 하루 밀리며 급한 재점검 회의를 다시 잡게 됨",
              en: "Watches afternoon shipments slip another day and re-books a review",
            },
            verbChip: {
              ko: "출고 재지연·긴급 재점검",
              en: "Shipments slip, re-meets",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "박스 재고와 수거 시간을 먼저 확인하면 마감 변경 효과가 당일 바로 나와요.",
          en: "Checking boxes and pickup first makes the new cutoff hold on day one.",
        },
        savedLabel: {
          ko: "재지연·재점검 회의 예방",
          en: "Prevents repeat late shipments",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "보람 · 진우", en: "Boram & Jinwoo" },
            action: {
              ko: "주문 마감 변경 전에 창고 박스 재고와 택배 수거 시간을 먼저 확인함",
              en: "Checks packing box stock and courier pickup timing before changing cutoff",
            },
            verbChip: {
              ko: "박스·수거 시간 먼저 확인",
              en: "Checks stock & pickup first",
            },
          },
          {
            time: "10:15",
            actor: { ko: "현석", en: "Hyunseok" },
            action: {
              ko: "확인된 박스 물량과 수거 시각에 맞춰 마감 시간을 한 번에 공지함",
              en: "Posts one cutoff rule matched to real box stock and pickup time",
            },
            verbChip: {
              ko: "현장 기준 맞춰 마감 공지",
              en: "Posts verified cutoff rule",
            },
          },
          {
            time: "14:00",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "송장 출력과 택배 상차가 막힘없이 제때 마무리됨",
              en: "Finishes label printing and courier loading smoothly on schedule",
            },
            verbChip: {
              ko: "막힘없이 제때 출고 완료",
              en: "Loads shipments on time",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "마감 변경 안내를 올리되 당일 창고 박스·수거 점검을 함께 고정하면 속도와 현장을 같이 챙겨요.",
          en: "Posting the cutoff update alongside a locked same-day warehouse check keeps speed safe.",
        },
        savedLabel: {
          ko: "즉시 공지·당일 창고 병목 차단",
          en: "Posts fast with same-day check",
        },
        beats: [
          {
            time: "09:00",
            actor: { ko: "진우", en: "Jinwoo" },
            action: {
              ko: "마감 변경 안내를 먼저 올리고 당일 창고 합동 점검 시각을 함께 고정함",
              en: "Posts the cutoff update while locking a same-day warehouse check",
            },
            verbChip: {
              ko: "마감 공지 + 당일 창고 점검",
              en: "Posts cutoff + same-day check",
            },
          },
          {
            time: "10:30",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "오전 중 박스 재고와 택배 수거 시간을 확인해 부족분을 바로 보충함",
              en: "Verifies box stock and pickup window in the morning and restocks gaps",
            },
            verbChip: {
              ko: "당일 오전 박스·수거 확인",
              en: "Verifies stock & pickup",
            },
          },
          {
            time: "14:00",
            actor: { ko: "보람 · 진우", en: "Boram & Jinwoo" },
            action: {
              ko: "출고 지연 없이 오후 택배 상차를 제시간에 마무리함",
              en: "Clears afternoon courier loading right on schedule",
            },
            verbChip: {
              ko: "지연 없이 오후 상차 완료",
              en: "Clears afternoon loading",
            },
          },
        ],
      },
    },
    "topic-2": {
      split: {
        summaryLine: {
          ko: "대량 주문 미리 알림이 다음 달로 밀리면 이번 주에도 마감 직전 주문이 몰려요.",
          en: "Pushing bulk-order alerts to next month leaves this week exposed.",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "다은", en: "Daeun" },
            action: {
              ko: "바뀐 마감 안내만 공지하고 대량 주문 알림은 다음 달 목록에 둠",
              en: "Posts only the earlier cutoff notice and leaves alerts for next month",
            },
            verbChip: {
              ko: "알림 빼고 마감 안내만 공지",
              en: "Posts cutoff without alert",
            },
          },
          {
            time: "13:10",
            actor: { ko: "진우", en: "Jinwoo" },
            action: {
              ko: "예고 없는 대량 주문이 마감 직전 다시 들어와 송장 출력이 밀림",
              en: "Gets another surprise bulk batch right before cutoff, jamming labels",
            },
            verbChip: {
              ko: "예고 없는 대량 주문 몰림",
              en: "Surprise bulk batch hits",
            },
            quote: {
              ko: "마감 시간만 바꿨는데 이번 주에도 대량 주문 예고가 없네요.",
              en: "We moved the cutoff, yet bulk batches still arrive with no heads-up.",
            },
          },
          {
            time: "14:50",
            actor: { ko: "다은 · 진우", en: "Daeun & Jinwoo" },
            action: {
              ko: "주문 팀과 물류 팀이 다시 누구 탓인지 따지며 오후 대응이 늦어짐",
              en: "Slips back into blame over notice rules while orders pile up",
            },
            verbChip: {
              ko: "팀 간 마찰·출고 대응 지연",
              en: "Friction slows afternoon",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "정식 알림 전 간단한 미리 알림 한 줄만 두면 이번 주 충돌을 바로 막아요.",
          en: "A simple heads-up alert this week closes the gap until full rules ship.",
        },
        savedLabel: {
          ko: "기습 대량 주문·팀 마찰 예방",
          en: "Prevents surprise batch jams",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "다은", en: "Daeun" },
            action: {
              ko: "마감 안내와 함께 대량 주문 시 채팅으로 미리 알리는 한 줄을 적용함",
              en: "Pairs the new cutoff notice with a quick chat heads-up for bulk orders",
            },
            verbChip: {
              ko: "간단한 미리 알림 먼저 적용",
              en: "Adds quick chat heads-up",
            },
          },
          {
            time: "11:45",
            actor: { ko: "다은 · 진우", en: "Daeun & Jinwoo" },
            action: {
              ko: "오후 대량 주문 예고를 미리 주고받아 송장 출력을 나눠 처리함",
              en: "Shares the afternoon bulk batch early so label printing splits cleanly",
            },
            verbChip: {
              ko: "대량 주문 예고·분산 처리",
              en: "Splits bulk batch early",
            },
          },
          {
            time: "14:00",
            actor: { ko: "진우", en: "Jinwoo" },
            action: {
              ko: "밀린 주문 없이 정해진 시각에 출고를 마무리함",
              en: "Clears afternoon shipping right on time with zero backlog",
            },
            verbChip: {
              ko: "밀림 없이 정시 출고 끝",
              en: "Ships on time, no backlog",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "마감 안내는 먼저 올리되 매일 오후 대량 주문 한 줄 점검을 붙이면 이번 주 공백을 막아요.",
          en: "Posting the notice now with a quick daily afternoon bulk check covers this week.",
        },
        savedLabel: {
          ko: "안내 속도 유지·일일 대량 점검",
          en: "Fast notice + daily bulk check",
        },
        beats: [
          {
            time: "09:20",
            actor: { ko: "다은", en: "Daeun" },
            action: {
              ko: "바뀐 마감 안내를 먼저 올리고 매일 정오 대량 주문 점검을 함께 잡음",
              en: "Posts the cutoff update while adding a daily midday bulk-order check",
            },
            verbChip: {
              ko: "마감 공지 + 일일 주문 점검",
              en: "Posts cutoff + daily check",
            },
          },
          {
            time: "12:00",
            actor: { ko: "다은 · 진우", en: "Daeun & Jinwoo" },
            action: {
              ko: "점심 직후 대량 주문 유무를 한 줄로 확인해 오후 물량을 미리 조정함",
              en: "Confirms midday bulk batches in one line to pace afternoon packing",
            },
            verbChip: {
              ko: "정오 대량 주문 한 줄 확인",
              en: "Checks bulk batch at noon",
            },
          },
          {
            time: "14:00",
            actor: { ko: "진우", en: "Jinwoo" },
            action: {
              ko: "예고 없는 몰림 없이 당일 출고를 차분하게 마침",
              en: "Finishes daily shipping smoothly with no surprise surge",
            },
            verbChip: {
              ko: "기습 몰림 없이 출고 완료",
              en: "Clears shipping smoothly",
            },
          },
        ],
      },
    },
    "topic-3": {
      split: {
        summaryLine: {
          ko: "말이 끊긴 창고 확인을 할 일에서 빼면 똑같은 병목이 다음 점검까지 숨어 있어요.",
          en: "Dropping the cut-off warehouse check leaves the same bottleneck hidden.",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "현석", en: "Hyunseok" },
            action: {
              ko: "창고 항목 없이 마감 안내 공유만 완료된 것으로 점검을 닫음",
              en: "Closes out the review actions with only the cutoff notice listed",
            },
            verbChip: {
              ko: "창고 항목 빼고 점검 종료",
              en: "Closes without stock task",
            },
          },
          {
            time: "13:30",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "지난주에 꺼내려던 택배 수거 일정 변경이 반영되지 않아 대기 발생함",
              en: "Hits the same unlogged courier window clash with no task owner",
            },
            verbChip: {
              ko: "수거 일정 누락·현장 대기",
              en: "Unlogged pickup clash hits",
            },
            quote: {
              ko: "저번 회의 때 말하려던 수거 시간 얘기가 할 일에 빠져 있었어요.",
              en: "The pickup-window issue I tried to raise never made the action list.",
            },
          },
          {
            time: "16:00",
            actor: { ko: "현석 · 보람", en: "Hyunseok & Boram" },
            action: {
              ko: "출고 지연 원인을 처음부터 다시 조사하느라 하루가 더 걸림",
              en: "Spends an extra day re-investigating a problem already spotted once",
            },
            verbChip: {
              ko: "같은 원인 하루 더 재조사",
              en: "Re-investigates same snag",
            },
          },
        ],
      },
      repaired: {
        summaryLine: {
          ko: "창고 확인 할 일 한 줄을 적어두면 조용히 지나간 원인을 놓치지 않아요.",
          en: "Logging the warehouse check keeps quiet bottlenecks from slipping twice.",
        },
        savedLabel: {
          ko: "누락 원인 재발·재조사 예방",
          en: "Prevents missed bottlenecks from recurring",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "현석", en: "Hyunseok" },
            action: {
              ko: "후속 목록에 창고 박스 재고와 택배 수거 시간 확인 할 일을 추가함",
              en: "Adds a separate follow-up task for box stock and courier pickup",
            },
            verbChip: {
              ko: "창고 확인 할 일 먼저 등록",
              en: "Logs warehouse task first",
            },
          },
          {
            time: "10:40",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "바뀐 수거 시각과 부족한 박스 수량을 팀 채널에 미리 공유함",
              en: "Shares actual pickup timing and box quantities ahead of shipping",
            },
            verbChip: {
              ko: "수거 시각·박스 수량 공유",
              en: "Shares pickup & box count",
            },
          },
          {
            time: "14:00",
            actor: { ko: "현석 · 보람", en: "Hyunseok & Boram" },
            action: {
              ko: "다음 정기 점검에서 확인 완료 상태로 깔끔하게 마무리함",
              en: "Checks off the warehouse risk cleanly at the next review",
            },
            verbChip: {
              ko: "누락 원인 없이 깔끔 완료",
              en: "Closes warehouse check",
            },
          },
        ],
      },
      repairedParallel: {
        summaryLine: {
          ko: "안내는 예정대로 공유하되 다음 주 첫 안건에 창고 확인을 예약해 두면 놓치지 않아요.",
          en: "Sharing the notice now while pinning warehouse checks to next week's top agenda prevents drops.",
        },
        savedLabel: {
          ko: "공유 유지·다음 점검 첫 안건 확보",
          en: "Keeps pace + pins next review item",
        },
        beats: [
          {
            time: "09:05",
            actor: { ko: "현석", en: "Hyunseok" },
            action: {
              ko: "마감 안내를 공유하면서 다음 주 정기 점검 첫 안건에 창고 확인을 고정함",
              en: "Shares the notice and pins box stock & pickup to next week's top agenda",
            },
            verbChip: {
              ko: "안내 공유 + 다음 점검 예약",
              en: "Shares + pins next agenda",
            },
          },
          {
            time: "11:00",
            actor: { ko: "보람", en: "Boram" },
            action: {
              ko: "다음 주 점검 전까지 수거 시간 변동 기록을 한 줄로 모아 둠",
              en: "Logs courier pickup shifts in one line ahead of next week's check-in",
            },
            verbChip: {
              ko: "수거 변동 기록 미리 정리",
              en: "Logs pickup shifts early",
            },
          },
          {
            time: "14:00",
            actor: { ko: "현석 · 보람", en: "Hyunseok & Boram" },
            action: {
              ko: "다음 정기 점검 첫 순서로 창고 원인을 놓치지 않고 바로 확인함",
              en: "Reviews the warehouse bottleneck first thing next week",
            },
            verbChip: {
              ko: "다음 점검 첫 순서로 해결",
              en: "Resolves first next week",
            },
          },
        ],
      },
    },
  },
};

const PRESET_TRACK_LABELS: Record<
  string,
  Record<string, { split: LocalizedText; repaired: LocalizedText }>
> = {
  "pilot-direction": {
    "topic-1": {
      split: {
        ko: "먼저 확인하면 엇갈림을 줄일 수 있어요",
        en: "Checking first avoids the clash",
      },
      repaired: { ko: "확인 뒤 전달", en: "Ready handoff" },
    },
    "topic-2": {
      split: {
        ko: "약도를 같이 붙이면 엇갈림을 줄일 수 있어요",
        en: "Adding directions avoids the clash",
      },
      repaired: { ko: "확인 뒤 안내 완료", en: "Ready handoff" },
    },
    "topic-3": {
      split: {
        ko: "정원을 먼저 정하면 엇갈림을 줄일 수 있어요",
        en: "Setting the cap first avoids the clash",
      },
      repaired: { ko: "기준 설정 뒤 공개", en: "Ready handoff" },
    },
  },
  "design-critique": {
    "topic-1": {
      split: {
        ko: "짧은 안을 먼저 보면 엇갈림을 줄일 수 있어요",
        en: "Reviewing a shorter draft first avoids the clash",
      },
      repaired: { ko: "비교 뒤 게시", en: "Ready handoff" },
    },
    "topic-2": {
      split: { ko: "미룰 기준이 먼저였어요", en: "Needed before load" },
      repaired: { ko: "기준 공유 뒤 조정", en: "Ready handoff" },
    },
    "topic-3": {
      split: { ko: "편집 범위가 먼저였어요", en: "Needed before draft" },
      repaired: { ko: "분담 뒤 전달", en: "Ready handoff" },
    },
  },
  "advisor-scope": {
    "topic-1": {
      split: { ko: "일정 조정이 먼저였어요", en: "Needed before prep" },
      repaired: { ko: "분담 뒤 확정", en: "Ready handoff" },
    },
    "topic-2": {
      split: { ko: "건너뛸 순서가 먼저였어요", en: "Needed before print" },
      repaired: { ko: "우선순위 뒤 확정", en: "Ready handoff" },
    },
    "topic-3": {
      split: { ko: "전환 기준일이 먼저였어요", en: "Needed before waiting" },
      repaired: { ko: "기준일 뒤 마무리", en: "Ready handoff" },
    },
  },
  "incident-retro": {
    "topic-1": {
      split: { ko: "창고 확인이 먼저였어요", en: "Needed before cutoff" },
      repaired: { ko: "확인 뒤 공지", en: "Ready handoff" },
    },
    "topic-2": {
      split: { ko: "미리 알림이 먼저였어요", en: "Needed this week" },
      repaired: { ko: "알림 공유 뒤 처리", en: "Ready handoff" },
    },
    "topic-3": {
      split: { ko: "할 일 등록이 먼저였어요", en: "Needed before close" },
      repaired: { ko: "확인 결과 전달", en: "Ready handoff" },
    },
  },
};

function shortenBeatForTrack(text: string, maxLen = 28): string {
  const clean = text.replace(/\s+/g, " ").trim().replace(/[.。]+$/g, "");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

function buildTomorrowTrackFromBeats(params: {
  mode: "split" | "repaired";
  beats: TomorrowBeat[];
  splitLinkLabel: string;
  repairedLinkLabel: string;
  lang: "en" | "ko";
}): TomorrowTrack {
  const { mode, beats, splitLinkLabel, repairedLinkLabel, lang } = params;
  const ko = lang === "ko";
  const b0 = beats[0];
  const b1 = beats[1];
  const b2 = beats[2];
  const clockLabels: [string, string, string] = [b0.time, b1.time, b2.time];

  const actor0 = b0.actor.trim();
  const actor1Raw = b1.actor.trim();
  const actor2Raw = b2.actor.trim();

  const labelOf = (beat: TomorrowBeat): string =>
    beat.verbChip?.trim()
      ? shortenBeatForTrack(beat.verbChip, 34)
      : shortenBeatForTrack(beat.action);

  if (mode === "split") {
    const actor1 =
      actor1Raw.toLowerCase() === actor0.toLowerCase()
        ? ko
          ? "확인 담당"
          : "Check side"
        : actor1Raw;
    return {
      clockLabels,
      rails: [
        {
          actor: actor0,
          steps: [
            {
              slot: 0,
              time: b0.time,
              label: labelOf(b0),
              tone: b0.tone,
            },
            {
              slot: 2,
              time: b2.time,
              label: labelOf(b2),
              tone: b2.tone,
            },
          ],
        },
        {
          actor: actor1,
          steps: [
            {
              slot: 1,
              time: b1.time,
              label: labelOf(b1),
              tone: b1.tone,
            },
          ],
        },
      ],
      dependencyLink: {
        fromRail: 1,
        fromSlot: 1,
        toRail: 0,
        toSlot: 0,
        direction: "backward",
        label: splitLinkLabel,
      },
    };
  }

  // Repaired mode — always forward handoff
  if (actor0.toLowerCase() === actor2Raw.toLowerCase()) {
    const actor1 =
      actor1Raw.toLowerCase() === actor0.toLowerCase()
        ? ko
          ? "검토 담당"
          : "Review side"
        : actor1Raw;
    return {
      clockLabels,
      rails: [
        {
          actor: actor0,
          steps: [
            {
              slot: 0,
              time: b0.time,
              label: labelOf(b0),
              tone: "resolved",
            },
            {
              slot: 2,
              time: b2.time,
              label: labelOf(b2),
              tone: "resolved",
            },
          ],
        },
        {
          actor: actor1,
          steps: [
            {
              slot: 1,
              time: b1.time,
              label: labelOf(b1),
              tone: "resolved",
            },
          ],
        },
      ],
      dependencyLink: {
        fromRail: 1,
        fromSlot: 1,
        toRail: 0,
        toSlot: 2,
        direction: "forward",
        label: repairedLinkLabel,
      },
    };
  }

  return {
    clockLabels,
    rails: [
      {
        actor: actor0,
        steps: [
          {
            slot: 0,
            time: b0.time,
            label: labelOf(b0),
            tone: "resolved",
          },
          {
            slot: 1,
            time: b1.time,
            label: labelOf(b1),
            tone: "resolved",
          },
        ],
      },
      {
        actor: actor2Raw,
        steps: [
          {
            slot: 2,
            time: b2.time,
            label: labelOf(b2),
            tone: "resolved",
          },
        ],
      },
    ],
    dependencyLink: {
      fromRail: 0,
      fromSlot: 1,
      toRail: 1,
      toSlot: 2,
      direction: "forward",
      label: repairedLinkLabel,
    },
  };
}

export function buildTomorrowStoryboard(params: {
  presetId: string;
  row: DecisionLedgerRow;
  collision?: RowCollisionResult;
  audit: MinutesExecutionAudit;
  evaluation?: RowRepairEvaluation;
  customRewrite?: string | null;
  liveRedline?: LiveRedlineEvaluation | null;
  turns: TranscriptTurn[];
  protectSpeakerNames?: boolean;
  verificationStage?: VerificationStage;
  verificationState?: RowVerificationState | null;
  lang: "en" | "ko";
}): TomorrowStoryboard {
  const {
    presetId,
    row,
    audit,
    evaluation,
    customRewrite,
    liveRedline,
    turns,
    protectSpeakerNames = false,
    verificationStage,
    verificationState = null,
    lang,
  } = params;
  const ko = lang === "ko";

  const evaluatedCustomRewrite =
    !liveRedline && customRewrite && customRewrite.trim().length > 0
      ? evaluateLiveMinutesRewrite({
          presetId,
          row,
          slots: audit.slots,
          draftText: customRewrite,
          lang,
        })
      : null;

  const effectiveRedline = liveRedline ?? evaluatedCustomRewrite;

  const coveredByEval = new Set(
    (evaluation?.activePatches ?? []).map((p) => p.conditionId),
  );
  const rewriteActive = Boolean(effectiveRedline?.isEdited);
  const rewriteContradicted = Boolean(effectiveRedline?.hasContradiction);
  const coveredByRedline = new Set(
    rewriteActive && !rewriteContradicted
      ? effectiveRedline!.checks
          .filter((c) => c.satisfied && c.conditionId)
          .map((c) => c.conditionId as string)
      : [],
  );
  const totalOpenCount = row.openConditions.length;
  const rawCoveredCount = rewriteActive
    ? rewriteContradicted
      ? 0
      : totalOpenCount > 0
        ? row.openConditions.filter((c) => coveredByRedline.has(c.id)).length
        : effectiveRedline?.allClosed
          ? 1
          : 0
    : totalOpenCount > 0
      ? row.openConditions.filter((c) => coveredByEval.has(c.id)).length
      : 0;
  const coveredOpenCount =
    !evaluation &&
    !rewriteActive &&
    audit.verdict === "repaired" &&
    totalOpenCount > 0
      ? totalOpenCount
      : rawCoveredCount;
  const allOpenCovered = rewriteActive
    ? !rewriteContradicted &&
      (totalOpenCount > 0
        ? row.openConditions.every((c) => coveredByRedline.has(c.id))
        : true)
    : totalOpenCount > 0
      ? row.openConditions.every((c) => coveredByEval.has(c.id))
      : false;
  // An active edited rewrite supersedes stale card selections on the same row.
  const hasConflict =
    !rewriteActive && Boolean(evaluation?.hasInternalOrderConflict);
  const isZeroOpenAligned =
    totalOpenCount === 0 &&
    !hasConflict &&
    !rewriteContradicted &&
    row.ledgerStatus !== "contested";
  const verificationOpen = Boolean(
    verificationState && verificationState.stage === "open",
  );
  const repaired =
    !hasConflict &&
    !rewriteContradicted &&
    !verificationOpen &&
    (isZeroOpenAligned ||
      (totalOpenCount > 0
        ? allOpenCovered ||
          (!evaluation && !rewriteActive && audit.verdict === "repaired")
        : audit.verdict === "repaired" || allOpenCovered));

  const activePatches = evaluation?.activePatches ?? [];
  const selectedOptionIds = activePatches.map((p) => p.selectedOption.id);
  const isParallelPosture =
    !hasConflict &&
    !rewriteActive &&
    activePatches.length > 0 &&
    activePatches.every((p) => p.selectedOption.posture === "parallel");

  const effectiveStage: VerificationStage =
    verificationStage ??
    verificationState?.stage ??
    (hasConflict || rewriteContradicted
      ? "open"
      : row.resolution.status === "resolved"
        ? "self-marked"
        : repaired
          ? "model-aligned"
          : "open");
  const isHypothetical = effectiveStage !== "recheck-verified";
  const sourceLabel =
    effectiveStage === "recheck-verified"
      ? ko
        ? "팀 재확인 완료"
        : "Re-verified order"
      : effectiveStage === "self-marked"
        ? ko
          ? "직접 완료 표시 · 팀 재확인 전"
          : "Marked done · awaiting team recheck"
        : effectiveStage === "model-aligned"
          ? ko
            ? "예상 시뮬레이션 · 팀 재확인 전"
            : "Expected order · awaiting recheck"
          : ko
            ? "예상 엇갈림 · 회의록 기준"
            : "Expected split · based on minutes";

  const effectivePresetId = resolveEffectivePresetId(presetId, {
    turns,
    speakers: [],
  });

  const MASKED_ALIAS_RE = /^(?:참석자|Participant)\s+[A-Z]+$/i;
  const rawSpeakerCandidates =
    turns.length > 0
      ? turns.map((t) => t.speaker)
      : audit.readings.map((r) => r.speaker);
  const allSpeakers = Array.from(
    new Set(
      rawSpeakerCandidates
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !MASKED_ALIAS_RE.test(s)),
    ),
  );
  const aliasMap = protectSpeakerNames
    ? buildLockedSpeakerAliasMap(allSpeakers, lang)
    : {};

  const mask = (text: string): string =>
    protectSpeakerNames
      ? maskLockedSpeakerNamesInText(text, allSpeakers, lang, aliasMap)
      : text;

  const presetSpec =
    effectivePresetId !== "custom"
      ? PRESET_STORYBOARDS[effectivePresetId]?.[row.topicId] ??
        PRESET_STORYBOARDS[effectivePresetId]?.[`topic-${row.order}`]
      : undefined;

  const presetTrackSpec =
    effectivePresetId !== "custom"
      ? PRESET_TRACK_LABELS[effectivePresetId]?.[row.topicId] ??
        PRESET_TRACK_LABELS[effectivePresetId]?.[`topic-${row.order}`]
      : undefined;
  const splitLinkLabel = mask(
    presetTrackSpec?.split[lang] ??
      (ko
        ? "먼저 확인하면 엇갈림을 줄일 수 있어요"
        : "Checking first avoids the clash"),
  );
  const repairedLinkLabel = mask(
    presetTrackSpec?.repaired[lang] ??
      (ko ? "확인 뒤 전달" : "Ready handoff"),
  );

  if (presetSpec) {
    if (repaired) {
      let repSpec: StoryboardRepairedSpec = isParallelPosture
        ? presetSpec.repairedParallel
        : presetSpec.repaired;
      if (presetSpec.repairedByOptionId) {
        if (!rewriteActive) {
          for (const optId of selectedOptionIds) {
            if (presetSpec.repairedByOptionId[optId]) {
              repSpec = presetSpec.repairedByOptionId[optId];
              break;
            }
          }
        } else if (effectiveRedline?.draftText) {
          const rewriteText = effectiveRedline.draftText;
          if (
            /(?:10\s*(?:분|min)|q\s*&\s*a|현장\s*질문\s*시간|질문\s*시간\s*10분)/i.test(
              rewriteText,
            ) &&
            !/(?:5\s*(?:분|min)|채팅|chat|thread)/i.test(rewriteText) &&
            presetSpec.repairedByOptionId["rewrite-10m-qa"]
          ) {
            repSpec = presetSpec.repairedByOptionId["rewrite-10m-qa"];
          }
        }
      }
      const beats: TomorrowBeat[] = repSpec.beats.map((b) => ({
        time: b.time,
        actor: mask(b.actor[lang]),
        action: mask(b.action[lang]),
        verbChip: mask(b.verbChip[lang]),
        tone: "resolved" as const,
      }));
      return {
        mode: "repaired",
        summaryLine: mask(repSpec.summaryLine[lang]),
        savedLabel: mask(repSpec.savedLabel[lang]),
        beats,
        verificationStage: effectiveStage,
        isHypothetical,
        sourceLabel,
        coveredOpenCount,
        totalOpenCount,
        hasOrderConflict: hasConflict,
        track: buildTomorrowTrackFromBeats({
          mode: "repaired",
          beats,
          splitLinkLabel,
          repairedLinkLabel,
          lang,
        }),
      };
    }
    const beats: TomorrowBeat[] = presetSpec.split.beats.map((b, idx) => ({
      time: b.time,
      actor: mask(b.actor[lang]),
      action: mask(b.action[lang]),
      verbChip: mask(b.verbChip[lang]),
      tone: idx === 0 ? ("neutral" as const) : ("friction" as const),
      ...(b.quote ? { quote: mask(b.quote[lang]) } : {}),
    }));
    return {
      mode: "split",
      summaryLine: mask(presetSpec.split.summaryLine[lang]),
      beats,
      verificationStage: effectiveStage,
      isHypothetical,
      sourceLabel,
      coveredOpenCount,
      totalOpenCount,
      hasOrderConflict: hasConflict,
      track: buildTomorrowTrackFromBeats({
        mode: "split",
        beats,
        splitLinkLabel,
        repairedLinkLabel,
        lang,
      }),
    };
  }

  // Honest custom transcript fallback — zero fabricated quotes and zero overclaims!
  const mineActor =
    audit.primaryPair?.mine.speaker ?? (ko ? "진행 담당" : "Lead side");
  const otherActor =
    audit.primaryPair?.counterpart.speaker ?? (ko ? "확인 담당" : "Check side");
  const openLabel =
    row.openConditions[0]?.label ??
    (ko ? "세부 확인 기준" : "open check details");
  const patchStep =
    evaluation?.composedTrack?.firstStep ??
    (effectiveRedline?.addedDeltaText
      ? effectiveRedline.addedDeltaText.slice(0, 60)
      : openLabel);

  if (repaired) {
    if (isZeroOpenAligned && !rewriteActive) {
      const alignedSavedLabel = isHypothetical
        ? ko
          ? "열린 확인 조건 없음 · 바로 실행 가능"
          : "No open gaps · ready to execute"
        : ko
          ? "팀 재확인 완료 · 실행 순서 일치"
          : "Re-verified · execution order aligned";
      const alignedBeats: TomorrowBeat[] = [
        {
          time: "09:10",
          actor: mask(mineActor),
          action: mask(
            ko
              ? "합의된 회의록 내용대로 예정된 작업을 바로 시작함"
              : "Starts the agreed work directly from the clear minutes line",
          ),
          verbChip: mask(ko ? "합의대로 바로 시작" : "Starts as agreed"),
          tone: "resolved",
        },
        {
          time: "10:15",
          actor: mask(otherActor),
          action: mask(
            ko
              ? "빠진 전제 조건 없이 같은 일정과 기준에 맞춰 후속 작업을 이어감"
              : "Follows along on the same schedule with no missing prerequisites",
          ),
          verbChip: mask(ko ? "같은 기준으로 이어감" : "Follows same schedule"),
          tone: "resolved",
        },
        {
          time: "11:00",
          actor: mask(`${mineActor} · ${otherActor}`),
          action: mask(
            ko
              ? "중간 멈춤이나 되돌림 없이 예정된 일정대로 마무리함"
              : "Wraps up on schedule with no pauses or rework",
          ),
          verbChip: mask(ko ? "일정대로 깔끔히 마무리" : "Wraps up on schedule"),
          tone: "resolved",
        },
      ];
      return {
        mode: "repaired",
        summaryLine: mask(
          isHypothetical
            ? ko
              ? "회의록에서 빠진 실행 조건이 보이지 않아 예정대로 진행할 수 있어요 (필요하면 팀 재확인)."
              : "No open execution gaps appear in the notes; work can proceed as written (optional team recheck)."
            : ko
              ? "팀 재확인까지 마쳐 예정된 실행 순서가 하나로 맞춰졌어요."
              : "Team recheck confirmed everyone is aligned to proceed as written.",
        ),
        savedLabel: mask(alignedSavedLabel),
        beats: alignedBeats,
        verificationStage: effectiveStage,
        isHypothetical,
        sourceLabel,
        coveredOpenCount: 0,
        totalOpenCount: 0,
        hasOrderConflict: false,
        track: buildTomorrowTrackFromBeats({
          mode: "repaired",
          beats: alignedBeats,
          splitLinkLabel,
          repairedLinkLabel: mask(ko ? "예정대로 진행" : "Proceeds as agreed"),
          lang,
        }),
      };
    }

    const savedLabel = isHypothetical
      ? ko
        ? "예상 혼선 예방 · 팀 재확인 전"
        : "Expected split reduced · awaiting recheck"
      : ko
        ? "팀 재확인 완료 · 실행 순서 일치"
        : "Re-verified · execution order aligned";
    const beats: TomorrowBeat[] = isParallelPosture
      ? [
          {
            time: "09:10",
            actor: mask(mineActor),
            action: mask(
              ko
                ? `예정 작업을 병행 준비하고 실행 직전 기준(${patchStep}) 점검을 배치함`
                : `Prepares work in parallel while booking a pre-launch check (${patchStep})`,
            ),
            verbChip: mask(
              ko ? "병행 준비 + 직전 점검" : "Starts prep + pre-check",
            ),
            tone: "resolved",
          },
          {
            time: "10:15",
            actor: mask(otherActor),
            action: mask(
              ko
                ? `실행 직전 보완된 기준(${patchStep})을 빠르게 확인해 공유함`
                : `Completes the quick pre-launch check (${patchStep}) and shares status`,
            ),
            verbChip: mask(
              ko ? "직전 기준 빠르게 확인" : "Runs quick pre-check",
            ),
            tone: "resolved",
          },
          {
            time: "11:00",
            actor: mask(mineActor),
            action: mask(
              isHypothetical
                ? ko
                  ? "점검 통과 직후 지연 없이 예정된 실행으로 바로 이어갈 수 있어요"
                  : "Can ship right after the check passes once the team confirms"
                : ko
                  ? "점검 통과 직후 지연 없이 예정된 실행을 깔끔하게 마무리함"
                  : "Ships cleanly right after the check passes",
            ),
            verbChip: mask(
              ko ? "점검 통과 직후 실행" : "Ships right after check",
            ),
            tone: "resolved",
          },
        ]
      : [
          {
            time: "09:10",
            actor: mask(otherActor),
            action: mask(
              ko
                ? `보완된 기준(${patchStep})을 먼저 확인함`
                : `Starts with the added check (${patchStep}) first`,
            ),
            verbChip: mask(
              toConciseVerbChip(
                ko ? `${patchStep} 먼저 확인` : `Checks ${patchStep} first`,
                lang,
              ),
            ),
            tone: "resolved",
          },
          {
            time: "10:15",
            actor: mask(`${mineActor} · ${otherActor}`),
            action: mask(
              ko
                ? "확인 결과를 한 줄로 공유해 다음 실행 단계를 맞춤"
                : "Shares the check result in one line to align next steps",
            ),
            verbChip: mask(
              ko ? "확인 결과 한 줄 공유" : "Shares check result",
            ),
            tone: "resolved",
          },
          {
            time: "11:00",
            actor: mask(mineActor),
            action: mask(
              isHypothetical
                ? ko
                  ? "팀 확인 뒤 되돌아가는 수정 없이 예정된 작업을 이어갈 수 있어요"
                  : "Can move ahead smoothly once the team confirms the added check"
                : ko
                  ? "되돌아가는 수정 없이 예정된 작업을 깔끔하게 이어감"
                  : "Moves ahead smoothly with zero rollback or rush edits",
            ),
            verbChip: mask(
              ko ? "확인 뒤 예정 작업 진행" : "Moves ahead smoothly",
            ),
            tone: "resolved",
          },
        ];
    return {
      mode: "repaired",
      summaryLine: mask(
        isParallelPosture
          ? isHypothetical
            ? ko
              ? "일정을 멈추지 않고 직전 점검을 붙여 순서를 맞춰요 (팀 재확인 필요)"
              : "Keeps pace with a right-before-launch check (needs team recheck)"
            : ko
              ? "팀 재확인까지 마쳐 병행 준비와 직전 점검 순서가 하나로 맞춰졌어요."
              : "Team recheck confirmed the parallel prep and pre-check order."
          : isHypothetical
            ? ko
              ? "조건을 넣으면 예상 순서가 맞춰져요 (팀 재확인 필요)"
              : "Adding this condition lines up the expected order (needs team recheck)"
            : ko
              ? "팀 재확인까지 마쳐 다음 날 실행 순서가 하나로 맞춰졌어요."
              : "Team recheck confirmed the updated check aligns tomorrow's order.",
      ),
      savedLabel: mask(savedLabel),
      beats,
      verificationStage: effectiveStage,
      isHypothetical,
      sourceLabel,
      coveredOpenCount,
      totalOpenCount,
      hasOrderConflict: hasConflict,
      track: buildTomorrowTrackFromBeats({
        mode: "repaired",
        beats,
        splitLinkLabel,
        repairedLinkLabel,
        lang,
      }),
    };
  }

  const beats: TomorrowBeat[] = [
    {
      time: "09:10",
      actor: mask(mineActor),
      action: mask(
        ko
          ? "회의록 요약만 보고 예정된 작업을 바로 시작함"
          : "Starts work right away from the short minutes line",
      ),
      verbChip: mask(ko ? "회의록대로 바로 시작" : "Starts work right away"),
      tone: "neutral",
    },
    {
      time: "09:45",
      actor: mask(otherActor),
      action: mask(
        ko
          ? `${openLabel} 기준이 아직 정해지지 않아 진행 중 멈춤이 생김`
          : `Pauses after hitting unsettled details around ${openLabel}`,
      ),
      verbChip: mask(
        toConciseVerbChip(
          ko ? `${openLabel} 미정으로 멈춤` : `Pauses on ${openLabel}`,
          lang,
        ),
      ),
      tone: "friction",
    },
    {
      time: "11:00",
      actor: mask(`${mineActor} · ${otherActor}`),
      action: mask(
        ko
          ? "서로 다른 가정을 맞추느라 오전 일정이 밀리고 다시 논의함"
          : "Spends the late morning aligning assumptions and re-doing steps",
      ),
      verbChip: mask(ko ? "가정 맞추려 다시 논의" : "Re-aligns steps mid-morning"),
      tone: "friction",
    },
  ];

  return {
    mode: "split",
    summaryLine: mask(
      ko
        ? `${openLabel} 기준이 비어 있어 내일 오전 각자 다른 순서로 움직이기 쉬워요.`
        : `With ${openLabel} left open, tomorrow can easily split into two orders.`,
    ),
    beats,
    verificationStage: effectiveStage,
    isHypothetical,
    sourceLabel,
    coveredOpenCount,
    totalOpenCount,
    hasOrderConflict: hasConflict,
    track: buildTomorrowTrackFromBeats({
      mode: "split",
      beats,
      splitLinkLabel,
      repairedLinkLabel,
      lang,
    }),
  };
}

type FollowUpSeriesSpec = {
  title: LocalizedText;
  subtitle: LocalizedText;
  transcript: LocalizedText;
};

export const FOLLOW_UP_SERIES_PRESETS: Record<string, FollowUpSeriesSpec> = {
  "pilot-direction": {
    title: {
      ko: "행사 전날 최종 점검 (2주차)",
      en: "Day-Before Event Check-In (Week 2)",
    },
    subtitle: {
      ko: "좌석·마이크 확인은 지켜졌지만, 인원 제한 초과 혼선이 실제로 터졌어요.",
      en: "Chair and mic checks held, while an unset guest cap caused overbooking.",
    },
    transcript: {
      ko: `[01:10] 태윤: 내일 고객 체험 행사 전날 점검 시작할게요. 먼저 라운지 준비 상황 어떻습니까?
[01:28] 지수: 어제 오전 두 시간 점검을 다 끝냈어요. 의자 배치랑 마이크 테스트까지 문제없이 완료했습니다.
[01:45] 민준: 다행이네요. 손님 주차랑 찾아오는 길 안내 문자는 언제 보낼까요?
[02:04] 태윤: 그건 아직 정리가 덜 됐으니 내일 아침에 문자로 따로 보내죠.
[02:20] 현아: 그런데 신청 링크를 인원 제한 없이 열어서 벌써 62명이 몰렸어요. 라운지는 40석이라 자리가 초과돼서 혼선이 생겼습니다.
[02:42] 지수: 지난주에 선착순 정원 기준 걸자고 했는데 결국 정원이 비어 있어서 문제가 터졌네요.
[03:05] 태윤: 급하게 대기 안내부터 돌려야겠네요. 아, 당일 현장 질문 받는 시간은 어떻게 넣을까요?
[03:22] 현아: 그 순서도 아직 못 맞췄으니 나중에 행사 시작 전에 짧게 맞춰보죠.
[03:40] 민준: 네, 일단 급한 대기 안내 문구부터 먼저 정리할게요.`,
      en: `[01:10] Taeyun: Let's run our day-before check for tomorrow's demo event. How is the lounge setup?
[01:28] Jisu: Finished the two-hour check yesterday morning. Seating layout and microphone tests are all confirmed ready.
[01:45] Minjun: Great. When should we send parking and entrance directions to guests?
[02:04] Taeyun: Still haven't finalized that map, so let's send it by text tomorrow morning.
[02:20] Hyunah: One urgent issue—we opened sign-ups with no headcount cap and 62 guests registered. The lounge only holds 40 seats, so it's overbooked and chaotic.
[02:42] Jisu: We flagged the guest cap last week and it slipped, so overflow hit us for real.
[03:05] Taeyun: Let's rush out a waitlist note first. Also, where does the guest Q&A slot go?
[03:22] Hyunah: Still haven't placed that slot—we can look at it later right before doors open.
[03:40] Minjun: Okay, I'll draft the urgent waitlist update first.`,
    },
  },
  "design-critique": {
    title: {
      ko: "봄맞이 이벤트 3일 차 점검 (2주차)",
      en: "Spring Sale Day-3 Check-In (Week 2)",
    },
    subtitle: {
      ko: "글 길이는 줄였지만, 팝업 닫기 이탈이 급증하고 수정 범위는 또 미뤄졌어요.",
      en: "Guide text was trimmed, pop-up closes spiked, and edit roles slipped again.",
    },
    transcript: {
      ko: `[01:05] 유나: 봄맞이 할인 이벤트 3일 차 반응 짧게 볼까요?
[01:22] 동현: 상단 3단계 참여 안내 글 길이는 두 줄로 줄여서 모바일 화면에 맞게 점검 완료했어요.
[01:40] 민서: 그런데 쿠폰 팝업은 들어오자마자 바로 닫고 나간 손님이 어제보다 급증했어요. 미룰 기준이 없어서 아직 못 옮겼습니다.
[02:02] 동현: 맞아요, 바로 닫는 비율이 너무 높아서 상품 둘러본 뒤로 바꿀지 문제가 커졌어요.
[02:20] 유나: 초안 문구랑 이미지 수정 범위 분담은 정리됐나요?
[02:38] 민서: 아직 못 나눴어요. 이번 주 바쁘니까 다음 점검 때 나중에 다시 얘기하죠.
[02:55] 유나: 알겠어요. 우선 급한 팝업 이탈 문제부터 오늘 중으로 다시 맞춰봅시다.
[03:10] 동현: 네, 클릭 기록 정리해서 바로 공유할게요.`,
      en: `[01:05] Yuna: Let's check day-three results for the spring sale page.
[01:22] Donghyun: We trimmed the top three-step guide down to two crisp lines and confirmed mobile layout is ready.
[01:40] Minseo: On the coupon pop-up, visitors closing it right away and leaving spiked yesterday. Without a hold rule, we never delayed it.
[02:02] Donghyun: True—immediate closes turned into a real drop-off problem right on the first screen.
[02:20] Yuna: Did we finalize the draft handoff timing and edit scope for copy and images?
[02:38] Minseo: Still haven't split that up. Let's push it to later at next week's check-in.
[02:55] Yuna: Okay, let's fix the urgent pop-up problem today first.
[03:10] Donghyun: Sounds good, I'll pull the click and close numbers now.`,
    },
  },
  "advisor-scope": {
    title: {
      ko: "워크숍 1주 전 중간 점검 (2주차)",
      en: "One-Week-Out Offsite Check-In (Week 2)",
    },
    subtitle: {
      ko: "퀴즈 자료는 정리됐지만, 강당 승인이 늦어져 대체 공간을 급히 찾는 중이에요.",
      en: "Quiz prep held, discussion skip order slipped, and hall approval delayed.",
    },
    transcript: {
      ko: `[01:08] 박팀장: 워크숍 1주 전인데 준비 상황 어때요?
[01:25] 성민: 저녁 팀 퀴즈 자료는 제가 맡아서 수정 완료했고, 기존 일정 하나 줄인 것도 반영 끝냈습니다.
[01:46] 서연: 감사합니다. 그런데 강당 예약 변경 승인이 1주일 넘게 지연돼서 문제가 생겼어요. 대체 공간 기준일이 없어서 지금 급히 빈 장소를 찾는 중입니다.
[02:08] 박팀장: 어이쿠, 전화만 해두고 마감 기준일을 안 잡아서 대관 혼선이 터졌네요.
[02:26] 성민: 오후 조별 토론 질문 건너뛸 우선순위는 정해졌나요?
[02:44] 서연: 그건 아직 못 정했어요. 금요일에 일정표 볼 때 나중에 같이 맞추죠.
[03:02] 박팀장: 좋아요, 일단 오늘 대체 공간부터 급히 확인해서 알려 주세요.
[03:18] 서연: 네, 바로 근처 회의실부터 알아보겠습니다.`,
      en: `[01:08] Manager Park: We are one week out from the offsite—how is prep looking?
[01:25] Sungmin: I finished updating the evening quiz slides, and trimming one existing item is completed and shared.
[01:46] Seoyeon: Thanks. The big issue is the venue hall approval got delayed past a week. With no backup room cutoff date, we are scrambling for a replacement space.
[02:08] Manager Park: That turned into a real snag because we only made a call without locking a backup cutoff date.
[02:26] Sungmin: Did we pick which afternoon discussion questions to skip if time runs over?
[02:44] Seoyeon: Still haven't decided that—let's push it to later during Friday's schedule review.
[03:02] Manager Park: Alright, let's urgently secure a backup room today first.
[03:18] Seoyeon: Okay, I'll check nearby rooms right away.`,
    },
  },
  "incident-retro": {
    title: {
      ko: "배송 마감 변경 1주 뒤 점검 (2주차)",
      en: "One-Week Post-Change Shipping Check-In (Week 2)",
    },
    subtitle: {
      ko: "택배 수거 시간 확인은 끝났지만, 대량 주문 알림은 또 미뤄졌고 박스 부족이 재발했어요.",
      en: "Pickup check held, bulk-order alert slipped again, and box shortage recurred.",
    },
    transcript: {
      ko: `[01:05] 현석: 배송 마감 시간 바꾸고 1주일 지났는데 어떤지 보죠.
[01:24] 진우: 주문 마감 공지는 제때 올렸고, 택배 수거 시간 공동 확인도 어제 마쳤습니다.
[01:46] 다은: 다행이네요. 다만 대량 주문 미리 알림 규칙은 이번 주에도 못 넣어서 다음 달로 또 미뤄졌습니다.
[02:05] 진우: 네, 정식 알림은 아직 여유가 없어서 나중에 다음 달에 보기로 했어요.
[02:24] 보람: 그리고 지난주에 할 일에서 빠졌던 창고 박스 재고 별도 확인이 안 돼서 어제 박스 부족으로 15건이 또 하루 밀렸습니다.
[02:45] 현석: 지난주 점검 때 창고 박스 후속 확인을 빼둔 탓에 배송 지연 문제가 그대로 재발했네요.
[03:04] 보람: 오늘 바로 박스 재고 발주부터 넣어야 내일 출고가 안 밀립니다.
[03:20] 현석: 알겠어요, 오늘 박스 발주 먼저 처리하고 다음 점검 안건에 고정해 둡시다.`,
      en: `[01:05] Hyunseok: It has been one week since we moved the order cutoff—how did it hold up?
[01:24] Jinwoo: We posted the earlier cutoff notice and completed our courier pickup window check yesterday.
[01:46] Daeun: Good to hear. The bulk-order alert still didn't fit this week, so it slipped to next month again.
[02:05] Jinwoo: Yeah, we still haven't added alert rules—let's look at it later next month.
[02:24] Boram: Because the separate warehouse box-stock follow-up task was left off last week, packing boxes ran short yesterday and 15 orders shipped a day late again.
[02:45] Hyunseok: That separate box-stock check got skipped, and the exact shipping delay hit us again.
[03:04] Boram: We need to reorder packing boxes today so tomorrow's dispatch doesn't stall.
[03:20] Hyunseok: Agreed—let's order boxes today and keep that follow-up task locked on our list.`,
    },
  },
};

export function getWeek2DemoPreset(
  presetId: string,
  lang: "en" | "ko",
): Week2DemoPreset {
  const resolved = FOLLOW_UP_SERIES_PRESETS[presetId]
    ? presetId
    : "pilot-direction";
  const spec = FOLLOW_UP_SERIES_PRESETS[resolved];
  return {
    presetId: resolved,
    title: spec.title[lang],
    subtitle: spec.subtitle[lang],
    transcript: spec.transcript[lang],
  };
}

const PRESET_DRIFT_MATCHERS: Record<string, { ko: RegExp; en: RegExp }> = {
  "pilot-cond-1": {
    ko: /(?:좌석|의자|마이크|음향)/,
    en: /(?:seating|chair|mic(?:rophone)?|sound)/i,
  },
  "pilot-cond-2": {
    ko: /(?:두\s*시간|2시간|오전.*점검|어제\s*오전)/,
    en: /(?:two[\s-]*hour|2[\s-]*hour|yesterday\s+morning)/i,
  },
  "pilot-cond-3": {
    ko: /(?:주차|찾아오는\s*길|출입구|약도)/,
    en: /(?:parking|entrance|directions?|map)/i,
  },
  "pilot-cond-4": {
    ko: /(?:선착순|인원\s*제한|정원|62명|40석|초과)/,
    en: /(?:headcount|guest\s+cap|overbook|62|40\s+seats|waitlist)/i,
  },
  "pilot-cond-5": {
    ko: /(?:질문\s*받는|현장\s*질문|Q&A|질문\s*시간)/,
    en: /(?:q\s*&\s*a|guest\s+q|question\s+slot)/i,
  },
  "critique-cond-1": {
    ko: /(?:3단계|글\s*길이|두\s*줄|2줄|모바일\s*화면)/,
    en: /(?:three[\s-]*step|3[\s-]*step|two\s+(?:crisp\s+)?lines|guide)/i,
  },
  "critique-cond-2": {
    ko: /(?:팝업|닫고\s*나간|바로\s*닫|미룰\s*기준)/,
    en: /(?:pop[\s-]*up|closing\s+it|immediate\s+close|hold\s+rule)/i,
  },
  "critique-cond-3": {
    ko: /(?:초안|문구.{0,8}이미지|수정\s*범위|분담)/,
    en: /(?:draft\s+handoff|edit\s+scope|copy\s+and\s+image|split\s+that)/i,
  },
  "advisor-cond-1": {
    ko: /(?:퀴즈|기존\s*일정)/,
    en: /(?:quiz|existing\s+item)/i,
  },
  "advisor-cond-2": {
    ko: /(?:조별\s*토론|건너뛸|우선순위|질문)/,
    en: /(?:discussion|skip|questions?)/i,
  },
  "advisor-cond-3": {
    ko: /(?:강당|대관|대체\s*공간|승인)/,
    en: /(?:venue\s+hall|hall\s+approval|backup\s+room|replacement\s+space)/i,
  },
  "incident-cond-1": {
    ko: /(?:택배\s*수거|수거\s*시간|마감\s*공지)/,
    en: /(?:pickup\s+window|courier\s+pickup|cutoff\s+notice)/i,
  },
  "incident-cond-2": {
    ko: /(?:대량\s*주문|알림\s*규칙|미리\s*알림)/,
    en: /(?:bulk[\s-]*order|alert\s+rule)/i,
  },
  "incident-cond-3": {
    ko: /(?:박스\s*재고|박스\s*부족|별도\s*확인|15건)/,
    en: /(?:box[\s-]*stock|packing\s+box|boxes\s+ran\s+short|15\s+orders|separate\s+warehouse)/i,
  },
};

const RECURRENCE_RE =
  /(?:초과|부족|밀렸|밀림|혼선|급증|지연|터졌|재발|문제가\s*(?:생겼|커졌|터졌)|나간\s*손님|닫고\s*나간|\b(?:overflow|overbooked|short|ran\s+short|delayed|spiked?|closed?\s+(?:it\s+)?right\s+away|backlogged|late\s+again|slipped\s+again|hit\s+us\s+again|drop[\s-]?off\s+problem|chaotic|urgent\s+issue|big\s+issue|real\s+snag|scrambling)\b)/i;

const DEFERRAL_RE =
  /(?:내일\s*아침|다음\s*달|다음\s*점검|나중에|그때\s*가서|아직\s*(?:못|정리|안)|또\s*미뤄|미뤄졌|\b(?:tomorrow\s+morning|next\s+month|next\s+week's\s+check[\s-]?in|later|still\s+haven't|didn't\s+fit|slipped\s+to\s+next|push\s+it\s+to)\b)/i;

const HELD_RE =
  /(?:완료|끝냈|마쳤|점검했|정리했|맞췄|줄였|공유했|문제없이|반영\s*끝|\b(?:finished|checked|completed|trimmed|confirmed|ready|shared|posted|aligned|resolved)\b)/i;

const NEGATED_HELD_RE =
  /(?:(?:완료|점검|정리|확인|반영|확정|준비|공유|수정|마무리)\s*(?:안\s*(?:됐|되었|됨|했|해)|못\s*(?:했|해|함|끝)|되지\s*않|하지\s*못|전\b)|아직\s*(?:안\s*(?:됐|되었|끝|마쳤|확인|정리)|못\s*(?:끝|마쳤|했|확인|정리|맞췄|나눴|정했|넣))|\b(?:not\s+(?:yet\s+)?(?:finished|checked|completed|trimmed|confirmed|ready|shared|posted|aligned|resolved|done)|(?:wasn't|weren't|isn't|aren't|hasn't|haven't|didn't)\s+(?:been\s+)?(?:finished|checked|completed|trimmed|confirmed|ready|shared|posted|aligned|resolved|done|finalized|set\s+up|split|decided|placed))\b)/i;

function isTurnHeld(text: string): boolean {
  return HELD_RE.test(text) && !NEGATED_HELD_RE.test(text);
}

function hasTurnOutcomeCue(text: string): boolean {
  return (
    RECURRENCE_RE.test(text) ||
    DEFERRAL_RE.test(text) ||
    NEGATED_HELD_RE.test(text) ||
    isTurnHeld(text)
  );
}

function isConditionRepairedInWeek1(params: {
  presetId: string;
  row: DecisionLedgerRow;
  conditionId: string;
  selectedCounterfactuals: Record<string, string>;
  customMinutesRewrites: Record<string, string>;
  lang: "en" | "ko";
}): boolean {
  const {
    presetId,
    row,
    conditionId,
    selectedCounterfactuals,
    customMinutesRewrites,
    lang,
  } = params;
  if (selectedCounterfactuals[conditionId]) return true;
  const rewrite = customMinutesRewrites[row.id];
  if (!rewrite || !rewrite.trim()) return false;
  const evalRes = evaluateLiveMinutesRewrite({
    presetId,
    row,
    draftText: rewrite,
    lang,
  });
  return evalRes.checks.some(
    (c) => c.conditionId === conditionId && c.satisfied,
  );
}

export function analyzeNextMeetingDrift(params: {
  presetId: string;
  prevRows: DecisionLedgerRow[];
  selectedCounterfactuals?: Record<string, string>;
  customMinutesRewrites?: Record<string, string>;
  nextTranscript: string;
  isDemoWeek2?: boolean;
  week2Title?: string;
  lang: "en" | "ko";
}): NextMeetingDriftReport {
  const {
    presetId,
    prevRows,
    selectedCounterfactuals = {},
    customMinutesRewrites = {},
    nextTranscript,
    isDemoWeek2 = false,
    week2Title,
    lang,
  } = params;
  const ko = lang === "ko";
  const parsed = parseTranscript(nextTranscript ?? "");
  const turns = parsed.turns;

  const resolvedTitle =
    week2Title?.trim() ||
    (isDemoWeek2
      ? getWeek2DemoPreset(presetId, lang).title
      : ko
        ? "다음 회의 비교 결과"
        : "Next-meeting follow-up diff");

  const items: DecisionDriftItem[] = [];

  for (const row of prevRows) {
    for (const cond of row.openConditions) {
      const wasRepairedInWeek1 = isConditionRepairedInWeek1({
        presetId,
        row,
        conditionId: cond.id,
        selectedCounterfactuals,
        customMinutesRewrites,
        lang,
      });

      const presetMatcher =
        presetId !== "custom" ? PRESET_DRIFT_MATCHERS[cond.id] : undefined;
      let bestTurn: TranscriptTurn | null = null;
      let bestScore = 0;

      if (presetMatcher) {
        const re = presetMatcher[lang];
        for (const t of turns) {
          if (!re.test(t.text)) continue;
          const statusWeight = RECURRENCE_RE.test(t.text)
            ? 4
            : isTurnHeld(t.text)
              ? 3
              : DEFERRAL_RE.test(t.text) || NEGATED_HELD_RE.test(t.text)
                ? 2
                : 1;
          // Prefer turns that explicitly signal outcome over passing mentions
          const score = 10 + statusWeight;
          if (score > bestScore) {
            bestScore = score;
            bestTurn = t;
          }
        }
      }

      if (!bestTurn) {
        const condTokens = tokenizeContentWords(cond.label);
        for (const t of turns) {
          const turnTokens = tokenizeContentWords(t.text);
          let overlap = 0;
          for (const tok of condTokens) {
            if (turnTokens.has(tok)) overlap += 1;
          }
          if (overlap < 1) continue;
          const statusWeight = RECURRENCE_RE.test(t.text)
            ? 0.4
            : isTurnHeld(t.text)
              ? 0.3
              : DEFERRAL_RE.test(t.text) || NEGATED_HELD_RE.test(t.text)
                ? 0.2
                : 0.1;
          const score = overlap + statusWeight;
          if (score > bestScore) {
            bestScore = score;
            bestTurn = t;
          }
        }
        if (bestScore < 1) {
          bestTurn = null;
        }
      }

      let effectiveTurn = bestTurn;
      if (
        bestTurn &&
        !hasTurnOutcomeCue(bestTurn.text) &&
        /[?？]\s*$/.test(bestTurn.text.trim())
      ) {
        const nextIdx = turns.indexOf(bestTurn) + 1;
        const replyTurn = nextIdx > 0 ? turns[nextIdx] : undefined;
        if (replyTurn && hasTurnOutcomeCue(replyTurn.text)) {
          effectiveTurn = replyTurn;
        }
      }

      let status: DriftItemStatus;
      let explanation: string;
      let evidenceQuote: DecisionDriftItem["evidenceQuote"];

      if (effectiveTurn) {
        const text = effectiveTurn.text;
        const isRecurred = RECURRENCE_RE.test(text);
        const isDeferred = DEFERRAL_RE.test(text) || NEGATED_HELD_RE.test(text);
        const isHeld = isTurnHeld(text);

        if (isRecurred) {
          status = "recurred";
          explanation = ko
            ? wasRepairedInWeek1
              ? "보완 제안이 있었지만 현장에서는 같은 문제가 다시 나타났어요."
              : "비워 둔 조건 때문에 다음 회의에서 같은 문제가 실제로 생겼어요."
            : wasRepairedInWeek1
              ? "A note existed, yet the same issue still surfaced in practice."
              : "This left-open condition turned into a real snag by the next meeting.";
        } else if (isDeferred) {
          status = "slipped";
          explanation = ko
            ? "아직 매듭짓지 못해 다음 시점으로 한 번 더 미뤄졌어요."
            : "Still unsettled and pushed to a later check-in again.";
        } else if (isHeld) {
          status = "held";
          explanation = ko
            ? wasRepairedInWeek1
              ? "1주차에 보완한 기준대로 다음 회의 전까지 깔끔하게 지켜졌어요."
              : "다음 회의 전 확인이 끝나 계획대로 지켜졌어요."
            : wasRepairedInWeek1
              ? "The added Week 1 check held cleanly before the next meeting."
              : "Completed and confirmed before the next check-in.";
        } else {
          status = "unobserved";
          explanation = ko
            ? "대화에서 스쳐 지나갔지만 완료 여부는 확인되지 않았어요."
            : "Mentioned briefly, with no clear outcome yet.";
        }

        const excerpt =
          text.length > 110 ? `${text.slice(0, 109).trim()}…` : text;
        evidenceQuote = {
          turnId: effectiveTurn.id,
          timestamp: effectiveTurn.timestamp,
          speaker: effectiveTurn.speaker,
          excerpt,
        };
      } else {
        status = "unobserved";
        explanation = ko
          ? "이번 후속 회의에서는 언급되지 않아 아직 확인 전이에요."
          : "Not brought up in this follow-up meeting yet.";
      }

      const statusLabel =
        status === "held"
          ? ko
            ? "지켜짐"
            : "Held"
          : status === "recurred"
            ? ko
              ? "실제로 문제됨"
              : "Hit a snag"
            : status === "unobserved"
              ? ko
                ? "후속 회의에서 언급 없음"
                : "Not observed yet"
              : ko
                ? "또 미뤄짐"
                : "Slipped again";

      items.push({
        id: `drift-${cond.id}`,
        rowId: row.id,
        rowOrder: row.order,
        conditionId: cond.id,
        conditionLabel: cond.label,
        wasRepairedInWeek1,
        status,
        statusLabel,
        explanation,
        ...(evidenceQuote ? { evidenceQuote } : {}),
      });
    }
  }

  const heldCount = items.filter((i) => i.status === "held").length;
  const slippedCount = items.filter((i) => i.status === "slipped").length;
  const recurredCount = items.filter((i) => i.status === "recurred").length;
  const unobservedCount = items.filter((i) => i.status === "unobserved").length;
  const observableCount = items.length - unobservedCount;

  const summaryLine =
    unobservedCount > 0
      ? ko
        ? `지난 회의에서 빠졌던 곳 ${items.length}개 중 지켜짐 ${heldCount}건, 또 미뤄짐 ${slippedCount}건, 실제 문제 ${recurredCount}건, 확인 전 ${unobservedCount}건이에요.`
        : `Out of ${items.length} open checks: ${heldCount} held, ${slippedCount} slipped again, ${recurredCount} hit a snag, and ${unobservedCount} not observed yet.`
      : ko
        ? `지난 회의에서 빠졌던 곳 ${items.length}개 중 지켜짐 ${heldCount}건, 또 미뤄짐 ${slippedCount}건, 실제 문제 ${recurredCount}건이에요.`
        : `Out of ${items.length} open checks: ${heldCount} held, ${slippedCount} slipped again, and ${recurredCount} hit a snag.`;

  return {
    source: isDemoWeek2 ? "demo-week2" : "custom-followup",
    week2Title: resolvedTitle,
    heldCount,
    slippedCount,
    recurredCount,
    unobservedCount,
    observableCount,
    summaryLine,
    items,
  };
}

export function getSampleTeamSeries(lang: "en" | "ko"): SessionContinuityRecord[] {
  const ko = lang === "ko";
  return [
    {
      id: "sample-week-1",
      presetId: "pilot-direction",
      title: ko ? "다음 주 고객 체험 행사 준비" : "Planning next week's open demo event",
      savedAt: "2026-12-03T09:00:00.000Z",
      totalRows: 3,
      openConditionCount: 5,
      repairedCount: 2,
      deferredToLaterCount: 2,
      cutoffQuestionCount: 1,
      realityPreventedCount: 2,
      realitySplitCount: 1,
      driftHeldCount: 2,
      driftSlippedCount: 2,
      driftRecurredCount: 1,
      repairedTrackedCount: 2,
      repairedHeldOrPreventedCount: 2,
      unrepairedTrackedCount: 3,
      unrepairedSplitOrRecurredCount: 1,
    },
    {
      id: "sample-week-2",
      presetId: "design-critique",
      title: ko ? "봄맞이 할인 이벤트 안내 정하기" : "Planning the spring sale announcement",
      savedAt: "2026-12-10T09:00:00.000Z",
      totalRows: 3,
      openConditionCount: 3,
      repairedCount: 1,
      deferredToLaterCount: 1,
      cutoffQuestionCount: 1,
      realityPreventedCount: 1,
      realitySplitCount: 1,
      driftHeldCount: 1,
      driftSlippedCount: 1,
      driftRecurredCount: 1,
      repairedTrackedCount: 1,
      repairedHeldOrPreventedCount: 1,
      unrepairedTrackedCount: 2,
      unrepairedSplitOrRecurredCount: 1,
    },
    {
      id: "sample-week-3",
      presetId: "incident-retro",
      title: ko ? "배송 지연 뒤 서로 탓하다 끝난 점검" : "A late-delivery review that turned into blame",
      savedAt: "2026-12-17T09:00:00.000Z",
      totalRows: 3,
      openConditionCount: 3,
      repairedCount: 1,
      deferredToLaterCount: 1,
      cutoffQuestionCount: 1,
      realityPreventedCount: 1,
      realitySplitCount: 1,
      driftHeldCount: 1,
      driftSlippedCount: 1,
      driftRecurredCount: 1,
      repairedTrackedCount: 1,
      repairedHeldOrPreventedCount: 1,
      unrepairedTrackedCount: 2,
      unrepairedSplitOrRecurredCount: 1,
    },
  ];
}

const DEFER_LATER_LABEL_RE =
  /(?:다음\s*달|다음\s*주|별도|나중|미루|목록|추가\s*확인|next\s+month|next\s+week|follow[\s-]?up|later|prep\s+list)/i;

const CUTOFF_LABEL_RE =
  /(?:못\s*다\s*한|끊긴|창고|질문|cut\s+short|unasked|warehouse)/i;

export function buildCurrentContinuityRecord(params: {
  id: string;
  presetId: string;
  title: string;
  rows: DecisionLedgerRow[];
  turns: TranscriptTurn[];
  selectedCounterfactuals: Record<string, string>;
  customMinutesRewrites: Record<string, string>;
  realityChecks: Record<string, RealityCheckOutcome>;
  nextMeetingDrift: NextMeetingDriftReport | null;
  lang: "en" | "ko";
}): SessionContinuityRecord {
  const {
    id,
    presetId,
    title,
    rows,
    turns,
    selectedCounterfactuals,
    customMinutesRewrites,
    realityChecks,
    nextMeetingDrift,
    lang,
  } = params;

  let openConditionCount = 0;
  let repairedCount = 0;
  let deferredToLaterCount = 0;
  let realityPreventedCount = 0;
  let realitySplitCount = 0;
  let repairedTrackedCount = 0;
  let repairedHeldOrPreventedCount = 0;
  let unrepairedTrackedCount = 0;
  let unrepairedSplitOrRecurredCount = 0;

  const driftByConditionId = new Map<string, DriftItemStatus>();
  for (const item of nextMeetingDrift?.items ?? []) {
    driftByConditionId.set(item.conditionId, item.status);
  }

  for (const row of rows) {
    const rewriteDraft = customMinutesRewrites[row.id];
    const rewriteEval =
      rewriteDraft && rewriteDraft.trim()
        ? evaluateLiveMinutesRewrite({
            presetId,
            row,
            draftText: rewriteDraft,
            lang,
          })
        : null;

    for (const cond of row.openConditions) {
      openConditionCount += 1;
      const repairedByCf = Boolean(selectedCounterfactuals[cond.id]);
      const repairedByRewrite = Boolean(
        rewriteEval?.checks.some(
          (c) => c.conditionId === cond.id && c.satisfied,
        ),
      );
      const isRepaired = repairedByCf || repairedByRewrite;
      if (isRepaired) {
        repairedCount += 1;
      }
      if (DEFER_LATER_LABEL_RE.test(`${cond.label} ${cond.why}`)) {
        deferredToLaterCount += 1;
      }
      const outcome = realityChecks[cond.id];
      const driftStatus = driftByConditionId.get(cond.id);
      if (outcome === "prevented") realityPreventedCount += 1;
      if (outcome === "split-happened") realitySplitCount += 1;

      const hasExplicitReality =
        outcome === "prevented" || outcome === "split-happened";
      const hasObservableDrift =
        driftStatus === "held" ||
        driftStatus === "slipped" ||
        driftStatus === "recurred";
      const isObservable = hasExplicitReality || hasObservableDrift;

      const isPreventedOrHeld =
        outcome === "prevented" || driftStatus === "held";
      const isSplitOrRecurred =
        outcome === "split-happened" || driftStatus === "recurred";

      if (isObservable) {
        if (isRepaired) {
          repairedTrackedCount += 1;
          if (isPreventedOrHeld && !isSplitOrRecurred) {
            repairedHeldOrPreventedCount += 1;
          }
        } else {
          unrepairedTrackedCount += 1;
          if (isSplitOrRecurred) {
            unrepairedSplitOrRecurredCount += 1;
          }
        }
      }
    }
  }

  const cutoffTurnsCount = turns.filter(
    (t) => t.isCutoffCandidate || /(?:—|--)\s*$/.test(t.text.trim()),
  ).length;
  const cutoffConditionCount = rows.reduce(
    (sum, r) =>
      sum +
      r.openConditions.filter((c) => CUTOFF_LABEL_RE.test(`${c.label} ${c.why}`))
        .length,
    0,
  );
  const cutoffQuestionCount = Math.max(
    cutoffTurnsCount > 0 ? 1 : 0,
    cutoffConditionCount > 0 ? 1 : 0,
  );

  return {
    id,
    presetId,
    title,
    savedAt: new Date().toISOString(),
    totalRows: rows.length,
    openConditionCount,
    repairedCount,
    deferredToLaterCount,
    cutoffQuestionCount,
    realityPreventedCount,
    realitySplitCount,
    driftHeldCount: nextMeetingDrift?.heldCount ?? 0,
    driftSlippedCount: nextMeetingDrift?.slippedCount ?? 0,
    driftRecurredCount: nextMeetingDrift?.recurredCount ?? 0,
    driftUnobservedCount: nextMeetingDrift?.unobservedCount ?? 0,
    repairedTrackedCount,
    repairedHeldOrPreventedCount,
    unrepairedTrackedCount,
    unrepairedSplitOrRecurredCount,
  };
}

export function buildTeamBlindSpotMap(params: {
  sessionRecords: SessionContinuityRecord[];
  currentSummary?: SessionContinuityRecord | null;
  useSampleSeries?: boolean;
  lang: "en" | "ko";
}): TeamBlindSpotMap {
  const { sessionRecords, currentSummary, useSampleSeries = false, lang } =
    params;
  const ko = lang === "ko";

  const mergedById = new Map<string, SessionContinuityRecord>();
  for (const rec of sessionRecords) {
    if (rec && rec.id) mergedById.set(rec.id, rec);
  }
  if (currentSummary && currentSummary.id) {
    mergedById.set(currentSummary.id, currentSummary);
  }
  const merged = Array.from(mergedById.values());

  const usingSample = useSampleSeries || merged.length === 0;
  const records = usingSample ? getSampleTeamSeries(lang) : merged;
  const meetingCount = Math.max(1, records.length);
  const meetingTitles = records.map((r) => r.title);

  const deferMeetings = records.filter((r) => r.deferredToLaterCount > 0).length;
  const cutoffMeetings = records.filter((r) => r.cutoffQuestionCount > 0).length;
  const missingPrecheckMeetings = records.filter(
    (r) => r.openConditionCount > 0,
  ).length;

  const patterns: RecurringPatternItem[] = [
    {
      id: "pattern-defer-later",
      label: ko
        ? "'다음에 챙기자'로 넘긴 항목이 계속 남아요"
        : "Items pushed to 'next list' keep staying open",
      frequencyLabel: ko
        ? `최근 ${meetingCount}회 중 ${deferMeetings}회`
        : `In ${deferMeetings} of last ${meetingCount} meetings`,
      ratio: deferMeetings / meetingCount,
      detail: ko
        ? "급한 큰 방향만 먼저 정하고 세부 조건을 다음 주·다음 달 목록으로 넘기는 흐름이 반복됐어요."
        : "Quick headline decisions repeatedly moved concrete checks into a later prep list.",
      actionTip: ko
        ? "다음으로 넘길 때는 '언제 다시 확인할지' 날짜 한 개만 회의록에 같이 적어요."
        : "Whenever deferring an item, write one calendar check date next to it.",
    },
    {
      id: "pattern-cutoff-late",
      label: ko
        ? "마무리 직전 나온 질문이 닫히지 않고 끝나요"
        : "Late questions get cut short right before wrap-up",
      frequencyLabel: ko
        ? `최근 ${meetingCount}회 중 ${cutoffMeetings}회`
        : `In ${cutoffMeetings} of last ${meetingCount} meetings`,
      ratio: cutoffMeetings / meetingCount,
      detail: ko
        ? "일정을 맞추려 서둘러 닫는 구간에서 현장 질문이나 예외 상황이 짧게 넘어갔어요."
        : "Closing fast to stay on time cut off practical floor checks right at the end.",
      actionTip: ko
        ? "회의 종료 2분 전에는 새 안건 대신 '아직 걸리는 점 한 가지'만 돌아가며 확인해요."
        : "Save the final two minutes solely for one quick unresolved question.",
    },
    {
      id: "pattern-missing-precheck",
      label: ko
        ? "실행 전 확인할 기준 없이 바로 시작 문장만 남아요"
        : "Notes capture the action without the check-first rule",
      frequencyLabel: ko
        ? `최근 ${meetingCount}회 중 ${missingPrecheckMeetings}회`
        : `In ${missingPrecheckMeetings} of last ${meetingCount} meetings`,
      ratio: missingPrecheckMeetings / meetingCount,
      detail: ko
        ? "무엇을 할지는 적혀 있지만 시작 전에 무엇을 먼저 점검할지는 비어 있는 회의록이 많았어요."
        : "Most meeting lines stated the headline move while leaving pre-check rules blank.",
      actionTip: ko
        ? "회의록 한 줄 끝에 '단, ~을 먼저 확인한 뒤' 문장 하나를 습관처럼 덧붙여요."
        : "End every decision line with one short 'after checking ...' guardrail.",
    },
  ];

  let repairedTracked = 0;
  let repairedHeldOrPrevented = 0;
  let unrepairedTracked = 0;
  let unrepairedSplitOrRecurred = 0;

  for (const r of records) {
    const hasExactCounts =
      typeof r.repairedTrackedCount === "number" &&
      typeof r.repairedHeldOrPreventedCount === "number" &&
      typeof r.unrepairedTrackedCount === "number" &&
      typeof r.unrepairedSplitOrRecurredCount === "number";
    if (hasExactCounts) {
      repairedTracked += r.repairedTrackedCount;
      repairedHeldOrPrevented += Math.min(
        r.repairedTrackedCount,
        r.repairedHeldOrPreventedCount,
      );
      unrepairedTracked += r.unrepairedTrackedCount;
      unrepairedSplitOrRecurred += Math.min(
        r.unrepairedTrackedCount,
        r.unrepairedSplitOrRecurredCount,
      );
    } else {
      const recUnrepaired = Math.max(0, r.openConditionCount - r.repairedCount);
      repairedTracked += r.repairedCount;
      repairedHeldOrPrevented += Math.min(
        r.repairedCount,
        r.driftHeldCount + r.realityPreventedCount,
      );
      unrepairedTracked += recUnrepaired;
      unrepairedSplitOrRecurred += Math.min(
        recUnrepaired,
        r.driftRecurredCount + r.realitySplitCount,
      );
    }
  }

  const headline = ko
    ? repairedTracked > 0
      ? `미리 1줄 보완한 ${repairedTracked}건 중 ${repairedHeldOrPrevented}건이 다음 날에도 그대로 지켜졌어요.`
      : "아직 보완 표시한 항목이 없어요. 한 줄만 채우면 다음 회의 변화가 바로 쌓여요."
    : repairedTracked > 0
      ? `${repairedHeldOrPrevented} out of ${repairedTracked} pre-checked items held cleanly afterward.`
      : "No pre-checked items logged yet—adding one line starts tracking follow-through.";

  const detail = ko
    ? unrepairedTracked > 0
      ? `반대로 비워 둔 ${unrepairedTracked}건 중 ${unrepairedSplitOrRecurred}건은 실제 엇갈림이나 재발로 이어졌어요.`
      : "모든 열린 항목에 사전 확인 기준을 채워 두었어요."
    : unrepairedTracked > 0
      ? `Meanwhile, ${unrepairedSplitOrRecurred} out of ${unrepairedTracked} left-open items led to a real split or snag.`
      : "Every tracked open condition has a concrete pre-check line attached.";

  return {
    source: usingSample ? "sample-series" : "session",
    meetingCount: records.length,
    meetingTitles,
    patterns,
    causalImpact: {
      repairedTracked,
      repairedHeldOrPrevented,
      unrepairedTracked,
      unrepairedSplitOrRecurred,
      headline,
      detail,
    },
  };
}
