import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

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
} = await import(
  pathToFileURL(path.join(REPO_ROOT, "src", "lib", "rashomon.ts")).href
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
      if (!refinedContested.observation.includes("감사")) {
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
    const parsedA = parseTranscript(AD_HOC_KO);
    const hashA1 = computeTranscriptHash(parsedA.turns);
    const hashA2 = computeTranscriptHash(parseTranscript(AD_HOC_KO).turns);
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

  console.log(`MeetingMirror Zero-Key Verification (${rows.length}/13 PASS):`);
  for (const line of rows) {
    console.log(line);
  }
} finally {
  stopServer(serverProc);
}
