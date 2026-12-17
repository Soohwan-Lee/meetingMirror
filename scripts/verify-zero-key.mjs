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

const { parseTranscript, TRANSCRIPT_PRESETS } = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "transcript.ts")).href
);
const {
  getRashomonPack,
  computeRashomonSummary,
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
        chosenIntent: "실제로 외부 약속이 잡혀 있어서 현실적 제약을 공유해야 했다",
        userContext: "월요일까지 연구실 데모를 맞춰야 했습니다.",
        momentIdx: 1,
      },
      followUpPositive:
        "[03:10] 지수: 프롬프트 기준이 아직 없어요.\n[03:25] 태윤: 일정은 A안으로 잡되, 방금 우려를 막을 딱 한 가지 안전장치만 30초 안에 정하고 넘어가죠.",
      followUpNegative:
        "[03:10] 지수: 프롬프트 기준이 아직 없어요.\n[03:25] 태윤: 그냥 빠르게 진행합시다.",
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
      focus: "Prof. Park",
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
        chosenIntent: "지난 PR 코멘트 얘기까지 꺼낸 건 불필요하게 방어감을 키웠다",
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
      "pilot-direction:ko": "d65bfc63",
      "pilot-direction:en": "34671b57",
      "design-critique:ko": "f64eab87",
      "design-critique:en": "a17ece38",
      "advisor-scope:ko": "bb98608f",
      "advisor-scope:en": "2bd47e9d",
      "incident-retro:ko": "6d096990",
      "incident-retro:en": "0ef1eaff",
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
    if (hashA1 !== "5eeeb966") {
      throw new Error(
        `[S11] Pinned hash mismatch for AD_HOC_KO: expected 5eeeb966, got ${hashA1}`,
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
          intendedNote: "Locked Option A quickly for deadline",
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
          intendedNote: "Aligned on Option A",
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
        headers.length !== 52 ||
        !headers.includes("sessionId") ||
        !headers.includes("teamId")
      ) {
        throw new Error(
          `[S15] Expected 52 CSV headers including sessionId & teamId, got ${headers.length}`,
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
        p01.blindRecallDurationSec !== "NA"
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
      `[PASS] S15 (p0-sealing-and-csv-aggregator) p0_1_unmarked=OK p0_2_sealed=OK f1_f2_edges=3 f5_exclude=OK f6_0pin=OK f10_leak=OK csv_headers=52 dedup_rows=3`,
    );
  }

  console.log(`MeetingMirror Zero-Key Verification (${rows.length}/15 PASS):`);
  for (const line of rows) {
    console.log(line);
  }
} finally {
  stopServer(serverProc);
}
