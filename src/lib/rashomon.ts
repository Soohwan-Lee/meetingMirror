import type { AnalysisResult, UserPrediction } from "./meetingmirror";
import { matchExactPresetId, type TranscriptTurn } from "./transcript";

export type MirrorMode = "rashomon" | "solo";
export type MediationMode = "mediated" | "raw";
export type PinFeel = "aligned" | "unresolved" | "cutoff";
export type ReactionFeel = PinFeel | "unmarked";
export type PacketTopicFeel = "settled" | "conditional" | "unspoken" | "unsure";
export type PacketActionPolarity = "proceed" | "gate" | "defer" | "unsure";
export type PacketNextActionPlan =
  | "unset"
  | "start-now"
  | "check-first"
  | "reopen"
  | "custom";
export type PacketPhase = "initial" | "recheck";
export type ConditionalActionStance =
  | "proceed"
  | "gate"
  | "clarify"
  | "out-of-scope";

export type BlindPinPacket = {
  version: "mm-packet-v1";
  packetId: string;
  transcriptHash: string;
  turnCount: number;
  speaker: string;
  exportedAt: string;
  predictedDissentClosed: "0" | "1" | "2" | "3+" | null;
  predictedQuietSpeaker: string;
  intendedStance: string;
  intendedNote: string;
  markedTurnIds: string[];
  pinFeels: Record<string, PinFeel>;
  peekedTranscript: boolean;
  topicFeels?: Record<string, PacketTopicFeel>;
  topicActions?: Record<string, PacketActionPolarity>;
  nextActionPlan?: PacketNextActionPlan;
  packetPhase?: PacketPhase;
  conditionalProbes?: Record<string, ConditionalActionStance>;
  recheckProbes?: Record<string, ConditionalActionStance>;
  recheckPrereqOwners?: Record<string, boolean>;
  recheckSignature?: string;
  rowRecheckSignatures?: Record<string, string>;
};

export type MediatedOverride = {
  title: string;
  mediatedSummary: string;
  bridgeQuestion: string;
};

export type ParticipantReaction = {
  speaker: string;
  feel: ReactionFeel;
  explicit?: boolean;
  privateRead: string;
};

export type DivergenceType =
  | "false-consensus"
  | "silent-dissent"
  | "salience-split"
  | "aligned-anchor";

export type DivergenceHotspot = {
  id: string;
  linkedMomentId: string;
  anchorTurnId: string;
  turnIds: string[];
  timestampStart: string;
  timestampEnd: string;
  title: string;
  falseConsensusQuote: string;
  falseConsensusSpeaker: string;
  divergenceType: DivergenceType;
  reactions: ParticipantReaction[];
  mediatedSummary: string;
  bridgeQuestion: string;
};

export type ScenarioRashomonPack = {
  presetId: string;
  source: "preset" | "merged" | "generic";
  origin?: "preset" | "real-merged" | "simulated-merged" | "fallback";
  participantCount: number;
  roomConsensusIllusion: string;
  hotspots: DivergenceHotspot[];
};

export type RashomonSummary = {
  hotspotCount: number;
  hiddenDissentCount: number;
  alignedHotspotCount: number;
  splitHotspotCount: number;
  unseenByFocusCount: number;
};

export function getHotspotCounts(hotspot: DivergenceHotspot): {
  aligned: number;
  unresolved: number;
  cutoff: number;
  unmarked: number;
  explicitTotal: number;
  total: number;
} {
  let aligned = 0;
  let unresolved = 0;
  let cutoff = 0;
  let unmarked = 0;
  for (const r of hotspot.reactions) {
    if (r.feel === "aligned") aligned += 1;
    else if (r.feel === "unresolved") unresolved += 1;
    else if (r.feel === "cutoff") cutoff += 1;
    else unmarked += 1;
  }
  const explicitTotal = aligned + unresolved + cutoff;
  return {
    aligned,
    unresolved,
    cutoff,
    unmarked,
    explicitTotal,
    total: hotspot.reactions.length,
  };
}

export function isHotspotSplit(hotspot: DivergenceHotspot): boolean {
  const counts = getHotspotCounts(hotspot);
  return counts.aligned > 0 && counts.unresolved + counts.cutoff > 0;
}

export function isHotspotRevisit(hotspot: DivergenceHotspot): boolean {
  const counts = getHotspotCounts(hotspot);
  return counts.unresolved + counts.cutoff > 0;
}

function countUniqueReactors(
  specs: Array<{ reactions: ParticipantReaction[] }>,
  turns: TranscriptTurn[],
): number {
  const names = new Set<string>();
  for (const s of specs) {
    for (const r of s.reactions) {
      if (r.speaker.trim()) names.add(r.speaker.trim().toLowerCase());
    }
  }
  return Math.max(names.size, Math.min(turns.length, 2));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeSpeakerNames(
  text: string,
  speakers: string[],
  ko: boolean,
): string {
  let clean = text;
  const placeholder = ko ? "누군가" : "someone";
  const sorted = [...speakers]
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const sp of sorted) {
    const tokens = [sp];
    // Also strip English first/last segments if multi-word like "Manager Park"
    for (const part of sp.split(/\s+/)) {
      if (part.length >= 3) tokens.push(part);
    }
    for (const tok of tokens) {
      const re = new RegExp(`\\b${escapeRegExp(tok)}\\b`, "gi");
      clean = clean.replace(re, placeholder);
      if (/[\uAC00-\uD7A3]/.test(tok)) {
        const koRe = new RegExp(escapeRegExp(tok), "g");
        clean = clean.replace(koRe, placeholder);
      }
    }
  }
  return clean.replace(/\s+/g, " ").trim();
}

function assignUniqueMomentIds(
  clusters: Array<{ turnIds: string[]; anchorTurnId: string }>,
  analysis: AnalysisResult | null,
): string[] {
  const moments = analysis?.moments ?? [];
  if (moments.length === 0) {
    return clusters.map((_, idx) => `moment-${idx + 1}`);
  }
  const used = new Set<string>();
  return clusters.map((cluster, idx) => {
    const idSet = new Set(cluster.turnIds);
    const scored = moments
      .map((m) => {
        const overlap = m.turnIds.filter((tid) => idSet.has(tid)).length;
        const anchorBonus = m.turnIds.includes(cluster.anchorTurnId) ? 2 : 0;
        return { id: m.id, score: overlap + anchorBonus };
      })
      .sort((a, b) => b.score - a.score);

    const bestUnused = scored.find((s) => s.score > 0 && !used.has(s.id));
    if (bestUnused) {
      used.add(bestUnused.id);
      return bestUnused.id;
    }
    const anyUnused = scored.find((s) => !used.has(s.id));
    if (anyUnused) {
      used.add(anyUnused.id);
      return anyUnused.id;
    }
    return findMatchingMomentId(
      cluster.turnIds,
      cluster.anchorTurnId,
      analysis,
      idx,
    );
  });
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function findMatchingMomentId(
  turnIds: string[],
  anchorTurnId: string,
  analysis: AnalysisResult | null,
  fallbackIndex: number,
): string {
  if (!analysis || analysis.moments.length === 0) return `moment-${fallbackIndex + 1}`;
  const exactAnchor = analysis.moments.find((m) =>
    m.turnIds.includes(anchorTurnId),
  );
  if (exactAnchor) return exactAnchor.id;

  const idSet = new Set(turnIds);
  let bestId = "";
  let bestScore = 0;
  for (const m of analysis.moments) {
    const overlap = m.turnIds.filter((id) => idSet.has(id)).length;
    if (overlap > bestScore) {
      bestScore = overlap;
      bestId = m.id;
    }
  }
  if (bestId) return bestId;
  return analysis.moments[Math.min(fallbackIndex, analysis.moments.length - 1)].id;
}

function speakerByPattern(
  turns: TranscriptTurn[],
  re: RegExp,
  fallback: string,
): string {
  return turns.find((t) => re.test(t.speaker))?.speaker ?? fallback;
}

function turnQuote(
  turns: TranscriptTurn[],
  turnId: string,
  fallback: string,
): string {
  return turns.find((t) => t.id === turnId)?.text ?? fallback;
}

function turnSpeaker(
  turns: TranscriptTurn[],
  turnId: string,
  fallback: string,
): string {
  return turns.find((t) => t.id === turnId)?.speaker ?? fallback;
}

function buildPilotRashomonPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const taeyun = speakerByPattern(turns, /taeyun|태윤/i, ko ? "태윤" : "Taeyun");
  const jisu = speakerByPattern(turns, /jisu|지수/i, ko ? "지수" : "Jisu");
  const minjun = speakerByPattern(turns, /minjun|민준/i, ko ? "민준" : "Minjun");
  const hyunah = speakerByPattern(turns, /hyunah|현아/i, ko ? "현아" : "Hyunah");

  const specs: Omit<DivergenceHotspot, "linkedMomentId">[] = [
    {
      id: "hotspot-1",
      anchorTurnId: "turn-6",
      turnIds: ["turn-2", "turn-3", "turn-4", "turn-5", "turn-6", "turn-7"],
      timestampStart: "04:32",
      timestampEnd: "05:44",
      title: ko
        ? "사내 라운지로 정한 직후: '다 정했다' vs '확인할 게 남았다'"
        : "Right after locking the lounge: 'Settled' vs 'Checks still missing'",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-6", taeyun),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-6",
        ko
          ? "오전 두 시간도 이번 주 일정이 빠듯해져요. 우선 사내 라운지로 확정합시다. 바로 안내 보내죠."
          : "Even two hours puts this week's prep at risk. Let's lock the office lounge as our plan.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "일정 걱정을 정리하고 다 같이 사내 라운지로 깔끔하게 정했다고 기억했어요."
            : "Remembered everyone cleanly agreeing on the office lounge once prep time was clear.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "좌석과 마이크를 확인하지 않고 안내부터 보내면 지난 행사처럼 엉킬까 걱정됐지만, 일정을 깨기 싫어 멈췄어요."
            : "Still worried about announcing before checking chairs and mics, yet stopped pushing so prep wouldn't slip.",
        },
        {
          speaker: minjun,
          feel: "unresolved",
          privateRead: ko
            ? "최소한 좌석·음향 확인 시점이라도 정하고 넘어갈 줄 알았는데, 바로 결정이 닫혀서 아쉬웠어요."
            : "Expected at least a quick chair and sound check before locking the lounge.",
        },
      ],
      mediatedSummary: ko
        ? "회의록에는 '사내 라운지로 결정'이라고 남았지만, 누군가는 '장소만 정했다'고, 누군가는 '좌석·마이크 확인 시점은 아직이다'라고 기억했어요."
        : "The notes say \"office lounge, decided\" — but some remember \"only the venue was set,\" others \"we never agreed when to check chairs and sound.\"",
      bridgeQuestion: ko
        ? "사내 라운지로 가되, 안내 메일을 보내기 전에 짧게라도 좌석과 마이크를 먼저 확인해 볼까요?"
        : "Keeping the office lounge, what's one quick chair and sound check we can run before sending invites?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-11",
      turnIds: ["turn-8", "turn-9", "turn-10", "turn-11", "turn-12"],
      timestampStart: "14:15",
      timestampEnd: "15:18",
      title: ko
        ? "공유된 날짜 얘기가 나오자 외부 카페 안이 바로 접혔어요"
        : "The outside cafe idea dropped right after the shared date came up",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-11", minjun),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-11",
        ko
          ? "아, 날짜가 이미 정해져 있군요. 그렇다면 사내 라운지로 가는 게 맞겠네요."
          : "Oh, right, I forgot that date was already shared. Then the lounge is probably better.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "공유된 날짜를 알리자 모두가 사내 라운지가 현실적이라고 고개를 끄덕였다고 기억했어요."
            : "Took the quick nod as real agreement once the leadership date was clear.",
        },
        {
          speaker: minjun,
          feel: "unresolved",
          privateRead: ko
            ? "외부 카페 자체가 아니라 '손님 주차와 길 안내를 편하게 해 주는 부분'까지 같이 접었다고 느꼈어요."
            : "Backed off the outside cafe because of the date, yet worried guest arrival and directions got left behind.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "손님들이 찾아오기 편한 안내 방식까지 같이 놓친 것 같아서, 나중에 따로 말할지 고민했어요."
            : "Felt easy parking and entrance directions got dropped along with the cafe option.",
        },
      ],
      mediatedSummary: ko
        ? "이미 잡힌 행사 날짜 때문에 금방 고개를 끄덕였지만, 누군가는 '주차와 길 안내 준비까지 같이 접혔다'고 아쉽게 기억했어요."
        : "A quick nod after hearing the fixed date sounded like full agreement, even though guest parking and entrance directions got left behind.",
      bridgeQuestion: ko
        ? "사내 라운지로 열되, 초대 안내에 주차와 출입구 길 안내를 어떻게 쉽게 담아 둘까요?"
        : "Since we're hosting in the office lounge, how should we make parking and entrance directions clear in the invite?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-14",
      turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-20"],
      timestampStart: "22:04",
      timestampEnd: "29:12",
      title: ko
        ? "22:19에 말이 끊긴 뒤, 끝인사 뒤에 남은 침묵"
        : "Cut off at 22:19, and what went unsaid behind 'Sounds good'",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-16", taeyun),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-16",
        ko
          ? "다들 사내 라운지로 가는 데 이견 없으시죠? 다음 주 준비 때 남은 건 따로 챙깁시다."
          : "Everyone good with the office lounge? We can handle remaining setup details next week.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "순서를 마치고 질문을 받을 생각이었고, 끝날 때는 다들 이견 없이 잘 마쳤다고 기억했어요."
            : "Meant to pause only to wrap up, and felt the meeting ended cleanly with everyone aligned.",
        },
        {
          speaker: hyunah,
          feel: "cutoff",
          privateRead: ko
            ? "22:19에 질문을 꺼내려다 2초 만에 끊긴 뒤, 끝나는 분위기라 다시 말 못 하고 인사만 남겼어요."
            : "Got cut off after 2 seconds at 22:19, and couldn't reopen the topic before wrap-up.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "선착순 인원 제한 걱정이 할 일 한 줄로 밀리고, 조용하던 팀원의 질문도 묻힌 채 끝나서 찝찝했어요."
            : "Felt the guest-cap worry got brushed onto a checklist while a teammate's question stayed unasked.",
        },
      ],
      mediatedSummary: ko
        ? "진행하는 쪽은 '깔끔하게 마쳤다'고 기억했지만, 누군가는 말이 끊긴 뒤 끝내 질문을 다시 꺼내지 못했어요."
        : "Where the wrap-up felt smooth to some, another memory holds an interrupted question that never got a safe opening.",
      bridgeQuestion: ko
        ? "못 다 한 현장 질문과 선착순 인원 제한 기준을, 준비 시작 전에 메신저로 짧게 먼저 모아 볼까요?"
        : "Before event prep starts, can we open a quick chat thread for any unasked floor questions or guest-cap limits?",
    },
  ];

  return {
    presetId: "pilot-direction",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "회의록엔 '사내 라운지로 결정'이라고 남았지만, 사실 3곳에서 서로 다르게 기억했어요."
      : "The notes read like the office lounge was settled, yet people remembered 3 moments very differently.",
    hotspots: specs.map((spec, idx) => ({
      ...spec,
      linkedMomentId: findMatchingMomentId(
        spec.turnIds,
        spec.anchorTurnId,
        analysis,
        idx,
      ),
    })),
  };
}

function buildCritiqueRashomonPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const donghyun = speakerByPattern(
    turns,
    /donghyun|동현/i,
    ko ? "동현" : "Donghyun",
  );
  const yuna = speakerByPattern(turns, /yuna|유나/i, ko ? "유나" : "Yuna");
  const minseo = speakerByPattern(turns, /minseo|민서/i, ko ? "민서" : "Minseo");

  const specs: Omit<DivergenceHotspot, "linkedMomentId">[] = [
    {
      id: "hotspot-1",
      anchorTurnId: "turn-5",
      turnIds: ["turn-3", "turn-4", "turn-5"],
      timestampStart: "03:52",
      timestampEnd: "04:24",
      title: ko
        ? "조심스러운 질문 뒤 나온 '네, 좋아요'의 서로 다른 뜻"
        : "Two ways of reading a quick 'Okay, sounds good'",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-5", donghyun),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-5",
        ko
          ? "아, 그랬다면 그게 맞겠네요. 네, 좋아요."
          : "Oh, if people got confused last time, that makes sense. Okay, sounds good.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: donghyun,
          feel: "aligned",
          privateRead: ko
            ? "지난 행사 사례를 들려주자 첫 화면 안내 길이에 대한 걱정도 바로 풀렸다고 기억했어요."
            : "Thought mentioning last sale's confusion cleared up the worry about the top guide.",
        },
        {
          speaker: yuna,
          feel: "aligned",
          privateRead: ko
            ? "지난 경험 근거가 잘 맞아서 자연스럽게 넘어간 대목으로 기억했어요."
            : "Saw it as a smooth agreement backed by what happened last time.",
        },
        {
          speaker: minseo,
          feel: "unresolved",
          privateRead: ko
            ? "'손님이 글이 길다고 느끼지 않을까'라는 걱정을 질문으로 돌렸다가, 한 마디 만에 삼켰다고 느꼈어요."
            : "Softened a worry about text feeling long into a question, then backed down at the first reply.",
        },
      ],
      mediatedSummary: ko
        ? "조심스러운 걱정('혹시 ~지 않을까')이 단순 질문처럼 들려서, 지난 사례 설명 뒤에 '걱정이 풀렸다'고 오해됐어요."
        : "A gentle worry about page length sounded like a simple question, so the reply felt like it settled everything.",
      bridgeQuestion: ko
        ? "3단계 안내는 그대로 두되, 첫 화면에서 손님이 덜 부담스러워할 짧은 문구 안도 하나 살펴볼까요?"
        : "Keeping the three-step guide, could we test one shorter wording version at the top of the page?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-9",
      turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
      timestampStart: "11:05",
      timestampEnd: "12:01",
      title: ko
        ? "쿠폰 팝업 시점: '클릭 보기 합의' vs '손님 부담 걱정'"
        : "When to show the coupon pop-up: 'Plan locked' vs 'Pushy worry'",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-9", donghyun),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-9",
        ko ? "아 그렇구나. 그럼 그렇게 가죠." : "Right, got it. Let's go with that then.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: donghyun,
          feel: "aligned",
          privateRead: ko
            ? "홍보 목표 때문에 열자마자 띄우는 걸로 깔끔하게 합의한 줄 알았어요."
            : "Thought the promo team's click goal settled the pop-up timing with no doubts left.",
        },
        {
          speaker: minseo,
          feel: "unresolved",
          privateRead: ko
            ? "열자마자 팝업을 닫는 손님이 늘까 걱정했지만, 다른 팀 요청 앞에서 바로 물러났어요."
            : "Still worried immediate pop-ups would feel pushy, yet gave in right away to the promo request.",
        },
      ],
      mediatedSummary: ko
        ? "클릭 목표를 맞추는 결정 아래에, 손님이 팝업을 바로 닫을 때 언제 미룰지 정하는 기준이 빠진 채 동의만 남았어요."
        : "Beneath fast agreement to get first-screen clicks, no one set a clear rule for changing timing if visitors close the pop-up right away.",
      bridgeQuestion: ko
        ? "열자마자 먼저 띄우되, 바로 닫는 손님이 많아지면 언제 상품 둘러본 뒤로 옮길지 미리 정해 둘까요?"
        : "If we show the pop-up right away first, when should we delay it until after browsing one item if visitors keep closing it?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-11",
      turnIds: ["turn-10", "turn-11", "turn-12", "turn-13", "turn-14"],
      timestampStart: "18:10",
      timestampEnd: "18:45",
      title: ko
        ? "맡을 일을 나누다 3초 만에 말이 끊겨 역할까지 양보했어요"
        : "A 3-second cut-off while splitting tasks shifted who owns the work",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-14", yuna),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-14",
        ko
          ? "좋아요, 그럼 이번 봄맞이 이벤트 안내는 이걸로 확정하겠습니다."
          : "Perfect, let's lock this as our spring sale plan.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: donghyun,
          feel: "aligned",
          privateRead: ko
            ? "서로 부담을 덜어 주며 내가 초안을 맡기로 자연스럽게 나눴다고 기억했어요."
            : "Thought offering to draft everything smoothly took pressure off everyone.",
        },
        {
          speaker: minseo,
          feel: "cutoff",
          privateRead: ko
            ? "실은 안내 문구와 이미지는 직접 손보고 싶었는데, 말끝을 넘기자마자 3초 만에 정리돼 마지막 확인으로 밀렸다고 느꼈어요."
            : "Actually wanted to help shape the wording and images, and felt pushed to a quick last check after hedging.",
        },
      ],
      mediatedSummary: ko
        ? "부담을 덜어 주려던 선의의 제안이 말끝을 흐리던 순간과 겹치면서, '잘 나눴다'와 '하고 싶은 일을 놓쳤다'로 기억이 갈렸어요."
        : "A well-meant offer to take the whole draft crossed paths with a hesitant bid to help, leaving different ideas of who edits what.",
      bridgeQuestion: ko
        ? "전체 흐름 초안을 공유하는 시점과, 안내 문구·이미지를 직접 손볼 수 있는 범위를 미리 나눠 둘까요?"
        : "Can we set a clear handoff time so one person drafts the flow and another shapes the wording and images before publishing?",
    },
  ];

  return {
    presetId: "design-critique",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "'봄맞이 이벤트 안내 확정'으로 보이지만, 3곳 모두 겉으로 맞장구친 뒤 걱정과 역할 아쉬움이 남았어요."
      : "The notes say 'spring sale plan locked,' yet 3 moments left worries and role hopes unsaid behind polite nods.",
    hotspots: specs.map((spec, idx) => ({
      ...spec,
      linkedMomentId: findMatchingMomentId(
        spec.turnIds,
        spec.anchorTurnId,
        analysis,
        idx,
      ),
    })),
  };
}

function buildAdvisorRashomonPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const park = speakerByPattern(
    turns,
    /park|박팀장/i,
    ko ? "박팀장" : "Manager Park",
  );
  const sungmin = speakerByPattern(
    turns,
    /sungmin|성민/i,
    ko ? "성민" : "Sungmin",
  );
  const seoyeon = speakerByPattern(
    turns,
    /seoyeon|서연/i,
    ko ? "서연" : "Seoyeon",
  );

  const specs: Omit<DivergenceHotspot, "linkedMomentId">[] = [
    {
      id: "hotspot-1",
      anchorTurnId: "turn-5",
      turnIds: ["turn-1", "turn-2", "turn-3", "turn-4", "turn-5"],
      timestampStart: "02:10",
      timestampEnd: "03:24",
      title: ko
        ? "가벼운 '어떨까요?'가 선임의 동조를 거쳐 저녁 퀴즈 추가로 굳어졌어요"
        : "A casual 'what if?' plus quick backing locked a bigger offsite plan",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-5", park),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-5",
        ko ? "네, 알겠습니다." : "Sure, got it.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: park,
          feel: "aligned",
          privateRead: ko
            ? "분위기를 띄울 아이디어를 꺼냈고 선임 지원까지 붙어서, 다들 좋다고 합의한 줄 알았어요."
            : "Thought the casual quiz idea clicked cleanly once last year's slides were offered.",
        },
        {
          speaker: sungmin,
          feel: "aligned",
          privateRead: ko
            ? "작년에 쓴 퀴즈 자료를 주면 금방 풀리는 일이라고 가볍게 기억했어요."
            : "Thought sharing last year's quiz slides solved the main setup work.",
        },
        {
          speaker: seoyeon,
          feel: "unresolved",
          privateRead: ko
            ? "자료보다 숙소·식사 예약과 전체 진행 준비가 더 빠듯한데, 분위기에 밀려 '네, 알겠습니다'로 접었어요."
            : "Lodging and meal prep were already tight—not just slides—yet felt unable to push back once both agreed.",
        },
      ],
      mediatedSummary: ko
        ? "가벼운 아이디어와 자료 지원이 겹치면서, 기존 준비 일정에서 무엇을 줄일지 확인 없이 할 일만 커졌어요."
        : "A casual quiz idea gained momentum from offered slides, leaving real prep hours and what to trim unchecked under polite agreement.",
      bridgeQuestion: ko
        ? "작년 퀴즈 자료를 쓰더라도, 3주 안에 무리 없이 마치려면 기존 일정에서 무엇을 먼저 줄여야 할까요?"
        : "Even reusing last year's slides, what part of the existing plan should shrink to keep prep realistic in three weeks?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-6",
      turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
      timestampStart: "11:05",
      timestampEnd: "11:38",
      title: ko
        ? "시간 부담을 줄이려던 타협 제안이 3초 만에 막혔어요"
        : "A 3-second cut-off blocked a schedule compromise",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-9", sungmin),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-9",
        ko ? "음... 네, 맞춰보겠습니다." : "Okay, I'll try.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: park,
          feel: "aligned",
          privateRead: ko
            ? "조별 토론은 살리되 알차게 진행하는 현실적인 절충에 합의했다고 기억했어요."
            : "Remembered a fair middle ground: keep the group discussion, run it tightly.",
        },
        {
          speaker: sungmin,
          feel: "aligned",
          privateRead: ko
            ? "워크숍의 핵심 분위기를 지키려고 꼭 필요한 조언을 제때 했다고 여겼어요."
            : "Felt helpful advice protected what makes the offsite engaging.",
        },
        {
          speaker: seoyeon,
          feel: "cutoff",
          privateRead: ko
            ? "저녁 순서가 늘었으니 토론 질문이라도 줄이려던 유일한 타협 시도가 3초 만에 막혀서 막막했어요."
            : "The only compromise try to protect the clock was stopped in 3 seconds, leaving no breathing room.",
        },
      ],
      mediatedSummary: ko
        ? "토론을 살리려는 마음과 시간 한계에 대한 걱정이 부딪혔지만, 말이 끊긴 뒤 타협 없이 '알차게 다 하자'로 닫혔어요."
        : "Wanting lively group discussion cut short an effort to trim questions, hiding a packed clock behind 'Okay, I'll try.'",
      bridgeQuestion: ko
        ? "조별 토론 질문을 모두 남긴다면, 시간이 넘칠 때 건너뛸 질문 우선순위를 미리 정해 둘까요?"
        : "If every discussion question stays, which questions should we agree to skip first if the afternoon runs over?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-15",
      turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-17"],
      timestampStart: "19:20",
      timestampEnd: "20:03",
      title: ko
        ? "마지막 강당 예약 변경 걱정에 낙관적인 답만 오갔어요"
        : "A closing venue-booking warning met fast optimism",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-17", park),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-17",
        ko ? "네, 감사합니다." : "Okay, thanks.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: park,
          feel: "aligned",
          privateRead: ko
            ? "직접 전화하는 요령까지 알려 주며 잘 격려하고 회의를 마쳤다고 기억했어요."
            : "Felt suggesting a direct phone call settled the hall-booking worry smoothly.",
        },
        {
          speaker: seoyeon,
          feel: "unresolved",
          privateRead: ko
            ? "예약 변경이 늦어질 때 쓸 대체 공간이 없는데, '고생했어요'로 끝나 더 말 못 했어요."
            : "Knew there was still no backup room if the venue change slipped, yet wrap-up politeness closed the floor.",
        },
      ],
      mediatedSummary: ko
        ? "강당 예약 변경 지연 위험을 두고 낙관적인 조언과 막막한 걱정이 엇갈린 채 인사로 회의를 마쳤어요."
        : "Optimistic advice closed the meeting while leaving real delay risk in the hall reservation without a backup room.",
      bridgeQuestion: ko
        ? "특정 날짜까지 강당 변경 답이 안 오면 옮겨 갈 대체 공간을 미리 정해 둘까요?"
        : "If the hall change isn't confirmed by a set date, can we agree now on a backup room?",
    },
  ];

  return {
    presetId: "advisor-scope",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "윗사람과 선임은 '워크숍 일정이 깔끔히 정해졌다'고 기억했지만, 담당자는 '세 번 막힌 일정과 강당 예약 걱정'을 안고 나왔어요."
      : "Seniors remembered clean agreement; the coordinator walked out with 3 blocked schedule warnings.",
    hotspots: specs.map((spec, idx) => ({
      ...spec,
      linkedMomentId: findMatchingMomentId(
        spec.turnIds,
        spec.anchorTurnId,
        analysis,
        idx,
      ),
    })),
  };
}

function buildIncidentRashomonPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const jinwoo = speakerByPattern(
    turns,
    /jinwoo|진우/i,
    ko ? "진우" : "Jinwoo",
  );
  const daeun = speakerByPattern(turns, /daeun|다은/i, ko ? "다은" : "Daeun");
  const boram = speakerByPattern(turns, /boram|보람/i, ko ? "보람" : "Boram");
  const hyunseok = speakerByPattern(
    turns,
    /hyunseok|현석/i,
    ko ? "현석" : "Hyunseok",
  );

  const specs: Omit<DivergenceHotspot, "linkedMomentId">[] = [
    {
      id: "hotspot-1",
      anchorTurnId: "turn-5",
      turnIds: ["turn-2", "turn-3", "turn-4", "turn-5", "turn-6", "turn-7"],
      timestampStart: "03:22",
      timestampEnd: "04:41",
      title: ko
        ? "지난 안내 책임을 따지는 사이 창고 담당자의 말이 2초 만에 끊겼어요"
        : "A warehouse warning got cut off in 2s amid team blame",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-6", jinwoo),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-6",
        ko
          ? "보람 님, 창고 확인 전에 일단 주문 마감 시간부터 앞당겨야 배송 지연을 막죠."
          : "Wait, Boram—before digging into warehouse stock, we have to move up the order cutoff first to stop late deliveries.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "급한 마감 시간 변경부터 막자고 우선순위를 깔끔하게 정리한 것으로 기억했어요."
            : "Remembered putting the urgent cutoff change ahead of checking warehouse details.",
        },
        {
          speaker: daeun,
          feel: "unresolved",
          privateRead: ko
            ? "오후 1시 30분에 송장 출력이 먼저 닫혔는데 지난주 안내 탓만 돌아와 방어하느라, 전체 원인을 못 짚었다고 느꼈어요."
            : "Felt pushed into defending the 2 PM rule, losing space to look at shared bottlenecks.",
        },
        {
          speaker: boram,
          feel: "cutoff",
          privateRead: ko
            ? "창고 박스 재고와 택배 수거 시간을 말하려다 2초 만에 끊겨 입을 닫았어요."
            : "Tried flagging packing box stock and courier pickup time, got cut off after 2 seconds, and stopped with 'Okay.'",
        },
      ],
      mediatedSummary: ko
        ? "누구 잘못인지 따지는 사이, '마감부터 앞당기자'는 말이 창고 박스 재고와 택배 수거 시간 이야기를 2초 만에 덮어 버렸어요."
        : "Amid blame and urgent-fix talk, a warning about packing box stock and courier pickup time got silenced in 2 seconds and never came back.",
      bridgeQuestion: ko
        ? "누구 탓인지는 제쳐 두고, 어제 오후 창고 박스 재고와 택배 수거 시간에는 어떤 빈틈이 있었나요?"
        : "Setting team blame aside, what happened with packing box stock and the courier pickup window yesterday afternoon?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-12",
      turnIds: ["turn-9", "turn-10", "turn-11", "turn-12", "turn-13"],
      timestampStart: "12:10",
      timestampEnd: "13:18",
      title: ko
        ? "대량 주문 알림을 다음 달로 빼자 '아, 알겠습니다' 하고 식어 버렸어요"
        : "'Next month, right. Fine.' hid cold resignation over half a fix",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-13", hyunseok),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-13",
        ko
          ? "그럼 마감 변경 안내부터 우선 올리고 대량 주문 알림은 다음 달 계획에 넣어 두겠습니다."
          : "Alright, the earlier cutoff notice goes out first and the bulk-order alert goes onto next month's list.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: hyunseok,
          feel: "aligned",
          privateRead: ko
            ? "마감 변경 안내와 다음 달 알림 계획까지 양쪽 할 일이 깔끔하게 정리됐다고 적었어요."
            : "Logged both items cleanly and thought follow-up work was settled.",
        },
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "다른 배송 일정을 지키면서 이번 주 할 일 범위를 현실적으로 맞췄다고 봤어요."
            : "Thought moving alert rules protected this week's shipping schedule.",
        },
        {
          speaker: daeun,
          feel: "unresolved",
          privateRead: ko
            ? "더 싸워 봐야 감정만 상할 것 같아 '알겠습니다'로 접었지만, 알림이 빠지면 또 지연될까 걱정돼요."
            : "Said 'Fine' to stop arguing against the delay, yet still worried a notice change alone won't stop another late batch.",
        },
      ],
      mediatedSummary: ko
        ? "한쪽은 '일정 조율을 잘 마쳤다'고 기억한 반면, 다른 쪽은 '최소한의 대량 주문 알림조차 거절당해 그만뒀다'고 기억했어요."
        : "Some remembered a neat split onto next month's list; another view used 'Fine' to exit a dead end while still worrying late orders will repeat.",
      bridgeQuestion: ko
        ? "복잡한 알림 규칙은 다음 달로 두되, 이번 주에 간단한 대량 주문 미리 알림 한 줄만 같이 정해 볼까요?"
        : "Leaving full alert rules for next month, can we agree on one simple bulk-order heads-up message this week?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-15",
      turnIds: ["turn-14", "turn-15", "turn-16", "turn-17"],
      timestampStart: "18:10",
      timestampEnd: "18:50",
      title: ko
        ? "마지막에 물어본 '아니요, 괜찮아요' 뒤에 빠진 창고 확인"
        : "'No, sounds good' at 18:10 hid an unvoiced warehouse check",
      falseConsensusSpeaker: turnSpeaker(turns, "turn-17", hyunseok),
      falseConsensusQuote: turnQuote(
        turns,
        "turn-17",
        ko
          ? "네, 오늘 점검은 여기서 마무리하겠습니다."
          : "Great, let's close the review here.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: hyunseok,
          feel: "aligned",
          privateRead: ko
            ? "창고 쪽에 직접 확인까지 받았고 이견 없어서 공식적으로 마쳤다고 기억했어요."
            : "Asked the warehouse side directly before closing and took 'No, sounds good' as full sign-off.",
        },
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "창고 쪽엔 따로 챙길 문제가 없는 것으로 보고 바뀐 안내 공유할 준비로 넘어갔어요."
            : "Assumed the warehouse side had no remaining flags to raise.",
        },
        {
          speaker: boram,
          feel: "cutoff",
          privateRead: ko
            ? "초반에 끊겼던 이야기를 다시 열면 끝이 늦어질 것 같아 '아니요, 괜찮아요'로 넘기고 속으로만 걱정을 남겼어요."
            : "Felt reopening box stock and pickup times at 18:30 would drag out a tense call, so took the polite exit.",
        },
      ],
      mediatedSummary: ko
        ? "끝내기 직전 형식적인 질문에 나온 '괜찮아요'가 '문제없음'으로 받아들여져서, 꼭 필요한 창고 확인이 할 일에서 빠졌어요."
        : "End-of-meeting fatigue turned a polite 'No, sounds good' into 'zero warehouse risk,' leaving box stock and pickup checks off the list.",
      bridgeQuestion: ko
        ? "점검이 끝난 뒤에도 창고 박스 재고와 택배 수거 시간을 따로 확인하는 할 일을 하나 올려 둘까요?"
        : "Even after closing, should we add one quick follow-up check on packing box stock and courier pickup time?",
    },
  ];

  return {
    presetId: "incident-retro",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "'마감 안내 변경으로 합의 완료'로 적힌 점검 뒤에서, 팀마다 기억하는 원인과 재발 방지 방법이 완전히 어긋났어요."
      : "Behind notes saying 'earlier cutoff agreed,' different teams left with contradictory reads on the cause and safeguards.",
    hotspots: specs.map((spec, idx) => ({
      ...spec,
      linkedMomentId: findMatchingMomentId(
        spec.turnIds,
        spec.anchorTurnId,
        analysis,
        idx,
      ),
    })),
  };
}

function buildZeroPinFallbackPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  mergedPackets: BlindPinPacket[],
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const moments = analysis?.moments ?? [];
  const speakers = Array.from(new Set(turns.map((t) => t.speaker)));
  const fallbackSpeakers =
    mergedPackets.length > 0
      ? mergedPackets.map((p) => p.speaker)
      : speakers.slice(0, 3);
  const unmarkedRead = ko
    ? "이 순간은 따로 표시하지 않았어요."
    : "Didn't mark this moment.";

  const hotspots: DivergenceHotspot[] = moments.map((m, idx) => {
    const anchorTurnId =
      m.turnIds[Math.max(0, m.turnIds.length - 1)] ?? turns[0]?.id ?? "turn-1";
    const lastTurn = turns.find((t) => t.id === anchorTurnId);
    const reactions: ParticipantReaction[] = fallbackSpeakers.map((speaker) => ({
      speaker,
      feel: "unmarked" as const,
      explicit: false,
      privateRead: unmarkedRead,
    }));

    return {
      id: `hotspot-${idx + 1}`,
      linkedMomentId: m.id,
      anchorTurnId,
      turnIds: m.turnIds,
      timestampStart: m.timestampStart,
      timestampEnd: m.timestampEnd,
      title: m.title,
      falseConsensusSpeaker: lastTurn?.speaker ?? speakers[0] ?? (ko ? "화자" : "Speaker"),
      falseConsensusQuote: lastTurn?.text ?? m.observation.slice(0, 80),
      divergenceType: "aligned-anchor",
      reactions,
      mediatedSummary: ko
        ? "팀원들이 따로 표시한 순간이 없어서, 대화에서 눈에 띄는 순간을 대신 보여 드려요."
        : "No one marked a moment, so here are moments that stand out in the conversation.",
      bridgeQuestion: m.reflectionPrompt,
    };
  });

  return {
    presetId: "merged-team",
    source: "merged",
    origin: "fallback",
    participantCount: Math.max(mergedPackets.length, 1),
    roomConsensusIllusion: ko
      ? "팀원들이 따로 표시한 순간이 없어서, 대화에서 눈에 띄는 순간을 대신 보여 드려요."
      : "No one marked a moment, so here are moments that stand out in the conversation.",
    hotspots,
  };
}

function buildGenericRashomonPack(
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
  sourceOverride: "generic" | "merged" = "generic",
  participantCountOverride?: number,
  originOverride?: ScenarioRashomonPack["origin"],
): ScenarioRashomonPack {
  const ko = lang === "ko";
  const moments = analysis?.moments ?? [];
  const speakers = Array.from(new Set(turns.map((t) => t.speaker)));
  const focus = analysis?.focusPerson ?? speakers[0] ?? (ko ? "중심 인물" : "Focus");
  const reactionSpeakers =
    speakers.length >= 2
      ? speakers
      : speakers.length === 1
        ? [speakers[0], ko ? "다른 참석자" : "Another speaker"]
        : [focus, ko ? "다른 참석자" : "Another speaker"];
  const pendingRead = ko
    ? "아직 제출된 팀원 기억 코드가 없어요."
    : "No teammate memory code submitted yet.";

  const hotspots: DivergenceHotspot[] = moments.map((m, idx) => {
    const anchorTurnId =
      m.turnIds[Math.max(0, m.turnIds.length - 1)] ?? turns[0]?.id ?? "turn-1";
    const lastTurn = turns.find((t) => t.id === anchorTurnId);

    return {
      id: `hotspot-${idx + 1}`,
      linkedMomentId: m.id,
      anchorTurnId,
      turnIds: m.turnIds,
      timestampStart: m.timestampStart,
      timestampEnd: m.timestampEnd,
      title: m.title,
      falseConsensusSpeaker: lastTurn?.speaker ?? focus,
      falseConsensusQuote: lastTurn?.text ?? m.observation.slice(0, 80),
      divergenceType: "aligned-anchor",
      reactions: reactionSpeakers.map((sp) => ({
        speaker: sp,
        feel: "unmarked" as const,
        explicit: false,
        privateRead: pendingRead,
      })),
      mediatedSummary: m.observation,
      bridgeQuestion: m.reflectionPrompt,
    };
  });

  return {
    presetId: sourceOverride === "merged" ? "merged-team" : "custom",
    source: sourceOverride,
    origin: originOverride ?? "fallback",
    participantCount: participantCountOverride ?? Math.max(speakers.length, 2),
    roomConsensusIllusion: ko
      ? `아직 팀원 기억 코드가 모이지 않아, 대화 흐름에서 다시 볼 만한 순간 ${hotspots.length}곳을 먼저 보여 드려요.`
      : `No teammate memory codes merged yet—showing ${hotspots.length} ${hotspots.length === 1 ? "moment" : "moments"} worth checking from the transcript.`,
    hotspots,
  };
}

export function getRashomonPack(
  _presetId: string,
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  void _presetId;
  const exactPresetId = matchExactPresetId(turns);

  if (exactPresetId === "advisor-scope") {
    return buildAdvisorRashomonPack(turns, analysis, lang);
  }
  if (exactPresetId === "incident-retro") {
    return buildIncidentRashomonPack(turns, analysis, lang);
  }
  if (exactPresetId === "pilot-direction") {
    return buildPilotRashomonPack(turns, analysis, lang);
  }
  if (exactPresetId === "design-critique") {
    return buildCritiqueRashomonPack(turns, analysis, lang);
  }

  return buildGenericRashomonPack(turns, analysis, lang);
}

export function computeRashomonSummary(
  pack: ScenarioRashomonPack,
  userMarkedTurnIds: string[],
  _userPinFeels: Record<string, PinFeel>,
  focusPerson: string,
): RashomonSummary {
  void _userPinFeels;
  const markedSet = new Set(userMarkedTurnIds);
  let alignedHotspotCount = 0;
  let splitHotspotCount = 0;
  let unseenByFocusCount = 0;

  for (const hotspot of pack.hotspots) {
    const userPinnedHere = hotspot.turnIds.some((id) => markedSet.has(id));
    const focusReaction = hotspot.reactions.find((r) =>
      isSameName(r.speaker, focusPerson),
    );

    if (userPinnedHere) {
      alignedHotspotCount += 1;
    }

    if (isHotspotSplit(hotspot)) {
      splitHotspotCount += 1;
    }
    if (!userPinnedHere && focusReaction?.feel === "aligned") {
      unseenByFocusCount += 1;
    }
  }

  const hiddenDissentCount = pack.hotspots.filter((h) =>
    h.reactions.some((r) => r.feel === "unresolved" || r.feel === "cutoff"),
  ).length;

  return {
    hotspotCount: pack.hotspots.length,
    hiddenDissentCount,
    alignedHotspotCount,
    splitHotspotCount,
    unseenByFocusCount,
  };
}

export function computeTranscriptHash(turns: TranscriptTurn[]): string {
  const basis = turns
    .map(
      (t) =>
        `${t.id}|${t.speaker.trim().toLowerCase()}|${t.timestamp}|${t.charCount}|${t.text.trim().replace(/\s+/g, " ")}`,
    )
    .join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeRecheckSignature(
  selectedCounterfactuals: Record<string, string>,
  customMinutesRewrites: Record<string, string>,
): string {
  const cfParts = Object.entries(selectedCounterfactuals)
    .filter(([k, v]) => k.trim().length > 0 && v.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `cf:${k.trim()}=${v.trim()}`);
  const rwParts = Object.entries(customMinutesRewrites)
    .filter(([k, v]) => k.trim().length > 0 && v.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `rw:${k.trim()}=${v.trim().replace(/\s+/g, " ")}`);
  if (cfParts.length === 0 && rwParts.length === 0) return "";
  const basis = [...cfParts, ...rwParts].join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeMinutesHash(actualMinutes: string): string {
  const normalized = actualMinutes
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n");
  if (!normalized) return "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeDraftBoundRowSignature(params: {
  transcriptHash: string;
  minutesHash?: string;
  rowId: string;
  conditionIds: string[];
  selectedCounterfactuals: Record<string, string>;
  customMinutesRewrites: Record<string, string>;
}): string {
  const cleanRowId = params.rowId.trim();
  const cleanTranscriptHash = params.transcriptHash.trim();
  const cleanMinutesHash = params.minutesHash?.trim() ?? "";
  const condSet = new Set(
    params.conditionIds.map((c) => c.trim()).filter(Boolean),
  );
  const cfParts = Array.from(condSet)
    .sort((a, b) => a.localeCompare(b))
    .map((cid) => {
      const val = params.selectedCounterfactuals[cid]?.trim();
      return val ? `cf:${cid}=${val}` : "";
    })
    .filter(Boolean);
  const rawRewrite = cleanRowId
    ? params.customMinutesRewrites[cleanRowId]?.trim()
    : "";
  const rwPart = rawRewrite
    ? [`rw:${cleanRowId}=${rawRewrite.replace(/\s+/g, " ")}`]
    : [];
  if (cfParts.length === 0 && rwPart.length === 0) return "";
  const basisParts = [
    `tx:${cleanTranscriptHash}`,
    ...(cleanMinutesHash ? [`mn:${cleanMinutesHash}`] : []),
    `row:${cleanRowId}`,
    ...cfParts,
    ...rwPart,
  ];
  const basis = basisParts.join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeRowRecheckSignature(
  rowId: string,
  conditionIds: string[],
  selectedCounterfactuals: Record<string, string>,
  customMinutesRewrites: Record<string, string>,
): string {
  const cleanRowId = rowId.trim();
  const condSet = new Set(conditionIds.map((c) => c.trim()).filter(Boolean));
  const cfParts = Array.from(condSet)
    .sort((a, b) => a.localeCompare(b))
    .map((cid) => {
      const val = selectedCounterfactuals[cid]?.trim();
      return val ? `cf:${cid}=${val}` : "";
    })
    .filter(Boolean);
  const rawRewrite = cleanRowId ? customMinutesRewrites[cleanRowId]?.trim() : "";
  const rwPart = rawRewrite
    ? [`rw:${cleanRowId}=${rawRewrite.replace(/\s+/g, " ")}`]
    : [];
  if (cfParts.length === 0 && rwPart.length === 0) return "";
  const basis = [`row:${cleanRowId}`, ...cfParts, ...rwPart].join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function sanitizePacketTopicFeels(
  raw: unknown,
): Record<string, PacketTopicFeel> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, PacketTopicFeel> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 48) continue;
    if (
      val === "settled" ||
      val === "conditional" ||
      val === "unspoken" ||
      val === "unsure"
    ) {
      out[cleanKey] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizePacketTopicActions(
  raw: unknown,
): Record<string, PacketActionPolarity> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, PacketActionPolarity> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 48) continue;
    if (
      val === "proceed" ||
      val === "gate" ||
      val === "defer" ||
      val === "unsure"
    ) {
      out[cleanKey] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizePacketNextActionPlan(
  raw: unknown,
): PacketNextActionPlan | undefined {
  if (
    raw === "unset" ||
    raw === "start-now" ||
    raw === "check-first" ||
    raw === "reopen" ||
    raw === "custom"
  ) {
    return raw;
  }
  return undefined;
}

function sanitizePacketPhase(raw: unknown): PacketPhase | undefined {
  if (raw === "initial" || raw === "recheck") return raw;
  return undefined;
}

function sanitizePacketConditionalProbes(
  raw: unknown,
): Record<string, ConditionalActionStance> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, ConditionalActionStance> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 64) continue;
    if (
      val === "proceed" ||
      val === "gate" ||
      val === "clarify" ||
      val === "out-of-scope"
    ) {
      out[cleanKey] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeRecheckSignature(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeRowRecheckSignatures(
  raw: unknown,
): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 64) continue;
    const cleanSig = sanitizeRecheckSignature(val);
    if (cleanSig) {
      out[cleanKey] = cleanSig;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeRecheckPrereqOwners(
  raw: unknown,
): Record<string, boolean> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 64) continue;
    if (typeof val === "boolean") {
      out[cleanKey] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function createBlindPinPacket(params: {
  turns: TranscriptTurn[];
  speaker: string;
  prediction: UserPrediction;
  topicFeels?: Record<string, string>;
  topicActions?: Record<string, string>;
  nextActionPlan?: PacketNextActionPlan;
  includeIntendedNote?: boolean;
  packetPhase?: PacketPhase;
  conditionalProbes?: Record<string, string>;
  recheckProbes?: Record<string, string>;
  recheckPrereqOwners?: Record<string, boolean>;
  recheckSignature?: string;
  rowRecheckSignatures?: Record<string, string>;
}): BlindPinPacket {
  const transcriptHash = computeTranscriptHash(params.turns);
  const validTurnIds = new Set(params.turns.map((t) => t.id));
  const uniqueMarked = Array.from(
    new Set(params.prediction.markedTurnIds.filter((id) => validTurnIds.has(id))),
  );
  const pinFeels: Record<string, PinFeel> = {};
  for (const tid of uniqueMarked) {
    const feel = params.prediction.pinFeels[tid];
    pinFeels[tid] =
      feel === "aligned" || feel === "unresolved" || feel === "cutoff"
        ? feel
        : "unresolved";
  }

  const slug =
    params.speaker
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 12) || "speaker";
  const rand = Math.random().toString(36).slice(2, 6);

  const cleanTopicFeels = sanitizePacketTopicFeels(params.topicFeels);
  const cleanTopicActions = sanitizePacketTopicActions(params.topicActions);
  const cleanPlan = sanitizePacketNextActionPlan(params.nextActionPlan);
  const cleanPhase = sanitizePacketPhase(params.packetPhase);
  const cleanConditionalProbes = sanitizePacketConditionalProbes(
    params.conditionalProbes,
  );
  const cleanRecheckProbes = sanitizePacketConditionalProbes(
    params.recheckProbes,
  );
  const cleanRecheckPrereqOwners =
    cleanPhase === "recheck"
      ? sanitizeRecheckPrereqOwners(params.recheckPrereqOwners)
      : undefined;
  const cleanRecheckSignature = sanitizeRecheckSignature(
    params.recheckSignature,
  );
  const cleanRowRecheckSignatures = sanitizeRowRecheckSignatures(
    params.rowRecheckSignatures,
  );

  const packet: BlindPinPacket = {
    version: "mm-packet-v1",
    packetId: `pkt-${transcriptHash}-${slug}-${Date.now().toString(36).slice(-4)}${rand}`,
    transcriptHash,
    turnCount: params.turns.length,
    speaker: params.speaker.trim(),
    exportedAt: new Date().toISOString(),
    predictedDissentClosed: params.prediction.predictedDissentClosed,
    predictedQuietSpeaker: params.prediction.predictedQuietSpeaker,
    intendedStance: params.prediction.intendedStance,
    intendedNote:
      params.includeIntendedNote === true ? params.prediction.intendedNote : "",
    markedTurnIds: uniqueMarked,
    pinFeels,
    peekedTranscript: Boolean(params.prediction.peekedTranscript),
  };
  if (cleanTopicFeels) {
    packet.topicFeels = cleanTopicFeels;
  }
  if (cleanTopicActions) {
    packet.topicActions = cleanTopicActions;
  }
  if (cleanPlan && cleanPlan !== "unset") {
    packet.nextActionPlan = cleanPlan;
  }
  if (cleanPhase) {
    packet.packetPhase = cleanPhase;
  }
  if (cleanConditionalProbes) {
    packet.conditionalProbes = cleanConditionalProbes;
  }
  if (cleanRecheckProbes) {
    packet.recheckProbes = cleanRecheckProbes;
  }
  if (cleanRecheckPrereqOwners) {
    packet.recheckPrereqOwners = cleanRecheckPrereqOwners;
  }
  if (cleanRecheckSignature) {
    packet.recheckSignature = cleanRecheckSignature;
  }
  if (cleanRowRecheckSignatures) {
    packet.rowRecheckSignatures = cleanRowRecheckSignatures;
  }
  return packet;
}

export function encodePacketCode(packet: BlindPinPacket): string {
  const json = JSON.stringify(packet);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  return `MM1:${b64}`;
}

export function decodeBlindPinPacket(
  rawInput: string,
): { ok: true; packet: BlindPinPacket } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "Empty packet input" };
  }

  let parsed: unknown;
  try {
    if (trimmed.startsWith("MM1:")) {
      const token = trimmed.slice(4).replace(/\s+/g, "");
      if (!token || token.length % 4 === 1) {
        return { ok: false, error: "Invalid MM1 share code" };
      }
      const padded =
        token.replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - (token.length % 4)) % 4);
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const jsonStr = new TextDecoder().decode(bytes);
      parsed = JSON.parse(jsonStr);
    } else {
      parsed = JSON.parse(trimmed);
    }
  } catch {
    return { ok: false, error: "Could not parse packet JSON or MM1 code" };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Packet payload is not an object" };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== "mm-packet-v1") {
    return { ok: false, error: "Unsupported packet version" };
  }
  if (typeof obj.speaker !== "string" || !obj.speaker.trim()) {
    return { ok: false, error: "Packet missing speaker name" };
  }
  if (typeof obj.transcriptHash !== "string" || !obj.transcriptHash.trim()) {
    return { ok: false, error: "Packet missing transcript hash" };
  }
  if (!Array.isArray(obj.markedTurnIds)) {
    return { ok: false, error: "Packet missing markedTurnIds array" };
  }

  const cleanMarked = Array.from(
    new Set(
      obj.markedTurnIds.filter(
        (id): id is string => typeof id === "string" && id.trim().length > 0,
      ),
    ),
  );

  const rawFeels =
    obj.pinFeels && typeof obj.pinFeels === "object"
      ? (obj.pinFeels as Record<string, unknown>)
      : {};
  const cleanFeels: Record<string, PinFeel> = {};
  for (const tid of cleanMarked) {
    const val = rawFeels[tid];
    cleanFeels[tid] =
      val === "aligned" || val === "unresolved" || val === "cutoff"
        ? val
        : "unresolved";
  }

  const predClosed = obj.predictedDissentClosed;
  const cleanDissent: BlindPinPacket["predictedDissentClosed"] =
    predClosed === "0" ||
    predClosed === "1" ||
    predClosed === "2" ||
    predClosed === "3+"
      ? predClosed
      : null;

  const cleanTopicFeels = sanitizePacketTopicFeels(obj.topicFeels);
  const cleanTopicActions = sanitizePacketTopicActions(obj.topicActions);
  const cleanPlan = sanitizePacketNextActionPlan(obj.nextActionPlan);
  const cleanPhase = sanitizePacketPhase(obj.packetPhase);
  const cleanConditionalProbes = sanitizePacketConditionalProbes(
    obj.conditionalProbes,
  );
  const cleanRecheckProbes = sanitizePacketConditionalProbes(
    obj.recheckProbes,
  );
  const cleanRecheckPrereqOwners =
    cleanPhase === "recheck"
      ? sanitizeRecheckPrereqOwners(obj.recheckPrereqOwners)
      : undefined;
  const cleanRecheckSignature = sanitizeRecheckSignature(obj.recheckSignature);
  const cleanRowRecheckSignatures = sanitizeRowRecheckSignatures(
    obj.rowRecheckSignatures,
  );

  const packet: BlindPinPacket = {
    version: "mm-packet-v1",
    packetId:
      typeof obj.packetId === "string" && obj.packetId.trim()
        ? obj.packetId
        : `pkt-${obj.transcriptHash}-${obj.speaker.trim().toLowerCase()}`,
    transcriptHash: obj.transcriptHash.trim(),
    turnCount: typeof obj.turnCount === "number" ? obj.turnCount : 0,
    speaker: obj.speaker.trim(),
    exportedAt:
      typeof obj.exportedAt === "string" && obj.exportedAt
        ? obj.exportedAt
        : new Date().toISOString(),
    predictedDissentClosed: cleanDissent,
    predictedQuietSpeaker:
      typeof obj.predictedQuietSpeaker === "string"
        ? obj.predictedQuietSpeaker
        : "",
    intendedStance:
      typeof obj.intendedStance === "string" ? obj.intendedStance : "",
    intendedNote:
      typeof obj.intendedNote === "string" ? obj.intendedNote : "",
    markedTurnIds: cleanMarked,
    pinFeels: cleanFeels,
    peekedTranscript: Boolean(obj.peekedTranscript),
  };
  if (cleanTopicFeels) {
    packet.topicFeels = cleanTopicFeels;
  }
  if (cleanTopicActions) {
    packet.topicActions = cleanTopicActions;
  }
  if (cleanPlan) {
    packet.nextActionPlan = cleanPlan;
  }
  if (cleanPhase) {
    packet.packetPhase = cleanPhase;
  }
  if (cleanConditionalProbes) {
    packet.conditionalProbes = cleanConditionalProbes;
  }
  if (cleanRecheckProbes) {
    packet.recheckProbes = cleanRecheckProbes;
  }
  if (cleanRecheckPrereqOwners) {
    packet.recheckPrereqOwners = cleanRecheckPrereqOwners;
  }
  if (cleanRecheckSignature) {
    packet.recheckSignature = cleanRecheckSignature;
  }
  if (cleanRowRecheckSignatures) {
    packet.rowRecheckSignatures = cleanRowRecheckSignatures;
  }

  return { ok: true, packet };
}

export function createSamplePeerPackets(
  turns: TranscriptTurn[],
  presetId: string,
  focusPerson: string,
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): BlindPinPacket[] {
  const ko = lang === "ko";
  const basePack = getRashomonPack(presetId, turns, analysis, lang);
  const hash = computeTranscriptHash(turns);

  const turnSpeakers = Array.from(new Set(turns.map((t) => t.speaker)));
  const reactionSpeakers = Array.from(
    new Set(basePack.hotspots.flatMap((h) => h.reactions.map((r) => r.speaker))),
  );
  const allPeers = Array.from(
    new Set([...reactionSpeakers, ...turnSpeakers]),
  ).filter((sp) => !isSameName(sp, focusPerson));

  const targetPeers = allPeers.slice(0, 3);
  return targetPeers.map((peerSpeaker, peerIdx) => {
    const markedTurnIds: string[] = [];
    const pinFeels: Record<string, PinFeel> = {};
    const topicFeels: Record<string, PacketTopicFeel> = {};
    const topicActions: Record<string, PacketActionPolarity> = {};
    const notes: string[] = [];
    let closedCount = 0;

    basePack.hotspots.forEach((hotspot, hsIdx) => {
      const rx = hotspot.reactions.find((r) =>
        isSameName(r.speaker, peerSpeaker),
      );
      if (rx) {
        const preferredTurn =
          hotspot.turnIds.find((tid) => {
            const tr = turns.find((t) => t.id === tid);
            return tr && isSameName(tr.speaker, peerSpeaker);
          }) ?? hotspot.anchorTurnId;

        if (!markedTurnIds.includes(preferredTurn)) {
          markedTurnIds.push(preferredTurn);
        }
        const peerFeel: PinFeel = rx.feel === "unmarked" ? "unresolved" : rx.feel;
        pinFeels[preferredTurn] = peerFeel;
        const topicKey = `topic-${hsIdx + 1}`;
        topicFeels[topicKey] =
          peerFeel === "aligned"
            ? "settled"
            : peerFeel === "cutoff"
              ? "unspoken"
              : "conditional";
        topicActions[topicKey] =
          peerFeel === "aligned"
            ? "proceed"
            : peerFeel === "cutoff"
              ? "defer"
              : "gate";
        notes.push(rx.privateRead);
        if (peerFeel !== "aligned") closedCount += 1;
      }
    });

    if (markedTurnIds.length === 0 && turns.length > 0) {
      const fallbackTurn =
        turns.find(
          (t, i) =>
            (isSameName(t.speaker, peerSpeaker) && t.isCutoffCandidate) ||
            i === Math.min(turns.length - 1, (peerIdx + 1) * 3),
        ) ?? turns[Math.min(turns.length - 1, peerIdx)];
      markedTurnIds.push(fallbackTurn.id);
      pinFeels[fallbackTurn.id] = fallbackTurn.isCutoffCandidate
        ? "cutoff"
        : peerIdx % 2 === 0
          ? "aligned"
          : "unresolved";
    }

    const predictedDissentClosed: BlindPinPacket["predictedDissentClosed"] =
      closedCount === 0
        ? "0"
        : closedCount === 1
          ? "1"
          : closedCount === 2
            ? "2"
            : "3+";

    const firstCutoffSpeaker =
      turns.find((t) => t.isCutoffCandidate)?.speaker ??
      basePack.hotspots[0]?.reactions.find(
        (r) => r.feel === "unresolved" || r.feel === "cutoff",
      )?.speaker ??
      peerSpeaker;

    const peerNextActionPlan: PacketNextActionPlan =
      closedCount === 0
        ? "start-now"
        : closedCount === 1
          ? "check-first"
          : "reopen";

    return {
      version: "mm-packet-v1",
      packetId: `pkt-${hash}-peer-${peerIdx + 1}`,
      transcriptHash: hash,
      turnCount: turns.length,
      speaker: peerSpeaker,
      exportedAt: new Date().toISOString(),
      predictedDissentClosed,
      predictedQuietSpeaker: firstCutoffSpeaker,
      intendedStance: ko
        ? closedCount > 0
          ? "흐름을 깨지 않으려고 일단 맞장구쳤어요"
          : "이야기를 빠르게 정리하고 동의했어요"
        : closedCount > 0
          ? "Held back worries to keep things moving"
          : "Agreed and wrapped up quickly",
      intendedNote: notes[0] ?? "",
      markedTurnIds,
      pinFeels,
      peekedTranscript: false,
      ...(Object.keys(topicFeels).length > 0 ? { topicFeels } : {}),
      ...(Object.keys(topicActions).length > 0 ? { topicActions } : {}),
      nextActionPlan: peerNextActionPlan,
    };
  });
}

function feelNoteLabel(feel: PinFeel, ko: boolean): string {
  if (feel === "cutoff") {
    return ko
      ? "회의록을 보기 전에 '말이 끊겼어요'라고 표시했어요."
      : "Marked \"Got cut off\" before reading the transcript.";
  }
  if (feel === "unresolved") {
    return ko
      ? "회의록을 보기 전에 '마음에 걸렸어요'라고 표시했어요."
      : "Marked \"Felt unresolved\" before reading the transcript.";
  }
  return ko
    ? "회의록을 보기 전에 '다 같이 동의했어요'라고 표시했어요."
    : "Marked \"Felt aligned\" before reading the transcript.";
}

export function buildMergedRashomonPack(params: {
  packets: BlindPinPacket[];
  selfPacket?: BlindPinPacket | null;
  turns: TranscriptTurn[];
  analysis: AnalysisResult | null;
  lang: "en" | "ko";
  mediatedOverrides?: Record<string, MediatedOverride>;
  mediatedRoomIllusion?: string | null;
  origin?: ScenarioRashomonPack["origin"];
}): ScenarioRashomonPack {
  const {
    packets,
    selfPacket,
    turns,
    analysis,
    lang,
    mediatedOverrides,
    mediatedRoomIllusion,
    origin,
  } = params;
  const ko = lang === "ko";

  const currentHash = turns.length > 0 ? computeTranscriptHash(turns) : "";
  const selfKey = selfPacket?.speaker.trim().toLowerCase() ?? "";

  // F5: Exclude hash-mismatched packets and peer packets duplicating the focus speaker
  const bySpeaker = new Map<string, BlindPinPacket>();
  for (const pkt of packets) {
    const key = pkt.speaker.trim().toLowerCase();
    if (!key) continue;
    if (currentHash && pkt.transcriptHash && pkt.transcriptHash !== currentHash) {
      continue;
    }
    if (selfKey && key === selfKey) {
      continue;
    }
    bySpeaker.set(key, pkt);
  }
  if (selfPacket && selfKey) {
    if (
      !currentHash ||
      !selfPacket.transcriptHash ||
      selfPacket.transcriptHash === currentHash
    ) {
      bySpeaker.set(selfKey, selfPacket);
    }
  }

  const mergedPackets = Array.from(bySpeaker.values());
  const participantCount = Math.max(mergedPackets.length, 1);
  const allSpeakers = Array.from(
    new Set([
      ...turns.map((t) => t.speaker),
      ...mergedPackets.map((p) => p.speaker),
    ]),
  );

  const turnIndexMap = new Map<string, number>();
  turns.forEach((t, idx) => turnIndexMap.set(t.id, idx));

  const pinnedTurnMap = new Map<
    number,
    Array<{ packet: BlindPinPacket; turnId: string; feel: PinFeel }>
  >();

  for (const pkt of mergedPackets) {
    for (const tid of pkt.markedTurnIds) {
      const idx = turnIndexMap.get(tid);
      if (idx === undefined) continue;
      const feel = pkt.pinFeels[tid] ?? "unresolved";
      const list = pinnedTurnMap.get(idx) ?? [];
      list.push({ packet: pkt, turnId: tid, feel });
      pinnedTurnMap.set(idx, list);
    }
  }

  const sortedIndices = Array.from(pinnedTurnMap.keys()).sort((a, b) => a - b);

  // F6: 0-pin safe fallback — never fabricate aligned/unresolved reactions
  if (sortedIndices.length === 0 || turns.length === 0) {
    return buildZeroPinFallbackPack(turns, analysis, mergedPackets, lang);
  }

  // Group into contiguous episodes where gap <= 2 turns AND timestamps (if present) are within 120 seconds
  const rawClusters: number[][] = [];
  for (const idx of sortedIndices) {
    const last = rawClusters[rawClusters.length - 1];
    if (last) {
      const prevIdx = last[last.length - 1];
      const prevSec = turns[prevIdx]?.seconds ?? null;
      const currSec = turns[idx]?.seconds ?? null;
      const secDiff =
        prevSec !== null && currSec !== null ? Math.abs(currSec - prevSec) : null;
      if (idx - prevIdx <= 2 && (secDiff === null || secDiff <= 120)) {
        last.push(idx);
        continue;
      }
    }
    rawClusters.push([idx]);
  }

  const allScored = rawClusters.map((clusterIndices) => {
    const minIdx = clusterIndices[0];
    const maxIdx = clusterIndices[clusterIndices.length - 1];
    const winStart = Math.max(0, minIdx - 1);
    const winEnd = Math.min(turns.length - 1, maxIdx + 1);
    const turnIds = turns.slice(winStart, winEnd + 1).map((t) => t.id);

    // Pick anchor: prefer turn pinned as cutoff, else most-pinned turn, else last pinned turn
    let anchorIdx = clusterIndices[clusterIndices.length - 1];
    let bestAnchorScore = -1;
    for (const cIdx of clusterIndices) {
      const pinsHere = pinnedTurnMap.get(cIdx) ?? [];
      const hasCutoff = pinsHere.some((p) => p.feel === "cutoff") ? 10 : 0;
      const score = hasCutoff + pinsHere.length;
      if (score >= bestAnchorScore) {
        bestAnchorScore = score;
        anchorIdx = cIdx;
      }
    }
    const anchorTurnId = turns[anchorIdx].id;

    const reactions: ParticipantReaction[] = mergedPackets.map((pkt) => {
      const matchedPins: Array<{ idx: number; feel: PinFeel }> = [];
      for (const tid of pkt.markedTurnIds) {
        const pIdx = turnIndexMap.get(tid);
        if (pIdx !== undefined && pIdx >= winStart && pIdx <= winEnd) {
          matchedPins.push({
            idx: pIdx,
            feel: pkt.pinFeels[tid] ?? "unresolved",
          });
        }
      }
      if (matchedPins.length === 0) {
        return {
          speaker: pkt.speaker,
          feel: "unmarked" as const,
          explicit: false,
          privateRead: ko
            ? "이 순간은 따로 표시하지 않았어요."
            : "Didn't mark this moment.",
        };
      }

      const picked =
        matchedPins.find((p) => p.feel === "cutoff") ??
        matchedPins.find((p) => p.feel === "unresolved") ??
        matchedPins[0];
      const noteTrimmed = pkt.intendedNote.trim();
      const baseLabel = feelNoteLabel(picked.feel, ko);
      return {
        speaker: pkt.speaker,
        feel: picked.feel,
        explicit: true,
        privateRead: noteTrimmed ? `${baseLabel} "${noteTrimmed}"` : baseLabel,
      };
    });

    const hasExplicitAligned = reactions.some((r) => r.feel === "aligned");
    const hasCutoff = reactions.some((r) => r.feel === "cutoff");
    const hasUnresolved = reactions.some((r) => r.feel === "unresolved");
    const hasUnmarked = reactions.some((r) => r.feel === "unmarked");
    const alignedCount = reactions.filter((r) => r.feel === "aligned").length;
    const strainedCount = reactions.filter(
      (r) => r.feel === "unresolved" || r.feel === "cutoff",
    ).length;
    // F1: True split ONLY when BOTH explicit aligned and explicit strained coexist
    const isTrueSplit = alignedCount > 0 && strainedCount > 0;
    const rankScore =
      (isTrueSplit ? 100 : 0) + strainedCount * 10 + clusterIndices.length;

    return {
      anchorIdx,
      winStart,
      winEnd,
      anchorTurnId,
      turnIds,
      reactions,
      hasExplicitAligned,
      hasCutoff,
      hasUnresolved,
      hasUnmarked,
      alignedCount,
      strainedCount,
      rankScore,
    };
  });

  const nonZeroClusters = allScored.some((c) => c.strainedCount > 0)
    ? allScored.filter((c) => c.strainedCount > 0)
    : allScored;

  const ranked = nonZeroClusters
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 5)
    .sort((a, b) => a.anchorIdx - b.anchorIdx);

  const assignedMomentIds = assignUniqueMomentIds(
    ranked.map((c) => ({ turnIds: c.turnIds, anchorTurnId: c.anchorTurnId })),
    analysis,
  );

  const hotspots: DivergenceHotspot[] = ranked.map((cluster, idx) => {
    const id = `hotspot-${idx + 1}`;
    const anchorTurn = turns[cluster.anchorIdx];
    const firstTurn = turns[cluster.winStart];
    const lastTurn = turns[cluster.winEnd];
    const alignedCount = cluster.alignedCount;
    const unresolvedCount = cluster.reactions.filter(
      (r) => r.feel === "unresolved",
    ).length;
    const cutoffCount = cluster.reactions.filter((r) => r.feel === "cutoff").length;
    const strainedCount = unresolvedCount + cutoffCount;

    // F1: Classify aligned-only cleanly as "aligned-anchor" (never "silent-dissent")
    const divergenceType: DivergenceType =
      strainedCount === 0
        ? "aligned-anchor"
        : alignedCount > 0 && cutoffCount > 0
          ? "salience-split"
          : alignedCount > 0 && unresolvedCount > 0
            ? "false-consensus"
            : cutoffCount > 0
              ? "salience-split"
              : "silent-dissent";

    const rawSnippet = (anchorTurn?.text ?? "")
      .replace(/["“”]/g, "")
      .trim()
      .slice(0, 48);
    const safeTopic = sanitizeSpeakerNames(rawSnippet, allSpeakers, ko);
    const topicQuote = `${safeTopic}${safeTopic.length >= 46 ? "…" : ""}`;
    const tsLabel = anchorTurn?.timestamp ?? "";
    const strainDetailKo =
      cutoffCount > 0 && unresolvedCount > 0
        ? "말이 끊긴 느낌과 마음에 걸린 부분"
        : cutoffCount > 0
          ? "말이 끊긴 느낌"
          : "마음에 걸린 부분";
    const strainDetailEn =
      cutoffCount > 0 && unresolvedCount > 0
        ? "getting cut off and lingering worries"
        : cutoffCount > 0
          ? "getting cut off"
          : "lingering worries";

    const override = mediatedOverrides?.[id];
    let defaultTitle: string;
    let defaultSummary: string;

    // F2 + Size-Neutral Sealing: 3 structural states, ZERO headcount or cardinality hints
    if (alignedCount > 0 && strainedCount > 0) {
      defaultTitle = ko
        ? `${tsLabel} 무렵 생각이 갈린 순간`
        : `Views split around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 무렵("${topicQuote}")에서는 다들 동의했다고 기억한 쪽과 ${strainDetailKo}이 남았다고 기억한 쪽이 갈렸어요.`
        : `Around ${tsLabel} ("${topicQuote}"), memories split between feeling settled and ${strainDetailEn}.`;
    } else if (alignedCount === 0 && strainedCount > 0) {
      defaultTitle = ko
        ? `${tsLabel} 무렵 다시 얘기해 볼 순간 (${cutoffCount > 0 && unresolvedCount === 0 ? "말이 끊김" : "마음에 걸림"})`
        : `Moment to revisit around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 무렵("${topicQuote}")에서는 동의 표시 없이 ${strainDetailKo}이 남아서, 다시 얘기해 볼 만해요.`
        : `Around ${tsLabel} ("${topicQuote}"), ${strainDetailEn} came up without any mark of agreement, so it's worth revisiting.`;
    } else {
      defaultTitle = ko
        ? `${tsLabel} 무렵 비슷하게 기억한 순간`
        : `Aligned moment around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 무렵("${topicQuote}")은 걱정이나 막힘 없이 비슷하게 기억한 순간이에요.`
        : `Around ${tsLabel} ("${topicQuote}"), this moment was remembered as steady with no worries marked.`;
    }

    const defaultBridge =
      strainedCount === 0
        ? ko
          ? `${tsLabel} 무렵 정한 방향을 바탕으로, 다음 실행에서 바로 확인할 점 하나는 무엇인가요?`
          : `Building on what felt steady around ${tsLabel}, what's one detail to check before we act?`
        : ko
          ? `${tsLabel} 무렵 이야기를 다시 꺼낸다면, 다음 회의 처음 5분 동안 어떤 질문으로 확인해 볼까요?`
          : `Reopening the topic from ${tsLabel}, what simple question would help us check if everyone's truly on the same page?`;

    return {
      id,
      linkedMomentId: assignedMomentIds[idx] ?? `moment-${idx + 1}`,
      anchorTurnId: cluster.anchorTurnId,
      turnIds: cluster.turnIds,
      timestampStart: firstTurn?.timestamp ?? anchorTurn?.timestamp ?? "00:00",
      timestampEnd: lastTurn?.timestamp ?? anchorTurn?.timestamp ?? "00:00",
      title: override?.title ?? defaultTitle,
      falseConsensusSpeaker: anchorTurn?.speaker ?? mergedPackets[0].speaker,
      falseConsensusQuote: anchorTurn?.text ?? "",
      divergenceType,
      reactions: cluster.reactions,
      mediatedSummary: override?.mediatedSummary ?? defaultSummary,
      bridgeQuestion: override?.bridgeQuestion ?? defaultBridge,
    };
  });

  const splitCount = hotspots.filter((h) => isHotspotSplit(h)).length;
  const revisitOnlyCount = hotspots.filter(
    (h) => !isHotspotSplit(h) && isHotspotRevisit(h),
  ).length;
  let defaultIllusion: string;
  if (splitCount > 0 && revisitOnlyCount > 0) {
    defaultIllusion = ko
      ? `이름을 가린 채 모아 보니, 생각이 갈린 순간이 ${splitCount}곳, 다시 얘기해 볼 순간이 ${revisitOnlyCount}곳 있었어요.`
      : `With names hidden, views split at ${splitCount} ${splitCount === 1 ? "moment" : "moments"}, and ${revisitOnlyCount} more ${revisitOnlyCount === 1 ? "is" : "are"} worth revisiting.`;
  } else if (splitCount > 0) {
    defaultIllusion = ko
      ? `이름을 가린 채 모아 보니, 생각이 갈린 순간이 ${splitCount}곳 있었어요.`
      : `With names hidden, views split at ${splitCount} ${splitCount === 1 ? "moment" : "moments"} after what sounded like agreement.`;
  } else if (revisitOnlyCount > 0) {
    defaultIllusion = ko
      ? `이름을 가린 채 모아 보니, 다시 얘기해 볼 순간이 ${revisitOnlyCount}곳 있었어요.`
      : `With names hidden, ${revisitOnlyCount} ${revisitOnlyCount === 1 ? "moment is" : "moments are"} worth revisiting.`;
  } else {
    defaultIllusion = ko
      ? "이름을 가린 채 모아 보니, 걱정이나 막힘이 따로 표시된 순간은 없었어요."
      : "With names hidden, the marked moments didn't flag any worries or cut-offs.";
  }

  return {
    presetId: "merged-team",
    source: "merged",
    origin: origin ?? "real-merged",
    participantCount,
    roomConsensusIllusion: mediatedRoomIllusion ?? defaultIllusion,
    hotspots,
  };
}
