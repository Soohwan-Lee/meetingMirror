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
    "header.tagline": "See how you came across in a meeting — and shape the read yourself.",
    "header.focus": "Focus",
    "header.prd": "PRD",
    "lang.label": "Language",

    "stepper.locked": "Add a transcript and run it first",
    "stepper.stepOf": "Step {n} of 6",

    "welcome.title": "Welcome — here's the idea in 30 seconds",
    "welcome.subtitle":
      "Paste a meeting transcript, pick one person, and work through how they came across — one evidence-backed moment at a time.",
    "welcome.s1.title": "1. Drop in a transcript",
    "welcome.s1.body":
      "Paste or upload a meeting transcript and choose one person to look at.",
    "welcome.s2.title": "2. Negotiate each moment",
    "welcome.s2.body":
      "For each key moment the AI shows an observation and a reading. You Support it, Reframe it with your own account, or leave it as an open tension.",
    "welcome.s3.title": "3. See your negotiated profile",
    "welcome.s3.body":
      "The profile is built from what you worked through — including the tensions you couldn't resolve. The overall read comes last, not first.",
    "welcome.reassure":
      "You keep the final say on interpretation — but pushing back is accountable. A reading backed by transcript evidence never just silently vanishes.",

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

    "frame.tag": "Start here",
    "frame.setLens": "Set up your read",
    "frame.setLensDesc":
      "Pick the person to focus on and paste a transcript with speaker names (like “Soohwan: …”). Add meeting context if you like — it's optional.",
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

    "intro.mirror.title": "The honest read — now that you've built it",
    "intro.mirror.body":
      "This holistic read comes AFTER you negotiated the moments, so it reflects what you supported, reframed, and left as open tensions — not an AI verdict handed to you up front.",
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

    "mirror.eyebrow": "Honest read · synthesized from what you negotiated",
    "mirror.hint":
      "This read is assembled from the moments you already worked through — it echoes your supported, reframed, and unresolved calls rather than anchoring you before you started.",
    "mirror.for": "For {name}",
    "mirror.dominantMoves": "Dominant moves",
    "mirror.next": "Pick something to try →",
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

    "moments.tag": "Key moments",
    "moments.moment": "Moment {n}",
    "progress.interpreted": "Interpreted {x} of {n} moments",
    "progress.allDone": "all done ✓",
    "progress.next": "Next moment →",

    "card.title": "Moment card",
    "card.stance": "Stance",
    "card.notSet": "not set",
    "stance.supported": "Support",
    "stance.reframed": "Reframe",
    "stance.unresolved": "Leave tension",
    "stance.supportedHint":
      "The reading fits the evidence — confirm it and pick which account matches.",
    "stance.reframedHint":
      "Give a different reading that still accounts for the same transcript evidence.",
    "stance.unresolvedHint":
      "You disagree but can't settle it with the evidence — keep it visible as an open tension instead of deleting it.",
    "tip.stance":
      "Start here → Support the reading, Reframe it with your own account, or Leave it as an open tension. You can push back — but an evidence-backed reading never just vanishes.",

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

    "reflect.tag": "Your call",
    "reflect.title": "Negotiate this reading",
    "reflect.desc":
      "The observation above is transcript evidence. The interpretation is the AI's — and it's contestable. Support it with evidence, Reframe it with your own account, or Leave it as an open tension. What you can't do is make an evidence-backed reading silently disappear.",
    "reflect.hint":
      "This is the heart of MeetingMirror: you keep interpretive authority, but pushing back is accountable. Reframe means give an alternative that fits the same evidence; Leave tension keeps the disagreement visible instead of deleting it.",
    "reflect.addContext": "Your account (intent or context the transcript cannot show)",
    "reflect.contextPlaceholder":
      "Example: We had already discussed this risk in a previous meeting.",
    "reflect.save": "Save my interpretation",
    "reflect.saving": "Saving…",
    "reflect.savedNote": "Saved. Recompose the portrait when ready.",

    "portrait.tag": "Your profile",
    "portrait.title": "The profile you built",
    "portrait.desc":
      "Every bullet links back to a moment. Revise interpretations in the Moments step, then recompose.",
    "portrait.strengths": "Strengths",
    "portrait.pressures": "Pressures on others",
    "portrait.blindSpots": "Blind spots",
    "portrait.tensions": "⚠ Unresolved tensions",
    "portrait.tensionsDesc":
      "Readings you pushed back on but couldn't dissolve with the evidence. They stay here on purpose — nothing evidence-backed silently disappears.",
    "portrait.youNoted": "you noted",
    "portrait.openQuestions": "Questions to sit with",
    "portrait.recompose": "Recompose with my interpretations ({n} touched)",
    "portrait.recomposing": "Recomposing...",
    "portrait.needTwo": "Interpret at least two moments to unlock recompose.",

    "exp.tag": "Try next",
    "exp.title": "Pick one sentence to try",
    "exp.desc":
      "A useful experiment is a literal sentence you can say next meeting, tied to a moment that motivated it.",
    "exp.tied": "Tied to the current moment",
    "exp.other": "Other experiments",
    "exp.experiments": "Experiments",
    "exp.clear": "Clear chosen experiment",
    "exp.basedOn": "based on",
    "exp.expectedShift": "expected shift",

    "follow.tag": "Check back",
    "follow.title": "Did the sentence land?",
    "follow.desc":
      "Paste a later transcript. MeetingMirror looks for your committed experiment sentence and reports the delta.",
    "follow.committed": "Committed experiment",
    "follow.pickFirst": "Pick an experiment in the Experiment step to enable follow-up.",
    "follow.placeholder":
      "[22:16] Ethan: Before we lock this in — Clara, what would you want one more test round to catch?",
    "follow.check": "Check follow-up",
    "follow.checking": "Checking…",
    "follow.result": "Follow-up result",
    "follow.resultPlaceholder": "Result will appear after you check a later transcript.",
    "follow.appeared": "Appeared",
    "follow.notDetected": "Not detected",
  },

  ko: {
    "header.tagline": "회의에서 내가 어떻게 비쳤는지 확인하고, 그 해석을 직접 다듬어보세요.",
    "header.focus": "대상",
    "header.prd": "PRD",
    "lang.label": "언어",

    "stepper.locked": "기록을 넣고 먼저 실행하세요",
    "stepper.stepOf": "6단계 중 {n}단계",

    "welcome.title": "환영합니다 — 30초 요약",
    "welcome.subtitle":
      "회의 기록을 붙여넣고 한 사람을 골라, 그 사람이 어떻게 비쳤는지 증거에 묶인 순간 하나씩 짚어봐요.",
    "welcome.s1.title": "1. 기록 넣기",
    "welcome.s1.body":
      "회의 기록을 붙여넣거나 업로드하고, 살펴볼 한 사람을 고르세요.",
    "welcome.s2.title": "2. 순간마다 협상하기",
    "welcome.s2.body":
      "각 핵심 순간마다 AI가 관찰과 해석을 보여줘요. 지지하거나, 당신의 설명으로 다시 짜거나, 열린 긴장으로 남기세요.",
    "welcome.s3.title": "3. 협상된 프로필 보기",
    "welcome.s3.body":
      "프로필은 당신이 다룬 것으로 만들어져요 — 풀지 못한 긴장까지 포함해서요. 종합 읽기는 처음이 아니라 맨 마지막에 나옵니다.",
    "welcome.reassure":
      "해석의 최종 판단은 당신 몫이에요 — 단, 반박에는 책임이 따릅니다. 기록 증거로 뒷받침되는 해석은 그냥 소리 없이 사라지지 않아요.",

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

    "frame.tag": "여기서 시작",
    "frame.setLens": "읽기 준비하기",
    "frame.setLensDesc":
      "살펴볼 사람을 고르고, 화자 이름이 표시된 기록을 붙여넣으세요(예: “수환: …”). 회의 맥락은 원하면 더해도 되고, 안 해도 됩니다.",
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

    "intro.mirror.title": "솔직한 읽기 — 당신이 지은 뒤에",
    "intro.mirror.body":
      "이 종합 읽기는 순간들을 협상한 *뒤에* 나옵니다. 당신이 지지·재구성하고 열린 긴장으로 남긴 것을 반영하지, 처음부터 AI 판결로 건네지 않아요.",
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

    "mirror.eyebrow": "솔직한 읽기 · 당신이 협상한 결과에서 합성됨",
    "mirror.hint":
      "이 읽기는 당신이 이미 다룬 순간들에서 조립됩니다 — 지지·재구성·미해결 판단을 반영하며, 시작 전에 당신을 앵커링하지 않아요.",
    "mirror.for": "{name} 님에 대하여",
    "mirror.dominantMoves": "두드러진 행동",
    "mirror.next": "시도할 것 고르기 →",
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

    "moments.tag": "핵심 순간",
    "moments.moment": "순간 {n}",
    "progress.interpreted": "{n}개 중 {x}개 해석함",
    "progress.allDone": "모두 완료 ✓",
    "progress.next": "다음 순간 →",

    "card.title": "순간 카드",
    "card.stance": "입장",
    "card.notSet": "미설정",
    "stance.supported": "지지",
    "stance.reframed": "다시 짜기",
    "stance.unresolved": "긴장 남기기",
    "stance.supportedHint":
      "해석이 증거에 맞아요 — 확인하고 어떤 설명이 맞는지 고르세요.",
    "stance.reframedHint":
      "같은 기록 증거를 설명하는 다른 해석을 제시하세요.",
    "stance.unresolvedHint":
      "동의하지 않지만 증거로 매듭짓지 못했다면 — 삭제하지 말고 열린 긴장으로 남겨두세요.",
    "tip.stance":
      "여기서 시작 → 해석을 지지하거나, 당신의 설명으로 다시 짜거나, 열린 긴장으로 남기세요. 반박은 가능하지만, 증거로 뒷받침되는 해석이 그냥 사라지진 않아요.",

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

    "reflect.tag": "당신의 판단",
    "reflect.title": "이 해석을 협상하세요",
    "reflect.desc":
      "위 관찰은 기록상의 증거입니다. 해석은 AI의 것이며 — 이의를 제기할 수 있어요. 증거로 지지하거나, 당신의 설명으로 다시 짜거나, 열린 긴장으로 남기세요. 다만 증거로 뒷받침되는 해석을 소리 없이 사라지게 할 수는 없어요.",
    "reflect.hint":
      "여기가 MeetingMirror의 핵심: 해석 권한은 당신에게 있지만, 반박에는 책임이 따릅니다. '다시 짜기'는 같은 증거에 맞는 대안을 내는 것이고, '긴장 남기기'는 이견을 삭제하지 않고 가시화하는 거예요.",
    "reflect.addContext": "당신의 설명 (기록이 보여줄 수 없는 의도·맥락)",
    "reflect.contextPlaceholder": "예: 이 리스크는 지난 미팅에서 이미 논의했었다.",
    "reflect.save": "내 해석 저장",
    "reflect.saving": "저장 중…",
    "reflect.savedNote": "저장됨. 준비되면 프로필을 다시 구성하세요.",

    "portrait.tag": "내 프로필",
    "portrait.title": "당신이 만든 프로필",
    "portrait.desc":
      "모든 항목이 한 순간으로 연결됩니다. 순간 단계에서 해석을 수정한 뒤 다시 구성하세요.",
    "portrait.strengths": "강점",
    "portrait.pressures": "타인에게 주는 압박",
    "portrait.blindSpots": "사각지대",
    "portrait.tensions": "⚠ 미해결 긴장",
    "portrait.tensionsDesc":
      "당신이 반박했지만 증거로 풀지 못한 해석들입니다. 일부러 여기 남겨둡니다 — 증거로 뒷받침되는 건 소리 없이 사라지지 않아요.",
    "portrait.youNoted": "당신의 메모",
    "portrait.openQuestions": "곱씹어볼 질문",
    "portrait.recompose": "내 해석으로 다시 구성 ({n}개 반영)",
    "portrait.recomposing": "다시 구성 중...",
    "portrait.needTwo": "다시 구성을 열려면 최소 두 순간을 해석하세요.",

    "exp.tag": "다음 시도",
    "exp.title": "시도할 한 문장 고르기",
    "exp.desc":
      "좋은 실험은 다음 미팅에서 그대로 말할 수 있는 한 문장이며, 그것을 촉발한 순간과 연결됩니다.",
    "exp.tied": "현재 순간과 연결됨",
    "exp.other": "다른 실험",
    "exp.experiments": "실험",
    "exp.clear": "선택한 실험 지우기",
    "exp.basedOn": "근거",
    "exp.expectedShift": "기대 변화",

    "follow.tag": "되돌아보기",
    "follow.title": "그 문장이 나왔나요?",
    "follow.desc":
      "이후 기록을 붙여넣으세요. MeetingMirror가 당신이 약속한 실험 문장을 찾아 변화를 보고합니다.",
    "follow.committed": "약속한 실험",
    "follow.pickFirst": "추적을 켜려면 실험 단계에서 한 문장을 고르세요.",
    "follow.placeholder":
      "[22:16] 도현: 확정하기 전에 — 서연 님, 테스트 한 번 더 하면 뭘 잡고 싶어요?",
    "follow.check": "추적 확인",
    "follow.checking": "확인 중…",
    "follow.result": "추적 결과",
    "follow.resultPlaceholder": "이후 기록을 확인하면 결과가 여기 나타납니다.",
    "follow.appeared": "나타남",
    "follow.notDetected": "감지 안 됨",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];
