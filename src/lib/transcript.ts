export const SAMPLE_TRANSCRIPT_EN = `[00:31] Ethan: Okay, the one thing we have to settle today is whether the new onboarding flow ships in this release or waits for the next one. I think we ship it now.

[00:52] Clara: I'd feel better shipping it after one more round of usability testing. Last time we skipped that, support tickets doubled the week after launch.

[01:07] Ethan: I hear you, but we already pushed this once. If we slip again we miss the whole quarter's launch window.

[01:19] Sam: How long would one more round of testing actually take?

[01:26] Clara: Realistically? Three days to recruit, two to run, one to write it up. So about a week.

[01:40] Ethan: A week we don't have. Let's ship it and watch the metrics closely for the first few days.

[01:48] Priya: That works for me.

[14:03] Sam: I do think Clara has a point about the empty-state screen — that's exactly where people got stuck in the last test.

[14:17] Ethan: The empty state is a small fix, we can hotfix it after launch if it's a problem. Let's not block the whole release on one screen.

[14:29] Sam: Yeah, fair, that makes sense.

[27:12] Priya: Could we maybe ship it to ten percent of users fir—

[27:15] Ethan: Before we go down that path, let me just recap where we landed so we stay on time.

[33:40] Ethan: So we're aligned: onboarding ships this release, we monitor closely, hotfix the empty state if needed.

[33:52] Clara: I still think we're taking on avoidable risk here.

[34:01] Ethan: Noted — let's revisit it in the launch retro. Priya, can you set up the metrics dashboard before Friday?

[34:09] Priya: Sure.

[34:12] Sam: Sounds good.`;

export const SAMPLE_TRANSCRIPT_KO = `[00:31] 도현: 자, 오늘 꼭 정해야 하는 건 새 온보딩 플로우를 이번 릴리스에 넣을지 다음으로 미룰지예요. 저는 이번에 내는 게 맞다고 봐요.

[00:52] 서연: 저는 사용성 테스트 한 번 더 하고 내는 게 마음이 놓여요. 지난번에 그거 건너뛰었을 때 출시 다음 주에 문의가 두 배로 늘었잖아요.

[01:07] 도현: 무슨 말인지 알겠는데, 이미 한 번 미뤘어요. 또 밀리면 이번 분기 출시 창을 통째로 놓쳐요.

[01:19] 지훈: 테스트 한 번 더 하면 실제로 얼마나 걸려요?

[01:26] 서연: 현실적으로요? 모집 3일, 진행 2일, 정리 1일. 대략 일주일이요.

[01:40] 도현: 그 일주일이 없어요. 그냥 내고 처음 며칠간 지표를 바짝 지켜봐요.

[01:48] 유나: 저는 그래도 괜찮아요.

[14:03] 지훈: 서연 님 말한 빈 화면(empty state) 얘기는 일리가 있어요 — 지난 테스트에서 사람들이 딱 거기서 막혔거든요.

[14:17] 도현: 빈 화면은 작은 수정이라, 문제되면 출시 후에 핫픽스하면 돼요. 화면 하나 때문에 릴리스 전체를 막지는 맙시다.

[14:29] 지훈: 네, 그건 그렇네요.

[27:12] 유나: 그럼 우선 사용자 10%에게만 먼저 내보내는 건 어떨—

[27:15] 도현: 그 얘기로 가기 전에, 시간 지키게 지금까지 정리된 걸 먼저 짚을게요.

[33:40] 도현: 정리하면 — 온보딩은 이번 릴리스에 내고, 지표를 바짝 보고, 빈 화면은 필요하면 핫픽스. 이렇게 합의된 거죠.

[33:52] 서연: 저는 여전히 피할 수 있는 리스크를 지고 간다고 생각해요.

[34:01] 도현: 알겠어요 — 출시 회고 때 다시 보죠. 유나 님, 금요일 전에 지표 대시보드 세팅 가능해요?

[34:09] 유나: 네.

[34:12] 지훈: 좋아요.`;

export const SAMPLE_ME = { en: "Ethan", ko: "도현" } as const;

const TIMESTAMP_PREFIX = /^\s*\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/;
const SPEAKER_PREFIX = /^\s*([^:\n]{1,40}):/;
const TIMESTAMP_LABEL = /^\[?\d{1,2}:\d{2}(?::\d{2})?\]?$/;

export function detectSpeakers(transcript: string): string[] {
  const seen = new Set<string>();
  const speakers: string[] = [];

  for (const rawLine of transcript.split(/\r?\n/)) {
    const line = rawLine.replace(TIMESTAMP_PREFIX, "");
    const label = line.match(SPEAKER_PREFIX)?.[1].trim() ?? "";

    if (!label || TIMESTAMP_LABEL.test(label) || seen.has(label)) {
      continue;
    }

    seen.add(label);
    speakers.push(label);
  }

  return speakers;
}

export function speakerLineCount(transcript: string, speaker: string): number {
  const target = speaker.trim();

  if (!target) {
    return 0;
  }

  return transcript.split(/\r?\n/).reduce((count, rawLine) => {
    const line = rawLine.replace(TIMESTAMP_PREFIX, "");
    const label = line.match(SPEAKER_PREFIX)?.[1].trim() ?? "";
    return label === target ? count + 1 : count;
  }, 0);
}
