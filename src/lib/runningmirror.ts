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

/** One transcript moment cited as evidence (verbatim-ish, with its timestamp if present). */
export type EvidenceMoment = {
  timestamp: string; // e.g. "27:15" or "" if none
  quote: string; // short quote or close paraphrase, grounded in the transcript
};

/**
 * The Post-Read Card — the core artifact produced after each meeting.
 * pattern → evidence → tradeoff → one thing to watch. No scores, no dashboard.
 */
export type PostRead = {
  meetingType: MeetingType; // model's classification of this meeting
  pattern: string; // the ONE recurring way the user shows up, blunt plain language
  evidence: EvidenceMoment[]; // 2-3 grounded moments
  tradeoff: string; // the function AND the cost — never a bare deficit
  oneThing: string; // one concrete behavior to watch next meeting
  confidence: "low" | "medium" | "high"; // honesty about thin transcripts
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
  primedIntention?: IntentionKey | string; // what the user chose to watch going in
  truthCheck?: TruthCheck;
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
  required: ["meetingType", "pattern", "evidence", "tradeoff", "oneThing", "confidence"],
  properties: {
    meetingType: {
      type: "string",
      enum: MEETING_TYPES,
      description: "Your best classification of this meeting's type.",
    },
    pattern: {
      type: "string",
      description:
        "The ONE clearest recurring way the focus person shows up with others in this meeting. Blunt, plain, specific. Not a compliment, not a scolding.",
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
      description: "2-3 exact transcript moments grounding the pattern.",
    },
    tradeoff: {
      type: "string",
      description:
        "The function this pattern serves AND the cost it carries. Frame as a trade-off of a working style, never a character flaw.",
    },
    oneThing: {
      type: "string",
      description: "One concrete, situational behavior to watch or try in the next meeting.",
    },
    confidence: {
      type: "string",
      enum: ["low", "medium", "high"],
      description: "How confident you are given only this transcript. Use 'low' if it is too thin to tell.",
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
): PostRead {
  const name = focusSpeaker.trim() || (lang === "ko" ? "집중 화자" : "the focus speaker");
  const evidence = evidenceFromTranscript(transcript, name);

  if (lang === "ko") {
    return {
      meetingType: "decision",
      pattern: `${name}님은 논의가 퍼질 때 빠르게 결론 쪽으로 당기는 방식으로 보입니다.`,
      evidence,
      tradeoff:
        "이 방식은 회의가 멈추지 않게 하고 다음 행동을 분명하게 만드는 장점이 있지만, 다른 사람이 아직 덜 정리된 우려나 대안을 꺼낼 시간을 줄일 수 있습니다.",
      oneThing:
        "다음 결정 순간에는 본인 의견을 말한 뒤 바로 정리하지 말고, '여기서 빠진 반대 의견이 있나요?'를 한 번 묻고 3초 기다려보세요.",
      confidence: "medium",
      usedMock: true,
      modelUsed: "mock",
    };
  }

  return {
    meetingType: "decision",
    pattern: `${name} tends to pull the room toward closure when the discussion starts to spread out.`,
    evidence,
    tradeoff:
      "That helps the meeting keep momentum and turns ambiguity into next steps, but it can also narrow the window for half-formed concerns or alternatives from other people.",
    oneThing:
      "In the next decision moment, state your view, then ask, 'What objection have we not made room for yet?' and wait three seconds before closing it down.",
    confidence: "medium",
    usedMock: true,
    modelUsed: "mock",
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
