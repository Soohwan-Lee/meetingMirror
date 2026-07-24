// Running Mirror — shared domain layer.
// A longitudinal, honest-mirror self-reflection tool: reads your meeting transcripts
// over time and names the ONE recurring way you show up with people, across meeting
// types, as a trade-off (function + cost) grounded in transcript evidence.

export type Lang = "en" | "ko";

/** Meeting types the user tags each meeting with. Cross-type contrast is the core insight. */
export const MEETING_TYPES = [
  "one_on_one",
  "team_sync",
  "decision",
  "brainstorm",
  "status",
  "client",
  "other",
] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

/** The small set of pre-meeting intentions the user can prime. Concrete + situational. */
export const INTENTIONS = [
  "ask_before_asserting",
  "leave_space_after_i_speak",
  "name_the_tradeoff",
  "invite_one_quieter_person",
  "make_my_point_shorter",
  "clarify_the_decision",
] as const;
export type IntentionKey = (typeof INTENTIONS)[number];

export type TruthCheck = "true" | "partly" | "off";

/** The three honesty intensities of the post-read. Same claim + same evidence; only directness changes. */
export const HONESTY_LEVELS = ["gentle", "honest", "unflinching"] as const;
export type HonestyLevel = (typeof HONESTY_LEVELS)[number];

/** The intensities the read may open at. Never "gentle" — gentle is only reachable by dialing down. */
export const ENTRY_LEVELS = ["honest", "unflinching"] as const;
export type EntryLevel = (typeof ENTRY_LEVELS)[number];

/**
 * Research log for the honesty dial.
 *
 * `initialShown` is the intensity the read opened at, decided once when the card is first
 * seen and never rewritten. `adjustments` holds ONLY genuine user dial changes — the opening
 * level is not an adjustment, so `adjustments.length` is directly the number of times the
 * user moved the dial, and `adjustments[0]` is a real action rather than a synthetic seed.
 */
export type DialLog = {
  initialShown: EntryLevel;
  adjustments: Array<{ to: HonestyLevel; at: string /* ISO timestamp */ }>;
};

/** One transcript moment cited as evidence (verbatim-ish, with its timestamp if present). */
export type EvidenceMoment = {
  timestamp: string; // e.g. "27:15" or "" if none
  quote: string; // short quote or close paraphrase, grounded in the transcript
};

/**
 * The Post-Read Card — the core artifact produced after each meeting.
 *
 * The SAME observation is delivered at three honesty intensities (the honesty dial).
 * `claim` (level-neutral) and `evidence` are identical across all three; only the
 * directness of the gentle/honest/unflinching prose bodies differs. Each prose body
 * weaves the function AND the cost together (no separate tradeoff field). No scores,
 * no dashboard, no personality labels.
 */
/**
 * The follow-through check that closes the loop.
 *
 * When the user primed an intention BEFORE this meeting (`carriedIntention` on the record),
 * the read also judges whether they actually did that behavior in THIS transcript — with one
 * supporting or contradicting quote. This is what turns a one-off diagnosis into practice with
 * feedback. `null`/absent when the meeting carried no intention.
 */
export type IntentionCheck = {
  intention: IntentionKey | string; // the intention the user was carrying into this meeting
  didIt: "yes" | "partly" | "no"; // whether the transcript shows them doing it
  note: string; // one plain sentence, grounded in a quote, on how it went
};

export type PostRead = {
  meetingType: MeetingType; // model's classification of this meeting
  claim: string; // the level-neutral one-sentence observation (identical across levels)
  gentle: string; // softened, hedged, warm — still states the same uncomfortable cost
  honest: string; // direct, plain, brutally honest but never shaming (the default)
  unflinching: string; // honest + names the dismissal, then holds the evidence up against it
  evidence: EvidenceMoment[]; // 2-3 grounded moments, identical across levels
  oneThing: string; // one concrete NEXT-MEETING action, phrased as a self-instruction
  confidence: "low" | "medium" | "high"; // honesty about thin transcripts
  intentionCheck: IntentionCheck | null; // follow-through on a primed intention (null when none was carried)
  usedMock: boolean;
  modelUsed: string;
};

/** A single meeting the user has imported. */
export type MeetingRecord = {
  id: string;
  title: string;
  date: string; // ISO date string, stamped client-side
  type: MeetingType;
  source: string; // "manual" | "zoom" | "otter" | ...
  focusSpeaker: string; // which speaker label is "me"
  transcript: string;
  postRead?: PostRead;
  carriedIntention?: IntentionKey | string; // intention primed BEFORE this meeting (stamped at add time)
  primedIntention?: IntentionKey | string; // what the user chose to watch going in (picked from the read)
  truthCheck?: TruthCheck;
  dialLog?: DialLog; // research log of honesty-dial usage
  flinchResponse?: string; // the user's line when they hit the flinch guard (truthCheck "off")
};

/**
 * The accumulated cross-meeting narrative (Running Mirror view).
 * Narrative, not charts: what repeats, where it changes by type, what to try.
 */
export type RunningMirror = {
  whatRepeats: string; // the stable pattern across meetings
  whereItChanges: string; // meeting-type contrast
  whatShifted: string; // change when the user tried an intention (or "" if none yet)
  nextToTest: string; // one next thing
  meetingsConsidered: number;
  usedMock: boolean;
  modelUsed: string;
};

/** Strict JSON Schema for the Post-Read Card (OpenAI Responses structured output). */
export const postReadJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "meetingType",
    "claim",
    "gentle",
    "honest",
    "unflinching",
    "evidence",
    "oneThing",
    "confidence",
    "intentionCheck",
  ],
  properties: {
    meetingType: {
      type: "string",
      enum: MEETING_TYPES,
      description: "Your best classification of this meeting's type.",
    },
    claim: {
      type: "string",
      description:
        "The level-neutral one-sentence observation — the single most identity-threatening thing about how the focus person showed up, framed as a trade-off (function AND cost). This exact claim must hold across all three intensities.",
    },
    gentle: {
      type: "string",
      description:
        "The SAME observation, softened and warm — but it MUST still state the same uncomfortable cost. Cushion the delivery, never drop the painful content. Quote the person's words inside 「」 or \"\" without splicing raw [mm:ss] timestamps into sentences.",
    },
    honest: {
      type: "string",
      description:
        "The SAME observation, direct and plain — brutally honest but never shaming. Quote the person's words inside 「」 or \"\" without splicing raw [mm:ss] timestamps into sentences.",
    },
    unflinching: {
      type: "string",
      description:
        "The SAME observation, honest PLUS naming what the person will tell themselves to dismiss it, then holding the evidence up against that dismissal. Quote the person's words inside 「」 or \"\" without splicing raw [mm:ss] timestamps into sentences.",
    },
    evidence: {
      type: "array",
      minItems: 2,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["timestamp", "quote"],
        properties: {
          timestamp: { type: "string", description: "Timestamp of the moment, e.g. '27:15'. Empty string if none." },
          quote: {
            type: "string",
            description: "Short quote or close paraphrase from the transcript. Must be grounded — never invented.",
          },
        },
      },
      description: "2-3 exact transcript moments grounding the claim. Identical across all three intensities.",
    },
    oneThing: {
      type: "string",
      description:
        "ONE concrete, observable ACTION the person can try in the NEXT meeting, phrased as an instruction to themselves. NOT a restatement of the diagnosis — it must describe a doable behavior, not repeat what they did wrong.",
    },
    confidence: {
      type: "string",
      enum: ["low", "medium", "high"],
      description: "How confident you are given only this transcript. Use 'low' if it is too thin to tell.",
    },
    intentionCheck: {
      type: ["object", "null"],
      additionalProperties: false,
      required: ["intention", "didIt", "note"],
      properties: {
        intention: {
          type: "string",
          description: "The exact intention label the user was carrying into this meeting, echoed back.",
        },
        didIt: {
          type: "string",
          enum: ["yes", "partly", "no"],
          description: "Did the focus person actually do this behavior in THIS transcript? Judge only from evidence.",
        },
        note: {
          type: "string",
          description:
            "One plain sentence, grounded in a specific quote, on how the attempt went — honest, not congratulatory.",
        },
      },
      description:
        "Follow-through on the intention the user primed BEFORE this meeting. Return null ONLY if no intention was provided in the prompt.",
    },
  },
} as const;

/** Strict JSON Schema for the accumulated Running Mirror narrative. */
export const runningMirrorJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["whatRepeats", "whereItChanges", "whatShifted", "nextToTest"],
  properties: {
    whatRepeats: {
      type: "string",
      description: "The user's most stable pattern across the meetings, in plain language.",
    },
    whereItChanges: {
      type: "string",
      description: "How the pattern differs by meeting type (e.g. dominant in decision meetings, quieter in brainstorms).",
    },
    whatShifted: {
      type: "string",
      description:
        "What changed when the user tried their chosen intention across meetings. Empty string if there isn't enough signal yet.",
    },
    nextToTest: {
      type: "string",
      description: "One concrete next thing worth trying — not a checklist.",
    },
  },
} as const;

export function stamp<T extends { usedMock?: boolean; modelUsed?: string }>(
  result: T,
  modelUsed: string,
  usedMock: boolean,
): T & { usedMock: boolean; modelUsed: string } {
  return { ...result, modelUsed, usedMock };
}

function extractTimestamp(line: string): string {
  const match = line.match(/(?:^|\[|\()(\d{1,2}:\d{2}(?::\d{2})?)(?:\]|\)|\s|$)/);
  return match?.[1] ?? "";
}

function cleanEvidenceLine(line: string): string {
  return line.replace(/^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?/, "").trim();
}

function evidenceFromTranscript(transcript: string, focusSpeaker: string): EvidenceMoment[] {
  const speaker = focusSpeaker.trim().toLowerCase();
  const lines = transcript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const speakerLines = lines.filter((line) => line.toLowerCase().includes(speaker)).slice(0, 3);
  const fallbackLines = lines.slice(0, Math.max(2, Math.min(3, lines.length)));
  const selected = speakerLines.length > 0 ? speakerLines : fallbackLines;

  if (selected.length === 0) {
    return [
      {
        timestamp: "",
        quote: `${focusSpeaker || "Focus speaker"} appears in a transcript that is too thin to quote clearly.`,
      },
      {
        timestamp: "",
        quote: "There is not enough transcript detail to ground a stronger read.",
      },
    ];
  }

  const moments = selected.map((line) => ({
    timestamp: extractTimestamp(line),
    quote: cleanEvidenceLine(line).slice(0, 220),
  }));

  if (moments.length === 1) {
    moments.push({
      timestamp: "",
      quote: "Only one clear focus-speaker moment was available, so this read stays deliberately tentative.",
    });
  }

  return moments;
}

export function createMockPostRead(
  transcript: string,
  focusSpeaker: string,
  lang: Lang = "en",
  carriedIntention?: IntentionKey | string,
): PostRead {
  const name = focusSpeaker.trim() || (lang === "ko" ? "집중 화자" : "the focus speaker");
  const evidence = evidenceFromTranscript(transcript, name);
  const intentionCheck = mockIntentionCheck(carriedIntention, evidence, lang);

  if (lang === "ko") {
    return {
      meetingType: "decision",
      claim: `${name}님은 논의가 퍼질 때 방을 빠르게 결론 쪽으로 당겨, 아직 덜 정리된 우려가 말해지기 전에 문을 닫습니다.`,
      gentle:
        "논의가 넓어질 때 결론과 다음 행동으로 빠르게 정리하는 힘이 있어요. 그 덕에 회의가 멈추지 않고요. 다만 그렇게 정리가 빨라지는 순간에, 아직 말로 다 꺼내지 못한 우려가 조용히 접힐 수 있다는 점도 함께 봐두면 좋겠어요.",
      honest:
        "논의가 퍼지기 시작하면 결론 쪽으로 방을 빠르게 당깁니다. 회의는 멈추지 않고 다음 행동은 분명해집니다. 대신 아직 덜 정리된 우려는 말해지기 전에 닫힙니다 — 추진력을 얻는 그 순간이 곧 다른 사람의 생각이 잘리는 순간이기도 합니다.",
      unflinching:
        "아마 「효율적으로 회의를 이끈 것뿐」이라고 스스로 말할 겁니다. 하지만 증거를 보면, 결론을 당길 때마다 아직 반쯤 형태만 잡힌 우려가 테이블에 오르기도 전에 닫혔습니다. 그건 효율이 아니라, 반대가 자랄 시간을 당신이 매번 먼저 끝냈다는 뜻입니다.",
      evidence,
      oneThing:
        "다음에 누가 리스크를 꺼내면, 정리로 넘어가기 전에 '지금 안 하면 뭐가 최악이죠?'를 한 번 묻고 3초 기다립니다.",
      confidence: "medium",
      intentionCheck,
      usedMock: true,
      modelUsed: "mock",
    };
  }

  return {
    meetingType: "decision",
    claim: `${name} pulls the room toward closure when the discussion spreads out, closing the door before half-formed concerns get said.`,
    gentle:
      "You have a real knack for turning a widening discussion into a clear next step, which keeps meetings from stalling. It might be worth noticing, though, that in those same moments of tidy closure, a concern someone hadn't quite finished forming can quietly get folded away before it's fully out.",
    honest:
      "When the discussion starts to spread, you pull the room toward closure fast. The meeting keeps momentum and the next steps get clear. The cost is that half-formed concerns get shut before they're said — the moment you gain traction is the same moment someone else's thought gets cut off.",
    unflinching:
      "You'll probably tell yourself you were just \"keeping the meeting on track.\" But look at the evidence: each time you moved to close, a concern that was only half-formed got shut out before it hit the table. That isn't efficiency — it means you ended the time for dissent to grow, every time, before anyone else could.",
    evidence,
    oneThing:
      "Next time someone raises a risk, before you move to wrap up, ask \"what's the worst case if we don't do this?\" once and wait three seconds.",
    confidence: "medium",
    intentionCheck,
    usedMock: true,
    modelUsed: "mock",
  };
}

/**
 * A deterministic follow-through check for the mock read. Only produced when the meeting
 * carried an intention; otherwise null, matching the model's contract.
 */
function mockIntentionCheck(
  carriedIntention: IntentionKey | string | undefined,
  evidence: EvidenceMoment[],
  lang: Lang,
): IntentionCheck | null {
  if (!carriedIntention) {
    return null;
  }

  // Ground the note in an actual transcript quote so even the deterministic mock points at
  // something real rather than a generic sentence.
  const quote = evidence.find((moment) => moment.quote.trim())?.quote.trim() ?? "";

  if (lang === "ko") {
    return {
      intention: carriedIntention,
      didIt: "partly",
      note: quote
        ? `「${quote}」 같은 순간에는 정한 대로 했지만, 논의가 급해지자 예전 방식이 한 번 돌아옵니다.`
        : "초반에는 정한 대로 했지만, 논의가 급해지자 예전 방식이 한 번 돌아옵니다.",
    };
  }

  return {
    intention: carriedIntention,
    didIt: "partly",
    note: quote
      ? `Around "${quote}" you held to it, but when the pace picked up the old habit slipped back once.`
      : "You held to it early, but when the pace picked up the old habit slipped back once.",
  };
}

export function createMockRunningMirror(
  postReads: PostRead[],
  lang: Lang = "en",
): RunningMirror {
  const meetingsConsidered = postReads.length;

  if (lang === "ko") {
    return {
      whatRepeats:
        meetingsConsidered === 0
          ? "아직 누적해서 볼 회의가 없습니다."
          : "여러 회의에서 반복되는 모습은 논의가 흩어질 때 결론과 다음 행동으로 빠르게 압축하려는 경향입니다.",
      whereItChanges:
        "결정 회의에서는 이 경향이 추진력으로 보이고, 브레인스토밍이나 1:1에서는 상대가 덜 완성된 생각을 꺼내기 전에 흐름이 정리될 수 있습니다.",
      whatShifted:
        meetingsConsidered < 2
          ? ""
          : "의도를 미리 세운 회의에서는 질문을 한 번 더 두는 신호가 보이지만, 아직 안정적인 변화라고 말하기에는 근거가 적습니다.",
      nextToTest:
        "다음 회의에서는 결론을 제안하기 직전에 반대 의견을 하나 초대하고, 그 답을 들은 뒤에만 정리해보세요.",
      meetingsConsidered,
      usedMock: true,
      modelUsed: "mock",
    };
  }

  return {
    whatRepeats:
      meetingsConsidered === 0
        ? "There are not enough meetings yet to name a recurring pattern."
        : "Across the available meetings, the recurring pattern is a move toward closure when the conversation starts to widen.",
    whereItChanges:
      "In decision meetings, that reads as useful momentum. In brainstorms or one-on-ones, the same move can compress the space before others have finished shaping their concerns.",
    whatShifted:
      meetingsConsidered < 2
        ? ""
        : "When an intention was primed, there are early signs of leaving more room for a question, but there is not enough signal yet to call it a stable shift.",
    nextToTest:
      "Before proposing the wrap-up, invite one missing objection and only summarize after someone has had a real chance to answer.",
    meetingsConsidered,
    usedMock: true,
    modelUsed: "mock",
  };
}
