import type { TranscriptTurn } from "./transcript";

export type TranscriptFormat =
  | "standard"
  | "zoom-vtt"
  | "teams-vtt"
  | "srt"
  | "clova"
  | "unknown";

export type CadencePhase = {
  id: string;
  code: string;
  index: number;
  startIdx: number;
  endIdx: number;
  startTs: string;
  endTs: string;
};

export type CadenceBeat = {
  turnId: string;
  density: number;
  tempo: number;
  isSwitch: boolean;
};

export type SpeakerShare = {
  name: string;
  turnCount: number;
  charCount: number;
  charShare: number;
  turnShare: number;
  quickEntries: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeCadencePhases(turns: TranscriptTurn[]): CadencePhase[] {
  const n = turns.length;
  if (n === 0) return [];
  if (n < 3) {
    return [
      {
        id: "phase-1",
        code: "P01",
        index: 0,
        startIdx: 0,
        endIdx: n - 1,
        startTs: turns[0].timestamp,
        endTs: turns[n - 1].timestamp,
      },
    ];
  }

  const boundarySet = new Set<number>();
  for (let i = 1; i < n; i += 1) {
    const gap = turns[i].gapFromPrevSec;
    if (gap !== null && gap >= 90) {
      boundarySet.add(i);
    }
  }

  if (boundarySet.size <= 1) {
    const fallbackCandidates: Array<{ idx: number; gap: number }> = [];
    for (let i = 1; i < n; i += 1) {
      if (boundarySet.has(i)) continue;
      const gap = turns[i].gapFromPrevSec;
      if (gap !== null && gap >= 30) {
        fallbackCandidates.push({ idx: i, gap });
      }
    }
    fallbackCandidates.sort((a, b) => b.gap - a.gap || a.idx - b.idx);
    for (const candidate of fallbackCandidates) {
      if (boundarySet.size >= 2) break;
      boundarySet.add(candidate.idx);
    }
  }

  if (boundarySet.size === 0 && n >= 9) {
    boundarySet.add(Math.floor(n / 3));
    boundarySet.add(Math.floor((2 * n) / 3));
  }

  const sortedBoundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const ranges: Array<{ startIdx: number; endIdx: number }> = [];
  let cursor = 0;
  for (const boundaryIdx of sortedBoundaries) {
    if (boundaryIdx > cursor && boundaryIdx < n) {
      ranges.push({ startIdx: cursor, endIdx: boundaryIdx - 1 });
      cursor = boundaryIdx;
    }
  }
  ranges.push({ startIdx: cursor, endIdx: n - 1 });

  let mergedShort = true;
  while (mergedShort && ranges.length > 1) {
    mergedShort = false;
    for (let i = 0; i < ranges.length; i += 1) {
      const len = ranges[i].endIdx - ranges[i].startIdx + 1;
      if (len < 3) {
        if (i === 0) {
          ranges[1] = {
            startIdx: ranges[0].startIdx,
            endIdx: ranges[1].endIdx,
          };
          ranges.splice(0, 1);
        } else {
          ranges[i - 1] = {
            startIdx: ranges[i - 1].startIdx,
            endIdx: ranges[i].endIdx,
          };
          ranges.splice(i, 1);
        }
        mergedShort = true;
        break;
      }
    }
  }

  while (ranges.length > 5) {
    let minPhaseIdx = 1;
    let minGap = Number.POSITIVE_INFINITY;
    for (let i = 1; i < ranges.length; i += 1) {
      const gap = turns[ranges[i].startIdx].gapFromPrevSec ?? 0;
      if (gap < minGap) {
        minGap = gap;
        minPhaseIdx = i;
      }
    }
    ranges[minPhaseIdx - 1] = {
      startIdx: ranges[minPhaseIdx - 1].startIdx,
      endIdx: ranges[minPhaseIdx].endIdx,
    };
    ranges.splice(minPhaseIdx, 1);
  }

  return ranges.map((range, idx) => ({
    id: `phase-${idx + 1}`,
    code: `P${String(idx + 1).padStart(2, "0")}`,
    index: idx,
    startIdx: range.startIdx,
    endIdx: range.endIdx,
    startTs: turns[range.startIdx].timestamp,
    endTs: turns[range.endIdx].timestamp,
  }));
}

export function computeCadenceBeats(turns: TranscriptTurn[]): CadenceBeat[] {
  const n = turns.length;
  return turns.map((turn, i) => {
    const isSwitch = i > 0 && turn.speaker !== turns[i - 1].speaker;
    const winStart = Math.max(0, i - 2);
    const winEnd = Math.min(n - 1, i + 2);
    let switchesInWindow = 0;
    for (let k = winStart + 1; k <= winEnd; k += 1) {
      if (turns[k].speaker !== turns[k - 1].speaker) {
        switchesInWindow += 1;
      }
    }
    const density = clamp(switchesInWindow / 4, 0, 1);
    const tempo =
      turn.gapFromPrevSec === null
        ? 0.5
        : clamp(1 - turn.gapFromPrevSec / 30, 0, 1);

    return {
      turnId: turn.id,
      density,
      tempo,
      isSwitch,
    };
  });
}

export function computeSpeakerShares(turns: TranscriptTurn[]): SpeakerShare[] {
  if (turns.length === 0) return [];

  const stats = new Map<
    string,
    { name: string; turnCount: number; charCount: number; quickEntries: number }
  >();
  let totalChars = 0;

  for (let i = 0; i < turns.length; i += 1) {
    const turn = turns[i];
    totalChars += turn.charCount;
    const isQuickEntry =
      i > 0 &&
      turn.speaker !== turns[i - 1].speaker &&
      turn.gapFromPrevSec !== null &&
      turn.gapFromPrevSec <= 5;

    const existing = stats.get(turn.speaker);
    if (existing) {
      existing.turnCount += 1;
      existing.charCount += turn.charCount;
      if (isQuickEntry) existing.quickEntries += 1;
    } else {
      stats.set(turn.speaker, {
        name: turn.speaker,
        turnCount: 1,
        charCount: turn.charCount,
        quickEntries: isQuickEntry ? 1 : 0,
      });
    }
  }

  const totalTurns = turns.length;
  return Array.from(stats.values())
    .map((item) => ({
      name: item.name,
      turnCount: item.turnCount,
      charCount: item.charCount,
      charShare: totalChars > 0 ? item.charCount / totalChars : 0,
      turnShare: totalTurns > 0 ? item.turnCount / totalTurns : 0,
      quickEntries: item.quickEntries,
    }))
    .sort((a, b) => b.turnCount - a.turnCount || b.charCount - a.charCount);
}

const VTT_VOICE_TAG_RE = /<v(?:\.[^>\s]+)?\s+[^>]+>/i;
const VTT_TIMECODE_RE = /\d{1,2}:\d{2}(?::\d{2})?\.\d{3}\s*-->/g;
const SRT_TIMECODE_RE =
  /\d{1,2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2},\d{3}/g;

const CLOVA_HEADER_RE =
  /^(참석자\s*\d+|Speaker\s*\d+|[^\n:]{1,20})\s+(\d{1,2}:\d{2}(?::\d{2})?)$/;

const STANDARD_BRACKETED_RE =
  /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s+([^:\n]{1,40}):\s*(.*)$/;
const STANDARD_BARE_TS_RE =
  /^(\d{1,2}:\d{2}(?::\d{2})?)\s+(?:[-–—]\s*)?([^:\n]{1,40}):\s*(.*)$/;
const STANDARD_SPEAKER_ONLY_RE = /^([^\s:\[\]][^:\n]{0,38}):\s+(.*)$/;

const VTT_CUE_TIMING_LINE_RE =
  /^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\.\d{1,3})?\s*-->\s*(?:\d{1,2}:)?\d{1,2}:\d{2}(?:\.\d{1,3})?(?:\s+.*)?$/;
const SRT_CUE_TIMING_LINE_RE =
  /^\s*(\d{1,2}:\d{2}:\d{2})(?:,\d{1,3})?\s*-->\s*\d{1,2}:\d{2}:\d{2}(?:,\d{1,3})?(?:\s+.*)?$/;

function normalizeLineEndings(raw: string): string {
  return raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function isStandardTimestampedHeader(line: string): boolean {
  return STANDARD_BRACKETED_RE.test(line) || STANDARD_BARE_TS_RE.test(line);
}

function isStandardHeaderLine(line: string): boolean {
  if (isStandardTimestampedHeader(line)) return true;
  const speakerOnly = line.match(STANDARD_SPEAKER_ONLY_RE);
  return Boolean(speakerOnly && !/^https?$/i.test(speakerOnly[1].trim()));
}

export function detectTranscriptFormat(raw: string): TranscriptFormat {
  const clean = normalizeLineEndings(raw);
  const trimmedStart = clean.trimStart();
  const startsWithWebVtt = /^WEBVTT(?:[\s-]|$)/.test(trimmedStart);

  if (startsWithWebVtt && VTT_VOICE_TAG_RE.test(clean)) {
    return "teams-vtt";
  }

  const vttMatches = clean.match(VTT_TIMECODE_RE);
  if (startsWithWebVtt || (vttMatches !== null && vttMatches.length >= 2)) {
    return "zoom-vtt";
  }

  const srtMatches = clean.match(SRT_TIMECODE_RE);
  if (!startsWithWebVtt && srtMatches !== null && srtMatches.length >= 2) {
    return "srt";
  }

  const lines = clean.split("\n");
  const hasStandardTsHeader = lines.some((line) =>
    isStandardTimestampedHeader(line.trim()),
  );
  if (!hasStandardTsHeader) {
    let clovaMatches = 0;
    for (let i = 0; i < lines.length - 1; i += 1) {
      const current = lines[i].trim();
      const next = lines[i + 1].trim();
      if (
        CLOVA_HEADER_RE.test(current) &&
        next.length > 0 &&
        !CLOVA_HEADER_RE.test(next) &&
        !isStandardTimestampedHeader(next)
      ) {
        clovaMatches += 1;
        if (clovaMatches >= 2) {
          return "clova";
        }
      }
    }
  }

  if (lines.some((line) => isStandardHeaderLine(line.trim()))) {
    return "standard";
  }

  return "unknown";
}

function formatNormalizedTimestamp(rawTs: string): string {
  const parts = rawTs
    .trim()
    .split(":")
    .map((part) => Number(part));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) {
    return `[${rawTs.trim()}]`;
  }
  const pad2 = (n: number) => String(n).padStart(2, "0");
  if (parts.length === 3) {
    const [hours, mins, secs] = parts;
    if (hours > 0) {
      return `[${pad2(hours)}:${pad2(mins)}:${pad2(secs)}]`;
    }
    return `[${pad2(mins)}:${pad2(secs)}]`;
  }
  if (parts.length === 2) {
    const [mins, secs] = parts;
    if (mins >= 60) {
      const hours = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `[${pad2(hours)}:${pad2(remMins)}:${pad2(secs)}]`;
    }
    return `[${pad2(mins)}:${pad2(secs)}]`;
  }
  return `[${rawTs.trim()}]`;
}

function sanitizeSpeakerName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\r\n\t]+/g, " ")
    .replace(/:/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Speaker";
  if (cleaned.length > 40) {
    return cleaned.slice(0, 40).trim() || "Speaker";
  }
  return cleaned;
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function cleanCuePayload(
  rawLines: string[],
): { speaker: string; text: string } | null {
  const joined = rawLines
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!joined) return null;

  let speaker: string | null = null;
  let body = joined;

  const voiceMatch = body.match(/<v(?:\.[^>\s]+)?\s+([^>]+)>/i);
  if (voiceMatch) {
    speaker = sanitizeSpeakerName(voiceMatch[1]);
  }

  body = body.replace(
    /<\/?[a-zA-Z][^>]*>|<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>|\{\\[^}]+\}/g,
    "",
  );
  body = decodeBasicHtmlEntities(body).replace(/\s+/g, " ").trim();
  if (!body) return null;

  if (!speaker) {
    const speakerMatch = body.match(/^([^\s:\[\]][^:\n]{0,38}):\s+(.+)$/);
    if (
      speakerMatch &&
      !/^https?$/i.test(speakerMatch[1].trim()) &&
      !/^\d+$/.test(speakerMatch[1].trim())
    ) {
      speaker = sanitizeSpeakerName(speakerMatch[1]);
      body = speakerMatch[2].trim();
    } else {
      speaker = "Speaker";
    }
  }

  if (!body) return null;
  return { speaker, text: body };
}

function normalizeTimedCueLines(
  clean: string,
  fmt: "zoom-vtt" | "teams-vtt" | "srt",
): string[] {
  const lines = clean.split("\n");
  const timingRe =
    fmt === "srt" ? SRT_CUE_TIMING_LINE_RE : VTT_CUE_TIMING_LINE_RE;

  const output: string[] = [];
  let skippingBlock = false;
  let activeTs: string | null = null;
  let activePayload: string[] = [];

  const flushCue = () => {
    if (activeTs !== null) {
      const parsed = cleanCuePayload(activePayload);
      if (parsed) {
        output.push(`${activeTs} ${parsed.speaker}: ${parsed.text}`);
      }
    }
    activeTs = null;
    activePayload = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();

    if (skippingBlock) {
      if (trimmed === "") {
        skippingBlock = false;
        continue;
      }
      if (!timingRe.test(trimmed)) {
        continue;
      }
      skippingBlock = false;
    }

    if (trimmed === "") {
      flushCue();
      continue;
    }

    const timingMatch = trimmed.match(timingRe);
    if (timingMatch) {
      flushCue();
      activeTs = formatNormalizedTimestamp(timingMatch[1]);
      continue;
    }

    if (activeTs === null) {
      if (
        fmt !== "srt" &&
        /^(?:WEBVTT|NOTE|STYLE|REGION)(?:[\s-]|$)/.test(trimmed)
      ) {
        skippingBlock = true;
      }
      continue;
    }

    if (
      /^\d+$/.test(trimmed) &&
      i + 1 < lines.length &&
      timingRe.test(lines[i + 1].trim())
    ) {
      flushCue();
      continue;
    }

    activePayload.push(trimmed);
  }

  flushCue();
  return output;
}

function normalizeClovaLines(clean: string): string[] {
  const lines = clean.split("\n");
  const output: string[] = [];
  let activeTs: string | null = null;
  let activeSpeaker: string | null = null;
  let bodyParts: string[] = [];

  const flushTurn = () => {
    if (activeTs !== null && activeSpeaker !== null && bodyParts.length > 0) {
      const text = bodyParts.join(" ").replace(/\s+/g, " ").trim();
      if (text) {
        output.push(`${activeTs} ${activeSpeaker}: ${text}`);
      }
    }
    activeTs = null;
    activeSpeaker = null;
    bodyParts = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const headerMatch = trimmed.match(CLOVA_HEADER_RE);
    if (headerMatch) {
      flushTurn();
      activeSpeaker = sanitizeSpeakerName(headerMatch[1]);
      activeTs = formatNormalizedTimestamp(headerMatch[2]);
      continue;
    }

    if (activeTs !== null) {
      bodyParts.push(trimmed);
    }
  }

  flushTurn();
  return output;
}

export function normalizeTranscript(
  raw: string,
  format?: TranscriptFormat,
): { text: string; cueCount: number; format: TranscriptFormat } {
  const fmt = format ?? detectTranscriptFormat(raw);
  if (fmt === "standard" || fmt === "unknown") {
    return { text: raw, cueCount: 0, format: fmt };
  }

  const clean = normalizeLineEndings(raw);
  if (fmt === "clova") {
    const lines = normalizeClovaLines(clean);
    return {
      text: lines.join("\n"),
      cueCount: lines.length,
      format: fmt,
    };
  }

  const lines = normalizeTimedCueLines(clean, fmt);
  return {
    text: lines.join("\n"),
    cueCount: lines.length,
    format: fmt,
  };
}
