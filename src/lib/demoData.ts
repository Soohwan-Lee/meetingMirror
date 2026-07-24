import type { Lang, MeetingRecord, RunningMirror } from "@/lib/runningmirror";

const MODEL_USED = "demo";

export function buildDemoMeetings(lang: Lang, nowIso = new Date().toISOString()): MeetingRecord[] {
  const now = new Date(nowIso);
  const name = lang === "ko" ? "도현" : "Ethan";

  if (lang === "ko") {
    return [
      {
        id: "demo-ko-1",
        title: "가격 정책 결정",
        date: daysAgo(now, 20),
        type: "decision",
        source: "manual",
        focusSpeaker: name,
        transcript:
          "도현: 오늘은 가격 정책을 정해야 합니다. 세 가지 안 중에서 B가 가장 현실적이에요.\n민서: 고객 반응 데이터가 조금 더 필요하지 않을까요?\n도현: 맞아요. 다만 다음 출시 일정상 오늘 방향은 정해야 합니다.\n지훈: 그러면 B로 가되 위험 조건을 달까요?\n도현: 좋습니다. B로 정하고, 이탈률이 3% 넘으면 다시 보죠.",
        postRead: {
          meetingType: "decision",
          claim: "도현님은 논의가 넓어지면 방을 빠르게 결론 쪽으로 당겨, 덜 정리된 우려가 말해지기 전에 닫습니다.",
          gentle:
            "논의가 넓어질 때 방향을 잡아 팀을 움직이게 하는 힘이 있어요. 다만 그렇게 빠르게 정리될 때, 아직 다 말해지지 못한 우려가 조용히 접힐 수 있다는 점도 함께 봐두면 좋겠어요.",
          honest:
            "논의가 넓어지면 방을 결론 쪽으로 빠르게 당깁니다. 애매함이 줄고 팀은 움직입니다. 대신 아직 덜 정리된 우려는 충분히 말해지기 전에 닫힙니다.",
          unflinching:
            "「그냥 결정을 매듭지은 것뿐」이라고 여길 수 있어요. 하지만 「오늘 방향은 정해야 합니다」로 넘어갈 때, 데이터가 더 필요하다는 목소리는 답을 듣기 전에 접혔습니다. 그건 매듭이 아니라, 우려가 자랄 시간을 먼저 끝낸 것입니다.",
          evidence: [
            { timestamp: "", quote: "오늘은 가격 정책을 정해야 합니다. 세 가지 안 중에서 B가 가장 현실적이에요." },
            { timestamp: "", quote: "다만 다음 출시 일정상 오늘 방향은 정해야 합니다." },
            { timestamp: "", quote: "B로 정하고, 이탈률이 3% 넘으면 다시 보죠." },
          ],
          oneThing: "다음 결정 회의에서는 결론을 제안하기 전에 반대 의견 하나를 먼저 초대해보세요.",
          confidence: "high",
          intentionCheck: null,
          usedMock: true,
          modelUsed: MODEL_USED,
        },
        truthCheck: "true",
      },
      {
        id: "demo-ko-2",
        title: "민서와 1:1",
        date: daysAgo(now, 16),
        type: "one_on_one",
        source: "manual",
        focusSpeaker: name,
        transcript:
          "도현: 지난주부터 에너지가 낮아 보였어요. 제가 놓친 게 있을까요?\n민서: 사실 우선순위가 자주 바뀌는 게 조금 힘들었어요.\n도현: 그랬군요. 제가 바로 해결책을 말하기보다 더 들어볼게요.\n민서: 그렇게 물어봐 주셔서 좋아요.\n도현: 이번 주에는 바뀌면 이유와 기준을 같이 적어둘게요.",
        postRead: {
          meetingType: "one_on_one",
          claim: "1:1에서는 도현님이 속도를 늦추고 잘 듣지만, 이 여백이 그룹 회의로는 잘 이어지지 않습니다.",
          gentle:
            "1:1에서는 속도를 늦추고 상대를 끌어내며 신뢰와 맥락을 잘 만들어요. 다만 이 좋은 모습이 그룹 회의에서는 잘 나타나지 않아서, 팀 전체가 같은 여백을 늘 경험하지는 못한다는 점도 살펴보면 좋겠어요.",
          honest:
            "1:1에서는 속도를 늦추고 상대가 더 말하도록 끌어냅니다. 신뢰와 맥락이 쌓입니다. 하지만 그룹 회의의 빠른 정리 습관과 차이가 커서, 팀 전체는 이 여백을 항상 경험하지 못합니다.",
          unflinching:
            "「나는 원래 잘 듣는 사람」이라고 생각할 수 있어요. 하지만 「더 들어볼게요」라는 이 여백은 1:1에서만 나옵니다. 그룹에서는 같은 사람이 빠르게 닫습니다 — 잘 듣는다는 자기 이미지는 청중이 한 명일 때만 유지됩니다.",
          evidence: [
            { timestamp: "", quote: "제가 놓친 게 있을까요?" },
            { timestamp: "", quote: "제가 바로 해결책을 말하기보다 더 들어볼게요." },
            { timestamp: "", quote: "바뀌면 이유와 기준을 같이 적어둘게요." },
          ],
          oneThing: "그룹 회의에서도 1:1처럼 먼저 한 번 더 물어보는 순간을 가져가세요.",
          confidence: "medium",
          intentionCheck: null,
          usedMock: true,
          modelUsed: MODEL_USED,
        },
        truthCheck: "true",
      },
      {
        id: "demo-ko-3",
        title: "온보딩 브레인스토밍",
        date: daysAgo(now, 11),
        type: "brainstorm",
        source: "manual",
        focusSpeaker: name,
        transcript:
          "수아: 신규 사용자가 처음에 무엇을 봐야 할까요?\n도현: 저는 전체 흐름보다 첫 성공 경험이 먼저라고 봐요.\n지훈: 타임라인을 보여주는 것도 괜찮을 것 같아요.\n도현: 좋아요. 다만 오늘은 첫 성공 경험으로 좁혀볼까요?\n수아: 그럼 다른 아이디어는 다음에 이어가죠.",
        postRead: {
          meetingType: "brainstorm",
          claim: "도현님은 말수는 적지만, 아이디어가 넓어지기 전에 브레인스토밍을 일찍 수렴시킵니다.",
          gentle:
            "말을 많이 하진 않지만, 브레인스토밍을 실행 가능한 방향으로 빠르게 정리하는 힘이 있어요. 다만 그렇게 일찍 좁힐 때, 아직 덜 익은 아이디어가 조금 더 자랄 시간이 줄 수 있다는 점도 함께 보면 좋겠어요.",
          honest:
            "스스로 느끼는 것보다 말수는 적지만, 아이디어가 넓어지기 전에 일찍 수렴시킵니다. 브레인스토밍은 빠르게 실행 방향이 되지만, 덜 익은 아이디어가 자랄 시간은 줄어듭니다.",
          unflinching:
            "「나는 조용히 있었을 뿐」이라고 여길 수 있어요. 하지만 「첫 성공 경험으로 좁혀볼까요?」 한 마디로 방의 발산은 끝났습니다. 말수가 적었다는 게 공간을 열어뒀다는 뜻은 아닙니다 — 가장 적은 말로 가장 빨리 닫았습니다.",
          evidence: [
            { timestamp: "", quote: "저는 전체 흐름보다 첫 성공 경험이 먼저라고 봐요." },
            { timestamp: "", quote: "다만 오늘은 첫 성공 경험으로 좁혀볼까요?" },
          ],
          oneThing: "브레인스토밍에서는 결론 전에 아이디어 세 개를 더 듣겠다고 말해보세요.",
          confidence: "medium",
          intentionCheck: null,
          usedMock: true,
          modelUsed: MODEL_USED,
        },
        primedIntention: "ask_before_asserting",
        truthCheck: "partly",
      },
      {
        id: "demo-ko-4",
        title: "릴리스 범위 결정",
        date: daysAgo(now, 6),
        type: "decision",
        source: "manual",
        focusSpeaker: name,
        transcript:
          "도현: 제 생각에는 알림 기능은 이번 릴리스에서 빼는 게 맞습니다.\n도현: 바로 정리하기 전에, 빠진 반대 의견이 있을까요?\n민서: 고객 데모에는 알림이 있으면 훨씬 설득력 있어요.\n도현: 좋은 지적이에요. 그러면 핵심 알림 하나만 넣고 나머지는 다음으로 미루죠.\n지훈: 그 정도면 일정도 지킬 수 있겠습니다.",
        postRead: {
          meetingType: "decision",
          claim: "도현님은 여전히 빠르게 결론을 제안하지만, 이번에는 닫기 전에 반대 의견을 한 번 초대했습니다.",
          gentle:
            "여전히 결론을 빠르게 제안하는 힘은 그대로예요. 다만 이번에는 닫기 전에 「빠진 반대 의견이 있을까요?」를 먼저 물어, 다른 사람의 우려가 실제 선택에 들어올 작은 여백을 만든 점이 눈에 띕니다.",
          honest:
            "여전히 빠르게 결론을 제안합니다. 추진력은 그대로입니다. 다만 이번에는 닫기 전에 반대 의견을 한 번 초대했고, 그 짧은 질문 하나가 결정의 질을 실제로 높였습니다.",
          unflinching:
            "「원래 이 정도는 듣는다」고 넘길 수도 있어요. 하지만 앞선 회의들과 비교하면, 「빠진 반대 의견이 있을까요?」라고 먼저 물은 건 이번이 처음입니다. 우연이 아니라 바뀐 행동이고, 그래서 결정이 실제로 달라졌습니다.",
          evidence: [
            { timestamp: "", quote: "제 생각에는 알림 기능은 이번 릴리스에서 빼는 게 맞습니다." },
            { timestamp: "", quote: "바로 정리하기 전에, 빠진 반대 의견이 있을까요?" },
            { timestamp: "", quote: "핵심 알림 하나만 넣고 나머지는 다음으로 미루죠." },
          ],
          oneThing: "다음에도 결론 직전에 같은 질문을 반복해 변화가 안정되는지 보세요.",
          confidence: "high",
          intentionCheck: {
            intention: "ask_before_asserting",
            didIt: "yes",
            note: "「바로 정리하기 전에, 빠진 반대 의견이 있을까요?」라고 먼저 물어, 정하기 전에 실제로 반대를 초대했습니다.",
          },
          usedMock: true,
          modelUsed: MODEL_USED,
        },
        carriedIntention: "ask_before_asserting",
        primedIntention: "ask_before_asserting",
        truthCheck: "true",
      },
      {
        id: "demo-ko-5",
        title: "파트너십 다음 단계",
        date: daysAgo(now, 1),
        type: "decision",
        source: "manual",
        focusSpeaker: name,
        transcript:
          "도현: 오늘은 파트너십 다음 단계를 정하되, 먼저 우려부터 듣고 싶어요.\n수아: 법무 검토 시간이 변수예요.\n민서: 고객 커뮤니케이션도 준비가 필요합니다.\n도현: 좋아요. 그러면 결정은 진행으로 두고, 법무와 커뮤니케이션 체크포인트를 조건으로 붙이죠.\n도현: 제가 예전보다 조금 더 여백을 둔 것 같네요.",
        postRead: {
          meetingType: "decision",
          claim: "이번 결정 회의에서는 도현님이 결론은 놓치지 않되, 먼저 우려가 들어올 공간을 남겼습니다.",
          gentle:
            "결정을 놓치지 않으면서도, 이번에는 「먼저 우려부터 듣고 싶어요」라며 시작에 공간을 열었어요. 회의는 조금 느려졌지만, 조건과 우려가 더 선명해지고 합의의 질이 좋아진 점이 눈에 띕니다.",
          honest:
            "결정의 속도는 유지하면서도 먼저 우려가 들어올 공간을 남겼습니다. 비용은 회의가 약간 느려진 것이지만, 조건과 우려가 선명해지고 합의의 질은 분명히 좋아졌습니다.",
          unflinching:
            "「그냥 순서를 바꾼 것뿐」이라고 축소할 수도 있어요. 하지만 「예전보다 조금 더 여백을 둔 것 같네요」라고 스스로 알아챈 그 순간이 핵심입니다. 우려를 앞에 둔 건 속도를 포기한 게 아니라, 더 나은 합의를 산 것입니다.",
          evidence: [
            { timestamp: "", quote: "먼저 우려부터 듣고 싶어요." },
            { timestamp: "", quote: "법무와 커뮤니케이션 체크포인트를 조건으로 붙이죠." },
            { timestamp: "", quote: "제가 예전보다 조금 더 여백을 둔 것 같네요." },
          ],
          oneThing: "다음에는 처음부터 '우려 먼저, 결정은 마지막' 순서를 명시해보세요.",
          confidence: "high",
          intentionCheck: {
            intention: "ask_before_asserting",
            didIt: "yes",
            note: "「먼저 우려부터 듣고 싶어요」로 시작해, 결정 전에 우려가 들어올 공간을 먼저 열었습니다.",
          },
          usedMock: true,
          modelUsed: MODEL_USED,
        },
        carriedIntention: "ask_before_asserting",
        primedIntention: "ask_before_asserting",
        truthCheck: "true",
      },
    ];
  }

  return [
    {
      id: "demo-en-1",
      title: "Pricing direction decision",
      date: daysAgo(now, 20),
      type: "decision",
      source: "manual",
      focusSpeaker: name,
      transcript:
        "Ethan: We need to decide the pricing direction today. Of the three options, B is the most realistic.\nMaya: Do we need one more pass on customer response data?\nEthan: Yes, and the launch timeline means we still need a direction today.\nJordan: Could we choose B with a risk trigger?\nEthan: Good. Let's choose B and revisit if churn moves above 3%.",
      postRead: {
        meetingType: "decision",
        claim: "Ethan pulls the room toward closure when the discussion widens, closing the door before half-formed concerns get said.",
        gentle:
          "You have a real gift for turning a widening discussion into a decision the team can move on. It might be worth noticing, though, that in that same fast close, a concern someone hadn't finished forming can quietly get folded away before it's useful.",
        honest:
          "When the discussion starts to widen, you pull the room toward closure fast. Ambiguity turns into movement. The cost is that half-formed concerns get shut before they have room to become useful.",
        unflinching:
          "You'll likely tell yourself you were just \"keeping the decision on track.\" But when you moved to \"we still need a direction today,\" the ask for more customer data got closed before it was answered. That's not tracking — it's ending the time for the concern to grow.",
        evidence: [
          { timestamp: "", quote: "We need to decide the pricing direction today." },
          { timestamp: "", quote: "The launch timeline means we still need a direction today." },
          { timestamp: "", quote: "Let's choose B and revisit if churn moves above 3%." },
        ],
        oneThing: "Before proposing the decision, invite one objection that has not had room yet.",
        confidence: "high",
        intentionCheck: null,
        usedMock: true,
        modelUsed: MODEL_USED,
      },
      truthCheck: "true",
    },
    {
      id: "demo-en-2",
      title: "1:1 with Maya",
      date: daysAgo(now, 16),
      type: "one_on_one",
      source: "manual",
      focusSpeaker: name,
      transcript:
        "Ethan: Your energy looked lower last week. What am I missing?\nMaya: The priority changes have been hard to track.\nEthan: That makes sense. I want to hear more before I jump to a fix.\nMaya: I appreciate you asking it that way.\nEthan: This week I'll write down the reason and threshold when something changes.",
      postRead: {
        meetingType: "one_on_one",
        claim: "In 1:1s Ethan slows down and draws people out, but that room rarely carries over into group meetings.",
        gentle:
          "In 1:1s you slow down and draw the other person out, which builds real trust and context. It's worth noticing, though, that this quality doesn't show up the same way in groups, so the whole team may not always get that room.",
        honest:
          "In 1:1s you slow down and draw the other person out. That creates trust and context. But it contrasts sharply with the faster closure move in groups, so the whole team doesn't always get the same room.",
        unflinching:
          "You may think of yourself as a good listener, full stop. But the listening — \"I want to hear more before I jump to a fix\" — only shows up when it's one person across the table. In groups the same person closes fast. The self-image holds only when the audience is small.",
        evidence: [
          { timestamp: "", quote: "What am I missing?" },
          { timestamp: "", quote: "I want to hear more before I jump to a fix." },
          { timestamp: "", quote: "I'll write down the reason and threshold when something changes." },
        ],
        oneThing: "Bring one of the 1:1 questions into the next group decision before stating your view.",
        confidence: "medium",
        intentionCheck: null,
        usedMock: true,
        modelUsed: MODEL_USED,
      },
      truthCheck: "true",
    },
    {
      id: "demo-en-3",
      title: "Onboarding brainstorm",
      date: daysAgo(now, 11),
      type: "brainstorm",
      source: "manual",
      focusSpeaker: name,
      transcript:
        "Sofia: What should a new user see first?\nEthan: I think the first successful moment matters more than the whole arc.\nJordan: A timeline could also help people understand the loop.\nEthan: I like that. For today, should we narrow to first success?\nSofia: Sure, we can park the other ideas.",
      postRead: {
        meetingType: "brainstorm",
        claim: "Ethan is quieter than he probably thinks, but he still converges the room early.",
        gentle:
          "You don't say much in brainstorms, and you have a knack for making them practical quickly. It's worth noticing, though, that narrowing early can shorten the time rough ideas need before they turn into surprising ones.",
        honest:
          "You're quieter than you probably think, but you still converge the room early. That makes brainstorming practical fast — at the cost of the time rough ideas need to become surprising ones.",
        unflinching:
          "You might tell yourself you stayed out of the way. But \"should we narrow to first success?\" is the line that ended the room's divergence. Being quiet wasn't the same as leaving space — you closed it with the fewest words in the room.",
        evidence: [
          { timestamp: "", quote: "The first successful moment matters more than the whole arc." },
          { timestamp: "", quote: "For today, should we narrow to first success?" },
        ],
        oneThing: "In brainstorms, say you want three more ideas before narrowing.",
        confidence: "medium",
        intentionCheck: null,
        usedMock: true,
        modelUsed: MODEL_USED,
      },
      primedIntention: "ask_before_asserting",
      truthCheck: "partly",
    },
    {
      id: "demo-en-4",
      title: "Release scope decision",
      date: daysAgo(now, 6),
      type: "decision",
      source: "manual",
      focusSpeaker: name,
      transcript:
        "Ethan: My read is that notifications should come out of this release.\nEthan: Before I wrap that up, what objection have we not made room for?\nMaya: The customer demo is much stronger if one notification is in.\nEthan: Good point. Let's keep the core notification and move the rest.\nJordan: That still protects the date.",
      postRead: {
        meetingType: "decision",
        claim: "Ethan is still fast, but he paused once for dissent before closing the decision.",
        gentle:
          "You're still quick to a decision, and that drive is intact. What stands out this time is that before closing, you asked \"what objection have we not made room for?\" — opening a small space that let someone's concern shape the actual answer.",
        honest:
          "You're still fast, but this time you paused once for dissent before closing. The momentum stayed intact, and that one short pause measurably improved the decision because another person's concern changed the shape of the answer.",
        unflinching:
          "You could wave this off as \"I always take input.\" But compared to the earlier meetings, \"what objection have we not made room for?\" is the first time you actually asked before closing. It wasn't luck — it was a changed behavior, and the decision changed with it.",
        evidence: [
          { timestamp: "", quote: "My read is that notifications should come out of this release." },
          { timestamp: "", quote: "What objection have we not made room for?" },
          { timestamp: "", quote: "Let's keep the core notification and move the rest." },
        ],
        oneThing: "Repeat the same dissent pause next time and see whether it becomes easier.",
        confidence: "high",
        intentionCheck: {
          intention: "ask_before_asserting",
          didIt: "yes",
          note: "You asked \"what objection have we not made room for?\" before closing — genuinely inviting dissent ahead of the decision.",
        },
        usedMock: true,
        modelUsed: MODEL_USED,
      },
      carriedIntention: "ask_before_asserting",
      primedIntention: "ask_before_asserting",
      truthCheck: "true",
    },
    {
      id: "demo-en-5",
      title: "Partnership next steps",
      date: daysAgo(now, 1),
      type: "decision",
      source: "manual",
      focusSpeaker: name,
      transcript:
        "Ethan: I want us to decide next steps, but let's hear risks first.\nSofia: Legal review time is the biggest variable.\nMaya: Customer messaging needs a checkpoint too.\nEthan: Good. The decision is to proceed, with legal and comms gates attached.\nEthan: I think I left more room this time.",
      postRead: {
        meetingType: "decision",
        claim: "This time Ethan kept the decision moving while leaving more room for concerns first.",
        gentle:
          "You kept the decision moving and still opened with \"let's hear risks first.\" The close was a little slower, but the conditions came out clearer and the agreement was stronger for it.",
        honest:
          "This time you kept the decision moving while leaving room for concerns first. The group still left with a decision, and the conditions were clearer. The cost was a slightly slower close — and the agreement was stronger.",
        unflinching:
          "You might downplay this as \"just reordering the agenda.\" But you noticing it yourself — \"I think I left more room this time\" — is the point. Putting risks first didn't cost you the decision; it bought you a better one.",
        evidence: [
          { timestamp: "", quote: "Let's hear risks first." },
          { timestamp: "", quote: "The decision is to proceed, with legal and comms gates attached." },
          { timestamp: "", quote: "I think I left more room this time." },
        ],
        oneThing: "Next time, name the sequence up front: risks first, decision last.",
        confidence: "high",
        intentionCheck: {
          intention: "ask_before_asserting",
          didIt: "yes",
          note: "You opened with \"let's hear risks first,\" making room for concerns before the decision instead of after.",
        },
        usedMock: true,
        modelUsed: MODEL_USED,
      },
      carriedIntention: "ask_before_asserting",
      primedIntention: "ask_before_asserting",
      truthCheck: "true",
    },
  ];
}

export function buildDemoRunningMirror(lang: Lang): RunningMirror {
  if (lang === "ko") {
    return {
      whatRepeats:
        "반복되는 핵심은 논의가 넓어질 때 도현님이 결론과 다음 행동으로 빠르게 압축한다는 점입니다. 다만 최근 회의에서는 그 속도 안에 우려를 먼저 들을 작은 여백이 생기고 있습니다.",
      whereItChanges:
        "의사결정 회의에서는 추진력으로 보입니다. 1:1에서는 훨씬 더 잘 듣고 상대를 끌어냅니다. 브레인스토밍에서는 말수는 적지만 수렴은 빠릅니다.",
      whatShifted:
        "'주장하기 전에 묻기'를 시도한 뒤, 결정의 속도는 유지되면서도 반대 의견이 실제 선택에 들어오기 시작했습니다.",
      nextToTest:
        "다음 결정 회의에서는 시작할 때부터 '우려 먼저, 결정은 마지막'이라고 말해보고, 그 순서가 회의 전체의 공기를 바꾸는지 보세요.",
      meetingsConsidered: 5,
      usedMock: true,
      modelUsed: MODEL_USED,
    };
  }

  return {
    whatRepeats:
      "The stable pattern is that Ethan compresses widening discussion into closure and next steps. Recently, that speed has started to include a small pause for concerns before the close.",
    whereItChanges:
      "In decision meetings, it reads as momentum. In 1:1s, Ethan slows down and draws people out. In brainstorms, he is quieter than expected but still converges early.",
    whatShifted:
      "After trying 'ask before asserting,' the decision speed stayed intact, but dissent started to shape the actual answer instead of arriving too late.",
    nextToTest:
      "In the next decision meeting, name the sequence up front: risks first, decision last. Then watch whether the room uses that space without losing momentum.",
    meetingsConsidered: 5,
    usedMock: true,
    modelUsed: MODEL_USED,
  };
}

function daysAgo(now: Date, days: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  date.setHours(10, 0, 0, 0);
  return date.toISOString();
}
