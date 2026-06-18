export type Lang = "en" | "ko";

/**
 * UI chrome strings. Analysis *content* (mirror text, episodes, portrait) comes
 * from the API/mock and is localized separately (LLM is prompted in `lang`;
 * the mock dataset is currently English).
 *
 * `{name}`, `{n}`, `{x}` are interpolated by `t(key, params)`.
 */
export const messages = {
  en: {
    "header.tagline": "A scaffold for constructing how you showed up.",
    "header.focus": "Focus",
    "header.prd": "PRD",
    "lang.label": "Language",

    "stepper.locked": "Run an analysis first",

    "step.setup": "Set up",
    "step.honestRead": "Honest read",
    "step.keyMoments": "Key moments",
    "step.yourProfile": "Your profile",
    "step.tryNext": "Try next",
    "step.checkBack": "Check back",

    "concept.frame": "Frame",
    "concept.mirror": "Mirror",
    "concept.moments": "Moments",
    "concept.selfPortrait": "Self-portrait",
    "concept.experiment": "Experiment",
    "concept.followUp": "Follow up",

    "frameIntro.summary": "New here? How MeetingMirror works",
    "frameIntro.hide": "tap to hide",
    "frameIntro.p1":
      "Paste a meeting transcript and pick one person to focus on. MeetingMirror then gives you two things:",
    "frameIntro.li1":
      "An honest read — how that person came across in the meeting. A starting point, not a final verdict.",
    "frameIntro.li2":
      "A profile you build yourself — you go through the key moments and tell the AI whether it read each one right (confirm, revise, or reject). Your answers shape the profile.",
    "frameIntro.p2":
      "Six quick steps, shown in the bar at the top. Nothing is final until you shape it — so there are no wrong answers, just your perspective.",

    "frame.setLens": "Set the lens",
    "frame.setLensDesc":
      "Name the focus person, paste a speaker-labeled transcript, and optionally add meeting context. MeetingMirror returns a brutally honest mirror plus a self-portrait you construct moment by moment.",
    "frame.focusPerson": "Focus person",
    "frame.focusPlaceholder": "Example: Soohwan",
    "frame.optionalContext": "Optional context",
    "frame.meetingGoal": "Meeting goal",
    "frame.meetingGoalPlaceholder": "What was this meeting trying to decide?",
    "frame.role": "Focus person's role / hierarchy",
    "frame.rolePlaceholder": "e.g. team lead, new joiner, advisor",
    "frame.transcript": "Transcript",
    "frame.upload": "Upload .txt",
    "frame.analyzing": "Analyzing...",
    "frame.analyze": "Analyze {name}",
    "frame.analyzePerson": "person",
    "frame.error": "Analysis failed. Please try again.",
    "frame.mockNote":
      "Without an API key, MeetingMirror falls back to deterministic mock analysis so the full flow stays testable.",

    "intro.mirror.title": "How you came across",
    "intro.mirror.body":
      "A direct, honest first read of the focus person — your starting point, not a verdict. You'll refine your own version of this as you build the profile in the next steps.",
    "intro.moments.title": "Go through each moment, one at a time",
    "intro.moments.body":
      "For each moment, read what the AI noticed, then tell it how to read it: Accept if it's right, Revise to add the intent it couldn't see, or Reject if it's off. This is what builds your profile.",
    "intro.portrait.title": "The profile you're building",
    "intro.portrait.body":
      "This is assembled only from the moments you confirmed or revised — every line links back to its evidence. After you've shaped a couple of moments, hit Recompose to rebuild it in your words.",
    "intro.experiment.title": "Pick one sentence to try next time",
    "intro.experiment.body":
      "Choose a single, literal sentence you could actually say in your next meeting. Small and concrete beats a big resolution — you'll check whether it landed in the last step.",
    "intro.followup.title": "Did it land?",
    "intro.followup.body":
      "After your next meeting, paste that transcript here. MeetingMirror looks for the sentence you committed to and shows you what changed — closing the loop on whether the small change actually happened.",
    "intro.stepOf": "Step {n} of 6",

    "mirror.eyebrow": "Honest read · a starting point, not a verdict",
    "mirror.for": "For {name}",
    "mirror.dominantMoves": "Dominant moves",
    "mirror.build": "Build your portrait →",
    "advice.easyToWorkWith": "Easy to work with?",
    "advice.listening": "Listening",
    "advice.communicationStyle": "Communication style",
    "advice.impactOnOthers": "Impact on others",
    "advice.leadershipSignal": "Leadership signal",
    "advice.strongestAsset": "Strongest asset",
    "advice.biggestRisk": "Biggest risk",
    "advice.oneThingToTry": "One thing to try",

    "team.title": "Evidence pattern",
    "team.strength": "Strength",
    "team.risk": "Risk",
    "team.experiment": "Experiment",

    "moments.tag": "M2 · Surface moments",
    "moments.moment": "Moment {n}",
    "progress.interpreted": "Interpreted {x} of {n} moments",
    "progress.allDone": "all done ✓",
    "progress.next": "Next moment →",

    "card.title": "Moment card",
    "card.stance": "Stance",
    "card.notSet": "not set",
    "stance.accepted": "Accept",
    "stance.revised": "Revise",
    "stance.rejected": "Reject",

    "dynamics.summary": "Behind the scenes",
    "dynamics.optional": "optional signals",
    "dynamics.explain":
      "The under-the-hood signals MeetingMirror used for this moment. You can ignore these — they don't change what you do.",
    "dynamics.moves": "Focus person's moves",
    "dynamics.conflict": "Conflict moment",
    "dynamics.assertive": "Assertive",
    "dynamics.cooperative": "Cooperative",
    "dynamics.pattern": "Pattern",
    "dynamics.confidence": "Confidence",

    "block.excerpt": "Transcript excerpt",
    "block.observation": "Observation",
    "block.impact": "Possible team impact",

    "reflect.tag": "M3 · Interpret",
    "reflect.title": "Interpret this moment",
    "reflect.desc":
      "The observation is transcript evidence only. Tell the system how to read it: accept, revise with your intent, or reject.",
    "reflect.addContext": "Add missing context (intent the transcript cannot show)",
    "reflect.contextPlaceholder":
      "Example: We had already discussed this risk in a previous meeting.",
    "reflect.save": "Save my interpretation",
    "reflect.saving": "Saving…",
    "reflect.savedNote": "Saved. Recompose the portrait when ready.",

    "portrait.tag": "M4 · Self-portrait",
    "portrait.title": "Constructed portrait",
    "portrait.desc":
      "Every bullet links back to a moment. Revise interpretations in the Moments step, then recompose.",
    "portrait.strengths": "Strengths",
    "portrait.pressures": "Pressures on others",
    "portrait.blindSpots": "Blind spots",
    "portrait.openQuestions": "Questions to sit with",
    "portrait.recompose": "Recompose with my interpretations ({n} touched)",
    "portrait.recomposing": "Recomposing...",
    "portrait.needTwo": "Interpret at least two moments to unlock recompose.",

    "exp.tag": "M5 · Experiment",
    "exp.title": "Pick one sentence to try",
    "exp.desc":
      "A useful experiment is a literal sentence you can say next meeting, tied to a moment that motivated it.",
    "exp.tied": "Tied to the current moment",
    "exp.other": "Other experiments",
    "exp.experiments": "Experiments",
    "exp.clear": "Clear chosen experiment",
    "exp.basedOn": "based on",
    "exp.expectedShift": "expected shift",

    "follow.tag": "M6 · Follow up",
    "follow.title": "Did the sentence land?",
    "follow.desc":
      "Paste a later transcript. MeetingMirror looks for your committed experiment sentence and reports the delta.",
    "follow.committed": "Committed experiment",
    "follow.pickFirst": "Pick an experiment in the Experiment step to enable follow-up.",
    "follow.placeholder":
      "[22:16] Suhwan: Can we do a quick blocker check before deciding?",
    "follow.check": "Check follow-up",
    "follow.checking": "Checking…",
    "follow.result": "Follow-up result",
    "follow.resultPlaceholder": "Result will appear after you check a later transcript.",
    "follow.appeared": "Appeared",
    "follow.notDetected": "Not detected",
  },

  ko: {
    "header.tagline": "내가 어떻게 비쳤는지 직접 구성해보는 도구.",
    "header.focus": "대상",
    "header.prd": "PRD",
    "lang.label": "언어",

    "stepper.locked": "먼저 분석을 실행하세요",

    "step.setup": "시작하기",
    "step.honestRead": "솔직한 읽기",
    "step.keyMoments": "핵심 순간",
    "step.yourProfile": "내 프로필",
    "step.tryNext": "다음 시도",
    "step.checkBack": "되돌아보기",

    "concept.frame": "Frame",
    "concept.mirror": "Mirror",
    "concept.moments": "Moments",
    "concept.selfPortrait": "Self-portrait",
    "concept.experiment": "Experiment",
    "concept.followUp": "Follow up",

    "frameIntro.summary": "처음이신가요? MeetingMirror 사용법",
    "frameIntro.hide": "눌러서 접기",
    "frameIntro.p1":
      "미팅 기록을 붙여넣고 집중할 한 사람을 고르세요. MeetingMirror는 두 가지를 돌려줍니다:",
    "frameIntro.li1":
      "솔직한 읽기 — 그 사람이 미팅에서 어떻게 비쳤는지. 최종 판결이 아니라 출발점입니다.",
    "frameIntro.li2":
      "당신이 직접 짓는 프로필 — 핵심 순간들을 하나씩 보며 AI의 해석이 맞는지 알려줍니다(확인·수정·거부). 당신의 답이 프로필을 만듭니다.",
    "frameIntro.p2":
      "상단 막대에 6단계가 보입니다. 당신이 손대기 전엔 무엇도 확정되지 않습니다 — 틀린 답은 없고, 당신의 관점만 있습니다.",

    "frame.setLens": "렌즈 맞추기",
    "frame.setLensDesc":
      "집중할 사람을 정하고, 화자가 표시된 미팅 기록을 붙여넣고, 필요하면 맥락을 더하세요. MeetingMirror는 솔직한 거울과, 당신이 순간마다 직접 구성하는 자화상을 함께 돌려줍니다.",
    "frame.focusPerson": "집중할 사람",
    "frame.focusPlaceholder": "예: 수환",
    "frame.optionalContext": "추가 맥락 (선택)",
    "frame.meetingGoal": "미팅 목표",
    "frame.meetingGoalPlaceholder": "이 미팅은 무엇을 정하려 했나요?",
    "frame.role": "집중할 사람의 역할 / 위계",
    "frame.rolePlaceholder": "예: 팀 리드, 신규 입사자, 자문",
    "frame.transcript": "미팅 기록",
    "frame.upload": ".txt 업로드",
    "frame.analyzing": "분석 중...",
    "frame.analyze": "{name} 분석하기",
    "frame.analyzePerson": "사람",
    "frame.error": "분석에 실패했습니다. 다시 시도해주세요.",
    "frame.mockNote":
      "API 키가 없으면 MeetingMirror는 결정론적 mock 분석으로 대체해 전체 흐름을 테스트할 수 있습니다.",

    "intro.mirror.title": "당신은 어떻게 비쳤나",
    "intro.mirror.body":
      "집중 대상에 대한 직설적이고 솔직한 첫 읽기입니다 — 판결이 아니라 출발점이에요. 다음 단계에서 프로필을 지으며 당신만의 버전으로 다듬게 됩니다.",
    "intro.moments.title": "각 순간을 하나씩 살펴보세요",
    "intro.moments.body":
      "각 순간마다 AI가 무엇을 포착했는지 읽고, 어떻게 읽을지 알려주세요: 맞으면 확인(Accept), 보이지 않은 의도를 더하려면 수정(Revise), 빗나갔으면 거부(Reject). 이것이 당신의 프로필을 만듭니다.",
    "intro.portrait.title": "당신이 짓고 있는 프로필",
    "intro.portrait.body":
      "이것은 당신이 확인하거나 수정한 순간들만으로 조립됩니다 — 모든 줄이 그 근거로 연결됩니다. 몇 개의 순간을 다듬은 뒤 'Recompose'를 눌러 당신의 언어로 다시 만드세요.",
    "intro.experiment.title": "다음에 해볼 한 문장을 고르세요",
    "intro.experiment.body":
      "다음 미팅에서 실제로 말할 수 있는 구체적인 한 문장을 고르세요. 거창한 결심보다 작고 구체적인 게 낫습니다 — 마지막 단계에서 그게 실제로 나왔는지 확인합니다.",
    "intro.followup.title": "그 문장이 나왔나요?",
    "intro.followup.body":
      "다음 미팅 후 그 기록을 여기에 붙여넣으세요. MeetingMirror가 당신이 약속한 문장을 찾아 무엇이 달라졌는지 보여줍니다 — 작은 변화가 실제로 일어났는지 루프를 닫습니다.",
    "intro.stepOf": "6단계 중 {n}단계",

    "mirror.eyebrow": "솔직한 읽기 · 판결이 아니라 출발점",
    "mirror.for": "{name} 님에 대하여",
    "mirror.dominantMoves": "두드러진 행동",
    "mirror.build": "내 프로필 짓기 →",
    "advice.easyToWorkWith": "같이 일하기 쉬운가?",
    "advice.listening": "경청",
    "advice.communicationStyle": "커뮤니케이션 스타일",
    "advice.impactOnOthers": "타인에게 주는 영향",
    "advice.leadershipSignal": "리더십 신호",
    "advice.strongestAsset": "가장 큰 강점",
    "advice.biggestRisk": "가장 큰 위험",
    "advice.oneThingToTry": "시도할 한 가지",

    "team.title": "근거 패턴",
    "team.strength": "강점",
    "team.risk": "위험",
    "team.experiment": "실험",

    "moments.tag": "M2 · 순간 추출",
    "moments.moment": "순간 {n}",
    "progress.interpreted": "{n}개 중 {x}개 해석함",
    "progress.allDone": "모두 완료 ✓",
    "progress.next": "다음 순간 →",

    "card.title": "순간 카드",
    "card.stance": "입장",
    "card.notSet": "미설정",
    "stance.accepted": "확인",
    "stance.revised": "수정",
    "stance.rejected": "거부",

    "dynamics.summary": "이면 신호",
    "dynamics.optional": "선택 · 내부 신호",
    "dynamics.explain":
      "MeetingMirror가 이 순간에 사용한 내부 신호입니다. 무시해도 됩니다 — 당신이 할 일을 바꾸지 않아요.",
    "dynamics.moves": "집중 대상의 행동",
    "dynamics.conflict": "갈등 순간",
    "dynamics.assertive": "자기주장",
    "dynamics.cooperative": "협력",
    "dynamics.pattern": "패턴",
    "dynamics.confidence": "확신도",

    "block.excerpt": "기록 발췌",
    "block.observation": "관찰",
    "block.impact": "팀에 미칠 수 있는 영향",

    "reflect.tag": "M3 · 해석",
    "reflect.title": "이 순간을 해석하기",
    "reflect.desc":
      "위 관찰은 기록상의 증거일 뿐입니다. 어떻게 읽을지 알려주세요: 확인하거나, 당신의 의도로 수정하거나, 거부하세요.",
    "reflect.addContext": "빠진 맥락 더하기 (기록이 보여줄 수 없는 의도)",
    "reflect.contextPlaceholder": "예: 이 리스크는 지난 미팅에서 이미 논의했었다.",
    "reflect.save": "내 해석 저장",
    "reflect.saving": "저장 중…",
    "reflect.savedNote": "저장됨. 준비되면 프로필을 다시 구성하세요.",

    "portrait.tag": "M4 · 자화상",
    "portrait.title": "구성된 자화상",
    "portrait.desc":
      "모든 항목이 한 순간으로 연결됩니다. 순간 단계에서 해석을 수정한 뒤 다시 구성하세요.",
    "portrait.strengths": "강점",
    "portrait.pressures": "타인에게 주는 압박",
    "portrait.blindSpots": "사각지대",
    "portrait.openQuestions": "곱씹어볼 질문",
    "portrait.recompose": "내 해석으로 다시 구성 ({n}개 반영)",
    "portrait.recomposing": "다시 구성 중...",
    "portrait.needTwo": "다시 구성을 열려면 최소 두 순간을 해석하세요.",

    "exp.tag": "M5 · 실험",
    "exp.title": "시도할 한 문장 고르기",
    "exp.desc":
      "좋은 실험은 다음 미팅에서 그대로 말할 수 있는 한 문장이며, 그것을 촉발한 순간과 연결됩니다.",
    "exp.tied": "현재 순간과 연결됨",
    "exp.other": "다른 실험",
    "exp.experiments": "실험",
    "exp.clear": "선택한 실험 지우기",
    "exp.basedOn": "근거",
    "exp.expectedShift": "기대 변화",

    "follow.tag": "M6 · 추적",
    "follow.title": "그 문장이 나왔나요?",
    "follow.desc":
      "이후 기록을 붙여넣으세요. MeetingMirror가 당신이 약속한 실험 문장을 찾아 변화를 보고합니다.",
    "follow.committed": "약속한 실험",
    "follow.pickFirst": "추적을 켜려면 실험 단계에서 한 문장을 고르세요.",
    "follow.placeholder": "[22:16] 수환: 정하기 전에 blocker인지 30초만 확인해볼까요?",
    "follow.check": "추적 확인",
    "follow.checking": "확인 중…",
    "follow.result": "추적 결과",
    "follow.resultPlaceholder": "이후 기록을 확인하면 결과가 여기 나타납니다.",
    "follow.appeared": "나타남",
    "follow.notDetected": "감지 안 됨",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];
