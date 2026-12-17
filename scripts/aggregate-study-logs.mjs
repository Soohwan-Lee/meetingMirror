import fs from "node:fs";
import path from "node:path";

const HEADERS = [
  "file",
  "exportedAt",
  "sessionId",
  "teamId",
  "studyCondition",
  "participantId",
  "lang",
  "presetId",
  "transcriptHash",
  "turnCount",
  "mirrorMode",
  "mediationMode",
  "packOrigin",
  "mergedTeamPacketCount",
  "predictedDissentClosed",
  "observedDissentCount",
  "dissentDelta",
  "quietMatched",
  "markedTurnCount",
  "peekedTranscript",
  "peekedTranscriptCount",
  "firstPinSec",
  "blindRecallDurationSec",
  "hotspotCount",
  "hiddenDissentCount",
  "alignedHotspotCount",
  "splitHotspotCount",
  "unseenByFocusCount",
  "mediationToggleCount",
  "visitedRawPerspectives",
  "confirmedCount",
  "intentGapCount",
  "contestedAppliedCount",
  "contestedDraftCount",
  "contestedAttemptsBlocked",
  "lowEffortSubmitCount",
  "citationCount",
  "keyboardScrubUsed",
  "pinJotCount",
  "bridgeCarriedCount",
  "hasChosenTrigger",
  "checkInOutcome",
  "postG1",
  "postG2",
  "postG3",
  "modeMedW1",
  "modeMedW2",
  "modeMedW3",
  "modeRawW1",
  "modeRawW2",
  "modeRawW3",
  "modeExposureOrder",
  "topicRecallCount",
  "unsureTopicCount",
  "nextActionPlan",
  "ledgerCopiedCount",
  "patchCopiedCount",
  "followUpCopiedCount",
  "resolvedDecisionCount",
];

function printUsage() {
  console.error(
    "Usage: node scripts/aggregate-study-logs.mjs <dir-or-json-files...> [--out <output.csv>]",
  );
}

function parseArgs(argv) {
  const inputs = [];
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        return { error: "Missing value for --out", inputs: [], outPath: null };
      }
      outPath = next;
      i++;
    } else if (arg.startsWith("--out=")) {
      const val = arg.slice("--out=".length);
      if (!val) {
        return { error: "Missing value for --out", inputs: [], outPath: null };
      }
      outPath = val;
    } else if (arg === "-h" || arg === "--help") {
      return { help: true, inputs: [], outPath: null };
    } else {
      inputs.push(arg);
    }
  }

  return { inputs, outPath };
}

function formatDisplayFile(filePath, baseDir) {
  const relCwd = path.relative(process.cwd(), filePath);
  if (relCwd && !relCwd.startsWith("..") && !path.isAbsolute(relCwd)) {
    return relCwd.split(path.sep).join("/");
  }
  if (baseDir) {
    const relBase = path.relative(baseDir, filePath);
    if (relBase && !relBase.startsWith("..") && !path.isAbsolute(relBase)) {
      return relBase.split(path.sep).join("/");
    }
  }
  return path.basename(filePath);
}

function collectJsonFiles(inputs) {
  const collected = [];
  const seen = new Set();

  function walkDir(dirPath, rootBaseDir) {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        walkDir(fullPath, rootBaseDir);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) {
        const resolved = path.resolve(fullPath);
        if (!seen.has(resolved)) {
          seen.add(resolved);
          collected.push({
            filePath: resolved,
            displayName: formatDisplayFile(resolved, rootBaseDir),
          });
        }
      }
    }
  }

  for (const input of inputs) {
    const resolved = path.resolve(input);
    if (!fs.existsSync(resolved)) {
      console.error(`Warning: path not found, skipping: ${input}`);
      continue;
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      walkDir(resolved, resolved);
    } else if (stat.isFile()) {
      if (!seen.has(resolved)) {
        seen.add(resolved);
        collected.push({
          filePath: resolved,
          displayName: formatDisplayFile(resolved, null),
        });
      }
    } else {
      console.error(`Warning: unsupported path type, skipping: ${input}`);
    }
  }

  return collected;
}

function numOrNa(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : "NA";
}

function boolOrNa(value) {
  return typeof value === "boolean" ? (value ? "true" : "false") : "NA";
}

const ALLOWED_STUDY_CONDITIONS = new Set(["free", "C0", "C1", "C2"]);
const ALLOWED_LANGS = new Set(["ko", "en"]);
const ALLOWED_PRESET_IDS = new Set([
  "pilot-direction",
  "design-critique",
  "advisor-scope",
  "incident-retro",
  "custom",
]);
const ALLOWED_MIRROR_MODES = new Set(["rashomon", "solo"]);
const ALLOWED_MEDIATION_MODES = new Set(["mediated", "raw"]);
const ALLOWED_PACK_ORIGINS = new Set([
  "preset",
  "real-merged",
  "simulated-merged",
  "fallback",
]);
const ALLOWED_PREDICTED_DISSENT = new Set(["0", "1", "2", "3+"]);
const ALLOWED_CHECKIN_OUTCOMES = new Set(["unset", "tried", "missed", "no-chance"]);
const ALLOWED_NEXT_ACTION_PLANS = new Set([
  "unset",
  "start-now",
  "check-first",
  "reopen",
  "custom",
]);
const SAFE_ID_TOKEN_RE = /^[A-Za-z0-9._-]{1,64}$/;

function enumOrNa(value, allowed) {
  if (typeof value !== "string") return "NA";
  const trimmed = value.trim();
  return allowed.has(trimmed) ? trimmed : "NA";
}

function idTokenOrNa(value) {
  if (typeof value !== "string") return "NA";
  const trimmed = value.trim();
  return SAFE_ID_TOKEN_RE.test(trimmed) ? trimmed : "NA";
}

function isoOrNa(value) {
  if (typeof value !== "string") return "NA";
  const trimmed = value.trim();
  if (!trimmed || !Number.isFinite(Date.parse(trimmed))) return "NA";
  return /^[0-9TZ:.+-]{10,35}$/.test(trimmed) ? trimmed : "NA";
}

function diffSecOrNa(endIso, startIso) {
  if (typeof endIso !== "string" || typeof startIso !== "string") return "NA";
  const endMs = Date.parse(endIso);
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(endMs) || !Number.isFinite(startMs)) return "NA";
  return Math.max(0, (endMs - startMs) / 1000).toFixed(1);
}

function compareExportedAt(candidateIso, existingIso) {
  const cMs = typeof candidateIso === "string" ? Date.parse(candidateIso) : NaN;
  const eMs = typeof existingIso === "string" ? Date.parse(existingIso) : NaN;
  if (Number.isFinite(cMs) && Number.isFinite(eMs)) {
    return cMs >= eMs;
  }
  if (Number.isFinite(cMs)) return true;
  if (Number.isFinite(eMs)) return false;
  return String(candidateIso ?? "") >= String(existingIso ?? "");
}

function deduplicateRecords(records) {
  const result = [];
  const indexByKey = new Map();

  for (const rec of records) {
    const log = rec.log;
    const pid = typeof log.participantId === "string" ? log.participantId.trim() : "";
    if (!pid) {
      result.push(rec);
      continue;
    }

    const cond = log.studyCondition ?? "free";
    const hash = typeof log.transcriptHash === "string" ? log.transcriptHash : "";
    const telemetryObj =
      log.telemetry && typeof log.telemetry === "object" ? log.telemetry : {};
    const sessionKey =
      (typeof log.sessionId === "string" && log.sessionId.trim()) ||
      (typeof telemetryObj.sessionId === "string" && telemetryObj.sessionId.trim()) ||
      (typeof telemetryObj.sessionStartedAt === "string" &&
        telemetryObj.sessionStartedAt.trim()) ||
      "";
    const key = `${pid}\0${cond}\0${hash}\0${sessionKey}`;

    const existingIdx = indexByKey.get(key);
    if (existingIdx === undefined) {
      indexByKey.set(key, result.length);
      result.push(rec);
    } else if (compareExportedAt(log.exportedAt, result[existingIdx].log.exportedAt)) {
      result[existingIdx] = rec;
    }
  }

  return result;
}

function countReflections(log) {
  const reflections = log.reflections;
  const hasReflections =
    Boolean(reflections) && typeof reflections === "object" && !Array.isArray(reflections);

  const auditByMomentId = new Map();
  if (Array.isArray(log.contestedAuditTrail)) {
    for (const item of log.contestedAuditTrail) {
      if (item && typeof item === "object" && typeof item.momentId === "string") {
        auditByMomentId.set(item.momentId, item);
      }
    }
  }

  if (!hasReflections && auditByMomentId.size === 0) {
    return {
      confirmedCount: "NA",
      intentGapCount: "NA",
      contestedAppliedCount: "NA",
      contestedDraftCount: "NA",
    };
  }

  let confirmedCount = 0;
  let intentGapCount = 0;
  let contestedAppliedCount = 0;
  let contestedDraftCount = 0;
  let hasAmbiguousContested = false;
  const seenContestedMomentIds = new Set();

  if (hasReflections) {
    for (const [momentId, item] of Object.entries(reflections)) {
      if (!item || typeof item !== "object") continue;
      if (item.stance === "confirmed") {
        confirmedCount++;
      } else if (item.stance === "intent-gap") {
        intentGapCount++;
      } else if (item.stance === "contested") {
        seenContestedMomentIds.add(momentId);
        const auditEntry = auditByMomentId.get(momentId);
        if (typeof auditEntry?.applied === "boolean") {
          if (auditEntry.applied) contestedAppliedCount++;
          else contestedDraftCount++;
        } else if (typeof item.refined === "boolean") {
          if (item.refined) contestedAppliedCount++;
          else contestedDraftCount++;
        } else {
          hasAmbiguousContested = true;
        }
      }
    }
  }

  for (const [momentId, auditEntry] of auditByMomentId.entries()) {
    if (seenContestedMomentIds.has(momentId)) continue;
    const refItem = hasReflections ? reflections[momentId] : undefined;
    if (typeof auditEntry.applied === "boolean") {
      if (auditEntry.applied) contestedAppliedCount++;
      else contestedDraftCount++;
    } else if (typeof refItem?.refined === "boolean") {
      if (refItem.refined) contestedAppliedCount++;
      else contestedDraftCount++;
    } else {
      hasAmbiguousContested = true;
    }
  }

  return {
    confirmedCount: hasReflections ? confirmedCount : "NA",
    intentGapCount: hasReflections ? intentGapCount : "NA",
    contestedAppliedCount: hasAmbiguousContested ? "NA" : contestedAppliedCount,
    contestedDraftCount: hasAmbiguousContested ? "NA" : contestedDraftCount,
  };
}

function toCsvRow(record, rowIndex) {
  const { log } = record;
  const displayName = `log-${String(rowIndex + 1).padStart(3, "0")}`;
  const telemetry = log.telemetry && typeof log.telemetry === "object" ? log.telemetry : {};
  const prediction = log.prediction && typeof log.prediction === "object" ? log.prediction : null;
  const calibration =
    log.calibration && typeof log.calibration === "object" ? log.calibration : null;
  const rashomonSummary =
    log.rashomonSummary && typeof log.rashomonSummary === "object" ? log.rashomonSummary : null;
  const postProbe = log.postProbe && typeof log.postProbe === "object" ? log.postProbe : null;
  const withinModeProbe =
    log.withinModeProbe && typeof log.withinModeProbe === "object" ? log.withinModeProbe : null;

  const predictBaselineIso =
    telemetry.stepEnteredAt?.["/predict"] ?? telemetry.sessionStartedAt;

  const studyCondition =
    log.studyCondition === null
      ? "free"
      : enumOrNa(log.studyCondition, ALLOWED_STUDY_CONDITIONS);

  const quietMatched = calibration
    ? boolOrNa(calibration.quietSpeakerMatched ?? calibration.quietMatched)
    : "NA";

  const reflectionCounts = countReflections(log);

  const hasChosenTrigger =
    log.chosenTrigger === undefined
      ? "NA"
      : log.chosenTrigger !== null && typeof log.chosenTrigger === "object"
        ? "true"
        : "false";

  const exposureOrder = Array.isArray(withinModeProbe?.exposureOrder)
    ? withinModeProbe.exposureOrder
        .filter((m) => typeof m === "string" && ALLOWED_MEDIATION_MODES.has(m.trim()))
        .map((m) => m.trim())
        .join("->") || "NA"
    : "NA";

  const rowByHeader = {
    file: displayName,
    exportedAt: isoOrNa(log.exportedAt),
    sessionId: idTokenOrNa(log.sessionId ?? telemetry.sessionId),
    teamId: idTokenOrNa(log.teamId ?? telemetry.teamId),
    studyCondition,
    participantId: idTokenOrNa(log.participantId),
    lang: enumOrNa(log.lang, ALLOWED_LANGS),
    presetId: enumOrNa(log.presetId, ALLOWED_PRESET_IDS),
    transcriptHash: idTokenOrNa(log.transcriptHash),
    turnCount: numOrNa(log.turnCount),
    mirrorMode: enumOrNa(log.mirrorMode, ALLOWED_MIRROR_MODES),
    mediationMode: enumOrNa(log.mediationMode, ALLOWED_MEDIATION_MODES),
    packOrigin: enumOrNa(log.packOrigin ?? telemetry.packOrigin, ALLOWED_PACK_ORIGINS),
    mergedTeamPacketCount: numOrNa(log.mergedTeamPacketCount),
    predictedDissentClosed: enumOrNa(
      prediction?.predictedDissentClosed,
      ALLOWED_PREDICTED_DISSENT,
    ),
    observedDissentCount: numOrNa(calibration?.observedDissentCount),
    dissentDelta: numOrNa(calibration?.dissentDelta),
    quietMatched,
    markedTurnCount: Array.isArray(prediction?.markedTurnIds)
      ? prediction.markedTurnIds.length
      : "NA",
    peekedTranscript: boolOrNa(prediction?.peekedTranscript),
    peekedTranscriptCount: numOrNa(telemetry.peekedTranscriptCount),
    firstPinSec: diffSecOrNa(telemetry.firstPinAt, predictBaselineIso),
    blindRecallDurationSec: diffSecOrNa(
      telemetry.blindRecallCompletedAt,
      predictBaselineIso,
    ),
    hotspotCount: numOrNa(rashomonSummary?.hotspotCount),
    hiddenDissentCount: numOrNa(rashomonSummary?.hiddenDissentCount),
    alignedHotspotCount: numOrNa(rashomonSummary?.alignedHotspotCount),
    splitHotspotCount: numOrNa(rashomonSummary?.splitHotspotCount),
    unseenByFocusCount: numOrNa(rashomonSummary?.unseenByFocusCount),
    mediationToggleCount: numOrNa(telemetry.mediationToggleCount),
    visitedRawPerspectives: boolOrNa(telemetry.visitedRawPerspectives),
    confirmedCount: reflectionCounts.confirmedCount,
    intentGapCount: reflectionCounts.intentGapCount,
    contestedAppliedCount: reflectionCounts.contestedAppliedCount,
    contestedDraftCount: reflectionCounts.contestedDraftCount,
    contestedAttemptsBlocked: numOrNa(telemetry.contestedAttemptsBlocked),
    lowEffortSubmitCount: numOrNa(telemetry.lowEffortSubmitCount),
    citationCount: numOrNa(telemetry.citationCount),
    keyboardScrubUsed: boolOrNa(telemetry.keyboardScrubUsed),
    pinJotCount: numOrNa(telemetry.pinJotCount),
    bridgeCarriedCount: numOrNa(telemetry.bridgeCarriedCount),
    hasChosenTrigger,
    checkInOutcome: enumOrNa(log.checkIn?.outcome, ALLOWED_CHECKIN_OUTCOMES),
    postG1: numOrNa(postProbe?.G1),
    postG2: numOrNa(postProbe?.G2),
    postG3: numOrNa(postProbe?.G3),
    modeMedW1: numOrNa(withinModeProbe?.mediated?.W1),
    modeMedW2: numOrNa(withinModeProbe?.mediated?.W2),
    modeMedW3: numOrNa(withinModeProbe?.mediated?.W3),
    modeRawW1: numOrNa(withinModeProbe?.raw?.W1),
    modeRawW2: numOrNa(withinModeProbe?.raw?.W2),
    modeRawW3: numOrNa(withinModeProbe?.raw?.W3),
    modeExposureOrder: exposureOrder,
    topicRecallCount: numOrNa(telemetry.topicRecallCount),
    unsureTopicCount: numOrNa(telemetry.unsureTopicCount),
    nextActionPlan: enumOrNa(telemetry.nextActionPlan, ALLOWED_NEXT_ACTION_PLANS),
    ledgerCopiedCount: numOrNa(telemetry.ledgerCopiedCount),
    patchCopiedCount: numOrNa(telemetry.patchCopiedCount),
    followUpCopiedCount: numOrNa(telemetry.followUpCopiedCount),
    resolvedDecisionCount: numOrNa(telemetry.resolvedDecisionCount),
  };

  return HEADERS.map((h) => csvEscape(rowByHeader[h]));
}

function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    console.error(`Error: ${parsed.error}`);
    printUsage();
    process.exit(1);
  }
  if (parsed.help || parsed.inputs.length === 0) {
    printUsage();
    process.exit(1);
  }

  const files = collectJsonFiles(parsed.inputs);
  const validRecords = [];

  for (const { filePath, displayName } of files) {
    let raw;
    try {
      raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    } catch (err) {
      console.error(`Warning: failed to read ${displayName}: ${err.message}`);
      continue;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      console.error(`Warning: invalid JSON in ${displayName}: ${err.message}`);
      continue;
    }

    if (!data || typeof data !== "object" || Array.isArray(data) || data.version !== "mm-study-v1") {
      console.error(`Warning: skipping ${displayName} (expected version "mm-study-v1")`);
      continue;
    }

    validRecords.push({ displayName, log: data });
  }

  const deduped = deduplicateRecords(validRecords);
  const lines = [HEADERS.map(csvEscape).join(",")];
  deduped.forEach((record, idx) => {
    lines.push(toCsvRow(record, idx).join(","));
  });
  const csv = `${lines.join("\n")}\n`;

  if (parsed.outPath) {
    const resolvedOut = path.resolve(parsed.outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, csv, "utf8");
  } else {
    process.stdout.write(csv);
  }
}

main();
