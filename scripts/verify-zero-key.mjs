import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import { register } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

register(
  "data:text/javascript," +
    encodeURIComponent(`
      import fs from "node:fs";
      import { fileURLToPath, pathToFileURL } from "node:url";
      import path from "node:path";
      export async function resolve(specifier, context, nextResolve) {
        if ((specifier.startsWith("./") || specifier.startsWith("../")) && !path.extname(specifier) && context.parentURL?.startsWith("file:")) {
          const parentDir = path.dirname(fileURLToPath(context.parentURL));
          const tsCandidate = path.resolve(parentDir, specifier + ".ts");
          if (fs.existsSync(tsCandidate)) {
            return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
          }
        }
        return nextResolve(specifier, context);
      }
    `),
);

const PORT = Number(process.env.VERIFY_PORT ?? 3125);
const REPO_ROOT = process.cwd();
const NEXT_BIN = path.join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next");

if (!fs.existsSync(path.join(REPO_ROOT, ".next"))) {
  console.error('Run "npm run build" before "npm run verify".');
  process.exit(1);
}

const { parseTranscript, matchExactPresetId, TRANSCRIPT_PRESETS } = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "transcript.ts")).href
);
const {
  getRashomonPack,
  computeRashomonSummary,
  computeRecheckSignature,
  computeRowRecheckSignature,
  computeMinutesHash,
  computeDraftBoundRowSignature,
  computeTranscriptHash,
  createBlindPinPacket,
  encodePacketCode,
  decodeBlindPinPacket,
  createSamplePeerPackets,
  buildMergedRashomonPack,
  getHotspotCounts,
  isHotspotSplit,
  isHotspotRevisit,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "rashomon.ts")).href
);
const {
  detectTranscriptFormat,
  normalizeTranscript,
  computeCadencePhases,
  computeCadenceBeats,
  computeSpeakerShares,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "cadence.ts")).href
);
const {
  BANNED_TOPIC_OUTCOME_WORDS_RE,
  hasBannedTopicOutcomeWord,
  sanitizeNeutralTopicTitle,
  resolveEffectivePresetId,
  isAffirmativeDecisionUtterance,
  getPresetBriefBundle,
  buildMeetingBrief,
  getAttendeeProfiles,
  extractNeutralTopics,
  buildDecisionLedger,
  buildNotesOnlyDecisionLedger,
  formatDecisionLedgerMarkdown,
  buildMinutesPatch,
  getDefaultFollowUpAudience,
  buildRoleFollowUpDraft,
  validateRepairTextSafety,
  sanitizeStudyExportFields,
  computeTranscriptSwitchPatch,
  shouldResetOnIdentitySwitch,
  computeSessionStartTelemetryCount,
  getTopicExecutionSpec,
  getTopicActionShortPair,
  extractQuoteTriggerPhrase,
  getRowCounterfactuals,
  computeRowCollisions,
  getPresetHook,
  getRowProofQuotes,
  getPresetDemoXray,
  getMyPlanTrack,
  evaluateRowRepairState,
  buildRoleFollowUpClauses,
  matchQuestionAnswerInChapter,
  sanitizeContestedReasonForFollowUp,
  buildLockedSpeakerAliasMap,
  maskLockedSpeakerNamesInText,
  getRowExecutionAudit,
  getPresetCardSummary,
  getSeatDefaultActionChoices,
  getDivergenceHero,
  buildTurnDotMap,
  getTopicConditionalProbe,
  evaluateExecutionCompatibility,
  inferRequiredStanceForRow,
  parseActualMinutesLines,
  buildRowVerificationState,
  getSamplePeerProbeStances,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "ledger.ts")).href
);
const {
  PROBE_VERSION,
  containsProbeTextLeak,
  computeProbeInputHash,
  buildPersonalMirrorReport,
  buildGroupFramingView,
  buildDynamicProbeFallback,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "personal.ts")).href
);
const {
  evaluateLiveMinutesRewrite,
  getLiveRewriteHints,
  getSuggestedQuickRewrite,
  toConciseVerbChip,
  buildTomorrowStoryboard,
  FOLLOW_UP_SERIES_PRESETS,
  getWeek2DemoPreset,
  analyzeNextMeetingDrift,
  getSampleTeamSeries,
  buildCurrentContinuityRecord,
  buildTeamBlindSpotMap,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "continuity.ts")).href
);

const THEORY_LEAK_RE = /\b(IPA|TKI|FIT|Belbin)\b/;

function collectUserFacingStrings(analysis, rashomonPack) {
  const out = [
    analysis.meetingTitle,
    analysis.focusPerson,
    analysis.oneLineMirror?.tradeoffSummary,
    analysis.oneLineMirror?.strengthSide,
    analysis.oneLineMirror?.costSide,
    analysis.constrainedVoice?.speaker,
    analysis.constrainedVoice?.evidence,
    analysis.collaboratorPortrait?.headline,
    analysis.collaboratorPortrait?.signature,
    ...(analysis.collaboratorPortrait?.openQuestions ?? []),
    ...(analysis.collaboratorPortrait?.strengths ?? []).map((b) => b.text),
    ...(analysis.collaboratorPortrait?.pressures ?? []).map((b) => b.text),
    ...(analysis.collaboratorPortrait?.blindSpots ?? []).map((b) => b.text),
    ...(analysis.triggers ?? []).flatMap((tr) => [
      tr.whenCue,
      tr.thenMove,
      tr.expectedShift,
    ]),
    ...(analysis.moments ?? []).flatMap((m) => [
      m.title,
      m.observation,
      m.otherSpeakerShift,
      m.reflectionPrompt,
      ...(m.starterIntents ?? []),
    ]),
    rashomonPack?.roomConsensusIllusion,
    ...(rashomonPack?.hotspots ?? []).flatMap((h) => [
      h.title,
      h.mediatedSummary,
      h.bridgeQuestion,
      ...h.reactions.map((r) => r.privateRead),
    ]),
  ];
  return out.filter((s) => typeof s === "string");
}

function assertCleanAnalysis(label, analysis, parsed, rashomonPack) {
  if (!analysis || typeof analysis !== "object") {
    throw new Error(`[${label}] Missing analysis object`);
  }
  if (analysis.usedMock !== true) {
    throw new Error(`[${label}] Expected usedMock === true, got ${analysis.usedMock}`);
  }
  if (!Array.isArray(analysis.moments) || analysis.moments.length < 2) {
    throw new Error(`[${label}] Expected >= 2 moments, got ${analysis.moments?.length}`);
  }
  const validTurnIds = new Set(parsed.turns.map((t) => t.id));
  const validMomentIds = new Set(analysis.moments.map((m) => m.id));

  for (const m of analysis.moments) {
    if (!Array.isArray(m.turnIds) || m.turnIds.length === 0) {
      throw new Error(`[${label}] Moment ${m.id} has no turnIds`);
    }
    for (const tid of m.turnIds) {
      if (!validTurnIds.has(tid)) {
        throw new Error(`[${label}] Invalid turnId ${tid} in ${m.id}`);
      }
    }
  }

  if (
    !rashomonPack ||
    !Array.isArray(rashomonPack.hotspots) ||
    rashomonPack.hotspots.length < 2
  ) {
    throw new Error(`[${label}] Expected >= 2 Rashomon hotspots`);
  }
  for (const h of rashomonPack.hotspots) {
    if (!validTurnIds.has(h.anchorTurnId)) {
      throw new Error(`[${label}] Invalid hotspot anchorTurnId ${h.anchorTurnId}`);
    }
    if (!validMomentIds.has(h.linkedMomentId)) {
      throw new Error(`[${label}] Invalid hotspot linkedMomentId ${h.linkedMomentId}`);
    }
    if (!h.mediatedSummary || !h.bridgeQuestion || h.reactions.length < 2) {
      throw new Error(`[${label}] Incomplete hotspot ${h.id} mediation fields`);
    }
  }

  for (const str of collectUserFacingStrings(analysis, rashomonPack)) {
    if (THEORY_LEAK_RE.test(str)) {
      throw new Error(`[${label}] Theory label leaked into user-facing text: "${str}"`);
    }
  }
}

function computeGapLocal(prediction, analysis, turns) {
  const indexById = new Map();
  turns.forEach((t, idx) => indexById.set(t.id, idx));
  const markedIndices = prediction.markedTurnIds
    .map((id) => indexById.get(id))
    .filter((i) => i !== undefined);

  const momentTurnSets = analysis.moments.map((m) => ({
    momentId: m.id,
    idxs: m.turnIds.map((id) => indexById.get(id)).filter((i) => i !== undefined),
  }));

  const aligned = [];
  const blind = [];
  for (const { momentId, idxs } of momentTurnSets) {
    const hit = markedIndices.some((mi) =>
      idxs.some((x) => Math.abs(mi - x) <= 1),
    );
    if (hit) aligned.push(momentId);
    else blind.push(momentId);
  }
  const allMomentIdxs = momentTurnSets.flatMap((x) => x.idxs);
  const selfFlagged = prediction.markedTurnIds.filter((tid) => {
    const mi = indexById.get(tid);
    return mi !== undefined && !allMomentIdxs.some((x) => Math.abs(mi - x) <= 1);
  });
  const dissentDelta = analysis.dissentClosedCount - prediction.predictedDissentNum;
  const quietMatched =
    prediction.predictedQuietSpeaker.toLowerCase() ===
    analysis.constrainedVoice.speaker.toLowerCase();
  return { aligned, blind, selfFlagged, dissentDelta, quietMatched };
}

function stopServer(proc) {
  if (!proc?.pid) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/PID", String(proc.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      proc.kill("SIGTERM");
    }
  } catch {
    // ignore cleanup errors
  }
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res) return;
    } catch {
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function postJson(endpoint, body) {
  const res = await fetch(`http://127.0.0.1:${PORT}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status !== 200) {
    const text = await res.text();
    throw new Error(`${endpoint} returned HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

const AD_HOC_KO = `[01:10] 수빈: 이번 스프린트 QA 자동화 범위만 빠르게 맞추고 끝내죠.
[01:28] 도훈: E2E 전체 다 돌리려면 CI 시간 때문에 빌드 대기 줄이 길어져서...
[01:45] 수빈: 일단 핵심 결제 시나리오 3개만 걸고 나머지는 다음 주로 미루시죠.
[01:58] 채원: 저기, 로그인 예외 케이스도 이번 주에—
[02:00] 수빈: 채원 님, 로그인 쪽은 어제 패치로 안정화됐으니 다음 스프린트 때 보시죠.
[02:14] 채원: 네, 알겠어요.
[05:30] 수빈: 그럼 E2E 3개만 반영해서 오늘 오후 배포할게요. 다들 괜찮으시죠?
[05:42] 도훈: 네, 좋습니다.`;

const serverProc = spawn(
  process.execPath,
  [NEXT_BIN, "start", "-p", String(PORT)],
  {
    cwd: REPO_ROOT,
    env: { ...process.env, OPENAI_API_KEY: "" },
    stdio: "ignore",
  },
);

try {
  await waitForHttp(`http://127.0.0.1:${PORT}/`);

  const presetMap = Object.fromEntries(TRANSCRIPT_PRESETS.map((p) => [p.id, p]));

  const runs = [
    {
      id: "S1",
      preset: "pilot-direction",
      lang: "ko",
      focus: "태윤",
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "현아",
        markedTurnIds: ["turn-6", "turn-1"],
        pinFeels: { "turn-6": "aligned", "turn-1": "aligned" },
      },
      refineTest: {
        stance: "intent-gap",
        chosenIntent: "실제로 날짜가 잡혀 있어서 현실적인 한계를 알려야 했다",
        userContext: "다음 주 수요일 행사 일정을 임원진에 이미 공유한 상태였습니다.",
        momentIdx: 1,
      },
      followUpPositive:
        "[03:10] 지수: 좌석이랑 마이크 확인이 아직 안 됐어요.\n[03:25] 태윤: 장소는 사내 라운지로 잡되, 방금 걱정하신 좌석이랑 마이크 확인 기준만 30초 안에 정하고 넘어가죠.",
      followUpNegative:
        "[03:10] 지수: 좌석이랑 마이크 확인이 아직 안 됐어요.\n[03:25] 태윤: 그냥 빠르게 진행합시다.",
    },
    {
      id: "S2",
      preset: "pilot-direction",
      lang: "ko",
      focus: "현아",
      prediction: {
        predictedDissentNum: 2,
        predictedQuietSpeaker: "현아",
        markedTurnIds: ["turn-14"],
        pinFeels: { "turn-14": "cutoff" },
      },
      extraCheck: (a) => {
        if (a.constrainedVoice.speaker !== "현아") {
          throw new Error(
            `[S2] Expected constrainedVoice.speaker === '현아', got '${a.constrainedVoice.speaker}'`,
          );
        }
      },
    },
    {
      id: "S3",
      preset: "pilot-direction",
      lang: "en",
      focus: "Taeyun",
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "Hyunah",
        markedTurnIds: ["turn-6"],
        pinFeels: { "turn-6": "aligned" },
      },
    },
    {
      id: "S4",
      preset: "design-critique",
      lang: "ko",
      focus: "민서",
      prediction: {
        predictedDissentNum: 2,
        predictedQuietSpeaker: "민서",
        markedTurnIds: ["turn-7"],
        pinFeels: { "turn-7": "unresolved" },
      },
      contestedTest: { momentIdx: 2 },
    },
    {
      id: "S5",
      preset: "design-critique",
      lang: "ko",
      focus: "동현",
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "민서",
        markedTurnIds: ["turn-4", "turn-12"],
        pinFeels: { "turn-4": "aligned", "turn-12": "aligned" },
      },
    },
    {
      id: "S6",
      preset: "advisor-scope",
      lang: "ko",
      focus: "서연",
      prediction: {
        predictedDissentNum: 2,
        predictedQuietSpeaker: "서연",
        markedTurnIds: ["turn-6"],
        pinFeels: { "turn-6": "cutoff" },
      },
      extraCheck: (_a, parsed) => {
        const cutoffs = parsed.turns.filter((t) => t.isCutoffCandidate);
        const minimals = parsed.turns.filter((t) => t.isMinimalResponse);
        if (cutoffs.length < 1 || minimals.length < 2) {
          throw new Error(
            `[S6] Expected cutoffs>=1 and minimals>=2, got cutoffs=${cutoffs.length}, minimals=${minimals.length}`,
          );
        }
      },
    },
    {
      id: "S7",
      preset: "advisor-scope",
      lang: "en",
      focus: "Manager Park",
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "Seoyeon",
        markedTurnIds: ["turn-4"],
        pinFeels: { "turn-4": "aligned" },
      },
    },
    {
      id: "S8",
      preset: "incident-retro",
      lang: "ko",
      focus: "진우",
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "보람",
        markedTurnIds: ["turn-5"],
        pinFeels: { "turn-5": "cutoff" },
      },
      refineTest: {
        stance: "confirmed",
        chosenIntent: "지난주 안내 얘기까지 꺼낸 건 불필요하게 방어감을 키웠다",
        userContext: "",
        momentIdx: 0,
      },
    },
    {
      id: "S9",
      preset: "incident-retro",
      lang: "en",
      focus: "Boram",
      prediction: {
        predictedDissentNum: 2,
        predictedQuietSpeaker: "Boram",
        markedTurnIds: ["turn-5", "turn-15"],
        pinFeels: { "turn-5": "cutoff", "turn-15": "cutoff" },
      },
      extraCheck: (a) => {
        if (a.constrainedVoice.speaker !== "Boram") {
          throw new Error(
            `[S9] Expected constrainedVoice.speaker === 'Boram', got '${a.constrainedVoice.speaker}'`,
          );
        }
      },
    },
    {
      id: "S10",
      preset: "custom-ad-hoc",
      lang: "ko",
      focus: "수빈",
      customTranscript: AD_HOC_KO,
      prediction: {
        predictedDissentNum: 1,
        predictedQuietSpeaker: "채원",
        markedTurnIds: ["turn-4"],
        pinFeels: { "turn-4": "cutoff" },
      },
    },
  ];

  const rows = [];
  let minseoHeadline = "";

  for (const run of runs) {
    const presetObj =
      run.preset === "custom-ad-hoc" ? null : presetMap[run.preset];
    const transcript =
      run.customTranscript ??
      (run.lang === "ko" ? presetObj.transcriptKo : presetObj.transcriptEn);
    const parsed = parseTranscript(transcript);

    const analysis = await postJson("/api/analyze", {
      transcript,
      focusPerson: run.focus,
      meetingGoal: presetObj
        ? run.lang === "ko"
          ? presetObj.meetingGoalKo
          : presetObj.meetingGoalEn
        : "스프린트 QA 범위 확정",
      role: presetObj
        ? run.lang === "ko"
          ? presetObj.roleKo
          : presetObj.roleEn
        : "테크 리드",
      hierarchy: presetObj
        ? run.lang === "ko"
          ? presetObj.hierarchyKo
          : presetObj.hierarchyEn
        : "동료 회고",
      lang: run.lang,
    });

    const rashomonPack = getRashomonPack(
      run.preset,
      parsed.turns,
      analysis,
      run.lang,
    );
    const rashSummary = computeRashomonSummary(
      rashomonPack,
      run.prediction.markedTurnIds,
      run.prediction.pinFeels,
      analysis.focusPerson,
    );

    assertCleanAnalysis(run.id, analysis, parsed, rashomonPack);
    if (run.id === "S4") minseoHeadline = analysis.collaboratorPortrait.headline;
    if (
      run.id === "S5" &&
      analysis.collaboratorPortrait.headline === minseoHeadline
    ) {
      throw new Error("[S5] Donghyun perspective produced same headline as Minseo!");
    }
    run.extraCheck?.(analysis, parsed);

    const gap = computeGapLocal(run.prediction, analysis, parsed.turns);
    let extraNote = `hotspots=${rashSummary.hotspotCount}, hidden=${rashSummary.hiddenDissentCount}`;

    if (run.refineTest) {
      const targetMoment = analysis.moments[run.refineTest.momentIdx];
      const refined = await postJson("/api/refine", {
        mode: "refine-moment",
        moment: targetMoment,
        stance: run.refineTest.stance,
        chosenIntent: run.refineTest.chosenIntent,
        userContext: run.refineTest.userContext,
        focusPerson: analysis.focusPerson,
        lang: run.lang,
      });
      if (!refined.observation || !refined.refinedDyadPattern) {
        throw new Error(`[${run.id}] Incomplete refine-moment output`);
      }

      const recomposed = await postJson("/api/refine", {
        mode: "recompose-portrait",
        focusPerson: analysis.focusPerson,
        moments: analysis.moments,
        userInterpretations: {
          [targetMoment.id]: {
            stance: run.refineTest.stance,
            intent: run.refineTest.chosenIntent,
            context: run.refineTest.userContext,
          },
        },
        currentPortrait: analysis.collaboratorPortrait,
        currentTriggers: analysis.triggers,
        lang: run.lang,
      });
      if (!recomposed.collaboratorPortrait?.headline) {
        throw new Error(`[${run.id}] Incomplete recompose-portrait output`);
      }
      extraNote += `, refine(${run.refineTest.stance})=OK`;
    }

    if (run.contestedTest) {
      const m = analysis.moments[run.contestedTest.momentIdx];
      const refinedContested = await postJson("/api/refine", {
        mode: "refine-moment",
        moment: m,
        stance: "contested",
        chosenIntent: "",
        userContext: "사전에 슬랙에서 이미 오너십 합의를 맞춘 상태였습니다.",
        focusPerson: analysis.focusPerson,
        lang: run.lang,
      });
      const hasDisagreedAudit =
        run.lang === "ko"
          ? refinedContested.observation.includes("다르게 본 부분")
          : refinedContested.observation.includes("Where I disagreed");
      if (!hasDisagreedAudit) {
        throw new Error(
          `[${run.id}] Anti-Collusion audit phrasing missing in contested response`,
        );
      }
      const recomposed = await postJson("/api/refine", {
        mode: "recompose-portrait",
        focusPerson: analysis.focusPerson,
        moments: analysis.moments,
        userInterpretations: {
          [m.id]: {
            stance: "contested",
            intent: "",
            context: "사전에 슬랙에서 이미 오너십 합의를 맞춘 상태였습니다.",
          },
        },
        currentPortrait: analysis.collaboratorPortrait,
        currentTriggers: analysis.triggers,
        lang: run.lang,
      });
      const stillReferencesContestedBlindSpot =
        recomposed.collaboratorPortrait.blindSpots.some(
          (b) =>
            b.evidenceMomentIds.length === 1 &&
            b.evidenceMomentIds[0] === m.id,
        );
      if (stillReferencesContestedBlindSpot) {
        throw new Error(
          `[${run.id}] Contested moment ${m.id} bullet was not dropped cleanly!`,
        );
      }
      extraNote += `, anti-collusion(${m.id})=OK`;
    }

    if (run.followUpPositive && run.followUpNegative && analysis.triggers[0]) {
      const fuPos = await postJson("/api/follow-up", {
        chosenTrigger: analysis.triggers[0],
        laterTranscript: run.followUpPositive,
        focusPerson: analysis.focusPerson,
        lang: run.lang,
      });
      const fuNeg = await postJson("/api/follow-up", {
        chosenTrigger: analysis.triggers[0],
        laterTranscript: run.followUpNegative,
        focusPerson: analysis.focusPerson,
        lang: run.lang,
      });
      if (!fuPos.appeared || fuNeg.appeared) {
        throw new Error(
          `[${run.id}] Follow-up detection mismatch: pos=${fuPos.appeared}, neg=${fuNeg.appeared}`,
        );
      }
      extraNote += `, followUp=OK`;
    }

    rows.push(
      `[PASS] ${run.id} (${run.preset}/${run.lang}) focus=${run.focus} dissent=${analysis.dissentClosedCount} quiet=${analysis.constrainedVoice.speaker} match=${gap.quietMatched} ${extraNote}`,
    );
  }

  // S11: UTF-8 BlindPinPacket Roundtrip & Hash Stability
  {
    const PINNED_PRESET_HASHES = {
      "pilot-direction:ko": "dc75a209",
      "pilot-direction:en": "8d94a463",
      "design-critique:ko": "d44c5169",
      "design-critique:en": "39757aa7",
      "advisor-scope:ko": "b7f7172e",
      "advisor-scope:en": "6e14b0a1",
      "incident-retro:ko": "cd286eea",
      "incident-retro:en": "47abab29",
    };
    for (const preset of TRANSCRIPT_PRESETS) {
      const hashKo = computeTranscriptHash(
        parseTranscript(preset.transcriptKo).turns,
      );
      const hashEn = computeTranscriptHash(
        parseTranscript(preset.transcriptEn).turns,
      );
      if (hashKo !== PINNED_PRESET_HASHES[`${preset.id}:ko`]) {
        throw new Error(
          `[S11] Pinned hash mismatch for ${preset.id}:ko: expected ${PINNED_PRESET_HASHES[`${preset.id}:ko`]}, got ${hashKo}`,
        );
      }
      if (hashEn !== PINNED_PRESET_HASHES[`${preset.id}:en`]) {
        throw new Error(
          `[S11] Pinned hash mismatch for ${preset.id}:en: expected ${PINNED_PRESET_HASHES[`${preset.id}:en`]}, got ${hashEn}`,
        );
      }
    }

    const parsedA = parseTranscript(AD_HOC_KO);
    const hashA1 = computeTranscriptHash(parsedA.turns);
    const hashA2 = computeTranscriptHash(parseTranscript(AD_HOC_KO).turns);
    if (hashA1 !== "b28c22f3") {
      throw new Error(
        `[S11] Pinned hash mismatch for AD_HOC_KO: expected b28c22f3, got ${hashA1}`,
      );
    }
    const modifiedTranscript = AD_HOC_KO.replace(
      "다음 주로 미루시죠.",
      "다다음 주로 아주 길게 연기해서 처리하시죠.",
    );
    const hashB = computeTranscriptHash(parseTranscript(modifiedTranscript).turns);

    if (!hashA1 || hashA1 !== hashA2 || hashA1 === hashB) {
      throw new Error(`[S11] Transcript hash check failed: ${hashA1}/${hashB}`);
    }

    const pkt = createBlindPinPacket({
      turns: parsedA.turns,
      speaker: "채원",
      prediction: {
        predictedDissentClosed: "2",
        predictedQuietSpeaker: "채원",
        intendedStance: "불필요한 마찰 줄이기",
        intendedNote: "로그인 예외 케이스가 묻혀서 찝찝했어요.",
        markedTurnIds: ["turn-4", "turn-6", "turn-999"],
        pinFeels: {
          "turn-4": "cutoff",
          "turn-6": "unresolved",
          "turn-999": "aligned",
        },
        peekedTranscript: false,
      },
    });
    if (pkt.markedTurnIds.includes("turn-999") || pkt.markedTurnIds.length !== 2) {
      throw new Error(
        `[S11] Invalid turnId filtering failed: ${JSON.stringify(pkt.markedTurnIds)}`,
      );
    }
    const rawPktStr = JSON.stringify(pkt);
    if (rawPktStr.includes("로그인 예외 케이스도 이번 주에")) {
      throw new Error("[S11] Raw transcript line leaked into BlindPinPacket!");
    }

    const mmCode = encodePacketCode(pkt);
    if (!mmCode.startsWith("MM1:")) {
      throw new Error(`[S11] Invalid MM1 prefix: ${mmCode.slice(0, 12)}`);
    }
    const decodedFromCode = decodeBlindPinPacket(mmCode);
    const decodedFromJson = decodeBlindPinPacket(rawPktStr);
    const badDecode = decodeBlindPinPacket("MM1:not-valid!!!");
    if (!decodedFromCode.ok || !decodedFromJson.ok || badDecode.ok) {
      throw new Error("[S11] Decode roundtrip assertion failed");
    }
    if (
      decodedFromCode.packet.speaker !== "채원" ||
      decodedFromCode.packet.intendedNote !== pkt.intendedNote ||
      decodedFromCode.packet.pinFeels["turn-4"] !== "cutoff" ||
      decodedFromCode.packet.transcriptHash !== hashA1
    ) {
      throw new Error("[S11] UTF-8 Korean roundtrip data mismatch");
    }

    rows.push(
      `[PASS] S11 (packet-protocol) hash=${hashA1} MM1_len=${mmCode.length} zero_transcript_leak=OK`,
    );
  }

  // S12: Real 3-Peer Multi-Party Merge (buildMergedRashomonPack)
  let mergedS12Pack = null;
  {
    const s12Turns = parseTranscript(AD_HOC_KO).turns;
    const analysisS12 = await postJson("/api/analyze", {
      transcript: AD_HOC_KO,
      focusPerson: "채원",
      meetingGoal: "스프린트 QA 범위 확정",
      lang: "ko",
    });

    const subinPkt = createBlindPinPacket({
      turns: s12Turns,
      speaker: "수빈",
      prediction: {
        predictedDissentClosed: "0",
        predictedQuietSpeaker: "",
        intendedStance: "일정 안에 결론 내리기",
        intendedNote: "핵심 결제 3개로 깔끔하게 오늘 배포하기로 합의됨",
        markedTurnIds: ["turn-7"],
        pinFeels: { "turn-7": "aligned" },
        peekedTranscript: false,
      },
    });
    const dohunPkt = createBlindPinPacket({
      turns: s12Turns,
      speaker: "도훈",
      prediction: {
        predictedDissentClosed: "1",
        predictedQuietSpeaker: "채원",
        intendedStance: "흐름 따라 반응",
        intendedNote: "빌드 대기 때문에 3개로 줄여도 좋다고 봤음",
        markedTurnIds: ["turn-5"],
        pinFeels: { "turn-5": "aligned" },
        peekedTranscript: false,
      },
    });
    const chaewonSelfPkt = createBlindPinPacket({
      turns: s12Turns,
      speaker: "채원",
      prediction: {
        predictedDissentClosed: "2",
        predictedQuietSpeaker: "채원",
        intendedStance: "불필요한 마찰 줄이기",
        intendedNote: "로그인 예외 케이스를 꺼내려다 말 끊기고 그대로 닫힘",
        markedTurnIds: ["turn-4", "turn-6"],
        pinFeels: { "turn-4": "cutoff", "turn-6": "unresolved" },
        peekedTranscript: false,
      },
    });

    mergedS12Pack = buildMergedRashomonPack({
      packets: [subinPkt, dohunPkt],
      selfPacket: chaewonSelfPkt,
      turns: s12Turns,
      analysis: analysisS12,
      lang: "ko",
    });

    if (
      mergedS12Pack.source !== "merged" ||
      mergedS12Pack.participantCount !== 3 ||
      mergedS12Pack.hotspots.length < 1
    ) {
      throw new Error(
        `[S12] Expected merged 3P pack with hotspots, got source=${mergedS12Pack.source}, count=${mergedS12Pack.participantCount}`,
      );
    }
    const validTurnSet = new Set(s12Turns.map((t) => t.id));
    const validMomentSet = new Set(analysisS12.moments.map((m) => m.id));
    for (const h of mergedS12Pack.hotspots) {
      if (
        !validTurnSet.has(h.anchorTurnId) ||
        !validMomentSet.has(h.linkedMomentId)
      ) {
        throw new Error(`[S12] Invalid anchor/linkedMoment on ${h.id}`);
      }
      if (
        /수빈|도훈|채원/.test(h.mediatedSummary) ||
        /수빈|도훈|채원/.test(h.bridgeQuestion)
      ) {
        throw new Error(
          `[S12] Speaker name leaked into default mediated text: ${h.mediatedSummary}`,
        );
      }
    }

    const zeroPinPack = buildMergedRashomonPack({
      packets: [
        createBlindPinPacket({
          turns: s12Turns,
          speaker: "수빈",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
        }),
      ],
      turns: s12Turns,
      analysis: analysisS12,
      lang: "ko",
    });
    if (zeroPinPack.source !== "merged" || zeroPinPack.hotspots.length < 2) {
      throw new Error("[S12] 0-pin fallback failed");
    }

    rows.push(
      `[PASS] S12 (custom-merged-3p) hotspots=${mergedS12Pack.hotspots.length} 0-pin_fallback=OK speaker_anonymized=OK`,
    );
  }

  // S13: POST /api/mediate Identity-Protected Synthesis (KO + EN)
  {
    const koMediateRes = await postJson("/api/mediate", {
      transcript: AD_HOC_KO,
      hotspots: mergedS12Pack.hotspots.map((h) => ({
        id: h.id,
        timestampStart: h.timestampStart,
        timestampEnd: h.timestampEnd,
        turnIds: h.turnIds,
        divergenceType: h.divergenceType,
        falseConsensusQuote: h.falseConsensusQuote,
        alignedCount: h.reactions.filter((r) => r.feel === "aligned").length,
        unresolvedCount: h.reactions.filter((r) => r.feel === "unresolved").length,
        cutoffCount: h.reactions.filter((r) => r.feel === "cutoff").length,
        anonymizedNotes: [],
      })),
      meetingGoal: "스프린트 QA 범위 확정",
      lang: "ko",
    });

    if (
      koMediateRes.usedMock !== true ||
      koMediateRes.mediations.length !== mergedS12Pack.hotspots.length
    ) {
      throw new Error("[S13] KO /api/mediate mismatch");
    }
    const koMedStr = JSON.stringify(koMediateRes);
    if (/수빈|도훈|채원/.test(koMedStr) || THEORY_LEAK_RE.test(koMedStr)) {
      throw new Error(
        `[S13] Speaker name or theory token leaked in KO mediation: ${koMedStr}`,
      );
    }

    const pilotEn = presetMap["pilot-direction"].transcriptEn;
    const pilotEnTurns = parseTranscript(pilotEn).turns;
    const pilotEnAnalysis = await postJson("/api/analyze", {
      transcript: pilotEn,
      focusPerson: "Taeyun",
      meetingGoal: presetMap["pilot-direction"].meetingGoalEn,
      lang: "en",
    });
    const peerPktsEn = createSamplePeerPackets(
      pilotEnTurns,
      "pilot-direction",
      "Taeyun",
      pilotEnAnalysis,
      "en",
    );
    const mergedEnPack = buildMergedRashomonPack({
      packets: peerPktsEn,
      selfPacket: createBlindPinPacket({
        turns: pilotEnTurns,
        speaker: "Taeyun",
        prediction: {
          predictedDissentClosed: "1",
          predictedQuietSpeaker: "Hyunah",
          intendedStance: "Keep schedule & decide",
          intendedNote: "Locked the office lounge quickly for the date",
          markedTurnIds: ["turn-6"],
          pinFeels: { "turn-6": "aligned" },
          peekedTranscript: false,
        },
      }),
      turns: pilotEnTurns,
      analysis: pilotEnAnalysis,
      lang: "en",
    });

    const enMediateRes = await postJson("/api/mediate", {
      transcript: pilotEn,
      hotspots: mergedEnPack.hotspots.map((h) => ({
        id: h.id,
        timestampStart: h.timestampStart,
        timestampEnd: h.timestampEnd,
        turnIds: h.turnIds,
        divergenceType: h.divergenceType,
        falseConsensusQuote: h.falseConsensusQuote,
        alignedCount: h.reactions.filter((r) => r.feel === "aligned").length,
        unresolvedCount: h.reactions.filter((r) => r.feel === "unresolved").length,
        cutoffCount: h.reactions.filter((r) => r.feel === "cutoff").length,
        anonymizedNotes: [],
      })),
      meetingGoal: presetMap["pilot-direction"].meetingGoalEn,
      lang: "en",
    });

    if (
      enMediateRes.usedMock !== true ||
      enMediateRes.mediations.length !== mergedEnPack.hotspots.length
    ) {
      throw new Error("[S13] EN /api/mediate mismatch");
    }
    const enMedStr = JSON.stringify(enMediateRes);
    if (
      /\b(Taeyun|Jisu|Minjun|Hyunah)\b/i.test(enMedStr) ||
      THEORY_LEAK_RE.test(enMedStr)
    ) {
      throw new Error(
        `[S13] Speaker name or theory token leaked in EN mediation: ${enMedStr}`,
      );
    }

    rows.push(
      `[PASS] S13 (api-mediate) KO=${koMediateRes.mediations.length} EN=${enMediateRes.mediations.length} identity_protected=OK`,
    );
  }

  // S14: Multi-Format Normalization & Deterministic Cadence Analysis
  {
    const zoomVtt = `WEBVTT

1
00:01:05.000 --> 00:01:12.500
Alex: Let's review the release checklist before locking Friday.

2
00:01:14.200 --> 00:01:20.000
Mina: Sounds good, though staging metrics still look noisy.

3
00:03:05.000 --> 00:03:11.000
Alex: We can monitor staging right after deploy.`;

    const teamsVtt = `WEBVTT

00:00:12.000 --> 00:00:18.000
<v Dana>We need one fallback check before launch.</v>

00:00:20.000 --> 00:00:25.500
<v Leo>Agreed, let's add a smoke test.</v>

00:02:10.000 --> 00:02:15.000
<v Dana>Okay, locking the release slot now.</v>`;

    const srtSample =
      "\uFEFF" +
      [
        "1",
        "00:00:10,000 --> 00:00:15,500",
        "Hana: Let's freeze scope for Friday.",
        "",
        "2",
        "00:00:18,000 --> 00:00:22,000",
        "Joon: Wait, what about mobile QA?",
        "We still have two open regressions.",
        "",
        "3",
        "00:02:05,000 --> 00:02:10,000",
        "Hana: We can triage regressions tomorrow morning.",
      ].join("\r\n");

    const clovaSample = `참석자 1 04:12
오늘 회의에서는 파일럿 일정부터 확정하겠습니다.

참석자 2 04:30
검증 기준이 아직 안 정해졌는데 바로 가도 될까요?

참석자 1 06:15
네, 파일럿 돌리면서 같이 보완하죠.`;

    const formatCases = [
      {
        name: "zoom-vtt",
        raw: zoomVtt,
        expectedSpeakers: ["Alex", "Mina"],
        expectedTimestamps: ["01:05", "01:14", "03:05"],
      },
      {
        name: "teams-vtt",
        raw: teamsVtt,
        expectedSpeakers: ["Dana", "Leo"],
        expectedTimestamps: ["00:12", "00:20", "02:10"],
      },
      {
        name: "srt",
        raw: srtSample,
        expectedSpeakers: ["Hana", "Joon"],
        expectedTimestamps: ["00:10", "00:18", "02:05"],
      },
      {
        name: "clova",
        raw: clovaSample,
        expectedSpeakers: ["참석자 1", "참석자 2"],
        expectedTimestamps: ["04:12", "04:30", "06:15"],
      },
    ];

    for (const fc of formatCases) {
      const detected = detectTranscriptFormat(fc.raw);
      if (detected !== fc.name) {
        throw new Error(
          `[S14] Expected format ${fc.name}, got ${detected}`,
        );
      }
      const norm = normalizeTranscript(fc.raw, detected);
      if (norm.cueCount !== 3 || !norm.text.includes("[")) {
        throw new Error(
          `[S14] Unexpected normalizeTranscript output for ${fc.name}: cueCount=${norm.cueCount}`,
        );
      }
      const parsedFmt = parseTranscript(fc.raw);
      if (parsedFmt.turns.length !== 3) {
        throw new Error(
          `[S14] Expected 3 parsed turns for ${fc.name}, got ${parsedFmt.turns.length}`,
        );
      }
      for (let i = 0; i < 3; i += 1) {
        if (parsedFmt.turns[i].timestamp !== fc.expectedTimestamps[i]) {
          throw new Error(
            `[S14] Timestamp mismatch in ${fc.name}[${i}]: ${parsedFmt.turns[i].timestamp}`,
          );
        }
      }
      const speakerNames = parsedFmt.speakers.map((s) => s.name);
      for (const expectedSp of fc.expectedSpeakers) {
        if (!speakerNames.includes(expectedSp)) {
          throw new Error(
            `[S14] Missing speaker ${expectedSp} in ${fc.name}: ${JSON.stringify(speakerNames)}`,
          );
        }
      }
      if (
        fc.name === "srt" &&
        !parsedFmt.turns[1].text.includes("two open regressions")
      ) {
        throw new Error("[S14] SRT multiline cue merge failed");
      }
    }

    for (const preset of TRANSCRIPT_PRESETS) {
      for (const raw of [preset.transcriptKo, preset.transcriptEn]) {
        const fmt = detectTranscriptFormat(raw);
        if (fmt !== "standard") {
          throw new Error(
            `[S14] Preset ${preset.id} detected as ${fmt} instead of standard`,
          );
        }
        const norm = normalizeTranscript(raw);
        if (norm.cueCount !== 0 || norm.text !== raw) {
          throw new Error(
            `[S14] Standard preset ${preset.id} was unexpectedly modified by normalizeTranscript`,
          );
        }
      }
    }

    const pilotTurns = parseTranscript(presetMap["pilot-direction"].transcriptKo).turns;
    const phasesA = computeCadencePhases(pilotTurns);
    const phasesB = computeCadencePhases(pilotTurns);
    if (JSON.stringify(phasesA) !== JSON.stringify(phasesB)) {
      throw new Error("[S14] computeCadencePhases is not deterministic");
    }
    if (phasesA.length < 1 || phasesA.length > 5) {
      throw new Error(
        `[S14] Expected 1..5 cadence phases, got ${phasesA.length}`,
      );
    }
    for (let i = 0; i < phasesA.length; i += 1) {
      const ph = phasesA[i];
      if (!/^P0[1-5]$/.test(ph.code)) {
        throw new Error(`[S14] Non-neutral phase code: ${ph.code}`);
      }
      if (i === 0 && ph.startIdx !== 0) {
        throw new Error(`[S14] First phase does not start at 0: ${ph.startIdx}`);
      }
      if (i > 0 && ph.startIdx !== phasesA[i - 1].endIdx + 1) {
        throw new Error("[S14] Non-contiguous cadence phases");
      }
      if (i === phasesA.length - 1 && ph.endIdx !== pilotTurns.length - 1) {
        throw new Error("[S14] Last phase does not reach final turn");
      }
    }

    const beats = computeCadenceBeats(pilotTurns);
    if (beats.length !== pilotTurns.length) {
      throw new Error("[S14] computeCadenceBeats length mismatch");
    }
    for (const beat of beats) {
      if (
        beat.density < 0 ||
        beat.density > 1 ||
        beat.tempo < 0 ||
        beat.tempo > 1 ||
        typeof beat.isSwitch !== "boolean"
      ) {
        throw new Error(`[S14] Invalid beat metrics: ${JSON.stringify(beat)}`);
      }
    }

    const shares = computeSpeakerShares(pilotTurns);
    const charShareSum = shares.reduce((acc, s) => acc + s.charShare, 0);
    const turnShareSum = shares.reduce((acc, s) => acc + s.turnShare, 0);
    if (
      shares.length !== 4 ||
      Math.abs(charShareSum - 1) > 0.01 ||
      Math.abs(turnShareSum - 1) > 0.01
    ) {
      throw new Error(
        `[S14] Invalid speaker shares: count=${shares.length}, char=${charShareSum}, turn=${turnShareSum}`,
      );
    }

    rows.push(
      `[PASS] S14 (format-normalization-cadence) formats=4 standard_presets=8 phases=${phasesA.length} beats=${beats.length} shares=${shares.length}`,
    );
  }

  // S15: P0-1 Unmarked Integrity, P0-2 Small-Team Sealing & CSV Aggregator Roundtrip
  {
    const TIMESTAMP_PATTERN = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
    const HEADCOUNT_LEAK_RE =
      /(?:\b\d+\s*(?:participants?|speakers?|members?|reads?|recalls?|aligned|split|unresolved|strained|merged|people|persons?|of\s+\d+)\b|\d+\s*(?:명|인)\b|\d+\s*(?:명|인)(?=[\s.,)의은는이가을를에과와]|$)|\b\d+\s*[:/]\s*\d+\b|\b(?:multiple|single|sole|unanimous)\s+(?:blind\s+)?(?:recalls?|reads?|pins?)\b|(?:단독|복수의|다수의|만장일치)\s*(?:블라인드\s*)?(?:회상|시선|핀|표시|재검토|합의)?)/i;
    const RATIO_LEAK_RE = /\d+\s*:\s*\d+/;

    const containsHeadcountLeak = (text) => {
      const withoutTimestamps = text.replace(TIMESTAMP_PATTERN, " ");
      return HEADCOUNT_LEAK_RE.test(withoutTimestamps);
    };

    // F10: Verify containsHeadcountLeak in src/app/api/mediate/route.ts (source + compiled regexes + local guard)
    const mediateRouteSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "app", "api", "mediate", "route.ts"),
      "utf8",
    );
    if (
      !mediateRouteSrc.includes("export function containsHeadcountLeak(") ||
      !mediateRouteSrc.includes("containsHeadcountLeak(cleanTitle)") ||
      !mediateRouteSrc.includes("containsHeadcountLeak(cleanSummary)") ||
      !mediateRouteSrc.includes("containsHeadcountLeak(cleanBridge)") ||
      !mediateRouteSrc.includes("containsHeadcountLeak(cleanIllusion)")
    ) {
      throw new Error(
        "[S15] F10 guard containsHeadcountLeak missing or unwired in src/app/api/mediate/route.ts",
      );
    }
    const tsMatch = mediateRouteSrc.match(
      /const TIMESTAMP_PATTERN\s*=\s*\/(.+)\/([a-z]*);/,
    );
    const leakMatch = mediateRouteSrc.match(
      /const HEADCOUNT_LEAK_RE\s*=\s*\/(.+)\/([a-z]*);/,
    );
    if (!tsMatch || !leakMatch) {
      throw new Error(
        "[S15] F10 could not extract TIMESTAMP_PATTERN / HEADCOUNT_LEAK_RE from mediate/route.ts",
      );
    }
    const routeTsPattern = new RegExp(tsMatch[1], tsMatch[2]);
    const routeLeakRe = new RegExp(leakMatch[1], leakMatch[2]);
    const routeContainsHeadcountLeak = (text) =>
      routeLeakRe.test(text.replace(routeTsPattern, " "));

    const f10Positives = [
      "2명이 반대",
      "2 of 3 recalls",
      "2:1 split",
      "3 aligned",
      "2/3 disagreed",
      "multiple blind recalls flagged this",
      "a single recall noted tension",
      "unanimous reads agreed",
      "복수의 블라인드 회상에서 지목됨",
      "단독 표시된 구간",
    ];
    const f10Negatives = [
      "04:12–05:40 구간에서 의견이 엇갈렸습니다",
      "01:05:10–01:06:20 release checklist alignment",
    ];
    for (const sample of f10Positives) {
      if (!containsHeadcountLeak(sample) || !routeContainsHeadcountLeak(sample)) {
        throw new Error(
          `[S15] F10 failed to detect headcount/ratio leak: "${sample}"`,
        );
      }
    }
    for (const cleanSample of f10Negatives) {
      if (
        containsHeadcountLeak(cleanSample) ||
        routeContainsHeadcountLeak(cleanSample)
      ) {
        throw new Error(
          `[S15] F10 false positive on timestamped text: "${cleanSample}"`,
        );
      }
    }

    const assertNoSmallTeamLeak = (
      label,
      text,
      speakerRe,
      knownTimestamps,
    ) => {
      if (typeof text !== "string" || !text.trim()) {
        throw new Error(`[S15] Empty mediated text in ${label}`);
      }
      if (speakerRe.test(text)) {
        throw new Error(`[S15] Speaker name leaked in ${label}: "${text}"`);
      }
      if (THEORY_LEAK_RE.test(text)) {
        throw new Error(`[S15] Theory token leaked in ${label}: "${text}"`);
      }
      if (containsHeadcountLeak(text) || routeContainsHeadcountLeak(text)) {
        throw new Error(
          `[S15] Headcount/ratio wording leaked in ${label}: "${text}"`,
        );
      }
      let scrubbedTs = text;
      for (const ts of knownTimestamps) {
        if (ts) scrubbedTs = scrubbedTs.split(ts).join("<TS>");
      }
      if (RATIO_LEAK_RE.test(scrubbedTs)) {
        throw new Error(`[S15] Ratio pattern leaked in ${label}: "${text}"`);
      }
    };

    // P0-1: Unmarked participant must stay feel="unmarked", explicit=false (never fabricated as "aligned")
    const s15Turns = parseTranscript(AD_HOC_KO).turns;
    const s15Analysis = await postJson("/api/analyze", {
      transcript: AD_HOC_KO,
      focusPerson: "채원",
      meetingGoal: "스프린트 QA 범위 확정",
      lang: "ko",
    });

    const subinPkt = createBlindPinPacket({
      turns: s15Turns,
      speaker: "수빈",
      prediction: {
        predictedDissentClosed: "0",
        predictedQuietSpeaker: "",
        intendedStance: "빠른 결정",
        intendedNote: "핵심 결제 3개로 깔끔하게 배포하기로 합의됨",
        markedTurnIds: ["turn-7"],
        pinFeels: { "turn-7": "aligned" },
        peekedTranscript: false,
      },
    });
    const dohunPkt = createBlindPinPacket({
      turns: s15Turns,
      speaker: "도훈",
      prediction: {
        predictedDissentClosed: "0",
        predictedQuietSpeaker: "",
        intendedStance: "흐름 확인",
        intendedNote: "초반 QA 범위만 짚었음",
        markedTurnIds: ["turn-1"],
        pinFeels: { "turn-1": "aligned" },
        peekedTranscript: false,
      },
    });
    const chaewonPkt = createBlindPinPacket({
      turns: s15Turns,
      speaker: "채원",
      prediction: {
        predictedDissentClosed: "1",
        predictedQuietSpeaker: "채원",
        intendedStance: "우려 전달",
        intendedNote: "로그인 예외 케이스 언급 없이 배포로 닫힘",
        markedTurnIds: ["turn-7"],
        pinFeels: { "turn-7": "cutoff" },
        peekedTranscript: false,
      },
    });

    const realMerged = buildMergedRashomonPack({
      packets: [subinPkt, dohunPkt],
      selfPacket: chaewonPkt,
      turns: s15Turns,
      analysis: s15Analysis,
      lang: "ko",
    });
    if (realMerged.origin !== "real-merged") {
      throw new Error(
        `[S15] Expected origin='real-merged', got '${realMerged.origin}'`,
      );
    }
    const targetHs = realMerged.hotspots.find((h) =>
      h.turnIds.includes("turn-7"),
    );
    if (!targetHs) {
      throw new Error("[S15] Missing hotspot covering turn-7");
    }
    const dohunReaction = targetHs.reactions.find((r) => r.speaker === "도훈");
    const subinReaction = targetHs.reactions.find((r) => r.speaker === "수빈");
    const chaewonReaction = targetHs.reactions.find((r) => r.speaker === "채원");
    if (
      !dohunReaction ||
      dohunReaction.feel !== "unmarked" ||
      dohunReaction.explicit !== false
    ) {
      throw new Error(
        `[S15] P0-1 failed: unmarked speaker fabricated as ${JSON.stringify(dohunReaction)}`,
      );
    }
    if (
      !subinReaction ||
      subinReaction.feel !== "aligned" ||
      subinReaction.explicit !== true ||
      !chaewonReaction ||
      chaewonReaction.feel !== "cutoff" ||
      chaewonReaction.explicit !== true
    ) {
      throw new Error(
        `[S15] P0-1 explicit flags mismatch on pinned speakers`,
      );
    }

    const hsCounts = getHotspotCounts(targetHs);
    if (
      hsCounts.aligned !== 1 ||
      hsCounts.unresolved !== 0 ||
      hsCounts.cutoff !== 1 ||
      hsCounts.unmarked !== 1 ||
      hsCounts.explicitTotal !== 2 ||
      hsCounts.total !== 3 ||
      !isHotspotSplit(targetHs)
    ) {
      throw new Error(
        `[S15] getHotspotCounts/isHotspotSplit mismatch: ${JSON.stringify(hsCounts)}`,
      );
    }

    const simMerged = buildMergedRashomonPack({
      packets: [subinPkt, dohunPkt],
      selfPacket: chaewonPkt,
      turns: s15Turns,
      analysis: s15Analysis,
      lang: "ko",
      origin: "simulated-merged",
    });
    if (simMerged.origin !== "simulated-merged") {
      throw new Error(
        `[S15] Expected origin='simulated-merged', got '${simMerged.origin}'`,
      );
    }

    const fallbackPack = buildMergedRashomonPack({
      packets: [
        createBlindPinPacket({
          turns: s15Turns,
          speaker: "수빈",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
        }),
      ],
      turns: s15Turns,
      analysis: s15Analysis,
      lang: "ko",
    });
    const fallback3pPack = buildMergedRashomonPack({
      packets: [
        createBlindPinPacket({
          turns: s15Turns,
          speaker: "수빈",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
        }),
        createBlindPinPacket({
          turns: s15Turns,
          speaker: "도훈",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
        }),
      ],
      selfPacket: createBlindPinPacket({
        turns: s15Turns,
        speaker: "채원",
        prediction: {
          predictedDissentClosed: "0",
          predictedQuietSpeaker: "",
          intendedStance: "",
          intendedNote: "",
          markedTurnIds: [],
          pinFeels: {},
          peekedTranscript: false,
        },
      }),
      turns: s15Turns,
      analysis: s15Analysis,
      lang: "ko",
    });
    for (const [fbLabel, fbPack] of [
      ["fallbackPack-1p", fallbackPack],
      ["fallbackPack-3p", fallback3pPack],
    ]) {
      if (fbPack.origin !== "fallback" || fbPack.hotspots.length < 2) {
        throw new Error(
          `[S15] F6 expected 0-pin origin='fallback' with >=2 hotspots in ${fbLabel}, got origin='${fbPack.origin}', hotspots=${fbPack.hotspots.length}`,
        );
      }
      for (const h of fbPack.hotspots) {
        if (
          h.divergenceType !== "aligned-anchor" ||
          isHotspotSplit(h) ||
          isHotspotRevisit(h) ||
          h.reactions.length < 1
        ) {
          throw new Error(
            `[S15] F6 unexpected hotspot flags in ${fbLabel}/${h.id}: type=${h.divergenceType}`,
          );
        }
        for (const r of h.reactions) {
          if (r.feel !== "unmarked" || r.explicit !== false) {
            throw new Error(
              `[S15] F6 fabricated reaction in ${fbLabel}/${h.id}: ${JSON.stringify(r)}`,
            );
          }
        }
      }
    }

    // F1 & F2: 3-peer edge cases on AD_HOC_KO (buildMergedRashomonPack + computeRashomonSummary + POST /api/mediate)
    const koKnownTs = [
      ...new Set([
        ...s15Turns.map((t) => t.timestamp),
        ...realMerged.hotspots.flatMap((h) => [h.timestampStart, h.timestampEnd]),
      ]),
    ].sort((a, b) => b.length - a.length);
    const koSpeakerRe = /수빈|도훈|채원/;

    const makeAdHocPkt = (speaker, markedTurnIds, pinFeels, intendedNote = "") =>
      createBlindPinPacket({
        turns: s15Turns,
        speaker,
        prediction: {
          predictedDissentClosed: "0",
          predictedQuietSpeaker: "",
          intendedStance: "",
          intendedNote,
          markedTurnIds,
          pinFeels,
          peekedTranscript: false,
        },
      });

    const f1f2EdgeCases = [
      {
        name: "CaseA-unresolved-unmarked-unmarked",
        packets: [
          makeAdHocPkt("수빈", [], {}),
          makeAdHocPkt("도훈", [], {}),
        ],
        selfPacket: makeAdHocPkt(
          "채원",
          ["turn-7"],
          { "turn-7": "unresolved" },
          "로그인 예외 케이스 우려가 남았음",
        ),
        expectedSplitHotspotCount: 0,
        expectedIsSplit: false,
        expectedIsRevisit: true,
        expectedHiddenDissentCount: 1,
        expectedDivergenceType: "silent-dissent",
        forbiddenConsensusRe:
          /원만한 종결|합의된 흐름으로 기억|smooth closure|smooth agreement/i,
      },
      {
        name: "CaseB-aligned-unmarked-unmarked",
        packets: [
          makeAdHocPkt("도훈", [], {}),
          makeAdHocPkt("채원", [], {}),
        ],
        selfPacket: makeAdHocPkt(
          "수빈",
          ["turn-7"],
          { "turn-7": "aligned" },
          "핵심 결제 시나리오로 합의됨",
        ),
        expectedSplitHotspotCount: 0,
        expectedIsSplit: false,
        expectedIsRevisit: false,
        expectedHiddenDissentCount: 0,
        expectedDivergenceType: "aligned-anchor",
        forbiddenDivergenceType: "silent-dissent",
        forbiddenConsensusRe: null,
      },
      {
        name: "CaseC-cutoff-cutoff-cutoff",
        packets: [
          makeAdHocPkt("수빈", ["turn-4"], { "turn-4": "cutoff" }, "흐름이 끊겼음"),
          makeAdHocPkt("도훈", ["turn-4"], { "turn-4": "cutoff" }, "진입이 멈춤"),
        ],
        selfPacket: makeAdHocPkt(
          "채원",
          ["turn-4"],
          { "turn-4": "cutoff" },
          "말이 끊기고 넘어감",
        ),
        expectedSplitHotspotCount: 0,
        expectedIsSplit: false,
        expectedIsRevisit: true,
        expectedHiddenDissentCount: 1,
        expectedDivergenceType: "salience-split",
        forbiddenConsensusRe:
          /원만한 종결|합의된 흐름|합의 기억|smooth agreement/i,
      },
    ];

    for (const ec of f1f2EdgeCases) {
      const ecPack = buildMergedRashomonPack({
        packets: ec.packets,
        selfPacket: ec.selfPacket,
        turns: s15Turns,
        analysis: s15Analysis,
        lang: "ko",
      });
      if (ecPack.hotspots.length !== 1) {
        throw new Error(
          `[S15] ${ec.name}: expected 1 hotspot, got ${ecPack.hotspots.length}`,
        );
      }
      const h = ecPack.hotspots[0];
      const ecSummary = computeRashomonSummary(
        ecPack,
        ec.selfPacket.markedTurnIds,
        ec.selfPacket.pinFeels,
        ec.selfPacket.speaker,
      );
      if (
        ecSummary.splitHotspotCount !== ec.expectedSplitHotspotCount ||
        isHotspotSplit(h) !== ec.expectedIsSplit ||
        isHotspotRevisit(h) !== ec.expectedIsRevisit ||
        ecSummary.hiddenDissentCount !== ec.expectedHiddenDissentCount
      ) {
        throw new Error(
          `[S15] ${ec.name}: summary/flag mismatch: summary=${JSON.stringify(ecSummary)}, split=${isHotspotSplit(h)}, revisit=${isHotspotRevisit(h)}`,
        );
      }
      if (
        h.divergenceType !== ec.expectedDivergenceType ||
        (ec.forbiddenDivergenceType &&
          h.divergenceType === ec.forbiddenDivergenceType)
      ) {
        throw new Error(
          `[S15] ${ec.name}: expected divergenceType='${ec.expectedDivergenceType}', got '${h.divergenceType}'`,
        );
      }

      const ecMedRes = await postJson("/api/mediate", {
        transcript: AD_HOC_KO,
        hotspots: ecPack.hotspots.map((item) => {
          const cnt = getHotspotCounts(item);
          return {
            id: item.id,
            timestampStart: item.timestampStart,
            timestampEnd: item.timestampEnd,
            turnIds: item.turnIds,
            divergenceType: item.divergenceType,
            falseConsensusQuote: item.falseConsensusQuote,
            alignedCount: cnt.aligned,
            unresolvedCount: cnt.unresolved,
            cutoffCount: cnt.cutoff,
            anonymizedNotes: [],
          };
        }),
        meetingGoal: "스프린트 QA 범위 확정",
        lang: "ko",
      });
      if (ecMedRes.usedMock !== true || ecMedRes.mediations.length !== 1) {
        throw new Error(`[S15] ${ec.name}: invalid /api/mediate response`);
      }
      const ecMed = ecMedRes.mediations[0];

      const ecKnownTs = [
        ...new Set([
          ...koKnownTs,
          h.timestampStart,
          h.timestampEnd,
        ]),
      ].sort((a, b) => b.length - a.length);

      assertNoSmallTeamLeak(
        `${ec.name}.pack.roomConsensusIllusion`,
        ecPack.roomConsensusIllusion,
        koSpeakerRe,
        ecKnownTs,
      );
      assertNoSmallTeamLeak(
        `${ec.name}.pack.mediatedSummary`,
        h.mediatedSummary,
        koSpeakerRe,
        ecKnownTs,
      );
      assertNoSmallTeamLeak(
        `${ec.name}.api.roomConsensusIllusion`,
        ecMedRes.roomConsensusIllusion,
        koSpeakerRe,
        ecKnownTs,
      );
      assertNoSmallTeamLeak(
        `${ec.name}.api.title`,
        ecMed.title,
        koSpeakerRe,
        ecKnownTs,
      );
      assertNoSmallTeamLeak(
        `${ec.name}.api.mediatedSummary`,
        ecMed.mediatedSummary,
        koSpeakerRe,
        ecKnownTs,
      );
      assertNoSmallTeamLeak(
        `${ec.name}.api.bridgeQuestion`,
        ecMed.bridgeQuestion,
        koSpeakerRe,
        ecKnownTs,
      );

      if (ec.forbiddenConsensusRe) {
        for (const [field, val] of [
          ["pack.mediatedSummary", h.mediatedSummary],
          ["pack.roomConsensusIllusion", ecPack.roomConsensusIllusion],
          ["api.mediatedSummary", ecMed.mediatedSummary],
          ["api.roomConsensusIllusion", ecMedRes.roomConsensusIllusion],
        ]) {
          if (ec.forbiddenConsensusRe.test(val)) {
            throw new Error(
              `[S15] ${ec.name}: fabricated consensus phrase in ${field}: "${val}"`,
            );
          }
        }
      }
    }

    // Residual 1 & 4: Mixed hotspots (1 true split + 1 revisit-only) — verify exact splitHotspotCount === 1,
    // accurate roomConsensusIllusion (no inflated "2 divergent" count), and ZERO cardinality hints
    {
      const mixedPack = buildMergedRashomonPack({
        packets: [
          makeAdHocPkt("수빈", ["turn-1"], { "turn-1": "aligned" }),
          makeAdHocPkt("도훈", ["turn-1"], { "turn-1": "unresolved" }),
        ],
        selfPacket: makeAdHocPkt("채원", ["turn-7"], { "turn-7": "cutoff" }),
        turns: s15Turns,
        analysis: s15Analysis,
        lang: "ko",
      });
      if (mixedPack.hotspots.length !== 2) {
        throw new Error(
          `[S15] mixed-hotspots: expected 2 hotspots, got ${mixedPack.hotspots.length}`,
        );
      }
      const mixedSummary = computeRashomonSummary(
        mixedPack,
        ["turn-7"],
        { "turn-7": "cutoff" },
        "채원",
      );
      if (
        mixedSummary.splitHotspotCount !== 1 ||
        mixedSummary.hiddenDissentCount !== 2
      ) {
        throw new Error(
          `[S15] mixed-hotspots: expected split=1 & hidden=2, got split=${mixedSummary.splitHotspotCount}, hidden=${mixedSummary.hiddenDissentCount}`,
        );
      }
      if (/인식\s*분기\s*2개|2\s*divergent/i.test(mixedPack.roomConsensusIllusion)) {
        throw new Error(
          `[S15] mixed-hotspots: inflated split count in pack roomConsensusIllusion: "${mixedPack.roomConsensusIllusion}"`,
        );
      }
      const mixedMedRes = await postJson("/api/mediate", {
        transcript: AD_HOC_KO,
        hotspots: mixedPack.hotspots.map((mh) => {
          const c = getHotspotCounts(mh);
          return {
            id: mh.id,
            timestampStart: mh.timestampStart,
            timestampEnd: mh.timestampEnd,
            turnIds: mh.turnIds,
            divergenceType: mh.divergenceType,
            falseConsensusQuote: mh.falseConsensusQuote,
            alignedCount: c.aligned,
            unresolvedCount: c.unresolved,
            cutoffCount: c.cutoff,
            anonymizedNotes: [],
          };
        }),
        meetingGoal: "스프린트 QA 범위 확정",
        lang: "ko",
      });
      if (/인식\s*분기\s*2개|2\s*divergent/i.test(mixedMedRes.roomConsensusIllusion)) {
        throw new Error(
          `[S15] mixed-hotspots: inflated split count in api roomConsensusIllusion: "${mixedMedRes.roomConsensusIllusion}"`,
        );
      }
      assertNoSmallTeamLeak(
        "mixed.pack.roomConsensusIllusion",
        mixedPack.roomConsensusIllusion,
        koSpeakerRe,
        koKnownTs,
      );
      assertNoSmallTeamLeak(
        "mixed.api.roomConsensusIllusion",
        mixedMedRes.roomConsensusIllusion,
        koSpeakerRe,
        koKnownTs,
      );
      for (const mh of mixedPack.hotspots) {
        assertNoSmallTeamLeak(
          `mixed.pack.${mh.id}.title`,
          mh.title,
          koSpeakerRe,
          koKnownTs,
        );
        assertNoSmallTeamLeak(
          `mixed.pack.${mh.id}.mediatedSummary`,
          mh.mediatedSummary,
          koSpeakerRe,
          koKnownTs,
        );
      }
      for (const mm of mixedMedRes.mediations) {
        assertNoSmallTeamLeak(
          `mixed.api.${mm.hotspotId}.title`,
          mm.title,
          koSpeakerRe,
          koKnownTs,
        );
        assertNoSmallTeamLeak(
          `mixed.api.${mm.hotspotId}.mediatedSummary`,
          mm.mediatedSummary,
          koSpeakerRe,
          koKnownTs,
        );
      }
    }

    // F5: Exclude hash-mismatched ("deadbeef") and self-duplicate speaker packets from both reactions & pin clusters
    {
      const validSubin = makeAdHocPkt("수빈", ["turn-7"], { "turn-7": "aligned" }, "결제 3개 합의");
      const validDohun = makeAdHocPkt("도훈", [], {});
      const validChaewon = makeAdHocPkt("채원", ["turn-7"], { "turn-7": "cutoff" }, "채원 본인 핀");
      const hashMismatchPkt = {
        ...makeAdHocPkt("외부인", ["turn-1"], { "turn-1": "cutoff" }, "F5_EXCLUDED_HASH_NOTE"),
        transcriptHash: "deadbeef",
      };
      const selfDupPkt = makeAdHocPkt(
        "채원",
        ["turn-2"],
        { "turn-2": "unresolved" },
        "F5_EXCLUDED_SELF_DUP_NOTE",
      );

      const f5Pack = buildMergedRashomonPack({
        packets: [validSubin, hashMismatchPkt, validDohun, selfDupPkt],
        selfPacket: validChaewon,
        turns: s15Turns,
        analysis: s15Analysis,
        lang: "ko",
      });
      const allTurnIds = f5Pack.hotspots.flatMap((h) => h.turnIds);
      const allSpeakersInReactions = f5Pack.hotspots.flatMap((h) =>
        h.reactions.map((r) => r.speaker),
      );
      const f5Serialized = JSON.stringify(f5Pack);
      if (
        f5Pack.participantCount !== 3 ||
        f5Pack.hotspots.length !== 1 ||
        allTurnIds.includes("turn-1") ||
        allTurnIds.includes("turn-2") ||
        allSpeakersInReactions.includes("외부인") ||
        f5Pack.hotspots[0].reactions.length !== 3 ||
        f5Pack.hotspots[0].reactions.find((r) => r.speaker === "채원")?.feel !== "cutoff" ||
        f5Serialized.includes("F5_EXCLUDED_HASH_NOTE") ||
        f5Serialized.includes("F5_EXCLUDED_SELF_DUP_NOTE")
      ) {
        throw new Error(
          `[S15] F5 failed to exclude hash-mismatch or self-duplicate packet: count=${f5Pack.participantCount}, hotspots=${f5Pack.hotspots.length}, turns=${JSON.stringify(allTurnIds)}`,
        );
      }
    }

    // P0-2: Zero speaker names & zero headcounts/ratios in default merged output and /api/mediate (KO + EN)

    assertNoSmallTeamLeak(
      "realMerged.roomConsensusIllusion",
      realMerged.roomConsensusIllusion,
      koSpeakerRe,
      koKnownTs,
    );
    for (const h of realMerged.hotspots) {
      assertNoSmallTeamLeak(
        `realMerged.${h.id}.title`,
        h.title,
        koSpeakerRe,
        koKnownTs,
      );
      assertNoSmallTeamLeak(
        `realMerged.${h.id}.mediatedSummary`,
        h.mediatedSummary,
        koSpeakerRe,
        koKnownTs,
      );
      assertNoSmallTeamLeak(
        `realMerged.${h.id}.bridgeQuestion`,
        h.bridgeQuestion,
        koSpeakerRe,
        koKnownTs,
      );
    }

    const koMedRes = await postJson("/api/mediate", {
      transcript: AD_HOC_KO,
      hotspots: realMerged.hotspots.map((h) => ({
        id: h.id,
        timestampStart: h.timestampStart,
        timestampEnd: h.timestampEnd,
        turnIds: h.turnIds,
        divergenceType: h.divergenceType,
        falseConsensusQuote: h.falseConsensusQuote,
        alignedCount: h.reactions.filter((r) => r.feel === "aligned").length,
        unresolvedCount: h.reactions.filter((r) => r.feel === "unresolved").length,
        cutoffCount: h.reactions.filter((r) => r.feel === "cutoff").length,
        anonymizedNotes: [],
      })),
      meetingGoal: "스프린트 QA 범위 확정",
      lang: "ko",
    });
    assertNoSmallTeamLeak(
      "koMediate.roomConsensusIllusion",
      koMedRes.roomConsensusIllusion,
      koSpeakerRe,
      koKnownTs,
    );
    for (const med of koMedRes.mediations) {
      assertNoSmallTeamLeak(
        `koMediate.${med.hotspotId}.title`,
        med.title,
        koSpeakerRe,
        koKnownTs,
      );
      assertNoSmallTeamLeak(
        `koMediate.${med.hotspotId}.mediatedSummary`,
        med.mediatedSummary,
        koSpeakerRe,
        koKnownTs,
      );
      assertNoSmallTeamLeak(
        `koMediate.${med.hotspotId}.bridgeQuestion`,
        med.bridgeQuestion,
        koSpeakerRe,
        koKnownTs,
      );
    }

    const pilotEnRaw = presetMap["pilot-direction"].transcriptEn;
    const pilotEnTurns = parseTranscript(pilotEnRaw).turns;
    const pilotEnAnalysis = await postJson("/api/analyze", {
      transcript: pilotEnRaw,
      focusPerson: "Taeyun",
      meetingGoal: presetMap["pilot-direction"].meetingGoalEn,
      lang: "en",
    });
    const pilotEnPeers = createSamplePeerPackets(
      pilotEnTurns,
      "pilot-direction",
      "Taeyun",
      pilotEnAnalysis,
      "en",
    );
    const enMerged = buildMergedRashomonPack({
      packets: pilotEnPeers,
      selfPacket: createBlindPinPacket({
        turns: pilotEnTurns,
        speaker: "Taeyun",
        prediction: {
          predictedDissentClosed: "1",
          predictedQuietSpeaker: "Hyunah",
          intendedStance: "Keep schedule & decide",
          intendedNote: "Aligned on the office lounge",
          markedTurnIds: ["turn-6"],
          pinFeels: { "turn-6": "aligned" },
          peekedTranscript: false,
        },
      }),
      turns: pilotEnTurns,
      analysis: pilotEnAnalysis,
      lang: "en",
    });
    const enKnownTs = [
      ...new Set([
        ...pilotEnTurns.map((t) => t.timestamp),
        ...enMerged.hotspots.flatMap((h) => [h.timestampStart, h.timestampEnd]),
      ]),
    ].sort((a, b) => b.length - a.length);
    const enSpeakerRe = /\b(Taeyun|Jisu|Minjun|Hyunah)\b/i;

    assertNoSmallTeamLeak(
      "enMerged.roomConsensusIllusion",
      enMerged.roomConsensusIllusion,
      enSpeakerRe,
      enKnownTs,
    );
    for (const h of enMerged.hotspots) {
      assertNoSmallTeamLeak(
        `enMerged.${h.id}.title`,
        h.title,
        enSpeakerRe,
        enKnownTs,
      );
      assertNoSmallTeamLeak(
        `enMerged.${h.id}.mediatedSummary`,
        h.mediatedSummary,
        enSpeakerRe,
        enKnownTs,
      );
      assertNoSmallTeamLeak(
        `enMerged.${h.id}.bridgeQuestion`,
        h.bridgeQuestion,
        enSpeakerRe,
        enKnownTs,
      );
    }

    const enMedRes = await postJson("/api/mediate", {
      transcript: pilotEnRaw,
      hotspots: enMerged.hotspots.map((h) => ({
        id: h.id,
        timestampStart: h.timestampStart,
        timestampEnd: h.timestampEnd,
        turnIds: h.turnIds,
        divergenceType: h.divergenceType,
        falseConsensusQuote: h.falseConsensusQuote,
        alignedCount: h.reactions.filter((r) => r.feel === "aligned").length,
        unresolvedCount: h.reactions.filter((r) => r.feel === "unresolved").length,
        cutoffCount: h.reactions.filter((r) => r.feel === "cutoff").length,
        anonymizedNotes: [],
      })),
      meetingGoal: presetMap["pilot-direction"].meetingGoalEn,
      lang: "en",
    });
    assertNoSmallTeamLeak(
      "enMediate.roomConsensusIllusion",
      enMedRes.roomConsensusIllusion,
      enSpeakerRe,
      enKnownTs,
    );
    for (const med of enMedRes.mediations) {
      assertNoSmallTeamLeak(
        `enMediate.${med.hotspotId}.title`,
        med.title,
        enSpeakerRe,
        enKnownTs,
      );
      assertNoSmallTeamLeak(
        `enMediate.${med.hotspotId}.mediatedSummary`,
        med.mediatedSummary,
        enSpeakerRe,
        enKnownTs,
      );
      assertNoSmallTeamLeak(
        `enMediate.${med.hotspotId}.bridgeQuestion`,
        med.bridgeQuestion,
        enSpeakerRe,
        enKnownTs,
      );
    }

    // CSV aggregator roundtrip test in os.tmpdir()
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mm-verify-csv-"));
    try {
      const legacyV121 = {
        exportedAt: "2026-12-10T10:00:00.000Z",
        version: "mm-study-v1",
        studyCondition: "C1",
        participantId: "P01",
        lang: "ko",
        presetId: "pilot-direction",
        transcriptHash: "d65bfc63",
        turnCount: 19,
        focusPerson: "SECRET_LEGACY_SPEAKER",
        mirrorMode: "solo",
        mediationMode: "mediated",
        mergedTeamPacketCount: 0,
        prediction: {
          predictedDissentClosed: "1",
          predictedQuietSpeaker: "현아",
          intendedStance: "일정 우선",
          intendedNote: "SECRET_LEGACY_INTENDED_NOTE",
          markedTurnIds: ["turn-6"],
          pinFeels: { "turn-6": "aligned" },
          peekedTranscript: false,
        },
        calibration: {
          alignedMomentIds: ["moment-1"],
          blindSpotMomentIds: ["moment-2"],
          selfFlaggedTurnIds: [],
          predictedDissentNum: 1,
          observedDissentCount: 2,
          dissentDelta: 1,
          quietSpeakerMatched: true,
        },
        rashomonSummary: {
          hotspotCount: 0,
          hiddenDissentCount: 0,
          alignedHotspotCount: 0,
          splitHotspotCount: 0,
          unseenByFocusCount: 0,
        },
        reflections: {
          "moment-1": {
            stance: "confirmed",
            intent: "",
            context: "",
            refined: true,
          },
          "moment-2": {
            stance: "contested",
            intent: "",
            context: "SECRET_LEGACY_CONTESTED_NOTE",
          },
        },
        contestedAuditTrail: [
          {
            momentId: "moment-2",
            timestamp: "14:15-15:18",
            title: "m2",
            counterRationale: "SECRET_LEGACY_CONTESTED_NOTE",
          },
        ],
        chosenTrigger: null,
        checkIn: { outcome: "unset", note: "", saved: false },
        telemetry: {
          sessionStartedAt: "2026-12-10T09:50:00.000Z",
          stepEnteredAt: {},
          peekedTranscriptCount: 0,
          mediationToggleCount: 0,
          visitedRawPerspectives: false,
          contestedAttemptsBlocked: 0,
        },
      };

      const v122DupOld = {
        exportedAt: "2026-12-17T12:00:00.000Z",
        version: "mm-study-v1",
        sessionId: "sess-p02-a",
        teamId: "team-alpha",
        studyCondition: "C2",
        participantId: "P02",
        lang: "en",
        presetId: "pilot-direction",
        transcriptHash: "d65bfc63",
        turnCount: 19,
        focusPerson: "SECRET_P02_OLD_SPEAKER",
        mirrorMode: "rashomon",
        mediationMode: "mediated",
        packOrigin: "simulated-merged",
        mergedTeamPacketCount: 3,
        prediction: {
          predictedDissentClosed: "1",
          predictedQuietSpeaker: "Hyunah",
          intendedStance: "Speed",
          intendedNote: "",
          markedTurnIds: ["turn-6"],
          pinFeels: { "turn-6": "aligned" },
          peekedTranscript: false,
        },
        calibration: {
          alignedMomentIds: ["moment-1"],
          blindSpotMomentIds: ["moment-2", "moment-3"],
          selfFlaggedTurnIds: [],
          predictedDissentNum: 1,
          observedDissentCount: 2,
          dissentDelta: 1,
          quietSpeakerMatched: true,
        },
        rashomonSummary: {
          hotspotCount: 3,
          hiddenDissentCount: 2,
          alignedHotspotCount: 1,
          splitHotspotCount: 2,
          unseenByFocusCount: 1,
        },
        reflections: {},
        contestedAuditTrail: [],
        chosenTrigger: null,
        checkIn: { outcome: "missed", note: "", saved: true },
        postProbe: { G1: 2, G2: 2, G3: 2 },
        withinModeProbe: {
          mediated: { W1: 3, W2: 3, W3: 3, answeredAt: "2026-12-17T11:58:00.000Z" },
          raw: { W1: 2, W2: 2, W3: 2, answeredAt: "2026-12-17T11:59:00.000Z" },
          exposureOrder: ["mediated", "raw"],
        },
        telemetry: {
          sessionId: "sess-p02-a",
          teamId: "team-alpha",
          sessionStartedAt: "2026-12-17T11:50:00.000Z",
          stepEnteredAt: { "/predict": "2026-12-17T11:51:00.000Z" },
          firstPinAt: "2026-12-17T11:51:10.000Z",
          blindRecallCompletedAt: "2026-12-17T11:52:00.000Z",
          peekedTranscriptCount: 0,
          mediationToggleCount: 1,
          visitedRawPerspectives: true,
          contestedAttemptsBlocked: 1,
          lowEffortSubmitCount: 1,
          citationCount: 0,
          keyboardScrubUsed: false,
          pinJotCount: 0,
          bridgeCarriedCount: 0,
          packOrigin: "simulated-merged",
        },
      };

      const v122DupNew = {
        exportedAt: "2026-12-17T12:10:00.000Z",
        version: "mm-study-v1",
        sessionId: "sess-p02-a",
        teamId: "team-alpha",
        studyCondition: "C2",
        participantId: "P02",
        lang: "en",
        presetId: "pilot-direction",
        transcriptHash: "d65bfc63",
        turnCount: 19,
        focusPerson: "SECRET_P02_NEW_SPEAKER",
        mirrorMode: "rashomon",
        mediationMode: "mediated",
        packOrigin: "real-merged",
        mergedTeamPacketCount: 3,
        prediction: {
          predictedDissentClosed: "2",
          predictedQuietSpeaker: "Hyunah",
          intendedStance: "Listen",
          intendedNote: "SECRET_INTENDED_NOTE_DO_NOT_LEAK",
          markedTurnIds: ["turn-6", "turn-14"],
          pinFeels: { "turn-6": "aligned", "turn-14": "cutoff" },
          peekedTranscript: false,
        },
        calibration: {
          alignedMomentIds: ["moment-1", "moment-3"],
          blindSpotMomentIds: ["moment-2"],
          selfFlaggedTurnIds: [],
          predictedDissentNum: 2,
          observedDissentCount: 2,
          dissentDelta: 0,
          quietSpeakerMatched: true,
        },
        rashomonSummary: {
          hotspotCount: 3,
          hiddenDissentCount: 2,
          alignedHotspotCount: 2,
          splitHotspotCount: 1,
          unseenByFocusCount: 0,
        },
        reflections: {
          "moment-1": { stance: "confirmed", intent: "", context: "", refined: true },
          "moment-2": { stance: "intent-gap", intent: "deadline", context: "", refined: true },
          "moment-3": {
            stance: "contested",
            intent: "",
            context: "SECRET_COUNTER_RATIONALE_DO_NOT_LEAK",
            refined: true,
          },
          "moment-4": {
            stance: "contested",
            intent: "",
            context: "SECRET_DRAFT_RATIONALE_DO_NOT_LEAK",
            refined: false,
          },
        },
        contestedAuditTrail: [
          {
            momentId: "moment-3",
            timestamp: "22:04-29:12",
            title: "m3",
            counterRationale: "SECRET_COUNTER_RATIONALE_DO_NOT_LEAK",
            applied: true,
          },
          {
            momentId: "moment-4",
            timestamp: "28:40-29:12",
            title: "m4",
            counterRationale: "SECRET_DRAFT_RATIONALE_DO_NOT_LEAK",
            applied: false,
          },
        ],
        chosenTrigger: {
          id: "trigger-1",
          whenCue: "When closing early",
          thenMove: "Check for one concern",
        },
        checkIn: {
          outcome: "tried",
          note: "SECRET_CHECKIN_NOTE_DO_NOT_LEAK",
          saved: true,
        },
        postProbe: { G1: 6, G2: 5, G3: 7 },
        withinModeProbe: {
          mediated: { W1: 6, W2: 7, W3: 6, answeredAt: "2026-12-17T12:05:00.000Z" },
          raw: { W1: 3, W2: 2, W3: 5, answeredAt: "2026-12-17T12:07:00.000Z" },
          exposureOrder: ["mediated", "raw"],
        },
        telemetry: {
          sessionId: "sess-p02-a",
          teamId: "team-alpha",
          sessionStartedAt: "2026-12-17T11:55:00.000Z",
          stepEnteredAt: { "/predict": "2026-12-17T11:56:00.000Z" },
          firstPinAt: "2026-12-17T11:56:12.000Z",
          blindRecallCompletedAt: "2026-12-17T11:57:30.000Z",
          peekedTranscriptCount: 0,
          mediationToggleCount: 2,
          visitedRawPerspectives: true,
          contestedAttemptsBlocked: 0,
          lowEffortSubmitCount: 0,
          citationCount: 3,
          keyboardScrubUsed: true,
          pinJotCount: 2,
          bridgeCarriedCount: 1,
          packOrigin: "real-merged",
        },
      };

      const v122OtherSession = {
        ...v122DupNew,
        exportedAt: "2026-12-17T13:00:00.000Z",
        sessionId: "sess-p02-b",
        teamId: "team-beta",
        focusPerson: "SECRET_P02_SESSB_SPEAKER",
        packOrigin: "simulated-merged",
        telemetry: {
          ...v122DupNew.telemetry,
          sessionId: "sess-p02-b",
          teamId: "team-beta",
          sessionStartedAt: "2026-12-17T12:50:00.000Z",
          packOrigin: "simulated-merged",
        },
      };

      fs.writeFileSync(
        path.join(tmpDir, "a-legacy.json"),
        JSON.stringify(legacyV121),
        "utf8",
      );
      fs.writeFileSync(
        path.join(tmpDir, "b-dup-old.json"),
        JSON.stringify(v122DupOld),
        "utf8",
      );
      fs.writeFileSync(
        path.join(tmpDir, "c-dup-new.json"),
        JSON.stringify(v122DupNew),
        "utf8",
      );
      fs.writeFileSync(
        path.join(tmpDir, "d-other-session.json"),
        JSON.stringify(v122OtherSession),
        "utf8",
      );

      const csvOut = execFileSync(
        process.execPath,
        [path.join(REPO_ROOT, "scripts", "aggregate-study-logs.mjs"), tmpDir],
        { encoding: "utf8" },
      );

      const csvLines = csvOut.trim().split(/\r?\n/);
      if (csvLines.length !== 4) {
        throw new Error(
          `[S15] Expected 1 header + 3 rows (4 lines), got ${csvLines.length}`,
        );
      }
      const headers = csvLines[0].split(",");
      if (
        headers.length !== 59 ||
        !headers.includes("sessionId") ||
        !headers.includes("teamId") ||
        !headers.includes("ledgerCopiedCount") ||
        !headers.includes("resolvedDecisionCount")
      ) {
        throw new Error(
          `[S15] Expected 59 CSV headers including sessionId, teamId & R3 telemetry, got ${headers.length}`,
        );
      }

      const rowRecords = csvLines.slice(1).map((line) => {
        const cols = line.split(",");
        return Object.fromEntries(headers.map((h, i) => [h, cols[i]]));
      });

      const p01 = rowRecords.find((r) => r.participantId === "P01");
      const p02Rows = rowRecords.filter((r) => r.participantId === "P02");
      const p02 = p02Rows.find((r) => r.sessionId === "sess-p02-a");
      const p02Other = p02Rows.find((r) => r.sessionId === "sess-p02-b");
      if (!p01 || p02Rows.length !== 2 || !p02 || !p02Other) {
        throw new Error(
          `[S15] Unexpected P01/P02 session rows in CSV: p01=${Boolean(p01)}, p02Rows=${p02Rows.length}`,
        );
      }

      // v12.1 legacy: explicit 0 vs missing NA distinction + ambiguous contested NA
      if (
        p01.sessionId !== "NA" ||
        p01.teamId !== "NA" ||
        p01.confirmedCount !== "1" ||
        p01.intentGapCount !== "0" ||
        p01.contestedAppliedCount !== "NA" ||
        p01.contestedDraftCount !== "NA" ||
        p01.contestedAttemptsBlocked !== "0" ||
        p01.mediationToggleCount !== "0" ||
        p01.packOrigin !== "NA" ||
        p01.lowEffortSubmitCount !== "NA" ||
        p01.citationCount !== "NA" ||
        p01.keyboardScrubUsed !== "NA" ||
        p01.pinJotCount !== "NA" ||
        p01.bridgeCarriedCount !== "NA" ||
        p01.postG1 !== "NA" ||
        p01.modeMedW1 !== "NA" ||
        p01.firstPinSec !== "NA" ||
        p01.blindRecallDurationSec !== "NA" ||
        p01.topicRecallCount !== "NA" ||
        p01.unsureTopicCount !== "NA" ||
        p01.nextActionPlan !== "NA" ||
        p01.ledgerCopiedCount !== "NA" ||
        p01.patchCopiedCount !== "NA" ||
        p01.followUpCopiedCount !== "NA" ||
        p01.resolvedDecisionCount !== "NA"
      ) {
        throw new Error(
          `[S15] Legacy v12.1 NA vs 0 mismatch: ${JSON.stringify(p01)}`,
        );
      }

      // v12.2 latest duplicate kept + second sessionId preserved + counts/probes populated
      if (
        p02.exportedAt !== "2026-12-17T12:10:00.000Z" ||
        p02.teamId !== "team-alpha" ||
        p02.packOrigin !== "real-merged" ||
        p02.postG1 !== "6" ||
        p02.postG2 !== "5" ||
        p02.postG3 !== "7" ||
        p02.modeMedW2 !== "7" ||
        p02.modeRawW2 !== "2" ||
        p02.modeExposureOrder !== "mediated->raw" ||
        p02.confirmedCount !== "1" ||
        p02.intentGapCount !== "1" ||
        p02.contestedAppliedCount !== "1" ||
        p02.contestedDraftCount !== "1" ||
        p02.lowEffortSubmitCount !== "0" ||
        p02.citationCount !== "3" ||
        p02.keyboardScrubUsed !== "true" ||
        p02.pinJotCount !== "2" ||
        p02.bridgeCarriedCount !== "1" ||
        p02.firstPinSec !== "12.0" ||
        p02.blindRecallDurationSec !== "90.0" ||
        p02Other.exportedAt !== "2026-12-17T13:00:00.000Z" ||
        p02Other.teamId !== "team-beta" ||
        p02Other.packOrigin !== "simulated-merged"
      ) {
        throw new Error(
          `[S15] v12.2 deduplication/metrics mismatch: p02=${JSON.stringify(p02)}, p02Other=${JSON.stringify(p02Other)}`,
        );
      }

      const forbiddenSecrets = [
        "SECRET_COUNTER_RATIONALE_DO_NOT_LEAK",
        "SECRET_DRAFT_RATIONALE_DO_NOT_LEAK",
        "SECRET_INTENDED_NOTE_DO_NOT_LEAK",
        "SECRET_CHECKIN_NOTE_DO_NOT_LEAK",
        "SECRET_LEGACY_INTENDED_NOTE",
        "SECRET_LEGACY_CONTESTED_NOTE",
        "SECRET_LEGACY_SPEAKER",
        "SECRET_P02_OLD_SPEAKER",
        "SECRET_P02_NEW_SPEAKER",
        "SECRET_P02_SESSB_SPEAKER",
      ];
      for (const secret of forbiddenSecrets) {
        if (csvOut.includes(secret)) {
          throw new Error(
            `[S15] Privacy string leaked into CSV output: ${secret}`,
          );
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    rows.push(
      `[PASS] S15 (p0-sealing-and-csv-aggregator) p0_1_unmarked=OK p0_2_sealed=OK f1_f2_edges=3 f5_exclude=OK f6_0pin=OK f10_leak=OK csv_headers=59 dedup_rows=3`,
    );
  }

  // S16: Decision Ledger, Neutral Topic Chapters, Pre-Reveal Masking & Repair Kit Safety
  {
    const cleanSanitizedKo = sanitizeNeutralTopicTitle("A안 일방 합의 확정", 1, "ko");
    const cleanSanitizedEn = sanitizeNeutralTopicTitle(
      "Option A agreed and split",
      1,
      "en",
    );
    if (
      hasBannedTopicOutcomeWord(cleanSanitizedKo) ||
      hasBannedTopicOutcomeWord(cleanSanitizedEn) ||
      sanitizeNeutralTopicTitle("합의 확정", 2, "ko") !== "안건 2" ||
      sanitizeNeutralTopicTitle("agreed rejected", 2, "en") !== "Topic 2"
    ) {
      throw new Error(
        `[S16] sanitizeNeutralTopicTitle failed: ko="${cleanSanitizedKo}", en="${cleanSanitizedEn}"`,
      );
    }

    if (
      getDefaultFollowUpAudience("lead") !== "team-channel" ||
      getDefaultFollowUpAudience("practitioner") !== "lead-1on1"
    ) {
      throw new Error("[S16] getDefaultFollowUpAudience mismatch");
    }

    // Verify validator catches leaks on synthetic samples
    const leakChecks = [
      validateRepairTextSafety("태윤 님이 반대했습니다", ["태윤", "지수"]),
      validateRepairTextSafety("2명이 걱정했습니다", ["지수"]),
      validateRepairTextSafety("1:1로 확인해요", ["지수"]),
      validateRepairTextSafety("Using TKI mode here", ["지수"]),
      validateRepairTextSafety(`Great job ${String.fromCodePoint(0x1f44d)}`, ["지수"]),
    ];
    for (const check of leakChecks) {
      if (check.safe) {
        throw new Error("[S16] validateRepairTextSafety failed to catch synthetic leak");
      }
    }

    let repairComboCount = 0;

    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const rawTranscript =
          lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const parsed = parseTranscript(rawTranscript);
        const validTurnIds = new Set(parsed.turns.map((t) => t.id));
        const turnTsById = new Map(parsed.turns.map((t) => [t.id, t.timestamp]));

        const bundle = getPresetBriefBundle(preset.id, lang);
        const profiles = getAttendeeProfiles({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const parsedSpeakerSet = new Set(parsed.speakers.map((s) => s.name));
        const bundleSpeakerSet = new Set(bundle.attendees.map((a) => a.name));
        const profileSpeakerSet = new Set(profiles.map((p) => p.name));

        if (
          bundle.presetId !== preset.id ||
          bundle.brief.sceneSynopsis.length !== 3 ||
          bundle.sampleTurns.length !== parsed.turns.length ||
          parsedSpeakerSet.size !== bundleSpeakerSet.size ||
          parsedSpeakerSet.size !== profileSpeakerSet.size ||
          [...parsedSpeakerSet].some(
            (name) => !bundleSpeakerSet.has(name) || !profileSpeakerSet.has(name),
          )
        ) {
          throw new Error(
            `[S16] Preset bundle/attendee mismatch on ${preset.id}/${lang}`,
          );
        }

        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        if (topics.length !== 3) {
          throw new Error(
            `[S16] Expected 3 topics for ${preset.id}/${lang}, got ${topics.length}`,
          );
        }
        for (const topic of topics) {
          if (
            hasBannedTopicOutcomeWord(topic.neutralTitle) ||
            BANNED_TOPIC_OUTCOME_WORDS_RE.test(topic.neutralTitle)
          ) {
            throw new Error(
              `[S16] Banned outcome word in topic title (${preset.id}/${lang}): "${topic.neutralTitle}"`,
            );
          }
          if (
            topic.turnIds.length === 0 ||
            topic.turnIds.some((tid) => !validTurnIds.has(tid))
          ) {
            throw new Error(
              `[S16] Invalid turnIds in topic ${topic.id} (${preset.id}/${lang})`,
            );
          }
        }

        const defaultFocus = bundle.defaultFocus;
        const analysis = await postJson("/api/analyze", {
          transcript: rawTranscript,
          focusPerson: defaultFocus,
          meetingGoal:
            lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
          lang,
        });
        const rashomonPack = getRashomonPack(
          preset.id,
          parsed.turns,
          analysis,
          lang,
        );

        // Pre-reveal blind invariant check
        const preRevealRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis,
          rashomonPack,
          mirrorMode: "rashomon",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: parsed.speakers[parsed.speakers.length - 1]?.name ?? "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [topics[0].turnIds[0]],
            pinFeels: { [topics[0].turnIds[0]]: "unresolved" },
            peekedTranscript: false,
          },
          topicFeels: {
            [topics[0].id]: "conditional",
            [topics[1].id]: "unsure",
          },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: false,
          lang,
        });

        for (const r of preRevealRows) {
          if (
            r.recordedAs !== "" ||
            r.openConditions.length !== 0 ||
            r.teamSignal !== "hidden-until-compare" ||
            r.ledgerStatus !== "pending-recall"
          ) {
            throw new Error(
              `[S16] Pre-reveal masking violated on ${preset.id}/${lang}/${r.id}: ${JSON.stringify(r)}`,
            );
          }
        }
        if (
          preRevealRows[0].myMemoryFeel !== "conditional" ||
          preRevealRows[0].myPinSummary.pinnedCount !== 1 ||
          preRevealRows[0].myPinSummary.dominantFeel !== "unresolved"
        ) {
          throw new Error(
            `[S16] Pre-reveal memory/pin summary mismatch on ${preset.id}/${lang}`,
          );
        }

        // Revealed ledger + contested 8-char gate + resolved status check
        const firstMomentId = analysis.moments[0]?.id ?? "moment-1";
        const secondMomentId = analysis.moments[1]?.id ?? "moment-2";
        const tooShortContestedRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis,
          rashomonPack,
          mirrorMode: "rashomon",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [topics[0].turnIds[0]],
            pinFeels: { [topics[0].turnIds[0]]: "cutoff" },
            peekedTranscript: false,
          },
          topicFeels: { [topics[0].id]: "conditional" },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {
            [firstMomentId]: {
              stance: "contested",
              intent: "",
              context: "[04:10] 짧음",
              refined: true,
            },
          },
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        if (tooShortContestedRows.some((r) => r.ledgerStatus === "contested")) {
          throw new Error(
            `[S16] 8-char contested gate allowed short rationale on ${preset.id}/${lang}`,
          );
        }

        const revealedRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis,
          rashomonPack,
          mirrorMode: "rashomon",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [topics[0].turnIds[0]],
            pinFeels: { [topics[0].turnIds[0]]: "cutoff" },
            peekedTranscript: false,
          },
          topicFeels: {
            [topics[0].id]: "conditional",
            [topics[1].id]: "settled",
          },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {
            [firstMomentId]: {
              stance: "contested",
              intent: "",
              context: "[04:10] UNIQUE_CONTESTED_REASON_MARKER_OK",
              refined: true,
            },
          },
          decisionResolutions: {
            "decision-2": {
              status: "resolved",
              note: "Confirmed check owner",
              updatedAt: "2026-12-17T12:00:00.000Z",
            },
          },
          revealComparison: true,
          lang,
        });

        for (const r of revealedRows) {
          if (!r.recordedAs.trim()) {
            throw new Error(
              `[S16] Missing recordedAs on ${preset.id}/${lang}/${r.id}`,
            );
          }
          for (const cond of r.openConditions) {
            if (
              cond.evidenceTurnIds.length === 0 ||
              cond.timestamps.length === 0 ||
              cond.evidenceTurnIds.some((tid) => !validTurnIds.has(tid)) ||
              cond.timestamps.some(
                (ts) =>
                  !cond.evidenceTurnIds.some((tid) => turnTsById.get(tid) === ts),
              )
            ) {
              throw new Error(
                `[S16] Invalid openCondition evidence in ${preset.id}/${lang}/${r.id}: ${JSON.stringify(cond)}`,
              );
            }
          }
        }
        const contestedRow = revealedRows.find(
          (r) => r.linkedMomentId === firstMomentId,
        );
        if (!contestedRow || contestedRow.ledgerStatus !== "contested") {
          throw new Error(
            `[S16] Valid contested rationale did not transition row to 'contested' on ${preset.id}/${lang}`,
          );
        }
        if (
          secondMomentId &&
          revealedRows[1].ledgerStatus !== "settled" &&
          revealedRows[1].id === "decision-2"
        ) {
          throw new Error(
            `[S16] Resolved decision-2 did not transition to 'settled' on ${preset.id}/${lang}: ${revealedRows[1].ledgerStatus}`,
          );
        }

        // Exhaustive Repair Kit safety across lead & practitioner profiles and all draft options
        const leadProfile =
          profiles.find((p) => p.roleType === "lead") ?? profiles[0];
        const practitionerProfile =
          profiles.find((p) => p.roleType === "practitioner") ??
          profiles[profiles.length - 1];

        for (const focusProfile of [leadProfile, practitionerProfile]) {
          const otherSpeakers = profiles
            .filter((p) => p.name !== focusProfile.name)
            .map((p) => p.name);

          const ledgerMd = formatDecisionLedgerMarkdown({
            rows: revealedRows,
            brief: bundle.brief,
            focusPerson: focusProfile.name,
            lang,
          });
          const ledgerSafety = validateRepairTextSafety(ledgerMd, otherSpeakers);
          if (!ledgerSafety.safe) {
            throw new Error(
              `[S16] Ledger markdown unsafe (${preset.id}/${lang}/${focusProfile.name}): ${ledgerSafety.violations.join(",")}`,
            );
          }

          const patch = buildMinutesPatch({
            rows: revealedRows,
            brief: bundle.brief,
            lang,
          });
          if (patch.blocks.length < 1) {
            throw new Error(
              `[S16] Expected >=1 patch block for ${preset.id}/${lang}`,
            );
          }
          const patchSafety = validateRepairTextSafety(
            patch.markdownText,
            otherSpeakers,
          );
          if (!patchSafety.safe) {
            throw new Error(
              `[S16] Minutes patch unsafe (${preset.id}/${lang}): ${patchSafety.violations.join(",")}`,
            );
          }

          for (const audience of ["team-channel", "lead-1on1", "owner-peer"]) {
            for (const tone of ["gentle", "clear"]) {
              for (const channel of ["slack", "email", "spoken"]) {
                for (const includeContestedReason of [false, true]) {
                  const draft = buildRoleFollowUpDraft({
                    rows: revealedRows,
                    brief: bundle.brief,
                    focusProfile,
                    audience,
                    tone,
                    channel,
                    includeContestedReason,
                    lang,
                  });
                  const draftSafety = validateRepairTextSafety(
                    draft,
                    otherSpeakers,
                  );
                  if (!draftSafety.safe || draft.trim().length < 20) {
                    throw new Error(
                      `[S16] Follow-up draft unsafe/empty (${preset.id}/${lang}/${focusProfile.roleType}/${audience}/${tone}/${channel}/contested=${includeContestedReason}): ${draftSafety.violations.join(",")} | ${draft}`,
                    );
                  }
                  if (
                    !includeContestedReason &&
                    draft.includes("UNIQUE_CONTESTED_REASON_MARKER_OK")
                  ) {
                    throw new Error(
                      `[S16] Contested reason leaked when includeContestedReason=false`,
                    );
                  }
                  if (
                    includeContestedReason &&
                    !draft.includes("UNIQUE_CONTESTED_REASON_MARKER_OK")
                  ) {
                    throw new Error(
                      `[S16] Contested reason missing when includeContestedReason=true`,
                    );
                  }
                  repairComboCount += 1;
                }
              }
            }
          }
        }
      }
    }

    // Custom transcript fallback verification (AD_HOC_KO)
    {
      const adHocParsed = parseTranscript(AD_HOC_KO);
      const adHocTopics = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        lang: "ko",
      });
      if (adHocTopics.length < 2) {
        throw new Error(
          `[S16] Expected >=2 topics for AD_HOC_KO, got ${adHocTopics.length}`,
        );
      }
      for (const t of adHocTopics) {
        if (hasBannedTopicOutcomeWord(t.neutralTitle)) {
          throw new Error(
            `[S16] Banned word in AD_HOC_KO topic title: ${t.neutralTitle}`,
          );
        }
      }

      const adHocProfiles = getAttendeeProfiles({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        lang: "ko",
      });
      if (
        adHocProfiles.length !== adHocParsed.speakers.length ||
        adHocProfiles.some((p) => p.isSuggested !== true) ||
        adHocProfiles[0].roleType !== "lead"
      ) {
        throw new Error(
          `[S16] Custom attendee suggestions mismatch: ${JSON.stringify(adHocProfiles)}`,
        );
      }

      const adHocOverridden = getAttendeeProfiles({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        customAttendeeRoles: {
          채원: { roleTag: "인증 담당", stake: "로그인 안정성", roleType: "practitioner" },
        },
        lang: "ko",
      });
      const chaewonProfile = adHocOverridden.find((p) => p.name === "채원");
      if (
        !chaewonProfile ||
        chaewonProfile.isSuggested !== false ||
        chaewonProfile.roleTag !== "인증 담당"
      ) {
        throw new Error("[S16] Custom attendee role override failed");
      }

      const adHocBrief = buildMeetingBrief({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        meetingGoal: "스프린트 QA 범위 확정",
        lang: "ko",
      });
      const adHocAnalysis = await postJson("/api/analyze", {
        transcript: AD_HOC_KO,
        focusPerson: "채원",
        meetingGoal: "스프린트 QA 범위 확정",
        lang: "ko",
      });
      const adHocPack = getRashomonPack(
        "custom",
        adHocParsed.turns,
        adHocAnalysis,
        "ko",
      );
      const adHocRows = buildDecisionLedger({
        presetId: "custom",
        topics: adHocTopics,
        parsedTranscript: adHocParsed,
        analysis: adHocAnalysis,
        rashomonPack: adHocPack,
        mirrorMode: "rashomon",
        prediction: {
          predictedDissentClosed: "1",
          predictedQuietSpeaker: "채원",
          intendedStance: "",
          intendedNote: "",
          markedTurnIds: ["turn-4"],
          pinFeels: { "turn-4": "cutoff" },
          peekedTranscript: false,
        },
        topicFeels: {},
        nextActionPlan: "reopen",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });

      const otherAdHocSpeakers = adHocProfiles
        .filter((p) => p.name !== chaewonProfile.name)
        .map((p) => p.name);
      const adHocMd = formatDecisionLedgerMarkdown({
        rows: adHocRows,
        brief: adHocBrief,
        focusPerson: chaewonProfile.name,
        lang: "ko",
      });
      const adHocPatch = buildMinutesPatch({
        rows: adHocRows,
        brief: adHocBrief,
        lang: "ko",
      });
      const adHocDraft = buildRoleFollowUpDraft({
        rows: adHocRows,
        brief: adHocBrief,
        focusProfile: chaewonProfile,
        audience: getDefaultFollowUpAudience(chaewonProfile.roleType),
        tone: "gentle",
        channel: "slack",
        includeContestedReason: false,
        lang: "ko",
      });
      for (const [label, txt] of [
        ["adHocMd", adHocMd],
        ["adHocPatch", adHocPatch.markdownText],
        ["adHocDraft", adHocDraft],
      ]) {
        const res = validateRepairTextSafety(txt, otherAdHocSpeakers);
        if (!res.safe) {
          throw new Error(
            `[S16] Custom ${label} failed safety: ${res.violations.join(",")} | ${txt}`,
          );
        }
      }

      // Populated R3 telemetry CSV roundtrip check
      const r3TmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mm-verify-r3csv-"));
      try {
        const r3Log = {
          exportedAt: "2026-12-17T14:00:00.000Z",
          version: "mm-study-v1",
          sessionId: "sess-r3-01",
          teamId: "team-r3",
          studyCondition: "C2",
          participantId: "P99",
          lang: "ko",
          presetId: "pilot-direction",
          transcriptHash: "d65bfc63",
          turnCount: 20,
          mirrorMode: "rashomon",
          mediationMode: "mediated",
          mergedTeamPacketCount: 3,
          telemetry: {
            sessionId: "sess-r3-01",
            teamId: "team-r3",
            sessionStartedAt: "2026-12-17T13:50:00.000Z",
            stepEnteredAt: {},
            topicRecallCount: 3,
            unsureTopicCount: 1,
            nextActionPlan: "check-first",
            ledgerCopiedCount: 1,
            patchCopiedCount: 0,
            followUpCopiedCount: 2,
            resolvedDecisionCount: 1,
          },
        };
        fs.writeFileSync(
          path.join(r3TmpDir, "r3-sample.json"),
          JSON.stringify(r3Log),
          "utf8",
        );
        const r3Csv = execFileSync(
          process.execPath,
          [path.join(REPO_ROOT, "scripts", "aggregate-study-logs.mjs"), r3TmpDir],
          { encoding: "utf8" },
        );
        const r3Lines = r3Csv.trim().split(/\r?\n/);
        const r3Headers = r3Lines[0].split(",");
        const r3Cols = r3Lines[1].split(",");
        const r3Rec = Object.fromEntries(r3Headers.map((h, i) => [h, r3Cols[i]]));
        if (
          r3Headers.length !== 59 ||
          r3Rec.topicRecallCount !== "3" ||
          r3Rec.unsureTopicCount !== "1" ||
          r3Rec.nextActionPlan !== "check-first" ||
          r3Rec.ledgerCopiedCount !== "1" ||
          r3Rec.patchCopiedCount !== "0" ||
          r3Rec.followUpCopiedCount !== "2" ||
          r3Rec.resolvedDecisionCount !== "1"
        ) {
          throw new Error(
            `[S16] R3 telemetry CSV mismatch: ${JSON.stringify(r3Rec)}`,
          );
        }
      } finally {
        fs.rmSync(r3TmpDir, { recursive: true, force: true });
      }
      // SR-1..SR-8 Regression Suite (7 Strategic Reviewer mandatory assertions)
      {
        // 1. SR-1: Preset -> custom transcript NEVER inherits fictional preset decisions
        const customPlanBEn =
          "[00:10] Alex: We approved Plan B today.\n[00:25] Dana: Let's double check rollout metrics before launch.";
        const parsedPlanBEn = parseTranscript(customPlanBEn);
        if (resolveEffectivePresetId("pilot-direction", parsedPlanBEn) !== "custom") {
          throw new Error("[S16/SR-1] Expected mismatched preset hash to resolve to 'custom'");
        }
        const planBBrief = buildMeetingBrief({
          presetId: "pilot-direction",
          parsedTranscript: parsedPlanBEn,
          lang: "en",
        });
        const planBTopics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: parsedPlanBEn,
          lang: "en",
        });
        const planBLedger = buildDecisionLedger({
          presetId: "pilot-direction",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          prediction: {
            predictedDissentClosed: null,
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        const serializedPlanB = JSON.stringify({ planBBrief, planBTopics, planBLedger });
        if (
          /사내 라운지|office lounge|Option A|A안/i.test(serializedPlanB) ||
          !planBLedger.some((r) => /Plan B/i.test(r.recordedAs))
        ) {
          throw new Error(
            `[S16/SR-1] Custom transcript leaked preset or missed Plan B: ${serializedPlanB}`,
          );
        }

        // 2. SR-3: Custom Korean & English transcripts produce strictly structural Step 2 neutralTitles
        const customPlanBKo =
          "[00:10] 지민: B안으로 결정했습니다.\n[00:24] 서준: 네, 일정 맞춰 진행하죠.";
        const koCustomTopics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: parseTranscript(customPlanBKo),
          lang: "ko",
        });
        for (const t of koCustomTopics) {
          if (
            hasBannedTopicOutcomeWord(t.neutralTitle) ||
            /B안|결정|일정|진행/.test(t.neutralTitle)
          ) {
            throw new Error(
              `[S16/SR-3] Utterance/outcome leaked into KO custom topic title: "${t.neutralTitle}"`,
            );
          }
        }
        for (const t of planBTopics) {
          if (
            hasBannedTopicOutcomeWord(t.neutralTitle) ||
            /Plan B|approved|rollout|metrics/i.test(t.neutralTitle)
          ) {
            throw new Error(
              `[S16/SR-3] Utterance/outcome leaked into EN custom topic title: "${t.neutralTitle}"`,
            );
          }
        }

        // 3. SR-4: unsure / unset custom topic with empty openConditions NEVER becomes "settled"
        const noCueCustom =
          "[00:10] Alex: We reviewed the dashboard graphs together.\n[00:25] Dana: Those numbers look interesting.";
        const parsedNoCue = parseTranscript(noCueCustom);
        const noCueTopics = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: parsedNoCue,
          lang: "en",
        });
        const noCueLedger = buildDecisionLedger({
          presetId: "custom",
          topics: noCueTopics,
          parsedTranscript: parsedNoCue,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          prediction: {
            predictedDissentClosed: null,
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [noCueTopics[0].id]: "settled" },
          nextActionPlan: "start-now",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        if (
          noCueLedger[0].openConditions.length === 0 ||
          noCueLedger[0].ledgerStatus === "settled"
        ) {
          throw new Error(
            `[S16/SR-4] No-decision-cue chapter should keep openConditions and stay needs-check: ${JSON.stringify(noCueLedger[0])}`,
          );
        }

        const unsureCustomLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          prediction: {
            predictedDissentClosed: null,
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "unsure" },
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        if (unsureCustomLedger[0].ledgerStatus !== "needs-check") {
          throw new Error(
            `[S16/SR-4] 'unsure' topic became '${unsureCustomLedger[0].ledgerStatus}' instead of 'needs-check'`,
          );
        }
        if (planBLedger[0].ledgerStatus !== "needs-check") {
          throw new Error(
            `[S16/SR-4] Custom 'unset' topic without settlement evidence became '${planBLedger[0].ledgerStatus}'`,
          );
        }

        // 4. SR-5 & SR-8: MM1 BlindPinPacket categorical topicFeels/nextActionPlan roundtrip + divergent-plan + isolation contract
        const selfWithPlanPkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "Keep schedule & decide",
            intendedNote: "",
            markedTurnIds: ["turn-1"],
            pinFeels: { "turn-1": "aligned" },
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "start-now",
        });
        const peerWithHoldPkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Dana",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "Dana",
            intendedStance: "Follow the room flow",
            intendedNote: "",
            markedTurnIds: ["turn-2"],
            pinFeels: { "turn-2": "unresolved" },
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "conditional" },
          nextActionPlan: "check-first",
        });
        const encodedPeer = encodePacketCode(peerWithHoldPkt);
        const decodedPeer = decodeBlindPinPacket(encodedPeer);
        if (
          !decodedPeer.ok ||
          decodedPeer.packet.nextActionPlan !== "check-first" ||
          decodedPeer.packet.topicFeels?.[planBTopics[0].id] !== "conditional" ||
          "nextActionNote" in decodedPeer.packet ||
          "nextActionNote" in selfWithPlanPkt
        ) {
          throw new Error(
            `[S16/SR-8] Categorical MM1 packet roundtrip mismatch: ${JSON.stringify(decodedPeer)}`,
          );
        }
        const divergentLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "start-now",
          nextActionNote: "SECRET_NEXT_ACTION_NOTE_NEVER_IN_PACKET",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [decodedPeer.packet],
          revealComparison: true,
          lang: "en",
        });
        if (
          divergentLedger[0].assumptionGap !== "divergent-plan" ||
          divergentLedger[0].ledgerStatus !== "needs-check"
        ) {
          throw new Error(
            `[S16/SR-8] Expected assumptionGap='divergent-plan' & status='needs-check', got ${JSON.stringify(divergentLedger[0])}`,
          );
        }

        // 5. SR-6: Marking all open rows 'resolved' removes them from Minutes Patch & Follow-up pending requests + never leaks custom roleTag
        const allResolvedRows = planBLedger.map((r) => ({
          ...r,
          ledgerStatus: "settled",
          resolution: {
            status: "resolved",
            note: "Confirmed",
            updatedAt: "2026-12-17T14:00:00.000Z",
          },
        }));
        const resolvedPatchKo = buildMinutesPatch({
          rows: allResolvedRows,
          brief: planBBrief,
          lang: "ko",
        });
        const resolvedPatchEn = buildMinutesPatch({
          rows: allResolvedRows,
          brief: planBBrief,
          lang: "en",
        });
        if (
          resolvedPatchKo.blocks.length !== 0 ||
          resolvedPatchEn.blocks.length !== 0 ||
          resolvedPatchKo.markdownText.includes("보완 확인 필요") ||
          resolvedPatchEn.markdownText.includes("Still to confirm")
        ) {
          throw new Error("[S16/SR-6] Resolved rows leaked into Minutes Patch");
        }
        const customRoleProfile = {
          name: "Alex",
          roleTag: "SECRET_CUSTOM_ROLETAG_ONLY_STAFF_PM",
          roleType: "practitioner",
          stake: "Delivery",
          seatHint: "",
        };
        const resolvedDraftKo = buildRoleFollowUpDraft({
          rows: allResolvedRows,
          brief: planBBrief,
          focusProfile: customRoleProfile,
          audience: "lead-1on1",
          tone: "gentle",
          channel: "slack",
          lang: "ko",
        });
        const resolvedDraftEn = buildRoleFollowUpDraft({
          rows: allResolvedRows,
          brief: planBBrief,
          focusProfile: customRoleProfile,
          audience: "lead-1on1",
          tone: "clear",
          channel: "email",
          lang: "en",
        });
        if (
          resolvedDraftKo.includes("확인 부탁") ||
          resolvedDraftKo.includes("SECRET_CUSTOM_ROLETAG") ||
          resolvedDraftEn.includes("criteria and timing") ||
          resolvedDraftEn.includes("SECRET_CUSTOM_ROLETAG")
        ) {
          throw new Error(
            `[S16/SR-6] Resolved follow-up draft leaked pending ask or roleTag: ko="${resolvedDraftKo}" en="${resolvedDraftEn}"`,
          );
        }

        // 6. Final 5 Surgical Fixes — Real Runtime Execution Assertions
        // 6a. 14-turn custom transcript repeating "The pilot is cancelled" -> zero preset Option A / A안 contamination & zero fabricated peer split
        const cancelledLines = [];
        for (let i = 0; i < 14; i += 1) {
          const min = String(Math.floor((i * 20) / 60)).padStart(2, "0");
          const sec = String((i * 20) % 60).padStart(2, "0");
          const sp = i % 2 === 0 ? "Alex" : "Dana";
          cancelledLines.push(
            `[${min}:${sec}] ${sp}: The pilot is cancelled until we review budget details.`,
          );
        }
        const cancelledRaw = cancelledLines.join("\n");
        const cancelledParsed = parseTranscript(cancelledRaw);
        const cancelledAnalysis = await postJson("/api/analyze", {
          transcript: cancelledRaw,
          focusPerson: "Alex",
          lang: "en",
        });
        const cancelledPack = getRashomonPack(
          "pilot-direction",
          cancelledParsed.turns,
          cancelledAnalysis,
          "en",
        );
        const cancelledTopics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: cancelledParsed,
          lang: "en",
        });
        const cancelledLedger = buildDecisionLedger({
          presetId: "pilot-direction",
          topics: cancelledTopics,
          parsedTranscript: cancelledParsed,
          analysis: cancelledAnalysis,
          rashomonPack: cancelledPack,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: null,
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        const cancelledBlob = JSON.stringify({
          cancelledAnalysis,
          cancelledPack,
          cancelledLedger,
        });
        if (/사내 라운지|office lounge|Option A|A안/i.test(cancelledBlob)) {
          throw new Error(
            `[S16/Fix1] 14-turn custom pilot transcript leaked preset office lounge / Option A`,
          );
        }
        if (
          cancelledPack.origin !== "fallback" ||
          cancelledPack.hotspots.some((h) =>
            h.reactions.some((r) => r.feel !== "unmarked" || r.explicit !== false),
          )
        ) {
          throw new Error(
            `[S16/Fix2] Custom transcript without peer packets fabricated non-unmarked reactions: ${JSON.stringify(cancelledPack)}`,
          );
        }

        // 6b. pilot-direction with every "사내 라운지" replaced by "외부 강당" -> matchExactPresetId=null, distinct hash, resolveEffectivePresetId="custom"
        const pilotKoMutated = presetMap["pilot-direction"].transcriptKo.replace(
          /사내 라운지/g,
          "외부 강당",
        );
        const pilotKoMutatedParsed = parseTranscript(pilotKoMutated);
        const pilotKoOrigHash = computeTranscriptHash(
          parseTranscript(presetMap["pilot-direction"].transcriptKo).turns,
        );
        const pilotKoMutatedHash = computeTranscriptHash(pilotKoMutatedParsed.turns);
        if (
          matchExactPresetId(pilotKoMutatedParsed.turns) !== null ||
          pilotKoMutatedHash === pilotKoOrigHash ||
          resolveEffectivePresetId("pilot-direction", pilotKoMutatedParsed) !== "custom"
        ) {
          throw new Error(
            `[S16/Fix1] Mutated 사내 라운지->외부 강당 preset was not rejected: origHash=${pilotKoOrigHash} mutHash=${pilotKoMutatedHash}`,
          );
        }

        // 6c. Negated / interrogative / hypothetical utterances -> isAffirmativeDecisionUtterance=false, teamSignal="unverified", ledgerStatus="needs-check"
        const affirmativeSamples = [
          "We approved Plan B today.",
          "B안으로 결정했습니다.",
          "오늘 핵심 결제 시나리오 3개만 배포하기로 정리합시다.",
        ];
        for (const okSample of affirmativeSamples) {
          if (!isAffirmativeDecisionUtterance(okSample)) {
            throw new Error(
              `[S16/Fix3] Affirmative decision sample rejected unexpectedly: "${okSample}"`,
            );
          }
        }
        const nonDecisionSamples = [
          "We have not decided whether to ship.",
          "We have not decided on Plan B.",
          "Plan B was not approved.",
          "A안으로 결정된 것은 아닙니다.",
          "We disagree on ownership.",
          "아직 결정하지 않았습니다.",
          "Should we approve Plan B?",
          "A안으로 결정할까요?",
          "If we decide to ship tomorrow, we need QA.",
        ];
        for (const sample of nonDecisionSamples) {
          if (isAffirmativeDecisionUtterance(sample)) {
            throw new Error(
              `[S16/Fix3] Negated/question/hypothetical accepted as affirmative decision: "${sample}"`,
            );
          }
        }
        for (const [negLang, negRaw] of [
          [
            "en",
            "[00:10] Alex: We have not decided whether to ship.\n[00:25] Dana: Let's revisit next week.",
          ],
          [
            "en",
            "[00:10] Alex: We have not decided on Plan B.\n[00:25] Dana: Right, still open.",
          ],
          [
            "en",
            "[00:10] Alex: Plan B was not approved.\n[00:25] Dana: Understood.",
          ],
          [
            "en",
            "[00:10] Alex: We disagree on ownership.\n[00:25] Dana: Let's revisit later.",
          ],
          [
            "ko",
            "[00:10] 지민: 아직 결정하지 않았습니다.\n[00:25] 서준: 다음 주에 다시 보죠.",
          ],
          [
            "ko",
            "[00:10] 지민: A안으로 결정된 것은 아닙니다.\n[00:25] 서준: 알겠습니다.",
          ],
        ]) {
          const negParsed = parseTranscript(negRaw);
          const negTopics = extractNeutralTopics({
            presetId: "custom",
            parsedTranscript: negParsed,
            lang: negLang,
          });
          const negPack = getRashomonPack("custom", negParsed.turns, null, negLang);
          const negLedger = buildDecisionLedger({
            presetId: "custom",
            topics: negTopics,
            parsedTranscript: negParsed,
            analysis: null,
            rashomonPack: negPack,
            mirrorMode: "rashomon",
            focusPerson: negParsed.speakers[0].name,
            prediction: {
              predictedDissentClosed: null,
              predictedQuietSpeaker: "",
              intendedStance: "",
              intendedNote: "",
              markedTurnIds: [],
              pinFeels: {},
              peekedTranscript: false,
            },
            topicFeels: { [negTopics[0].id]: "settled" },
            nextActionPlan: "start-now",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            revealComparison: true,
            lang: negLang,
          });
          if (
            negLedger[0].teamSignal !== "unverified" ||
            negLedger[0].openConditions.length === 0 ||
            negLedger[0].ledgerStatus !== "needs-check"
          ) {
            throw new Error(
              `[S16/Fix3] Negated decision (${negLang}) did not stay unverified/needs-check: ${JSON.stringify(negLedger[0])}`,
            );
          }
        }

        // 6d. Cross-participant distinct assumptionGap:
        // Two participants BOTH reporting (settled, check-first) -> "aligned-plan" (NOT "divergent-plan")
        // Single participant reporting (settled, check-first) -> "unknown"
        const peerSameComboPkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Dana",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "check-first",
        });
        const alignedTwoPartyLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [peerSameComboPkt],
          revealComparison: true,
          lang: "en",
        });
        if (alignedTwoPartyLedger[0].assumptionGap !== "aligned-plan") {
          throw new Error(
            `[S16/Fix4] Two participants both reporting (settled, check-first) gave '${alignedTwoPartyLedger[0].assumptionGap}' instead of 'aligned-plan'`,
          );
        }
        const singlePartyLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [],
          revealComparison: true,
          lang: "en",
        });
        if (singlePartyLedger[0].assumptionGap !== "unknown") {
          throw new Error(
            `[S16/Fix4] Single participant (settled, check-first) gave '${singlePartyLedger[0].assumptionGap}' instead of 'unknown'`,
          );
        }

        // 6d-extra: Strict separation of assumptionGap (action plans ONLY) vs teamSignal (per-topic feels)
        // Case 1: Different topic feels (settled vs conditional), both nextActionPlan="check-first" -> assumptionGap="aligned-plan", teamSignal="split", ledgerStatus="needs-check"
        const peerDiffFeelSamePlanPkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Dana",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "conditional" },
          nextActionPlan: "check-first",
        });
        const diffFeelSamePlanLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "check-first",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [peerDiffFeelSamePlanPkt],
          revealComparison: true,
          lang: "en",
        });
        if (
          diffFeelSamePlanLedger[0].assumptionGap !== "aligned-plan" ||
          diffFeelSamePlanLedger[0].teamSignal !== "split" ||
          diffFeelSamePlanLedger[0].ledgerStatus !== "needs-check"
        ) {
          throw new Error(
            `[S16/Fix4] Case 1 (diff feels, both check-first) mismatch: ${JSON.stringify(diffFeelSamePlanLedger[0])}`,
          );
        }

        // Case 2: Different topic feels (settled vs conditional), both nextActionPlan="unset" -> assumptionGap="unknown", teamSignal="split", ledgerStatus="needs-check"
        const peerDiffFeelUnsetPlanPkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Dana",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "conditional" },
          nextActionPlan: "unset",
        });
        const diffFeelUnsetPlanLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [peerDiffFeelUnsetPlanPkt],
          revealComparison: true,
          lang: "en",
        });
        if (
          diffFeelUnsetPlanLedger[0].assumptionGap !== "unknown" ||
          diffFeelUnsetPlanLedger[0].teamSignal !== "split" ||
          diffFeelUnsetPlanLedger[0].ledgerStatus !== "needs-check"
        ) {
          throw new Error(
            `[S16/Fix4] Case 2 (diff feels, both unset plan) mismatch: ${JSON.stringify(diffFeelUnsetPlanLedger[0])}`,
          );
        }

        // Case 3: Same topic feels (settled & settled), different nextActionPlans (start-now vs check-first) -> assumptionGap="divergent-plan", ledgerStatus="needs-check"
        const sameFeelDiffPlanLedger = buildDecisionLedger({
          presetId: "custom",
          topics: planBTopics,
          parsedTranscript: parsedPlanBEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "rashomon",
          focusPerson: "Alex",
          prediction: {
            predictedDissentClosed: "0",
            predictedQuietSpeaker: "",
            intendedStance: "",
            intendedNote: "",
            markedTurnIds: [],
            pinFeels: {},
            peekedTranscript: false,
          },
          topicFeels: { [planBTopics[0].id]: "settled" },
          nextActionPlan: "start-now",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          peerPackets: [peerSameComboPkt],
          revealComparison: true,
          lang: "en",
        });
        if (
          sameFeelDiffPlanLedger[0].assumptionGap !== "divergent-plan" ||
          sameFeelDiffPlanLedger[0].ledgerStatus !== "needs-check"
        ) {
          throw new Error(
            `[S16/Fix4] Case 3 (same feels, diff plans) mismatch: ${JSON.stringify(sameFeelDiffPlanLedger[0])}`,
          );
        }

        // 6e. Default MM1 BlindPinPacket omits free-text intendedNote
        const secretNotePkt = createBlindPinPacket({
          turns: parsedPlanBEn.turns,
          speaker: "Alex",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "Dana",
            intendedStance: "Keep schedule & decide",
            intendedNote: "PRIVATE_SENTINEL_DO_NOT_SHARE",
            markedTurnIds: ["turn-1"],
            pinFeels: { "turn-1": "aligned" },
            peekedTranscript: false,
          },
        });
        const secretNoteCode = encodePacketCode(secretNotePkt);
        const secretNoteDecoded = decodeBlindPinPacket(secretNoteCode);
        if (
          !secretNoteDecoded.ok ||
          secretNotePkt.intendedNote !== "" ||
          secretNoteCode.includes("PRIVATE_SENTINEL_DO_NOT_SHARE") ||
          JSON.stringify(secretNoteDecoded.packet).includes(
            "PRIVATE_SENTINEL_DO_NOT_SHARE",
          )
        ) {
          throw new Error(
            `[S16/Fix5] Default MM1 packet leaked free-text intendedNote`,
          );
        }

        // 6f. Real runtime execution of Provider state-transition helpers (SR-1, SR-5, SR-7)
        const switchPatch = computeTranscriptSwitchPatch({
          prevPresetId: "pilot-direction",
          prevTranscriptHash: pilotKoOrigHash,
          nextTranscript: customPlanBEn,
          prevFocusPerson: "태윤",
          prevMeetingGoal: presetMap["pilot-direction"].meetingGoalKo,
          prevDecisionNeeded: getPresetBriefBundle("pilot-direction", "ko").brief
            .decisionNeeded,
          prevRole: presetMap["pilot-direction"].roleKo,
          prevHierarchy: presetMap["pilot-direction"].hierarchyKo,
        });
        if (
          switchPatch.nextPresetId !== "custom" ||
          !switchPatch.shouldInvalidateSession ||
          switchPatch.nextFocusPerson !== parsedPlanBEn.speakers[0].name ||
          switchPatch.nextFocusPerson === "태윤" ||
          switchPatch.nextMeetingGoal !== "" ||
          switchPatch.nextDecisionNeeded !== "" ||
          switchPatch.nextRole !== "" ||
          switchPatch.nextHierarchy !== ""
        ) {
          throw new Error(
            `[S16/Fix6] computeTranscriptSwitchPatch mismatch: ${JSON.stringify(switchPatch)}`,
          );
        }
        const resetOnPidSwitch = shouldResetOnIdentitySwitch({
          prevCondition: "C2",
          nextCondition: "C2",
          prevPid: "P01",
          nextPid: "P02",
          prevTeam: "T1",
          nextTeam: "T1",
          hasActiveProgress: true,
        });
        const noResetBeforeStart = shouldResetOnIdentitySwitch({
          prevCondition: "C2",
          nextCondition: "C2",
          prevPid: "P0",
          nextPid: "P01",
          prevTeam: "T1",
          nextTeam: "T1",
          hasActiveProgress: false,
        });
        const resetOnCondSwitch = shouldResetOnIdentitySwitch({
          prevCondition: "C1",
          nextCondition: "C2",
          prevPid: "P01",
          nextPid: "P01",
          prevTeam: "T1",
          nextTeam: "T1",
          hasActiveProgress: false,
        });
        if (!resetOnPidSwitch || noResetBeforeStart || !resetOnCondSwitch) {
          throw new Error(
            `[S16/Fix6] shouldResetOnIdentitySwitch mismatch: pid=${resetOnPidSwitch}, preStart=${noResetBeforeStart}, cond=${resetOnCondSwitch}`,
          );
        }
        const skimPreserved = computeSessionStartTelemetryCount({
          preserveExampleSkimCount: true,
          prevExampleSkimOpenedCount: 2,
        });
        const skimReset = computeSessionStartTelemetryCount({
          preserveExampleSkimCount: false,
          prevExampleSkimOpenedCount: 2,
        });
        if (skimPreserved !== 2 || skimReset !== 0) {
          throw new Error(
            `[S16/Fix6] computeSessionStartTelemetryCount mismatch: preserved=${skimPreserved}, reset=${skimReset}`,
          );
        }

        // 7. SR-2: Synthetic mm-study-v1 privacy sentinel check (both JSON export sanitizer and 59-col CSV aggregator)
        const sanitizedExport = sanitizeStudyExportFields({
          speakerOrder: ["SECRET_SPEAKER_ALPHA", "SECRET_SPEAKER_BETA"],
          participantId: "",
          focusPerson: "SECRET_SPEAKER_ALPHA",
          prediction: {
            predictedDissentClosed: "1",
            predictedQuietSpeaker: "SECRET_SPEAKER_BETA",
            intendedStance: "SECRET_FREEFORM_STANCE_TEXT",
            intendedNote: "SECRET_INTENDED_NOTE_TEXT",
            markedTurnIds: ["turn-1"],
            pinFeels: { "turn-1": "cutoff" },
            peekedTranscript: false,
          },
          reflections: {
            "moment-1": {
              stance: "contested",
              intent: "SECRET_INTENT_PROSE",
              context: "[01:10] SECRET_CONTESTED_RATIONALE_PROSE",
              refined: true,
            },
          },
          moments: [{ id: "moment-1", timestampStart: "01:10", timestampEnd: "01:30" }],
          chosenTrigger: {
            id: "trig-1",
            whenCue: "SECRET_WHEN_CUE",
            thenMove: "SECRET_THEN_MOVE",
          },
          customWhenCue: "SECRET_CUSTOM_WHEN",
          customThenMove: "SECRET_CUSTOM_THEN",
          checkIn: {
            outcome: "tried",
            note: "SECRET_CHECKIN_FREE_TEXT",
            saved: true,
          },
        });
        const sanitizedExportJson = JSON.stringify(sanitizedExport);
        const sr2Sentinels = [
          "SECRET_SPEAKER_ALPHA",
          "SECRET_SPEAKER_BETA",
          "SECRET_FREEFORM_STANCE_TEXT",
          "SECRET_INTENDED_NOTE_TEXT",
          "SECRET_INTENT_PROSE",
          "SECRET_CONTESTED_RATIONALE_PROSE",
          "SECRET_WHEN_CUE",
          "SECRET_THEN_MOVE",
          "SECRET_CUSTOM_WHEN",
          "SECRET_CUSTOM_THEN",
          "SECRET_CHECKIN_FREE_TEXT",
          "SECRET_FILENAME_SPEAKER",
        ];
        for (const s of sr2Sentinels) {
          if (sanitizedExportJson.includes(s)) {
            throw new Error(`[S16/SR-2] Sentinel leaked into sanitized study export JSON: ${s}`);
          }
        }
        if (
          sanitizedExport.participantId !== "anon" ||
          sanitizedExport.focusPerson !== "speaker-1" ||
          sanitizedExport.prediction.predictedQuietSpeaker !== "speaker-2" ||
          sanitizedExport.prediction.intendedStance !== "custom" ||
          sanitizedExport.reflections["moment-1"].rationaleLength < 8 ||
          sanitizedExport.reflections["moment-1"].citationCount !== 1 ||
          sanitizedExport.contestedAuditTrail[0].applied !== true
        ) {
          throw new Error(
            `[S16/SR-2] Unexpected sanitized study export metadata: ${sanitizedExportJson}`,
          );
        }

        const sr2TmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mm-verify-sr2-"));
        try {
          const sentinelLog = {
            exportedAt: "2026-12-17T14:30:00.000Z",
            version: "mm-study-v1",
            sessionId: "sess-sr2-01",
            teamId: "team-sr2",
            studyCondition: "C2",
            participantId: "P88",
            lang: "en",
            presetId: "custom",
            transcriptHash: "5eeeb966",
            turnCount: 8,
            focusPerson: "SECRET_SPEAKER_ALPHA",
            mirrorMode: "rashomon",
            mediationMode: "mediated",
            packOrigin: "real-merged",
            mergedTeamPacketCount: 2,
            prediction: sanitizedExport.prediction,
            reflections: sanitizedExport.reflections,
            contestedAuditTrail: sanitizedExport.contestedAuditTrail,
            chosenTrigger: sanitizedExport.chosenTrigger,
            checkIn: sanitizedExport.checkIn,
            telemetry: {
              sessionId: "sess-sr2-01",
              teamId: "team-sr2",
              sessionStartedAt: "2026-12-17T14:20:00.000Z",
              stepEnteredAt: {},
              topicRecallCount: 2,
              unsureTopicCount: 1,
              nextActionPlan: "check-first",
              ledgerCopiedCount: 1,
              patchCopiedCount: 1,
              followUpCopiedCount: 1,
              resolvedDecisionCount: 1,
            },
          };
          fs.writeFileSync(
            path.join(sr2TmpDir, "study-SECRET_FILENAME_SPEAKER.json"),
            JSON.stringify(sentinelLog),
            "utf8",
          );
          const sr2Csv = execFileSync(
            process.execPath,
            [path.join(REPO_ROOT, "scripts", "aggregate-study-logs.mjs"), sr2TmpDir],
            { encoding: "utf8" },
          );
          for (const s of sr2Sentinels) {
            if (sr2Csv.includes(s)) {
              throw new Error(`[S16/SR-2] Sentinel leaked into 59-col CSV: ${s}`);
            }
          }
          const sr2Lines = sr2Csv.trim().split(/\r?\n/);
          const sr2Headers = sr2Lines[0].split(",");
          const sr2Cols = sr2Lines[1].split(",");
          const sr2Row = Object.fromEntries(sr2Headers.map((h, i) => [h, sr2Cols[i]]));
          if (
            sr2Headers.length !== 59 ||
            sr2Row.file !== "log-001" ||
            sr2Row.contestedAppliedCount !== "1" ||
            sr2Row.hasChosenTrigger !== "true" ||
            sr2Row.checkInOutcome !== "tried"
          ) {
            throw new Error(
              `[S16/SR-2] Unexpected SR-2 CSV output: ${JSON.stringify(sr2Row)}`,
            );
          }
        } finally {
          fs.rmSync(sr2TmpDir, { recursive: true, force: true });
        }
      }
    }

    rows.push(
      `[PASS] S16 (decision-ledger-and-repair-kit) presets=4x2 topics_neutral=OK pre_reveal_masked=OK repair_safety_combos=${repairComboCount} ad_hoc=OK r3_csv=59 sr1_sr8=OK`,
    );
  }

  // S17: R4 Per-Topic Execution Collision X-Ray & Counterfactual Live Patching
  {
    const s17EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };

    let causalStep2Count = 0;
    let causalPatchCount = 0;
    let causalFollowUpCount = 0;
    let safetyCheckedStrings = 0;

    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const rawTranscript =
          lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(rawTranscript);
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const pack = getRashomonPack(preset.id, parsed.turns, null, lang);
        const brief = buildMeetingBrief({
          presetId: preset.id,
          parsedTranscript: parsed,
          meetingGoal:
            lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
          decisionNeeded: getPresetBriefBundle(preset.id, lang).brief
            .decisionNeeded,
          lang,
        });
        const profiles = getAttendeeProfiles({
          presetId: preset.id,
          parsedTranscript: parsed,
          customAttendeeRoles: {},
          lang,
        });
        const focusProfile =
          profiles.find(
            (p) => p.name.trim().toLowerCase() === focus.trim().toLowerCase(),
          ) ?? profiles[0];
        const otherSpeakers = parsed.speakers
          .map((s) => s.name)
          .filter(
            (n) => n.trim().toLowerCase() !== focus.trim().toLowerCase(),
          );
        const allSpeakers = parsed.speakers.map((s) => s.name);

        const baseRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: pack,
          mirrorMode: "rashomon",
          focusPerson: focus,
          prediction: s17EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });

        const topic0 = topics[0];
        const row0 = baseRows[0];
        if (!topic0 || !row0 || row0.openConditions.length === 0) {
          throw new Error(
            `[S17] ${preset.id}/${lang} missing topic0 or openConditions`,
          );
        }

        // 1. Causal Sensitivity: Step 2 topicActionChoices ("proceed" vs "gate") -> Step 3 collision
        const execSpec = getTopicExecutionSpec({
          presetId: preset.id,
          parsedTranscript: parsed,
          topic: topic0,
          lang,
        });
        const proceedOpt = execSpec.actionOptions.find(
          (o) => o.polarity === "proceed",
        );
        const gateOpt = execSpec.actionOptions.find(
          (o) => o.polarity === "gate",
        );
        if (!proceedOpt || !gateOpt) {
          throw new Error(
            `[S17] ${preset.id}/${lang} missing proceed/gate action options`,
          );
        }

        const peerPackets = createSamplePeerPackets(
          parsed.turns,
          preset.id,
          focus,
          null,
          lang,
        );

        const colProceed = computeRowCollisions({
          presetId: preset.id,
          rows: baseRows,
          topics,
          topicActionChoices: { [topic0.id]: proceedOpt.id },
          peerPackets,
          parsedTranscript: parsed,
          prediction: s17EmptyPred,
          mirrorMode: "rashomon",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: pack,
          lang,
        });
        const colGate = computeRowCollisions({
          presetId: preset.id,
          rows: baseRows,
          topics,
          topicActionChoices: { [topic0.id]: gateOpt.id },
          peerPackets,
          parsedTranscript: parsed,
          prediction: s17EmptyPred,
          mirrorMode: "rashomon",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: pack,
          lang,
        });

        const rProceed = colProceed.find((c) => c.topicId === topic0.id);
        const rGate = colGate.find((c) => c.topicId === topic0.id);
        if (
          !rProceed ||
          !rGate ||
          rProceed.kind !== "hidden-gap" ||
          (rGate.kind !== "confirmed-gap" && rGate.kind !== "plan-split") ||
          rProceed.kind === rGate.kind ||
          rProceed.headline === rGate.headline ||
          JSON.stringify(rProceed.myTrack) === JSON.stringify(rGate.myTrack)
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} Step2->Step3 causal sensitivity failed: proceed=${JSON.stringify({ kind: rProceed?.kind, headline: rProceed?.headline, myTrack: rProceed?.myTrack })}, gate=${JSON.stringify({ kind: rGate?.kind, headline: rGate?.headline, myTrack: rGate?.myTrack })}`,
          );
        }
        causalStep2Count += 1;

        // 2. Causal Sensitivity: Counterfactual Option 1 vs Option 2 vs {} -> Patch & Follow-Up
        const cond0 = row0.openConditions[0];
        const row0Cfs = getRowCounterfactuals({
          presetId: preset.id,
          parsedTranscript: parsed,
          row: row0,
          lang,
        });
        const cond0Cfs = row0Cfs.filter((cf) => cf.conditionId === cond0.id);
        if (cond0Cfs.length < 2) {
          throw new Error(
            `[S17] ${preset.id}/${lang} expected >=2 counterfactuals for ${cond0.id}, got ${cond0Cfs.length}`,
          );
        }
        const cfA = cond0Cfs[0];
        const cfB = cond0Cfs[1];

        const patchA = buildMinutesPatch({
          rows: baseRows,
          brief,
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfA.id },
        });
        const patchB = buildMinutesPatch({
          rows: baseRows,
          brief,
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfB.id },
        });
        const patchEmpty = buildMinutesPatch({
          rows: baseRows,
          brief,
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: {},
        });

        if (
          patchA.blocks.length !== 1 ||
          patchB.blocks.length !== 1 ||
          patchA.markdownText === patchB.markdownText ||
          !patchA.markdownText.includes(cfA.patchLine) ||
          !patchB.markdownText.includes(cfB.patchLine) ||
          patchEmpty.blocks.length !== 0
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} Counterfactual -> MinutesPatch causal sensitivity failed`,
          );
        }
        causalPatchCount += 1;

        const audience = getDefaultFollowUpAudience(focusProfile.roleType);
        const draftA = buildRoleFollowUpDraft({
          rows: baseRows,
          brief,
          focusProfile,
          audience,
          tone: "gentle",
          channel: "slack",
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfA.id },
        });
        const draftB = buildRoleFollowUpDraft({
          rows: baseRows,
          brief,
          focusProfile,
          audience,
          tone: "gentle",
          channel: "slack",
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfB.id },
        });
        const draftEmpty = buildRoleFollowUpDraft({
          rows: baseRows,
          brief,
          focusProfile,
          audience,
          tone: "gentle",
          channel: "slack",
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: {},
        });

        if (
          draftA === draftB ||
          !draftA.includes(cfA.followUpClause) ||
          !draftB.includes(cfB.followUpClause) ||
          draftEmpty.includes(cfA.followUpClause) ||
          draftEmpty.includes(cfB.followUpClause)
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} Counterfactual -> FollowUpDraft causal sensitivity failed`,
          );
        }
        // R4 Remediation #1: Empty selectedCounterfactuals with unresolved open conditions MUST NOT claim confirmed wrap-up
        const FALSE_CONFIRMED_RE =
          /확인\s*완료|모두\s*(?:확인|정리|맞춰)|all\s+confirmed|all\s+execution\s+(?:checks|conditions)\s+(?:are|look)\s+confirmed|everything\s+.*\s+looks\s+confirmed/i;
        if (
          FALSE_CONFIRMED_RE.test(patchEmpty.markdownText) ||
          FALSE_CONFIRMED_RE.test(draftEmpty)
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} empty selectedCounterfactuals falsely claimed confirmed wrap-up: patch="${patchEmpty.markdownText}" draft="${draftEmpty}"`,
          );
        }
        causalFollowUpCount += 1;

        // 3a. Privacy safety across all headlines, patchLines, followUpClauses, patches & drafts
        for (const c of [...colProceed, ...colGate]) {
          const hCheck = validateRepairTextSafety(c.headline, allSpeakers);
          safetyCheckedStrings += 1;
          if (!hCheck.safe) {
            throw new Error(
              `[S17] ${preset.id}/${lang} unsafe headline "${c.headline}": ${hCheck.violations.join(",")}`,
            );
          }
          for (const cf of c.counterfactuals) {
            const pCheck = validateRepairTextSafety(cf.patchLine, allSpeakers);
            const fCheck = validateRepairTextSafety(
              cf.followUpClause,
              allSpeakers,
            );
            safetyCheckedStrings += 2;
            if (!pCheck.safe || !fCheck.safe) {
              throw new Error(
                `[S17] ${preset.id}/${lang} unsafe counterfactual ${cf.id}: patch=${pCheck.violations.join(",")} followUp=${fCheck.violations.join(",")}`,
              );
            }
          }
        }
        for (const [label, txt] of [
          ["patchA", patchA.markdownText],
          ["patchB", patchB.markdownText],
          ["draftA", draftA],
          ["draftB", draftB],
          ["draftEmpty", draftEmpty],
        ]) {
          const chk = validateRepairTextSafety(txt, otherSpeakers);
          safetyCheckedStrings += 1;
          if (!chk.safe) {
            throw new Error(
              `[S17] ${preset.id}/${lang} unsafe ${label}: ${chk.violations.join(",")}`,
            );
          }
        }

        // 3b. Solo & C1 Honesty: teamSignalLabel === "" and altTrack?.source !== "team"
        const colSolo = computeRowCollisions({
          presetId: preset.id,
          rows: baseRows,
          topics,
          topicActionChoices: { [topic0.id]: gateOpt.id },
          peerPackets,
          parsedTranscript: parsed,
          prediction: s17EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: pack,
          lang,
        });
        const colC1 = computeRowCollisions({
          presetId: preset.id,
          rows: baseRows,
          topics,
          topicActionChoices: { [topic0.id]: gateOpt.id },
          peerPackets,
          parsedTranscript: parsed,
          prediction: s17EmptyPred,
          mirrorMode: "rashomon",
          studyCondition: "C1",
          focusPerson: focus,
          analysis: null,
          rashomonPack: pack,
          lang,
        });
        for (const [modeLabel, cols] of [
          ["solo", colSolo],
          ["C1", colC1],
        ]) {
          for (const c of cols) {
            if (c.teamSignalLabel !== "" || c.altTrack?.source === "team") {
              throw new Error(
                `[S17] ${preset.id}/${lang} ${modeLabel} leaked team lane: signal="${c.teamSignalLabel}", altSource="${c.altTrack?.source}"`,
              );
            }
          }
        }

        // 3c. Ver.22 honest self-marked contract: hand-closed rows preserve chosen counterfactuals in patch & follow-up (matching NoteSheet)
        const resolvedRows = baseRows.map((r) =>
          r.id === row0.id
            ? {
                ...r,
                resolution: {
                  status: "resolved",
                  note: "Done",
                  updatedAt: "2026-12-18T00:00:00.000Z",
                },
              }
            : r,
        );
        const resolvedPatch = buildMinutesPatch({
          rows: resolvedRows,
          brief,
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfA.id },
        });
        const resolvedDraft = buildRoleFollowUpDraft({
          rows: resolvedRows,
          brief,
          focusProfile,
          audience,
          tone: "gentle",
          channel: "slack",
          lang,
          presetId: preset.id,
          parsedTranscript: parsed,
          selectedCounterfactuals: { [cond0.id]: cfA.id },
        });
        if (
          resolvedPatch.blocks.length !== 1 ||
          !resolvedDraft.includes(cfA.followUpClause)
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} chosen counterfactual on self-marked row vanished from patch/follow-up`,
          );
        }

        // 3c-2. Marking ALL rows "resolved" with uncovered open conditions emits neutral self-marked wrap-up (NEVER claims confirmed!)
        const allResolvedRows = baseRows.map((r) => ({
          ...r,
          resolution: {
            status: "resolved",
            note: "Confirmed",
            updatedAt: "2026-12-18T00:00:00.000Z",
          },
        }));
        const allResolvedPatch = buildMinutesPatch({
          rows: allResolvedRows,
          brief,
          lang,
          selectedCounterfactuals: {},
        });
        const allResolvedDraft = buildRoleFollowUpDraft({
          rows: allResolvedRows,
          brief,
          focusProfile,
          audience,
          tone: "gentle",
          channel: "slack",
          lang,
          selectedCounterfactuals: {},
        });
        const SELF_MARKED_WRAPUP_RE =
          lang === "ko" ? /직접\s*완료\s*표시/ : /self-marked|marked.*done/i;
        const OVERCLAIM_CONFIRMED_RE =
          lang === "ko" ? /확인\s*완료/ : /all execution (?:conditions|checks) (?:are|look) confirmed/i;
        if (
          allResolvedPatch.blocks.length !== 0 ||
          !SELF_MARKED_WRAPUP_RE.test(allResolvedPatch.markdownText) ||
          OVERCLAIM_CONFIRMED_RE.test(allResolvedPatch.markdownText) ||
          !SELF_MARKED_WRAPUP_RE.test(allResolvedDraft) ||
          OVERCLAIM_CONFIRMED_RE.test(allResolvedDraft)
        ) {
          throw new Error(
            `[S17] ${preset.id}/${lang} all-self-marked rows failed neutral self-marked wrap-up`,
          );
        }
      }
    }

    // 3d-0. Cross-topic isolation: changing my topic-1 choice from "gate" to "proceed" MUST NOT mutate topic-2 or topic-3
    for (const lang of ["ko", "en"]) {
      const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const raw = lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn;
      const focus = lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn;
      const parsed = parseTranscript(raw);
      const topics = extractNeutralTopics({
        presetId: pilot.id,
        parsedTranscript: parsed,
        lang,
      });
      const pack = getRashomonPack(pilot.id, parsed.turns, null, lang);
      const peerSpeaker =
        parsed.speakers.find(
          (s) => s.name.trim().toLowerCase() !== focus.trim().toLowerCase(),
        )?.name ?? "현아";
      const peerGateAll = createBlindPinPacket({
        turns: parsed.turns,
        speaker: peerSpeaker,
        prediction: s17EmptyPred,
        topicFeels: {
          "topic-1": "conditional",
          "topic-2": "conditional",
          "topic-3": "conditional",
        },
        topicActions: {
          "topic-1": "gate",
          "topic-2": "gate",
          "topic-3": "gate",
        },
        nextActionPlan: "check-first",
      });
      const spec0 = getTopicExecutionSpec({
        presetId: pilot.id,
        parsedTranscript: parsed,
        topic: topics[0],
        lang,
      });
      const spec1 = getTopicExecutionSpec({
        presetId: pilot.id,
        parsedTranscript: parsed,
        topic: topics[1],
        lang,
      });
      const spec2 = getTopicExecutionSpec({
        presetId: pilot.id,
        parsedTranscript: parsed,
        topic: topics[2],
        lang,
      });
      const t0Gate = spec0.actionOptions.find((o) => o.polarity === "gate");
      const t0Proceed = spec0.actionOptions.find(
        (o) => o.polarity === "proceed",
      );
      const t1Gate = spec1.actionOptions.find((o) => o.polarity === "gate");
      const t2Gate = spec2.actionOptions.find((o) => o.polarity === "gate");

      const rowsBefore = buildDecisionLedger({
        presetId: pilot.id,
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: pack,
        mirrorMode: "rashomon",
        focusPerson: focus,
        prediction: s17EmptyPred,
        topicFeels: {
          "topic-1": "conditional",
          "topic-2": "conditional",
          "topic-3": "conditional",
        },
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        peerPackets: [peerGateAll],
        revealComparison: true,
        lang,
      });
      const rowsAfter = buildDecisionLedger({
        presetId: pilot.id,
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: pack,
        mirrorMode: "rashomon",
        focusPerson: focus,
        prediction: s17EmptyPred,
        topicFeels: {
          "topic-1": "settled",
          "topic-2": "conditional",
          "topic-3": "conditional",
        },
        // Even if global nextActionPlan differs, computeRowCollisions MUST NOT bleed it into topic-2 / topic-3
        nextActionPlan: "start-now",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        peerPackets: [peerGateAll],
        revealComparison: true,
        lang,
      });

      const colsBefore = computeRowCollisions({
        presetId: pilot.id,
        rows: rowsBefore,
        topics,
        topicActionChoices: {
          "topic-1": t0Gate.id,
          "topic-2": t1Gate.id,
          "topic-3": t2Gate.id,
        },
        peerPackets: [peerGateAll],
        parsedTranscript: parsed,
        prediction: s17EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: pack,
        lang,
      });
      const colsAfter = computeRowCollisions({
        presetId: pilot.id,
        rows: rowsAfter,
        topics,
        topicActionChoices: {
          "topic-1": t0Proceed.id,
          "topic-2": t1Gate.id,
          "topic-3": t2Gate.id,
        },
        peerPackets: [peerGateAll],
        parsedTranscript: parsed,
        prediction: s17EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: pack,
        lang,
      });

      if (colsBefore[0].kind === colsAfter[0].kind) {
        throw new Error(
          `[S17/cross-topic/${lang}] topic-1 failed to change when switched from gate to proceed`,
        );
      }
      for (const idx of [1, 2]) {
        const b = colsBefore[idx];
        const a = colsAfter[idx];
        const bSnap = JSON.stringify({
          kind: b.kind,
          headline: b.headline,
          teamSignalLabel: b.teamSignalLabel,
          altTrack: b.altTrack,
        });
        const aSnap = JSON.stringify({
          kind: a.kind,
          headline: a.headline,
          teamSignalLabel: a.teamSignalLabel,
          altTrack: a.altTrack,
        });
        if (bSnap !== aSnap) {
          throw new Error(
            `[S17/cross-topic/${lang}] topic-${idx + 1} mutated when only topic-1 changed: before=${bSnap} after=${aSnap}`,
          );
        }
      }

      // Also verify plan-split phrasing uses honest non-overclaiming copy
      const rowsNoCond = rowsAfter.map((r, i) =>
        i === 0 ? { ...r, openConditions: [] } : r,
      );
      const splitCols = computeRowCollisions({
        presetId: pilot.id,
        rows: rowsNoCond,
        topics,
        topicActionChoices: {
          "topic-1": t0Proceed.id,
          "topic-2": t1Gate.id,
          "topic-3": t2Gate.id,
        },
        peerPackets: [peerGateAll],
        parsedTranscript: parsed,
        prediction: s17EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: pack,
        lang,
      });
      const expectedSplitHeadline =
        lang === "ko"
          ? "착수 전제·순서가 다를 수 있어 확인이 필요해요"
          : "Start assumptions differ—worth confirming order";
      if (
        splitCols[0].kind !== "plan-split" ||
        splitCols[0].headline !== expectedSplitHeadline
      ) {
        throw new Error(
          `[S17/plan-split/${lang}] unexpected headline: kind=${splitCols[0].kind}, headline="${splitCols[0].headline}"`,
        );
      }
    }

    // 3d. Custom transcript without peerPackets: zero fabricated plan-split/team altTrack, empty teamSignalLabel & full repair safety
    {
      const adHocParsed = parseTranscript(AD_HOC_KO);
      const adHocTopics = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        lang: "ko",
      });
      const adHocPack = getRashomonPack("custom", adHocParsed.turns, null, "ko");
      const adHocRows = buildDecisionLedger({
        presetId: "custom",
        topics: adHocTopics,
        parsedTranscript: adHocParsed,
        analysis: null,
        rashomonPack: adHocPack,
        mirrorMode: "rashomon",
        focusPerson: "수빈",
        prediction: s17EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      const adHocSpec0 = getTopicExecutionSpec({
        presetId: "custom",
        parsedTranscript: adHocParsed,
        topic: adHocTopics[0],
        lang: "ko",
      });
      const adHocProceed = adHocSpec0.actionOptions.find(
        (o) => o.polarity === "proceed",
      );
      const adHocCols = computeRowCollisions({
        presetId: "custom",
        rows: adHocRows,
        topics: adHocTopics,
        topicActionChoices: adHocProceed
          ? { [adHocTopics[0].id]: adHocProceed.id }
          : {},
        peerPackets: [],
        parsedTranscript: adHocParsed,
        prediction: s17EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: "수빈",
        analysis: null,
        rashomonPack: adHocPack,
        lang: "ko",
      });
      const adHocSpeakers = adHocParsed.speakers.map((s) => s.name);
      for (const c of adHocCols) {
        if (
          c.kind === "plan-split" ||
          c.altTrack?.source === "team" ||
          c.teamSignalLabel !== ""
        ) {
          throw new Error(
            `[S17] custom without peers leaked team lane: kind=${c.kind}, teamSignalLabel="${c.teamSignalLabel}", altSource=${c.altTrack?.source}`,
          );
        }
        const hCheck = validateRepairTextSafety(c.headline, adHocSpeakers);
        safetyCheckedStrings += 1;
        if (!hCheck.safe) {
          throw new Error(
            `[S17] custom unsafe headline "${c.headline}": ${hCheck.violations.join(",")}`,
          );
        }
        for (const cf of c.counterfactuals) {
          const pCheck = validateRepairTextSafety(cf.patchLine, adHocSpeakers);
          const fCheck = validateRepairTextSafety(
            cf.followUpClause,
            adHocSpeakers,
          );
          safetyCheckedStrings += 2;
          if (!pCheck.safe || !fCheck.safe) {
            throw new Error(
              `[S17] custom unsafe counterfactual ${cf.id}: patch=${pCheck.violations.join(",")} followUp=${fCheck.violations.join(",")}`,
            );
          }
        }
      }

      // 3e. MM1: packet topicActions roundtrip & backward-compatibility
      const pktWithActions = createBlindPinPacket({
        turns: adHocParsed.turns,
        speaker: "수빈",
        prediction: {
          ...s17EmptyPred,
          intendedNote: "PRIVATE_R4_NOTE_DO_NOT_SHARE",
        },
        topicActions: {
          "topic-1": "proceed",
          "topic-2": "gate",
          "topic-3": "invalid-value",
        },
      });
      const encoded = encodePacketCode(pktWithActions);
      const decoded = decodeBlindPinPacket(encoded);
      if (
        !decoded.ok ||
        decoded.packet.topicActions?.["topic-1"] !== "proceed" ||
        decoded.packet.topicActions?.["topic-2"] !== "gate" ||
        decoded.packet.topicActions?.["topic-3"] !== undefined ||
        decoded.packet.intendedNote !== "" ||
        encoded.includes("PRIVATE_R4_NOTE")
      ) {
        throw new Error(
          `[S17] MM1 topicActions roundtrip failed: ${JSON.stringify(decoded)}`,
        );
      }
    }

    if (
      causalStep2Count !== 8 ||
      causalPatchCount !== 8 ||
      causalFollowUpCount !== 8
    ) {
      throw new Error(
        `[S17] Expected 8/8 causal checks, got step2=${causalStep2Count}, patch=${causalPatchCount}, followUp=${causalFollowUpCount}`,
      );
    }

    rows.push(
      `[PASS] S17 (r4-collision-xray-and-counterfactual-repair) step2_causal=${causalStep2Count}/8 patch_causal=${causalPatchCount}/8 followup_causal=${causalFollowUpCount}/8 safety_checked=${safetyCheckedStrings} empty_cf_honest=OK cross_topic_isolated=OK solo_c1_custom=OK resolved_excluded=OK mm1_topicActions=OK`,
    );
  }

  // S18: R5 Verbatim Proof Engine, Deterministic Custom Q&A Matcher, Dependency Composition & Clause-Linked Dispatch
  {
    const s18EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };

    let verbatimQuotesChecked = 0;
    let clauseParityChecks = 0;
    const demoSignaturesByLang = { ko: new Set(), en: new Set() };

    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const rawTranscript =
          lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(rawTranscript);
        const turnsById = new Map(parsed.turns.map((t) => [t.id, t]));
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const pack = getRashomonPack(preset.id, parsed.turns, null, lang);
        const brief = buildMeetingBrief({
          presetId: preset.id,
          parsedTranscript: parsed,
          meetingGoal:
            lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
          decisionNeeded: getPresetBriefBundle(preset.id, lang).brief
            .decisionNeeded,
          lang,
        });
        const profiles = getAttendeeProfiles({
          presetId: preset.id,
          parsedTranscript: parsed,
          customAttendeeRoles: {},
          lang,
        });
        const focusProfile =
          profiles.find(
            (p) => p.name.trim().toLowerCase() === focus.trim().toLowerCase(),
          ) ?? profiles[0];
        const otherSpeakers = parsed.speakers
          .map((s) => s.name)
          .filter(
            (n) => n.trim().toLowerCase() !== focus.trim().toLowerCase(),
          );

        // Hook & shortDurationLabel checks
        const hook = getPresetHook(preset.id, lang);
        const hookSafety = validateRepairTextSafety(hook, []);
        if (
          !brief.shortDurationLabel ||
          !brief.hookLine ||
          brief.hookLine !== hook ||
          !hookSafety.safe ||
          (lang === "ko" ? hook.length > 42 : hook.length > 78)
        ) {
          throw new Error(
            `[S18/hook] ${preset.id}/${lang} invalid hook or shortDurationLabel: hook="${hook}" (${hook.length}) short="${brief.shortDurationLabel}" violations=${hookSafety.violations.join(",")}`,
          );
        }

        const ledgerRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: pack,
          mirrorMode: "rashomon",
          focusPerson: focus,
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const collisions = computeRowCollisions({
          presetId: preset.id,
          rows: ledgerRows,
          topics,
          topicActionChoices: {},
          peerPackets: createSamplePeerPackets(
            parsed.turns,
            preset.id,
            focus,
            null,
            lang,
          ),
          parsedTranscript: parsed,
          prediction: s18EmptyPred,
          mirrorMode: "rashomon",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: pack,
          lang,
        });

        // 1. Verbatim Prefix Proof (exposed + protectSpeakerNames: true)
        for (let i = 0; i < collisions.length; i += 1) {
          const row = ledgerRows[i];
          const col = collisions[i];
          const proofOpen = getRowProofQuotes({
            row,
            collision: col,
            turns: parsed.turns,
            attendeeProfiles: profiles,
            protectSpeakerNames: false,
            lang,
          });
          const proofProtected = getRowProofQuotes({
            row,
            collision: col,
            turns: parsed.turns,
            attendeeProfiles: profiles,
            protectSpeakerNames: true,
            lang,
          });
          if (proofOpen.items.length === 0 || proofProtected.items.length !== proofOpen.items.length) {
            throw new Error(
              `[S18/proof] ${preset.id}/${lang} row ${row.id} returned empty/mismatched proof quotes`,
            );
          }
          for (let qIdx = 0; qIdx < proofOpen.items.length; qIdx += 1) {
            const item = proofOpen.items[qIdx];
            const prot = proofProtected.items[qIdx];
            const srcTurn = turnsById.get(item.turnId);
            if (!srcTurn) {
              throw new Error(`[S18/proof] invalid turnId ${item.turnId}`);
            }
            const trimmedSrc = srcTurn.text.trim();
            if (
              !item.excerpt ||
              !trimmedSrc.startsWith(item.excerpt) ||
              item.truncated !== (item.excerpt.length < trimmedSrc.length)
            ) {
              throw new Error(
                `[S18/proof] ${preset.id}/${lang} non-verbatim excerpt "${item.excerpt}" vs "${trimmedSrc}"`,
              );
            }
            const aliasRe =
              lang === "ko" ? /^참석자\s+[A-Z]+$/ : /^Participant\s+[A-Z]+$/;
            if (
              !aliasRe.test(prot.speaker) ||
              prot.speaker === srcTurn.speaker ||
              prot.roleTag !== undefined
            ) {
              throw new Error(
                `[S18/proof] ${preset.id}/${lang} protectSpeakerNames invalid alias speaker="${prot.speaker}" roleTag="${prot.roleTag}"`,
              );
            }
            verbatimQuotesChecked += 1;
          }
        }

        // 2. Scenario & Seat-Driven Home X-Ray
        const demoDefault = getPresetDemoXray(preset.id, lang);
        const demoSig = JSON.stringify({
          hook: demoDefault.hookLine,
          rows: demoDefault.rows.map((r) => r.title),
          quotes: demoDefault.crack.quotes.map((q) => q.excerpt),
          cfs: demoDefault.crack.counterfactuals.map((c) => c.id),
        });
        demoSignaturesByLang[lang].add(demoSig);
        if (
          demoDefault.rows.length < 2 ||
          demoDefault.crack.quotes.length === 0 ||
          demoDefault.crack.counterfactuals.length < 2
        ) {
          throw new Error(
            `[S18/demo] ${preset.id}/${lang} incomplete PresetDemoXray`,
          );
        }
        for (const dq of demoDefault.crack.quotes) {
          const srcTurn = turnsById.get(dq.turnId);
          if (!srcTurn || !srcTurn.text.trim().startsWith(dq.excerpt)) {
            throw new Error(
              `[S18/demo] ${preset.id}/${lang} non-verbatim demo quote "${dq.excerpt}"`,
            );
          }
        }

        // 3. Strict-Blind getMyPlanTrack
        const specMap = new Map(
          topics.map((tp) => [
            tp.id,
            getTopicExecutionSpec({
              presetId: preset.id,
              parsedTranscript: parsed,
              topic: tp,
              lang,
            }),
          ]),
        );
        const firstOpt = specMap.get(topics[0].id).actionOptions[0];
        const stops = getMyPlanTrack({
          topics,
          specs: specMap,
          topicActionChoices: { [topics[0].id]: firstOpt.id },
        });
        const ALLOWED_PLAN_KEYS = new Set([
          "topicId",
          "order",
          "topicTitle",
          "optionId",
          "choiceLabel",
          "firstStep",
          "secondStep",
          "polarity",
        ]);
        for (const stop of stops) {
          for (const k of Object.keys(stop)) {
            if (!ALLOWED_PLAN_KEYS.has(k)) {
              throw new Error(
                `[S18/blind-track] forbidden key "${k}" leaked into MyPlanTrackStop`,
              );
            }
          }
        }
        if (stops[0].optionId !== firstOpt.id || stops[1].optionId !== null) {
          throw new Error(
            `[S18/blind-track] unexpected stop selection state: ${JSON.stringify(stops)}`,
          );
        }

        // 5b. Clause-Linked Dispatch parity & safety across channels and counterfactual states
        const cond0 = ledgerRows[0].openConditions[0];
        const cf0 = getRowCounterfactuals({
          presetId: preset.id,
          parsedTranscript: parsed,
          row: ledgerRows[0],
          lang,
        }).find((c) => c.conditionId === cond0.id);
        const validRowIds = new Set(ledgerRows.map((r) => r.id));
        const audience = getDefaultFollowUpAudience(focusProfile.roleType);

        for (const channel of ["slack", "email", "spoken"]) {
          for (const cfState of [{}, { [cond0.id]: cf0.id }]) {
            const opts = {
              rows: ledgerRows,
              brief,
              focusProfile,
              audience,
              tone: "gentle",
              channel,
              selectedCounterfactuals: cfState,
              lang,
            };
            const clauseOut = buildRoleFollowUpClauses(opts);
            const draftOut = buildRoleFollowUpDraft(opts);
            if (clauseOut.plainText !== draftOut) {
              throw new Error(
                `[S18/clauses] ${preset.id}/${lang}/${channel} plainText !== buildRoleFollowUpDraft`,
              );
            }
            const safety = validateRepairTextSafety(
              clauseOut.plainText,
              otherSpeakers,
            );
            if (!safety.safe) {
              throw new Error(
                `[S18/clauses] ${preset.id}/${lang}/${channel} unsafe plainText: ${safety.violations.join(",")}`,
              );
            }
            for (const cl of clauseOut.clauses) {
              if (!validRowIds.has(cl.rowId) || cl.rowOrder < 1) {
                throw new Error(
                  `[S18/clauses] invalid row linkage on clause ${cl.id}`,
                );
              }
              if (
                cl.tone === "patch" &&
                (!cl.conditionId ||
                  !cl.cfId ||
                  cl.turnIds.length === 0 ||
                  cl.timestamps.length === 0)
              ) {
                throw new Error(
                  `[S18/clauses] patch clause missing provenance: ${JSON.stringify(cl)}`,
                );
              }
            }
            clauseParityChecks += 1;
          }
        }
      }
    }

    if (demoSignaturesByLang.ko.size !== 4 || demoSignaturesByLang.en.size !== 4) {
      throw new Error(
        `[S18/demo] expected 4 distinct preset demos per lang, got ko=${demoSignaturesByLang.ko.size} en=${demoSignaturesByLang.en.size}`,
      );
    }

    // Seat-driven Home X-Ray switch (lead vs practitioner flips meTrack/otherTrack)
    for (const [lang, leadSeat, pracSeat] of [
      ["ko", "태윤", "지수"],
      ["en", "Taeyun", "Jisu"],
    ]) {
      const demoLead = getPresetDemoXray("pilot-direction", lang, leadSeat);
      const demoPrac = getPresetDemoXray("pilot-direction", lang, pracSeat);
      if (
        demoLead.crack.meTrack.firstStep === demoPrac.crack.meTrack.firstStep ||
        demoLead.crack.meTrack.label !== leadSeat ||
        demoPrac.crack.meTrack.label !== pracSeat ||
        demoLead.crack.meTrack.firstStep !== demoPrac.crack.otherTrack.firstStep
      ) {
        throw new Error(
          `[S18/demo-seat/${lang}] seat perspective did not flip cleanly: lead=${JSON.stringify(demoLead.crack.meTrack)} prac=${JSON.stringify(demoPrac.crack.meTrack)}`,
        );
      }
    }

    // 4. Custom Transcript Q&A Matching + Post-Reveal Concrete displayTitle
    {
      const qaAnsweredRaw = `[00:10] Alex: When is QA scheduled?\n[00:18] Mina: QA is Friday at noon, before deployment.\n[00:25] Alex: Great, we agreed to ship after Friday QA.`;
      const qaShiftedRaw = `[00:10] Alex: When is QA scheduled?\n[00:18] Mina: Let us move on to pricing.`;

      const parsedA = parseTranscript(qaAnsweredRaw);
      const parsedB = parseTranscript(qaShiftedRaw);
      const topicsA = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsedA,
        lang: "en",
      });
      const topicsB = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsedB,
        lang: "en",
      });

      const blindRowsA = buildDecisionLedger({
        presetId: "custom",
        topics: topicsA,
        parsedTranscript: parsedA,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: "Alex",
        prediction: s18EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: false,
        lang: "en",
      });
      const revealRowsA = buildDecisionLedger({
        presetId: "custom",
        topics: topicsA,
        parsedTranscript: parsedA,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: "Alex",
        prediction: s18EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "en",
      });
      const revealRowsB = buildDecisionLedger({
        presetId: "custom",
        topics: topicsB,
        parsedTranscript: parsedB,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: "Alex",
        prediction: s18EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "en",
      });

      if (
        blindRowsA[0].displayTitle !== "Discussion part 1" ||
        revealRowsA[0].displayTitle === "Discussion part 1" ||
        /alex|mina/i.test(revealRowsA[0].displayTitle) ||
        revealRowsA[0].openConditions.length !== 0
      ) {
        throw new Error(
          `[S18/qa-answered] expected concrete post-reveal displayTitle and 0 openConditions, got blind="${blindRowsA[0].displayTitle}" reveal="${revealRowsA[0].displayTitle}" conds=${JSON.stringify(revealRowsA[0].openConditions)}`,
        );
      }

      const condB = revealRowsB[0].openConditions[0];
      const cfsB = getRowCounterfactuals({
        presetId: "custom",
        parsedTranscript: parsedB,
        row: revealRowsB[0],
        lang: "en",
      });
      if (
        !condB ||
        !condB.id.endsWith("-schedule") ||
        !condB.evidenceTurnIds.includes("turn-1") ||
        !condB.evidenceTurnIds.includes("turn-2") ||
        cfsB.length < 2 ||
        !/timing/i.test(cfsB[0].chipLabel) ||
        !/checkpoint/i.test(cfsB[1].chipLabel)
      ) {
        throw new Error(
          `[S18/qa-shifted] expected schedule condition + schedule counterfactuals, got cond=${JSON.stringify(condB)} cfs=${JSON.stringify(cfsB.map((c) => c.chipLabel))}`,
        );
      }
      for (const cf of cfsB) {
        const s1 = validateRepairTextSafety(cf.patchLine, ["Alex", "Mina"]);
        const s2 = validateRepairTextSafety(cf.followUpClause, ["Alex", "Mina"]);
        if (!s1.safe || !s2.safe) {
          throw new Error(
            `[S18/qa-shifted] unsafe schedule counterfactual: ${s1.violations.concat(s2.violations).join(",")}`,
          );
        }
      }

      // Also verify verbatim proof quotes on custom transcripts (A, B, AD_HOC_KO)
      for (const [label, parsedCustom, rowsCustom, topicsCustom, langCustom] of [
        ["qa-A", parsedA, revealRowsA, topicsA, "en"],
        ["qa-B", parsedB, revealRowsB, topicsB, "en"],
      ]) {
        const colsCustom = computeRowCollisions({
          presetId: "custom",
          rows: rowsCustom,
          topics: topicsCustom,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedCustom,
          prediction: s18EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: "Alex",
          analysis: null,
          rashomonPack: null,
          lang: langCustom,
        });
        const customProof = getRowProofQuotes({
          row: rowsCustom[0],
          collision: colsCustom[0],
          turns: parsedCustom.turns,
          protectSpeakerNames: true,
          lang: langCustom,
        });
        const tMap = new Map(parsedCustom.turns.map((t) => [t.id, t]));
        const customAliasRe = /^Participant\s+[A-Z]+$/;
        for (const item of customProof.items) {
          const src = tMap.get(item.turnId);
          if (
            !src ||
            !src.text.trim().startsWith(item.excerpt) ||
            !customAliasRe.test(item.speaker) ||
            item.speaker === src.speaker ||
            item.roleTag !== undefined
          ) {
            throw new Error(
              `[S18/custom-proof/${label}] invalid quote: ${JSON.stringify(item)}`,
            );
          }
          verbatimQuotesChecked += 1;
        }
      }
    }

    // 6. Strategic Reviewer R5 Domain Edge-Case Regression Probes (Fixes 1–5)
    {
      // Probe 1 (P0): Opted-in contested rationale containing attendee names & blame MUST sanitize cleanly
      for (const [lang, rawReason, bannedNames] of [
        [
          "ko",
          "태윤이 일정을 너무 급하게 일방적으로 닫았고 지수의 검증 요청을 무시했어요",
          ["태윤", "지수", "민준", "현아"],
        ],
        [
          "en",
          "Taeyoon rushed the schedule and Jisoo raised a seat check issue that was ignored",
          ["Taeyun", "Taeyoon", "Jisu", "Jisoo", "Minjun", "Hyunah"],
        ],
      ]) {
        const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
        const parsed = parseTranscript(
          lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn,
        );
        const brief = buildMeetingBrief({
          presetId: pilot.id,
          parsedTranscript: parsed,
          lang,
        });
        const profiles = getAttendeeProfiles({
          presetId: pilot.id,
          parsedTranscript: parsed,
          lang,
        });
        const focusProfile = profiles[1] ?? profiles[0];
        const topics = extractNeutralTopics({
          presetId: pilot.id,
          parsedTranscript: parsed,
          lang,
        });
        const baseRows = buildDecisionLedger({
          presetId: pilot.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focusProfile.name,
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const contestedRows = baseRows.map((r, idx) =>
          idx === 0
            ? { ...r, ledgerStatus: "contested", myCounterReason: rawReason }
            : r,
        );
        const clausesOut = buildRoleFollowUpClauses({
          rows: contestedRows,
          brief,
          focusProfile,
          audience: "lead-1on1",
          tone: "gentle",
          channel: "slack",
          includeContestedReason: true,
          parsedTranscript: parsed,
          attendeeNames: bannedNames,
          lang,
        });
        const contestedClause = clausesOut.clauses.find(
          (c) => c.tone === "contested",
        );
        const draftSafety = validateRepairTextSafety(
          clausesOut.plainText,
          bannedNames,
        );
        const directSanitized = sanitizeContestedReasonForFollowUp(
          rawReason,
          bannedNames,
          lang,
        );
        const directSafety = validateRepairTextSafety(
          directSanitized,
          bannedNames,
        );
        if (!contestedClause || !draftSafety.safe || !directSafety.safe) {
          throw new Error(
            `[S18/probe1-contested/${lang}] speaker/blame leak: draftViolations=${draftSafety.violations.join(",")} directViolations=${directSafety.violations.join(",")} text="${clausesOut.plainText}"`,
          );
        }
      }

      // Probe 2 (P1): Answered QA -> affirmative decision -> later same-chapter postponement MUST resolve to needs-check (EN & KO)
      for (const [lang, deferredRaw, focus] of [
        [
          "en",
          `[00:10] Alex: When does QA finish?\n[00:20] Sam: QA finishes Thursday.\n[00:30] Alex: Great, Plan B is approved.\n[00:40] Alex: Actually let's postpone the decision until Friday.`,
          "Alex",
        ],
        [
          "ko",
          `[00:10] 민수: QA 일정 언제 끝나나요?\n[00:20] 지영: 목요일에 끝납니다.\n[00:30] 민수: 좋습니다, 배포하기로 결정했습니다.\n[00:40] 민수: 아, 역시 금요일까지 결정 보류합시다.`,
          "민수",
        ],
      ]) {
        const parsed = parseTranscript(deferredRaw);
        const topics = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: parsed,
          lang,
        });
        const singleChapterTopics = [
          {
            ...topics[0],
            id: "topic-1",
            order: 1,
            turnIds: parsed.turns.map((t) => t.id),
            startTurnIndex: 0,
            endTurnIndex: parsed.turns.length - 1,
          },
        ];
        const rowsDef = buildDecisionLedger({
          presetId: "custom",
          topics: singleChapterTopics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s18EmptyPred,
          topicFeels: { "topic-1": "settled" },
          nextActionPlan: "start-now",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        if (
          rowsDef[0].ledgerStatus !== "needs-check" ||
          rowsDef[0].openConditions.length === 0 ||
          !rowsDef[0].openConditions[0].evidenceTurnIds.includes("turn-4")
        ) {
          throw new Error(
            `[S18/probe2-deferral/${lang}] expected needs-check anchored to turn-4, got status=${rowsDef[0].ledgerStatus} conds=${JSON.stringify(rowsDef[0].openConditions)}`,
          );
        }
      }

      // Probe 3 (P1): Subject compatibility & topic-shift termination in matchQuestionAnswerInChapter
      {
        const mismatchParsed = parseTranscript(
          `[00:10] Alex: Who owns deployment?\n[00:18] Sam: I will review the budget.`,
        );
        const mismatchQA = matchQuestionAnswerInChapter(
          mismatchParsed.turns,
          0,
          "owner",
        );
        const mismatchTopics = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: mismatchParsed,
          lang: "en",
        });
        const mismatchRows = buildDecisionLedger({
          presetId: "custom",
          topics: mismatchTopics,
          parsedTranscript: mismatchParsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "Alex",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        if (
          mismatchQA.answered !== false ||
          mismatchRows[0].ledgerStatus !== "needs-check" ||
          mismatchRows[0].openConditions.length === 0
        ) {
          throw new Error(
            `[S18/probe3-mismatch] budget reply falsely answered deployment owner question: qa=${JSON.stringify(mismatchQA)} row=${JSON.stringify(mismatchRows[0])}`,
          );
        }

        const matchedParsed = parseTranscript(
          `[00:10] Alex: Who owns deployment?\n[00:18] Sam: I'll take deployment ownership.`,
        );
        const matchedQA = matchQuestionAnswerInChapter(
          matchedParsed.turns,
          0,
          "owner",
        );
        if (matchedQA.answered !== true || matchedQA.answerTurnId !== "turn-2") {
          throw new Error(
            `[S18/probe3-match] valid deployment owner reply failed to match: ${JSON.stringify(matchedQA)}`,
          );
        }

        const shiftedParsed = parseTranscript(
          `[00:10] Alex: Who owns deployment?\n[00:18] Sam: Moving on to budget for now.\n[00:25] Mina: I'll take deployment ownership.`,
        );
        const shiftedQA = matchQuestionAnswerInChapter(
          shiftedParsed.turns,
          0,
          "owner",
        );
        if (shiftedQA.answered !== false || shiftedQA.dismissalTurnId !== "turn-2") {
          throw new Error(
            `[S18/probe3-shift] explicit topic shift did not terminate forward scan: ${JSON.stringify(shiftedQA)}`,
          );
        }
      }

      // Probe 4 (P1): Chapter-scoped verbatim quotes, no fake "concern" on polite sign-offs, stable aliases
      {
        const multiChapterRaw = [
          "[00:10] Alex: When is QA scheduled?",
          "[00:20] Alex: We still need the QA date confirmed before launch.",
          "[03:10] Mina: We approved the new pricing tier today.",
          "[03:20] Sam: Thanks everyone.",
        ].join("\n");
        const parsedMulti = parseTranscript(multiChapterRaw);
        const topicsMulti = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: parsedMulti,
          lang: "en",
        });
        if (topicsMulti.length < 2) {
          throw new Error(
            `[S18/probe4] expected >=2 chapters for multi-chapter custom transcript, got ${topicsMulti.length}`,
          );
        }
        const rowsMulti = buildDecisionLedger({
          presetId: "custom",
          topics: topicsMulti,
          parsedTranscript: parsedMulti,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "Alex",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        const colsMulti = computeRowCollisions({
          presetId: "custom",
          rows: rowsMulti,
          topics: topicsMulti,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedMulti,
          prediction: s18EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: "Alex",
          analysis: null,
          rashomonPack: null,
          lang: "en",
        });

        // Call getRowProofQuotes WITHOUT passing `topics` to verify deterministic chapter clamping
        const ch1Proof = getRowProofQuotes({
          row: rowsMulti[0],
          collision: colsMulti[0],
          turns: parsedMulti.turns,
          protectSpeakerNames: true,
          lang: "en",
        });
        const ch2Proof = getRowProofQuotes({
          row: rowsMulti[1],
          collision: colsMulti[1],
          turns: parsedMulti.turns,
          protectSpeakerNames: true,
          lang: "en",
        });

        const ch1Ids = ch1Proof.items.map((q) => q.turnId);
        if (
          ch1Ids.some((id) => !topicsMulti[0].turnIds.includes(id)) ||
          ch1Proof.items.some((q) => /pricing/i.test(q.excerpt))
        ) {
          throw new Error(
            `[S18/probe4-scope] Chapter 1 leaked turns from Chapter 2: ${JSON.stringify(ch1Proof.items)}`,
          );
        }
        // Two remarks by Alex in Chapter 1 MUST share the exact same stable alias ("Participant A")
        if (
          ch1Proof.items.length >= 2 &&
          ch1Proof.items[0].speaker !== ch1Proof.items[1].speaker
        ) {
          throw new Error(
            `[S18/probe4-alias] same speaker received different aliases: ${JSON.stringify(ch1Proof.items)}`,
          );
        }
        // Polite sign-off "Thanks everyone." MUST NEVER be labeled "concern"
        if (
          ch2Proof.items.some(
            (q) => /thanks everyone/i.test(q.excerpt) && q.role === "concern",
          )
        ) {
          throw new Error(
            `[S18/probe4-signoff] polite sign-off mislabeled as concern: ${JSON.stringify(ch2Proof.items)}`,
          );
        }
        const aliasMapKo = buildLockedSpeakerAliasMap(["민수", "지영", "민수"], "ko");
        if (aliasMapKo["민수"] !== "참석자 A" || aliasMapKo["지영"] !== "참석자 B") {
          throw new Error(
            `[S18/probe4-alias-ko] unexpected KO alias map: ${JSON.stringify(aliasMapKo)}`,
          );
        }
      }

      // Probe 5 (P1): Language-independent evaluateRowRepairState parity across ALL multi-patch pairs (including cf-pilot-1-parallel + cf-pilot-2-halfday)
      {
        const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
        const parsedKo = parseTranscript(pilot.transcriptKo);
        const parsedEn = parseTranscript(pilot.transcriptEn);
        const topicsKo = extractNeutralTopics({
          presetId: pilot.id,
          parsedTranscript: parsedKo,
          lang: "ko",
        });
        const topicsEn = extractNeutralTopics({
          presetId: pilot.id,
          parsedTranscript: parsedEn,
          lang: "en",
        });
        const rowsKo = buildDecisionLedger({
          presetId: pilot.id,
          topics: topicsKo,
          parsedTranscript: parsedKo,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "태윤",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "ko",
        });
        const rowsEn = buildDecisionLedger({
          presetId: pilot.id,
          topics: topicsEn,
          parsedTranscript: parsedEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "Taeyun",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        const colsKo = computeRowCollisions({
          presetId: pilot.id,
          rows: rowsKo,
          topics: topicsKo,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedKo,
          prediction: s18EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: "태윤",
          analysis: null,
          rashomonPack: null,
          lang: "ko",
        });
        const colsEn = computeRowCollisions({
          presetId: pilot.id,
          rows: rowsEn,
          topics: topicsEn,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedEn,
          prediction: s18EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: "Taeyun",
          analysis: null,
          rashomonPack: null,
          lang: "en",
        });

        // Explicitly check ALL 4 combinations of pilot-cond-1 x pilot-cond-2 (including cf-pilot-1-parallel + cf-pilot-2-halfday)
        // and pilot-cond-4 x pilot-cond-5
        for (const rowIdx of [0, 2]) {
          const rKo = rowsKo[rowIdx];
          const rEn = rowsEn[rowIdx];
          const cKo = colsKo[rowIdx];
          const cEn = colsEn[rowIdx];
          const condA = rKo.openConditions[0];
          const condB = rKo.openConditions[1];
          const optsA = cKo.counterfactuals.filter((cf) => cf.conditionId === condA.id);
          const optsB = cKo.counterfactuals.filter((cf) => cf.conditionId === condB.id);
          for (const oa of optsA) {
            for (const ob of optsB) {
              const sel = { [condA.id]: oa.id, [condB.id]: ob.id };
              const evKo = evaluateRowRepairState({
                row: rKo,
                collision: cKo,
                selectedCounterfactuals: sel,
                lang: "ko",
              });
              const evEn = evaluateRowRepairState({
                row: rEn,
                collision: cEn,
                selectedCounterfactuals: sel,
                lang: "en",
              });
              if (
                Boolean(evKo.conflictNotice) !== Boolean(evEn.conflictNotice) ||
                evKo.hasInternalOrderConflict !== evEn.hasInternalOrderConflict
              ) {
                throw new Error(
                  `[S18/probe5-parity] KO/EN conflict mismatch for ${oa.id}+${ob.id}: ko=${evKo.hasInternalOrderConflict} en=${evEn.hasInternalOrderConflict}`,
                );
              }
            }
          }
        }
      }

      // Probe 6 (P0): Single-character attendee names ("J", "김") MUST be detected by validateRepairTextSafety and scrubbed by sanitizeContestedReasonForFollowUp
      {
        const leakCheckEn = validateRepairTextSafety(
          "For context, J pushed the schedule before J's check.",
          ["J", "Mina"],
        );
        if (leakCheckEn.safe || !leakCheckEn.violations.includes("speaker-leak:J")) {
          throw new Error(
            `[S18/probe6-1char-en] validateRepairTextSafety missed single-char speaker J: ${JSON.stringify(leakCheckEn)}`,
          );
        }
        const leakCheckKo = validateRepairTextSafety(
          "참고로 김이 일정을 닫았고 김 님의 확인이 빠졌어요.",
          ["김", "민서"],
        );
        if (leakCheckKo.safe || !leakCheckKo.violations.includes("speaker-leak:김")) {
          throw new Error(
            `[S18/probe6-1char-ko] validateRepairTextSafety missed single-char speaker 김: ${JSON.stringify(leakCheckKo)}`,
          );
        }

        const customOneCharEn = parseTranscript(
          `[00:10] J: When does QA finish?\n[00:20] K: Let's move on to deployment.`,
        );
        const brief1En = buildMeetingBrief({
          presetId: "custom",
          parsedTranscript: customOneCharEn,
          lang: "en",
        });
        const profiles1En = getAttendeeProfiles({
          presetId: "custom",
          parsedTranscript: customOneCharEn,
          lang: "en",
        });
        const topics1En = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: customOneCharEn,
          lang: "en",
        });
        const rows1En = buildDecisionLedger({
          presetId: "custom",
          topics: topics1En,
          parsedTranscript: customOneCharEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "K",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        }).map((r, idx) =>
          idx === 0
            ? {
                ...r,
                ledgerStatus: "contested",
                myCounterReason: "J pushed deployment before J's QA question was answered",
              }
            : r,
        );
        const clauses1En = buildRoleFollowUpClauses({
          rows: rows1En,
          brief: brief1En,
          focusProfile: profiles1En[1] ?? profiles1En[0],
          audience: "team-channel",
          tone: "gentle",
          channel: "slack",
          includeContestedReason: true,
          parsedTranscript: customOneCharEn,
          attendeeNames: ["J", "K"],
          lang: "en",
        });
        const safety1En = validateRepairTextSafety(clauses1En.plainText, ["J", "K"]);
        if (!safety1En.safe) {
          throw new Error(
            `[S18/probe6-1char-draft-en] single-char speaker leaked into follow-up: ${safety1En.violations.join(",")} :: "${clauses1En.plainText}"`,
          );
        }

        const sanitized1Ko = sanitizeContestedReasonForFollowUp(
          "김이 일정을 닫고 박 님 의견을 넘겼어요",
          ["김", "박"],
          "ko",
        );
        const safety1Ko = validateRepairTextSafety(sanitized1Ko, ["김", "박"]);
        if (!safety1Ko.safe) {
          throw new Error(
            `[S18/probe6-1char-draft-ko] single-char KO speaker leaked: ${safety1Ko.violations.join(",")} :: "${sanitized1Ko}"`,
          );
        }

        // Unspaced honorifics & particles on single-char KO speaker ("김님이", "김은", "김에게", "김도") + negative controls ("김치", "김밥")
        for (const positiveKo of [
          "김 님이 확인했습니다.",
          "김님이 검토합니다.",
          "김은 확인했습니다.",
          "김에게 확인해 주세요.",
          "김도 검토했어요.",
        ]) {
          const det = validateRepairTextSafety(positiveKo, ["김"]);
          if (det.safe || !det.violations.includes("speaker-leak:김")) {
            throw new Error(
              `[S18/probe6-ko-particles] missed single-char KO leak in "${positiveKo}"`,
            );
          }
          const san = sanitizeContestedReasonForFollowUp(positiveKo, ["김"], "ko");
          if (!validateRepairTextSafety(san, ["김"]).safe) {
            throw new Error(
              `[S18/probe6-ko-particles-san] failed to sanitize "${positiveKo}" -> "${san}"`,
            );
          }
          const masked = maskLockedSpeakerNamesInText(positiveKo, ["민서", "김"], "ko");
          if (
            !masked.includes("참석자 B") ||
            !validateRepairTextSafety(masked, ["김"]).safe
          ) {
            throw new Error(
              `[S18/probe6-ko-particles-mask] failed to mask "${positiveKo}" -> "${masked}"`,
            );
          }
        }
        for (const negativeKo of ["김치와 김밥으로 점심을 먹었습니다.", "점검은 금요일에 진행합니다."]) {
          const detNeg = validateRepairTextSafety(negativeKo, ["김", "검"]);
          if (!detNeg.safe) {
            throw new Error(
              `[S18/probe6-ko-neg] false positive on "${negativeKo}": ${detNeg.violations.join(",")}`,
            );
          }
          const maskedNeg = maskLockedSpeakerNamesInText(negativeKo, ["김", "검"], "ko");
          if (maskedNeg !== negativeKo) {
            throw new Error(
              `[S18/probe6-ko-neg-mask] corrupted negative control "${negativeKo}" -> "${maskedNeg}"`,
            );
          }
        }

        const parsedKim = parseTranscript(
          `[00:10] 민서: 검증은 누가 맡나요?\n[00:20] 김: 김님이 금요일에 검증합니다.`,
        );
        const topicsKim = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: parsedKim,
          lang: "ko",
        });
        const rowsKim = buildDecisionLedger({
          presetId: "custom",
          topics: topicsKim,
          parsedTranscript: parsedKim,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: "민서",
          prediction: s18EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "ko",
        });
        const colsKim = computeRowCollisions({
          presetId: "custom",
          rows: rowsKim,
          topics: topicsKim,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedKim,
          prediction: s18EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: "민서",
          analysis: null,
          rashomonPack: null,
          lang: "ko",
        });
        const quotesKim = getRowProofQuotes({
          row: rowsKim[0],
          collision: colsKim[0],
          turns: parsedKim.turns,
          protectSpeakerNames: true,
          lang: "ko",
        });
        for (const q of quotesKim.items) {
          if (!validateRepairTextSafety(q.excerpt, ["민서", "김"]).safe) {
            throw new Error(
              `[S18/probe6-kim-quote] leaked in protected quote: "${q.excerpt}"`,
            );
          }
        }
      }

      // Probe 7 (P1): Locked study display masking conceals embedded speaker names across all 4 presets (KO & EN) while keeping raw turn.text untouched
      for (const preset of TRANSCRIPT_PRESETS) {
        for (const lang of ["ko", "en"]) {
          const raw = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
          const parsed = parseTranscript(raw);
          const speakerNames = parsed.speakers.map((s) => s.name);
          const aliasMap = buildLockedSpeakerAliasMap(speakerNames, lang);
          const origSnapshots = parsed.turns.map((t) => t.text);

          for (const turn of parsed.turns) {
            const masked = maskLockedSpeakerNamesInText(
              turn.text,
              speakerNames,
              lang,
              aliasMap,
            );
            const safety = validateRepairTextSafety(masked, speakerNames);
            const spLeaks = safety.violations.filter((v) =>
              v.startsWith("speaker-leak:"),
            );
            if (spLeaks.length > 0) {
              throw new Error(
                `[S18/probe7-locked-turn/${preset.id}/${lang}] embedded speaker leaked in "${turn.text}" -> "${masked}" (${spLeaks.join(",")})`,
              );
            }
          }

          const topics = extractNeutralTopics({
            presetId: preset.id,
            parsedTranscript: parsed,
            lang,
          });
          const focus =
            lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
          const rows = buildDecisionLedger({
            presetId: preset.id,
            topics,
            parsedTranscript: parsed,
            analysis: null,
            rashomonPack: null,
            mirrorMode: "solo",
            focusPerson: focus,
            prediction: s18EmptyPred,
            topicFeels: {},
            nextActionPlan: "unset",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            revealComparison: true,
            lang,
          });
          const cols = computeRowCollisions({
            presetId: preset.id,
            rows,
            topics,
            topicActionChoices: {},
            peerPackets: [],
            parsedTranscript: parsed,
            prediction: s18EmptyPred,
            mirrorMode: "solo",
            studyCondition: null,
            focusPerson: focus,
            analysis: null,
            rashomonPack: null,
            lang,
          });
          for (let i = 0; i < cols.length; i += 1) {
            const lockedQuotes = getRowProofQuotes({
              row: rows[i],
              collision: cols[i],
              turns: parsed.turns,
              protectSpeakerNames: true,
              lang,
            });
            for (const q of lockedQuotes.items) {
              const qSafety = validateRepairTextSafety(q.excerpt, speakerNames);
              const spLeaks = qSafety.violations.filter((v) =>
                v.startsWith("speaker-leak:"),
              );
              if (spLeaks.length > 0) {
                throw new Error(
                  `[S18/probe7-locked-quote/${preset.id}/${lang}] embedded speaker leaked in quote "${q.excerpt}" (${spLeaks.join(",")})`,
                );
              }
            }
          }

          // Confirm original turn.text was never mutated
          for (let i = 0; i < parsed.turns.length; i += 1) {
            if (parsed.turns[i].text !== origSnapshots[i]) {
              throw new Error(
                `[S18/probe7-immutability/${preset.id}/${lang}] turn.text mutated!`,
              );
            }
          }
        }
      }
    }

    // 5a. Multi-Counterfactual Composition & Internal Order Conflict Evaluator
    {
      const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const parsed = parseTranscript(pilot.transcriptKo);
      const topics = extractNeutralTopics({
        presetId: pilot.id,
        parsedTranscript: parsed,
        lang: "ko",
      });
      const pack = getRashomonPack(pilot.id, parsed.turns, null, "ko");
      const pilotRows = buildDecisionLedger({
        presetId: pilot.id,
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: pack,
        mirrorMode: "rashomon",
        focusPerson: "태윤",
        prediction: s18EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      const pilotCols = computeRowCollisions({
        presetId: pilot.id,
        rows: pilotRows,
        topics,
        topicActionChoices: {},
        peerPackets: createSamplePeerPackets(
          parsed.turns,
          pilot.id,
          "태윤",
          null,
          "ko",
        ),
        parsedTranscript: parsed,
        prediction: s18EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: "태윤",
        analysis: null,
        rashomonPack: pack,
        lang: "ko",
      });

      const row0 = pilotRows[0];
      const col0 = pilotCols[0];
      if (row0.openConditions.length < 2) {
        throw new Error("[S18/eval] expected >=2 conditions on pilot topic-1");
      }
      const c1 = row0.openConditions[0];
      const c2 = row0.openConditions[1];
      const c1Opts = col0.counterfactuals.filter((cf) => cf.conditionId === c1.id);
      const c2Opts = col0.counterfactuals.filter((cf) => cf.conditionId === c2.id);

      // Pick gate on c1 and parallel/second option on c2
      const evalBoth = evaluateRowRepairState({
        row: row0,
        collision: col0,
        selectedCounterfactuals: {
          [c1.id]: c1Opts[0].id,
          [c2.id]: c2Opts[1].id,
        },
        lang: "ko",
      });
      if (
        evalBoth.activePatches.length !== 2 ||
        !evalBoth.activePatches[0].timestamp ||
        !evalBoth.activePatches[1].timestamp ||
        !evalBoth.activePatches[0].turnId ||
        !evalBoth.activePatches[1].turnId ||
        evalBoth.effectBadges.length < 2 ||
        evalBoth.sideCheckBadges.length === 0 ||
        !evalBoth.composedTrack
      ) {
        throw new Error(
          `[S18/eval] multi-counterfactual evaluation incomplete: ${JSON.stringify(evalBoth)}`,
        );
      }
    }

    rows.push(
      `[PASS] S18 (r5-verbatim-provenance-qa-matching-and-clause-dispatch) verbatim_quotes=${verbatimQuotesChecked} demos=4x2 seat_flip=OK blind_track=OK custom_qa=OK multi_cf_eval=OK clause_parity=${clauseParityChecks} r5_probes=5/5`,
    );
  }

  // S19: R7 Concrete Minutes Execution Audit, Utterance-Grounded Role Readings, Preset Bento Card Summaries & Divergence Hero
  {
    const s19EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };

    let presetAuditPairs = 0;
    let protectedAuditChecks = 0;

    for (const preset of TRANSCRIPT_PRESETS) {
      const heroOrders = {};
      for (const lang of ["ko", "en"]) {
        // 1a. Preset Bento Card Summary
        const card = getPresetCardSummary(preset.id, lang);
        if (
          card.presetId !== preset.id ||
          !card.situationLabel ||
          !card.durationLabel ||
          !card.title ||
          !card.recordedLine ||
          !card.missingSlotLabel ||
          !card.missingLine ||
          card.gapCount < 3 ||
          card.attendees.length < 3
        ) {
          throw new Error(
            `[S19/card] ${preset.id}/${lang} incomplete PresetCardSummary: ${JSON.stringify(card)}`,
          );
        }

        const rawTranscript =
          lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(rawTranscript);
        const allSpeakers = parsed.speakers.map((s) => s.name);
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const attendees = getAttendeeProfiles({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const rowsLedger = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s19EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const collisions = computeRowCollisions({
          presetId: preset.id,
          rows: rowsLedger,
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s19EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: null,
          lang,
        });

        // 1b. Topic 1 direct audit with EMPTY topicActionChoices ({})
        const row0 = rowsLedger[0];
        const col0 = collisions[0];
        const audit0 = getRowExecutionAudit({
          presetId: preset.id,
          row: row0,
          collision: col0,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          topicActionChoices: {},
          selectedCounterfactuals: {},
          peerPackets: [],
          focusPerson: focus,
          allowTeamReadings: false,
          protectSpeakerNames: false,
          lang,
        });

        const statedSlots = audit0.slots.filter((s) => s.state === "stated");
        const unsettledSlots = audit0.slots.filter(
          (s) => s.state === "raised-unsettled",
        );
        if (
          statedSlots.length === 0 ||
          unsettledSlots.length === 0 ||
          (audit0.verdict !== "underspecified" && audit0.verdict !== "unclosed") ||
          !audit0.primaryPair ||
          !audit0.primaryPair.mine.firstStep ||
          !audit0.primaryPair.counterpart.firstStep ||
          audit0.primaryPair.mine.polarity ===
            audit0.primaryPair.counterpart.polarity
        ) {
          throw new Error(
            `[S19/audit] ${preset.id}/${lang} topic-1 audit failed without Step 2 quiz: verdict=${audit0.verdict} stated=${statedSlots.length} unsettled=${unsettledSlots.length} pair=${JSON.stringify(audit0.primaryPair)}`,
          );
        }
        presetAuditPairs += 1;

        // 1c. Minimal-response-only speaker honesty (현아 / Hyunah in pilot-direction topic-1)
        if (preset.id === "pilot-direction") {
          const hyunahName = lang === "ko" ? "현아" : "Hyunah";
          const taeyunName = lang === "ko" ? "태윤" : "Taeyun";
          const jisuName = lang === "ko" ? "지수" : "Jisu";
          const hyunahReading = audit0.readings.find(
            (r) => r.speaker.toLowerCase() === hyunahName.toLowerCase(),
          );
          if (
            !hyunahReading ||
            hyunahReading.polarity !== "unknown" ||
            hyunahReading.basis !== "minimal-only" ||
            hyunahReading.firstStep !== null ||
            !audit0.unknownReaders.some((r) => r.speaker === hyunahReading.speaker)
          ) {
            throw new Error(
              `[S19/minimal/${lang}] expected ${hyunahName} to be unknown/minimal-only, got ${JSON.stringify(hyunahReading)}`,
            );
          }

          const hyunahDefaults = getSeatDefaultActionChoices(
            preset.id,
            hyunahName,
            lang,
          );
          const taeyunDefaults = getSeatDefaultActionChoices(
            preset.id,
            taeyunName,
            lang,
          );
          const jisuDefaults = getSeatDefaultActionChoices(
            preset.id,
            jisuName,
            lang,
          );
          if (
            hyunahDefaults["topic-1"] !== "p1-unsure" ||
            taeyunDefaults["topic-1"] !== "p1-build-now" ||
            jisuDefaults["topic-1"] !== "p1-validate-first"
          ) {
            throw new Error(
              `[S19/seat-defaults/${lang}] unexpected defaults: hyunah=${hyunahDefaults["topic-1"]} taeyun=${taeyunDefaults["topic-1"]} jisu=${jisuDefaults["topic-1"]}`,
            );
          }
        }

        // 1d. Selecting counterfactuals for all open conditions transitions verdict -> "repaired"
        const allSelectedCfs = {};
        for (const cond of row0.openConditions) {
          const firstCf = col0.counterfactuals.find(
            (cf) => cf.conditionId === cond.id,
          );
          if (firstCf) {
            allSelectedCfs[cond.id] = firstCf.id;
          }
        }
        const auditRepaired = getRowExecutionAudit({
          presetId: preset.id,
          row: row0,
          collision: col0,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          topicActionChoices: {},
          selectedCounterfactuals: allSelectedCfs,
          peerPackets: [],
          focusPerson: focus,
          allowTeamReadings: false,
          protectSpeakerNames: false,
          lang,
        });
        if (auditRepaired.verdict !== "repaired") {
          throw new Error(
            `[S19/repaired] ${preset.id}/${lang} expected verdict="repaired", got "${auditRepaired.verdict}"`,
          );
        }

        // 1e. Divergence Hero without Step 2 quiz
        const hero = getDivergenceHero({
          presetId: preset.id,
          rows: rowsLedger,
          collisions,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          topicActionChoices: {},
          selectedCounterfactuals: {},
          peerPackets: [],
          focusPerson: focus,
          allowTeamReadings: false,
          protectSpeakerNames: false,
          lang,
        });
        if (
          !hero ||
          hero.totalRows !== 3 ||
          hero.splitRowCount < 1 ||
          !hero.mine.firstStep ||
          !hero.counterpart.firstStep ||
          hero.mine.firstStep === hero.counterpart.firstStep ||
          hero.mine.polarity === hero.counterpart.polarity ||
          !hero.causeQuote ||
          !hero.causeSummary
        ) {
          throw new Error(
            `[S19/hero] ${preset.id}/${lang} incomplete or non-contrasting DivergenceHero: ${JSON.stringify(hero)}`,
          );
        }
        heroOrders[lang] = hero.order;

        // 1f. Interrupter-as-victim inversion check, polite yield preservation & same-turn conditional commitment
        const presetSamplePeers = createSamplePeerPackets(
          parsed.turns,
          preset.id,
          focus,
          null,
          lang,
        );
        const interrupterCheckSpec = {
          "incident-retro": {
            topicIdx: 0,
            interrupter: lang === "ko" ? "진우" : "Jinwoo",
            victim: lang === "ko" ? "보람" : "Boram",
          },
          "pilot-direction": {
            topicIdx: 2,
            interrupter: lang === "ko" ? "태윤" : "Taeyun",
            victim: lang === "ko" ? "현아" : "Hyunah",
          },
          "design-critique": {
            topicIdx: 2,
            interrupter: lang === "ko" ? "동현" : "Donghyun",
            victim: lang === "ko" ? "민서" : "Minseo",
          },
          "advisor-scope": {
            topicIdx: 1,
            interrupter: lang === "ko" ? "성민" : "Sungmin",
            victim: lang === "ko" ? "서연" : "Seoyeon",
          },
        }[preset.id];
        if (interrupterCheckSpec) {
          const tIdx = interrupterCheckSpec.topicIdx;
          const cutoffAudit = getRowExecutionAudit({
            presetId: preset.id,
            row: rowsLedger[tIdx],
            collision: collisions[tIdx],
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            topicActionChoices: {},
            selectedCounterfactuals: {},
            peerPackets: [],
            focusPerson: focus,
            allowTeamReadings: false,
            protectSpeakerNames: false,
            lang,
          });
          const intReading = cutoffAudit.readings.find(
            (r) =>
              r.speaker.toLowerCase() ===
              interrupterCheckSpec.interrupter.toLowerCase(),
          );
          const vicReading = cutoffAudit.readings.find(
            (r) =>
              r.speaker.toLowerCase() ===
              interrupterCheckSpec.victim.toLowerCase(),
          );
          if (
            !intReading ||
            intReading.basis === "cutoff" ||
            intReading.polarity === "defer" ||
            !vicReading ||
            vicReading.basis !== "cutoff" ||
            vicReading.polarity !== "defer"
          ) {
            throw new Error(
              `[S19/interrupter/${preset.id}/${lang}] inverted cutoff attribution: interrupter=${JSON.stringify(intReading)} victim=${JSON.stringify(vicReading)}`,
            );
          }
        }
        if (preset.id === "pilot-direction") {
          const t1Quotes = getRowProofQuotes({
            row: rowsLedger[0],
            collision: collisions[0],
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            lang,
          }).items;
          const q0508 = t1Quotes.find((q) => q.timestamp === "05:08");
          const c0535 = t1Quotes.find((q) => q.timestamp === "05:35");
          if (!q0508 || q0508.role !== "question" || q0508.answered !== true) {
            throw new Error(
              `[S19/answered-q/${lang}] expected 05:08 question with answered=true, got ${JSON.stringify(q0508)}`,
            );
          }
          if (!c0535 || c0535.role !== "closure") {
            throw new Error(
              `[S19/closure-quote/${lang}] expected 05:35 closure quote in pilot-direction topic-1, got ${JSON.stringify(t1Quotes)}`,
            );
          }
        }
        if (preset.id === "design-critique") {
          const minseoName = lang === "ko" ? "민서" : "Minseo";
          const dcTopic2 = getRowExecutionAudit({
            presetId: preset.id,
            row: rowsLedger[1],
            collision: collisions[1],
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            topicActionChoices: {},
            selectedCounterfactuals: {},
            peerPackets: [],
            focusPerson: minseoName,
            allowTeamReadings: false,
            protectSpeakerNames: false,
            lang,
          });
          const minseoReading = dcTopic2.readings.find(
            (r) => r.speaker.toLowerCase() === minseoName.toLowerCase(),
          );
          if (
            !minseoReading ||
            minseoReading.basis !== "concern" ||
            minseoReading.polarity !== "gate"
          ) {
            throw new Error(
              `[S19/polite-yield/${lang}] Minseo polite concession erased earlier concern: ${JSON.stringify(minseoReading)}`,
            );
          }
        }
        if (preset.id === "incident-retro") {
          const daeunName = lang === "ko" ? "다은" : "Daeun";
          const irTopic2 = getRowExecutionAudit({
            presetId: preset.id,
            row: rowsLedger[1],
            collision: collisions[1],
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            topicActionChoices: {},
            selectedCounterfactuals: {},
            peerPackets: [],
            focusPerson: daeunName,
            allowTeamReadings: false,
            protectSpeakerNames: false,
            lang,
          });
          const daeunReading = irTopic2.readings.find(
            (r) => r.speaker.toLowerCase() === daeunName.toLowerCase(),
          );
          if (
            !daeunReading ||
            daeunReading.basis !== "concern" ||
            daeunReading.polarity !== "gate"
          ) {
            throw new Error(
              `[S19/same-turn-gate/${lang}] expected Daeun polarity="gate"/basis="concern" on incident-retro topic-2, got ${JSON.stringify(daeunReading)}`,
            );
          }
        }

        // 3a. Privacy boundary & defense-in-depth peer-packet sealing when protectSpeakerNames: true (preset)
        const protAudit = getRowExecutionAudit({
          presetId: preset.id,
          row: row0,
          collision: col0,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          topicActionChoices: {},
          selectedCounterfactuals: {},
          peerPackets: presetSamplePeers,
          focusPerson: focus,
          allowTeamReadings: true,
          protectSpeakerNames: true,
          lang,
        });
        if (
          protAudit.readings.some(
            (r) => r.source === "team" || r.basis === "team-packet",
          )
        ) {
          throw new Error(
            `[S19/packet-seal] ${preset.id}/${lang} attached team-packet reading under protectSpeakerNames: true`,
          );
        }
        const protHero = getDivergenceHero({
          presetId: preset.id,
          rows: rowsLedger,
          collisions,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          topicActionChoices: {},
          selectedCounterfactuals: {},
          peerPackets: [],
          focusPerson: focus,
          allowTeamReadings: false,
          protectSpeakerNames: true,
          lang,
        });
        for (const r of protAudit.readings) {
          if (r.roleTag !== undefined) {
            throw new Error(
              `[S19/privacy] ${preset.id}/${lang} roleTag leaked under protectSpeakerNames: ${r.roleTag}`,
            );
          }
          const sChk = validateRepairTextSafety(
            `${r.speaker} ${r.basisLabel}`,
            allSpeakers,
          );
          if (!sChk.safe) {
            throw new Error(
              `[S19/privacy] ${preset.id}/${lang} reading leaked: ${sChk.violations.join(",")}`,
            );
          }
        }
        const protBundleText = [
          protAudit.primaryPair?.splitReason ?? "",
          protHero?.mine.speaker ?? "",
          protHero?.counterpart.speaker ?? "",
          protHero?.causeSummary ?? "",
          protHero?.causeQuote?.speaker ?? "",
          protHero?.causeQuote?.excerpt ?? "",
        ].join(" ");
        const bundleSafety = validateRepairTextSafety(protBundleText, allSpeakers);
        if (!bundleSafety.safe) {
          throw new Error(
            `[S19/privacy] ${preset.id}/${lang} protected audit/hero leaked: ${bundleSafety.violations.join(",")} :: "${protBundleText}"`,
          );
        }
        protectedAuditChecks += 1;
      }
      if (heroOrders.ko !== heroOrders.en) {
        throw new Error(
          `[S19/hero-parity] ${preset.id} KO/EN hero topic mismatch: ko=${heroOrders.ko} en=${heroOrders.en}`,
        );
      }
    }

    // 2. Custom transcripts (KO & EN): executable vs underspecified/unclosed, 0 fabricated stated slots, 0 team readings
    for (const [lang, answeredRaw, openRaw, focus] of [
      [
        "en",
        `[00:10] Alex: When is QA scheduled?\n[00:18] Mina: QA is Friday at noon, before deployment.\n[00:25] Alex: Great, we agreed to ship after Friday QA.`,
        `[00:10] Alex: Sam, when is QA scheduled?\n[00:18] Sam: Alex, let us move on to pricing.`,
        "Alex",
      ],
      [
        "ko",
        `[00:10] 민수: QA 일정은 언제 끝나나요?\n[00:18] 지영: 금요일 오후에 끝납니다.\n[00:25] 민수: 좋습니다, 금요일 QA 이후 배포하기로 결정했습니다.`,
        `[00:10] 민수: 지영 님, QA 일정은 언제 끝나나요?\n[00:18] 지영: 민수 님, 그건 나중에 보고 다음 안건으로 넘어가죠.`,
        "민수",
      ],
    ]) {
      // Answered + closed chapter -> executable, 0 stated, 0 raised-unsettled, 0 team readings
      const parsedAns = parseTranscript(answeredRaw);
      const topicsAns = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsedAns,
        lang,
      });
      const rowsAns = buildDecisionLedger({
        presetId: "custom",
        topics: topicsAns,
        parsedTranscript: parsedAns,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: focus,
        prediction: s19EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const colsAns = computeRowCollisions({
        presetId: "custom",
        rows: rowsAns,
        topics: topicsAns,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: parsedAns,
        prediction: s19EmptyPred,
        mirrorMode: "solo",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const auditAns = getRowExecutionAudit({
        presetId: "custom",
        row: rowsAns[0],
        collision: colsAns[0],
        turns: parsedAns.turns,
        topics: topicsAns,
        topicActionChoices: {},
        selectedCounterfactuals: {},
        peerPackets: [],
        focusPerson: focus,
        allowTeamReadings: false,
        protectSpeakerNames: false,
        lang,
      });
      if (
        auditAns.verdict !== "executable" ||
        auditAns.slots.length !== 0 ||
        auditAns.readings.some((r) => r.source === "team")
      ) {
        throw new Error(
          `[S19/custom-exec/${lang}] expected executable + 0 slots + 0 team readings, got verdict=${auditAns.verdict} slots=${JSON.stringify(auditAns.slots)}`,
        );
      }

      // Unanswered/shifted chapter -> underspecified/unclosed, 0 fabricated stated slots, >=1 raised-unsettled, 0 team readings, 0 leaks when protected
      const parsedOpen = parseTranscript(openRaw);
      const openSpeakers = parsedOpen.speakers.map((s) => s.name);
      const topicsOpen = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsedOpen,
        lang,
      });
      const rowsOpen = buildDecisionLedger({
        presetId: "custom",
        topics: topicsOpen,
        parsedTranscript: parsedOpen,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "rashomon",
        focusPerson: focus,
        prediction: s19EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const colsOpen = computeRowCollisions({
        presetId: "custom",
        rows: rowsOpen,
        topics: topicsOpen,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: parsedOpen,
        prediction: s19EmptyPred,
        mirrorMode: "rashomon",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const auditOpen = getRowExecutionAudit({
        presetId: "custom",
        row: rowsOpen[0],
        collision: colsOpen[0],
        turns: parsedOpen.turns,
        topics: topicsOpen,
        topicActionChoices: {},
        selectedCounterfactuals: {},
        peerPackets: [],
        focusPerson: focus,
        allowTeamReadings: true,
        protectSpeakerNames: true,
        lang,
      });
      const fabricatedStated = auditOpen.slots.filter(
        (s) => s.state === "stated",
      );
      const unsettledOpen = auditOpen.slots.filter(
        (s) => s.state === "raised-unsettled",
      );
      if (
        (auditOpen.verdict !== "underspecified" &&
          auditOpen.verdict !== "unclosed") ||
        fabricatedStated.length !== 0 ||
        unsettledOpen.length === 0 ||
        auditOpen.readings.some((r) => r.source === "team")
      ) {
        throw new Error(
          `[S19/custom-open/${lang}] unexpected custom open audit: verdict=${auditOpen.verdict} stated=${fabricatedStated.length} unsettled=${unsettledOpen.length}`,
        );
      }
      const openHeroProt = getDivergenceHero({
        presetId: "custom",
        rows: rowsOpen,
        collisions: colsOpen,
        turns: parsedOpen.turns,
        topics: topicsOpen,
        topicActionChoices: {},
        selectedCounterfactuals: {},
        peerPackets: [],
        focusPerson: focus,
        allowTeamReadings: true,
        protectSpeakerNames: true,
        lang,
      });
      const customProtText = [
        ...auditOpen.readings.map((r) => `${r.speaker} ${r.basisLabel}`),
        auditOpen.primaryPair?.splitReason ?? "",
        openHeroProt?.causeSummary ?? "",
        openHeroProt?.causeQuote?.speaker ?? "",
        openHeroProt?.causeQuote?.excerpt ?? "",
      ].join(" ");
      const customProtSafety = validateRepairTextSafety(
        customProtText,
        openSpeakers,
      );
      if (!customProtSafety.safe) {
        throw new Error(
          `[S19/custom-privacy/${lang}] protected custom audit leaked: ${customProtSafety.violations.join(",")} :: "${customProtText}"`,
        );
      }
      protectedAuditChecks += 1;
    }

    rows.push(
      `[PASS] S19 (r7-minutes-execution-audit-and-role-readings) presets=${presetAuditPairs}/8 minimal_unknown=OK interrupter_victim=OK same_turn_gate=OK packet_sealed=OK repaired_transition=OK custom_honest=OK protected_checks=${protectedAuditChecks}`,
    );
  }

  // S20: Ver.17.0 Tomorrow Morning Simulator, Live Minutes Redline, Week-2 Drift & Team Blind-Spot Map
  {
    const s20EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };

    const allPresetSpeakers = Array.from(
      new Set(
        TRANSCRIPT_PRESETS.flatMap((preset) => [
          ...parseTranscript(preset.transcriptKo).speakers.map((s) => s.name),
          ...parseTranscript(preset.transcriptEn).speakers.map((s) => s.name),
        ]),
      ),
    );

    const stripComments = (source) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/.*$/gm, "$1");

    const providerSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "context", "MeetingMirrorProvider.tsx"),
      "utf8",
    );
    const continuitySrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "continuity.ts"),
      "utf8",
    );
    if (/\blocalStorage\b/.test(stripComments(providerSrc))) {
      throw new Error(
        "[S20/privacy] localStorage reference detected in MeetingMirrorProvider.tsx",
      );
    }
    if (/\blocalStorage\b/.test(stripComments(continuitySrc))) {
      throw new Error(
        "[S20/privacy] localStorage reference detected in continuity.ts",
      );
    }

    let storyboardChecks = 0;
    let redlineChecks = 0;
    let driftPresetChecks = 0;

    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const rawTranscript =
          lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(rawTranscript);
        const speakers = parsed.speakers.map((s) => s.name);
        const brief = buildMeetingBrief({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const attendees = getAttendeeProfiles({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const focusProfile = attendees[0];
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const rowsLedger = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s20EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const collisions = computeRowCollisions({
          presetId: preset.id,
          rows: rowsLedger,
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s20EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: null,
          lang,
        });

        // 1. Storyboards across all 4 presets x 3 topics x 2 languages + privacy sealing
        for (let i = 0; i < rowsLedger.length; i += 1) {
          const row = rowsLedger[i];
          const col = collisions[i];
          const auditSplit = getRowExecutionAudit({
            presetId: preset.id,
            row,
            collision: col,
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            focusPerson: focus,
            protectSpeakerNames: false,
            lang,
          });
          const sbSplit = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditSplit,
            turns: parsed.turns,
            protectSpeakerNames: false,
            lang,
          });
          if (
            sbSplit.mode !== "split" ||
            sbSplit.beats.length !== 3 ||
            !sbSplit.beats.some((b) => b.tone === "friction")
          ) {
            throw new Error(
              `[S20/storyboard-split] ${preset.id}/${row.topicId}/${lang} invalid split storyboard`,
            );
          }

          const sbSplitProt = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditSplit,
            turns: parsed.turns,
            protectSpeakerNames: true,
            lang,
          });
          const splitProtText = [
            sbSplitProt.summaryLine,
            ...sbSplitProt.beats.flatMap((b) => [
              b.actor,
              b.action,
              b.quote ?? "",
            ]),
          ].join(" ");
          const splitSafety = validateRepairTextSafety(splitProtText, speakers);
          if (!splitSafety.safe) {
            throw new Error(
              `[S20/storyboard-privacy] ${preset.id}/${row.topicId}/${lang} split leak: ${splitSafety.violations.join(",")} :: ${splitProtText}`,
            );
          }

          const quickRewrite = getSuggestedQuickRewrite({
            presetId: preset.id,
            row,
            lang,
          });
          const uneditedEval = evaluateLiveMinutesRewrite({
            presetId: preset.id,
            row,
            slots: auditSplit.slots,
            draftText: row.recordedAs,
            lang,
          });
          if (uneditedEval.isEdited || uneditedEval.closedCount !== 0) {
            throw new Error(
              `[S20/redline-unedited] ${preset.id}/${row.topicId}/${lang} unedited recordedAs falsely marked edited/closed`,
            );
          }
          const hints = getLiveRewriteHints(
            preset.id,
            row,
            auditSplit.slots,
            lang,
          );
          if (hints.length !== row.openConditions.length) {
            throw new Error(
              `[S20/redline-hints] ${preset.id}/${row.topicId}/${lang} hint count mismatch`,
            );
          }
          const editedEval = evaluateLiveMinutesRewrite({
            presetId: preset.id,
            row,
            slots: auditSplit.slots,
            draftText: quickRewrite,
            lang,
          });
          if (
            !editedEval.isEdited ||
            !editedEval.hasAnyClosed ||
            !editedEval.allClosed
          ) {
            throw new Error(
              `[S20/redline-quick] ${preset.id}/${row.topicId}/${lang} quick rewrite did not close all slots: ${JSON.stringify(editedEval)}`,
            );
          }
          redlineChecks += 1;

          const auditRepaired = getRowExecutionAudit({
            presetId: preset.id,
            row,
            collision: col,
            turns: parsed.turns,
            topics,
            attendeeProfiles: attendees,
            customMinutesRewrites: { [row.id]: quickRewrite },
            focusPerson: focus,
            protectSpeakerNames: false,
            lang,
          });
          if (
            auditRepaired.verdict !== "repaired" ||
            !auditRepaired.slots.some(
              (s) => Boolean(s.conditionId) && s.state === "stated",
            )
          ) {
            throw new Error(
              `[S20/audit-rewrite] ${preset.id}/${row.topicId}/${lang} rewrite did not upgrade audit verdict`,
            );
          }

          const sbRepaired = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditRepaired,
            customRewrite: quickRewrite,
            liveRedline: editedEval,
            turns: parsed.turns,
            protectSpeakerNames: false,
            lang,
          });
          if (
            sbRepaired.mode !== "repaired" ||
            sbRepaired.beats.length !== 3 ||
            !sbRepaired.savedLabel ||
            !sbRepaired.beats.every((b) => b.tone === "resolved")
          ) {
            throw new Error(
              `[S20/storyboard-repaired] ${preset.id}/${row.topicId}/${lang} invalid repaired storyboard`,
            );
          }

          const sbRepairedProt = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditRepaired,
            customRewrite: quickRewrite,
            liveRedline: editedEval,
            turns: parsed.turns,
            protectSpeakerNames: true,
            lang,
          });
          const repProtText = [
            sbRepairedProt.summaryLine,
            sbRepairedProt.savedLabel ?? "",
            ...sbRepairedProt.beats.flatMap((b) => [b.actor, b.action]),
          ].join(" ");
          const repSafety = validateRepairTextSafety(repProtText, speakers);
          if (!repSafety.safe) {
            throw new Error(
              `[S20/storyboard-privacy] ${preset.id}/${row.topicId}/${lang} repaired leak: ${repSafety.violations.join(",")} :: ${repProtText}`,
            );
          }
          storyboardChecks += 1;
        }

        // 2. DivergenceHero + MinutesPatch + FollowUpClauses integration on Topic 1 rewrite
        const row0 = rowsLedger[0];
        const rewrite0 = getSuggestedQuickRewrite({
          presetId: preset.id,
          row: row0,
          lang,
        });
        const heroBefore = getDivergenceHero({
          presetId: preset.id,
          rows: rowsLedger,
          collisions,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          focusPerson: focus,
          lang,
        });
        const heroAfter = getDivergenceHero({
          presetId: preset.id,
          rows: rowsLedger,
          collisions,
          turns: parsed.turns,
          topics,
          attendeeProfiles: attendees,
          customMinutesRewrites: { [row0.id]: rewrite0 },
          focusPerson: focus,
          lang,
        });
        if (!heroBefore || !heroAfter || heroAfter.splitRowCount >= heroBefore.splitRowCount) {
          throw new Error(
            `[S20/hero-rewrite] ${preset.id}/${lang} expected splitRowCount to drop after rewrite`,
          );
        }

        const patchWithRewrite = buildMinutesPatch({
          rows: rowsLedger,
          brief,
          selectedCounterfactuals: {},
          customMinutesRewrites: { [row0.id]: rewrite0 },
          attendeeNames: speakers,
          lang,
        });
        const patchMarker = lang === "ko" ? "직접 수정:" : "Edited:";
        if (
          !patchWithRewrite.markdownText.includes(patchMarker) ||
          !validateRepairTextSafety(patchWithRewrite.markdownText, speakers).safe
        ) {
          throw new Error(
            `[S20/patch-rewrite] ${preset.id}/${lang} patch missing safe rewrite line: ${patchWithRewrite.markdownText}`,
          );
        }

        const clausesWithRewrite = buildRoleFollowUpClauses({
          rows: rowsLedger,
          brief,
          focusProfile,
          audience: "team-channel",
          tone: "gentle",
          channel: "slack",
          selectedCounterfactuals: {},
          customMinutesRewrites: { [row0.id]: rewrite0 },
          attendeeNames: speakers,
          parsedTranscript: parsed,
          lang,
        });
        const rewriteClause = clausesWithRewrite.clauses.find(
          (c) => c.id === `clause-rewrite-${row0.id}`,
        );
        if (
          !rewriteClause ||
          !clausesWithRewrite.hasSelectedPatches ||
          !validateRepairTextSafety(clausesWithRewrite.plainText, speakers).safe
        ) {
          throw new Error(
            `[S20/followup-rewrite] ${preset.id}/${lang} follow-up missing safe rewrite clause`,
          );
        }

        // 3. Week-2 Demo Drift Analysis across all 4 presets x 2 languages
        if (!FOLLOW_UP_SERIES_PRESETS[preset.id]) {
          throw new Error(`[S20/week2] missing preset ${preset.id}`);
        }
        const week2 = getWeek2DemoPreset(preset.id, lang);
        const firstCondId = row0.openConditions[0].id;
        const drift = analyzeNextMeetingDrift({
          presetId: preset.id,
          prevRows: rowsLedger,
          selectedCounterfactuals: { [firstCondId]: "demo-cf-selected" },
          customMinutesRewrites: {},
          nextTranscript: week2.transcript,
          isDemoWeek2: true,
          week2Title: week2.title,
          lang,
        });
        if (
          drift.source !== "demo-week2" ||
          drift.heldCount < 1 ||
          drift.slippedCount < 1 ||
          drift.recurredCount < 1
        ) {
          throw new Error(
            `[S20/drift] ${preset.id}/${lang} expected held>=1, slipped>=1, recurred>=1; got ${JSON.stringify({ held: drift.heldCount, slipped: drift.slippedCount, recurred: drift.recurredCount })}`,
          );
        }
        const repairedItem = drift.items.find((it) => it.conditionId === firstCondId);
        if (!repairedItem || !repairedItem.wasRepairedInWeek1) {
          throw new Error(
            `[S20/drift-flag] ${preset.id}/${lang} expected wasRepairedInWeek1=true for ${firstCondId}`,
          );
        }
        const parsedWeek2 = parseTranscript(week2.transcript);
        for (const it of drift.items) {
          if (it.evidenceQuote) {
            const matchedTurn = parsedWeek2.turns.find(
              (t) => t.id === it.evidenceQuote.turnId,
            );
            const rawExcerpt = it.evidenceQuote.excerpt.replace(/…$/, "");
            if (!matchedTurn || !matchedTurn.text.includes(rawExcerpt)) {
              throw new Error(
                `[S20/drift-quote] ${preset.id}/${lang} non-verbatim evidenceQuote for ${it.conditionId}`,
              );
            }
          }
        }
        driftPresetChecks += 1;
      }
    }

    // 4. Exact natural-language prompt rewrite examples (KO & EN)
    const promptRewriteCases = [
      ["pilot-direction", "ko", 0, "안내 보내기 전에 좌석과 마이크를 먼저 확인한다"],
      ["pilot-direction", "ko", 2, "선착순 40명으로 제한"],
      ["design-critique", "ko", 1, "바로 닫는 사람이 많으면 상품 본 뒤로 미룬다"],
      ["advisor-scope", "ko", 1, "시간이 모자라면 마지막 질문 2개는 건너뛴다"],
      ["incident-retro", "ko", 0, "창고 박스 재고와 수거 시간을 먼저 확인한다"],
      ["pilot-direction", "en", 0, "check chairs and mics before sending invites"],
      ["pilot-direction", "en", 2, "cap at 40 guests"],
      ["design-critique", "en", 1, "delay if visitors keep closing it"],
      ["advisor-scope", "en", 1, "skip the last 2 questions if discussion runs over"],
      ["incident-retro", "en", 0, "check box stock and pickup time first"],
    ];
    for (const [pId, lang, topicIdx, draft] of promptRewriteCases) {
      const preset = TRANSCRIPT_PRESETS.find((p) => p.id === pId);
      const parsed = parseTranscript(
        lang === "ko" ? preset.transcriptKo : preset.transcriptEn,
      );
      const topics = extractNeutralTopics({
        presetId: pId,
        parsedTranscript: parsed,
        lang,
      });
      const rowsLedger = buildDecisionLedger({
        presetId: pId,
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const res = evaluateLiveMinutesRewrite({
        presetId: pId,
        row: rowsLedger[topicIdx],
        draftText: draft,
        lang,
      });
      if (!res.isEdited || !res.hasAnyClosed) {
        throw new Error(
          `[S20/prompt-rewrite] ${pId}/${lang}/t${topicIdx + 1} failed for "${draft}": ${JSON.stringify(res)}`,
        );
      }
    }

    // 5. Custom Week-1 + Week-2 transcripts (KO & EN): redline, storyboard (no quote), and drift classification
    const customDriftCases = [
      [
        "ko",
        `[00:10] 민수: 배포 일정은 언제 끝나나요?\n[00:18] 지영: 민수 님, 그건 나중에 보고 다음 안건으로 넘어가죠.`,
        `[00:10] 민수: 배포 일정 확인은 어제 끝냈어요. 정상 완료했습니다.\n[00:25] 지영: 그런데 서버 용량 확인이 빠져서 오늘 지연이 터졌어요.`,
        "민수",
        "배포 일정과 서버 용량 확인을 먼저 끝내고 금요일 오전 배포한다",
      ],
      [
        "en",
        `[00:10] Alex: When is deployment QA scheduled?\n[00:18] Sam: Alex, let us move on to pricing.`,
        `[00:10] Alex: Deployment QA check is finished and confirmed ready.\n[00:25] Sam: Pricing rollout hit a delay because QA check was skipped and backlogged.`,
        "Alex",
        "Confirm deployment QA before Friday morning launch",
      ],
    ];
    for (const [lang, week1Raw, week2Raw, focus, customDraft] of customDriftCases) {
      const parsed1 = parseTranscript(week1Raw);
      const speakers1 = parsed1.speakers.map((s) => s.name);
      const topics1 = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsed1,
        lang,
      });
      const rows1 = buildDecisionLedger({
        presetId: "custom",
        topics: topics1,
        parsedTranscript: parsed1,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: focus,
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const cols1 = computeRowCollisions({
        presetId: "custom",
        rows: rows1,
        topics: topics1,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: parsed1,
        prediction: s20EmptyPred,
        mirrorMode: "solo",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const audit1 = getRowExecutionAudit({
        presetId: "custom",
        row: rows1[0],
        collision: cols1[0],
        turns: parsed1.turns,
        topics: topics1,
        focusPerson: focus,
        lang,
      });
      const customSb = buildTomorrowStoryboard({
        presetId: "custom",
        row: rows1[0],
        collision: cols1[0],
        audit: audit1,
        turns: parsed1.turns,
        protectSpeakerNames: true,
        lang,
      });
      if (
        customSb.beats.length !== 3 ||
        customSb.beats.some((b) => Boolean(b.quote)) ||
        !validateRepairTextSafety(
          [customSb.summaryLine, ...customSb.beats.map((b) => `${b.actor} ${b.action}`)].join(" "),
          speakers1,
        ).safe
      ) {
        throw new Error(`[S20/custom-storyboard/${lang}] invalid or unsafe custom storyboard`);
      }
      const customRedline = evaluateLiveMinutesRewrite({
        presetId: "custom",
        row: rows1[0],
        slots: audit1.slots,
        draftText: customDraft,
        lang,
      });
      if (!customRedline.isEdited || !customRedline.hasAnyClosed) {
        throw new Error(
          `[S20/custom-redline/${lang}] expected custom rewrite to close >=1 slot: ${JSON.stringify(customRedline)}`,
        );
      }

      const customPrevRows = [
        {
          ...rows1[0],
          openConditions: [
            {
              id: "c-held",
              label: lang === "ko" ? "배포 일정 확인" : "Deployment QA check",
              why: "check",
              evidenceTurnIds: ["turn-1"],
              timestamps: ["00:10"],
            },
            {
              id: "c-rec",
              label: lang === "ko" ? "서버 용량 확인" : "Pricing rollout",
              why: "check",
              evidenceTurnIds: ["turn-2"],
              timestamps: ["00:18"],
            },
          ],
        },
      ];
      const customDrift = analyzeNextMeetingDrift({
        presetId: "custom",
        prevRows: customPrevRows,
        nextTranscript: week2Raw,
        isDemoWeek2: false,
        lang,
      });
      if (customDrift.heldCount < 1 || customDrift.recurredCount < 1) {
        throw new Error(
          `[S20/custom-drift/${lang}] expected held>=1 and recurred>=1, got ${JSON.stringify(customDrift)}`,
        );
      }
    }

    // 6. Team Recurring Blind-Spot Map (sample-series & session modes x KO & EN)
    for (const lang of ["ko", "en"]) {
      const sampleRecords = getSampleTeamSeries(lang);
      const sampleMap = buildTeamBlindSpotMap({
        sessionRecords: [],
        useSampleSeries: true,
        lang,
      });
      const currentRec = buildCurrentContinuityRecord({
        id: `test-session-${lang}`,
        presetId: "pilot-direction",
        title: lang === "ko" ? "체험 행사 준비" : "Open demo prep",
        rows: [],
        turns: [],
        selectedCounterfactuals: {},
        customMinutesRewrites: {},
        realityChecks: {},
        nextMeetingDrift: null,
        lang,
      });
      const sessionMap = buildTeamBlindSpotMap({
        sessionRecords: [sampleRecords[0], sampleRecords[1]],
        currentSummary: {
          ...currentRec,
          openConditionCount: 4,
          repairedCount: 2,
          deferredToLaterCount: 1,
          cutoffQuestionCount: 1,
          realityPreventedCount: 1,
          realitySplitCount: 1,
        },
        useSampleSeries: false,
        lang,
      });
      for (const [modeLabel, mapObj] of [
        ["sample-series", sampleMap],
        ["session", sessionMap],
      ]) {
        if (
          mapObj.source !== modeLabel ||
          mapObj.patterns.length !== 3 ||
          mapObj.causalImpact.repairedHeldOrPrevented >
            mapObj.causalImpact.repairedTracked ||
          mapObj.causalImpact.unrepairedSplitOrRecurred >
            mapObj.causalImpact.unrepairedTracked
        ) {
          throw new Error(
            `[S20/blind-spot/${modeLabel}/${lang}] invalid blind-spot map: ${JSON.stringify(mapObj)}`,
          );
        }
        const allMapText = [
          ...mapObj.meetingTitles,
          ...mapObj.patterns.flatMap((p) => [
            p.label,
            p.frequencyLabel,
            p.detail,
            p.actionTip,
          ]),
          mapObj.causalImpact.headline,
          mapObj.causalImpact.detail,
        ].join(" ");
        const mapSafety = validateRepairTextSafety(allMapText, allPresetSpeakers);
        if (!mapSafety.safe) {
          throw new Error(
            `[S20/blind-spot-safety/${modeLabel}/${lang}] leak detected: ${mapSafety.violations.join(",")} :: ${allMapText}`,
          );
        }
      }
    }

    // 7. Cross-model audit regressions (a)-(f)
    // (a) C2 storyboard double-aliasing check (pre-masked audit.readings must NOT re-alias 참석자 A -> 참석자 E)
    for (const lang of ["ko", "en"]) {
      const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const pilotParsed = parseTranscript(
        lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn,
      );
      const pilotSpeakers = pilotParsed.speakers.map((s) => s.name);
      const pilotTopics = extractNeutralTopics({
        presetId: "pilot-direction",
        parsedTranscript: pilotParsed,
        lang,
      });
      const pilotRows = buildDecisionLedger({
        presetId: "pilot-direction",
        topics: pilotTopics,
        parsedTranscript: pilotParsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const pilotCols = computeRowCollisions({
        presetId: "pilot-direction",
        rows: pilotRows,
        topics: pilotTopics,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: pilotParsed,
        prediction: s20EmptyPred,
        mirrorMode: "solo",
        studyCondition: "C2",
        focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const c2Audit = getRowExecutionAudit({
        presetId: "pilot-direction",
        row: pilotRows[0],
        collision: pilotCols[0],
        turns: pilotParsed.turns,
        topics: pilotTopics,
        focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
        protectSpeakerNames: true,
        lang,
      });
      const c2Sb = buildTomorrowStoryboard({
        presetId: "pilot-direction",
        row: pilotRows[0],
        collision: pilotCols[0],
        audit: c2Audit,
        turns: pilotParsed.turns,
        protectSpeakerNames: true,
        lang,
      });
      const c2SbText = [
        c2Sb.summaryLine,
        c2Sb.savedLabel ?? "",
        ...c2Sb.beats.flatMap((b) => [b.actor, b.action, b.quote ?? ""]),
      ].join(" ");
      if (
        /(?:참석자|Participant)\s+[E-Z]\b/i.test(c2SbText) ||
        !validateRepairTextSafety(c2SbText, pilotSpeakers).safe
      ) {
        throw new Error(`[S20/c2-double-alias/${lang}] leaked or double-aliased: ${c2SbText}`);
      }

      const twoRaw =
        lang === "ko"
          ? `[00:10] 민수: 배포 일정은 언제 끝나나요?\n[00:18] 지영: 민수 님, 그건 나중에 보고 다음 안건으로 넘어가죠.`
          : `[00:10] Alex: When is deployment QA scheduled?\n[00:18] Sam: Alex, let us move on to pricing.`;
      const twoParsed = parseTranscript(twoRaw);
      const twoTopics = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: twoParsed,
        lang,
      });
      const twoRows = buildDecisionLedger({
        presetId: "custom",
        topics: twoTopics,
        parsedTranscript: twoParsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? "민수" : "Alex",
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const twoCols = computeRowCollisions({
        presetId: "custom",
        rows: twoRows,
        topics: twoTopics,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: twoParsed,
        prediction: s20EmptyPred,
        mirrorMode: "solo",
        studyCondition: "C2",
        focusPerson: lang === "ko" ? "민수" : "Alex",
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const twoAudit = getRowExecutionAudit({
        presetId: "custom",
        row: twoRows[0],
        collision: twoCols[0],
        turns: twoParsed.turns,
        topics: twoTopics,
        focusPerson: lang === "ko" ? "민수" : "Alex",
        protectSpeakerNames: true,
        lang,
      });
      const twoSb = buildTomorrowStoryboard({
        presetId: "custom",
        row: twoRows[0],
        collision: twoCols[0],
        audit: twoAudit,
        turns: twoParsed.turns,
        protectSpeakerNames: true,
        lang,
      });
      const twoSbText = [
        twoSb.summaryLine,
        ...twoSb.beats.map((b) => `${b.actor} ${b.action}`),
      ].join(" ");
      if (
        /(?:참석자|Participant)\s+[C-Z]\b/i.test(twoSbText) ||
        !validateRepairTextSafety(twoSbText, twoParsed.speakers.map((s) => s.name)).safe
      ) {
        throw new Error(`[S20/c2-custom-alias/${lang}] leaked or double-aliased: ${twoSbText}`);
      }
    }

    // (b) Partial 1-of-2 rewrite guard, concise slot value <= 36 chars, matchedCue order, and rewrite clause parity
    for (const [lang, partialDraft] of [
      ["ko", "사내 라운지로 정하되 좌석과 마이크를 확인한다"],
      ["en", "Hold it in the office lounge and check chairs and mics"],
    ]) {
      const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const parsed = parseTranscript(
        lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn,
      );
      const speakers = parsed.speakers.map((s) => s.name);
      const focus = lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn;
      const brief = buildMeetingBrief({
        presetId: "pilot-direction",
        parsedTranscript: parsed,
        lang,
      });
      const attendees = getAttendeeProfiles({
        presetId: "pilot-direction",
        parsedTranscript: parsed,
        lang,
      });
      const topics = extractNeutralTopics({
        presetId: "pilot-direction",
        parsedTranscript: parsed,
        lang,
      });
      const rowsLedger = buildDecisionLedger({
        presetId: "pilot-direction",
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: focus,
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const cols = computeRowCollisions({
        presetId: "pilot-direction",
        rows: rowsLedger,
        topics,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: parsed,
        prediction: s20EmptyPred,
        mirrorMode: "solo",
        studyCondition: null,
        focusPerson: focus,
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const row0 = rowsLedger[0];
      const partialRedline = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: row0,
        draftText: partialDraft,
        lang,
      });
      const partialAudit = getRowExecutionAudit({
        presetId: "pilot-direction",
        row: row0,
        collision: cols[0],
        turns: parsed.turns,
        topics,
        attendeeProfiles: attendees,
        customMinutesRewrites: { [row0.id]: partialDraft },
        focusPerson: focus,
        lang,
      });
      const partialSb = buildTomorrowStoryboard({
        presetId: "pilot-direction",
        row: row0,
        collision: cols[0],
        audit: partialAudit,
        customRewrite: partialDraft,
        liveRedline: partialRedline,
        turns: parsed.turns,
        lang,
      });
      const upgradedSlot = partialAudit.slots.find(
        (s) => Boolean(s.conditionId) && s.state === "stated",
      );
      if (
        partialRedline.closedCount !== 1 ||
        partialRedline.allClosed ||
        partialAudit.verdict === "repaired" ||
        partialSb.mode !== "split" ||
        !upgradedSlot ||
        !upgradedSlot.value ||
        upgradedSlot.value.length > 36
      ) {
        throw new Error(
          `[S20/partial-rewrite/${lang}] failed: redline=${JSON.stringify(partialRedline)} verdict=${partialAudit.verdict} sb=${partialSb.mode} slot=${JSON.stringify(upgradedSlot)}`,
        );
      }

      if (lang === "ko") {
        const cueEval = evaluateLiveMinutesRewrite({
          presetId: "pilot-direction",
          row: row0,
          draftText: "안내 보내기 전에 좌석과 마이크를 먼저 확인한다",
          lang: "ko",
        });
        const cond1Check = cueEval.checks.find(
          (c) => c.conditionId === "pilot-cond-1",
        );
        const cond2Check = cueEval.checks.find(
          (c) => c.conditionId === "pilot-cond-2",
        );
        if (
          !cond1Check?.satisfied ||
          !cond1Check.matchedCue?.includes("좌석과 마이크를 먼저 확인")
        ) {
          throw new Error(
            `[S20/pilot-cond1-cue] unexpected matchedCue: ${JSON.stringify(cond1Check)}`,
          );
        }
        if (cond2Check?.satisfied) {
          throw new Error(
            `[S20/pilot-cond2-cross-trigger] order-only draft must not fill timing cond-2: ${JSON.stringify(cond2Check)}`,
          );
        }
      }

      // Rewrite clause parity even when all conditions on row0 also have counterfactuals selected
      const allCfs = {};
      for (const cond of row0.openConditions) {
        const cf = cols[0].counterfactuals.find((opt) => opt.conditionId === cond.id);
        if (cf) allCfs[cond.id] = cf.id;
      }
      const clausesBoth = buildRoleFollowUpClauses({
        rows: rowsLedger,
        brief,
        focusProfile: attendees[0],
        audience: "team-channel",
        tone: "gentle",
        channel: "slack",
        selectedCounterfactuals: allCfs,
        customMinutesRewrites: { [row0.id]: partialDraft },
        attendeeNames: speakers,
        parsedTranscript: parsed,
        lang,
      });
      if (!clausesBoth.clauses.some((c) => c.id === `clause-rewrite-${row0.id}`)) {
        throw new Error(
          `[S20/rewrite-clause-parity/${lang}] missing clause-rewrite-${row0.id} alongside selected counterfactuals`,
        );
      }
    }

    // (c) Bare Korean '전' inside 오전/전체/전달 must NOT false-match custom precondition
    {
      const koPrecondEval = evaluateLiveMinutesRewrite({
        presetId: "custom",
        row: {
          id: "row-ko-pre",
          topicId: "topic-1",
          order: 1,
          topicTitle: "안건",
          displayTitle: "안건",
          timestampRange: "00:10",
          linkedMomentId: null,
          linkedHotspotId: null,
          recordedAs: "일정을 공유하기로 함",
          recordedSource: "custom-notes",
          myMemoryFeel: "unset",
          myPinSummary: { pinnedCount: 0, dominantFeel: null },
          myNextStepLabel: "",
          openConditions: [
            {
              id: "custom-t1-pre",
              label: "사전 확인 조건",
              why: "확인 필요",
              evidenceTurnIds: ["turn-1"],
              timestamps: ["00:10"],
            },
          ],
          teamSignal: "solo",
          assumptionGap: "unknown",
          myStance: "unset",
          myCounterReason: "",
          ledgerStatus: "needs-check",
          resolution: { status: "needs-check", note: "", updatedAt: null },
        },
        slots: [
          {
            id: "slot-pre",
            kind: "precondition",
            state: "raised-unsettled",
            label: "선행 조건",
            value: null,
            blankPrompt: "사전 확인 조건",
            conditionId: "custom-t1-pre",
            evidenceTurnIds: ["turn-1"],
            timestamps: ["00:10"],
          },
        ],
        draftText: "오전 회의 전체 전달",
        lang: "ko",
      });
      if (koPrecondEval.hasAnyClosed || koPrecondEval.closedCount !== 0) {
        throw new Error(
          `[S20/ko-precond-false-match] '오전 회의 전체 전달' falsely matched precondition: ${JSON.stringify(koPrecondEval)}`,
        );
      }
    }

    // (d) Negated HELD_RE must NOT classify as 'held'
    for (const [lang, reply] of [
      ["ko", "배포 점검은 아직 완료 안 됐어요."],
      ["ko", "배포 점검 못 했어요."],
      ["en", "Deployment QA check wasn't completed."],
      ["en", "Deployment QA check is not checked yet."],
      ["en", "We haven't finished the deployment QA check."],
    ]) {
      const negDrift = analyzeNextMeetingDrift({
        presetId: "custom",
        prevRows: [
          {
            id: "r-neg",
            topicId: "t1",
            order: 1,
            topicTitle: "배포",
            displayTitle: "배포",
            timestampRange: "00:10",
            linkedMomentId: null,
            linkedHotspotId: null,
            recordedAs: "배포 진행",
            recordedSource: "custom-notes",
            myMemoryFeel: "unset",
            myPinSummary: { pinnedCount: 0, dominantFeel: null },
            myNextStepLabel: "",
            openConditions: [
              {
                id: "c-neg",
                label: lang === "ko" ? "배포 점검" : "Deployment QA check",
                why: "check",
                evidenceTurnIds: ["turn-1"],
                timestamps: ["00:10"],
              },
            ],
            teamSignal: "solo",
            assumptionGap: "unknown",
            myStance: "unset",
            myCounterReason: "",
            ledgerStatus: "needs-check",
            resolution: { status: "needs-check", note: "", updatedAt: null },
          },
        ],
        nextTranscript: `[00:10] A: ${reply}`,
        isDemoWeek2: false,
        lang,
      });
      if (negDrift.items[0]?.status !== "slipped" || negDrift.heldCount !== 0) {
        throw new Error(
          `[S20/negated-held/${lang}] "${reply}" misclassified: ${JSON.stringify(negDrift.items[0])}`,
        );
      }
    }

    // (e) Week-2 Q->A deferral reply citation for pilot-direction (KO & EN)
    for (const lang of ["ko", "en"]) {
      const pilot = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const parsed = parseTranscript(
        lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn,
      );
      const topics = extractNeutralTopics({
        presetId: "pilot-direction",
        parsedTranscript: parsed,
        lang,
      });
      const rowsLedger = buildDecisionLedger({
        presetId: "pilot-direction",
        topics,
        parsedTranscript: parsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
        prediction: s20EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const wk2 = getWeek2DemoPreset("pilot-direction", lang);
      const qaDrift = analyzeNextMeetingDrift({
        presetId: "pilot-direction",
        prevRows: rowsLedger,
        nextTranscript: wk2.transcript,
        isDemoWeek2: true,
        week2Title: wk2.title,
        lang,
      });
      const c3 = qaDrift.items.find((it) => it.conditionId === "pilot-cond-3");
      const c5 = qaDrift.items.find((it) => it.conditionId === "pilot-cond-5");
      if (
        c3?.status !== "slipped" ||
        c3.evidenceQuote?.timestamp !== "02:04" ||
        c5?.status !== "slipped" ||
        c5.evidenceQuote?.timestamp !== "03:22"
      ) {
        throw new Error(
          `[S20/qa-deferral/${lang}] expected c3@02:04 and c5@03:22, got c3=${JSON.stringify(c3)} c5=${JSON.stringify(c5)}`,
        );
      }
    }

    // (f) Exact per-condition causal impact must NOT credit unrepaired-held to repaired
    {
      const exactRec = buildCurrentContinuityRecord({
        id: "exact-causal",
        presetId: "custom",
        title: "Exact Causal Check",
        rows: [
          {
            id: "r-causal",
            topicId: "t1",
            order: 1,
            topicTitle: "Check",
            displayTitle: "Check",
            timestampRange: "00:10",
            linkedMomentId: null,
            linkedHotspotId: null,
            recordedAs: "Run check",
            recordedSource: "custom-notes",
            myMemoryFeel: "unset",
            myPinSummary: { pinnedCount: 0, dominantFeel: null },
            myNextStepLabel: "",
            openConditions: [
              {
                id: "c1-repaired-slipped",
                label: "Cond 1",
                why: "check",
                evidenceTurnIds: ["turn-1"],
                timestamps: ["00:10"],
              },
              {
                id: "c2-unrepaired-held",
                label: "Cond 2",
                why: "check",
                evidenceTurnIds: ["turn-2"],
                timestamps: ["00:20"],
              },
            ],
            teamSignal: "solo",
            assumptionGap: "unknown",
            myStance: "unset",
            myCounterReason: "",
            ledgerStatus: "needs-check",
            resolution: { status: "needs-check", note: "", updatedAt: null },
          },
        ],
        turns: [],
        selectedCounterfactuals: { "c1-repaired-slipped": "cf-1" },
        customMinutesRewrites: {},
        realityChecks: {},
        nextMeetingDrift: {
          source: "custom-followup",
          week2Title: "W2",
          heldCount: 1,
          slippedCount: 1,
          recurredCount: 0,
          summaryLine: "",
          items: [
            {
              id: "d1",
              rowId: "r-causal",
              rowOrder: 1,
              conditionId: "c1-repaired-slipped",
              conditionLabel: "Cond 1",
              wasRepairedInWeek1: true,
              status: "slipped",
              statusLabel: "Slipped again",
              explanation: "",
            },
            {
              id: "d2",
              rowId: "r-causal",
              rowOrder: 1,
              conditionId: "c2-unrepaired-held",
              conditionLabel: "Cond 2",
              wasRepairedInWeek1: false,
              status: "held",
              statusLabel: "Held",
              explanation: "",
            },
          ],
        },
        lang: "en",
      });
      const exactMap = buildTeamBlindSpotMap({
        sessionRecords: [exactRec],
        useSampleSeries: false,
        lang: "en",
      });
      if (
        exactRec.repairedTrackedCount !== 1 ||
        exactRec.repairedHeldOrPreventedCount !== 0 ||
        exactRec.unrepairedTrackedCount !== 1 ||
        exactRec.unrepairedSplitOrRecurredCount !== 0 ||
        exactMap.causalImpact.repairedTracked !== 1 ||
        exactMap.causalImpact.repairedHeldOrPrevented !== 0 ||
        exactMap.causalImpact.unrepairedTracked !== 1 ||
        exactMap.causalImpact.unrepairedSplitOrRecurred !== 0
      ) {
        throw new Error(
          `[S20/exact-causal] misattributed causal impact: rec=${JSON.stringify(exactRec)} map=${JSON.stringify(exactMap.causalImpact)}`,
        );
      }
    }

    // (g) Neutral mirror-check follow-up frame & sharp preset card summaries
    let neutralFrameChecks = 0;
    for (const presetId of ["pilot-direction", "advisor-scope"]) {
      const presetObj = TRANSCRIPT_PRESETS.find((p) => p.id === presetId);
      if (!presetObj) {
        throw new Error(`[S20/neutral-frame] missing preset ${presetId}`);
      }
      for (const lang of ["ko", "en"]) {
        const parsed = parseTranscript(
          lang === "ko" ? presetObj.transcriptKo : presetObj.transcriptEn,
        );
        const allSpeakers = parsed.speakers.map((s) => s.name);
        const bundle = getPresetBriefBundle(presetObj.id, lang);
        const topics = extractNeutralTopics({
          presetId: presetObj.id,
          parsedTranscript: parsed,
          lang,
        });
        const rowsLedger = buildDecisionLedger({
          presetId: presetObj.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson:
            lang === "ko" ? presetObj.defaultFocusKo : presetObj.defaultFocusEn,
          prediction: s20EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const focusProfile = bundle.attendees[0];
        const row0 = rowsLedger[0];
        const row0Cfs = getRowCounterfactuals({
          presetId: presetObj.id,
          parsedTranscript: parsed,
          row: row0,
          lang,
        });
        const cf0 = row0Cfs.find(
          (opt) => opt.conditionId === row0.openConditions[0]?.id,
        );
        if (!cf0) {
          throw new Error(
            `[S20/neutral-frame] missing cf0 for ${presetObj.id}/${lang}`,
          );
        }
        const selectedCounterfactuals = { [cf0.conditionId]: cf0.id };
        const expectedEmailSubject =
          lang === "ko"
            ? `제목: [${bundle.brief.title}] 회의록 점검 · 시작 전 확인 항목`
            : `Subject: [${bundle.brief.title}] Notes check before kickoff`;

        for (const tone of ["gentle", "clear"]) {
          for (const channel of ["slack", "email", "spoken"]) {
            const commonOpts = {
              rows: rowsLedger,
              brief: bundle.brief,
              focusProfile,
              audience: "team-channel",
              tone,
              channel,
              selectedCounterfactuals,
              attendeeNames: bundle.attendees.map((a) => a.name),
              parsedTranscript: parsed,
              lang,
            };
            const omittedOut = buildRoleFollowUpClauses(commonOpts);
            const baseOut = buildRoleFollowUpClauses({
              ...commonOpts,
              neutralMirrorFrame: false,
            });
            const neutralOut = buildRoleFollowUpClauses({
              ...commonOpts,
              neutralMirrorFrame: true,
            });
            const neutralDraft = buildRoleFollowUpDraft({
              ...commonOpts,
              neutralMirrorFrame: true,
            });

            if (
              omittedOut.plainText !== baseOut.plainText ||
              omittedOut.opener !== baseOut.opener ||
              omittedOut.closer !== baseOut.closer
            ) {
              throw new Error(
                `[S20/neutral-frame] default output changed for ${presetObj.id}/${lang}/${tone}/${channel}`,
              );
            }
            if (neutralDraft !== neutralOut.plainText) {
              throw new Error(
                `[S20/neutral-frame] draft wrapper mismatch for ${presetObj.id}/${lang}/${tone}/${channel}`,
              );
            }
            if (neutralOut.isAllResolved || !neutralOut.hasSelectedPatches) {
              throw new Error(
                `[S20/neutral-frame] unexpected resolution flags for ${presetObj.id}/${lang}/${tone}/${channel}`,
              );
            }
            if (
              !neutralOut.opener.trim() ||
              neutralOut.opener === baseOut.opener ||
              !neutralOut.closer.trim() ||
              neutralOut.closer === baseOut.closer
            ) {
              throw new Error(
                `[S20/neutral-frame] opener/closer not distinct for ${presetObj.id}/${lang}/${tone}/${channel}`,
              );
            }
            const cleanClause = cf0.followUpClause.trim();
            if (
              !neutralOut.clauses.some(
                (c) => c.cfId === cf0.id && c.text === cleanClause,
              ) ||
              !neutralOut.plainText.includes(cleanClause)
            ) {
              throw new Error(
                `[S20/neutral-frame] selected patch clause missing for ${presetObj.id}/${lang}/${tone}/${channel}`,
              );
            }
            if (channel === "email") {
              const firstLine = neutralOut.plainText.split("\n")[0];
              if (firstLine !== expectedEmailSubject) {
                throw new Error(
                  `[S20/neutral-frame] email subject mismatch for ${presetObj.id}/${lang}/${tone}: "${firstLine}"`,
                );
              }
            }
            const safety = validateRepairTextSafety(
              neutralOut.plainText,
              allSpeakers,
            );
            if (!safety.safe) {
              throw new Error(
                `[S20/neutral-frame] safety leak for ${presetObj.id}/${lang}/${tone}/${channel}: ${safety.violations.join(",")}`,
              );
            }
            neutralFrameChecks += 1;
          }
        }
      }
    }

    let cardSummaryChecks = 0;
    for (const presetObj of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const parsed = parseTranscript(
          lang === "ko" ? presetObj.transcriptKo : presetObj.transcriptEn,
        );
        const allSpeakers = parsed.speakers.map((s) => s.name);
        const card = getPresetCardSummary(presetObj.id, lang);
        if (
          !card.title.trim() ||
          !card.recordedLine.trim() ||
          !card.missingSlotLabel.trim() ||
          !card.missingLine.trim()
        ) {
          throw new Error(
            `[S20/card-summary] empty field for ${presetObj.id}/${lang}: ${JSON.stringify(card)}`,
          );
        }
        const cardSafety = validateRepairTextSafety(
          [
            card.title,
            card.recordedLine,
            card.missingSlotLabel,
            card.missingLine,
          ].join(" "),
          allSpeakers,
        );
        if (!cardSafety.safe) {
          throw new Error(
            `[S20/card-summary] safety leak for ${presetObj.id}/${lang}: ${cardSafety.violations.join(",")}`,
          );
        }
        cardSummaryChecks += 1;
      }
    }

    rows.push(
      `[PASS] S20 (v17-tomorrow-simulator-redline-and-continuity) storyboards=${storyboardChecks}/24 redlines=${redlineChecks}/24 prompt_cases=${promptRewriteCases.length} drift_presets=${driftPresetChecks}/8 regressions=7/7 neutral_frame=${neutralFrameChecks}/24 cards=${cardSummaryChecks}/8 blind_spot=OK no_localStorage=OK`,
    );
  }

  // S21: Ver.20.0 Turn Dot Map, Conditional Execution Probe, Strict 3-State Verification, TomorrowTrack & MM1 Recheck Packet
  {
    const s21EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };

    const stripComments = (source) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/.*$/gm, "$1");

    // 1. buildTurnDotMap across all 4 presets x 2 languages + custom
    let dotMapChecks = 0;
    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const raw = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(raw);
        const speakers = parsed.speakers.map((s) => s.name);
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const ledgerRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s21EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });

        const dotMap = buildTurnDotMap({
          presetId: preset.id,
          parsedTranscript: parsed,
          topics,
          rows: ledgerRows,
          protectSpeakerNames: false,
          lang,
        });
        const allDots = dotMap.groups.flatMap((g) => g.dots);
        const sumStates =
          dotMap.keptCount +
          dotMap.droppedCount +
          dotMap.waitingCount +
          dotMap.passedCount;
        if (
          dotMap.totalTurns !== parsed.turns.length ||
          sumStates !== parsed.turns.length ||
          allDots.length !== parsed.turns.length ||
          new Set(allDots.map((d) => d.turnId)).size !== parsed.turns.length
        ) {
          throw new Error(
            `[S21/dot-map-partition] ${preset.id}/${lang} mismatch: total=${dotMap.totalTurns} turns=${parsed.turns.length} sum=${sumStates} dots=${allDots.length}`,
          );
        }
        if (allDots.some((d) => d.isMinimal && d.state === "dropped")) {
          throw new Error(
            `[S21/dot-map-minimal] ${preset.id}/${lang} minimal response turn marked dropped`,
          );
        }

        const protMap = buildTurnDotMap({
          presetId: preset.id,
          parsedTranscript: parsed,
          topics,
          rows: ledgerRows,
          protectSpeakerNames: true,
          lang,
        });
        const protText = protMap.groups
          .flatMap((g) => [
            g.recordedLine,
            ...g.dots.flatMap((d) => [d.label ?? "", d.excerpt]),
          ])
          .join(" ");
        const protSafety = validateRepairTextSafety(protText, speakers);
        if (!protSafety.safe) {
          throw new Error(
            `[S21/dot-map-privacy] ${preset.id}/${lang} leak: ${protSafety.violations.join(",")}`,
          );
        }

        if (preset.id === "pilot-direction") {
          if (
            dotMap.totalTurns !== 20 ||
            dotMap.keptCount !== 7 ||
            dotMap.droppedCount !== 5 ||
            dotMap.waitingCount !== 0 ||
            dotMap.passedCount !== 8
          ) {
            throw new Error(
              `[S21/pilot-dot-counts/${lang}] expected 7/5/0/8 of 20, got ${JSON.stringify({
                total: dotMap.totalTurns,
                kept: dotMap.keptCount,
                dropped: dotMap.droppedCount,
                waiting: dotMap.waitingCount,
                passed: dotMap.passedCount,
              })}`,
            );
          }
          const cond3Dot = allDots.find((d) => d.conditionId === "pilot-cond-3");
          if (!cond3Dot || cond3Dot.turnId !== "turn-9" || cond3Dot.timestamp !== "14:38") {
            throw new Error(
              `[S21/pilot-cond3-anchor/${lang}] expected turn-9@14:38, got ${JSON.stringify(cond3Dot)}`,
            );
          }

          // Flipping 1 fix turns turn-2 dropped -> waiting
          const fixedMap = buildTurnDotMap({
            presetId: preset.id,
            parsedTranscript: parsed,
            topics,
            rows: ledgerRows,
            selectedCounterfactuals: { "pilot-cond-1": "cf-pilot-1" },
            lang,
          });
          const turn2Fixed = fixedMap.groups
            .flatMap((g) => g.dots)
            .find((d) => d.turnId === "turn-2");
          if (
            fixedMap.droppedCount !== 4 ||
            fixedMap.waitingCount !== 1 ||
            turn2Fixed?.state !== "waiting"
          ) {
            throw new Error(
              `[S21/pilot-dot-fix/${lang}] expected dropped=4 waiting=1 turn-2=waiting, got ${JSON.stringify({
                dropped: fixedMap.droppedCount,
                waiting: fixedMap.waitingCount,
                turn2: turn2Fixed?.state,
              })}`,
            );
          }

          // Custom rewrite satisfying pilot-cond-1 also turns turn-2 -> waiting
          const rewriteDraft =
            lang === "ko"
              ? "안내 보내기 전에 좌석과 마이크를 먼저 확인한다"
              : "check chairs and mics before sending invites";
          const rewriteMap = buildTurnDotMap({
            presetId: preset.id,
            parsedTranscript: parsed,
            topics,
            rows: ledgerRows,
            customMinutesRewrites: { [ledgerRows[0].id]: rewriteDraft },
            lang,
          });
          const turn2Rewrite = rewriteMap.groups
            .flatMap((g) => g.dots)
            .find((d) => d.turnId === "turn-2");
          if (turn2Rewrite?.state !== "waiting") {
            throw new Error(
              `[S21/pilot-dot-rewrite/${lang}] expected turn-2=waiting after rewrite, got ${turn2Rewrite?.state}`,
            );
          }

          // Ver.22 anti-self-grading: resolving row 0 locally (self-marked) MUST NOT upgrade dots to kept!
          const resolvedRows = ledgerRows.map((r, idx) =>
            idx === 0
              ? {
                  ...r,
                  resolution: { ...r.resolution, status: "resolved" },
                }
              : r,
          );
          const resolvedMap = buildTurnDotMap({
            presetId: preset.id,
            parsedTranscript: parsed,
            topics,
            rows: resolvedRows,
            lang,
          });
          if (
            resolvedMap.keptCount !== 7 ||
            resolvedMap.droppedCount !== 5 ||
            resolvedMap.waitingCount !== 0 ||
            resolvedMap.passedCount !== 8
          ) {
            throw new Error(
              `[S21/pilot-dot-resolved/${lang}] self-marked must stay 7/5/0/8 (never spoof kept), got ${JSON.stringify({
                kept: resolvedMap.keptCount,
                dropped: resolvedMap.droppedCount,
                waiting: resolvedMap.waitingCount,
                passed: resolvedMap.passedCount,
              })}`,
            );
          }

          // rowVerificationStates recheck-verified also turns anchors -> kept
          const verifiedMap = buildTurnDotMap({
            presetId: preset.id,
            parsedTranscript: parsed,
            topics,
            rows: ledgerRows,
            rowVerificationStates: {
              [ledgerRows[0].id]: {
                rowId: ledgerRows[0].id,
                stage: "recheck-verified",
                lineUpdated: true,
                modelAligned: true,
                teamRechecked: true,
                source: "observed-team",
                statusLabel: "",
                detailLabel: "",
                canMarkVerified: true,
              },
            },
            lang,
          });
          if (verifiedMap.keptCount !== 9 || verifiedMap.droppedCount !== 3) {
            throw new Error(
              `[S21/pilot-dot-recheck-verified/${lang}] expected kept=9 dropped=3, got kept=${verifiedMap.keptCount} dropped=${verifiedMap.droppedCount}`,
            );
          }
        }
        dotMapChecks += 1;
      }
    }

    // Custom dot map check
    const customDotRaw = {
      ko: `[00:10] 민수: 배포 일정은 언제 끝나나요?\n[00:14] 지영: 네.\n[00:22] 지영: 서버 용량 확인부터 해야 합니다.`,
      en: `[00:10] Alex: When does QA finish?\n[00:14] Sam: Okay.\n[00:22] Sam: We need to verify server capacity first.`,
    };
    for (const lang of ["ko", "en"]) {
      const cParsed = parseTranscript(customDotRaw[lang]);
      const cTopics = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: cParsed,
        lang,
      });
      const cRows = buildDecisionLedger({
        presetId: "custom",
        topics: cTopics,
        parsedTranscript: cParsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? "민수" : "Alex",
        prediction: s21EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const cMap = buildTurnDotMap({
        presetId: "custom",
        parsedTranscript: cParsed,
        topics: cTopics,
        rows: cRows,
        protectSpeakerNames: true,
        lang,
      });
      const cDots = cMap.groups.flatMap((g) => g.dots);
      if (
        cMap.keptCount + cMap.droppedCount + cMap.waitingCount + cMap.passedCount !==
          cParsed.turns.length ||
        cDots.some((d) => d.isMinimal && d.state === "dropped")
      ) {
        throw new Error(`[S21/custom-dot-map/${lang}] invariant failed`);
      }
    }

    // 2. getTopicConditionalProbe across all 4 presets x 3 topics x 2 languages + custom
    let probeChecks = 0;
    const expectedStances = ["proceed", "gate", "clarify", "out-of-scope"];
    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const raw = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const parsed = parseTranscript(raw);
        const speakers = parsed.speakers.map((s) => s.name);
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const ledgerRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson:
            lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
          prediction: s21EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        for (const row of ledgerRows) {
          const probe = getTopicConditionalProbe({
            presetId: preset.id,
            row,
            lang,
          });
          const stances = probe.options.map((o) => o.stance);
          if (
            !probe.vignette.trim() ||
            !probe.question.trim() ||
            !probe.minutesLine.trim() ||
            JSON.stringify(stances) !== JSON.stringify(expectedStances)
          ) {
            throw new Error(
              `[S21/probe-shape] ${preset.id}/${row.topicId}/${lang} invalid probe`,
            );
          }
          const probeText = [
            probe.vignette,
            probe.question,
            ...probe.options.flatMap((o) => [o.label, o.shortLabel, o.description]),
          ].join(" ");
          const probeSafety = validateRepairTextSafety(probeText, speakers);
          if (!probeSafety.safe) {
            throw new Error(
              `[S21/probe-safety] ${preset.id}/${row.topicId}/${lang} leak: ${probeSafety.violations.join(",")}`,
            );
          }
          probeChecks += 1;
        }
      }
    }
    for (const lang of ["ko", "en"]) {
      const customProbe = getTopicConditionalProbe({
        presetId: "custom",
        row: {
          id: "custom-row-1",
          topicId: "topic-1",
          order: 1,
          topicTitle: "Launch",
          displayTitle: lang === "ko" ? "출시 일정" : "Launch timing",
          timestampRange: "00:10",
          linkedMomentId: null,
          linkedHotspotId: null,
          recordedAs: lang === "ko" ? "이번 주 배포" : "Ship this week",
          recordedSource: "custom-notes",
          myMemoryFeel: "unset",
          myPinSummary: { pinnedCount: 0, dominantFeel: null },
          myNextStepLabel: "",
          openConditions: [
            {
              id: "c1",
              label: lang === "ko" ? "품질 점검 기준" : "QA sign-off",
              why: "",
              evidenceTurnIds: ["turn-1"],
              timestamps: ["00:10"],
            },
          ],
          teamSignal: "solo",
          assumptionGap: "unknown",
          myStance: "unset",
          myCounterReason: "",
          ledgerStatus: "needs-check",
          resolution: { status: "needs-check", note: "", updatedAt: null },
        },
        lang,
      });
      if (
        !customProbe.vignette.trim() ||
        JSON.stringify(customProbe.options.map((o) => o.stance)) !==
          JSON.stringify(expectedStances) ||
        !validateRepairTextSafety(
          [
            customProbe.vignette,
            customProbe.question,
            ...customProbe.options.map((o) => `${o.label} ${o.description}`),
          ].join(" "),
          ["Alex", "Sam"],
        ).safe
      ) {
        throw new Error(`[S21/custom-probe/${lang}] invalid or unsafe`);
      }
    }

    // 3. evaluateExecutionCompatibility strict rules & small-team sealing
    const pilotKoSpeakers = parseTranscript(
      TRANSCRIPT_PRESETS[0].transcriptKo,
    ).speakers.map((s) => s.name);
    for (const lang of ["ko", "en"]) {
      const oosOnly = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "out-of-scope",
        peerChoices: ["out-of-scope"],
        protectSmallTeam: true,
        lang,
      });
      const procPlusOos = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "proceed",
        peerChoices: ["out-of-scope"],
        protectSmallTeam: true,
        lang,
      });
      const gatePlusOos = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "gate",
        peerChoices: ["out-of-scope"],
        protectSmallTeam: true,
        lang,
      });
      const single = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "proceed",
        peerChoices: [],
        protectSmallTeam: true,
        lang,
      });
      const clash = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "proceed",
        peerChoices: ["gate"],
        protectSmallTeam: true,
        lang,
      });
      const clashClarify = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "proceed",
        peerChoices: ["clarify"],
        protectSmallTeam: true,
        lang,
      });
      const compatGateClarify = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "gate",
        peerChoices: ["clarify"],
        protectSmallTeam: true,
        lang,
      });
      const compatGate = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "gate",
        peerChoices: ["gate"],
        protectSmallTeam: true,
        lang,
      });
      const compatProceed = evaluateExecutionCompatibility({
        rowId: "r1",
        selfChoice: "proceed",
        peerChoices: ["proceed"],
        protectSmallTeam: true,
        lang,
      });

      if (
        oosOnly.status !== "insufficient-data" ||
        oosOnly.observedCount !== 0 ||
        oosOnly.outOfScopeCount !== 2 ||
        procPlusOos.status !== "insufficient-data" ||
        procPlusOos.observedCount !== 1 ||
        gatePlusOos.status !== "insufficient-data" ||
        single.status !== "insufficient-data" ||
        clash.status !== "incompatible" ||
        clashClarify.status !== "incompatible" ||
        compatGateClarify.status !== "compatible" ||
        compatGate.status !== "compatible" ||
        compatProceed.status !== "compatible" ||
        !clash.protectsParticipantCounts
      ) {
        throw new Error(`[S21/compatibility/${lang}] strict rule violation`);
      }

      for (const res of [
        oosOnly,
        procPlusOos,
        gatePlusOos,
        single,
        clash,
        clashClarify,
        compatGateClarify,
        compatGate,
        compatProceed,
      ]) {
        const safety = validateRepairTextSafety(
          `${res.headline} ${res.detail}`,
          pilotKoSpeakers,
        );
        if (!safety.safe) {
          throw new Error(
            `[S21/compatibility-safety/${lang}] leak: ${safety.violations.join(",")} :: ${res.headline} ${res.detail}`,
          );
        }
      }
    }

    // 4. Strict 3-stage verification + TomorrowTrack links (all 4 presets x 3 topics x 2 langs + custom anti-overclaim)
    let trackChecks = 0;
    for (const preset of TRANSCRIPT_PRESETS) {
      for (const lang of ["ko", "en"]) {
        const raw = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
        const focus =
          lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
        const parsed = parseTranscript(raw);
        const speakers = parsed.speakers.map((s) => s.name);
        const topics = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsed,
          lang,
        });
        const ledgerRows = buildDecisionLedger({
          presetId: preset.id,
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s21EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const cols = computeRowCollisions({
          presetId: preset.id,
          rows: ledgerRows,
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s21EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: null,
          lang,
        });

        for (let i = 0; i < ledgerRows.length; i += 1) {
          const row = ledgerRows[i];
          const col = cols[i];
          const auditOpen = getRowExecutionAudit({
            presetId: preset.id,
            row,
            collision: col,
            turns: parsed.turns,
            topics,
            focusPerson: focus,
            lang,
          });
          const vOpen = buildRowVerificationState({
            row,
            lang,
          });
          const sbOpen = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditOpen,
            turns: parsed.turns,
            verificationState: vOpen,
            protectSpeakerNames: true,
            lang,
          });
          const openTrackText = [
            sbOpen.sourceLabel,
            sbOpen.track.dependencyLink.label,
            ...sbOpen.track.rails.flatMap((r) => [
              r.actor,
              ...r.steps.map((s) => s.label),
            ]),
          ].join(" ");
          if (
            vOpen.stage !== "open" ||
            sbOpen.verificationStage !== "open" ||
            !sbOpen.isHypothetical ||
            sbOpen.track.dependencyLink.direction !== "backward" ||
            sbOpen.track.clockLabels.length !== 3 ||
            sbOpen.track.rails.length !== 2 ||
            !validateRepairTextSafety(openTrackText, speakers).safe
          ) {
            throw new Error(
              `[S21/track-open] ${preset.id}/${row.topicId}/${lang} failed: ${JSON.stringify(sbOpen.track)}`,
            );
          }

          // Model-aligned (patched, NO real team recheck; sample-simulation MUST NOT verify!)
          const allCfs = {};
          for (const cond of row.openConditions) {
            const firstCf = col.counterfactuals.find(
              (opt) => opt.conditionId === cond.id,
            );
            if (firstCf) allCfs[cond.id] = firstCf.id;
          }
          const evalAll = evaluateRowRepairState({
            row,
            collision: col,
            selectedCounterfactuals: allCfs,
            lang,
          });
          const sampleSimCompat = evaluateExecutionCompatibility({
            rowId: row.id,
            selfChoice: "gate",
            peerChoices: getSamplePeerProbeStances(preset.id, row, "gate"),
            sourceHint: "sample-simulation",
            protectSmallTeam: true,
            lang,
          });
          const vModel = buildRowVerificationState({
            row,
            evaluation: evalAll,
            recheckCompatibility: {
              ...sampleSimCompat,
              status: "compatible",
              observedCount: 2,
            },
            hasRealPeers: false,
            lang,
          });
          const sbModel = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditOpen,
            evaluation: evalAll,
            turns: parsed.turns,
            verificationState: vModel,
            protectSpeakerNames: true,
            lang,
          });
          const modelTrackText = [
            sbModel.sourceLabel,
            sbModel.track.dependencyLink.label,
            ...sbModel.track.rails.flatMap((r) => [
              r.actor,
              ...r.steps.map((s) => s.label),
            ]),
          ].join(" ");
          if (
            vModel.stage !== "model-aligned" ||
            vModel.teamRechecked ||
            sbModel.mode !== "repaired" ||
            sbModel.verificationStage !== "model-aligned" ||
            !sbModel.isHypothetical ||
            sbModel.track.dependencyLink.direction !== "forward" ||
            !validateRepairTextSafety(modelTrackText, speakers).safe
          ) {
            throw new Error(
              `[S21/track-model-aligned] ${preset.id}/${row.topicId}/${lang} failed`,
            );
          }

          // Recheck-verified (real observed-team compatible recheck)
          const realRecheck = evaluateExecutionCompatibility({
            rowId: row.id,
            selfChoice: "gate",
            peerChoices: ["gate"],
            sourceHint: "observed-team",
            protectSmallTeam: true,
            lang,
          });
          const vVerified = buildRowVerificationState({
            row,
            evaluation: evalAll,
            recheckCompatibility: realRecheck,
            hasRealPeers: true,
            lang,
          });
          const sbVerified = buildTomorrowStoryboard({
            presetId: preset.id,
            row,
            collision: col,
            audit: auditOpen,
            evaluation: evalAll,
            turns: parsed.turns,
            verificationState: vVerified,
            protectSpeakerNames: true,
            lang,
          });
          if (
            vVerified.stage !== "recheck-verified" ||
            !vVerified.teamRechecked ||
            sbVerified.verificationStage !== "recheck-verified" ||
            sbVerified.isHypothetical ||
            sbVerified.track.dependencyLink.direction !== "forward"
          ) {
            throw new Error(
              `[S21/track-recheck-verified] ${preset.id}/${row.topicId}/${lang} failed`,
            );
          }

          // P0-1 regression: removing fixes (evaluation: null, liveRedline: null) must immediately revert to open even with stale recheckCompatibility
          const vReverted = buildRowVerificationState({
            row,
            evaluation: null,
            liveRedline: null,
            recheckCompatibility: realRecheck,
            hasRealPeers: true,
            lang,
          });
          if (vReverted.stage !== "open" || vReverted.teamRechecked || vReverted.modelAligned) {
            throw new Error(
              `[S21/p0-1-unfix-revert] ${preset.id}/${row.topicId}/${lang} stayed at ${vReverted.stage}`,
            );
          }
          trackChecks += 1;
        }
      }
    }

    // Custom upload anti-overclaim honesty check
    for (const lang of ["ko", "en"]) {
      const cRaw =
        lang === "ko"
          ? `[00:10] 민수: 배포 일정은 언제 끝나나요?\n[00:18] 지영: 민수 님, 그건 나중에 보고 다음 안건으로 넘어가죠.`
          : `[00:10] Alex: When is deployment QA scheduled?\n[00:18] Sam: Alex, let us move on to pricing.`;
      const cParsed = parseTranscript(cRaw);
      const cSpeakers = cParsed.speakers.map((s) => s.name);
      const cTopics = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: cParsed,
        lang,
      });
      const cRows = buildDecisionLedger({
        presetId: "custom",
        topics: cTopics,
        parsedTranscript: cParsed,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: lang === "ko" ? "민수" : "Alex",
        prediction: s21EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang,
      });
      const cCols = computeRowCollisions({
        presetId: "custom",
        rows: cRows,
        topics: cTopics,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: cParsed,
        prediction: s21EmptyPred,
        mirrorMode: "solo",
        studyCondition: null,
        focusPerson: lang === "ko" ? "민수" : "Alex",
        analysis: null,
        rashomonPack: null,
        lang,
      });
      const cAudit = getRowExecutionAudit({
        presetId: "custom",
        row: cRows[0],
        collision: cCols[0],
        turns: cParsed.turns,
        topics: cTopics,
        focusPerson: lang === "ko" ? "민수" : "Alex",
        lang,
      });
      const cRewrite =
        lang === "ko"
          ? "배포 일정과 서버 용량 확인을 먼저 끝내고 금요일 오전 배포한다"
          : "Confirm deployment QA before Friday morning launch";
      const cSbHyp = buildTomorrowStoryboard({
        presetId: "custom",
        row: cRows[0],
        collision: cCols[0],
        audit: cAudit,
        customRewrite: cRewrite,
        turns: cParsed.turns,
        protectSpeakerNames: true,
        verificationStage: "model-aligned",
        lang,
      });
      const cExpectedPhrase =
        lang === "ko" ? "팀 재확인 필요" : "needs team recheck";
      if (
        cSbHyp.mode !== "repaired" ||
        !cSbHyp.isHypothetical ||
        !cSbHyp.summaryLine.includes(cExpectedPhrase) ||
        cSbHyp.track.dependencyLink.direction !== "forward" ||
        !validateRepairTextSafety(
          [
            cSbHyp.summaryLine,
            cSbHyp.savedLabel ?? "",
            cSbHyp.sourceLabel,
            cSbHyp.track.dependencyLink.label,
            ...cSbHyp.track.rails.flatMap((r) => [
              r.actor,
              ...r.steps.map((s) => s.label),
            ]),
          ].join(" "),
          cSpeakers,
        ).safe
      ) {
        throw new Error(
          `[S21/custom-anti-overclaim/${lang}] failed: ${cSbHyp.summaryLine}`,
        );
      }
    }

    // 5. MM1: recheck packet round-trip + per-row signature isolation + legacy v1 compatibility + sanitizer
    {
      const pTurns = parseTranscript(TRANSCRIPT_PRESETS[0].transcriptKo).turns;
      const recheckSig = computeRecheckSignature(
        { "pilot-cond-1": "cf-pilot-1-gate" },
        { "row-1": "좌석과 마이크를 먼저 확인한다" },
      );
      if (!recheckSig || recheckSig.length !== 8) {
        throw new Error(`[S21/recheck-sig] invalid signature: ${recheckSig}`);
      }
      // Per-row signature isolation: changing Row 1 option invalidates Row 1 sig; changing Row 2 preserves Row 1 sig
      const row1SigA = computeRowRecheckSignature(
        "row-1",
        ["pilot-cond-1", "pilot-cond-2"],
        { "pilot-cond-1": "cf-pilot-1-gate", "pilot-cond-2": "cf-pilot-2-morning" },
        {},
      );
      const row1SigWithRow2Edit = computeRowRecheckSignature(
        "row-1",
        ["pilot-cond-1", "pilot-cond-2"],
        {
          "pilot-cond-1": "cf-pilot-1-gate",
          "pilot-cond-2": "cf-pilot-2-morning",
          "pilot-cond-3": "cf-pilot-3-map",
        },
        {},
      );
      const row1SigSwitched = computeRowRecheckSignature(
        "row-1",
        ["pilot-cond-1", "pilot-cond-2"],
        { "pilot-cond-1": "cf-pilot-1-quick", "pilot-cond-2": "cf-pilot-2-morning" },
        {},
      );
      if (
        !row1SigA ||
        row1SigA !== row1SigWithRow2Edit ||
        row1SigA === row1SigSwitched
      ) {
        throw new Error(
          `[S21/row-recheck-sig] isolation failed: A=${row1SigA}, row2=${row1SigWithRow2Edit}, switched=${row1SigSwitched}`,
        );
      }

      const recheckPkt = createBlindPinPacket({
        turns: pTurns,
        speaker: "지수",
        prediction: {
          ...s21EmptyPred,
          markedTurnIds: ["turn-2"],
          pinFeels: { "turn-2": "unresolved" },
        },
        packetPhase: "recheck",
        conditionalProbes: { "row-1": "gate", "row-2": "out-of-scope" },
        recheckProbes: { "row-1": "gate" },
        recheckSignature: recheckSig,
        rowRecheckSignatures: { "row-1": row1SigA },
      });
      const encoded = encodePacketCode(recheckPkt);
      if (encoded.includes("좌석이랑 마이크 확인 없이")) {
        throw new Error("[S21/recheck-packet] raw transcript leaked");
      }
      const decoded = decodeBlindPinPacket(encoded);
      if (
        !decoded.ok ||
        decoded.packet.speaker !== "지수" ||
        decoded.packet.packetPhase !== "recheck" ||
        decoded.packet.conditionalProbes?.["row-1"] !== "gate" ||
        decoded.packet.conditionalProbes?.["row-2"] !== "out-of-scope" ||
        decoded.packet.recheckProbes?.["row-1"] !== "gate" ||
        decoded.packet.recheckSignature !== recheckSig ||
        decoded.packet.rowRecheckSignatures?.["row-1"] !== row1SigA
      ) {
        throw new Error(
          `[S21/recheck-roundtrip] mismatch: ${JSON.stringify(decoded)}`,
        );
      }

      // Invalid stance & malformed signature stripped cleanly
      const dirtyDecoded = decodeBlindPinPacket(
        JSON.stringify({
          ...recheckPkt,
          conditionalProbes: { "row-1": "gate", "row-bad": "yolo" },
          recheckSignature: "bad sig !!",
          rowRecheckSignatures: { "row-1": row1SigA, "row-bad": "not valid!!" },
        }),
      );
      if (
        !dirtyDecoded.ok ||
        dirtyDecoded.packet.conditionalProbes?.["row-bad"] !== undefined ||
        dirtyDecoded.packet.recheckSignature !== undefined ||
        dirtyDecoded.packet.rowRecheckSignatures?.["row-bad"] !== undefined ||
        dirtyDecoded.packet.rowRecheckSignatures?.["row-1"] !== row1SigA
      ) {
        throw new Error("[S21/recheck-sanitize] failed to strip invalid fields");
      }

      // Legacy v1 packet without new fields stays completely free of new keys
      const legacyPkt = createBlindPinPacket({
        turns: pTurns,
        speaker: "태윤",
        prediction: s21EmptyPred,
      });
      if (
        "packetPhase" in legacyPkt ||
        "conditionalProbes" in legacyPkt ||
        "recheckProbes" in legacyPkt ||
        "recheckSignature" in legacyPkt ||
        "rowRecheckSignatures" in legacyPkt
      ) {
        throw new Error("[S21/legacy-packet] unexpected v20 field on legacy packet");
      }
    }

    // 6. Zero localStorage across modified engine/context files + meetingmirror:v6
    for (const relPath of [
      "src/lib/ledger.ts",
      "src/lib/continuity.ts",
      "src/lib/rashomon.ts",
      "src/context/MeetingMirrorProvider.tsx",
    ]) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf8");
      if (/\blocalStorage\b/.test(stripComments(content))) {
        throw new Error(`[S21/no-localStorage] found in ${relPath}`);
      }
      if (
        relPath.endsWith("MeetingMirrorProvider.tsx") &&
        !content.includes('"meetingmirror:v6"')
      ) {
        throw new Error("[S21/storage-v6] missing meetingmirror:v6 key");
      }
    }

    rows.push(
      `[PASS] S21 (v20-dot-map-conditional-probe-and-recheck) dot_maps=${dotMapChecks}/8 probes=${probeChecks}/24 tracks=${trackChecks}/24 compatibility=OK recheck_packet=OK no_localStorage=OK`,
    );
  }

  // S22: Ver.22.0 Split Mirror — Actual Minutes Audit, /api/probe Grounding, Strict Anti-Self-Grading,
  //      Draft-Bound Recheck Sigs, Personal Privacy & Disclosure Suppression, and Unobserved Week-2 Drift
  {
    const s22EmptyPred = {
      predictedDissentClosed: null,
      predictedQuietSpeaker: "",
      intendedStance: "",
      intendedNote: "",
      markedTurnIds: [],
      pinFeels: {},
      peekedTranscript: false,
    };
    const stripComments = (source) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/.*$/gm, "$1");

    const pilot = TRANSCRIPT_PRESETS[0];
    const pilotParsedKo = parseTranscript(pilot.transcriptKo);
    const pilotTopicsKo = extractNeutralTopics({
      presetId: pilot.id,
      parsedTranscript: pilotParsedKo,
      lang: "ko",
    });

    // (a) actualMinutes vs draft-extracted audit + grounded vs unmatched lines
    {
      const draftRows = buildDecisionLedger({
        presetId: pilot.id,
        topics: pilotTopicsKo,
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      if (!draftRows.every((r) => r.recordedSource === "draft-extracted")) {
        throw new Error(
          `[S22/a/draft-extracted] expected all rows draft-extracted, got ${draftRows.map((r) => r.recordedSource).join(",")}`,
        );
      }

      const customMinutesKo = [
        "- 사내 라운지로 행사 장소를 확정하고 초대 안내를 준비한다",
        "- 양자컴퓨터 우주선 엔진 예산을 다음 분기에 승인한다",
      ].join("\n");
      const parsedLines = parseActualMinutesLines(customMinutesKo);
      if (parsedLines.length !== 2) {
        throw new Error(
          `[S22/a/parse-lines] expected 2 parsed lines, got ${parsedLines.length}`,
        );
      }
      const actualRows = buildDecisionLedger({
        presetId: pilot.id,
        topics: pilotTopicsKo,
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        actualMinutes: customMinutesKo,
        revealComparison: true,
        lang: "ko",
      });
      const groundedRow = actualRows.find(
        (r) =>
          r.recordedSource === "actual-minutes" &&
          r.recordedAs.includes("사내 라운지"),
      );
      const unmatchedRow = actualRows.find(
        (r) =>
          r.recordedSource === "actual-minutes" &&
          r.recordedAs.includes("우주선 엔진"),
      );
      if (
        !groundedRow ||
        groundedRow.actualMinutesGrounded !== true ||
        !Array.isArray(groundedRow.actualMinutesMatchedTurnIds) ||
        groundedRow.actualMinutesMatchedTurnIds.length === 0
      ) {
        throw new Error(
          `[S22/a/grounded] expected grounded actual-minutes row with turnIds, got ${JSON.stringify(groundedRow)}`,
        );
      }
      if (
        !unmatchedRow ||
        unmatchedRow.actualMinutesGrounded !== false ||
        (unmatchedRow.actualMinutesMatchedTurnIds?.length ?? 0) !== 0
      ) {
        throw new Error(
          `[S22/a/unmatched] expected unmatched actual-minutes row marked actualMinutesGrounded=false, got ${JSON.stringify(unmatchedRow)}`,
        );
      }
    }

    // (b) POST /api/probe zero-key grounded fallback (KO & EN, with and without actualMinutes + 400 validation)
    {
      const emptyProbeRes = await fetch(`http://127.0.0.1:${PORT}/api/probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: "   ", lang: "ko" }),
      });
      if (emptyProbeRes.status !== 400) {
        throw new Error(
          `[S22/b/probe-400] expected 400 on empty transcript, got ${emptyProbeRes.status}`,
        );
      }

      const customTranscriptEn = [
        "[00:12] Maya: Let's ship the onboarding checklist on Friday.",
        "[00:25] Devon: Before we send it, should we verify the signup emails first?",
        "[00:34] Maya: Okay, sounds good—",
        "[00:36] Priya: Let's move on to the launch invite then.",
      ].join("\n");
      const customMinutesEn =
        "- Ship onboarding checklist on Friday right away.";

      for (const tc of [
        {
          label: "ko-draft",
          transcript: pilot.transcriptKo,
          actualMinutes: "",
          focusPerson: pilot.defaultFocusKo,
          lang: "ko",
          expectedSourceKind: "draft-extracted",
        },
        {
          label: "en-actual",
          transcript: customTranscriptEn,
          actualMinutes: customMinutesEn,
          focusPerson: "Maya",
          lang: "en",
          expectedSourceKind: "actual-minutes",
        },
      ]) {
        const res = await postJson("/api/probe", {
          transcript: tc.transcript,
          actualMinutes: tc.actualMinutes || undefined,
          focusPerson: tc.focusPerson,
          lang: tc.lang,
        });
        const expectedHash = computeProbeInputHash(
          tc.transcript,
          tc.actualMinutes,
          tc.lang,
        );
        const parsedTc = parseTranscript(tc.transcript);
        const turnsById = new Map(parsedTc.turns.map((t) => [t.id, t]));
        if (
          res.source !== "fallback" ||
          res.probeVersion !== PROBE_VERSION ||
          res.inputHash !== expectedHash ||
          !Array.isArray(res.rows) ||
          res.rows.length === 0
        ) {
          throw new Error(
            `[S22/b/${tc.label}] invalid /api/probe response: ${JSON.stringify(res)}`,
          );
        }
        const actualCount = res.rows.filter(
          (r) => r.sourceKind === "actual-minutes",
        ).length;
        if (tc.expectedSourceKind === "actual-minutes") {
          if (actualCount < 1) {
            throw new Error(
              `[S22/b/${tc.label}] expected at least one sourceKind=actual-minutes row, got 0`,
            );
          }
        } else {
          for (const r of res.rows) {
            if (r.sourceKind !== "draft-extracted") {
              throw new Error(
                `[S22/b/${tc.label}] expected sourceKind=draft-extracted, got ${r.sourceKind}`,
              );
            }
          }
        }
        for (const r of res.rows) {
          if (r.missedMomentTurnId) {
            const tr = turnsById.get(r.missedMomentTurnId);
            if (
              !tr ||
              tr.speaker.toLowerCase() !== tc.focusPerson.toLowerCase() ||
              tr.timestamp !== r.missedMomentTimestamp
            ) {
              throw new Error(
                `[S22/b/${tc.label}] ungrounded missedMomentTurnId=${r.missedMomentTurnId}`,
              );
            }
          }
          const texts = [
            r.topicTitle,
            r.missingCondition,
            r.probePrompt,
            r.proceedLabel,
            r.gateLabel,
            r.clarifyLabel,
            r.outOfScopeLabel,
            r.microHabitCue,
            r.microHabitPhrase,
          ];
          for (const txt of texts) {
            if (!txt || containsProbeTextLeak(txt)) {
              throw new Error(
                `[S22/b/${tc.label}] leaked or empty probe field: ${txt}`,
              );
            }
          }
        }
      }

      // Direct fallback helper sanity + 1-line actualMinutes MUST NOT duplicate across all 3 topics + no generic '논의 구간 1'
      const directFb = buildDynamicProbeFallback({
        transcript: customTranscriptEn,
        actualMinutes: customMinutesEn,
        focusPerson: "Maya",
        lang: "en",
      });
      if (directFb.source !== "fallback" || directFb.rows.length === 0) {
        throw new Error("[S22/b/direct-fallback] empty fallback");
      }
      const oneLineMinutesKo =
        "- 사내 라운지로 행사 장소를 확정하고 초대 안내를 준비한다";
      const multiTopicFb = buildDynamicProbeFallback({
        transcript: pilot.transcriptKo,
        actualMinutes: oneLineMinutesKo,
        focusPerson: pilot.defaultFocusKo,
        lang: "ko",
      });
      const actualCount = multiTopicFb.rows.filter(
        (r) => r.sourceKind === "actual-minutes",
      ).length;
      const draftCount = multiTopicFb.rows.filter(
        (r) => r.sourceKind === "draft-extracted",
      ).length;
      if (actualCount !== 1 || draftCount < 2) {
        throw new Error(
          `[S22/b/one-line-isolation] 1-line actualMinutes duplicated across topics: actual=${actualCount} draft=${draftCount}`,
        );
      }
      const customKoTx = [
        "[00:10] 민수: 서버 점검 전에 공지부터 올릴까요?",
        "[00:20] 지영: 점검 끝나고 올리는 게 안전해요.",
        "[00:30] 현우: 그럼 내일 오전에 다시 보죠.",
      ].join("\n");
      const customKoFb = buildDynamicProbeFallback({
        transcript: customKoTx,
        focusPerson: "민수",
        lang: "ko",
      });
      if (
        customKoFb.rows.some((r) => /논의\s*구간\s*\d+/.test(r.probePrompt))
      ) {
        throw new Error(
          `[S22/b/no-generic-topic] generic '논의 구간 1' leaked into probePrompt: ${JSON.stringify(customKoFb.rows)}`,
        );
      }
    }

    // (c) self-marked NEVER spoofs recheck-verified across buildRowVerificationState + buildTurnDotMap + buildTomorrowStoryboard
    {
      const baseRows = buildDecisionLedger({
        presetId: pilot.id,
        topics: pilotTopicsKo,
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      const selfMarkedRow = {
        ...baseRows[0],
        resolution: {
          status: "resolved",
          note: "marked done locally",
          updatedAt: new Date().toISOString(),
        },
      };
      const selfMarkedState = buildRowVerificationState({
        row: selfMarkedRow,
        evaluation: null,
        liveRedline: null,
        initialCompatibility: null,
        recheckCompatibility: null,
        hasRealPeers: false,
        lang: "ko",
      });
      if (
        selfMarkedState.stage !== "self-marked" ||
        selfMarkedState.teamRechecked !== false
      ) {
        throw new Error(
          `[S22/c/state] self-marked spoofed verification: ${JSON.stringify(selfMarkedState)}`,
        );
      }

      const selfMarkedDotMap = buildTurnDotMap({
        presetId: pilot.id,
        parsedTranscript: pilotParsedKo,
        topics: pilotTopicsKo,
        rows: [selfMarkedRow, ...baseRows.slice(1)],
        rowVerificationStates: { [selfMarkedRow.id]: selfMarkedState },
        lang: "ko",
      });
      if (selfMarkedDotMap.keptCount !== 7 || selfMarkedDotMap.droppedCount !== 5) {
        throw new Error(
          `[S22/c/dotmap] self-marked spoofed kept dots: ${JSON.stringify({
            kept: selfMarkedDotMap.keptCount,
            dropped: selfMarkedDotMap.droppedCount,
          })}`,
        );
      }

      const collisions = computeRowCollisions({
        presetId: pilot.id,
        rows: [selfMarkedRow],
        topics: pilotTopicsKo,
        topicActionChoices: {},
        peerPackets: [],
        parsedTranscript: pilotParsedKo,
        prediction: s22EmptyPred,
        mirrorMode: "solo",
        studyCondition: null,
        focusPerson: pilot.defaultFocusKo,
        analysis: null,
        rashomonPack: null,
        lang: "ko",
      });
      const audit0 = getRowExecutionAudit({
        presetId: pilot.id,
        row: selfMarkedRow,
        collision: collisions[0],
        turns: pilotParsedKo.turns,
        lang: "ko",
      });
      if (audit0.verdict === "repaired") {
        throw new Error(
          `[S22/c/audit] hand-closed row with uncovered gaps spoofed verdict=repaired: ${JSON.stringify(audit0)}`,
        );
      }
      const sbSelfMarked = buildTomorrowStoryboard({
        presetId: pilot.id,
        row: selfMarkedRow,
        audit: audit0,
        turns: pilotParsedKo.turns,
        lang: "ko",
      });
      if (
        sbSelfMarked.verificationStage !== "self-marked" ||
        sbSelfMarked.isHypothetical !== true
      ) {
        throw new Error(
          `[S22/c/storyboard] self-marked spoofed storyboard: ${JSON.stringify({
            stage: sbSelfMarked.verificationStage,
            hyp: sbSelfMarked.isHypothetical,
          })}`,
        );
      }

      // Only real observed compatible team recheck + modelAligned=true upgrades to recheck-verified
      const rowCfs = getRowCounterfactuals({
        presetId: pilot.id,
        parsedTranscript: pilotParsedKo,
        row: selfMarkedRow,
        lang: "ko",
      });
      const selectedAll = {};
      for (const cond of selfMarkedRow.openConditions) {
        const firstOpt = rowCfs.find((o) => o.conditionId === cond.id);
        if (firstOpt) selectedAll[cond.id] = firstOpt.id;
      }
      const evalRepaired = evaluateRowRepairState({
        row: selfMarkedRow,
        collision: collisions[0],
        selectedCounterfactuals: selectedAll,
        lang: "ko",
      });
      const compatObserved = evaluateExecutionCompatibility({
        rowId: selfMarkedRow.id,
        selfChoice: "gate",
        peerChoices: ["gate", "gate"],
        requiredStance: "gate",
        sourceHint: "observed-team",
        lang: "ko",
      });
      const verifiedState = buildRowVerificationState({
        row: selfMarkedRow,
        evaluation: evalRepaired,
        recheckCompatibility: compatObserved,
        hasRealPeers: true,
        lang: "ko",
      });
      const sbVerified = buildTomorrowStoryboard({
        presetId: pilot.id,
        row: selfMarkedRow,
        audit: audit0,
        evaluation: evalRepaired,
        turns: pilotParsedKo.turns,
        verificationState: verifiedState,
        lang: "ko",
      });
      if (
        verifiedState.stage !== "recheck-verified" ||
        verifiedState.teamRechecked !== true ||
        sbVerified.verificationStage !== "recheck-verified" ||
        sbVerified.isHypothetical !== false
      ) {
        throw new Error(
          `[S22/c/verified] observed team recheck failed to verify: state=${verifiedState.stage} sb=${sbVerified.verificationStage}`,
        );
      }

      // P0: hasInternalOrderConflict MUST block modelAligned and NEVER promote to recheck-verified
      const conflictedEval = {
        ...evalRepaired,
        hasInternalOrderConflict: true,
      };
      const conflictedState = buildRowVerificationState({
        row: { ...selfMarkedRow, resolution: { status: "needs-check", note: "", updatedAt: null } },
        evaluation: conflictedEval,
        recheckCompatibility: compatObserved,
        hasRealPeers: true,
        lang: "ko",
      });
      if (
        conflictedState.modelAligned !== false ||
        conflictedState.stage === "recheck-verified" ||
        conflictedState.teamRechecked !== false
      ) {
        throw new Error(
          `[S22/c/internal-conflict] hasInternalOrderConflict failed to block recheck-verified: ${JSON.stringify(conflictedState)}`,
        );
      }
    }

    // (d) draft-mismatch + deadlock-risk + preserved insufficient-data + inferRequiredStanceForRow
    {
      for (const lang of ["ko", "en"]) {
        const mismatchGate = evaluateExecutionCompatibility({
          rowId: "decision-1",
          selfChoice: "proceed",
          peerChoices: ["proceed"],
          requiredStance: "gate",
          sourceHint: "observed-team",
          lang,
        });
        const mismatchProceed = evaluateExecutionCompatibility({
          rowId: "decision-1",
          selfChoice: "gate",
          peerChoices: ["gate"],
          requiredStance: "proceed",
          sourceHint: "observed-team",
          lang,
        });
        const deadlock = evaluateExecutionCompatibility({
          rowId: "decision-1",
          selfChoice: "clarify",
          peerChoices: ["clarify"],
          requiredStance: "any",
          sourceHint: "observed-team",
          lang,
        });
        const insufficient = evaluateExecutionCompatibility({
          rowId: "decision-1",
          selfChoice: "gate",
          peerChoices: ["out-of-scope", "out-of-scope"],
          requiredStance: "gate",
          sourceHint: "observed-team",
          lang,
        });
        if (
          mismatchGate.status !== "draft-mismatch" ||
          mismatchProceed.status !== "draft-mismatch" ||
          deadlock.status !== "deadlock-risk" ||
          insufficient.status !== "insufficient-data"
        ) {
          throw new Error(
            `[S22/d/compat/${lang}] unexpected statuses: ${JSON.stringify({
              mismatchGate: mismatchGate.status,
              mismatchProceed: mismatchProceed.status,
              deadlock: deadlock.status,
              insufficient: insufficient.status,
            })}`,
          );
        }
        for (const r of [mismatchGate, mismatchProceed, deadlock, insufficient]) {
          const safety = validateRepairTextSafety(`${r.headline} ${r.detail}`, []);
          if (!safety.safe || containsProbeTextLeak(`${r.headline} ${r.detail}`)) {
            throw new Error(
              `[S22/d/safety/${lang}] leak in ${r.status}: ${r.headline} ${r.detail}`,
            );
          }
        }
      }

      const sampleRow = buildDecisionLedger({
        presetId: pilot.id,
        topics: pilotTopicsKo,
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      })[0];
      const reqGate = inferRequiredStanceForRow({
        row: sampleRow,
        customMinutesRewrites: {
          [sampleRow.id]: "좌석과 마이크를 먼저 확인한 뒤 초대 안내를 보낸다.",
        },
        presetId: pilot.id,
        lang: "ko",
      });
      const reqProceed = inferRequiredStanceForRow({
        row: sampleRow,
        customMinutesRewrites: {
          [sampleRow.id]: "초대 안내부터 바로 진행하고 나머지는 나중에 본다.",
        },
        presetId: pilot.id,
        lang: "ko",
      });
      const reqAny = inferRequiredStanceForRow({
        row: sampleRow,
        presetId: pilot.id,
        lang: "ko",
      });
      if (reqGate !== "gate" || reqProceed !== "proceed" || reqAny !== "any") {
        throw new Error(
          `[S22/d/infer] expected gate/proceed/any, got ${reqGate}/${reqProceed}/${reqAny}`,
        );
      }
    }

    // (e) Draft-bound recheckProbeDraftSigs invalidates stale answers + Provider v7 & zero localStorage
    {
      const txHashA = computeTranscriptHash(pilotParsedKo.turns);
      const minHashA = computeMinutesHash("- 사내 라운지로 확정");
      const minHashB = computeMinutesHash("- 외부 카페로 변경");
      const sigEdit1 = computeDraftBoundRowSignature({
        transcriptHash: txHashA,
        minutesHash: minHashA,
        rowId: "decision-1",
        conditionIds: ["pilot-cond-1", "pilot-cond-2"],
        selectedCounterfactuals: { "pilot-cond-1": "cf-1" },
        customMinutesRewrites: {},
      });
      const sigOtherRowEdit = computeDraftBoundRowSignature({
        transcriptHash: txHashA,
        minutesHash: minHashA,
        rowId: "decision-1",
        conditionIds: ["pilot-cond-1", "pilot-cond-2"],
        selectedCounterfactuals: {
          "pilot-cond-1": "cf-1",
          "pilot-cond-3": "cf-other",
        },
        customMinutesRewrites: {},
      });
      const sigChangedEdit = computeDraftBoundRowSignature({
        transcriptHash: txHashA,
        minutesHash: minHashA,
        rowId: "decision-1",
        conditionIds: ["pilot-cond-1", "pilot-cond-2"],
        selectedCounterfactuals: { "pilot-cond-1": "cf-2" },
        customMinutesRewrites: {},
      });
      const sigChangedMinutes = computeDraftBoundRowSignature({
        transcriptHash: txHashA,
        minutesHash: minHashB,
        rowId: "decision-1",
        conditionIds: ["pilot-cond-1", "pilot-cond-2"],
        selectedCounterfactuals: { "pilot-cond-1": "cf-1" },
        customMinutesRewrites: {},
      });
      if (
        !sigEdit1 ||
        sigEdit1 !== sigOtherRowEdit ||
        sigEdit1 === sigChangedEdit ||
        sigEdit1 === sigChangedMinutes
      ) {
        throw new Error(
          `[S22/e/draft-sig] signature binding/isolation failed: ${JSON.stringify({
            sigEdit1,
            sigOtherRowEdit,
            sigChangedEdit,
            sigChangedMinutes,
          })}`,
        );
      }

      const providerSrc = fs.readFileSync(
        path.join(REPO_ROOT, "src", "context", "MeetingMirrorProvider.tsx"),
        "utf8",
      );
      const personalSrc = fs.readFileSync(
        path.join(REPO_ROOT, "src", "lib", "personal.ts"),
        "utf8",
      );
      const probeRouteSrc = fs.readFileSync(
        path.join(REPO_ROOT, "src", "app", "api", "probe", "route.ts"),
        "utf8",
      );
      for (const [label, src] of [
        ["MeetingMirrorProvider.tsx", providerSrc],
        ["personal.ts", personalSrc],
        ["api/probe/route.ts", probeRouteSrc],
      ]) {
        if (/\blocalStorage\b/.test(stripComments(src))) {
          throw new Error(`[S22/e/no-localStorage] found in ${label}`);
        }
      }
      if (
        !providerSrc.includes('"meetingmirror:v7"') ||
        !providerSrc.includes("recheckProbeDraftSigs") ||
        !providerSrc.includes("roomExpectationsFrozenAt") ||
        !providerSrc.includes("preMirrorTopicActions") ||
        !providerSrc.includes("groupFramingExplicit") ||
        !providerSrc.includes("splitMirror") ||
        !providerSrc.includes("pkt.topicActions") ||
        providerSrc.includes("practicedHabitCount")
      ) {
        throw new Error(
          "[S22/e/provider-wiring] Ver.22 provider wiring or zero-practicedHabitCount invariant failed in MeetingMirrorProvider.tsx",
        );
      }
    }

    // (f) roomExpectations & personalHabits NEVER leak into mm-packet-v1 (encode or decode)
    {
      const pkt = createBlindPinPacket({
        turns: pilotParsedKo.turns,
        speaker: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        packetPhase: "recheck",
        conditionalProbes: { "decision-1": "gate" },
        recheckProbes: { "decision-1": "gate" },
        rowRecheckSignatures: { "decision-1": "abcd1234" },
      });
      const encoded = encodePacketCode(pkt);
      const decoded = decodeBlindPinPacket(encoded);
      if (
        !decoded.ok ||
        "roomExpectations" in pkt ||
        "personalHabits" in pkt ||
        "roomExpectations" in decoded.packet ||
        "personalHabits" in decoded.packet
      ) {
        throw new Error("[S22/f/packet-privacy] personal data leaked into packet");
      }
      // Injecting forbidden fields into raw JSON must be stripped by decodeBlindPinPacket
      const poisonedJson = JSON.stringify({
        ...pkt,
        roomExpectations: {
          "decision-1": { belief: "same", confidence: 90, timing: "before-mirror" },
        },
        personalHabits: {
          "decision-1": { rowId: "decision-1", phrase: "secret", savedIntention: true },
        },
      });
      const decodedPoisoned = decodeBlindPinPacket(poisonedJson);
      if (
        !decodedPoisoned.ok ||
        "roomExpectations" in decodedPoisoned.packet ||
        "personalHabits" in decodedPoisoned.packet
      ) {
        throw new Error(
          "[S22/f/packet-strip] decodeBlindPinPacket failed to strip private personal fields",
        );
      }
    }

    // (g) Small-group disclosure suppression (2-speaker & 1-peer) + focusPerson-only missedMoment + Step 2 action + Group Framing
    {
      const twoSpeakerTx = [
        "[00:10] 민수: 내일 바로 안내 메일 보낼까요?",
        "[00:15] 지영: 네.",
        "[00:22] 지영: 사실 좌석 확인이 먼저 필요해요.",
      ].join("\n");
      const parsed2 = parseTranscript(twoSpeakerTx);
      const topics2 = extractNeutralTopics({
        presetId: "custom",
        parsedTranscript: parsed2,
        lang: "ko",
      });
      const rows2 = buildDecisionLedger({
        presetId: "custom",
        topics: topics2,
        parsedTranscript: parsed2,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: "지영",
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      const row2Id = rows2[0].id;
      const cards2 = buildPersonalMirrorReport({
        presetId: "custom",
        parsedTranscript: parsed2,
        focusPerson: "지영",
        decisionLedger: rows2,
        conditionalProbes: { [row2Id]: "gate" },
        myTopicActionsByRow: {
          [row2Id]: { label: "좌석 먼저 확인하기", polarity: "gate" },
        },
        roomExpectations: {
          [row2Id]: { belief: "same", confidence: 90, timing: "before-mirror" },
        },
        rowCompatibilities: {
          [row2Id]: evaluateExecutionCompatibility({
            rowId: row2Id,
            selfChoice: "gate",
            peerChoices: ["proceed"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
        },
        peerStancesByRow: {
          [row2Id]: [{ speaker: "민수", stance: "proceed" }],
        },
        lang: "ko",
      });
      if (cards2[0].basis === "observed-team") {
        throw new Error(
          `[S22/g/2-speaker-suppression] 2-speaker meeting leaked observed-team basis`,
        );
      }
      if (cards2[0].myActionLabel !== "좌석 먼저 확인하기") {
        throw new Error(
          `[S22/g/step2-label] expected Step 2 action label, got ${cards2[0].myActionLabel}`,
        );
      }
      if (cards2[0].missedMoment) {
        const mmTurn = parsed2.turns.find(
          (t) => t.id === cards2[0].missedMoment.turnId,
        );
        if (!mmTurn || mmTurn.speaker !== "지영") {
          throw new Error(
            `[S22/g/focus-only-moment] missedMoment attributed wrong speaker: ${JSON.stringify(cards2[0].missedMoment)}`,
          );
        }
        if (
          /고개를\s*끄덕|quick\s+nod/i.test(
            cards2[0].missedMoment.speakerRoleNote,
          )
        ) {
          throw new Error(
            `[S22/g/no-nod] unsupported nod phrasing in speakerRoleNote: ${cards2[0].missedMoment.speakerRoleNote}`,
          );
        }
      }

      // 4-speaker meeting: 1 peer -> suppressed; >=2 peers -> observed-team, gate+clarify NOT split, proceed vs gate IS split
      const rowsPilot = buildDecisionLedger({
        presetId: pilot.id,
        topics: pilotTopicsKo,
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilot.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      });
      const r1 = rowsPilot[0].id;
      const r2 = rowsPilot[1].id;
      const r3 = rowsPilot[2].id;
      const cardsPilot = buildPersonalMirrorReport({
        presetId: pilot.id,
        parsedTranscript: pilotParsedKo,
        focusPerson: pilot.defaultFocusKo,
        decisionLedger: rowsPilot,
        conditionalProbes: {},
        myTopicActionsByRow: {
          [r1]: { label: "바로 초대 보내기", polarity: "proceed" },
          [r2]: { label: "길 안내 먼저 확인", polarity: "gate" },
          [r3]: { label: "인원 상한 먼저 확인", polarity: "gate" },
        },
        roomExpectations: {
          [r1]: { belief: "same", confidence: 90, timing: "before-mirror" },
          [r2]: { belief: "same", confidence: 75, timing: "before-mirror" },
          [r3]: { belief: "unsure", confidence: 90, timing: "before-mirror" },
        },
        rowCompatibilities: {
          [r1]: evaluateExecutionCompatibility({
            rowId: r1,
            selfChoice: "proceed",
            peerChoices: ["gate", "gate"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
          [r2]: evaluateExecutionCompatibility({
            rowId: r2,
            selfChoice: "gate",
            peerChoices: ["gate", "clarify"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
          [r3]: evaluateExecutionCompatibility({
            rowId: r3,
            selfChoice: "gate",
            peerChoices: ["proceed"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
        },
        peerStancesByRow: {
          [r1]: [
            { speaker: "지수", stance: "gate" },
            { speaker: "민준", stance: "gate" },
          ],
          [r2]: [
            { speaker: "지수", stance: "gate" },
            { speaker: "민준", stance: "clarify" },
          ],
          [r3]: [{ speaker: "지수", stance: "proceed" }],
        },
        lang: "ko",
      });
      if (
        cardsPilot[0].basis !== "observed-team" ||
        cardsPilot[0].outcome !== "blind-spot" ||
        cardsPilot[1].basis !== "observed-team" ||
        cardsPilot[1].teamState !== "aligned" ||
        cardsPilot[1].outcome !== "calibrated-match" ||
        cardsPilot[2].basis === "observed-team" ||
        cardsPilot[2].myExpectation?.confidence !== 50
      ) {
        throw new Error(
          `[S22/g/calibration] unexpected personal cards: ${JSON.stringify(
            cardsPilot.map((c) => ({
              rowId: c.rowId,
              basis: c.basis,
              teamState: c.teamState,
              outcome: c.outcome,
              conf: c.myExpectation?.confidence,
            })),
          )}`,
        );
      }

      // P0: defer vs proceed MUST NOT be calibrated-match; unsure own action -> unobservable; non-observed-team -> unobservable
      const cardsEdge = buildPersonalMirrorReport({
        presetId: pilot.id,
        parsedTranscript: pilotParsedKo,
        focusPerson: pilot.defaultFocusKo,
        decisionLedger: rowsPilot,
        conditionalProbes: {},
        myTopicActionsByRow: {
          [r1]: { label: "먼저 조율하기", polarity: "defer" },
          [r2]: { label: "잘 모르겠어요", polarity: "unsure" },
          [r3]: { label: "바로 진행", polarity: "proceed" },
        },
        roomExpectations: {
          [r1]: { belief: "same", confidence: 90, timing: "before-mirror" },
          [r2]: { belief: "same", confidence: 90, timing: "before-mirror" },
          [r3]: { belief: "same", confidence: 90, timing: "before-mirror" },
        },
        rowCompatibilities: {
          [r1]: evaluateExecutionCompatibility({
            rowId: r1,
            selfChoice: "clarify",
            peerChoices: ["proceed", "proceed"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
          [r2]: evaluateExecutionCompatibility({
            rowId: r2,
            selfChoice: null,
            peerChoices: ["gate", "gate"],
            sourceHint: "observed-team",
            lang: "ko",
          }),
          [r3]: evaluateExecutionCompatibility({
            rowId: r3,
            selfChoice: "proceed",
            peerChoices: ["gate", "gate"],
            sourceHint: "sample-simulation",
            lang: "ko",
          }),
        },
        peerStancesByRow: {
          [r1]: [
            { speaker: "지수", stance: "proceed" },
            { speaker: "민준", stance: "proceed" },
          ],
          [r2]: [
            { speaker: "지수", stance: "gate" },
            { speaker: "민준", stance: "gate" },
          ],
          [r3]: [],
        },
        lang: "ko",
      });
      if (
        cardsEdge[0].outcome !== "blind-spot" ||
        cardsEdge[1].outcome !== "unobservable" ||
        cardsEdge[2].basis !== "sample-simulation" ||
        cardsEdge[2].outcome !== "unobservable"
      ) {
        throw new Error(
          `[S22/g/defer-unsure-basis] expected blind-spot/unobservable/unobservable, got ${JSON.stringify(
            cardsEdge.map((c) => ({ rowId: c.rowId, basis: c.basis, outcome: c.outcome })),
          )}`,
        );
      }

      // Privacy & low-threat copy check across all Personal cards
      const peerNamesKo = ["지수", "민준", "현아"];
      for (const card of cardsPilot) {
        const joined = [
          card.recordedLine,
          card.teamSplitSummary,
          card.calibrationHeadline,
          card.calibrationDetail,
          card.missedMoment?.quote ?? "",
          card.missedMoment?.observation ?? "",
          card.microHabit.cue,
          card.microHabit.defaultPhrase,
          card.microHabit.whyItWorks,
        ].join(" ");
        if (
          containsProbeTextLeak(joined) ||
          /내\s*착각|착각\s*발견/.test(joined) ||
          peerNamesKo.some((n) => joined.includes(n))
        ) {
          throw new Error(
            `[S22/g/privacy-tone] leak in Personal card ${card.rowId}: ${joined}`,
          );
        }
      }

      // Group framing modes: artifact vs anon vs raw
      const compatSplit = evaluateExecutionCompatibility({
        rowId: r1,
        selfChoice: "proceed",
        peerChoices: ["gate", "clarify"],
        sourceHint: "observed-team",
        lang: "ko",
      });
      const peersForFraming = [
        { speaker: "지수", stance: "gate" },
        { speaker: "민준", stance: "clarify" },
      ];
      const fArtifact = buildGroupFramingView({
        mode: "artifact",
        row: rowsPilot[0],
        compatibility: compatSplit,
        peerStances: peersForFraming,
        myStance: "proceed",
        focusPerson: pilot.defaultFocusKo,
        lang: "ko",
      });
      const fAnon = buildGroupFramingView({
        mode: "anon",
        row: rowsPilot[0],
        compatibility: compatSplit,
        peerStances: peersForFraming,
        myStance: "proceed",
        focusPerson: pilot.defaultFocusKo,
        lang: "ko",
      });
      const fRaw = buildGroupFramingView({
        mode: "raw",
        row: rowsPilot[0],
        compatibility: compatSplit,
        peerStances: peersForFraming,
        myStance: "proceed",
        focusPerson: pilot.defaultFocusKo,
        lang: "ko",
      });
      const anonText = `${fAnon.headline} ${fAnon.body} ${(fAnon.entries ?? []).map((e) => `${e.label} ${e.stanceLabel}`).join(" ")}`;
      if (
        fArtifact.entries !== undefined ||
        containsProbeTextLeak(`${fArtifact.headline} ${fArtifact.body}`) ||
        !fAnon.entries ||
        containsProbeTextLeak(anonText) ||
        peerNamesKo.some((n) => anonText.includes(n)) ||
        !fRaw.entries ||
        !fRaw.entries.some((e) => e.label === "지수")
      ) {
        throw new Error(
          `[S22/g/framing] group framing contract violation: ${JSON.stringify({ fArtifact, fAnon, fRaw })}`,
        );
      }
    }

    // (h) Week-2 drift unobserved classification (both zero-mention AND outcome-less casual mention) & denominator exclusion
    {
      const prevRowsDrift = [
        {
          id: "decision-1",
          topicId: "topic-1",
          order: 1,
          topicTitle: "Launch checks",
          displayTitle: "Launch checks",
          timestampRange: "00:10",
          linkedMomentId: null,
          linkedHotspotId: null,
          recordedAs: "Run launch checks",
          recordedSource: "draft-extracted",
          myMemoryFeel: "unset",
          myPinSummary: { pinnedCount: 0, dominantFeel: null },
          myNextStepLabel: "",
          openConditions: [
            {
              id: "c-held",
              label: "Venue sound check",
              why: "check",
              evidenceTurnIds: ["turn-1"],
              timestamps: ["00:10"],
            },
            {
              id: "c-casual",
              label: "Parking directions",
              why: "check",
              evidenceTurnIds: ["turn-2"],
              timestamps: ["00:20"],
            },
            {
              id: "c-silent",
              label: "Catering budget",
              why: "check",
              evidenceTurnIds: ["turn-3"],
              timestamps: ["00:30"],
            },
          ],
          teamSignal: "solo",
          assumptionGap: "unknown",
          myStance: "unset",
          myCounterReason: "",
          ledgerStatus: "needs-check",
          resolution: { status: "needs-check", note: "", updatedAt: null },
        },
      ];
      const week2UnobsTx = [
        "[00:15] Alex: The venue sound check is finished and confirmed ready.",
        "[00:45] Sam: By the way, someone asked about parking directions earlier.",
      ].join("\n");
      const driftReport = analyzeNextMeetingDrift({
        presetId: "custom",
        prevRows: prevRowsDrift,
        selectedCounterfactuals: { "c-held": "cf-1", "c-casual": "cf-2" },
        customMinutesRewrites: {},
        nextTranscript: week2UnobsTx,
        isDemoWeek2: false,
        lang: "en",
      });
      const heldItem = driftReport.items.find((i) => i.conditionId === "c-held");
      const casualItem = driftReport.items.find((i) => i.conditionId === "c-casual");
      const silentItem = driftReport.items.find((i) => i.conditionId === "c-silent");
      if (
        heldItem?.status !== "held" ||
        casualItem?.status !== "unobserved" ||
        silentItem?.status !== "unobserved" ||
        driftReport.unobservedCount !== 2 ||
        driftReport.observableCount !== 1 ||
        driftReport.slippedCount !== 0
      ) {
        throw new Error(
          `[S22/h/unobserved] unexpected drift classification: ${JSON.stringify(driftReport)}`,
        );
      }

      const contRec = buildCurrentContinuityRecord({
        id: "s22-unobserved-denom",
        presetId: "custom",
        title: "Unobserved Denominator Check",
        rows: prevRowsDrift,
        turns: [],
        selectedCounterfactuals: { "c-held": "cf-1", "c-casual": "cf-2" },
        customMinutesRewrites: {},
        realityChecks: {},
        nextMeetingDrift: driftReport,
        lang: "en",
      });
      // Only c-held is observable (repaired); c-casual (repaired, unobserved) and c-silent (unrepaired, unobserved) MUST be excluded from denominator!
      if (
        contRec.repairedTrackedCount !== 1 ||
        contRec.repairedHeldOrPreventedCount !== 1 ||
        contRec.unrepairedTrackedCount !== 0 ||
        contRec.driftUnobservedCount !== 2
      ) {
        throw new Error(
          `[S22/h/denominator] unobserved leaked into tracked denominator: ${JSON.stringify(contRec)}`,
        );
      }
    }

    // (i) Conflicting counterfactual choices MUST keep Tomorrow Storyboard split/open (never false 'repaired'!)
    {
      const pilotPreset = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      for (const lang of ["ko", "en"]) {
        const rawTx = lang === "ko" ? pilotPreset.transcriptKo : pilotPreset.transcriptEn;
        const parsed = parseTranscript(rawTx);
        const focus = lang === "ko" ? pilotPreset.defaultFocusKo : pilotPreset.defaultFocusEn;
        const analysis = await postJson("/api/analyze", {
          transcript: rawTx,
          focusPerson: focus,
          meetingGoal: lang === "ko" ? pilotPreset.meetingGoalKo : pilotPreset.meetingGoalEn,
          lang,
        });
        const rashomon = getRashomonPack("pilot-direction", parsed.turns, analysis, lang);
        const topics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: parsed,
          lang,
        });
        const ledger = buildDecisionLedger({
          presetId: "pilot-direction",
          topics,
          parsedTranscript: parsed,
          analysis,
          rashomonPack: rashomon,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const row1 = ledger[0];
        const collisionsConflict = computeRowCollisions({
          presetId: "pilot-direction",
          rows: [row1],
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis,
          rashomonPack: rashomon,
          lang,
        });
        const auditConflict = getRowExecutionAudit({
          presetId: "pilot-direction",
          row: row1,
          collision: collisionsConflict[0],
          turns: parsed.turns,
          lang,
        });
        const conflicting = {
          "pilot-cond-1": "cf-pilot-1-precheck",
          "pilot-cond-2": "cf-pilot-2-micro",
        };
        const evalConflict = evaluateRowRepairState({
          row: row1,
          collision: collisionsConflict[0],
          selectedCounterfactuals: conflicting,
          lang,
        });
        const vConflict = buildRowVerificationState({
          row: row1,
          evaluation: evalConflict,
          lang,
        });
        const sbConflict = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: row1,
          audit: auditConflict,
          turns: parsed.turns,
          evaluation: evalConflict,
          verificationState: vConflict,
          lang,
        });
        if (
          !evalConflict.hasInternalOrderConflict ||
          vConflict.stage !== "open" ||
          sbConflict.mode !== "split" ||
          sbConflict.verificationStage !== "open" ||
          sbConflict.track.dependencyLink.direction !== "backward"
        ) {
          throw new Error(
            `[S22/i/conflict-storyboard/${lang}] conflicting choices leaked repaired storyboard: mode=${sbConflict.mode}, stage=${sbConflict.verificationStage}, dir=${sbConflict.track.dependencyLink.direction}`,
          );
        }
      }
    }

    // (j) Ver.26.0 Scannable Display Metadata: verbChip, gate-vs-parallel timelines, partial coverage, shortPair, shortTeamStateLabel & quoteHighlight
    {
      for (const preset of TRANSCRIPT_PRESETS) {
        for (const lang of ["ko", "en"]) {
          const rawTx = lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
          const parsed = parseTranscript(rawTx);
          const focus = lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn;
          const speakers = parsed.speakers.map((s) => s.name);
          const topics = extractNeutralTopics({
            presetId: preset.id,
            parsedTranscript: parsed,
            lang,
          });
          const ledger = buildDecisionLedger({
            presetId: preset.id,
            topics,
            parsedTranscript: parsed,
            analysis: null,
            rashomonPack: null,
            mirrorMode: "solo",
            focusPerson: focus,
            prediction: s22EmptyPred,
            topicFeels: {},
            nextActionPlan: "unset",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            revealComparison: true,
            lang,
          });
          const collisions = computeRowCollisions({
            presetId: preset.id,
            rows: ledger,
            topics,
            topicActionChoices: {},
            peerPackets: [],
            parsedTranscript: parsed,
            prediction: s22EmptyPred,
            mirrorMode: "solo",
            studyCondition: null,
            focusPerson: focus,
            analysis: null,
            rashomonPack: null,
            lang,
          });

          // 1. Preset shortPair & verbChip checks (4 presets x 3 topics x 2 langs)
          for (let idx = 0; idx < ledger.length; idx += 1) {
            const row = ledger[idx];
            const col = collisions[idx];
            const spec = getTopicExecutionSpec({
              presetId: preset.id,
              parsedTranscript: parsed,
              topic: topics[idx],
              lang,
            });
            for (const opt of spec.actionOptions) {
              const pair = getTopicActionShortPair(opt, lang);
              if (
                !opt.shortPair ||
                opt.shortPair.length !== 2 ||
                !opt.shortPair[0].trim() ||
                !opt.shortPair[1].trim() ||
                pair[0] !== opt.shortPair[0] ||
                pair[1] !== opt.shortPair[1]
              ) {
                throw new Error(
                  `[S22/j/shortPair] invalid shortPair for ${preset.id}/${row.topicId}/${opt.id}/${lang}`,
                );
              }
            }

            const auditSplit = getRowExecutionAudit({
              presetId: preset.id,
              row,
              collision: col,
              turns: parsed.turns,
              lang,
            });
            const sbSplit = buildTomorrowStoryboard({
              presetId: preset.id,
              row,
              audit: auditSplit,
              turns: parsed.turns,
              protectSpeakerNames: false,
              lang,
            });
            const sbSplitProt = buildTomorrowStoryboard({
              presetId: preset.id,
              row,
              audit: auditSplit,
              turns: parsed.turns,
              protectSpeakerNames: true,
              lang,
            });

            const allGateSel = {};
            for (const cond of row.openConditions) {
              const gateOpt = col.counterfactuals.find(
                (cf) => cf.conditionId === cond.id && cf.posture === "gate",
              );
              if (gateOpt) allGateSel[cond.id] = gateOpt.id;
            }
            const evalGate = evaluateRowRepairState({
              row,
              collision: col,
              selectedCounterfactuals: allGateSel,
              lang,
            });
            const auditGate = getRowExecutionAudit({
              presetId: preset.id,
              row,
              collision: col,
              turns: parsed.turns,
              selectedCounterfactuals: allGateSel,
              lang,
            });
            const sbGateProt = buildTomorrowStoryboard({
              presetId: preset.id,
              row,
              audit: auditGate,
              evaluation: evalGate,
              turns: parsed.turns,
              protectSpeakerNames: true,
              lang,
            });

            for (const sb of [sbSplit, sbSplitProt, sbGateProt]) {
              for (const beat of sb.beats) {
                if (!beat.verbChip || !beat.verbChip.trim() || beat.verbChip.length > 34) {
                  throw new Error(
                    `[S22/j/verbChip] invalid verbChip in ${preset.id}/${row.topicId}/${lang}: "${beat.verbChip}"`,
                  );
                }
              }
            }
            const protVerbText = [
              ...sbSplitProt.beats.map((b) => b.verbChip ?? ""),
              ...sbGateProt.beats.map((b) => b.verbChip ?? ""),
            ].join(" ");
            if (!validateRepairTextSafety(protVerbText, speakers).safe) {
              throw new Error(
                `[S22/j/verbChip-privacy] speaker/safety leak in ${preset.id}/${row.topicId}/${lang}: ${protVerbText}`,
              );
            }
          }
        }
      }

      // 2 & 3. Gate vs Parallel differentiation + Partial coverage (1 of 2 open) on pilot-direction topic-1
      const pilotPreset = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      for (const lang of ["ko", "en"]) {
        const rawTx = lang === "ko" ? pilotPreset.transcriptKo : pilotPreset.transcriptEn;
        const parsed = parseTranscript(rawTx);
        const focus = lang === "ko" ? pilotPreset.defaultFocusKo : pilotPreset.defaultFocusEn;
        const topics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: parsed,
          lang,
        });
        const ledger = buildDecisionLedger({
          presetId: "pilot-direction",
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const row1 = ledger[0];
        const col1 = computeRowCollisions({
          presetId: "pilot-direction",
          rows: [row1],
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: null,
          lang,
        })[0];

        const gateSel = {
          "pilot-cond-1": "cf-pilot-1-precheck",
          "pilot-cond-2": "cf-pilot-2-halfday",
        };
        const parallelSel = {
          "pilot-cond-1": "cf-pilot-1-parallel",
          "pilot-cond-2": "cf-pilot-2-micro",
        };
        const partialSel = {
          "pilot-cond-1": "cf-pilot-1-precheck",
        };

        const evalGate = evaluateRowRepairState({
          row: row1,
          collision: col1,
          selectedCounterfactuals: gateSel,
          lang,
        });
        const evalParallel = evaluateRowRepairState({
          row: row1,
          collision: col1,
          selectedCounterfactuals: parallelSel,
          lang,
        });
        const evalPartial = evaluateRowRepairState({
          row: row1,
          collision: col1,
          selectedCounterfactuals: partialSel,
          lang,
        });

        const sbGate = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: row1,
          audit: getRowExecutionAudit({
            presetId: "pilot-direction",
            row: row1,
            collision: col1,
            turns: parsed.turns,
            selectedCounterfactuals: gateSel,
            lang,
          }),
          evaluation: evalGate,
          turns: parsed.turns,
          lang,
        });
        const sbParallel = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: row1,
          audit: getRowExecutionAudit({
            presetId: "pilot-direction",
            row: row1,
            collision: col1,
            turns: parsed.turns,
            selectedCounterfactuals: parallelSel,
            lang,
          }),
          evaluation: evalParallel,
          turns: parsed.turns,
          lang,
        });
        const sbPartial = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: row1,
          audit: getRowExecutionAudit({
            presetId: "pilot-direction",
            row: row1,
            collision: col1,
            turns: parsed.turns,
            selectedCounterfactuals: partialSel,
            lang,
          }),
          evaluation: evalPartial,
          turns: parsed.turns,
          lang,
        });

        if (
          sbGate.mode !== "repaired" ||
          sbGate.verificationStage !== "model-aligned" ||
          sbParallel.mode !== "repaired" ||
          sbParallel.verificationStage !== "model-aligned" ||
          sbGate.summaryLine === sbParallel.summaryLine ||
          sbGate.beats[0].verbChip === sbParallel.beats[0].verbChip ||
          sbGate.coveredOpenCount !== 2 ||
          sbGate.totalOpenCount !== 2 ||
          sbParallel.coveredOpenCount !== 2 ||
          sbParallel.totalOpenCount !== 2
        ) {
          throw new Error(
            `[S22/j/posture/${lang}] gate vs parallel timeline did not differentiate cleanly`,
          );
        }

        if (
          sbPartial.mode !== "split" ||
          sbPartial.coveredOpenCount !== 1 ||
          sbPartial.totalOpenCount !== 2 ||
          sbPartial.hasOrderConflict !== false
        ) {
          throw new Error(
            `[S22/j/partial/${lang}] 1-of-2 open coverage failed: mode=${sbPartial.mode} covered=${sbPartial.coveredOpenCount}/${sbPartial.totalOpenCount}`,
          );
        }

        // 4. PersonalCalibrationCard shortTeamStateLabel + quoteHighlight verbatim verification
        const cardsSample = buildPersonalMirrorReport({
          presetId: "pilot-direction",
          parsedTranscript: parsed,
          focusPerson: focus,
          decisionLedger: ledger,
          conditionalProbes: {},
          roomExpectations: {
            [row1.id]: { belief: "same", confidence: 90, timing: "before-mirror" },
          },
          rowCompatibilities: {
            [row1.id]: evaluateExecutionCompatibility({
              rowId: row1.id,
              selfChoice: "proceed",
              peerChoices: ["gate", "gate"],
              sourceHint: "sample-simulation",
              lang,
            }),
          },
          lang,
        });
        const card0 = cardsSample[0];
        if (
          !card0.shortTeamStateLabel ||
          card0.shortTeamStateLabel.length > 24 ||
          /예시|sample|실제 팀/i.test(card0.shortTeamStateLabel)
        ) {
          throw new Error(
            `[S22/j/shortTeamStateLabel/${lang}] invalid label: "${card0.shortTeamStateLabel}"`,
          );
        }
        if (card0.quoteHighlight) {
          if (!card0.missedMoment || !card0.missedMoment.quote.includes(card0.quoteHighlight)) {
            throw new Error(
              `[S22/j/quoteHighlight/${lang}] quoteHighlight not verbatim substring of missedMoment.quote`,
            );
          }
        }
      }

      // Custom fallback helper sanity
      const customPair = getTopicActionShortPair(
        {
          id: "c-arrow",
          label: "Custom",
          trackVisual: { firstStep: "재고 확인 → 공지 발송" },
          impliedFeel: "conditional",
          impliedPlan: "check-first",
          polarity: "gate",
        },
        "ko",
      );
      if (customPair[0].length === 0 || customPair[1].length === 0) {
        throw new Error("[S22/j/shortPair-fallback] empty fallback pair");
      }
      const chipFallback = toConciseVerbChip("회의록대로 사내 라운지 초대 메일을 바로 발송함", "ko");
      if (!chipFallback || chipFallback.length > 34) {
        throw new Error(`[S22/j/toConciseVerbChip] invalid fallback: "${chipFallback}"`);
      }
      const trig = extractQuoteTriggerPhrase(
        "Wait, last time we sent invites before checking chairs and mics and it was chaos.",
        "Checking seats and microphones before sending invites",
        "en",
      );
      if (
        !trig ||
        !"Wait, last time we sent invites before checking chairs and mics and it was chaos.".includes(trig)
      ) {
        throw new Error(`[S22/j/extractQuoteTriggerPhrase] failed verbatim check: "${trig}"`);
      }
    }

    // (k) Ver.26.0 Engine Honesty Audit Regressions (P0.2, P0.3, P1.1, P1.2, P1.3, P1.4, P1.6, P2.3)
    {
      // [P0.2] Exhaustive KO vs EN parity across every preset x every counterfactual option combination x every probe stance pair
      const allProbeStances = ["proceed", "gate", "clarify", "out-of-scope"];
      let parityChecks = 0;
      for (const preset of TRANSCRIPT_PRESETS) {
        const parsedKo = parseTranscript(preset.transcriptKo);
        const parsedEn = parseTranscript(preset.transcriptEn);
        const topicsKo = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsedKo,
          lang: "ko",
        });
        const topicsEn = extractNeutralTopics({
          presetId: preset.id,
          parsedTranscript: parsedEn,
          lang: "en",
        });
        const ledgerKo = buildDecisionLedger({
          presetId: preset.id,
          topics: topicsKo,
          parsedTranscript: parsedKo,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: preset.defaultFocusKo,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "ko",
        });
        const ledgerEn = buildDecisionLedger({
          presetId: preset.id,
          topics: topicsEn,
          parsedTranscript: parsedEn,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: preset.defaultFocusEn,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang: "en",
        });
        const colsKo = computeRowCollisions({
          presetId: preset.id,
          rows: ledgerKo,
          topics: topicsKo,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedKo,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: preset.defaultFocusKo,
          analysis: null,
          rashomonPack: null,
          lang: "ko",
        });
        const colsEn = computeRowCollisions({
          presetId: preset.id,
          rows: ledgerEn,
          topics: topicsEn,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedEn,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: preset.defaultFocusEn,
          analysis: null,
          rashomonPack: null,
          lang: "en",
        });

        for (let rIdx = 0; rIdx < ledgerKo.length; rIdx += 1) {
          const rowKo = ledgerKo[rIdx];
          const rowEn = ledgerEn[rIdx];
          const colKo = colsKo[rIdx];
          const colEn = colsEn[rIdx];

          // Build all combinations of counterfactual selections for this row (null + each option per condition)
          let combos = [{}];
          for (const cond of rowKo.openConditions) {
            const opts = colKo.counterfactuals.filter((cf) => cf.conditionId === cond.id);
            const nextCombos = [];
            for (const base of combos) {
              nextCombos.push({ ...base });
              for (const opt of opts) {
                nextCombos.push({ ...base, [cond.id]: opt.id });
              }
            }
            combos = nextCombos;
          }

          for (const sel of combos) {
            const reqKo = inferRequiredStanceForRow({
              row: rowKo,
              selectedCounterfactuals: sel,
              presetId: preset.id,
              lang: "ko",
            });
            const reqEn = inferRequiredStanceForRow({
              row: rowEn,
              selectedCounterfactuals: sel,
              presetId: preset.id,
              lang: "en",
            });
            if (reqKo !== reqEn) {
              throw new Error(
                `[S22/k/P0.2-req-parity] ${preset.id}/${rowKo.id} sel=${JSON.stringify(sel)} ko=${reqKo} != en=${reqEn}`,
              );
            }
            const evalKo = evaluateRowRepairState({
              row: rowKo,
              collision: colKo,
              selectedCounterfactuals: sel,
              lang: "ko",
            });
            const evalEn = evaluateRowRepairState({
              row: rowEn,
              collision: colEn,
              selectedCounterfactuals: sel,
              lang: "en",
            });

            for (const s1 of allProbeStances) {
              for (const s2 of allProbeStances) {
                const cKo = evaluateExecutionCompatibility({
                  rowId: rowKo.id,
                  selfChoice: s1,
                  peerChoices: [s2],
                  requiredStance: reqKo,
                  sourceHint: "observed-team",
                  lang: "ko",
                });
                const cEn = evaluateExecutionCompatibility({
                  rowId: rowEn.id,
                  selfChoice: s1,
                  peerChoices: [s2],
                  requiredStance: reqEn,
                  sourceHint: "observed-team",
                  lang: "en",
                });
                const vKo = buildRowVerificationState({
                  row: rowKo,
                  evaluation: evalKo,
                  recheckCompatibility: cKo,
                  hasRealPeers: true,
                  lang: "ko",
                });
                const vEn = buildRowVerificationState({
                  row: rowEn,
                  evaluation: evalEn,
                  recheckCompatibility: cEn,
                  hasRealPeers: true,
                  lang: "en",
                });
                if (cKo.status !== cEn.status || vKo.stage !== vEn.stage) {
                  throw new Error(
                    `[S22/k/P0.2-compat-parity] ${preset.id}/${rowKo.id} sel=${JSON.stringify(sel)} stances=${s1}+${s2} ko=(${cKo.status},${vKo.stage}) != en=(${cEn.status},${vEn.stage})`,
                  );
                }
                parityChecks += 1;
              }
            }
          }
        }
      }
      if (parityChecks < 500) {
        throw new Error(`[S22/k/P0.2] expected exhaustive parity checks, got ${parityChecks}`);
      }

      // Spotlight P0.2: pilot-direction decision 1 with cf-pilot-1-parallel + cf-pilot-2-micro & 2x proceed -> draft-mismatch (NEVER recheck-verified!)
      const pilotP = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      for (const lang of ["ko", "en"]) {
        const parsed = parseTranscript(lang === "ko" ? pilotP.transcriptKo : pilotP.transcriptEn);
        const focus = lang === "ko" ? pilotP.defaultFocusKo : pilotP.defaultFocusEn;
        const topics = extractNeutralTopics({
          presetId: "pilot-direction",
          parsedTranscript: parsed,
          lang,
        });
        const ledger = buildDecisionLedger({
          presetId: "pilot-direction",
          topics,
          parsedTranscript: parsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focus,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const cols = computeRowCollisions({
          presetId: "pilot-direction",
          rows: ledger,
          topics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsed,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focus,
          analysis: null,
          rashomonPack: null,
          lang,
        });

        const parallelSel = {
          "pilot-cond-1": "cf-pilot-1-parallel",
          "pilot-cond-2": "cf-pilot-2-micro",
        };
        const req1 = inferRequiredStanceForRow({
          row: ledger[0],
          selectedCounterfactuals: parallelSel,
          presetId: "pilot-direction",
          lang,
        });
        const compat2Proceed = evaluateExecutionCompatibility({
          rowId: ledger[0].id,
          selfChoice: "proceed",
          peerChoices: ["proceed"],
          requiredStance: req1,
          sourceHint: "observed-team",
          lang,
        });
        const evalPar = evaluateRowRepairState({
          row: ledger[0],
          collision: cols[0],
          selectedCounterfactuals: parallelSel,
          lang,
        });
        const vPar = buildRowVerificationState({
          row: ledger[0],
          evaluation: evalPar,
          recheckCompatibility: compat2Proceed,
          hasRealPeers: true,
          lang,
        });
        if (
          req1 !== "gate" ||
          compat2Proceed.status !== "draft-mismatch" ||
          vPar.stage !== "model-aligned"
        ) {
          throw new Error(
            `[S22/k/P0.2-pilot1-parallel/${lang}] expected gate/draft-mismatch/model-aligned, got ${req1}/${compat2Proceed.status}/${vPar.stage}`,
          );
        }

        // gate + clarify on a proceed-required draft MUST be draft-mismatch (0 affirmative proceed matches!)
        const reqProceedDraft = inferRequiredStanceForRow({
          row: ledger[1],
          selectedCounterfactuals: { "pilot-cond-3": "cf-pilot-3-phase2" },
          presetId: "pilot-direction",
          lang,
        });
        const gateClarifyOnProceed = evaluateExecutionCompatibility({
          rowId: ledger[1].id,
          selfChoice: "gate",
          peerChoices: ["clarify"],
          requiredStance: reqProceedDraft,
          sourceHint: "observed-team",
          lang,
        });
        const proceedOnProceed = evaluateExecutionCompatibility({
          rowId: ledger[1].id,
          selfChoice: "proceed",
          peerChoices: ["proceed"],
          requiredStance: reqProceedDraft,
          sourceHint: "observed-team",
          lang,
        });
        if (
          reqProceedDraft !== "proceed" ||
          gateClarifyOnProceed.status !== "draft-mismatch" ||
          proceedOnProceed.status !== "compatible"
        ) {
          throw new Error(
            `[S22/k/P0.2-gate-clarify-on-proceed/${lang}] got req=${reqProceedDraft} gc=${gateClarifyOnProceed.status} pp=${proceedOnProceed.status}`,
          );
        }

        // [P1.1] Negated/contradictory free-text rewrites MUST NEVER produce repaired or model-aligned
        const negDraft =
          lang === "ko"
            ? "바로 발송한다. 내일 오전 좌석과 마이크 확인은 하지 않는다."
            : "Send immediately. Do not check the chairs or microphones tomorrow morning.";
        const negRedline = evaluateLiveMinutesRewrite({
          presetId: "pilot-direction",
          row: ledger[0],
          draftText: negDraft,
          lang,
        });
        const negAudit = getRowExecutionAudit({
          presetId: "pilot-direction",
          row: ledger[0],
          collision: cols[0],
          turns: parsed.turns,
          customMinutesRewrites: { [ledger[0].id]: negDraft },
          lang,
        });
        const negVerif = buildRowVerificationState({
          row: ledger[0],
          evaluation: null,
          liveRedline: negRedline,
          lang,
        });
        const negSb = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: ledger[0],
          audit: negAudit,
          customRewrite: negDraft,
          liveRedline: negRedline,
          turns: parsed.turns,
          verificationState: negVerif,
          lang,
        });
        if (
          negRedline.hasAnyClosed ||
          negRedline.allClosed ||
          !negRedline.hasContradiction ||
          negAudit.verdict === "repaired" ||
          negVerif.stage !== "open" ||
          negSb.mode !== "split" ||
          negSb.verificationStage !== "open"
        ) {
          throw new Error(
            `[S22/k/P1.1-negated/${lang}] negated rewrite falsely closed: redline=${JSON.stringify(negRedline)} verdict=${negAudit.verdict} stage=${negVerif.stage} sb=${negSb.mode}`,
          );
        }

        // [P1.1b] Gate cards selected + "Send immediately." rewrite MUST NOT let stale activePatches override failed rewrite
        const bothGates = {
          "pilot-cond-1": "cf-pilot-1-precheck",
          "pilot-cond-2": "cf-pilot-2-halfday",
        };
        const bareProceedDraft =
          lang === "ko" ? "초대 메일을 바로 발송한다." : "Send immediately.";
        const evalBothGates = evaluateRowRepairState({
          row: ledger[0],
          collision: cols[0],
          selectedCounterfactuals: bothGates,
          lang,
        });
        const bareRedline = evaluateLiveMinutesRewrite({
          presetId: "pilot-direction",
          row: ledger[0],
          draftText: bareProceedDraft,
          lang,
        });
        const bareAudit = getRowExecutionAudit({
          presetId: "pilot-direction",
          row: ledger[0],
          collision: cols[0],
          turns: parsed.turns,
          selectedCounterfactuals: bothGates,
          customMinutesRewrites: { [ledger[0].id]: bareProceedDraft },
          lang,
        });
        const bareVerif = buildRowVerificationState({
          row: ledger[0],
          evaluation: evalBothGates,
          liveRedline: bareRedline,
          lang,
        });
        const bareSb = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: ledger[0],
          audit: bareAudit,
          evaluation: evalBothGates,
          customRewrite: bareProceedDraft,
          liveRedline: bareRedline,
          turns: parsed.turns,
          verificationState: bareVerif,
          lang,
        });
        if (
          bareRedline.hasAnyClosed ||
          bareAudit.verdict === "repaired" ||
          bareVerif.stage !== "open" ||
          bareSb.mode !== "split" ||
          bareSb.coveredOpenCount !== 0
        ) {
          throw new Error(
            `[S22/k/P1.1-rewrite-over-cards/${lang}] stale patches overrode failed rewrite: verdict=${bareAudit.verdict} stage=${bareVerif.stage} sb=${bareSb.mode} covered=${bareSb.coveredOpenCount}`,
          );
        }

        // [P1.2] getRowExecutionAudit MUST NOT return "repaired" on conflicting gate+parallel or partial 1/2
        const mixedConflictSel = {
          "pilot-cond-1": "cf-pilot-1-precheck",
          "pilot-cond-2": "cf-pilot-2-micro",
        };
        const auditMixed = getRowExecutionAudit({
          presetId: "pilot-direction",
          row: ledger[0],
          collision: cols[0],
          turns: parsed.turns,
          selectedCounterfactuals: mixedConflictSel,
          lang,
        });
        const auditPartial = getRowExecutionAudit({
          presetId: "pilot-direction",
          row: ledger[0],
          collision: cols[0],
          turns: parsed.turns,
          selectedCounterfactuals: { "pilot-cond-1": "cf-pilot-1-precheck" },
          lang,
        });
        if (auditMixed.verdict === "repaired" || auditPartial.verdict === "repaired") {
          throw new Error(
            `[S22/k/P1.2-audit-conflict/${lang}] mixed=${auditMixed.verdict} partial=${auditPartial.verdict}`,
          );
        }

        // [P1.3] Conflict + manual resolved mark MUST stay stage === "open" (never "self-marked")
        const resolvedRow = {
          ...ledger[0],
          resolution: {
            status: "resolved",
            note: "manual",
            updatedAt: "2026-12-29T00:00:00.000Z",
          },
        };
        const evalMixed = evaluateRowRepairState({
          row: resolvedRow,
          collision: cols[0],
          selectedCounterfactuals: mixedConflictSel,
          lang,
        });
        const vConflictResolved = buildRowVerificationState({
          row: resolvedRow,
          evaluation: evalMixed,
          lang,
        });
        const sbConflictResolved = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: resolvedRow,
          audit: auditMixed,
          evaluation: evalMixed,
          turns: parsed.turns,
          verificationState: vConflictResolved,
          lang,
        });
        if (
          !evalMixed.hasInternalOrderConflict ||
          vConflictResolved.stage !== "open" ||
          vConflictResolved.modelAligned !== false ||
          resolvedRow.resolution.status !== "resolved" ||
          sbConflictResolved.mode !== "split" ||
          sbConflictResolved.verificationStage !== "open"
        ) {
          throw new Error(
            `[S22/k/P1.3-conflict-over-resolved/${lang}] conflict concealed by resolved mark: stage=${vConflictResolved.stage} sb=${sbConflictResolved.mode}`,
          );
        }

        // [P1.4] pilot-direction topic-3 cf-pilot-5-async (5m chat) vs cf-pilot-5-walk (10m walk-through)
        const chatSel = {
          "pilot-cond-4": "cf-pilot-4-screen",
          "pilot-cond-5": "cf-pilot-5-async",
        };
        const walkSel = {
          "pilot-cond-4": "cf-pilot-4-audit",
          "pilot-cond-5": "cf-pilot-5-walk",
        };
        const evalChat = evaluateRowRepairState({
          row: ledger[2],
          collision: cols[2],
          selectedCounterfactuals: chatSel,
          lang,
        });
        const evalWalk = evaluateRowRepairState({
          row: ledger[2],
          collision: cols[2],
          selectedCounterfactuals: walkSel,
          lang,
        });
        const sbChat = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: ledger[2],
          audit: getRowExecutionAudit({
            presetId: "pilot-direction",
            row: ledger[2],
            collision: cols[2],
            turns: parsed.turns,
            selectedCounterfactuals: chatSel,
            lang,
          }),
          evaluation: evalChat,
          turns: parsed.turns,
          lang,
        });
        const sbWalk = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: ledger[2],
          audit: getRowExecutionAudit({
            presetId: "pilot-direction",
            row: ledger[2],
            collision: cols[2],
            turns: parsed.turns,
            selectedCounterfactuals: walkSel,
            lang,
          }),
          evaluation: evalWalk,
          turns: parsed.turns,
          lang,
        });
        const chatBlob = `${sbChat.summaryLine} ${sbChat.beats.map((b) => `${b.action} ${b.verbChip}`).join(" ")}`;
        const walkBlob = `${sbWalk.summaryLine} ${sbWalk.beats.map((b) => `${b.action} ${b.verbChip}`).join(" ")}`;
        const chatMatches =
          lang === "ko"
            ? chatBlob.includes("5분 채팅") && !chatBlob.includes("10분")
            : /5-?min/i.test(chatBlob) && /chat/i.test(chatBlob) && !/10-?min/i.test(chatBlob);
        const walkMatches =
          lang === "ko" ? walkBlob.includes("10분") : /10-?min/i.test(walkBlob);
        if (
          sbChat.mode !== "repaired" ||
          sbWalk.mode !== "repaired" ||
          !chatMatches ||
          !walkMatches
        ) {
          throw new Error(
            `[S22/k/P1.4-pilot3-beats/${lang}] beat binding mismatch: chat="${chatBlob}" walk="${walkBlob}"`,
          );
        }
      }

      // Verify all 24 QUICK_REWRITES still satisfy 100% with zero false negation triggers
      for (const preset of TRANSCRIPT_PRESETS) {
        for (const lang of ["ko", "en"]) {
          const parsed = parseTranscript(
            lang === "ko" ? preset.transcriptKo : preset.transcriptEn,
          );
          const topics = extractNeutralTopics({
            presetId: preset.id,
            parsedTranscript: parsed,
            lang,
          });
          const ledger = buildDecisionLedger({
            presetId: preset.id,
            topics,
            parsedTranscript: parsed,
            analysis: null,
            rashomonPack: null,
            mirrorMode: "solo",
            focusPerson: lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
            prediction: s22EmptyPred,
            topicFeels: {},
            nextActionPlan: "unset",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            revealComparison: true,
            lang,
          });
          for (const row of ledger) {
            const qr = getSuggestedQuickRewrite({ presetId: preset.id, row, lang });
            const res = evaluateLiveMinutesRewrite({
              presetId: preset.id,
              row,
              draftText: qr,
              lang,
            });
            if (!res.allClosed || res.hasContradiction) {
              throw new Error(
                `[S22/k/P1.1-quick-rewrite-false-pos] ${preset.id}/${row.id}/${lang}: ${JSON.stringify(res)}`,
              );
            }
          }
        }
      }

      // [P1.6] Custom 0-open-condition aligned transcript MUST produce calm aligned timeline (mode === "repaired", forward)
      for (const lang of ["ko", "en"]) {
        const alignedTx =
          lang === "ko"
            ? [
                "[00:10] 민수: 이번 주 금요일 오전 10시에 새 웹사이트를 오픈하기로 하죠.",
                "[00:25] 지영: 네, 금요일 오전 10시 오픈 일정으로 모든 준비가 끝났습니다.",
                "[00:40] 현우: 저도 동의합니다. 금요일 오전 10시에 바로 오픈하겠습니다.",
              ].join("\n")
            : [
                "[00:10] Alex: Let's launch the new website this Friday at 10 AM.",
                "[00:25] Sam: Agreed, everything is tested and ready for Friday at 10 AM.",
                "[00:40] Jordan: Sounds great, we are all aligned on launching Friday at 10 AM.",
              ].join("\n");
        const parsedAl = parseTranscript(alignedTx);
        const focusAl = lang === "ko" ? "민수" : "Alex";
        const topicsAl = extractNeutralTopics({
          presetId: "custom",
          parsedTranscript: parsedAl,
          lang,
        });
        const ledgerAl = buildDecisionLedger({
          presetId: "custom",
          topics: topicsAl,
          parsedTranscript: parsedAl,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: focusAl,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const zeroRow = { ...ledgerAl[0], openConditions: [] };
        const colsAl = computeRowCollisions({
          presetId: "custom",
          rows: [zeroRow],
          topics: topicsAl,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: parsedAl,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: focusAl,
          analysis: null,
          rashomonPack: null,
          lang,
        });
        const auditAl = getRowExecutionAudit({
          presetId: "custom",
          row: zeroRow,
          collision: colsAl[0],
          turns: parsedAl.turns,
          topics: topicsAl,
          focusPerson: focusAl,
          lang,
        });
        const verifAl = buildRowVerificationState({
          row: zeroRow,
          lang,
        });
        const sbAl = buildTomorrowStoryboard({
          presetId: "custom",
          row: zeroRow,
          audit: auditAl,
          turns: parsedAl.turns,
          verificationState: verifAl,
          lang,
        });
        const alBlob = `${sbAl.summaryLine} ${sbAl.beats.map((b) => b.action).join(" ")}`;
        if (
          auditAl.verdict !== "executable" ||
          verifAl.stage !== "model-aligned" ||
          sbAl.mode !== "repaired" ||
          sbAl.track.dependencyLink.direction !== "forward" ||
          /open check details|세부 확인 기준/i.test(alBlob)
        ) {
          throw new Error(
            `[S22/k/P1.6-zero-open/${lang}] fabricated collision on 0-open aligned row: verdict=${auditAl.verdict} stage=${verifAl.stage} mode=${sbAl.mode} dir=${sbAl.track.dependencyLink.direction}`,
          );
        }
        // Contested 0-open row MUST still stay split
        const contestedZeroRow = { ...zeroRow, ledgerStatus: "contested" };
        const sbContested = buildTomorrowStoryboard({
          presetId: "custom",
          row: contestedZeroRow,
          audit: auditAl,
          turns: parsedAl.turns,
          lang,
        });
        if (sbContested.mode !== "split") {
          throw new Error(
            `[S22/k/P1.6-contested/${lang}] contested row should stay split, got ${sbContested.mode}`,
          );
        }
      }

      // [P0.3 & P2.3] Recheck packet isolation & Q1->Q2 clearing invariants in MeetingMirrorProvider.tsx
      const providerSrc26 = fs.readFileSync(
        path.join(REPO_ROOT, "src", "context", "MeetingMirrorProvider.tsx"),
        "utf8",
      );
      if (
        !providerSrc26.includes('error: "recheck-phase-packet"') ||
        !providerSrc26.includes('pkt.packetPhase !== "recheck"') ||
        !providerSrc26.includes("isChangingChoice")
      ) {
        throw new Error(
          "[S22/k/P0.3-P2.3] Missing recheck packet isolation or Q1->Q2 clearing guard in MeetingMirrorProvider.tsx",
        );
      }
      // Verify recheck packets created without topicActions/conditionalProbes never leak into calibration
      const recheckOnlyPkt1 = createBlindPinPacket({
        turns: pilotParsedKo.turns,
        speaker: "지수",
        prediction: s22EmptyPred,
        packetPhase: "recheck",
        recheckProbes: { "decision-1": "gate" },
        rowRecheckSignatures: { "decision-1": "sig1" },
      });
      const recheckOnlyPkt2 = createBlindPinPacket({
        turns: pilotParsedKo.turns,
        speaker: "민준",
        prediction: s22EmptyPred,
        packetPhase: "recheck",
        recheckProbes: { "decision-1": "gate" },
        rowRecheckSignatures: { "decision-1": "sig1" },
      });
      const dec1 = decodeBlindPinPacket(encodePacketCode(recheckOnlyPkt1));
      const dec2 = decodeBlindPinPacket(encodePacketCode(recheckOnlyPkt2));
      if (
        !dec1.ok ||
        !dec2.ok ||
        dec1.packet.topicActions !== undefined ||
        dec1.packet.conditionalProbes !== undefined ||
        dec2.packet.topicActions !== undefined ||
        dec2.packet.conditionalProbes !== undefined
      ) {
        throw new Error(
          "[S22/k/P0.3-recheck-payload] recheck packet carried pre-edit topicActions or conditionalProbes",
        );
      }
      // Filtering packetPhase !== "recheck" leaves 0 initial peers -> buildPersonalMirrorReport MUST NOT report observed-team
      const filteredInitial = [dec1.packet, dec2.packet].filter(
        (p) => p.packetPhase !== "recheck",
      );
      if (filteredInitial.length !== 0) {
        throw new Error("[S22/k/P0.3-filter] recheck packet survived initial filter");
      }
      if (!providerSrc26.includes("preMirrorConditionalProbes")) {
        throw new Error("[S22/k/P0.3-freeze] Missing preMirrorConditionalProbes snapshot freeze in MeetingMirrorProvider.tsx");
      }

      // [P0.2-reverify] Sequential free-text ("Check X, then send Y") -> gate (2 proceed = draft-mismatch); unclassified free-text -> unverifiable (never emerald)
      const pilotPreset = TRANSCRIPT_PRESETS.find((p) => p.id === "pilot-direction");
      const pilotParsedEn = parseTranscript(pilotPreset.transcriptEn);
      const pilotRow1En = buildDecisionLedger({
        presetId: "pilot-direction",
        topics: extractNeutralTopics({ presetId: "pilot-direction", parsedTranscript: pilotParsedEn, lang: "en" }),
        parsedTranscript: pilotParsedEn,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilotPreset.defaultFocusEn,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "en",
      })[0];
      const seqRewrite = "Check chairs and microphones tomorrow morning, then send the invites.";
      const seqReq = inferRequiredStanceForRow({
        row: pilotRow1En,
        customMinutesRewrites: { [pilotRow1En.id]: seqRewrite },
        presetId: "pilot-direction",
        lang: "en",
      });
      const seqCompat = evaluateExecutionCompatibility({
        rowId: pilotRow1En.id,
        selfChoice: "proceed",
        peerChoices: ["proceed"],
        requiredStance: seqReq,
        sourceHint: "observed-team",
        lang: "en",
      });
      if (seqReq !== "gate" || seqCompat.status !== "draft-mismatch") {
        throw new Error(`[S22/k/P0.2-sequential] Expected gate + draft-mismatch, got req=${seqReq} status=${seqCompat.status}`);
      }
      const unclassReq = inferRequiredStanceForRow({
        row: pilotRow1En,
        customMinutesRewrites: { [pilotRow1En.id]: "Coordinate chairs, microphones, and tomorrow morning logistics." },
        presetId: "pilot-direction",
        lang: "en",
      });
      const unclassCompat = evaluateExecutionCompatibility({
        rowId: pilotRow1En.id,
        selfChoice: "proceed",
        peerChoices: ["proceed"],
        requiredStance: unclassReq,
        sourceHint: "observed-team",
        lang: "en",
      });
      if (unclassReq !== "unverifiable" || unclassCompat.status === "compatible") {
        throw new Error(`[S22/k/P0.2-unclassified] Expected unverifiable + non-compatible, got req=${unclassReq} status=${unclassCompat.status}`);
      }

      // [P1.1-reverify] After-execution check fails (EN & KO), while unrelated negation ("Do not change the venue.") preserves valid checks
      const pilotRow1Ko = buildDecisionLedger({
        presetId: "pilot-direction",
        topics: extractNeutralTopics({ presetId: "pilot-direction", parsedTranscript: pilotParsedKo, lang: "ko" }),
        parsedTranscript: pilotParsedKo,
        analysis: null,
        rashomonPack: null,
        mirrorMode: "solo",
        focusPerson: pilotPreset.defaultFocusKo,
        prediction: s22EmptyPred,
        topicFeels: {},
        nextActionPlan: "unset",
        nextActionNote: "",
        reflections: {},
        decisionResolutions: {},
        revealComparison: true,
        lang: "ko",
      })[0];
      const afterExecEn = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1En,
        draftText: "Send immediately. Check chairs and microphones tomorrow morning after sending the invitations.",
        lang: "en",
      });
      const afterExecKo = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1Ko,
        draftText: "초대 메일은 바로 보내고, 발송 후에 좌석과 마이크를 내일 오전 두 시간 확인한다.",
        lang: "ko",
      });
      const afterExecKoOriginal = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1Ko,
        draftText: "바로 발송하고 내일 오전 두 시간 동안 좌석과 마이크를 점검합니다.",
        lang: "ko",
      });
      const afterExecKoOriginalVerif = buildRowVerificationState({
        row: pilotRow1Ko,
        liveRedline: afterExecKoOriginal,
        recheckCompatibility: evaluateExecutionCompatibility({
          rowId: pilotRow1Ko.id,
          selfChoice: "proceed",
          peerChoices: ["proceed"],
          requiredStance: inferRequiredStanceForRow({
            row: pilotRow1Ko,
            customMinutesRewrites: { [pilotRow1Ko.id]: "바로 발송하고 내일 오전 두 시간 동안 좌석과 마이크를 점검합니다." },
            presetId: "pilot-direction",
            lang: "ko",
          }),
          sourceHint: "observed-team",
          lang: "ko",
        }),
        lang: "ko",
      });
      const afterExecEnDirect = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1En,
        draftText: "Send immediately and check chairs and microphones tomorrow morning.",
        lang: "en",
      });
      const afterExecEnWithNp = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1En,
        draftText: "Send invites immediately and check chairs and microphones tomorrow morning.",
        lang: "en",
      });
      const afterExecKoWithNp = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1Ko,
        draftText: "바로 초대장을 발송하고 내일 오전 두 시간 동안 좌석과 마이크를 점검합니다.",
        lang: "ko",
      });
      const unrelatedNegEn = evaluateLiveMinutesRewrite({
        presetId: "pilot-direction",
        row: pilotRow1En,
        draftText: "Check chairs and microphones tomorrow morning before sending. Do not change the venue.",
        lang: "en",
      });
      if (
        !afterExecEn.hasContradiction ||
        afterExecEn.allClosed ||
        !afterExecEnDirect.hasContradiction ||
        afterExecEnDirect.allClosed ||
        !afterExecEnWithNp.hasContradiction ||
        afterExecEnWithNp.allClosed ||
        !afterExecKo.hasContradiction ||
        afterExecKo.allClosed ||
        !afterExecKoOriginal.hasContradiction ||
        afterExecKoOriginal.allClosed ||
        !afterExecKoWithNp.hasContradiction ||
        afterExecKoWithNp.allClosed ||
        afterExecKoOriginalVerif.stage !== "open" ||
        unrelatedNegEn.hasContradiction ||
        !unrelatedNegEn.allClosed
      ) {
        throw new Error(
          `[S22/k/P1.1-temporal-scope] afterEn=${afterExecEn.hasContradiction}/${afterExecEn.allClosed} afterEnDirect=${afterExecEnDirect.hasContradiction}/${afterExecEnDirect.allClosed} afterEnNp=${afterExecEnWithNp.hasContradiction}/${afterExecEnWithNp.allClosed} afterKo=${afterExecKo.hasContradiction}/${afterExecKo.allClosed} afterKoOrig=${afterExecKoOriginal.hasContradiction}/${afterExecKoOriginal.allClosed}/${afterExecKoOriginalVerif.stage} afterKoNp=${afterExecKoWithNp.hasContradiction}/${afterExecKoWithNp.allClosed} unrelated=${unrelatedNegEn.hasContradiction}/${unrelatedNegEn.allClosed}`,
        );
      }

      // [P1.1-Path2-supersede] Active custom rewrite supersedes stale selectedCounterfactuals across patch, follow-up, dotMap, verification & storyboard
      {
        const staleGateCfs = { "pilot-cond-1": "cf-pilot-1-precheck", "pilot-cond-2": "cf-pilot-2-halfday" };
        const staleConflictCfs = { "pilot-cond-1": "cf-pilot-1-precheck", "pilot-cond-2": "cf-pilot-2-micro" };
        const sendOnlyRewrites = { [pilotRow1En.id]: "Send immediately." };
        const pilotBriefEn = buildMeetingBrief({
          presetId: "pilot-direction",
          parsedTranscript: pilotParsedEn,
          lang: "en",
        });
        const patchSuperseded = buildMinutesPatch({
          rows: [pilotRow1En],
          brief: pilotBriefEn,
          selectedCounterfactuals: staleGateCfs,
          customMinutesRewrites: sendOnlyRewrites,
          lang: "en",
        });
        const row1Block = patchSuperseded.blocks.find((b) => b.rowId === pilotRow1En.id);
        if (!row1Block || row1Block.addedConditions.length !== 1 || !row1Block.addedConditions[0].startsWith("Edited:")) {
          throw new Error(`[S22/k/P1.1-patch-supersede] Expected only 1 Edited line, got ${JSON.stringify(row1Block?.addedConditions)}`);
        }
        const pilotTopicsEn = extractNeutralTopics({ presetId: "pilot-direction", parsedTranscript: pilotParsedEn, lang: "en" });
        const dotSuperseded = buildTurnDotMap({
          presetId: "pilot-direction",
          parsedTranscript: pilotParsedEn,
          topics: pilotTopicsEn,
          rows: [pilotRow1En],
          selectedCounterfactuals: staleGateCfs,
          customMinutesRewrites: sendOnlyRewrites,
          lang: "en",
        });
        const waitingDots = dotSuperseded.groups[0]?.dots.filter((d) => d.state === "waiting").length ?? -1;
        if (waitingDots !== 0) {
          throw new Error(`[S22/k/P1.1-dotmap-supersede] Expected 0 waiting dots under 'Send immediately.', got ${waitingDots}`);
        }
        // Valid sample rewrite over stale conflicting cards MUST succeed (model-aligned + repaired)
        const sampleRewriteEn = getSuggestedQuickRewrite({ presetId: "pilot-direction", row: pilotRow1En, lang: "en" });
        const sampleRedlineEn = evaluateLiveMinutesRewrite({
          presetId: "pilot-direction",
          row: pilotRow1En,
          draftText: sampleRewriteEn,
          lang: "en",
        });
        const pilotCol1En = computeRowCollisions({
          presetId: "pilot-direction",
          rows: [pilotRow1En],
          topics: pilotTopicsEn,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: pilotParsedEn,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: pilotPreset.defaultFocusEn,
          analysis: null,
          rashomonPack: null,
          lang: "en",
        })[0];
        const conflictEvalStale = evaluateRowRepairState({
          row: pilotRow1En,
          collision: pilotCol1En,
          selectedCounterfactuals: staleConflictCfs,
          lang: "en",
        });
        const validOverConflictVerif = buildRowVerificationState({
          row: pilotRow1En,
          evaluation: conflictEvalStale,
          liveRedline: sampleRedlineEn,
          lang: "en",
        });
        const validOverConflictSb = buildTomorrowStoryboard({
          presetId: "pilot-direction",
          row: pilotRow1En,
          collision: pilotCol1En,
          evaluation: conflictEvalStale,
          customRewrite: sampleRewriteEn,
          liveRedline: sampleRedlineEn,
          turns: pilotParsedEn.turns,
          verificationState: validOverConflictVerif,
          lang: "en",
        });
        if (validOverConflictVerif.stage !== "model-aligned" || validOverConflictSb.mode !== "repaired") {
          throw new Error(`[S22/k/P1.1-conflict-supersede] Expected model-aligned + repaired, got stage=${validOverConflictVerif.stage} mode=${validOverConflictSb.mode}`);
        }
      }

      // [P1.4-reverify] cf-critique-2-ab must be unverifiable in both KO & EN (never false emerald on 2 proceed answers)
      for (const lang of ["ko", "en"]) {
        const critiquePreset = TRANSCRIPT_PRESETS.find((p) => p.id === "design-critique");
        const cParsed = parseTranscript(lang === "ko" ? critiquePreset.transcriptKo : critiquePreset.transcriptEn);
        const cRow2 = buildDecisionLedger({
          presetId: "design-critique",
          topics: extractNeutralTopics({ presetId: "design-critique", parsedTranscript: cParsed, lang }),
          parsedTranscript: cParsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: lang === "ko" ? critiquePreset.defaultFocusKo : critiquePreset.defaultFocusEn,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        })[1];
        const abReq = inferRequiredStanceForRow({
          row: cRow2,
          selectedCounterfactuals: { "critique-cond-2": "cf-critique-2-ab" },
          presetId: "design-critique",
          lang,
        });
        const abCompat = evaluateExecutionCompatibility({
          rowId: cRow2.id,
          selfChoice: "proceed",
          peerChoices: ["proceed"],
          requiredStance: abReq,
          sourceHint: "observed-team",
          lang,
        });
        if (abReq !== "unverifiable" || abCompat.status === "compatible") {
          throw new Error(`[S22/k/P1.4-critique-ab/${lang}] Expected unverifiable + non-compatible, got req=${abReq} status=${abCompat.status}`);
        }
      }
    }

    // (l) Ver.27 Engine Honesty: notes-only inspection, unadopted-proposal origins, attached questions, and unowned-prerequisite deadlock guard
    {
      // 1. Notes-only ledger: flags ambiguous lines with zero hallucination, does NOT falsely flag clear explicit lines
      const notesKo = buildNotesOnlyDecisionLedger({
        actualMinutes: [
          "- 초대 안내를 바로 준비한다",
          "- 수요일 오후 2시까지 민수가 QA 체크리스트를 완료한 뒤 배포한다",
        ].join("\n"),
        lang: "ko",
      });
      if (notesKo.length !== 2) {
        throw new Error(`[S22/l/notes-ko-len] expected 2 rows, got ${notesKo.length}`);
      }
      const [ambigKo, clearKo] = notesKo;
      const ambigKoText = [
        ambigKo.openConditions[0]?.label ?? "",
        ambigKo.openConditions[0]?.why ?? "",
        ambigKo.twoWayReading?.readingA ?? "",
        ambigKo.twoWayReading?.readingB ?? "",
        ambigKo.defaultCheckQuestion ?? "",
      ].join(" ");
      if (
        ambigKo.inputOrigin !== "notes-only" ||
        ambigKo.openConditions.length !== 1 ||
        ambigKo.openConditions[0].timestamps.length !== 0 ||
        ambigKo.openConditions[0].evidenceTurnIds.length !== 0 ||
        ambigKo.openConditions[0].origin !== "wording-ambiguity" ||
        !ambigKo.twoWayReading?.readingA ||
        !ambigKo.twoWayReading?.readingB ||
        !ambigKo.defaultCheckQuestion ||
        /(?:마이크|주차|태윤|지수|\b09:\d\d\b)/.test(ambigKoText)
      ) {
        throw new Error(
          `[S22/l/notes-ko-ambig] invalid ambiguous notes-only row: ${JSON.stringify(ambigKo)}`,
        );
      }
      if (
        clearKo.inputOrigin !== "notes-only" ||
        clearKo.openConditions.length !== 0 ||
        clearKo.ledgerStatus !== "aligned"
      ) {
        throw new Error(
          `[S22/l/notes-ko-clear] false positive on clear KO line: ${JSON.stringify(clearKo)}`,
        );
      }

      const notesEn = buildNotesOnlyDecisionLedger({
        actualMinutes: [
          "- Send event invites right away",
          "- By Wednesday 2 PM, Minsu finishes the QA checklist before deploying",
          "- Mina will send the follow-up email by 3 pm Friday",
          "- Alex will send the report no later than Friday at 2 pm",
        ].join("\n"),
        lang: "en",
      });
      if (notesEn.length !== 4) {
        throw new Error(`[S22/l/notes-en-len] expected 4 rows, got ${notesEn.length}`);
      }
      const [ambigEn, clearEn, clearFollowUpEn, clearNoLaterEn] = notesEn;
      if (
        ambigEn.inputOrigin !== "notes-only" ||
        ambigEn.openConditions.length !== 1 ||
        ambigEn.openConditions[0].timestamps.length !== 0 ||
        ambigEn.openConditions[0].evidenceTurnIds.length !== 0 ||
        ambigEn.openConditions[0].origin !== "wording-ambiguity" ||
        !ambigEn.twoWayReading?.readingA ||
        !ambigEn.twoWayReading?.readingB ||
        !ambigEn.defaultCheckQuestion ||
        clearEn.inputOrigin !== "notes-only" ||
        clearEn.openConditions.length !== 0 ||
        clearEn.ledgerStatus !== "aligned" ||
        clearFollowUpEn.openConditions.length !== 0 ||
        clearFollowUpEn.ledgerStatus !== "aligned" ||
        clearNoLaterEn.openConditions.length !== 0 ||
        clearNoLaterEn.ledgerStatus !== "aligned"
      ) {
        throw new Error(
          `[S22/l/notes-en] unexpected EN notes-only result: ${JSON.stringify({ ambigEn, clearEn, clearFollowUpEn, clearNoLaterEn })}`,
        );
      }

      // [P1-02] KO concrete next-week deadline + honest fallback prompt for non-timed clear notes ("Budget approved")
      const nextWeekConcreteKo = buildNotesOnlyDecisionLedger({
        actualMinutes: "- 민수가 다음 주 월요일 오전 9시에 보고서를 보낸다.",
        lang: "ko",
      });
      if (
        nextWeekConcreteKo.length !== 1 ||
        nextWeekConcreteKo[0].openConditions.length !== 0 ||
        nextWeekConcreteKo[0].ledgerStatus !== "aligned"
      ) {
        throw new Error(
          `[S22/l/P1-02-next-week-ko] false positive on concrete next-week deadline: ${JSON.stringify(nextWeekConcreteKo)}`,
        );
      }
      const budgetProbeEn = buildDynamicProbeFallback({
        transcript: "",
        actualMinutes: "- Budget approved",
        lang: "en",
      });
      const budgetProbeKo = buildDynamicProbeFallback({
        transcript: "",
        actualMinutes: "- 예산 승인됨",
        lang: "ko",
      });
      if (
        !budgetProbeEn.rows[0] ||
        /specifies timing and order/i.test(budgetProbeEn.rows[0].probePrompt) ||
        !budgetProbeKo.rows[0] ||
        /기한과 순서가 적혀/.test(budgetProbeKo.rows[0].probePrompt)
      ) {
        throw new Error(
          `[S22/l/P1-02-honest-clear-probe] fabricated timing/order certainty: en=${budgetProbeEn.rows[0]?.probePrompt} ko=${budgetProbeKo.rows[0]?.probePrompt}`,
        );
      }

      // [P1-01] Combined transcript + actualMinutes preserves EVERY pasted line in original order (fewer=1, equal=3, more=4)
      {
        const pilotParsedEn = parseTranscript(pilot.transcriptEn);
        const pilotTopicsEn = extractNeutralTopics({
          presetId: pilot.id,
          parsedTranscript: pilotParsedEn,
          lang: "en",
        });
        const runCombined = (minutesText) =>
          buildDecisionLedger({
            presetId: pilot.id,
            topics: pilotTopicsEn,
            parsedTranscript: pilotParsedEn,
            analysis: null,
            rashomonPack: null,
            mirrorMode: "solo",
            focusPerson: pilot.defaultFocusEn,
            prediction: s22EmptyPred,
            topicFeels: {},
            nextActionPlan: "unset",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            actualMinutes: minutesText,
            revealComparison: true,
            lang: "en",
          });

        const rowsFewer = runCombined("- Hold the event in the office lounge and send invites.");
        const rowsEqual = runCombined([
          "- Hold the event in the office lounge and send invites.",
          "- Keep the office lounge instead of the outside cafe.",
          "- Send guests straight to the demo booths.",
        ].join("\n"));
        const rowsMore = runCombined([
          "- Hold the event in the office lounge and send invites.",
          "- Keep the office lounge instead of the outside cafe.",
          "- Send guests straight to the demo booths.",
          "- Refund deposits",
        ].join("\n"));
        if (
          rowsFewer.length !== 1 ||
          rowsFewer[0].recordedSource !== "actual-minutes" ||
          rowsEqual.length !== 3 ||
          rowsMore.length !== 4 ||
          rowsMore[3].recordedAs !== "Refund deposits" ||
          rowsMore[3].inputOrigin !== "actual-minutes" ||
          rowsMore[3].actualMinutesGrounded !== false ||
          (rowsMore[3].actualMinutesMatchedTurnIds?.length ?? -1) !== 0 ||
          rowsMore[3].openConditions.some((c) => c.timestamps.length > 0 || c.evidenceTurnIds.length > 0)
        ) {
          throw new Error(
            `[S22/l/P1-01-cardinality] fewer=${rowsFewer.length} equal=${rowsEqual.length} more=${rowsMore.length} row4=${JSON.stringify(rowsMore[3])}`,
          );
        }
      }

      // 2. POST /api/probe accepts actualMinutes with empty transcript (200) and still rejects both-empty (400)
      const bothEmptyRes = await fetch(`http://127.0.0.1:${PORT}/api/probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: "   ", actualMinutes: "   ", lang: "ko" }),
      });
      if (bothEmptyRes.status !== 400) {
        throw new Error(
          `[S22/l/probe-400] expected 400 when both transcript and actualMinutes empty, got ${bothEmptyRes.status}`,
        );
      }
      const notesOnlyProbeRes = await fetch(`http://127.0.0.1:${PORT}/api/probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: "",
          actualMinutes: "- 초대 안내를 바로 준비한다",
          lang: "ko",
        }),
      });
      if (notesOnlyProbeRes.status !== 200) {
        throw new Error(
          `[S22/l/probe-notes-200] expected 200 on notes-only /api/probe, got ${notesOnlyProbeRes.status}`,
        );
      }
      const notesOnlyProbeJson = await notesOnlyProbeRes.json();
      if (
        !Array.isArray(notesOnlyProbeJson.rows) ||
        notesOnlyProbeJson.rows.length !== 1 ||
        notesOnlyProbeJson.rows[0].sourceKind !== "actual-minutes" ||
        notesOnlyProbeJson.rows[0].missedMomentTurnId !== null ||
        notesOnlyProbeJson.rows[0].missedMomentQuote !== "" ||
        notesOnlyProbeJson.rows[0].missedMomentTimestamp !== ""
      ) {
        throw new Error(
          `[S22/l/probe-notes-body] invalid notes-only /api/probe payload: ${JSON.stringify(notesOnlyProbeJson)}`,
        );
      }

      // 3. Unadopted-proposal origin honesty across presets (KO & EN)
      for (const lang of ["ko", "en"]) {
        for (const p of TRANSCRIPT_PRESETS) {
          const pParsed = parseTranscript(lang === "ko" ? p.transcriptKo : p.transcriptEn);
          const pRows = buildDecisionLedger({
            presetId: p.id,
            topics: extractNeutralTopics({ presetId: p.id, parsedTranscript: pParsed, lang }),
            parsedTranscript: pParsed,
            analysis: null,
            rashomonPack: null,
            mirrorMode: "solo",
            focusPerson: lang === "ko" ? p.defaultFocusKo : p.defaultFocusEn,
            prediction: s22EmptyPred,
            topicFeels: {},
            nextActionPlan: "unset",
            nextActionNote: "",
            reflections: {},
            decisionResolutions: {},
            revealComparison: true,
            lang,
          });
          const pSpeakerNames = pParsed.speakers.map((s) => s.name);
          const allConds = pRows.flatMap((r) => r.openConditions);
          for (const cond of allConds) {
            if (
              !cond.origin ||
              !cond.twoWayReading?.readingA ||
              !cond.twoWayReading?.readingB ||
              !cond.twoWayReading?.originLabel ||
              !cond.defaultCheckQuestion
            ) {
              throw new Error(
                `[S22/l/preset-meta/${p.id}/${lang}] missing Ver.27 fields on ${cond.id}`,
              );
            }
            const blob = `${cond.twoWayReading.readingA} ${cond.twoWayReading.readingB} ${cond.defaultCheckQuestion}`;
            if (/\b09:\d\d\b/.test(blob) || !validateRepairTextSafety(blob, pSpeakerNames).safe) {
              throw new Error(
                `[S22/l/preset-safety/${p.id}/${lang}] fake clock or speaker leak on ${cond.id}: ${blob}`,
              );
            }
          }
          if (p.id === "pilot-direction") {
            const c1 = allConds.find((c) => c.id === "pilot-cond-1");
            const c2 = allConds.find((c) => c.id === "pilot-cond-2");
            const c4 = allConds.find((c) => c.id === "pilot-cond-4");
            if (
              c1?.origin !== "deferred-or-unadopted" ||
              c2?.origin !== "deferred-or-unadopted" ||
              c4?.origin !== "undecided"
            ) {
              throw new Error(
                `[S22/l/pilot-origins/${lang}] c1=${c1?.origin} c2=${c2?.origin} c4=${c4?.origin}`,
              );
            }
          }
          if (p.id === "incident-retro") {
            const ic2 = allConds.find((c) => c.id === "incident-cond-2");
            if (ic2?.origin !== "deferred-or-unadopted") {
              throw new Error(
                `[S22/l/incident-origin/${lang}] expected deferred-or-unadopted, got ${ic2?.origin}`,
              );
            }
          }
        }
      }

      // 4. [P2-01] buildMinutesPatch deduplicated unifiedPlainText, questionsOnlyText, zero stacked draft qualifiers, and buildRowVerificationState honesty
      for (const lang of ["ko", "en"]) {
        const pParsed = parseTranscript(lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn);
        const pBrief = buildMeetingBrief({
          presetId: pilot.id,
          parsedTranscript: pParsed,
          lang,
        });
        const pRows = buildDecisionLedger({
          presetId: pilot.id,
          topics: extractNeutralTopics({ presetId: pilot.id, parsedTranscript: pParsed, lang }),
          parsedTranscript: pParsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const row1 = pRows[0];
        const qText = row1.defaultCheckQuestion;
        const patchWithQ = buildMinutesPatch({
          rows: pRows,
          brief: pBrief,
          selectedCounterfactuals: {},
          attachedQuestions: { [row1.id]: qText },
          lang,
        });
        const expectedPrefix = lang === "ko" ? "확인 필요:" : "To confirm:";
        const expectedSection =
          lang === "ko"
            ? "시작 전 확인할 질문"
            : "Questions to check before starting";
        const qOccurrencesInUnified = patchWithQ.unifiedPlainText.split(qText).length - 1;
        if (
          patchWithQ.blocks.length !== 1 ||
          patchWithQ.blocks[0].recordedAs !== row1.recordedAs ||
          !patchWithQ.blocks[0].addedConditions[0]?.startsWith(expectedPrefix) ||
          !patchWithQ.unifiedPlainText.includes(row1.recordedAs) ||
          !patchWithQ.unifiedPlainText.includes(expectedPrefix) ||
          qOccurrencesInUnified !== 1 ||
          patchWithQ.unifiedPlainText.includes(expectedSection) ||
          !patchWithQ.questionsOnlyText.includes(expectedSection) ||
          !patchWithQ.questionsOnlyText.includes(qText)
        ) {
          throw new Error(
            `[S22/l/patch-attached-q/${lang}] invalid attached question patch (qCount=${qOccurrencesInUnified}): ${JSON.stringify(patchWithQ)}`,
          );
        }
        const patchNoQ = buildMinutesPatch({
          rows: pRows,
          brief: pBrief,
          selectedCounterfactuals: {},
          lang,
        });
        if (patchNoQ.questionsOnlyText !== "" || patchNoQ.unifiedPlainText.includes(expectedSection)) {
          throw new Error(
            `[S22/l/patch-no-q/${lang}] questionsOnlyText should be empty when no attachedQuestions`,
          );
        }
        const patchProposal = buildMinutesPatch({
          rows: pRows,
          brief: pBrief,
          selectedCounterfactuals: { "pilot-cond-1": "cf-pilot-1-precheck" },
          lang,
        });
        if (
          /\(to confirm\)\s*\(Draft/i.test(patchProposal.unifiedPlainText) ||
          /\(확인\s*필요\)\s*\(수정안/.test(patchProposal.unifiedPlainText)
        ) {
          throw new Error(
            `[S22/l/P2-01-stacked-qualifiers/${lang}] stacked draft qualifiers in unifiedPlainText: ${patchProposal.unifiedPlainText}`,
          );
        }
        const qVerif = buildRowVerificationState({
          row: row1,
          attachedQuestion: qText,
          lang,
        });
        const expectedLabelFrag = lang === "ko" ? "확인 질문 붙임" : "Question attached";
        if (
          qVerif.stage !== "model-aligned" ||
          qVerif.teamRechecked !== false ||
          !qVerif.statusLabel.includes(expectedLabelFrag)
        ) {
          throw new Error(
            `[S22/l/verif-attached-q/${lang}] invalid verification state for attachedQuestion: ${JSON.stringify(qVerif)}`,
          );
        }
      }

      // 5. [P1-03] End-to-end MM1: recheck packet roundtrip with recheckPrereqOwners + unowned-prerequisite deadlock guard
      for (const lang of ["ko", "en"]) {
        const pParsed = parseTranscript(lang === "ko" ? pilot.transcriptKo : pilot.transcriptEn);
        const pTopics = extractNeutralTopics({ presetId: pilot.id, parsedTranscript: pParsed, lang });
        const pRows = buildDecisionLedger({
          presetId: pilot.id,
          topics: pTopics,
          parsedTranscript: pParsed,
          analysis: null,
          rashomonPack: null,
          mirrorMode: "solo",
          focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
          prediction: s22EmptyPred,
          topicFeels: {},
          nextActionPlan: "unset",
          nextActionNote: "",
          reflections: {},
          decisionResolutions: {},
          revealComparison: true,
          lang,
        });
        const row1 = pRows[0];
        const allGateCfs = { "pilot-cond-1": "cf-pilot-1-precheck", "pilot-cond-2": "cf-pilot-2-halfday" };
        const col1 = computeRowCollisions({
          presetId: pilot.id,
          rows: [row1],
          topics: pTopics,
          topicActionChoices: {},
          peerPackets: [],
          parsedTranscript: pParsed,
          prediction: s22EmptyPred,
          mirrorMode: "solo",
          studyCondition: null,
          focusPerson: lang === "ko" ? pilot.defaultFocusKo : pilot.defaultFocusEn,
          analysis: null,
          rashomonPack: null,
          lang,
        })[0];
        const eval1 = evaluateRowRepairState({
          row: row1,
          collision: col1,
          selectedCounterfactuals: allGateCfs,
          lang,
        });
        const sig1 = computeDraftBoundRowSignature({
          transcriptHash: computeTranscriptHash(pParsed.turns),
          rowId: row1.id,
          conditionIds: row1.openConditions.map((c) => c.id),
          selectedCounterfactuals: allGateCfs,
          customMinutesRewrites: {},
        });
        const peerUnownedPkt = createBlindPinPacket({
          turns: pParsed.turns,
          speaker: lang === "ko" ? "지수" : "Jisu",
          prediction: s22EmptyPred,
          packetPhase: "recheck",
          recheckProbes: { [row1.id]: "gate" },
          rowRecheckSignatures: { [row1.id]: sig1 },
        });
        const peerOwnedPkt = createBlindPinPacket({
          turns: pParsed.turns,
          speaker: lang === "ko" ? "지수" : "Jisu",
          prediction: s22EmptyPred,
          packetPhase: "recheck",
          recheckProbes: { [row1.id]: "gate" },
          recheckPrereqOwners: { [row1.id]: true },
          rowRecheckSignatures: { [row1.id]: sig1 },
        });
        const decUnowned = decodeBlindPinPacket(encodePacketCode(peerUnownedPkt));
        const decOwned = decodeBlindPinPacket(encodePacketCode(peerOwnedPkt));
        if (
          !decUnowned.ok ||
          !decOwned.ok ||
          decUnowned.packet.recheckPrereqOwners?.[row1.id] === true ||
          decOwned.packet.recheckPrereqOwners?.[row1.id] !== true
        ) {
          throw new Error(`[S22/l/P1-03-roundtrip/${lang}] recheckPrereqOwners failed MM1 roundtrip`);
        }

        const unownedCompat = evaluateExecutionCompatibility({
          rowId: row1.id,
          selfChoice: "gate",
          peerChoices: [decUnowned.packet.recheckProbes[row1.id]],
          requiredStance: "gate",
          prerequisiteOwned: Boolean(decUnowned.packet.recheckPrereqOwners?.[row1.id]),
          sourceHint: "observed-team",
          lang,
        });
        const unownedVerif = buildRowVerificationState({
          row: row1,
          evaluation: eval1,
          recheckCompatibility: unownedCompat,
          hasRealPeers: true,
          lang,
        });
        const ownedCompat = evaluateExecutionCompatibility({
          rowId: row1.id,
          selfChoice: "gate",
          peerChoices: [decOwned.packet.recheckProbes[row1.id]],
          requiredStance: "gate",
          prerequisiteOwned: Boolean(decOwned.packet.recheckPrereqOwners?.[row1.id]),
          sourceHint: "observed-team",
          lang,
        });
        const ownedVerif = buildRowVerificationState({
          row: row1,
          evaluation: eval1,
          recheckCompatibility: ownedCompat,
          hasRealPeers: true,
          lang,
        });
        if (
          unownedCompat.status !== "deadlock-risk" ||
          unownedVerif.stage === "recheck-verified" ||
          ownedCompat.status !== "compatible" ||
          ownedVerif.stage !== "recheck-verified" ||
          !validateRepairTextSafety(`${unownedCompat.headline} ${unownedCompat.detail}`, []).safe ||
          containsProbeTextLeak(`${unownedCompat.headline} ${unownedCompat.detail}`)
        ) {
          throw new Error(
            `[S22/l/P1-03-deadlock/${lang}] unowned=(${unownedCompat.status},${unownedVerif.stage}) owned=(${ownedCompat.status},${ownedVerif.stage})`,
          );
        }

        // Mixed gate + clarify without an owner MUST also withhold verification (deadlock-risk), while owned gate + clarify stays compatible
        const mixedUnownedCompat = evaluateExecutionCompatibility({
          rowId: row1.id,
          selfChoice: "gate",
          peerChoices: ["clarify"],
          requiredStance: "gate",
          prerequisiteOwned: false,
          sourceHint: "observed-team",
          lang,
        });
        const mixedUnownedVerif = buildRowVerificationState({
          row: row1,
          evaluation: eval1,
          recheckCompatibility: mixedUnownedCompat,
          hasRealPeers: true,
          lang,
        });
        const mixedOwnedCompat = evaluateExecutionCompatibility({
          rowId: row1.id,
          selfChoice: "gate",
          peerChoices: ["clarify"],
          requiredStance: "gate",
          prerequisiteOwned: true,
          sourceHint: "observed-team",
          lang,
        });
        if (
          mixedUnownedCompat.status !== "deadlock-risk" ||
          mixedUnownedVerif.stage === "recheck-verified" ||
          mixedOwnedCompat.status !== "compatible"
        ) {
          throw new Error(
            `[S22/l/P1-03-mixed/${lang}] mixedUnowned=(${mixedUnownedCompat.status},${mixedUnownedVerif.stage}) mixedOwned=${mixedOwnedCompat.status}`,
          );
        }

        // [P1-04] Korean "점검하기 전에 ... 먼저 보낸다" contradiction detection + positive controls
        if (lang === "ko") {
          const koBeforeCheckBad = evaluateLiveMinutesRewrite({
            presetId: "pilot-direction",
            row: row1,
            draftText: "내일 오전 두 시간 동안 좌석과 마이크를 점검하기 전에 초대 안내를 먼저 보낸다.",
            lang: "ko",
          });
          const koBeforeCheckVerif = buildRowVerificationState({
            row: { ...row1, resolution: { ...row1.resolution, status: "resolved" } },
            liveRedline: koBeforeCheckBad,
            lang: "ko",
          });
          const koAfterCheckGood = evaluateLiveMinutesRewrite({
            presetId: "pilot-direction",
            row: row1,
            draftText: "내일 오전 두 시간 동안 좌석과 마이크를 점검한 뒤 초대 안내를 보낸다.",
            lang: "ko",
          });
          const koBeforeSendGood = evaluateLiveMinutesRewrite({
            presetId: "pilot-direction",
            row: row1,
            draftText: "초대 안내를 보내기 전에 내일 오전 두 시간 동안 좌석과 마이크를 점검한다.",
            lang: "ko",
          });
          if (
            !koBeforeCheckBad.hasContradiction ||
            koBeforeCheckBad.allClosed ||
            koBeforeCheckVerif.stage !== "open" ||
            koAfterCheckGood.hasContradiction ||
            !koAfterCheckGood.allClosed ||
            koBeforeSendGood.hasContradiction ||
            !koBeforeSendGood.allClosed
          ) {
            throw new Error(
              `[S22/l/P1-04-ko-before-check] bad=(${koBeforeCheckBad.hasContradiction},${koBeforeCheckBad.allClosed},${koBeforeCheckVerif.stage}) afterGood=(${koAfterCheckGood.hasContradiction},${koAfterCheckGood.allClosed}) beforeSendGood=(${koBeforeSendGood.hasContradiction},${koBeforeSendGood.allClosed})`,
            );
          }
        }
      }
    }

    rows.push(
      `[PASS] S22 (v22-split-mirror-anti-self-grading-and-privacy) actual_minutes=OK api_probe=OK self_marked_isolation=OK compat_states=OK draft_sigs=OK privacy_boundary=OK disclosure_suppression=OK unobserved_drift=OK conflict_storyboard=OK v26_display_meta=OK v26_engine_honesty=OK v27_engine_honesty=OK`,
    );
  }

  console.log(`MeetingMirror Zero-Key Verification (${rows.length}/22 PASS):`);
  for (const line of rows) {
    console.log(line);
  }
} finally {
  stopServer(serverProc);
}
