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
  descKo: string;
  descEn: string;
  defaultFocusKo: string;
  defaultFocusEn: string;
  meetingGoalKo: string;
  meetingGoalEn: string;
  roleKo: string;
  roleEn: string;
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
  /^(okay|ok|right|sure|yes|yeah|yep|got it|sounds good|makes sense|true|fair|fine|agreed|네|네네|알겠어요|알겠습니다|그렇군요|좋습니다|좋아요|맞아요|괜찮아요|그러죠|그럴게요|음|아|네 맞아요|네 알겠어요|네 그렇군요|네 괜찮아요)[\s.!?,~…]*$/i;

const CUTOFF_ENDING_RE = /(\.\.\.|…|—|--|-)\s*$/;

function isMinimalText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const charCount = trimmed.length;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (charCount > 22 || wordCount > 5) return false;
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

export function parseTranscript(raw: string): ParsedTranscript {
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
    labelKo: "파일럿 방향 결정 회의 (4인)",
    labelEn: "Pilot Direction Meeting (4 people)",
    descKo: "마감 압박 속에서 빠르게 수렴하려는 리드와 보류된 이견·끊긴 진입이 드러나는 회의",
    descEn: "A deadline-pressured decision meeting where rapid convergence meets deferred concerns and a cut-off entry.",
    defaultFocusKo: "태윤",
    defaultFocusEn: "Taeyun",
    meetingGoalKo: "다음 주 파일럿에 올릴 프로토타입 방향 확정",
    meetingGoalEn: "Lock prototype direction before next week's pilot",
    roleKo: "프로젝트 리드 (연구실/제품 주도)",
    roleEn: "Project lead driving schedule and milestone",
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
    labelKo: "디자인 리뷰 회의 (3인 · 소극적/조율형)",
    labelEn: "Design Critique Meeting (3 people · accommodating lens)",
    descKo: "우려를 직접 제기하지 못하고 질문으로 돌리거나 한 턴 만에 물러나는 참여자 시점의 회의",
    descEn: "A critique session where a teammate softens reservations into tentative questions and yields design ownership.",
    defaultFocusKo: "민서",
    defaultFocusEn: "Minseo",
    meetingGoalKo: "온보딩 개편안 확정 및 다음 스프린트 담당 분배",
    meetingGoalEn: "Finalize onboarding redesign and assign sprint ownership",
    roleKo: "담당 디자이너 (협업 파트너)",
    roleEn: "Product designer collaborating with lead & PM",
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
];

export function getDefaultTranscript(lang: "en" | "ko"): string {
  return lang === "ko"
    ? TRANSCRIPT_PRESETS[0].transcriptKo
    : TRANSCRIPT_PRESETS[0].transcriptEn;
}
