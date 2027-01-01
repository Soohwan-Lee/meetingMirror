import { NextResponse } from "next/server";
import {
  buildDynamicProbeFallback,
  computeProbeInputHash,
  containsProbeTextLeak,
  PROBE_VERSION,
  type DynamicProbeResponse,
  type DynamicProbeRow,
} from "@/lib/personal";
import {
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  parseActualMinutesLines,
} from "@/lib/ledger";
import { parseTranscript, type TranscriptTurn } from "@/lib/transcript";

const OPENAI_MODEL = "gpt-5.4-mini";

type Lang = "ko" | "en";

type ProbeRequestBody = {
  transcript?: string;
  actualMinutes?: string;
  focusPerson?: string;
  lang?: Lang;
  presetId?: string;
};

const dynamicProbeJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["rows"],
  properties: {
    rows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "rowId",
          "topicTitle",
          "recordedLine",
          "sourceKind",
          "missingCondition",
          "probePrompt",
          "proceedLabel",
          "gateLabel",
          "clarifyLabel",
          "outOfScopeLabel",
          "requiredStanceAfterFix",
          "missedMomentTurnId",
          "missedMomentQuote",
          "missedMomentTimestamp",
          "microHabitCue",
          "microHabitPhrase",
        ],
        properties: {
          rowId: { type: "string" },
          topicTitle: { type: "string" },
          recordedLine: { type: "string" },
          sourceKind: {
            type: "string",
            enum: ["actual-minutes", "draft-extracted"],
          },
          missingCondition: { type: "string" },
          probePrompt: { type: "string" },
          proceedLabel: { type: "string" },
          gateLabel: { type: "string" },
          clarifyLabel: { type: "string" },
          outOfScopeLabel: { type: "string" },
          requiredStanceAfterFix: {
            type: "string",
            enum: ["gate", "proceed", "any"],
          },
          missedMomentTurnId: {
            anyOf: [{ type: "string" }, { type: "null" }],
          },
          missedMomentQuote: { type: "string" },
          missedMomentTimestamp: { type: "string" },
          microHabitCue: { type: "string" },
          microHabitPhrase: { type: "string" },
        },
      },
    },
  },
} as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | ProbeRequestBody
    | null;

  const transcript = body?.transcript ?? "";
  const actualMinutes = body?.actualMinutes ?? "";
  const focusPerson = body?.focusPerson?.trim() ?? "";
  const lang: Lang = body?.lang === "en" ? "en" : "ko";
  const presetId = body?.presetId?.trim();

  if (!transcript.trim() && !actualMinutes.trim()) {
    return NextResponse.json(
      { error: "Transcript or meeting notes are required" },
      { status: 400 },
    );
  }

  const inputHash = computeProbeInputHash(transcript, actualMinutes, lang);
  const parsed = parseTranscript(transcript);
  const fallback = buildDynamicProbeFallback({
    transcript,
    actualMinutes,
    focusPerson,
    lang,
    presetId,
  });

  if (!process.env.OPENAI_API_KEY || parsed.turns.length === 0) {
    return NextResponse.json(fallback);
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        input: [
          {
            role: "system",
            content: [{ type: "input_text", text: systemPrompt(lang) }],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: userPrompt({
                  turns: parsed.turns,
                  actualMinutes,
                  focusPerson,
                  fallbackRows: fallback.rows,
                }),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "meetingmirror_dynamic_probe",
            strict: true,
            schema: dynamicProbeJsonSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      return NextResponse.json(fallback);
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);
    if (!outputText) {
      return NextResponse.json(fallback);
    }

    const raw = JSON.parse(outputText) as { rows?: DynamicProbeRow[] };
    if (!Array.isArray(raw.rows) || raw.rows.length === 0) {
      return NextResponse.json(fallback);
    }

    const actualMinutesLines = parseActualMinutesLines(actualMinutes);
    const normalizedMinutesLines = actualMinutesLines.map((line) =>
      normalizeWhitespace(line).toLowerCase(),
    );
    const turnsById = new Map(parsed.turns.map((t) => [t.id, t]));
    const allSpeakers = parsed.speakers.map((s) => s.name);
    const allAliasMap = buildLockedSpeakerAliasMap(allSpeakers, lang);
    const nonFocusSpeakers = allSpeakers.filter(
      (s) => s.trim().toLowerCase() !== focusPerson.toLowerCase(),
    );
    const nonFocusAliasMap = buildLockedSpeakerAliasMap(nonFocusSpeakers, lang);

    const groundedRows: DynamicProbeRow[] = raw.rows
      .slice(0, Math.max(fallback.rows.length, 4))
      .map((candidate, idx) => {
        const trimmedCandidateId = candidate.rowId?.trim() ?? "";
        const fbRow =
          fallback.rows.find((row) => row.rowId === trimmedCandidateId) ??
          fallback.rows[idx];
        const rowId = /^decision-\d+$/.test(trimmedCandidateId)
          ? trimmedCandidateId
          : fbRow?.rowId ?? `decision-${idx + 1}`;
        const rowSourceKind: DynamicProbeRow["sourceKind"] =
          fbRow?.sourceKind ??
          (actualMinutesLines.length > 0 ? "actual-minutes" : "draft-extracted");

        const sanitizeAll = (text: string) =>
          maskLockedSpeakerNamesInText(text.trim(), allSpeakers, lang, allAliasMap);
        const sanitizeNonFocus = (text: string) =>
          nonFocusSpeakers.length > 0
            ? maskLockedSpeakerNamesInText(
                text.trim(),
                nonFocusSpeakers,
                lang,
                nonFocusAliasMap,
              )
            : text.trim();

        const topicTitle = sanitizeAll(candidate.topicTitle ?? "");
        const candidateRecorded = normalizeWhitespace(
          candidate.recordedLine ?? "",
        );
        const candidateRecordedLower = candidateRecorded.toLowerCase();
        const matchesActualLine =
          rowSourceKind === "actual-minutes" &&
          candidateRecorded.length >= 4 &&
          normalizedMinutesLines.some(
            (ml) =>
              ml.includes(candidateRecordedLower) ||
              candidateRecordedLower.includes(ml),
          );
        const recordedLine =
          rowSourceKind === "actual-minutes"
            ? matchesActualLine
              ? candidateRecorded
              : fbRow?.recordedLine || candidateRecorded
            : candidateRecorded && !containsProbeTextLeak(candidateRecorded)
              ? sanitizeNonFocus(candidateRecorded)
              : fbRow?.recordedLine || "";
        const missingCondition = sanitizeAll(candidate.missingCondition ?? "");
        const probePrompt = sanitizeAll(candidate.probePrompt ?? "");
        const proceedLabel = sanitizeAll(candidate.proceedLabel ?? "");
        const gateLabel = sanitizeAll(candidate.gateLabel ?? "");
        const clarifyLabel = sanitizeAll(candidate.clarifyLabel ?? "");
        const outOfScopeLabel = sanitizeAll(candidate.outOfScopeLabel ?? "");
        const microHabitCue = sanitizeAll(candidate.microHabitCue ?? "");
        const microHabitPhrase = sanitizeAll(candidate.microHabitPhrase ?? "");

        const fieldsToCheck = [
          topicTitle,
          missingCondition,
          probePrompt,
          proceedLabel,
          gateLabel,
          clarifyLabel,
          outOfScopeLabel,
          microHabitCue,
          microHabitPhrase,
        ];

        const hasEmptyRequired = fieldsToCheck.some((field) => field.length === 0);
        const hasLeak = fieldsToCheck.some((field) => containsProbeTextLeak(field));

        if ((hasEmptyRequired || hasLeak) && fbRow) {
          return fbRow;
        }
        if (hasEmptyRequired || hasLeak) {
          return null;
        }

        const groundedMoment = verifyGroundedMoment({
          candidateTurnId: candidate.missedMomentTurnId,
          candidateQuote: candidate.missedMomentQuote ?? "",
          focusPerson,
          turns: parsed.turns,
          turnsById,
          fallbackRow: fbRow,
          sanitizeQuote: sanitizeNonFocus,
        });

        const requiredStanceAfterFix: DynamicProbeRow["requiredStanceAfterFix"] =
          candidate.requiredStanceAfterFix === "proceed" ||
          candidate.requiredStanceAfterFix === "any" ||
          candidate.requiredStanceAfterFix === "gate"
            ? candidate.requiredStanceAfterFix
            : "gate";

        return {
          rowId,
          topicTitle,
          recordedLine: recordedLine || fbRow?.recordedLine || topicTitle,
          sourceKind: rowSourceKind,
          missingCondition,
          probePrompt,
          proceedLabel,
          gateLabel,
          clarifyLabel,
          outOfScopeLabel,
          requiredStanceAfterFix,
          missedMomentTurnId: groundedMoment.turnId,
          missedMomentQuote: groundedMoment.quote,
          missedMomentTimestamp: groundedMoment.timestamp,
          microHabitCue,
          microHabitPhrase,
        };
      })
      .filter((row): row is DynamicProbeRow => Boolean(row));

    if (groundedRows.length === 0) {
      return NextResponse.json(fallback);
    }

    const result: DynamicProbeResponse = {
      source: "openai",
      probeVersion: PROBE_VERSION,
      inputHash,
      rows: groundedRows,
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(fallback);
  }
}

function isSameSpeaker(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  return Boolean(left && right && left === right);
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function clipQuote(text: string, maxLen = 220): string {
  const clean = normalizeWhitespace(text);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

function verifyGroundedMoment(params: {
  candidateTurnId: string | null;
  candidateQuote: string;
  focusPerson: string;
  turns: TranscriptTurn[];
  turnsById: Map<string, TranscriptTurn>;
  fallbackRow?: DynamicProbeRow;
  sanitizeQuote: (text: string) => string;
}): { turnId: string | null; quote: string; timestamp: string } {
  const {
    candidateTurnId,
    candidateQuote,
    focusPerson,
    turns,
    turnsById,
    fallbackRow,
    sanitizeQuote,
  } = params;

  const allowedSpeaker = (turn: TranscriptTurn) =>
    !focusPerson || isSameSpeaker(turn.speaker, focusPerson);

  const normalizedQuote = normalizeWhitespace(candidateQuote);

  // Check explicit turnId first
  if (candidateTurnId) {
    const exactTurn = turnsById.get(candidateTurnId.trim());
    if (exactTurn && allowedSpeaker(exactTurn)) {
      const normalizedTurn = normalizeWhitespace(exactTurn.text);
      const quoteMatches =
        normalizedQuote.length >= 6 &&
        normalizedTurn.toLowerCase().includes(normalizedQuote.toLowerCase());
      return {
        turnId: exactTurn.id,
        quote: sanitizeQuote(clipQuote(quoteMatches ? normalizedQuote : exactTurn.text)),
        timestamp: exactTurn.timestamp,
      };
    }
  }

  // Try exact verbatim substring match against allowed turns (>= 8 chars to avoid trivial nods)
  if (normalizedQuote.length >= 8) {
    const matchTurn = turns.find(
      (t) =>
        allowedSpeaker(t) &&
        normalizeWhitespace(t.text)
          .toLowerCase()
          .includes(normalizedQuote.toLowerCase()),
    );
    if (matchTurn) {
      return {
        turnId: matchTurn.id,
        quote: sanitizeQuote(clipQuote(normalizedQuote)),
        timestamp: matchTurn.timestamp,
      };
    }
  }

  // Discard hallucinated quote/turnId and fall back to verified deterministic turn
  if (fallbackRow?.missedMomentTurnId) {
    const fbTurn = turnsById.get(fallbackRow.missedMomentTurnId);
    if (fbTurn && allowedSpeaker(fbTurn)) {
      return {
        turnId: fbTurn.id,
        quote: sanitizeQuote(clipQuote(fbTurn.text)),
        timestamp: fbTurn.timestamp,
      };
    }
  }

  return { turnId: null, quote: "", timestamp: "" };
}

function systemPrompt(lang: Lang): string {
  const languageBlock =
    lang === "ko"
      ? `
## LANGUAGE
Write EVERY user-facing text field in natural Korean (한국어) using friendly Toss 해요체 (~해요 / ~해 볼까요?). Avoid stiff endings (~함, ~됨, ~습니다). Keep rowId (e.g., "decision-1"), sourceKind, requiredStanceAfterFix, missedMomentTurnId, and missedMomentTimestamp in exact ASCII form.`
      : `
## LANGUAGE
Write EVERY user-facing text field in clear, everyday English present tense. Keep rowId (e.g., "decision-1"), sourceKind, requiredStanceAfterFix, missedMomentTurnId, and missedMomentTimestamp in exact ASCII form.`;

  return `You are MeetingMirror's Conditional Execution Probe Generator.${languageBlock}

## STRICT PRIVACY & QUALITY RULES (NEVER VIOLATE)
1. **Zero names, zero headcounts, zero ratios:** NEVER include speaker names, participant counts, team sizes, or ratios (such as "2 of 3", "2 people", "1 person", "2명", "3인", "만장일치", "단독") in ANY field.
2. **Behavior & notes level only:** NEVER use theory labels (IPA, TKI, FIT, Belbin), personality traits, psychological scores, blame, or shaming words (never say "내 착각", "착각 발견", "delusion", or "blind spot" accusations).
3. **Zero emojis.**
4. **Strict verbatim grounding:** For each row, \`missedMomentTurnId\` MUST be an exact turn ID from the transcript (and spoken by \`focusPerson\` if provided, else null). Copy \`missedMomentQuote\` VERBATIM from that exact turn — never paraphrase, combine turns, or invent quotes. Set \`missedMomentTimestamp\` to that exact turn's timestamp. If no matching turn exists, return \`missedMomentTurnId: null\`, \`missedMomentQuote: ""\`, \`missedMomentTimestamp: ""\`.
5. **Action-order focus:** Each probe asks what the reader would do FIRST when the decision's missing condition is still unsettled: \`proceedLabel\` (act as written), \`gateLabel\` (hold until checked), \`clarifyLabel\` (ask first), \`outOfScopeLabel\` (not my call).
6. **Practical micro-habit:** Give one concrete trigger (\`microHabitCue\`) and one calm, face-saving sentence (\`microHabitPhrase\`) for the next meeting.
7. **Source kind:** Set \`sourceKind\` to "actual-minutes" if actual meeting notes were provided; otherwise "draft-extracted".`;
}

function userPrompt(params: {
  turns: TranscriptTurn[];
  actualMinutes: string;
  focusPerson: string;
  fallbackRows: DynamicProbeRow[];
}): string {
  const { turns, actualMinutes, focusPerson, fallbackRows } = params;
  const transcriptLines = turns
    .slice(0, 80)
    .map((t) => `[${t.id}] [${t.timestamp}] ${t.speaker}: ${t.text}`)
    .join("\n");
  const topicSkeleton = fallbackRows
    .map((r) => `- ${r.rowId}: ${r.topicTitle}`)
    .join("\n");

  return `Focus speaker for missedMomentTurnId (if non-empty, missedMomentTurnId MUST belong ONLY to this speaker): ${focusPerson || "(none specified)"}

Actual meeting notes provided? ${actualMinutes.trim().length > 0 ? "YES (sourceKind = actual-minutes)" : "NO (sourceKind = draft-extracted)"}
${actualMinutes.trim().length > 0 ? `\nActual meeting notes:\n${actualMinutes.trim()}\n` : ""}
Suggested decision slots (use matching rowId values, up to 4 rows):
${topicSkeleton || "- decision-1\n- decision-2\n- decision-3"}

Transcript turns (ground every missedMomentTurnId / missedMomentQuote / missedMomentTimestamp strictly here):
${transcriptLines}`;
}

function extractOutputText(payload: unknown): string {
  if (
    payload &&
    typeof payload === "object" &&
    "output_text" in payload &&
    typeof payload.output_text === "string"
  ) {
    return payload.output_text;
  }

  if (!payload || typeof payload !== "object" || !("output" in payload)) {
    return "";
  }

  const output = payload.output;
  if (!Array.isArray(output)) {
    return "";
  }

  return output
    .flatMap((item) => {
      if (!item || typeof item !== "object" || !("content" in item)) {
        return [];
      }
      const content = item.content;
      if (!Array.isArray(content)) {
        return [];
      }
      return content
        .map((contentItem) => {
          if (
            contentItem &&
            typeof contentItem === "object" &&
            "text" in contentItem &&
            typeof contentItem.text === "string"
          ) {
            return contentItem.text;
          }
          return "";
        })
        .filter(Boolean);
    })
    .join("");
}
