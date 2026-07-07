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
