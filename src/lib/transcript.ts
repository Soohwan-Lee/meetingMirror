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
    labelKo: "마감 앞두고 급하게 정한 방향 회의",
    labelEn: "A rushed decision before a deadline",
    categoryKo: "결정 회의 · 4명",
    categoryEn: "Decision · 4 people",
    signalTagKo: "급한 마감 · 말이 끊김",
    signalTagEn: "Tight deadline · Interrupted",
    descKo: "리드가 빨리 정리하려는 사이, 누군가의 걱정이 슬쩍 넘어가요.",
    descEn: "The lead wraps up fast, and someone's worry slips by.",
    defaultFocusKo: "태윤",
    defaultFocusEn: "Taeyun",
    meetingGoalKo: "다음 주 파일럿에 올릴 프로토타입 방향 확정",
    meetingGoalEn: "Lock prototype direction before next week's pilot",
    roleKo: "프로젝트 리드 (연구실/제품 주도)",
    roleEn: "Project lead driving schedule and milestone",
    hierarchyKo: "리드–팀원, 지도교수 일정 보고 완료",
    hierarchyEn: "Lead & peers, advisor pilot date set",
    transcriptKo: `[04:10] 태윤: 오늘 안으로 파일럿 방향을 정해야 다음 주 초에 바로 테스트를 돌릴 수 있어요. 일단 A안이 구현 속도는 제일 빠릅니다.
[04:32] 지수: A안이 빠르긴 한데, 지난주 테스트에서도 프롬프트 검증이 덜 된 상태로 나갔다가 해석이 애매해졌었거든요. 이번에도 기준 없이 바로 돌리면...
[04:50] 태윤: 그 부분은 파일럿 돌리면서 같이 손보면 될 것 같아요. 지금은 일단 큰 방향을 잡는 게 우선이라서요.
[05:08] 민준: 검증 기준을 미리 맞추는 데는 시간이 얼마나 걸릴까요?
[05:22] 지수: 더미 기록 두세 개만 돌려봐도 반나절이면 윤곽은 나와요.
[05:35] 태윤: 반나절이면 이번 주 일정이 빠듯해져요. 우선 A안을 기본 트랙으로 고정하고 가죠.
[05:44] 현아: 네, 일정 생각하면 이해돼요.
[14:15] 민준: 아까 말씀하신 것 외에, 저는 B안도 여전히 메리트가 있다고 봐요. 특히 나중에 분석 데이터 정리할 때는 B안이 훨씬 깔끔하거든요.
[14:38] 지수: 맞아요, B안은 처음 설계부터 비교 조건이 분리되어 있으니까요.
[14:51] 태윤: B안은 백엔드 분기가 하나 더 들어가서 다음 주 파일럿 일정이랑 안 맞아요. 이미 지도교수님께도 다음 주 시작 기준으로 보고가 들어갔고요.
[15:09] 민준: 아, 그렇게 일정이 잡혀 있군요. 그렇다면 A안으로 가는 게 맞겠네요.
[15:18] 현아: 음... 네.
[22:04] 태윤: 그럼 화면 흐름만 마지막으로 짚어볼까요. 첫 화면에서 바로 분석 돌리고 결과 카드 띄우는 쪽으로...
[22:19] 현아: 저도 하나만 여쭤봐도 될—
[22:21] 태윤: 아, 잠깐만요, 전체 흐름부터 닫고 질문 받을게요. 일단 A안으로 결정된 걸로 정리하겠습니다.
[28:40] 태윤: 다들 A안으로 가는 데 이견 없으시죠? 다음 주 셋업 때 남은 이슈는 따로 챙깁시다.
[28:52] 지수: 저는 참가자 모집 편향만 좀 걸리긴 하는데...
[29:01] 태윤: 그것도 파일럿 셋업 체크리스트에 바로 적어둘게요. 고생하셨습니다.
[29:08] 민준: 네, 알겠습니다.
[29:12] 현아: 수고하셨습니다.`,
    transcriptEn: `[04:10] Taeyun: We need to lock the pilot direction today if we want to start testing early next week. Option A is clearly the fastest path to build.
[04:32] Jisu: A is fast, though last week when we shipped without validating the prompts first, the study results got hard to interpret. If we skip checks again...
[04:50] Taeyun: We can tune that alongside the pilot once it is running. Right now picking a clear track matters most.
[05:08] Minjun: How long would a quick validation pass take before we lock A?
[05:22] Jisu: Running two or three dummy transcripts would take about half a day and catch obvious gaps.
[05:35] Taeyun: Half a day puts this week's schedule at risk. Let's lock Option A as our primary direction.
[05:44] Hyunah: Okay, that makes sense given the timeline.
[14:15] Minjun: Setting speed aside, I still think Option B has real value, especially if we want cleaner comparison data later.
[14:38] Jisu: Agreed, B separates the comparison conditions cleanly from the start.
[14:51] Taeyun: B adds another backend branch, and we already committed to starting next week's pilot with our advisor.
[15:09] Minjun: Oh, right, I forgot that date was already communicated. Then A is probably better.
[15:18] Hyunah: Sure.
[22:04] Taeyun: Let's quickly confirm the screen flow before wrapping up. Input first, then straight into the analysis cards...
[22:19] Hyunah: I was wondering if we could—
[22:21] Taeyun: Hold that one second—let me finish closing the flow summary and then we can check questions. So we are aligned on Option A.
[28:40] Taeyun: Everyone good with Option A? We can track remaining setup details as we go next week.
[28:52] Jisu: I still feel slightly uneasy about recruitment bias...
[29:01] Taeyun: Let's add that to the setup checklist for next week. Thanks everyone.
[29:08] Minjun: Okay.
[29:12] Hyunah: Sounds good.`,
  },
  {
    id: "design-critique",
    labelKo: "하고 싶은 말을 질문으로 돌린 디자인 리뷰",
    labelEn: "A design review where concerns became questions",
    categoryKo: "디자인 리뷰 · 3명",
    categoryEn: "Design review · 3 people",
    signalTagKo: "돌려 말한 걱정 · 양보",
    signalTagEn: "Softened worries · Giving way",
    descKo: "걱정을 바로 말하지 못하고 질문으로 돌리다 결국 양보해요.",
    descEn: "Worries come out as questions, then quietly give way.",
    defaultFocusKo: "민서",
    defaultFocusEn: "Minseo",
    meetingGoalKo: "온보딩 개편안 확정 및 다음 스프린트 담당 분배",
    meetingGoalEn: "Finalize onboarding redesign and assign sprint ownership",
    roleKo: "담당 디자이너 (협업 파트너)",
    roleEn: "Product designer collaborating with lead & PM",
    hierarchyKo: "동료 협업, 그로스 지표 요청 존재",
    hierarchyEn: "Peer critique with growth metric push",
    transcriptKo: `[03:12] 동현: 새 온보딩 시안 가져왔어요. 첫 화면에 3단계 가이드를 바로 띄우면 이탈률이 확 줄 것 같습니다.
[03:35] 유나: 깔끔하네요. 사용자 입장에서도 뭘 먼저 눌러야 할지 고민이 덜 될 것 같아요. 민서 님은 어떻게 보셨어요?
[03:52] 민서: 전반적으로 정리가 잘 된 것 같아요. 다만... 음, 처음 들어온 사람이 가이드가 너무 길다고 느끼지는 않을까 잠깐 생각해보긴 했어요.
[04:10] 동현: 실제로는 3줄밖에 안 돼서 부담은 없을 거예요. 기존 데이터 보면 첫 행동까지 시간이 너무 길어서 이게 꼭 필요했습니다.
[04:24] 민서: 아, 데이터가 그렇게 나왔으면 그게 맞겠네요. 네, 좋아요.
[11:05] 유나: 그럼 두 번째 이슈로, 알림 권한 요청을 가입 직후에 넣을지 첫 작업 뒤에 넣을지 정해야 해요.
[11:28] 민서: 개인적으로는 첫 작업 끝난 뒤에 묻는 쪽이 맥락이 맞을 것 같은데, 다들 급하게 푸시 열어야 하면 어쩔 수 없을까요?
[11:46] 동현: 마케팅 쪽 요청이 가입 직후 온보딩 완주율 묶어서 보자는 거라서, 일단 가입 직후에 넣고 수치 보죠.
[12:01] 민서: 아 그렇구나. 그럼 그렇게 가죠.
[18:10] 유나: 알겠습니다. 그럼 세부 카피랑 마이크로인터랙션은 민서 님이랑 동현 님 중에 누가 잡을까요?
[18:25] 민서: 제가 봐도 되는데, 동현 님이 흐름을 제일 잘 아시니까—
[18:28] 동현: 네, 제가 초안까지 한 번에 잡아서 공유할게요. 민서 님은 QA 때 한 번 봐주세요.
[18:40] 민서: 네, 알겠습니다.
[18:45] 유나: 좋아요, 그럼 이번 스프린트 범위는 이걸로 확정하겠습니다.`,
    transcriptEn: `[03:12] Donghyun: Here is the new onboarding flow. Putting a three-step guide right on the first screen should cut drop-off significantly.
[03:35] Yuna: It looks clean, and new users won't have to guess where to click first. Minseo, how does it feel to you?
[03:52] Minseo: Overall it is very tidy. I just wondered, maybe... could a brand-new user feel the guide is a bit heavy right away?
[04:10] Donghyun: It's really only three short lines, so it won't feel heavy. Looking at our funnel data, time-to-first-action was way too slow without it.
[04:24] Minseo: Oh, if the funnel data points that way, that makes sense. Okay, sounds good.
[11:05] Yuna: Next item is whether to ask for notification permission right after sign-up or after the first completed task.
[11:28] Minseo: I kind of feel after the first task fits the context better, though if there's pressure to lift opt-in early maybe we can't?
[11:46] Donghyun: Growth asked us to measure opt-in right inside onboarding completion, so let's place it after sign-up first and check the numbers.
[12:01] Minseo: Right, got it. Let's go with that then.
[18:10] Yuna: Great. Who wants to own the detailed copy and micro-interactions between Minseo and Donghyun?
[18:25] Minseo: I could take a pass, or since Donghyun knows the whole flow best—
[18:28] Donghyun: Yeah, I'll draft the whole pass and share it. Minseo can review during QA.
[18:40] Minseo: Okay, sounds good.
[18:45] Yuna: Perfect, let's lock this as our sprint scope.`,
  },
  {
    id: "advisor-scope",
    labelKo: "교수님 아이디어로 일이 커진 연구 미팅",
    labelEn: "When the advisor's ideas grew the project",
    categoryKo: "연구 미팅 · 3명",
    categoryEn: "Research meeting · 3 people",
    signalTagKo: "윗사람 앞 · 일이 커짐",
    signalTagEn: "Talking to a senior · Growing scope",
    descKo: "일정이 걱정되지만 분위기에 밀려 \"네, 해볼게요\"로 끝나요.",
    descEn: "Deadline worries end in \"Sure, I'll try.\"",
    defaultFocusKo: "서연",
    defaultFocusEn: "Seoyeon",
    meetingGoalKo: "마감 3주 전 실험 조건 및 평가 범위 확정",
    meetingGoalEn: "Lock study conditions and scope 3 weeks before deadline",
    roleKo: "제1저자 대학원생",
    roleEn: "First-author PhD student",
    hierarchyKo: "지도교수–선배–1저자 위계, 학회 마감 3주 전",
    hierarchyEn: "Advisor–senior–first-author hierarchy, 3 weeks to deadline",
    transcriptKo: `[02:10] 박교수: 전반적으로 파일럿 결과는 잘 나왔네요. 리뷰어 설득력을 높이려면 여기에 세 번째 베이스라인 조건도 하나 추가하면 어떨까요?
[02:42] 서연: 세 번째 조건까지 넣으면 좋긴 한데, 지금도 참가자 모집이랑 전처리 일정이 빠듯해서 3주 안에 다 돌릴 수 있을지...
[02:58] 성민: 아, 저 지난 학기에 썼던 베이스라인 스크립트 그대로 있거든요! 그거 얹으면 금방 붙일 수 있을 거예요.
[03:15] 박교수: 어, 성민이가 도와주면 금방 되겠네. 그럼 세 가지 조건 다 돌리는 걸로 목표 잡아봅시다.
[03:24] 서연: 네, 알겠습니다.
[11:05] 서연: 그럼 실험 조건이 세 개로 늘어나니까, 사후 정성 인터뷰 문항이라도 조금 줄—
[11:08] 성민: 서연아, 이번 학회는 정성 인용구가 핵심이야. 인터뷰 질문 빼면 리뷰어들이 바로 깊이 부족하다고 짚을 텐데 다 가져가야지.
[11:26] 박교수: 맞아, 성민이 말대로 정성 데이터는 살려두는 게 안전해요. 서연 씨가 질문지 순서는 유지하고 진행만 컴팩트하게 잡아봐요.
[11:38] 서연: 음... 네, 맞춰보겠습니다.
[15:10] 성민: 일정은 다음 주 수요일까지 파일럿 데이터 묶고, 주말에 정성 코딩 들어가면 딱 맞겠네요.
[15:28] 박교수: 좋네. 서연 씨, 그럼 이번 주 금요일 랩미팅 때 새 프로토콜 초안 가져올 수 있죠?
[15:39] 서연: 금요일까지 정리해서 가져오겠습니다.
[19:20] 박교수: 자, 마감 3주 전 범위는 이걸로 정리된 것 같은데 다들 무리 없죠?
[19:31] 성민: 네, 저는 방향 깔끔해서 좋습니다.
[19:40] 서연: 다만 IRB 변경 승인에 보통 1주일 넘게 걸려서 일정이 조금 걸리긴 하는데...
[19:52] 박교수: 행정실에 긴급 심사로 요청하면 생각보다 빨리 나와요. 서연 씨가 오늘 바로 메일 한 통 넣어봐요. 고생했어요.
[20:03] 서연: 네, 감사합니다.`,
    transcriptEn: `[02:10] Prof. Park: Overall the pilot results look promising. To convince reviewers, what if we also add a third baseline condition here?
[02:42] Seoyeon: Having a third baseline would strengthen the paper, though recruitment and preprocessing are already tight with only three weeks left...
[02:58] Sungmin: Oh, I still have my baseline script from last semester! If we plug that in, setup won't take long at all.
[03:15] Prof. Park: With Sungmin helping, that sounds very doable. Let's aim to run all three conditions.
[03:24] Seoyeon: Sure, got it.
[11:05] Seoyeon: Since we are expanding to three conditions, then maybe we could trim the qualitative interview—
[11:08] Sungmin: Seoyeon, qualitative quotes are what sell this venue. If we cut interview prompts, reviewers will immediately flag shallow analysis.
[11:26] Prof. Park: Right, better to keep the qualitative depth intact. Just run the protocol compactly while keeping the prompt set.
[11:38] Seoyeon: Okay, I'll try.
[15:10] Sungmin: If we freeze pilot logs by next Wednesday and start coding over the weekend, the timeline lines up.
[15:28] Prof. Park: Great. Seoyeon, can you bring the updated protocol draft to Friday's lab meeting?
[15:39] Seoyeon: I will organize it by Friday.
[19:20] Prof. Park: Alright, I think our three-week scope is locked. Everyone comfortable with this plan?
[19:31] Sungmin: Yes, feels crisp and well-scoped.
[19:40] Seoyeon: I'm just a bit worried IRB amendment approval usually takes over a week...
[19:52] Prof. Park: If you ask the office for expedited review it moves faster than usual. Drop them an email today. Thanks everyone.
[20:03] Seoyeon: Okay, thanks.`,
  },
  {
    id: "incident-retro",
    labelKo: "서로 탓하다 끝난 장애 회고",
    labelEn: "An outage review that turned into blame",
    categoryKo: "장애 회고 · 4명",
    categoryEn: "Outage review · 4 people",
    signalTagKo: "서로 탓하기 · 조용해짐",
    signalTagEn: "Blame · Going quiet",
    descKo: "누구 잘못인지 따지는 사이, 원인을 말하려던 사람이 조용해져요.",
    descEn: "While everyone argues about fault, the person with the real cause goes quiet.",
    defaultFocusKo: "진우",
    defaultFocusEn: "Jinwoo",
    meetingGoalKo: "결제 타임아웃 장애 원인 정리 및 재발 방지 액션 확정",
    meetingGoalEn: "Align on checkout timeout causes and lock prevention actions",
    roleKo: "백엔드 테크 리드",
    roleEn: "Backend tech lead",
    hierarchyKo: "장애 직후 크로스펑셔널 회고, 긴장 높음",
    hierarchyEn: "High-tension cross-functional postmortem after outage",
    transcriptKo: `[03:05] 현석: 어제 저녁 18분간 결제 타임아웃 장애 회고 시작하겠습니다. 트리거가 어디였는지 팩트부터 짚어보죠.
[03:22] 진우: 백엔드 로그상 프론트엔드에서 실패 직후 재시도 루프를 무제한으로 태우면서 커넥션 풀이 순식간에 찼어요.
[03:45] 다은: 저희가 재시도한 건 맞는데, 애초에 결제 API 계약이 2초인데 백엔드 응답 지연이 8초까지 치솟았잖아요.
[04:02] 진우: 지연이 있었던 건 맞지만 지난 PR 리뷰 때 지수 백오프 걸어달라고 코멘트 남겼는데 반영이 안 된 채 나갔습니다.
[04:20] 보람: 실은 DB 커넥션 상한이랑 알람 임계치도—
[04:22] 진우: 보람 님, 인프라 설정 보기 전에 일단 프론트 재시도 루프 핫픽스부터 막아야 재발을 끊죠.
[04:41] 보람: 네, 알겠어요.
[04:55] 현석: 일단 두 쪽 다 로그 수치 다시 확인해서 문서에 붙이고요.
[12:10] 현석: 이제 재발 방지 액션 정하죠. 다은 님이 백오프 적용 맡아주시고, 백엔드 쪽은 어떻게 가져갈까요?
[12:32] 다은: 백오프는 오늘 바로 넣겠습니다. 대신 결제 승인 쿼리 슬로우 쿼리 모니터링이랑 알림도 같이 잡아야 의미가 있어요.
[12:51] 진우: 슬로우 쿼리 튜닝까지 이번 주에 넣으면 다른 피처 일정이 다 밀려요. 그건 다음 스프린트 백로그로 빼고 가죠.
[13:08] 다은: 아, 백로그로요. 알겠습니다.
[13:18] 현석: 그럼 백오프 핫픽스 우선 배포하고 슬로우 쿼리는 다음 스프린트 티켓으로 올리겠습니다.
[18:10] 현석: 마지막으로 인프라 쪽 보람 님은 추가로 보실 부분 없으시죠?
[18:30] 보람: 아니요, 괜찮아요.
[18:42] 진우: 다들 수고하셨고 핫픽스 머지되면 공유드릴게요.
[18:50] 현석: 네, 회고는 여기서 마무리하겠습니다.`,
    transcriptEn: `[03:05] Hyunseok: Let's review yesterday's 18-minute checkout timeout outage. Starting with the timeline, what triggered the cascading failures?
[03:22] Jinwoo: Backend logs show Frontend's immediate retry loop hammered our endpoints and exhausted the connection pool in seconds.
[03:45] Daeun: We did retry quickly, though the API contract guarantees 2 seconds and backend latency spiked past 8 seconds first.
[04:02] Jinwoo: Latency jumped, yes, yet I left a PR comment asking for exponential backoff last week and it shipped without that guard.
[04:20] Boram: Actually our DB pool cap and alert threshold—
[04:22] Jinwoo: Wait, Boram—before digging into infra config, we have to hotfix the frontend retry loop first to stop the bleeding.
[04:41] Boram: Okay.
[04:55] Hyunseok: Let's both attach exact metric timestamps into the postmortem doc afterward.
[12:10] Hyunseok: Moving to prevention actions. Daeun, you will ship the backoff guard—what should we lock on the backend side?
[12:32] Daeun: I can ship backoff today. That only holds if we also add slow-query monitoring and alerts on checkout approval.
[12:51] Jinwoo: Pulling slow-query tuning into this sprint slips feature work. Let's push that into next sprint's backlog.
[13:08] Daeun: Backlog, right. Fine.
[13:18] Hyunseok: Alright, backoff hotfix ships first and slow-query work goes onto next sprint's board.
[18:10] Hyunseok: Before we wrap, Boram, anything else from the infra side to flag?
[18:30] Boram: No, sounds good.
[18:42] Jinwoo: Thanks everyone, I will ping the channel once the hotfix merges.
[18:50] Hyunseok: Great, let's close the postmortem here.`,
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
