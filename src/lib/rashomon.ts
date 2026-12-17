import type { AnalysisResult, UserPrediction } from "@/lib/meetingmirror";
import type { TranscriptTurn } from "@/lib/transcript";

export type MirrorMode = "rashomon" | "solo";
export type MediationMode = "mediated" | "raw";
export type PinFeel = "aligned" | "unresolved" | "cutoff";
export type ReactionFeel = PinFeel | "unmarked";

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
  const placeholder = ko ? "한 참석자" : "one speaker";
  const sorted = [...speakers]
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const sp of sorted) {
    const tokens = [sp];
    // Also strip English first/last segments if multi-word like "Prof. Park"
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
        ? "A안 일정 고정 직후: '합의 완료' vs '검증 기준 누락'"
        : "After locking Option A: 'Aligned' vs 'Checks still missing'",
      falseConsensusSpeaker: taeyun,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-6",
        ko
          ? "반나절이면 이번 주 일정이 빠듯해져요. 우선 A안을 기본 트랙으로 고정하고 가죠."
          : "Half a day puts this week's schedule at risk. Let's lock Option A as our primary direction.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "일정 리스크를 정리하고 다 같이 A안 기본 트랙으로 깔끔히 합의했다고 기억함."
            : "Remembered a crisp alignment on Option A once schedule risk was clarified.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "반나절 검증 없이 나가면 결과가 해석 불능이 될 수 있다는 우려가 남았는데 일정을 깨기 싫어 멈춤."
            : "Felt prompt validation risk stayed unresolved, but stopped pressing to avoid delaying the week.",
        },
        {
          speaker: minjun,
          feel: "unresolved",
          privateRead: ko
            ? "최소한 검증 통과 기준이라도 정하고 넘어갈 줄 알았는데 곧바로 잠겨 아쉽다고 느낌."
            : "Expected at least a baseline check criterion before locking Option A.",
        },
      ],
      mediatedSummary: ko
        ? "회의록에는 'A안 고정'으로 정리됐지만, 참여자 기억은 '일정 방향 합의'와 '사전 검증 기준 미확정'으로 갈렸습니다. 방향 자체보다 최소 검증 조건이 비어 있었던 지점입니다."
        : "While the transcript closes smoothly on Option A, post-meeting recall split between 'track agreed' and 'minimum prompt-check criteria left open.'",
      bridgeQuestion: ko
        ? "A안 트랙은 유지하되, 다음 주 파일럿 시작 전 30분 안에 통과시킬 최소 검증 체크 한 가지는 무엇인가요?"
        : "Keeping Option A locked, what single 30-minute smoke check makes prompt outputs trustworthy before pilot launch?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-11",
      turnIds: ["turn-8", "turn-9", "turn-10", "turn-11", "turn-12"],
      timestampStart: "14:15",
      timestampEnd: "15:18",
      title: ko
        ? "지도교수 일정 언급 1턴 만에 B안 철회"
        : "Option B folded in 1 turn after advisor deadline note",
      falseConsensusSpeaker: minjun,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-11",
        ko
          ? "아, 그렇게 일정이 잡혀 있군요. 그렇다면 A안으로 가는 게 맞겠네요."
          : "Oh, right, I forgot that date was already communicated. Then A is probably better.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "외부 일정 제약을 공유하자 모두가 A안의 현실성을 납득했다고 기억함."
            : "Took the immediate nod as genuine agreement once advisor timing was clear.",
        },
        {
          speaker: minjun,
          feel: "unresolved",
          privateRead: ko
            ? "B안 자체가 아니라 '비교 조건 분리' 설계를 A안에 이식할 틈 없이 접었다고 느낌."
            : "Conceded Option B verbally because of the external date, yet missed porting its cleaner comparison structure.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "데이터 비교 깔끔함까지 같이 폐기된 것처럼 느껴져 뒤에서 한 번 더 말할지 망설임."
            : "Sensed the room dropped clean data separation alongside Option B.",
        },
      ],
      mediatedSummary: ko
        ? "외부 마감 언급 직후 나온 동의가 '대안의 포기'뿐 아니라 '비교 기준 설계까지 필요 없다'는 뜻으로 과잉 해석되었습니다."
        : "Fast compliance after an external deadline was read as full satisfaction, obscuring a still-useful design property from Option B.",
      bridgeQuestion: ko
        ? "일정 보고가 끝난 지금 조건 안에서, B안에서 가져오려던 데이터 비교 기준 하나만 어떻게 남길 수 있을까요?"
        : "Within the fixed advisor date, what one comparison guard from Option B can still live inside Option A?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-14",
      turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-20"],
      timestampStart: "22:04",
      timestampEnd: "29:12",
      title: ko
        ? "22:19 +2초 말 끊김 & 마무리 '수고하셨습니다' 이면의 침묵"
        : "22:19 +2s cut-off & unvoiced caution behind 'Sounds good'",
      falseConsensusSpeaker: taeyun,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-16",
        ko
          ? "다들 A안으로 가는 데 이견 없으시죠? 다음 주 셋업 때 남은 이슈는 따로 챙깁시다."
          : "Everyone good with Option A? We can track remaining setup details as we go next week.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: taeyun,
          feel: "aligned",
          privateRead: ko
            ? "요약 후 질문받을 생각으로 잠시 멈췄고, 마지막에 모두 이견 없이 잘 닫았다고 기억함."
            : "Intended to pause only for the summary and felt the meeting wrapped cleanly with everyone aligned.",
        },
        {
          speaker: hyunah,
          feel: "cutoff",
          privateRead: ko
            ? "22:19에 질문 진입이 2초 만에 잘린 뒤, 끝나는 분위기에서 다시 열기 어려워 '수고하셨습니다'만 남김."
            : "Felt the floor close after being cut off +2s at 22:19 and could not re-open the thread at close.",
        },
        {
          speaker: jisu,
          feel: "unresolved",
          privateRead: ko
            ? "모집 편향 우려가 체크리스트 한 줄로 밀리고, 조용한 팀원 질문도 묻힌 채 끝난 게 찝찝함."
            : "Felt recruitment-bias risk and a teammate's interrupted question remained sidelined under wrap-up speed.",
        },
      ],
      mediatedSummary: ko
        ? "진행 측 기억에는 '효율적 마무리'로 남았지만, 기록 일부 구간에서는 진입이 끊긴 뒤 끝내 되찾지 못한 질문과 보류된 리스크가 침묵으로 남아 있었습니다."
        : "Where pacing felt like a clean close to the lead, another perspective experienced a cut-off entry that never found a safe re-opening.",
      bridgeQuestion: ko
        ? "마무리에서 다루지 못한 질문과 모집 편향 우려를 다음 셋업 전 5분 비동기 체크로 회수해 볼까요?"
        : "Before Monday setup, can we open a 5-minute async thread specifically for any unasked screen-flow or bias questions?",
    },
  ];

  return {
    presetId: "pilot-direction",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "전원 'Option A 확정'으로 끝난 회의록 뒤에서 3곳의 인식 분기가 포착됨"
      : "Behind a 'unanimous Option A' transcript, 3 moments split sharply across attendees",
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
        ? "완충 질문 직후 나온 '네, 좋아요'의 서로 다른 해석"
        : "Opposite reads on a quick 'Okay, sounds good' after a hedged critique",
      falseConsensusSpeaker: donghyun,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-5",
        ko
          ? "아, 데이터가 그렇게 나왔으면 그게 맞겠네요. 네, 좋아요."
          : "Oh, if the funnel data points that way, that makes sense. Okay, sounds good.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: donghyun,
          feel: "aligned",
          privateRead: ko
            ? "퍼널 데이터를 설명하자 첫 화면 가이드 길이에 대한 우려도 바로 해소됐다고 기억함."
            : "Read the quick agreement as conviction once funnel numbers were shared.",
        },
        {
          speaker: yuna,
          feel: "aligned",
          privateRead: ko
            ? "데이터 근거가 맞아떨어져 자연스럽게 넘어간 구간으로 기억함."
            : "Saw a quick, constructive alignment grounded in onboarding metrics.",
        },
        {
          speaker: minseo,
          feel: "unresolved",
          privateRead: ko
            ? "'사용자가 무겁게 느끼지 않을까'라는 UX 피로감 우려를 질문형으로 돌렸다가 1턴 만에 삼켜버렸다고 느낌."
            : "Softened the onboarding fatigue critique into a question and folded at the first data reply.",
        },
      ],
      mediatedSummary: ko
        ? "완충 어조('혹시 ~지 않을까 잠깐 생각')가 질문처럼 들려 데이터 설명 직후 '우려 해소'로 오해되었고, 실제 사용자 부담 검토는 빠졌습니다."
        : "A hedged UX concern sounded like an informational question, causing the data reply to be remembered as resolving the concern completely.",
      bridgeQuestion: ko
        ? "퍼널 지표 방향은 유지하되, 첫 사용자 피로도를 줄일 1단계 마이크로 카피 완화안을 1개만 붙일까요?"
        : "With the funnel guide intact, is there one lighter first-step friction reduction worth testing in QA?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-9",
      turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
      timestampStart: "11:05",
      timestampEnd: "12:01",
      title: ko
        ? "알림 권한 타이밍: '데이터 측정 합의' vs '맥락 파괴 걱정'"
        : "Notification prompt timing: 'Opt-in test locked' vs 'Context concern dropped'",
      falseConsensusSpeaker: donghyun,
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
            ? "그로스 목표 때문에 가입 직후 측정으로 깔끔히 합의한 줄 알았음."
            : "Thought Growth's goal settled the sign-up timing with no lingering doubts.",
        },
        {
          speaker: minseo,
          feel: "unresolved",
          privateRead: ko
            ? "초반 알림 거부율 리스크를 더 짚고 싶었지만 '그로스 요청' 앞에서 빠져나갈 구멍을 찾듯 수용함."
            : "Still worried early prompts spike opt-out frustration, yet ceded immediately to the Growth request.",
        },
      ],
      mediatedSummary: ko
        ? "목표 지표를 맞춘 결정 아래에 '초기 거부율 급증 시 되돌릴 안전장치' 논의가 생략된 채 동의 표현이 남았습니다."
        : "Under metric urgency, verbal alignment hid an unvoiced worry about user permission fatigue and missing rollback thresholds.",
      bridgeQuestion: ko
        ? "가입 직후 배치하되, 거부율이 몇 %를 넘기면 첫 작업 이후로 옮기는 기준을 미리 정해둘까요?"
        : "If we test sign-up timing first, what opt-out threshold would trigger moving it after the first task?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-11",
      turnIds: ["turn-10", "turn-11", "turn-12", "turn-13", "turn-14"],
      timestampStart: "18:10",
      timestampEnd: "18:45",
      title: ko
        ? "오너십 분배 중 +3초 말 끊김으로 담당 역할까지 양보됨"
        : "+3s cut-off during handoff split design ownership unintentionally",
      falseConsensusSpeaker: yuna,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-14",
        ko
          ? "좋아요, 그럼 이번 스프린트 범위는 이걸로 확정하겠습니다."
          : "Perfect, let's lock this as our sprint scope.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: donghyun,
          feel: "aligned",
          privateRead: ko
            ? "서로 부담을 덜어주며 내가 초안을 잡기로 자연스럽게 분담됐다고 기억함."
            : "Thought offering to draft the whole pass helped relieve everyone smoothly.",
        },
        {
          speaker: minseo,
          feel: "cutoff",
          privateRead: ko
            ? "실은 첫 화면 카피와 톤은 맡고 싶었는데 말끝을 상대에게 넘기자마자 3초 만에 정리돼 QA로 밀렸다고 느낌."
            : "Actually wanted to shape first-screen copy/interactions, felt paused in 3s once hedging the offer.",
        },
      ],
      mediatedSummary: ko
        ? "양보형 완충 표현 직후 빠른 선의의 제안이 겹치면서, '효율적 분담'과 '원하던 기여 역할 상실'로 기억이 엇갈렸습니다."
        : "A well-meant offer to take the whole draft collided with a hedged bid for ownership, leaving role expectations mismatched.",
      bridgeQuestion: ko
        ? "흐름 초안과 첫 화면 카피/마이크로인터랙션을 이번 스프린트에서 반반씩 다시 나눌 수 있을까요?"
        : "Can we split first-screen copy & micro-interactions separately from the full-flow draft?",
    },
  ];

  return {
    presetId: "design-critique",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "'스프린트 범위 깔끔히 확정'으로 보이지만 3곳 모두 표면 동조 뒤 우려·역할 괴리가 남음"
      : "Behind a polite 'sprint scope locked' log, 3 polite nods masked unresolved critiques and lost ownership",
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
    /park|박교수/i,
    ko ? "박교수" : "Prof. Park",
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
        ? "가벼운 '어떨까요?'가 선배 동조를 거쳐 3조건 확장으로 굳어짐"
        : "Casual idea plus senior's help turned into unnegotiated scope lock",
      falseConsensusSpeaker: park,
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
            ? "리뷰어 방어용 아이디어를 꺼냈고 선배 지원까지 붙어 모두 좋다고 합의한 줄 알았음."
            : "Saw a casual reviewer-proofing suggestion click cleanly once Sungmin offered scripts.",
        },
        {
          speaker: sungmin,
          feel: "aligned",
          privateRead: ko
            ? "내가 스크립트를 주면 금방 해결되는 문제라고 가볍게 기억함."
            : "Thought sharing last semester's script removed the whole bottleneck.",
        },
        {
          speaker: seoyeon,
          feel: "unresolved",
          privateRead: ko
            ? "코드가 아니라 참가자 모집·전처리 3배 부담이 핵심인데 위계 앞에서 '네, 알겠습니다'로 접음."
            : "Recruitment & session hours tripled—not code—yet felt unable to push back after advisor + senior agreed.",
        },
      ],
      mediatedSummary: ko
        ? "상위 위계의 아이디어와 구현 지원 제안이 겹치며 '실무 모집·진행 병목 해소 여부'가 검증되지 않은 채 범위가 3배로 고정됐습니다."
        : "An exploratory suggestion gained momentum via coding help, leaving real-world recruitment and session load unexamined beneath polite agreement.",
      bridgeQuestion: ko
        ? "스크립트를 재사용하더라도 참가자 모집/전처리 시간상 3조건을 다 넣으려면 기존 표본이나 절차 중 무엇을 줄여야 할까요?"
        : "Even with reused scripts, if recruitment takes 3x time, which study dimension needs to scale down for a 3-week deadline?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-6",
      turnIds: ["turn-6", "turn-7", "turn-8", "turn-9"],
      timestampStart: "11:05",
      timestampEnd: "11:38",
      title: ko
        ? "실행 부담 타협 시도 3초 만에 차단 → '맞춰보겠습니다' 이면"
        : "Workload trade-off cut off in +3s → forced 'Okay, I'll try'",
      falseConsensusSpeaker: sungmin,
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
            ? "정성 깊이를 살리되 컴팩트하게 진행하는 실용적 절충에 합의했다고 기억함."
            : "Remembered a balanced compromise: keep qualitative prompts, tighten session pacing.",
        },
        {
          speaker: sungmin,
          feel: "aligned",
          privateRead: ko
            ? "리뷰 포인트 사수를 위해 필요한 조언을 제때 했다고 여김."
            : "Felt protective guidance kept the paper's core venue fit intact.",
        },
        {
          speaker: seoyeon,
          feel: "cutoff",
          privateRead: ko
            ? "실험 조건이 늘었으니 문항이라도 줄이려던 유일한 타협 제안이 3초 만에 막혀 현실적 출구가 막힘."
            : "The only trade-off attempt to protect schedule was blocked in 3s; left feeling cornered.",
        },
      ],
      mediatedSummary: ko
        ? "논문 깊이를 지키려는 선의와 1저자의 시간 상한 경고가 정면 충돌했으나, 말 끊김 이후 타협 협상 대신 일방적 '컴팩트 진행' 지시로 닫혔습니다."
        : "Efforts to guard qualitative rigor cut off the first author's sole trade-off bid, masking an impossible schedule behind 'Okay, I'll try.'",
      bridgeQuestion: ko
        ? "정성 질문을 모두 남긴다면, 각 세션 진행 시간(분)이나 참가자 수의 현실적 상한은 어디까지 줄여야 할까요?"
        : "If all qualitative prompts stay, how must session length or sample size adjust to stay physically doable?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-15",
      turnIds: ["turn-13", "turn-14", "turn-15", "turn-16", "turn-17"],
      timestampStart: "19:20",
      timestampEnd: "20:03",
      title: ko
        ? "마무리 IRB 일정 경고에 대한 낙관적 해법 vs 1저자 체념"
        : "Closing IRB warning met with fast optimism vs. quiet resignation",
      falseConsensusSpeaker: park,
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
            ? "긴급 심사 메일 팁까지 주며 잘 격려하고 랩미팅을 마쳤다고 기억함."
            : "Felt giving an expedited-review tip resolved the IRB snag smoothly.",
        },
        {
          speaker: seoyeon,
          feel: "unresolved",
          privateRead: ko
            ? "행정실 절차상 긴급 심사가 안 될 경우 플랜 B가 전혀 없는데 '고생했어요'로 닫혀 더 말 꺼낼 수 없었음."
            : "Knew expedited review still lacks a fallback if delayed, yet felt wrap-up politeness ended discussion.",
        },
      ],
      mediatedSummary: ko
        ? "마감 3주 전 행정/IRB 병목 리스크에 대해 긍정적 낙관과 실질적 마비 우려가 어긋난 채 감사 인사로 종료되었습니다."
        : "Optimistic procedural advice closed the meeting while leaving high schedule risk in IRB approval completely contingent with no Plan B.",
      bridgeQuestion: ko
        ? "금요일까지 긴급 IRB 확답이 안 나오면 3번째 조건은 파일럿으로 돌리는 플랜 B 기준선을 미리 세워둘까요?"
        : "If IRB does not clear by Friday, can we pre-agree that Condition 3 stays exploratory?",
    },
  ];

  return {
    presetId: "advisor-scope",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "윗선(지도교수·선배)은 '깔끔한 3조건 합의', 1저자는 '3번 연속 막힌 일정·IRB 경고'로 전혀 다른 회의를 기억함"
      : "Advisor & senior left remembering clean scope alignment; first author left holding 3 blocked feasibility warnings",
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
        ? "프론트–백엔드 PR 공방 사이 인프라 DB 진입 2초 만에 차단"
        : "Infra DB cap warning cut off in +2s amid team blame defense",
      falseConsensusSpeaker: jinwoo,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-6",
        ko
          ? "보람 님, 인프라 설정 보기 전에 일단 프론트 재시도 루프 핫픽스부터 막아야 재발을 끊죠."
          : "Wait, Boram—before digging into infra config, we have to hotfix the frontend retry loop first to stop the bleeding.",
      ),
      divergenceType: "salience-split",
      reactions: [
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "급한 재시도 루프 출혈부터 끄자고 우선순위를 정리한 것으로 기억함."
            : "Remembered prioritizing the urgent retry-loop hotfix before secondary config details.",
        },
        {
          speaker: daeun,
          feel: "unresolved",
          privateRead: ko
            ? "백엔드 8초 지연이 선행됐는데 PR 코멘트 탓만 돌아와 방어하느라 전체 원인을 못 짚었다고 느낌."
            : "Felt cornered defending the 2s contract violation, losing space to inspect shared bottlenecks.",
        },
        {
          speaker: boram,
          feel: "cutoff",
          privateRead: ko
            ? "프론트·백엔드 모두를 넘어선 DB 커넥션 풀 포화·알람 부재를 짚으려다 2초 만에 끊겨 입을 닫음."
            : "Held the shared DB pool saturation cause, got cut off in +2s, and backed out cleanly with 'Okay'.",
        },
      ],
      mediatedSummary: ko
        ? "책임 귀속 공방 속에서 '즉시 핫픽스 우선'이라는 명분이 양 팀을 관통하는 인프라·커넥션 풀 병목 진단을 2초 만에 가려버렸습니다."
        : "Under hotfix urgency and blame defense, a critical third-party infrastructure signal was silenced in +2s and never surfaced.",
      bridgeQuestion: ko
        ? "어플리케이션 PR 귀속을 떠나서, 어제 18분간 DB 커넥션 풀이 포화되던 순간 인프라·모니터링 공백은 무엇이었나요?"
        : "Setting team fault aside, what happened at the shared DB pool and alerting layer during yesterday's 18 minutes?",
    },
    {
      id: "hotspot-2",
      anchorTurnId: "turn-12",
      turnIds: ["turn-9", "turn-10", "turn-11", "turn-12", "turn-13"],
      timestampStart: "12:10",
      timestampEnd: "13:18",
      title: ko
        ? "슬로우 쿼리 백로그 이동 직후 '아, 알겠습니다' 냉각 이탈"
        : "'Backlog, right. Fine.' masked cold resignation over half-fix",
      falseConsensusSpeaker: hyunseok,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-13",
        ko
          ? "그럼 백오프 핫픽스 우선 배포하고 슬로우 쿼리는 다음 스프린트 티켓으로 올리겠습니다."
          : "Alright, backoff hotfix ships first and slow-query work goes onto next sprint's board.",
      ),
      divergenceType: "false-consensus",
      reactions: [
        {
          speaker: hyunseok,
          feel: "aligned",
          privateRead: ko
            ? "핫픽스와 다음 스프린트 백로그 티켓까지 양쪽 액션이 깔끔히 정리됐다고 기록함."
            : "Logged both actions cleanly and considered postmortem follow-up complete.",
        },
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "피처 일정을 방어하고 현 스프린트 범위를 현실적으로 지켰다고 판단함."
            : "Thought pushing query work kept current sprint feature commitments safe.",
        },
        {
          speaker: daeun,
          feel: "unresolved",
          privateRead: ko
            ? "더 싸워봐야 감정싸움만 될 것 같아 '알겠습니다'로 접었지만, 반쪽짜리 방어안이라 재발이 걱정됨."
            : "Used 'Fine' to stop arguing against backlog deferral, yet left believing retry hotfix alone won't prevent recurrence.",
        },
      ],
      mediatedSummary: ko
        ? "진행자와 백엔드는 '일정 조율 합의'로 기억한 반면, 프론트엔드는 '최소 지연 알람 연계조차 거절당한 냉각 순응'으로 기억합니다."
        : "Facilitator and Backend logged a clean split into next sprint; Frontend used 'Fine' to exit a stalemate while doubting prevention completeness.",
      bridgeQuestion: ko
        ? "무거운 쿼리 튜닝은 다음 스프린트로 빼되, 이번 주에 8초 지연 알람 임계치 1줄만 같이 넣으면 재발 방지가 될까요?"
        : "Leaving full query tuning in backlog, can we ship one low-cost latency alert threshold alongside backoff this week?",
    },
    {
      id: "hotspot-3",
      anchorTurnId: "turn-15",
      turnIds: ["turn-14", "turn-15", "turn-16", "turn-17"],
      timestampStart: "18:10",
      timestampEnd: "18:50",
      title: ko
        ? "초대받은 마무리 턴 '아니요, 괜찮아요'와 빠진 인프라 안전망"
        : "'No, sounds good' when invited at 18:10 hid unvoiced infra risk",
      falseConsensusSpeaker: hyunseok,
      falseConsensusQuote: turnQuote(
        turns,
        "turn-17",
        ko
          ? "네, 회고는 여기서 마무리하겠습니다."
          : "Great, let's close the postmortem here.",
      ),
      divergenceType: "silent-dissent",
      reactions: [
        {
          speaker: hyunseok,
          feel: "aligned",
          privateRead: ko
            ? "인프라 담당자에게 직접 확인까지 받았고 이견 없어 공식 종료했다고 기억함."
            : "Explicitly asked infra before closing and heard 'No, sounds good' as clean sign-off.",
        },
        {
          speaker: jinwoo,
          feel: "aligned",
          privateRead: ko
            ? "인프라 이슈가 특별히 없는 것으로 보고 핫픽스 머지 준비로 넘어감."
            : "Assumed infra had zero remaining operational flags.",
        },
        {
          speaker: boram,
          feel: "cutoff",
          privateRead: ko
            ? "초반에 끊겼던 분위기를 다시 열면 종료가 늦어질 것 같아 '아니요, 괜찮아요'로 넘기고 속으로만 티켓을 생각함."
            : "Room tension made reopening DB pool caps at 18:30 feel heavy; defaulted to polite exit instead.",
        },
      ],
      mediatedSummary: ko
        ? "종료 직전 형식적 확인에서의 '괜찮아요'가 '인프라 리스크 없음'으로 번역되면서 핵심 시스템 가드가 액션 보드에서 누락되었습니다."
        : "Wrap-up fatigue turned a polite 'No, sounds good' into 'zero infra risk,' dropping operational pool guards from the action list.",
      bridgeQuestion: ko
        ? "회고가 닫힌 뒤에도 DB 커넥션 풀 상한·알람 점검 티켓 하나를 비동기로 액션 보드에 올릴 필요가 있을까요?"
        : "Post-meeting, should we still log one async infra ticket auditing DB pool limits and alert thresholds?",
    },
  ];

  return {
    presetId: "incident-retro",
    source: "preset",
    origin: "preset",
    participantCount: countUniqueReactors(specs, turns),
    roomConsensusIllusion: ko
      ? "'백오프 핫픽스 액션 합의 완료'로 적힌 회고 뒤에서 백엔드·프론트·인프라 3팀의 원인·안전망 인식이 완전히 어긋남"
      : "Behind a 'backoff action locked' postmortem log, Backend, Frontend, and SRE left with three contradictory reads",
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
    ? "순수 블라인드 회상에서 별도 핀을 남기지 않음 (미표시)."
    : "Left unmarked during Pure Blind Recall.";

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
        ? "제출된 블라인드 회상 패킷에 표시된 핀이 없어, 전사 기반 참고 구간만 미표시 상태로 보여줍니다."
        : "No blind-recall pins were logged in the submitted packets; showing transcript reference moments as unmarked.",
      bridgeQuestion: m.reflectionPrompt,
    };
  });

  return {
    presetId: "merged-team",
    source: "merged",
    origin: "fallback",
    participantCount: Math.max(mergedPackets.length, 1),
    roomConsensusIllusion: ko
      ? "제출된 블라인드 회상 패킷에 표시된 핀이 없어 전사 참고 구간으로 폴백되었습니다."
      : "No blind-recall pins were marked in submitted packets; showing unmarked transcript fallback.",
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
  const focus = analysis?.focusPerson ?? speakers[0] ?? (ko ? "주도자" : "Lead");
  const secondary =
    speakers.find((s) => !isSameName(s, focus)) ?? (ko ? "참석자 B" : "Speaker B");

  const hotspots: DivergenceHotspot[] = moments.map((m, idx) => {
    const anchorTurnId =
      m.turnIds[Math.max(0, m.turnIds.length - 1)] ?? turns[0]?.id ?? "turn-1";
    const lastTurn = turns.find((t) => t.id === anchorTurnId);
    const responder =
      m.participants.find((p) => !isSameName(p, focus)) ?? secondary;
    const isCut = m.signalType === "cut-off-entry";

    return {
      id: `hotspot-${idx + 1}`,
      linkedMomentId: m.id,
      anchorTurnId,
      turnIds: m.turnIds,
      timestampStart: m.timestampStart,
      timestampEnd: m.timestampEnd,
      title: m.title,
      falseConsensusSpeaker: lastTurn?.speaker ?? focus,
      falseConsensusQuote:
        lastTurn?.text ?? m.observation.slice(0, 80),
      divergenceType: isCut
        ? "salience-split"
        : idx === 0
          ? "false-consensus"
          : "silent-dissent",
      reactions: [
        {
          speaker: focus,
          feel: "aligned",
          privateRead: ko
            ? "논의 속도와 일정을 맞추며 자연스럽게 다음 단계로 넘어갔다고 기억함."
            : "Remembered keeping momentum cleanly toward closure.",
        },
        {
          speaker: responder,
          feel: isCut ? "cutoff" : "unresolved",
          privateRead: ko
            ? `${m.otherSpeakerShift}`
            : `${m.otherSpeakerShift}`,
        },
      ],
      mediatedSummary: m.observation,
      bridgeQuestion: m.reflectionPrompt,
    };
  });

  return {
    presetId: sourceOverride === "merged" ? "merged-team" : "custom",
    source: sourceOverride,
    origin:
      originOverride ?? (sourceOverride === "merged" ? "fallback" : "preset"),
    participantCount: participantCountOverride ?? Math.max(speakers.length, 2),
    roomConsensusIllusion: ko
      ? `표면적으로는 정리된 회의록에서 ${hotspots.length}곳의 잠재적 인식 분기 지점이 감지됨`
      : `${hotspots.length} potential divergence points surfaced across this custom transcript`,
    hotspots,
  };
}

export function getRashomonPack(
  presetId: string,
  turns: TranscriptTurn[],
  analysis: AnalysisResult | null,
  lang: "en" | "ko",
): ScenarioRashomonPack {
  const joined = turns.map((t) => `${t.speaker}: ${t.text}`).join("\n");

  if (
    presetId === "advisor-scope" ||
    (/irb|박교수|prof\.\s*park|세 번째 베이스라인|third baseline/i.test(joined) &&
      turns.length >= 10)
  ) {
    return buildAdvisorRashomonPack(turns, analysis, lang);
  }
  if (
    presetId === "incident-retro" ||
    (/커넥션 풀|재시도|백오프|connection pool|retry loop|slow-query|슬로우 쿼리/i.test(
      joined,
    ) &&
      turns.length >= 10)
  ) {
    return buildIncidentRashomonPack(turns, analysis, lang);
  }
  if (
    presetId === "pilot-direction" ||
    (/option\s*a|a안|pilot|파일럿/i.test(joined) && turns.length >= 12)
  ) {
    return buildPilotRashomonPack(turns, analysis, lang);
  }
  if (
    presetId === "design-critique" ||
    (/onboarding|온보딩|funnel|가입 직후/i.test(joined) && turns.length >= 10)
  ) {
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
    .map((t) => `${t.id}|${t.speaker.trim().toLowerCase()}|${t.timestamp}|${t.charCount}`)
    .join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function createBlindPinPacket(params: {
  turns: TranscriptTurn[];
  speaker: string;
  prediction: UserPrediction;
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

  return {
    version: "mm-packet-v1",
    packetId: `pkt-${transcriptHash}-${slug}-${Date.now().toString(36).slice(-4)}${rand}`,
    transcriptHash,
    turnCount: params.turns.length,
    speaker: params.speaker.trim(),
    exportedAt: new Date().toISOString(),
    predictedDissentClosed: params.prediction.predictedDissentClosed,
    predictedQuietSpeaker: params.prediction.predictedQuietSpeaker,
    intendedStance: params.prediction.intendedStance,
    intendedNote: params.prediction.intendedNote,
    markedTurnIds: uniqueMarked,
    pinFeels,
    peekedTranscript: Boolean(params.prediction.peekedTranscript),
  };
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
    const notes: string[] = [];
    let closedCount = 0;

    for (const hotspot of basePack.hotspots) {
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
        notes.push(rx.privateRead);
        if (peerFeel !== "aligned") closedCount += 1;
      }
    }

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
          ? "흐름을 깨지 않으려 일단 수긍함"
          : "논의를 빠르게 정리하고 합의함"
        : closedCount > 0
          ? "Held back doubts to keep momentum"
          : "Aligned and closed efficiently",
      intendedNote: notes[0] ?? "",
      markedTurnIds,
      pinFeels,
      peekedTranscript: false,
    };
  });
}

function feelNoteLabel(feel: PinFeel, ko: boolean): string {
  if (feel === "cutoff") {
    return ko
      ? "블라인드 회상에서 '말 끊김 · 삼킴'으로 표시함."
      : "Flagged this beat as 'cut off / held back' in Pure Blind Recall.";
  }
  if (feel === "unresolved") {
    return ko
      ? "블라인드 회상에서 '우려 · 긴장 남음'으로 표시함."
      : "Flagged this beat as 'unresolved / tense' in Pure Blind Recall.";
  }
  return ko
    ? "블라인드 회상에서 '합의됐다고 느낌'으로 표시함."
    : "Tagged this beat as 'felt aligned' in Pure Blind Recall.";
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
            ? "순수 블라인드 회상에서 별도 핀을 남기지 않음 (미표시)."
            : "Left unmarked during Pure Blind Recall.",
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
        ? "진입 끊김과 미해소 우려"
        : cutoffCount > 0
          ? "발화 진입 끊김"
          : "미해소 우려";
    const strainDetailEn =
      cutoffCount > 0 && unresolvedCount > 0
        ? "interrupted entries and unresolved tension"
        : cutoffCount > 0
          ? "an interrupted entry"
          : "unresolved tension";

    const override = mediatedOverrides?.[id];
    let defaultTitle: string;
    let defaultSummary: string;

    // F2 + Size-Neutral Sealing: 3 structural states, ZERO headcount or cardinality hints
    if (alignedCount > 0 && strainedCount > 0) {
      defaultTitle = ko
        ? `${tsLabel} 구간 인식 분기 (재검토 지점)`
        : `Divergent recall around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 부근("${topicQuote}")에서는 합의 종결로 기억된 회상과 ${strainDetailKo} 회상이 공존하는 인식 분기가 확인되었습니다.`
        : `Around ${tsLabel} ("${topicQuote}"), smooth-closure recall and recall logging ${strainDetailEn} coexist.`;
    } else if (alignedCount === 0 && strainedCount > 0) {
      defaultTitle = ko
        ? `${tsLabel} 구간 재검토 지점 (${cutoffCount > 0 && unresolvedCount === 0 ? "발화 끊김" : "미해소 우려"})`
        : `Revisit point around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 부근("${topicQuote}")에서는 명시적 합의 표시 없이 ${strainDetailKo}가 지목된 재검토 구간입니다.`
        : `Around ${tsLabel} ("${topicQuote}"), this exchange was flagged for revisit due to ${strainDetailEn}, with no explicit alignment pin.`;
    } else {
      defaultTitle = ko
        ? `${tsLabel} 구간 합의 표시 지점`
        : `Aligned anchor around ${tsLabel}`;
      defaultSummary = ko
        ? `${tsLabel} 부근("${topicQuote}")은 미해소 우려 표시 없이 합의 지점으로 기록된 구간입니다.`
        : `Around ${tsLabel} ("${topicQuote}"), this exchange was logged as an aligned anchor with no unresolved tension flagged.`;
    }

    const defaultBridge =
      strainedCount === 0
        ? ko
          ? `${tsLabel} 전후로 확인된 합의 방향을 기준으로, 다음 실행에서 바로 확인할 체크포인트 한 가지는 무엇인가요?`
          : `Building on the aligned checkpoint around ${tsLabel}, what next-step detail should we confirm before executing?`
        : ko
          ? `${tsLabel} 전후 논의 주제에 대해, 다음 회의 시작 5분 동안 다뤄야 할 확인 질문 한 가지는 무엇인가요?`
          : `Reopening the topic from ${tsLabel}, what clarifying check would make this feel genuinely settled next time?`;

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
      ? `익명 블라인드 회상 병합 결과, 인식 분기 ${splitCount}개 구간과 추가 재검토 필요 ${revisitOnlyCount}개 구간이 식별됨`
      : `Merged anonymous recalls surfaced ${splitCount} divergent ${splitCount === 1 ? "exchange" : "exchanges"} and ${revisitOnlyCount} additional revisit ${revisitOnlyCount === 1 ? "point" : "points"}`;
  } else if (splitCount > 0) {
    defaultIllusion = ko
      ? `익명 블라인드 회상 병합 결과, 특정인 지목 없이 인식 분기 ${splitCount}개 구간이 확인됨`
      : `Merged anonymous recalls surfaced ${splitCount} divergent ${splitCount === 1 ? "exchange" : "exchanges"} beneath smooth transcript closure`;
  } else if (revisitOnlyCount > 0) {
    defaultIllusion = ko
      ? `익명 블라인드 회상 병합 결과, 명시적 합의 표시 없이 재검토 필요 ${revisitOnlyCount}개 구간이 식별됨`
      : `Merged anonymous recalls surfaced ${revisitOnlyCount} revisit ${revisitOnlyCount === 1 ? "point" : "points"} without explicit alignment pins`;
  } else {
    defaultIllusion = ko
      ? "익명 블라인드 회상 병합 결과, 미해소 우려 표시 없이 합의 지점이 확인됨"
      : "Merged anonymous recalls logged aligned anchors with no unresolved tension flagged";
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
