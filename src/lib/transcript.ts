import { detectTranscriptFormat, normalizeTranscript } from "./cadence";

export {
  detectTranscriptFormat,
  normalizeTranscript,
  type TranscriptFormat,
} from "./cadence";

export type TranscriptTurn = {
  id: string;
  index: number;
  timestamp: string;
  seconds: number | null;
  speaker: string;
  text: string;
  wordCount: number;
  charCount: number;
  gapFromPrevSec: number | null;
  isCutoffCandidate: boolean;
  isMinimalResponse: boolean;
};

export type ParsedSpeaker = {
  name: string;
  turnCount: number;
  charCount: number;
};

export type ParsedTranscript = {
  turns: TranscriptTurn[];
  speakers: ParsedSpeaker[];
};

export type TranscriptPreset = {
  id: string;
  labelKo: string;
  labelEn: string;
  categoryKo: string;
  categoryEn: string;
  signalTagKo: string;
  signalTagEn: string;
  descKo: string;
  descEn: string;
  defaultFocusKo: string;
  defaultFocusEn: string;
  meetingGoalKo: string;
  meetingGoalEn: string;
  roleKo: string;
  roleEn: string;
  hierarchyKo: string;
  hierarchyEn: string;
  transcriptKo: string;
  transcriptEn: string;
};

export function parseTimestampToSeconds(ts: string): number | null {
  const clean = ts.trim().replace(/^\[|\]$/g, "");
  if (!clean) return null;
  const parts = clean.split(":").map((part) => Number(part));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return null;
}

const MINIMAL_RESPONSE_RE =
  /^(okay|ok|right|sure|yes|yeah|yep|got it|sounds good|makes sense|true|fair|fine|agreed|sure,\s*got it|okay,\s*thanks|okay,\s*i'll try|no,\s*sounds good|네|네네|알겠어요|알겠습니다|그렇군요|좋습니다|좋아요|맞아요|괜찮아요|그러죠|그럴게요|음|아|네,?\s*맞아요|네,?\s*알겠어요|네,?\s*알겠습니다|네,?\s*그렇군요|네,?\s*괜찮아요|네,?\s*좋습니다|네,?\s*좋아요|네,?\s*감사합니다|아니요,?\s*괜찮아요|음\.\.\.\s*네|음…\s*네|음(?:\.\.\.|…)\s*네,?\s*맞춰보겠습니다)[\s.!?,~…]*$/i;

const CUTOFF_ENDING_RE = /(\.\.\.|…|—|--|-)\s*$/;

function isMinimalText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const charCount = trimmed.length;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (charCount > 24 || wordCount > 5) return false;
  return MINIMAL_RESPONSE_RE.test(trimmed);
}

type LineMatch = {
  timestamp: string;
  speaker: string;
  text: string;
};

function matchTurnHeader(line: string): LineMatch | null {
  // [MM:SS] Speaker: text  or  [HH:MM:SS] Speaker: text
  const bracketed = line.match(
    /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s+([^:\n]{1,40}):\s*(.*)$/,
  );
  if (bracketed) {
    return {
      timestamp: bracketed[1],
      speaker: bracketed[2].trim(),
      text: bracketed[3].trim(),
    };
  }

  // MM:SS Speaker: text  or  HH:MM:SS Speaker: text (with optional dash/separator)
  const bareTs = line.match(
    /^(\d{1,2}:\d{2}(?::\d{2})?)\s+(?:[-–—]\s*)?([^:\n]{1,40}):\s*(.*)$/,
  );
  if (bareTs) {
    return {
      timestamp: bareTs[1],
      speaker: bareTs[2].trim(),
      text: bareTs[3].trim(),
    };
  }

  // Speaker: text (without timestamp; avoid matching URLs like https://...)
  const speakerOnly = line.match(/^([^\s:\[\]][^:\n]{0,38}):\s+(.*)$/);
  if (speakerOnly && !/^https?$/i.test(speakerOnly[1].trim())) {
    return {
      timestamp: "",
      speaker: speakerOnly[1].trim(),
      text: speakerOnly[2].trim(),
    };
  }

  return null;
}

export function parseStandardTranscript(raw: string): ParsedTranscript {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const rawTurns: { timestamp: string; speaker: string; text: string }[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const matched = matchTurnHeader(trimmed);
    if (matched) {
      rawTurns.push(matched);
    } else if (rawTurns.length > 0) {
      const current = rawTurns[rawTurns.length - 1];
      current.text = current.text ? `${current.text} ${trimmed}` : trimmed;
    }
  }

  const turns: TranscriptTurn[] = [];
  const speakerStats = new Map<string, ParsedSpeaker>();

  for (let i = 0; i < rawTurns.length; i += 1) {
    const entry = rawTurns[i];
    const seconds = entry.timestamp
      ? parseTimestampToSeconds(entry.timestamp)
      : null;
    const prev = turns[i - 1];
    const gapFromPrevSec =
      prev && seconds !== null && prev.seconds !== null
        ? Math.max(0, seconds - prev.seconds)
        : null;

    const prevEndedIncomplete = prev ? CUTOFF_ENDING_RE.test(prev.text) : false;
    const speakerChanged = prev ? prev.speaker !== entry.speaker : false;
    const isCutoffCandidate =
      Boolean(prev) &&
      speakerChanged &&
      prevEndedIncomplete &&
      (gapFromPrevSec === null || gapFromPrevSec <= 5);

    const trimmedText = entry.text.trim();
    const wordCount = trimmedText ? trimmedText.split(/\s+/).length : 0;
    const charCount = trimmedText.length;

    const turn: TranscriptTurn = {
      id: `turn-${i + 1}`,
      index: i,
      timestamp: entry.timestamp || `T${String(i + 1).padStart(2, "0")}`,
      seconds,
      speaker: entry.speaker,
      text: trimmedText,
      wordCount,
      charCount,
      gapFromPrevSec,
      isCutoffCandidate,
      isMinimalResponse: isMinimalText(trimmedText),
    };
    turns.push(turn);

    const existing = speakerStats.get(entry.speaker);
    if (existing) {
      existing.turnCount += 1;
      existing.charCount += charCount;
    } else {
      speakerStats.set(entry.speaker, {
        name: entry.speaker,
        turnCount: 1,
        charCount,
      });
    }
  }

  const speakers = Array.from(speakerStats.values()).sort(
    (a, b) => b.turnCount - a.turnCount || b.charCount - a.charCount,
  );

  return { turns, speakers };
}

export function parseTranscript(raw: string): ParsedTranscript {
  const fmt = detectTranscriptFormat(raw);
  if (fmt === "standard" || fmt === "unknown") {
    return parseStandardTranscript(raw);
  }
  return parseStandardTranscript(normalizeTranscript(raw, fmt).text);
}

export function getTurnsForMoment(
  turns: TranscriptTurn[],
  turnIds: string[],
  timestampStart: string,
  timestampEnd: string,
): TranscriptTurn[] {
  if (turns.length === 0) return [];

  if (turnIds.length > 0) {
    const idSet = new Set(turnIds);
    const byId = turns.filter((turn) => idSet.has(turn.id));
    if (byId.length > 0) return byId;
  }

  const startSec = parseTimestampToSeconds(timestampStart);
  const endSec = parseTimestampToSeconds(timestampEnd);

  if (startSec !== null && endSec !== null) {
    const inRange = turns.filter(
      (turn) =>
        turn.seconds !== null &&
        turn.seconds >= startSec &&
        turn.seconds <= endSec,
    );
    if (inRange.length > 0) return inRange;
  }

  const targetSec = startSec ?? endSec;
  if (targetSec !== null) {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    turns.forEach((turn, idx) => {
      if (turn.seconds === null) return;
      const dist = Math.abs(turn.seconds - targetSec);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    const sliceStart = Math.max(0, bestIdx - 1);
    const sliceEnd = Math.min(turns.length, bestIdx + 3);
    return turns.slice(sliceStart, sliceEnd);
  }

  return turns.slice(0, Math.min(3, turns.length));
}

export const TRANSCRIPT_PRESETS: TranscriptPreset[] = [
  {
    id: "pilot-direction",
    labelKo: "다음 주 고객 체험 행사 준비",
    labelEn: "Planning next week's open demo event",
    categoryKo: "결정 회의 · 4명",
    categoryEn: "Decision · 4 people",
    signalTagKo: "급한 마감 · 말이 끊김",
    signalTagEn: "Tight deadline · Interrupted",
    descKo: "팀장이 장소를 빨리 정하려는 사이, 좌석·마이크 확인 걱정이 슬쩍 넘어가요.",
    descEn: "The lead locks the venue fast, and worries about chairs and sound slip by.",
    defaultFocusKo: "태윤",
    defaultFocusEn: "Taeyun",
    meetingGoalKo: "다음 주 고객 체험 행사 장소와 당일 진행 순서 정하기",
    meetingGoalEn: "Pick the venue and run-of-show for next week's open demo event",
    roleKo: "팀장 (행사 전체 일정 담당)",
    roleEn: "Team lead owning event schedule",
    hierarchyKo: "팀장–팀원, 임원진에게 다음 주 수요일 일정 공유 완료",
    hierarchyEn: "Team lead & peers, next Wednesday date already shared with leadership",
    transcriptKo: `[04:10] 태윤: 오늘 안으로 다음 주 고객 체험 행사 장소를 정해야 바로 초대 안내를 보낼 수 있어요. 일단 사내 라운지가 준비 속도는 제일 빠릅니다.
[04:32] 지수: 사내 라운지가 빠르긴 한데, 지난 행사 때도 좌석이랑 마이크 확인 없이 안내부터 보냈다가 현장이 엉망이 됐거든요. 이번에도 확인 없이 바로 보내면...
[04:50] 태윤: 그 부분은 행사 당일 아침에 맞추면서 정리하면 될 것 같아요. 지금은 일단 장소부터 정하는 게 우선이라서요.
[05:08] 민준: 좌석이랑 마이크를 미리 확인하는 데는 시간이 얼마나 걸릴까요?
[05:22] 지수: 내일 오전 두 시간이면 자리 배치랑 마이크 작동까지 다 확인해 볼 수 있어요.
[05:35] 태윤: 오전 두 시간도 이번 주 일정이 빠듯해져요. 우선 사내 라운지로 확정합시다. 바로 안내 보내죠.
[05:44] 현아: 네, 일정 생각하면 이해돼요.
[14:15] 민준: 아까 말씀하신 것 외에, 저는 외부 카페도 여전히 장점이 크다고 봐요. 특히 손님 맞고 사진 남기기에는 외부 카페가 훨씬 좋거든요.
[14:38] 지수: 맞아요, 손님 주차나 찾아오는 길 안내도 외부 카페 쪽이 훨씬 편하니까요.
[14:51] 태윤: 외부 카페는 대관 견적부터 다시 받아야 해서 다음 주 행사 일정이랑 안 맞아요. 이미 임원진께도 다음 주 수요일 기준으로 보고가 들어갔고요.
[15:09] 민준: 아, 날짜가 이미 정해져 있군요. 그렇다면 사내 라운지로 가는 게 맞겠네요.
[15:18] 현아: 음... 네.
[22:04] 태윤: 그럼 당일 진행 순서만 마지막으로 짚어볼까요. 손님들이 들어오면 바로 체험 부스로 안내하는 쪽으로...
[22:19] 현아: 저도 당일 손님 질문 받는 시간만 하나 여쭤봐도 될—
[22:21] 태윤: 아, 잠깐만요, 전체 순서부터 닫고 질문 받을게요. 일단 사내 라운지로 결정된 걸로 정리하겠습니다.
[28:40] 태윤: 다들 사내 라운지로 가는 데 이견 없으시죠? 다음 주 준비 때 남은 건 따로 챙깁시다.
[28:52] 지수: 저는 선착순 인원 제한 없는 게 좀 걸리긴 하는데...
[29:01] 태윤: 그것도 다음 주 행사 준비 목록에 바로 적어둘게요. 고생하셨습니다.
[29:08] 민준: 네, 알겠습니다.
[29:12] 현아: 수고하셨습니다.`,
    transcriptEn: `[04:10] Taeyun: We need to pick the venue for next week's open demo event today so we can send invites right away. The office lounge is clearly the fastest option.
[04:32] Jisu: The lounge is fast, though last time we sent invites before checking the chairs and microphones, the room turned chaotic. If we announce without checking space and gear first...
[04:50] Taeyun: We can fix room setup on the morning of the event once we're in there. Right now locking the venue matters most.
[05:08] Minjun: How long would a quick check of the chairs and sound take before we send invites?
[05:22] Jisu: Two hours tomorrow morning would be enough to check seating and test the microphones.
[05:35] Taeyun: Even two hours puts this week's prep at risk. Let's lock the office lounge as our plan.
[05:44] Hyunah: Okay, that makes sense given the timeline.
[14:15] Minjun: Setting speed aside, I still think an outside cafe feels much nicer for guests and photos.
[14:38] Jisu: Agreed, parking and entrance directions are much easier for visitors there too.
[14:51] Taeyun: Renting an outside cafe takes new quotes, and we already shared next Wednesday's date with leadership.
[15:09] Minjun: Oh, right, I forgot that date was already shared. Then the lounge is probably better.
[15:18] Hyunah: Sure.
[22:04] Taeyun: Let's quickly confirm the event-day order before wrapping up. Guests walk in and go straight to the hands-on booths...
[22:19] Hyunah: Could we leave a short slot for guest questions before—
[22:21] Taeyun: Hold that one second—let me finish closing the event order and then we can check questions. So we've agreed on the office lounge.
[28:40] Taeyun: Everyone good with the office lounge? We can handle remaining setup details next week.
[28:52] Jisu: I still feel slightly uneasy about not setting a guest headcount cap...
[29:01] Taeyun: Let's add that to next week's prep list. Thanks everyone.
[29:08] Minjun: Okay.
[29:12] Hyunah: Sounds good.`,
  },
  {
    id: "design-critique",
    labelKo: "봄맞이 할인 이벤트 안내 정하기",
    labelEn: "Planning the spring sale announcement",
    categoryKo: "이벤트 기획 · 3명",
    categoryEn: "Event planning · 3 people",
    signalTagKo: "돌려 말한 걱정 · 양보",
    signalTagEn: "Softened worries · Giving way",
    descKo: "손님이 부담스러워할까 걱정하지만 질문으로 돌리다 결국 양보해요.",
    descEn: "Worries about visitors feeling overwhelmed come out as questions, then give way.",
    defaultFocusKo: "민서",
    defaultFocusEn: "Minseo",
    meetingGoalKo: "봄맞이 할인 페이지 안내 구성, 쿠폰 팝업 시점, 담당 분배 정하기",
    meetingGoalEn: "Finalize the spring sale page guide, coupon pop-up timing, and who edits what",
    roleKo: "안내문 디자인 담당",
    roleEn: "Visual designer for the sale page",
    hierarchyKo: "동료 협업, 홍보 팀 첫 화면 클릭 요청 존재",
    hierarchyEn: "Peer review with promo team pushing for first-screen clicks",
    transcriptKo: `[03:12] 동현: 봄맞이 할인 이벤트 페이지 시안 가져왔어요. 맨 위에 3단계 참여 안내를 바로 넣으면 손님들이 덜 헷갈릴 것 같습니다.
[03:35] 유나: 깔끔하네요. 처음 온 손님도 뭘 먼저 눌러야 할지 고민이 덜 될 것 같아요. 민서 님은 어떻게 보셨어요?
[03:52] 민서: 전반적으로 정리가 잘 된 것 같아요. 다만... 음, 처음 보는 손님이 글이 너무 길다고 느끼지는 않을까 잠깐 생각해보긴 했어요.
[04:10] 동현: 실제로는 3줄밖에 안 돼서 길게 느껴지지 않을 거예요. 지난 할인 때도 참여 방법을 몰라서 그냥 나간 손님이 많아서 이게 꼭 필요했습니다.
[04:24] 민서: 아, 그랬다면 그게 맞겠네요. 네, 좋아요.
[11:05] 유나: 그럼 두 번째로, 할인 쿠폰 팝업을 페이지 열자마자 띄울지 상품 하나 둘러본 뒤에 띄울지 정해야 해요.
[11:28] 민서: 개인적으로는 상품 하나 둘러본 뒤에 띄우는 쪽이 덜 부담스러울 것 같은데, 홍보 쪽에서 바로 눌러야 하면 어쩔 수 없을까요?
[11:46] 동현: 홍보 쪽 요청이 첫 화면에서 바로 쿠폰 클릭을 보자는 거라서, 일단 열자마자 띄우고 반응 보죠.
[12:01] 민서: 아 그렇구나. 그럼 그렇게 가죠.
[18:10] 유나: 알겠습니다. 그럼 최종 안내 문구랑 이벤트 이미지는 민서 님이랑 동현 님 중에 누가 잡을까요?
[18:25] 민서: 제가 봐도 되는데, 동현 님이 흐름을 제일 잘 아시니까—
[18:28] 동현: 네, 제가 초안까지 한 번에 잡아서 공유할게요. 민서 님은 올리기 직전에 한 번 봐주세요.
[18:40] 민서: 네, 알겠습니다.
[18:45] 유나: 좋아요, 그럼 이번 봄맞이 이벤트 안내는 이걸로 확정하겠습니다.`,
    transcriptEn: `[03:12] Donghyun: Here is the spring sale page layout. Putting a three-step participation guide right at the top should keep visitors from getting confused.
[03:35] Yuna: It looks clean, and first-time visitors won't have to guess where to click first. Minseo, how does it feel to you?
[03:52] Minseo: Overall it is very tidy. I just wondered, maybe... a first-time visitor might feel the guide is a bit long right away.
[04:10] Donghyun: It's really only three short lines, so it won't feel heavy. During our last sale, too many people left confused because they missed how to join.
[04:24] Minseo: Oh, if people got confused last time, that makes sense. Okay, sounds good.
[11:05] Yuna: Next item is whether to show the coupon pop-up right when visitors open the page or after they browse one item.
[11:28] Minseo: I kind of feel showing it after browsing one item feels less pushy, though if there's pressure to get clicks right away maybe we can't?
[11:46] Donghyun: The promo team wants clicks on the first screen, so let's show it right away and watch the numbers.
[12:01] Minseo: Right, got it. Let's go with that then.
[18:10] Yuna: Great. Who wants to write the final wording and edit the images between Minseo and Donghyun?
[18:25] Minseo: I could take a pass, or since Donghyun knows the flow best—
[18:28] Donghyun: Yeah, I'll draft the whole pass and share it. Minseo can check it right before we publish.
[18:40] Minseo: Okay, sounds good.
[18:45] Yuna: Perfect, let's lock this as our spring sale plan.`,
  },
  {
    id: "advisor-scope",
    labelKo: "팀장님 아이디어로 커진 팀 워크숍",
    labelEn: "When the manager's ideas grew the team offsite",
    categoryKo: "워크숍 준비 · 3명",
    categoryEn: "Offsite prep · 3 people",
    signalTagKo: "윗사람 앞 · 일이 커짐",
    signalTagEn: "Talking to a senior · Growing scope",
    descKo: "일정이 걱정되지만 분위기에 밀려 \"네, 맞춰보겠습니다\"로 끝나요.",
    descEn: "Schedule worries end in \"Okay, I'll try.\"",
    defaultFocusKo: "서연",
    defaultFocusEn: "Seoyeon",
    meetingGoalKo: "다음 달 팀 워크숍 순서와 준비 일정 정하기",
    meetingGoalEn: "Finalize next month's team offsite schedule and prep plan",
    roleKo: "워크숍 담당자",
    roleEn: "Offsite coordinator",
    hierarchyKo: "부서 팀장–선임–담당자, 워크숍 3주 전",
    hierarchyEn: "Department manager–senior–coordinator, 3 weeks before the offsite",
    transcriptKo: `[02:10] 박팀장: 전반적으로 워크숍 계획은 잘 잡혔네요. 분위기를 좀 더 띄우려면 저녁에 팀 퀴즈 게임도 하나 넣으면 어떨까요?
[02:42] 서연: 저녁 퀴즈까지 넣으면 재밌긴 한데, 지금도 숙소랑 식사 예약 일정이 빠듯해서 3주 안에 다 준비할 수 있을지...
[02:58] 성민: 아, 저 작년에 썼던 퀴즈 자료 그대로 있거든요! 그거 쓰면 금방 준비할 수 있을 거예요.
[03:15] 박팀장: 어, 성민 씨가 도와주면 금방 되겠네. 그럼 저녁 퀴즈까지 다 넣는 걸로 목표 잡아봅시다.
[03:24] 서연: 네, 알겠습니다.
[11:05] 서연: 그럼 저녁 순서가 늘어나니까, 오후 조별 토론 질문이라도 조금 줄—
[11:08] 성민: 서연 씨, 이번 워크숍은 조별 토론이 핵심이에요. 질문 빼면 분위기가 밋밋해질 텐데 다 가져가야죠.
[11:26] 박팀장: 맞아, 성민 씨 말대로 조별 토론은 다 살려두는 게 좋아요. 서연 씨가 질문 순서는 유지하고 진행만 알차게 잡아봐요.
[11:38] 서연: 음... 네, 맞춰보겠습니다.
[15:10] 성민: 일정은 다음 주 수요일까지 참석자 명단 정리하고, 주말에 안내지 인쇄하면 딱 맞겠네요.
[15:28] 박팀장: 좋네. 서연 씨, 그럼 이번 주 금요일 회의 때 바뀐 일정표 초안 가져올 수 있죠?
[15:39] 서연: 금요일까지 정리해서 가져오겠습니다.
[19:20] 박팀장: 자, 다음 달 워크숍 일정은 이걸로 정리된 것 같은데 다들 무리 없죠?
[19:31] 성민: 네, 저는 일정 깔끔해서 좋습니다.
[19:40] 서연: 다만 강당 예약 변경에 보통 1주일 넘게 걸려서 일정이 조금 걸리긴 하는데...
[19:52] 박팀장: 대관 담당자한테 직접 전화하면 생각보다 빨리 나와요. 서연 씨가 오늘 바로 전화 한 통 넣어봐요. 고생했어요.
[20:03] 서연: 네, 감사합니다.`,
    transcriptEn: `[02:10] Manager Park: Overall the team offsite plan looks great. To boost energy, what if we also add an evening team quiz game?
[02:42] Seoyeon: Adding an evening quiz would be fun, though lodging and meal bookings are already tight with only three weeks left...
[02:58] Sungmin: Oh, I still have last year's quiz slides! If we reuse those, setup won't take long at all.
[03:15] Manager Park: With Sungmin helping, that sounds very doable. Let's aim to include the evening quiz too.
[03:24] Seoyeon: Sure, got it.
[11:05] Seoyeon: Since the evening schedule is growing, maybe we could trim the afternoon group discussion—
[11:08] Sungmin: Seoyeon, group discussion is the heart of this offsite. If we cut questions it'll feel flat, so we should keep all of them.
[11:26] Manager Park: Right, better to keep the group discussion intact. Just keep the pace tight while keeping every question.
[11:38] Seoyeon: Okay, I'll try.
[15:10] Sungmin: If we finish the attendee list by next Wednesday and print handouts over the weekend, the timeline lines up.
[15:28] Manager Park: Great. Seoyeon, can you bring the updated schedule draft to Friday's check-in?
[15:39] Seoyeon: I will organize it by Friday.
[19:20] Manager Park: Alright, I think our offsite plan is locked. Everyone comfortable with this plan?
[19:31] Sungmin: Yes, feels crisp and well-planned.
[19:40] Seoyeon: I'm just a bit worried changing the venue hall reservation usually takes over a week...
[19:52] Manager Park: If you call the venue office directly it moves faster than usual. Give them a call today. Thanks everyone.
[20:03] Seoyeon: Okay, thanks.`,
  },
  {
    id: "incident-retro",
    labelKo: "배송 지연 뒤 서로 탓하다 끝난 점검",
    labelEn: "A late-delivery review that turned into blame",
    categoryKo: "문제 점검 · 4명",
    categoryEn: "Issue review · 4 people",
    signalTagKo: "서로 탓하기 · 조용해짐",
    signalTagEn: "Blame · Going quiet",
    descKo: "누구 잘못인지 따지는 사이, 창고 원인을 말하려던 사람이 조용해져요.",
    descEn: "While teams argue over fault, the warehouse lead with the real bottleneck goes quiet.",
    defaultFocusKo: "진우",
    defaultFocusEn: "Jinwoo",
    meetingGoalKo: "어제 오후 배송 지연 원인 정리 및 재발 방지 방법 정하기",
    meetingGoalEn: "Align on why afternoon orders shipped late and lock prevention steps",
    roleKo: "물류 담당",
    roleEn: "Shipping lead",
    hierarchyKo: "배송 지연 직후 팀 간 점검 회의, 긴장 높음",
    hierarchyEn: "High-tension cross-team review after late deliveries",
    transcriptKo: `[03:05] 현석: 어제 오후 주문 40건이 하루 늦게 나간 배송 지연 점검 시작하겠습니다. 어디서 꼬였는지 순서부터 짚어보죠.
[03:22] 진우: 물류 쪽 기록 보면 주문 팀에서 마감 5분 전에 대량 주문을 한꺼번에 넘겨서 송장 출력이 순식간에 밀렸어요.
[03:45] 다은: 저희가 늦게 넘긴 건 맞는데, 애초에 약속한 마감은 오후 2시인데 물류 쪽에서 1시 30분에 송장 출력을 먼저 닫았잖아요.
[04:02] 진우: 일찍 닫은 건 맞지만 지난주에도 대량 주문은 미리 알려 달라고 말씀드렸는데 안내 없이 바로 들어왔습니다.
[04:20] 보람: 실은 창고에 박스 재고랑 택배 수거 시간도—
[04:22] 진우: 보람 님, 창고 확인 전에 일단 주문 마감 시간부터 앞당겨야 배송 지연을 막죠.
[04:41] 보람: 네, 알겠어요.
[04:55] 현석: 일단 두 쪽 다 시간 기록 다시 확인해서 공유 문서에 정리해 두죠.
[12:10] 현석: 이제 재발 방지 방법 정하죠. 다은 님이 주문 마감 안내 바꿔 주시고, 물류 쪽은 어떻게 가져갈까요?
[12:32] 다은: 마감 변경 안내는 오늘 바로 올리겠습니다. 대신 대량 주문이 들어올 때 송장 확인 알림도 같이 잡아야 의미가 있어요.
[12:51] 진우: 알림 규칙까지 이번 주에 넣으면 다른 배송 일정이 다 밀려요. 그건 다음 달 계획으로 빼고 가죠.
[13:08] 다은: 아, 다음 달에요. 알겠습니다.
[13:18] 현석: 그럼 마감 변경 안내부터 우선 올리고 대량 주문 알림은 다음 달 계획에 넣어 두겠습니다.
[18:10] 현석: 마지막으로 창고 쪽 보람 님은 추가로 보실 부분 없으시죠?
[18:30] 보람: 아니요, 괜찮아요.
[18:42] 진우: 다들 수고하셨고 바뀐 마감 안내 올라가면 공유드릴게요.
[18:50] 현석: 네, 오늘 점검은 여기서 마무리하겠습니다.`,
    transcriptEn: `[03:05] Hyunseok: Let's review why 40 afternoon orders shipped a day late yesterday. Starting with the timeline, where did things slip?
[03:22] Jinwoo: Shipping logs show Orders dumped a bulk batch 5 minutes before cutoff, jamming label printing right away.
[03:45] Daeun: We did send it late, though the agreed cutoff is 2 PM and Shipping closed label printing at 1:30 PM first.
[04:02] Jinwoo: We closed early, yes, yet I asked last week for advance notice on bulk batches and this one arrived without a heads-up.
[04:20] Boram: Actually our packing box stock and courier pickup window—
[04:22] Jinwoo: Wait, Boram—before digging into warehouse stock, we have to move up the order cutoff first to stop late deliveries.
[04:41] Boram: Okay.
[04:55] Hyunseok: Let's both attach exact order timestamps to the review notes afterward.
[12:10] Hyunseok: Moving to prevention steps. Daeun, you will update the order cutoff notice—what should we lock on the shipping side?
[12:32] Daeun: I can announce the earlier cutoff today. That only holds if we also set up a bulk-order alert before label printing.
[12:51] Jinwoo: Adding alert rules this week pushes other shipments back. Let's push that into next month's plan.
[13:08] Daeun: Next month, right. Fine.
[13:18] Hyunseok: Alright, the earlier cutoff notice goes out first and the bulk-order alert goes onto next month's list.
[18:10] Hyunseok: Before we wrap, Boram, anything else from the warehouse side to flag?
[18:30] Boram: No, sounds good.
[18:42] Jinwoo: Thanks everyone, I will ping the team once the updated notice goes out.
[18:50] Hyunseok: Great, let's close the review here.`,
  },
];

export function getDefaultTranscript(lang: "en" | "ko"): string {
  return lang === "ko"
    ? TRANSCRIPT_PRESETS[0].transcriptKo
    : TRANSCRIPT_PRESETS[0].transcriptEn;
}

function buildNormalizedTurnsSignature(turns: TranscriptTurn[]): string {
  return turns
    .map(
      (t) =>
        `${t.id}|${t.speaker.trim().toLowerCase()}|${t.timestamp}|${t.text.trim().replace(/\s+/g, " ")}`,
    )
    .join("\n");
}

let cachedPresetSignatures: Map<string, string> | null = null;

function getPresetSignatureMap(): Map<string, string> {
  if (cachedPresetSignatures) return cachedPresetSignatures;
  const map = new Map<string, string>();
  for (const preset of TRANSCRIPT_PRESETS) {
    const koSig = buildNormalizedTurnsSignature(
      parseTranscript(preset.transcriptKo).turns,
    );
    const enSig = buildNormalizedTurnsSignature(
      parseTranscript(preset.transcriptEn).turns,
    );
    map.set(koSig, preset.id);
    map.set(enSig, preset.id);
  }
  cachedPresetSignatures = map;
  return map;
}

export function matchExactPresetId(turns: TranscriptTurn[]): string | null {
  if (turns.length === 0) return null;
  const sig = buildNormalizedTurnsSignature(turns);
  return getPresetSignatureMap().get(sig) ?? null;
}
