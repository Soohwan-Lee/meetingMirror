"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  computeCalibrationGap,
  emptyPrediction,
  extractCitationTimestamps,
  isLowEffortRationale,
  stripCitationTokens,
  type AnalysisResult,
  type CalibrationSummary,
  type CollaboratorPortrait,
  type FollowUpReport,
  type Moment,
  type MomentStance,
  type NextMoveTrigger,
  type UserPrediction,
} from "@/lib/meetingmirror";
import {
  parseTranscript,
  TRANSCRIPT_PRESETS,
  type ParsedTranscript,
} from "@/lib/transcript";
import {
  buildMergedRashomonPack,
  computeRashomonSummary,
  computeTranscriptHash,
  createBlindPinPacket,
  createSamplePeerPackets,
  decodeBlindPinPacket,
  getRashomonPack,
  type BlindPinPacket,
  type MediatedOverride,
  type MediationMode,
  type MirrorMode,
  type PinFeel,
  type RashomonSummary,
  type ScenarioRashomonPack,
} from "@/lib/rashomon";
import { useLang } from "@/i18n/LanguageProvider";

export type MomentReflection = {
  stance: MomentStance;
  intent: string;
  context: string;
  refined: boolean;
};

export type CheckInState = {
  outcome: "unset" | "tried" | "missed" | "no-chance";
  note: string;
  saved: boolean;
};

export type StudyCondition = "C0" | "C1" | "C2" | null;

export type LikertValue = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type PostProbeState = {
  G1: LikertValue | null;
  G2: LikertValue | null;
  G3: LikertValue | null;
};

export type ModeProbeRating = {
  W1: LikertValue | null;
  W2: LikertValue | null;
  W3: LikertValue | null;
  answeredAt: string | null;
};

export type WithinModeProbeState = {
  targetHotspotId: string | null;
  mediated: ModeProbeRating;
  raw: ModeProbeRating;
  exposureOrder: MediationMode[];
};

export type CarriedBridge = {
  hotspotId: string;
  text: string;
  carriedAt: string;
};

export type UiFlags = {
  keyHintDismissed: boolean;
  rawWarningSeen: boolean;
  peekConfirmSeen: boolean;
  coachTimelineSeen: boolean;
  coachCompareSeen: boolean;
  keyHelpSeen: boolean;
};

export type PackOrigin = "preset" | "real-merged" | "simulated-merged" | "fallback";

export type StudyTelemetry = {
  sessionId: string;
  teamId: string;
  sessionStartedAt: string;
  stepEnteredAt: Record<string, string>;
  firstPinAt: string | null;
  blindRecallCompletedAt: string | null;
  peekedTranscriptCount: number;
  mediationToggleCount: number;
  visitedRawPerspectives: boolean;
  contestedAttemptsBlocked: number;
  lowEffortSubmitCount: number;
  citationCount: number;
  keyboardScrubUsed: boolean;
  pinJotCount: number;
  bridgeCarriedCount: number;
  packOrigin: PackOrigin;
};

export type StudyTelemetryExport = {
  exportedAt: string;
  version: "mm-study-v1";
  sessionId: string;
  teamId: string;
  studyCondition: StudyCondition;
  participantId: string;
  lang: "en" | "ko";
  presetId: string;
  transcriptHash: string;
  turnCount: number;
  focusPerson: string;
  mirrorMode: MirrorMode;
  mediationMode: MediationMode;
  packOrigin: PackOrigin;
  mergedTeamPacketCount: number;
  prediction: UserPrediction;
  calibration: CalibrationSummary | null;
  rashomonSummary: RashomonSummary;
  reflections: Record<string, MomentReflection>;
  contestedAuditTrail: Array<{
    momentId: string;
    timestamp: string;
    title: string;
    counterRationale: string;
    applied: boolean;
  }>;
  chosenTrigger: {
    id: string;
    whenCue: string;
    thenMove: string;
  } | null;
  checkIn: CheckInState;
  postProbe: PostProbeState;
  withinModeProbe: WithinModeProbeState;
  telemetry: StudyTelemetry;
};

const STORAGE_KEY = "meetingmirror:v3";

function createInitialPostProbe(): PostProbeState {
  return { G1: null, G2: null, G3: null };
}

function createInitialModeProbeRating(): ModeProbeRating {
  return { W1: null, W2: null, W3: null, answeredAt: null };
}

function createSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `mm-${Date.now().toString(36)}-${rand}`;
}

function isSameSpeakerName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function createInitialWithinModeProbe(): WithinModeProbeState {
  return {
    targetHotspotId: null,
    mediated: createInitialModeProbeRating(),
    raw: createInitialModeProbeRating(),
    exposureOrder: [],
  };
}

function createInitialUiFlags(): UiFlags {
  return {
    keyHintDismissed: false,
    rawWarningSeen: false,
    peekConfirmSeen: false,
    coachTimelineSeen: false,
    coachCompareSeen: false,
    keyHelpSeen: false,
  };
}

function readUrlStudyParams(): {
  hasResearchParam: boolean;
  urlCond: StudyCondition;
  urlPid: string;
  urlTeam: string;
} {
  if (typeof window === "undefined") {
    return {
      hasResearchParam: false,
      urlCond: null,
      urlPid: "",
      urlTeam: "",
    };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const rawMode = params.get("mode")?.trim().toLowerCase();
    const rawCond = params.get("condition")?.trim().toUpperCase();
    const urlCond: StudyCondition =
      rawCond === "C0" || rawCond === "C1" || rawCond === "C2"
        ? rawCond
        : null;
    return {
      hasResearchParam: rawMode === "research",
      urlCond,
      urlPid: params.get("pid")?.trim() ?? "",
      urlTeam: params.get("team")?.trim() ?? "",
    };
  } catch {
    return {
      hasResearchParam: false,
      urlCond: null,
      urlPid: "",
      urlTeam: "",
    };
  }
}

function createInitialTelemetry(teamId = ""): StudyTelemetry {
  return {
    sessionId: createSessionId(),
    teamId,
    sessionStartedAt: new Date().toISOString(),
    stepEnteredAt: {},
    firstPinAt: null,
    blindRecallCompletedAt: null,
    peekedTranscriptCount: 0,
    mediationToggleCount: 0,
    visitedRawPerspectives: false,
    contestedAttemptsBlocked: 0,
    lowEffortSubmitCount: 0,
    citationCount: 0,
    keyboardScrubUsed: false,
    pinJotCount: 0,
    bridgeCarriedCount: 0,
    packOrigin: "preset",
  };
}

function isLikertValue(v: unknown): v is LikertValue {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 7;
}

type AnalysisRequestOverrides = {
  transcript: string;
  focusPerson: string;
  meetingGoal?: string;
  role?: string;
  hierarchy?: string;
};

type PersistShape = {
  presetId: string;
  focusPerson: string;
  transcript: string;
  meetingGoal: string;
  role: string;
  hierarchy: string;
  mirrorMode: MirrorMode;
  mediationMode: MediationMode;
  pureBlindMode: boolean;
  teamPackets: BlindPinPacket[];
  teamPacketsSimulated: boolean;
  mediatedOverrides: Record<string, MediatedOverride>;
  mediatedRoomIllusion: string | null;
  isResearchMode: boolean;
  studyCondition: StudyCondition;
  participantId: string;
  teamId: string;
  telemetry: StudyTelemetry;
  hasStartedSession: boolean;
  prediction: UserPrediction;
  pinJots: Record<string, string>;
  carriedBridges: CarriedBridge[];
  rawRevealConsented: boolean;
  facilitatorUnlocked: boolean;
  postProbe: PostProbeState;
  withinModeProbe: WithinModeProbeState;
  uiFlags: UiFlags;
  analysis: AnalysisResult | null;
  activeMomentId: string | null;
  activeTurnId: string | null;
  reflections: Record<string, MomentReflection>;
  selfFlaggedNotes: Record<string, string>;
  touchedSinceCompose: string[];
  chosenTriggerId: string | null;
  customWhenCue: string;
  customThenMove: string;
  checkIn: CheckInState;
  followUpTranscript: string;
  followUpReport: FollowUpReport | null;
};

type MeetingMirrorContextValue = {
  presetId: string;
  focusPerson: string;
  setFocusPerson: (value: string) => void;
  transcript: string;
  setTranscript: (value: string) => void;
  parsedTranscript: ParsedTranscript;
  transcriptHash: string;
  meetingGoal: string;
  setMeetingGoal: (value: string) => void;
  role: string;
  setRole: (value: string) => void;
  hierarchy: string;
  setHierarchy: (value: string) => void;

  mirrorMode: MirrorMode;
  setMirrorMode: (mode: MirrorMode) => void;
  mediationMode: MediationMode;
  setMediationMode: (mode: MediationMode) => void;
  pureBlindMode: boolean;
  setPureBlindMode: (enabled: boolean) => void;

  isResearchMode: boolean;
  studyCondition: StudyCondition;
  setStudyCondition: (cond: StudyCondition, pid?: string) => void;
  participantId: string;
  setParticipantId: (pid: string) => void;
  teamId: string;
  setTeamId: (teamId: string) => void;
  telemetry: StudyTelemetry;
  recordContestedBlocked: () => void;
  recordBlindRecallCompleted: () => void;
  recordKeyboardScrubUsed: () => void;
  buildStudyTelemetryExport: () => StudyTelemetryExport;

  rawRevealConsented: boolean;
  setRawRevealConsented: (consented: boolean) => void;
  facilitatorUnlocked: boolean;
  setFacilitatorUnlocked: (unlocked: boolean) => void;
  teamPacketsSimulated: boolean;
  validTeamPackets: BlindPinPacket[];
  expectedPeerCount: number;

  pinJots: Record<string, string>;
  setPinJot: (turnId: string, note: string) => void;
  carriedBridges: CarriedBridge[];
  toggleCarriedBridge: (hotspotId: string, text: string) => void;
  removeCarriedBridge: (hotspotId: string) => void;
  postProbe: PostProbeState;
  setPostProbeItem: (key: keyof PostProbeState, value: LikertValue) => void;
  withinModeProbe: WithinModeProbeState;
  setWithinModeProbeItem: (
    mode: MediationMode,
    key: "W1" | "W2" | "W3",
    value: LikertValue,
    hotspotId?: string | null,
  ) => void;
  uiFlags: UiFlags;
  setUiFlag: <K extends keyof UiFlags>(key: K, value: UiFlags[K]) => void;

  teamPackets: BlindPinPacket[];
  isMediating: boolean;
  exportMyPacket: () => BlindPinPacket;
  importTeamPacket: (
    rawInput: string,
  ) =>
    | { ok: true; speaker: string; hashMismatch: boolean }
    | { ok: false; error: string; selfDuplicate?: boolean; speaker?: string };
  removeTeamPacket: (packetId: string) => void;
  clearTeamPackets: () => void;
  loadDemoTeamPackets: () => void;
  refreshMediation: (packetsOverride?: BlindPinPacket[]) => Promise<boolean>;

  hasStartedSession: boolean;
  isHydrated: boolean;
  hasResumableSession: boolean;
  resumeRoute: "/predict" | "/mirror" | "/takeaway" | null;
  prediction: UserPrediction;
  setPrediction: (patch: Partial<UserPrediction>) => void;
  toggleMarkedTurn: (turnId: string, feel?: PinFeel) => void;
  setPinFeel: (turnId: string, feel: PinFeel) => void;

  analysis: AnalysisResult | null;
  calibration: CalibrationSummary | null;
  rashomonPack: ScenarioRashomonPack;
  rashomonSummary: RashomonSummary;
  activeMomentId: string | null;
  setActiveMomentId: (id: string | null) => void;
  activeMoment: Moment | null;
  activeTurnId: string | null;
  setActiveTurnId: (id: string | null) => void;

  reflections: Record<string, MomentReflection>;
  updateReflection: (
    momentId: string,
    patch: Partial<MomentReflection>,
  ) => void;
  selfFlaggedNotes: Record<string, string>;
  setSelfFlaggedNote: (turnId: string, note: string) => void;
  touchedSinceCompose: Set<string>;

  chosenTriggerId: string | null;
  chosenTrigger: NextMoveTrigger | null;
  selectTrigger: (id: string | null) => void;
  customWhenCue: string;
  setCustomWhenCue: (value: string) => void;
  customThenMove: string;
  setCustomThenMove: (value: string) => void;
  checkIn: CheckInState;
  setCheckIn: (patch: Partial<CheckInState>) => void;
  followUpTranscript: string;
  setFollowUpTranscript: (value: string) => void;
  followUpReport: FollowUpReport | null;

  isAnalyzing: boolean;
  isRefining: Record<string, boolean>;
  isRecomposing: boolean;
  isCheckingFollowUp: boolean;
  error: string;

  loadPreset: (presetId: string) => void;
  startSession: () => void;
  startExample: (targetPresetId: string, customFocus?: string) => void;
  retryAnalyze: () => Promise<boolean>;
  refineMoment: (momentId: string) => Promise<void>;
  recomposePortrait: () => Promise<void>;
  checkFollowUp: () => Promise<void>;
  resetSession: () => void;
};

const MeetingMirrorContext = createContext<MeetingMirrorContextValue | null>(
  null,
);

const INITIAL_CHECK_IN: CheckInState = {
  outcome: "unset",
  note: "",
  saved: false,
};

export function MeetingMirrorProvider({ children }: { children: ReactNode }) {
  const { lang } = useLang();
  const pathname = usePathname();
  const initialPreset = TRANSCRIPT_PRESETS[0];

  const [presetId, setPresetId] = useState<string>(initialPreset.id);
  const [focusPerson, setFocusPerson] = useState<string>(
    initialPreset.defaultFocusKo,
  );
  const [transcript, setTranscriptState] = useState<string>(
    initialPreset.transcriptKo,
  );
  const [meetingGoal, setMeetingGoal] = useState<string>(
    initialPreset.meetingGoalKo,
  );
  const [role, setRole] = useState<string>(initialPreset.roleKo);
  const [hierarchy, setHierarchy] = useState<string>(initialPreset.hierarchyKo);
  const [mirrorMode, setMirrorModeState] = useState<MirrorMode>("rashomon");
  const [mediationMode, setMediationModeState] =
    useState<MediationMode>("mediated");
  const [pureBlindMode, setPureBlindModeState] = useState<boolean>(true);

  const [teamPackets, setTeamPackets] = useState<BlindPinPacket[]>([]);
  const [teamPacketsSimulated, setTeamPacketsSimulated] = useState<boolean>(false);
  const [mediatedOverrides, setMediatedOverrides] = useState<
    Record<string, MediatedOverride>
  >({});
  const [mediatedRoomIllusion, setMediatedRoomIllusion] = useState<
    string | null
  >(null);
  const [isMediating, setIsMediating] = useState(false);

  const [isResearchMode, setIsResearchMode] = useState<boolean>(false);
  const [studyCondition, setStudyConditionState] =
    useState<StudyCondition>(null);
  const [participantId, setParticipantIdState] = useState<string>("");
  const [teamId, setTeamIdState] = useState<string>("");
  const [telemetry, setTelemetry] = useState<StudyTelemetry>(
    () => createInitialTelemetry(""),
  );
  const [rawRevealConsented, setRawRevealConsented] = useState<boolean>(false);
  const [facilitatorUnlocked, setFacilitatorUnlocked] = useState<boolean>(false);

  const [hasStartedSession, setHasStartedSession] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [prediction, setPredictionState] = useState<UserPrediction>(
    emptyPrediction,
  );
  const [pinJots, setPinJots] = useState<Record<string, string>>({});
  const [carriedBridges, setCarriedBridges] = useState<CarriedBridge[]>([]);
  const [postProbe, setPostProbe] = useState<PostProbeState>(
    createInitialPostProbe,
  );
  const [withinModeProbe, setWithinModeProbe] = useState<WithinModeProbeState>(
    createInitialWithinModeProbe,
  );
  const [uiFlags, setUiFlags] = useState<UiFlags>(createInitialUiFlags);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeMomentId, setActiveMomentId] = useState<string | null>(null);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [reflections, setReflections] = useState<
    Record<string, MomentReflection>
  >({});
  const [selfFlaggedNotes, setSelfFlaggedNotes] = useState<
    Record<string, string>
  >({});
  const [touchedSinceCompose, setTouchedSinceCompose] = useState<Set<string>>(
    new Set(),
  );

  const [chosenTriggerId, setChosenTriggerId] = useState<string | null>(null);
  const [customWhenCue, setCustomWhenCue] = useState<string>("");
  const [customThenMove, setCustomThenMove] = useState<string>("");
  const [checkIn, setCheckInState] = useState<CheckInState>(INITIAL_CHECK_IN);
  const [followUpTranscript, setFollowUpTranscript] = useState<string>("");
  const [followUpReport, setFollowUpReport] = useState<FollowUpReport | null>(
    null,
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});
  const [isRecomposing, setIsRecomposing] = useState(false);
  const [isCheckingFollowUp, setIsCheckingFollowUp] = useState(false);
  const [error, setError] = useState("");
  const analyzeSeqRef = useRef(0);

  const resetSensitiveStudyGates = useCallback(() => {
    setRawRevealConsented(false);
    setMediationModeState("mediated");
    setFacilitatorUnlocked(false);
    setWithinModeProbe(createInitialWithinModeProbe());
    setPostProbe(createInitialPostProbe());
  }, []);

  // Hydrate once from sessionStorage (client only), then honor ?condition=C0|C1|C2&pid=...&team=... query params.
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    /* eslint-disable react-hooks/set-state-in-effect */
    let savedCondition: StudyCondition = null;
    let savedPid = "";
    let savedTeamId = "";
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PersistShape>;
        if (typeof saved.presetId === "string") setPresetId(saved.presetId);
        if (typeof saved.focusPerson === "string")
          setFocusPerson(saved.focusPerson);
        if (typeof saved.transcript === "string")
          setTranscriptState(saved.transcript);
        if (typeof saved.meetingGoal === "string")
          setMeetingGoal(saved.meetingGoal);
        if (typeof saved.role === "string") setRole(saved.role);
        if (typeof saved.hierarchy === "string")
          setHierarchy(saved.hierarchy);
        if (saved.mirrorMode === "rashomon" || saved.mirrorMode === "solo")
          setMirrorModeState(saved.mirrorMode);
        if (saved.mediationMode === "mediated" || saved.mediationMode === "raw")
          setMediationModeState(saved.mediationMode);
        if (typeof saved.pureBlindMode === "boolean")
          setPureBlindModeState(saved.pureBlindMode);
        if (Array.isArray(saved.teamPackets)) setTeamPackets(saved.teamPackets);
        if (typeof saved.teamPacketsSimulated === "boolean")
          setTeamPacketsSimulated(saved.teamPacketsSimulated);
        if (saved.mediatedOverrides && typeof saved.mediatedOverrides === "object")
          setMediatedOverrides(saved.mediatedOverrides);
        if (
          typeof saved.mediatedRoomIllusion === "string" ||
          saved.mediatedRoomIllusion === null
        ) {
          setMediatedRoomIllusion(saved.mediatedRoomIllusion ?? null);
        }
        if (
          saved.studyCondition === "C0" ||
          saved.studyCondition === "C1" ||
          saved.studyCondition === "C2" ||
          saved.studyCondition === null
        ) {
          savedCondition = saved.studyCondition;
          setStudyConditionState(saved.studyCondition);
        }
        if (typeof saved.isResearchMode === "boolean") {
          setIsResearchMode(saved.isResearchMode);
        } else if (savedCondition !== null) {
          setIsResearchMode(true);
        }
        if (typeof saved.participantId === "string") {
          savedPid = saved.participantId;
          setParticipantIdState(saved.participantId);
        }
        if (typeof saved.teamId === "string") {
          savedTeamId = saved.teamId;
          setTeamIdState(saved.teamId);
        }
        if (saved.telemetry && typeof saved.telemetry === "object") {
          const base = createInitialTelemetry(savedTeamId);
          setTelemetry({
            ...base,
            ...saved.telemetry,
            sessionId:
              typeof saved.telemetry.sessionId === "string" &&
              saved.telemetry.sessionId.trim()
                ? saved.telemetry.sessionId
                : base.sessionId,
            teamId:
              typeof saved.telemetry.teamId === "string"
                ? saved.telemetry.teamId
                : savedTeamId,
          });
        }
        if (typeof saved.rawRevealConsented === "boolean")
          setRawRevealConsented(saved.rawRevealConsented);
        if (typeof saved.facilitatorUnlocked === "boolean")
          setFacilitatorUnlocked(saved.facilitatorUnlocked);
        if (typeof saved.hasStartedSession === "boolean")
          setHasStartedSession(saved.hasStartedSession);
        if (saved.prediction)
          setPredictionState({ ...emptyPrediction(), ...saved.prediction });
        if (saved.pinJots && typeof saved.pinJots === "object") {
          const cleanJots: Record<string, string> = {};
          for (const [k, v] of Object.entries(saved.pinJots)) {
            if (typeof v === "string" && v.trim()) {
              cleanJots[k] = v.slice(0, 80);
            }
          }
          setPinJots(cleanJots);
        }
        if (Array.isArray(saved.carriedBridges)) {
          const cleanBridges = saved.carriedBridges
            .filter(
              (b): b is CarriedBridge =>
                Boolean(b) &&
                typeof b.hotspotId === "string" &&
                typeof b.text === "string" &&
                typeof b.carriedAt === "string",
            )
            .slice(0, 3);
          setCarriedBridges(cleanBridges);
        }
        if (saved.postProbe && typeof saved.postProbe === "object") {
          setPostProbe({
            G1: isLikertValue(saved.postProbe.G1) ? saved.postProbe.G1 : null,
            G2: isLikertValue(saved.postProbe.G2) ? saved.postProbe.G2 : null,
            G3: isLikertValue(saved.postProbe.G3) ? saved.postProbe.G3 : null,
          });
        }
        if (saved.withinModeProbe && typeof saved.withinModeProbe === "object") {
          const med = saved.withinModeProbe.mediated;
          const rawMode = saved.withinModeProbe.raw;
          const order = Array.isArray(saved.withinModeProbe.exposureOrder)
            ? saved.withinModeProbe.exposureOrder.filter(
                (m): m is MediationMode => m === "mediated" || m === "raw",
              )
            : [];
          setWithinModeProbe({
            targetHotspotId:
              typeof saved.withinModeProbe.targetHotspotId === "string"
                ? saved.withinModeProbe.targetHotspotId
                : null,
            mediated: {
              W1: isLikertValue(med?.W1) ? med.W1 : null,
              W2: isLikertValue(med?.W2) ? med.W2 : null,
              W3: isLikertValue(med?.W3) ? med.W3 : null,
              answeredAt:
                typeof med?.answeredAt === "string" ? med.answeredAt : null,
            },
            raw: {
              W1: isLikertValue(rawMode?.W1) ? rawMode.W1 : null,
              W2: isLikertValue(rawMode?.W2) ? rawMode.W2 : null,
              W3: isLikertValue(rawMode?.W3) ? rawMode.W3 : null,
              answeredAt:
                typeof rawMode?.answeredAt === "string"
                  ? rawMode.answeredAt
                  : null,
            },
            exposureOrder: order,
          });
        }
        if (saved.uiFlags && typeof saved.uiFlags === "object") {
          setUiFlags({
            keyHintDismissed: Boolean(saved.uiFlags.keyHintDismissed),
            rawWarningSeen: Boolean(saved.uiFlags.rawWarningSeen),
            peekConfirmSeen: Boolean(saved.uiFlags.peekConfirmSeen),
            coachTimelineSeen: Boolean(saved.uiFlags.coachTimelineSeen),
            coachCompareSeen: Boolean(saved.uiFlags.coachCompareSeen),
            keyHelpSeen: Boolean(saved.uiFlags.keyHelpSeen),
          });
        }
        if (saved.analysis !== undefined) setAnalysis(saved.analysis);
        if (saved.activeMomentId !== undefined)
          setActiveMomentId(saved.activeMomentId);
        if (saved.activeTurnId !== undefined)
          setActiveTurnId(saved.activeTurnId);
        if (saved.reflections) setReflections(saved.reflections);
        if (saved.selfFlaggedNotes) setSelfFlaggedNotes(saved.selfFlaggedNotes);
        if (Array.isArray(saved.touchedSinceCompose))
          setTouchedSinceCompose(new Set(saved.touchedSinceCompose));
        if (saved.chosenTriggerId !== undefined)
          setChosenTriggerId(saved.chosenTriggerId);
        if (typeof saved.customWhenCue === "string")
          setCustomWhenCue(saved.customWhenCue);
        if (typeof saved.customThenMove === "string")
          setCustomThenMove(saved.customThenMove);
        if (saved.checkIn) setCheckInState(saved.checkIn);
        if (typeof saved.followUpTranscript === "string")
          setFollowUpTranscript(saved.followUpTranscript);
        if (saved.followUpReport !== undefined)
          setFollowUpReport(saved.followUpReport);
      }
    } catch {
      // ignore corrupt session cache
    }

    const { hasResearchParam, urlCond, urlPid, urlTeam } = readUrlStudyParams();

    const condChanged = urlCond !== null && urlCond !== savedCondition;
    const pidClearedOnStudyLink =
      (hasResearchParam || urlCond !== null) &&
      !urlPid &&
      savedPid.trim().length > 0;
    const pidChanged =
      (Boolean(urlPid) && urlPid !== savedPid) || pidClearedOnStudyLink;
    const teamChanged = Boolean(urlTeam) && urlTeam !== savedTeamId;

    if (hasResearchParam || urlCond !== null) {
      setIsResearchMode(true);
    }
    if (urlCond) {
      setStudyConditionState(urlCond);
      if (urlCond === "C0") {
        setMirrorModeState("solo");
        setPureBlindModeState(false);
      } else if (urlCond === "C1") {
        setMirrorModeState("solo");
        setPureBlindModeState(true);
      } else {
        setMirrorModeState("rashomon");
        setPureBlindModeState(true);
        setMediationModeState("mediated");
      }
    }
    if (urlPid) {
      setParticipantIdState(urlPid);
    } else if (pidClearedOnStudyLink) {
      setParticipantIdState("");
    }
    if (urlTeam) {
      setTeamIdState(urlTeam);
    }
    // F4: Clear prior participant/session answers & reset sensitive gates when URL identity/condition/team differs
    if (condChanged || pidChanged || teamChanged) {
      resetSensitiveStudyGates();
      setHasStartedSession(false);
      setPredictionState(emptyPrediction());
      setPinJots({});
      setCarriedBridges([]);
      setAnalysis(null);
      setActiveMomentId(null);
      setActiveTurnId(null);
      setReflections({});
      setSelfFlaggedNotes({});
      setTouchedSinceCompose(new Set());
      setChosenTriggerId(null);
      setCustomWhenCue("");
      setCustomThenMove("");
      setCheckInState(INITIAL_CHECK_IN);
      setFollowUpTranscript("");
      setFollowUpReport(null);
      if (condChanged || teamChanged) {
        setTeamPackets([]);
        setTeamPacketsSimulated(false);
        setMediatedOverrides({});
        setMediatedRoomIllusion(null);
      }
      setTelemetry(createInitialTelemetry(urlTeam || (teamChanged ? "" : savedTeamId)));
    }
    setIsHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [resetSensitiveStudyGates]);

  // Track route entry timestamps & initial /mirror mediation exposure order for study telemetry.
  useEffect(() => {
    if (!pathname) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setTelemetry((cur) => {
      if (cur.stepEnteredAt[pathname]) return cur;
      return {
        ...cur,
        stepEnteredAt: {
          ...cur.stepEnteredAt,
          [pathname]: new Date().toISOString(),
        },
      };
    });
    if (pathname.startsWith("/mirror")) {
      setWithinModeProbe((cur) => {
        if (cur.exposureOrder.includes(mediationMode)) return cur;
        return {
          ...cur,
          exposureOrder: [...cur.exposureOrder, mediationMode],
        };
      });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [pathname, mediationMode]);

  // Automatically switch unmodified preset transcripts when toggling ENG/KOR before starting.
  useEffect(() => {
    if (hasStartedSession || analysis) return;
    const matched = TRANSCRIPT_PRESETS.find(
      (p) => p.transcriptKo === transcript || p.transcriptEn === transcript,
    );
    if (!matched) return;
    const targetTranscript =
      lang === "ko" ? matched.transcriptKo : matched.transcriptEn;
    if (transcript === targetTranscript) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setTranscriptState(targetTranscript);
    if (
      focusPerson === matched.defaultFocusKo ||
      focusPerson === matched.defaultFocusEn
    ) {
      setFocusPerson(
        lang === "ko" ? matched.defaultFocusKo : matched.defaultFocusEn,
      );
    }
    if (
      meetingGoal === matched.meetingGoalKo ||
      meetingGoal === matched.meetingGoalEn
    ) {
      setMeetingGoal(
        lang === "ko" ? matched.meetingGoalKo : matched.meetingGoalEn,
      );
    }
    if (role === matched.roleKo || role === matched.roleEn) {
      setRole(lang === "ko" ? matched.roleKo : matched.roleEn);
    }
    if (hierarchy === matched.hierarchyKo || hierarchy === matched.hierarchyEn) {
      setHierarchy(lang === "ko" ? matched.hierarchyKo : matched.hierarchyEn);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [lang, transcript, focusPerson, meetingGoal, role, hierarchy, hasStartedSession, analysis]);

  // Persist session only (transcripts are sensitive — never localStorage).
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      const payload: PersistShape = {
        presetId,
        focusPerson,
        transcript,
        meetingGoal,
        role,
        hierarchy,
        mirrorMode,
        mediationMode,
        pureBlindMode,
        teamPackets,
        teamPacketsSimulated,
        mediatedOverrides,
        mediatedRoomIllusion,
        isResearchMode,
        studyCondition,
        participantId,
        teamId,
        telemetry,
        hasStartedSession,
        prediction,
        pinJots,
        carriedBridges,
        rawRevealConsented,
        facilitatorUnlocked,
        postProbe,
        withinModeProbe,
        uiFlags,
        analysis,
        activeMomentId,
        activeTurnId,
        reflections,
        selfFlaggedNotes,
        touchedSinceCompose: Array.from(touchedSinceCompose),
        chosenTriggerId,
        customWhenCue,
        customThenMove,
        checkIn,
        followUpTranscript,
        followUpReport,
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    presetId,
    focusPerson,
    transcript,
    meetingGoal,
    role,
    hierarchy,
    mirrorMode,
    mediationMode,
    pureBlindMode,
    teamPackets,
    teamPacketsSimulated,
    mediatedOverrides,
    mediatedRoomIllusion,
    isResearchMode,
    studyCondition,
    participantId,
    teamId,
    telemetry,
    hasStartedSession,
    prediction,
    pinJots,
    carriedBridges,
    rawRevealConsented,
    facilitatorUnlocked,
    postProbe,
    withinModeProbe,
    uiFlags,
    analysis,
    activeMomentId,
    activeTurnId,
    reflections,
    selfFlaggedNotes,
    touchedSinceCompose,
    chosenTriggerId,
    customWhenCue,
    customThenMove,
    checkIn,
    followUpTranscript,
    followUpReport,
  ]);

  const parsedTranscript = useMemo(
    () => parseTranscript(transcript),
    [transcript],
  );

  const transcriptHash = useMemo(
    () => computeTranscriptHash(parsedTranscript.turns),
    [parsedTranscript.turns],
  );

  const setTranscript = useCallback(
    (nextTranscript: string) => {
      setTranscriptState(nextTranscript);
      const nextHash = computeTranscriptHash(parseTranscript(nextTranscript).turns);
      if (nextHash !== transcriptHash) {
        setTeamPackets([]);
        setTeamPacketsSimulated(false);
        setMediatedOverrides({});
        setMediatedRoomIllusion(null);
      }
    },
    [transcriptHash],
  );

  const calibration = useMemo(() => {
    if (!analysis) return null;
    return computeCalibrationGap(prediction, analysis, parsedTranscript.turns);
  }, [analysis, prediction, parsedTranscript.turns]);

  const selfPacket = useMemo(() => {
    if (!hasStartedSession || parsedTranscript.turns.length === 0) return null;
    return createBlindPinPacket({
      turns: parsedTranscript.turns,
      speaker: focusPerson,
      prediction,
    });
  }, [hasStartedSession, parsedTranscript.turns, focusPerson, prediction]);

  // F5: Only peer packets matching current transcriptHash and NOT duplicating focusPerson enter live merge
  const validTeamPackets = useMemo(
    () =>
      teamPackets.filter(
        (pkt) =>
          pkt.transcriptHash === transcriptHash &&
          (!focusPerson.trim() || !isSameSpeakerName(pkt.speaker, focusPerson)),
      ),
    [teamPackets, transcriptHash, focusPerson],
  );

  const expectedPeerCount = useMemo(
    () =>
      Math.max(
        1,
        parsedTranscript.speakers.filter(
          (sp) => !focusPerson.trim() || !isSameSpeakerName(sp.name, focusPerson),
        ).length,
      ),
    [parsedTranscript.speakers, focusPerson],
  );

  const rashomonPack = useMemo(() => {
    if (validTeamPackets.length > 0) {
      return buildMergedRashomonPack({
        packets: validTeamPackets,
        selfPacket,
        turns: parsedTranscript.turns,
        analysis,
        lang,
        mediatedOverrides,
        mediatedRoomIllusion,
        origin: teamPacketsSimulated ? "simulated-merged" : "real-merged",
      });
    }
    return getRashomonPack(presetId, parsedTranscript.turns, analysis, lang);
  }, [
    validTeamPackets,
    teamPacketsSimulated,
    selfPacket,
    parsedTranscript.turns,
    analysis,
    lang,
    mediatedOverrides,
    mediatedRoomIllusion,
    presetId,
  ]);

  const rashomonSummary = useMemo(
    () =>
      computeRashomonSummary(
        rashomonPack,
        prediction.markedTurnIds,
        prediction.pinFeels,
        analysis?.focusPerson ?? focusPerson,
      ),
    [
      rashomonPack,
      prediction.markedTurnIds,
      prediction.pinFeels,
      analysis?.focusPerson,
      focusPerson,
    ],
  );

  const activeMoment = useMemo(() => {
    if (!analysis || analysis.moments.length === 0) return null;
    if (!activeMomentId) return analysis.moments[0];
    return (
      analysis.moments.find((m) => m.id === activeMomentId) ??
      analysis.moments[0]
    );
  }, [analysis, activeMomentId]);

  const chosenTrigger = useMemo(() => {
    if (!analysis || !chosenTriggerId) return null;
    return analysis.triggers.find((tr) => tr.id === chosenTriggerId) ?? null;
  }, [analysis, chosenTriggerId]);

  const loadPreset = useCallback(
    (nextPresetId: string) => {
      const preset = TRANSCRIPT_PRESETS.find((p) => p.id === nextPresetId);
      if (!preset) return;
      setPresetId(preset.id);
      setTranscriptState(
        lang === "ko" ? preset.transcriptKo : preset.transcriptEn,
      );
      setFocusPerson(
        lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
      );
      setMeetingGoal(
        lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
      );
      setRole(lang === "ko" ? preset.roleKo : preset.roleEn);
      setHierarchy(lang === "ko" ? preset.hierarchyKo : preset.hierarchyEn);
      setTeamPackets([]);
      setTeamPacketsSimulated(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      analyzeSeqRef.current += 1;
      setIsAnalyzing(false);
      setHasStartedSession(false);
      setAnalysis(null);
      setError("");
    },
    [lang],
  );

  const setMirrorMode = useCallback(
    (mode: MirrorMode) => {
      if (studyCondition !== null) return;
      setMirrorModeState(mode);
    },
    [studyCondition],
  );

  const setMediationMode = useCallback(
    (mode: MediationMode) => {
      setMediationModeState(mode);
      if (mode !== mediationMode) {
        setTelemetry((cur) => ({
          ...cur,
          mediationToggleCount: cur.mediationToggleCount + 1,
          visitedRawPerspectives:
            cur.visitedRawPerspectives || mode === "raw",
        }));
      }
      setWithinModeProbe((cur) =>
        cur.exposureOrder.includes(mode)
          ? cur
          : { ...cur, exposureOrder: [...cur.exposureOrder, mode] },
      );
    },
    [mediationMode],
  );

  const setParticipantId = useCallback(
    (pid: string) => {
      const nextPid = pid;
      setParticipantIdState((prev) => {
        if (prev.trim() !== nextPid.trim()) {
          resetSensitiveStudyGates();
        }
        return nextPid;
      });
    },
    [resetSensitiveStudyGates],
  );

  const setTeamId = useCallback((nextTeamId: string) => {
    setTeamIdState(nextTeamId);
    setTelemetry((t) => ({ ...t, teamId: nextTeamId.trim() }));
  }, []);

  const setStudyCondition = useCallback(
    (cond: StudyCondition, pid?: string) => {
      setStudyConditionState(cond);
      if (cond !== null) {
        setIsResearchMode(true);
      } else {
        const { hasResearchParam } = readUrlStudyParams();
        setIsResearchMode(hasResearchParam);
      }
      resetSensitiveStudyGates();
      if (pid !== undefined) {
        setParticipantIdState(pid.trim());
      }
      if (cond === "C0") {
        setMirrorModeState("solo");
        setPureBlindModeState(false);
      } else if (cond === "C1") {
        setMirrorModeState("solo");
        setPureBlindModeState(true);
      } else if (cond === "C2") {
        setMirrorModeState("rashomon");
        setPureBlindModeState(true);
        setMediationModeState("mediated");
      }
    },
    [resetSensitiveStudyGates],
  );

  const recordContestedBlocked = useCallback(() => {
    setTelemetry((cur) => ({
      ...cur,
      contestedAttemptsBlocked: cur.contestedAttemptsBlocked + 1,
    }));
  }, []);

  const recordBlindRecallCompleted = useCallback(() => {
    setTelemetry((cur) =>
      cur.blindRecallCompletedAt
        ? cur
        : { ...cur, blindRecallCompletedAt: new Date().toISOString() },
    );
  }, []);

  const recordKeyboardScrubUsed = useCallback(() => {
    setTelemetry((cur) =>
      cur.keyboardScrubUsed ? cur : { ...cur, keyboardScrubUsed: true },
    );
  }, []);

  const setPinJot = useCallback((turnId: string, note: string) => {
    const clamped = note.slice(0, 80);
    setPinJots((cur) => {
      const next = { ...cur };
      if (!clamped.trim()) {
        delete next[turnId];
      } else {
        next[turnId] = clamped;
      }
      const nextCount = Object.keys(next).length;
      setTelemetry((t) =>
        t.pinJotCount === nextCount ? t : { ...t, pinJotCount: nextCount },
      );
      return next;
    });
  }, []);

  const toggleCarriedBridge = useCallback((hotspotId: string, text: string) => {
    setCarriedBridges((cur) => {
      const exists = cur.some((b) => b.hotspotId === hotspotId);
      let next: CarriedBridge[];
      if (exists) {
        next = cur.filter((b) => b.hotspotId !== hotspotId);
      } else {
        if (cur.length >= 3) return cur;
        next = [
          ...cur,
          { hotspotId, text: text.trim(), carriedAt: new Date().toISOString() },
        ];
      }
      setTelemetry((t) =>
        t.bridgeCarriedCount === next.length
          ? t
          : { ...t, bridgeCarriedCount: next.length },
      );
      return next;
    });
  }, []);

  const removeCarriedBridge = useCallback((hotspotId: string) => {
    setCarriedBridges((cur) => {
      const next = cur.filter((b) => b.hotspotId !== hotspotId);
      setTelemetry((t) =>
        t.bridgeCarriedCount === next.length
          ? t
          : { ...t, bridgeCarriedCount: next.length },
      );
      return next;
    });
  }, []);

  const setPostProbeItem = useCallback(
    (key: keyof PostProbeState, value: LikertValue) => {
      setPostProbe((cur) => ({ ...cur, [key]: value }));
    },
    [],
  );

  const setWithinModeProbeItem = useCallback(
    (
      mode: MediationMode,
      key: "W1" | "W2" | "W3",
      value: LikertValue,
      hotspotId?: string | null,
    ) => {
      setWithinModeProbe((cur) => ({
        ...cur,
        targetHotspotId:
          cur.targetHotspotId ?? (hotspotId ? hotspotId : null),
        [mode]: {
          ...cur[mode],
          [key]: value,
          answeredAt: new Date().toISOString(),
        },
        exposureOrder: cur.exposureOrder.includes(mode)
          ? cur.exposureOrder
          : [...cur.exposureOrder, mode],
      }));
    },
    [],
  );

  const setUiFlag = useCallback(
    <K extends keyof UiFlags>(key: K, value: UiFlags[K]) => {
      setUiFlags((cur) => (cur[key] === value ? cur : { ...cur, [key]: value }));
    },
    [],
  );

  const exportMyPacket = useCallback((): BlindPinPacket => {
    return createBlindPinPacket({
      turns: parsedTranscript.turns,
      speaker: focusPerson,
      prediction,
    });
  }, [parsedTranscript.turns, focusPerson, prediction]);

  const refreshMediation = useCallback(
    async (packetsOverride?: BlindPinPacket[]): Promise<boolean> => {
      const targetPackets = (packetsOverride ?? validTeamPackets).filter(
        (pkt) =>
          pkt.transcriptHash === transcriptHash &&
          (!focusPerson.trim() || !isSameSpeakerName(pkt.speaker, focusPerson)),
      );
      if (targetPackets.length === 0 || parsedTranscript.turns.length === 0) {
        return false;
      }
      const mergedPreview = buildMergedRashomonPack({
        packets: targetPackets,
        selfPacket,
        turns: parsedTranscript.turns,
        analysis,
        lang,
      });
      if (mergedPreview.hotspots.length === 0) return false;

      setIsMediating(true);
      try {
        const speakerList = Array.from(
          new Set([
            ...parsedTranscript.turns.map((t) => t.speaker),
            ...targetPackets.map((p) => p.speaker),
          ]),
        ).filter((s) => s.trim().length >= 2);

        const stripNames = (txt: string) => {
          let out = txt;
          for (const sp of speakerList) {
            const escaped = sp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            out = out.replace(new RegExp(escaped, "gi"), "participant");
          }
          return out;
        };

        const hotspotsInput = mergedPreview.hotspots.map((h) => ({
          id: h.id,
          timestampStart: h.timestampStart,
          timestampEnd: h.timestampEnd,
          turnIds: h.turnIds,
          divergenceType: h.divergenceType,
          falseConsensusQuote: h.falseConsensusQuote,
          alignedCount: h.reactions.filter((r) => r.feel === "aligned").length,
          unresolvedCount: h.reactions.filter((r) => r.feel === "unresolved")
            .length,
          cutoffCount: h.reactions.filter((r) => r.feel === "cutoff").length,
          anonymizedNotes: h.reactions
            .filter((r) => r.feel !== "aligned" && r.privateRead.trim())
            .map((r) => stripNames(r.privateRead)),
        }));

        const response = await fetch("/api/mediate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript,
            hotspots: hotspotsInput,
            meetingGoal: meetingGoal.trim() || undefined,
            lang,
          }),
        });

        type MediateApiData = {
          roomConsensusIllusion?: string;
          mediations?: Array<{
            hotspotId: string;
            title: string;
            mediatedSummary: string;
            bridgeQuestion: string;
          }>;
        };
        const rawJson = (await response.json().catch(() => null)) as
          | (MediateApiData & { fallback?: MediateApiData })
          | null;
        const payload: MediateApiData | null = response.ok
          ? rawJson
          : rawJson?.fallback ?? null;

        if (!payload?.mediations) {
          return false;
        }

        const nextOverrides: Record<string, MediatedOverride> = {};
        for (const item of payload.mediations) {
          nextOverrides[item.hotspotId] = {
            title: item.title,
            mediatedSummary: item.mediatedSummary,
            bridgeQuestion: item.bridgeQuestion,
          };
        }
        setMediatedOverrides(nextOverrides);
        if (payload.roomConsensusIllusion) {
          setMediatedRoomIllusion(payload.roomConsensusIllusion);
        }
        return true;
      } catch {
        return false;
      } finally {
        setIsMediating(false);
      }
    },
    [
      validTeamPackets,
      transcriptHash,
      focusPerson,
      parsedTranscript.turns,
      selfPacket,
      analysis,
      lang,
      transcript,
      meetingGoal,
    ],
  );

  const importTeamPacket = useCallback(
    (rawInput: string) => {
      const decoded = decodeBlindPinPacket(rawInput);
      if (!decoded.ok) {
        return decoded;
      }
      const pkt = decoded.packet;
      // F5: Reject peer packets duplicating the current focus speaker
      if (focusPerson.trim() && isSameSpeakerName(pkt.speaker, focusPerson)) {
        return {
          ok: false as const,
          error: "self-duplicate",
          selfDuplicate: true,
          speaker: pkt.speaker,
        };
      }
      const hashMismatch = pkt.transcriptHash !== transcriptHash;
      setTeamPackets((cur) => {
        const base = teamPacketsSimulated ? [] : cur;
        const key = pkt.speaker.trim().toLowerCase();
        const filtered = base.filter(
          (p) => p.speaker.trim().toLowerCase() !== key,
        );
        return [...filtered, pkt];
      });
      setTeamPacketsSimulated(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      return { ok: true as const, speaker: pkt.speaker, hashMismatch };
    },
    [transcriptHash, teamPacketsSimulated, focusPerson],
  );

  const removeTeamPacket = useCallback((packetId: string) => {
    setTeamPackets((cur) => {
      const next = cur.filter((p) => p.packetId !== packetId);
      if (next.length === 0) setTeamPacketsSimulated(false);
      return next;
    });
    setMediatedOverrides({});
    setMediatedRoomIllusion(null);
  }, []);

  const clearTeamPackets = useCallback(() => {
    setTeamPackets([]);
    setTeamPacketsSimulated(false);
    setMediatedOverrides({});
    setMediatedRoomIllusion(null);
  }, []);

  const loadDemoTeamPackets = useCallback(() => {
    const demo = createSamplePeerPackets(
      parsedTranscript.turns,
      presetId,
      focusPerson,
      analysis,
      lang,
    );
    setTeamPackets(demo);
    setTeamPacketsSimulated(true);
    setMediatedOverrides({});
    setMediatedRoomIllusion(null);
    void refreshMediation(demo);
  }, [
    parsedTranscript.turns,
    presetId,
    focusPerson,
    analysis,
    lang,
    refreshMediation,
  ]);

  const setPrediction = useCallback((patch: Partial<UserPrediction>) => {
    setPredictionState((cur) => ({ ...cur, ...patch }));
  }, []);

  const setPureBlindMode = useCallback(
    (enabled: boolean) => {
      if (pureBlindMode && !enabled) {
        setTelemetry((cur) => ({
          ...cur,
          peekedTranscriptCount: cur.peekedTranscriptCount + 1,
        }));
      }
      setPureBlindModeState(enabled);
      if (!enabled) {
        setPredictionState((cur) =>
          cur.peekedTranscript ? cur : { ...cur, peekedTranscript: true },
        );
      }
    },
    [pureBlindMode],
  );

  const toggleMarkedTurn = useCallback(
    (turnId: string, feel: PinFeel = "unresolved") => {
      let addedPin = false;
      let removedPin = false;
      setPredictionState((cur) => {
        const exists = cur.markedTurnIds.includes(turnId);
        if (exists) {
          removedPin = true;
        } else {
          addedPin = true;
        }
        const nextMarked = exists
          ? cur.markedTurnIds.filter((id) => id !== turnId)
          : [...cur.markedTurnIds, turnId];
        const nextFeels = { ...cur.pinFeels };
        if (exists) {
          delete nextFeels[turnId];
        } else {
          nextFeels[turnId] = nextFeels[turnId] ?? feel;
        }
        return { ...cur, markedTurnIds: nextMarked, pinFeels: nextFeels };
      });
      if (addedPin) {
        setTelemetry((t) =>
          t.firstPinAt ? t : { ...t, firstPinAt: new Date().toISOString() },
        );
      }
      if (removedPin) {
        setPinJots((cur) => {
          if (!(turnId in cur)) return cur;
          const next = { ...cur };
          delete next[turnId];
          const nextCount = Object.keys(next).length;
          setTelemetry((t) =>
            t.pinJotCount === nextCount ? t : { ...t, pinJotCount: nextCount },
          );
          return next;
        });
      }
    },
    [],
  );

  const setPinFeel = useCallback((turnId: string, feel: PinFeel) => {
    setPredictionState((cur) => ({
      ...cur,
      markedTurnIds: cur.markedTurnIds.includes(turnId)
        ? cur.markedTurnIds
        : [...cur.markedTurnIds, turnId],
      pinFeels: { ...cur.pinFeels, [turnId]: feel },
    }));
    setTelemetry((t) =>
      t.firstPinAt ? t : { ...t, firstPinAt: new Date().toISOString() },
    );
  }, []);

  const runAnalysisRequest = useCallback(
    async (overrides?: AnalysisRequestOverrides): Promise<boolean> => {
      const seq = ++analyzeSeqRef.current;
      const targetTranscript = overrides?.transcript ?? transcript;
      const targetFocusPerson = overrides?.focusPerson ?? focusPerson;
      const targetMeetingGoal = overrides?.meetingGoal ?? meetingGoal;
      const targetRole = overrides?.role ?? role;
      const targetHierarchy = overrides?.hierarchy ?? hierarchy;

      setIsAnalyzing(true);
      setError("");
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: targetTranscript,
            focusPerson: targetFocusPerson,
            meetingGoal: targetMeetingGoal.trim() || undefined,
            role: targetRole.trim() || undefined,
            hierarchy: targetHierarchy.trim() || undefined,
            lang,
          }),
        });
        if (seq !== analyzeSeqRef.current) return false;
        if (!response.ok) {
          const errPayload = (await response.json().catch(() => null)) as {
            fallback?: AnalysisResult;
          } | null;
          if (seq !== analyzeSeqRef.current) return false;
          if (errPayload?.fallback) {
            setAnalysis(errPayload.fallback);
            setActiveMomentId(errPayload.fallback.moments[0]?.id ?? null);
            const firstTrig = errPayload.fallback.triggers[0];
            if (firstTrig) {
              setChosenTriggerId(firstTrig.id);
              setCustomWhenCue(firstTrig.whenCue);
              setCustomThenMove(firstTrig.thenMove);
            }
            return true;
          }
          throw new Error("Analysis request failed");
        }
        const result = (await response.json()) as AnalysisResult;
        if (seq !== analyzeSeqRef.current) return false;
        setAnalysis(result);
        setActiveMomentId(result.moments[0]?.id ?? null);
        const firstTrig = result.triggers[0];
        if (firstTrig) {
          setChosenTriggerId(firstTrig.id);
          setCustomWhenCue(firstTrig.whenCue);
          setCustomThenMove(firstTrig.thenMove);
        }
        return true;
      } catch {
        if (seq !== analyzeSeqRef.current) return false;
        setError("analyze-failed");
        return false;
      } finally {
        if (seq === analyzeSeqRef.current) {
          setIsAnalyzing(false);
        }
      }
    },
    [transcript, focusPerson, meetingGoal, role, hierarchy, lang],
  );

  const retryAnalyze = useCallback(
    () => runAnalysisRequest(),
    [runAnalysisRequest],
  );

  const beginSessionRun = useCallback(() => {
    setHasStartedSession(true);
    setPureBlindModeState(studyCondition === "C0" ? false : true);
    setPredictionState(emptyPrediction());
    setPinJots({});
    setCarriedBridges([]);
    resetSensitiveStudyGates();
    setAnalysis(null);
    setActiveMomentId(null);
    setActiveTurnId(null);
    setReflections({});
    setSelfFlaggedNotes({});
    setTouchedSinceCompose(new Set());
    setChosenTriggerId(null);
    setCustomWhenCue("");
    setCustomThenMove("");
    setCheckInState(INITIAL_CHECK_IN);
    setFollowUpTranscript("");
    setFollowUpReport(null);
    setTelemetry(createInitialTelemetry(teamId.trim()));
    setError("");
  }, [studyCondition, resetSensitiveStudyGates, teamId]);

  const startSession = useCallback(() => {
    beginSessionRun();
    void runAnalysisRequest();
  }, [beginSessionRun, runAnalysisRequest]);

  const startExample = useCallback(
    (targetPresetId: string, customFocus?: string) => {
      const preset = TRANSCRIPT_PRESETS.find((p) => p.id === targetPresetId);
      if (!preset) return;
      const nextTranscript =
        lang === "ko" ? preset.transcriptKo : preset.transcriptEn;
      const nextFocus =
        customFocus?.trim() ||
        (lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn);
      const nextGoal =
        lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn;
      const nextRole = lang === "ko" ? preset.roleKo : preset.roleEn;
      const nextHierarchy =
        lang === "ko" ? preset.hierarchyKo : preset.hierarchyEn;

      setPresetId(preset.id);
      setTranscriptState(nextTranscript);
      setFocusPerson(nextFocus);
      setMeetingGoal(nextGoal);
      setRole(nextRole);
      setHierarchy(nextHierarchy);
      if (studyCondition === null || studyCondition === "C2") {
        setMirrorModeState("rashomon");
      }
      setTeamPackets([]);
      setTeamPacketsSimulated(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      beginSessionRun();
      void runAnalysisRequest({
        transcript: nextTranscript,
        focusPerson: nextFocus,
        meetingGoal: nextGoal,
        role: nextRole,
        hierarchy: nextHierarchy,
      });
    },
    [lang, studyCondition, beginSessionRun, runAnalysisRequest],
  );

  const updateReflection = useCallback(
    (momentId: string, patch: Partial<MomentReflection>) => {
      setReflections((cur) => ({
        ...cur,
        [momentId]: {
          ...(cur[momentId] ?? {
            stance: "unset",
            intent: "",
            context: "",
            refined: false,
          }),
          ...patch,
        },
      }));
    },
    [],
  );

  const setSelfFlaggedNote = useCallback((turnId: string, note: string) => {
    setSelfFlaggedNotes((cur) => ({ ...cur, [turnId]: note }));
  }, []);

  const refineMoment = useCallback(
    async (momentId: string) => {
      if (!analysis) return;
      const moment = analysis.moments.find((m) => m.id === momentId);
      if (!moment) return;

      const reflection = reflections[momentId];
      const stance = reflection?.stance ?? "unset";
      if (stance === "unset") return;

      setIsRefining((cur) => ({ ...cur, [momentId]: true }));

      try {
        const response = await fetch("/api/refine", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "refine-moment",
            moment,
            stance,
            chosenIntent: reflection?.intent ?? "",
            userContext: reflection?.context ?? "",
            focusPerson: analysis.focusPerson,
            lang,
          }),
        });

        let refined: {
          observation: string;
          otherSpeakerShift: string;
          refinedDyadPattern: string;
          refinedConfidence: "low" | "medium" | "high";
        } | null = null;

        if (!response.ok) {
          const errData = (await response.json().catch(() => null)) as {
            fallback?: {
              observation: string;
              otherSpeakerShift: string;
              refinedDyadPattern: string;
              refinedConfidence: "low" | "medium" | "high";
            };
          } | null;
          if (errData?.fallback) {
            refined = errData.fallback;
          } else {
            throw new Error("Refinement failed");
          }
        } else {
          refined = (await response.json()) as {
            observation: string;
            otherSpeakerShift: string;
            refinedDyadPattern: string;
            refinedConfidence: "low" | "medium" | "high";
          };
        }

        if (!refined) return;

        setAnalysis((cur) => {
          if (!cur) return cur;
          return {
            ...cur,
            moments: cur.moments.map((m) =>
              m.id === momentId
                ? {
                    ...m,
                    observation: refined.observation,
                    otherSpeakerShift: refined.otherSpeakerShift,
                    internalAnalysis: {
                      ...m.internalAnalysis,
                      tkiDyadPattern: refined.refinedDyadPattern,
                      confidence: refined.refinedConfidence,
                    },
                  }
                : m,
            ),
          };
        });

        updateReflection(momentId, { refined: true });
        const submittedContext = reflection?.context ?? "";
        const lowEffort =
          stance === "contested" && isLowEffortRationale(submittedContext);
        const totalCitations = Object.entries({
          ...reflections,
          [momentId]: {
            ...(reflection ?? {
              stance,
              intent: "",
              context: "",
              refined: true,
            }),
            refined: true,
          },
        }).reduce((acc, [, r]) => {
          if (!r.refined) return acc;
          return acc + extractCitationTimestamps(r.context ?? "").length;
        }, 0);
        setTelemetry((t) => ({
          ...t,
          citationCount: totalCitations,
          lowEffortSubmitCount: lowEffort
            ? t.lowEffortSubmitCount + 1
            : t.lowEffortSubmitCount,
        }));
        setTouchedSinceCompose((cur) => {
          const next = new Set(cur);
          next.add(momentId);
          return next;
        });
      } catch {
        // retain prior moment state on error
      } finally {
        setIsRefining((cur) => ({ ...cur, [momentId]: false }));
      }
    },
    [analysis, reflections, updateReflection, lang],
  );

  const recomposePortrait = useCallback(async () => {
    if (!analysis) return;
    setIsRecomposing(true);
    try {
      // F8: Exclude unapplied or under-8-char contested drafts from recompose-portrait
      const userInterpretations = Object.fromEntries(
        Object.entries(reflections)
          .filter(([, v]) => {
            if (v.stance === "unset") return false;
            if (v.stance === "contested") {
              return (
                v.refined === true &&
                stripCitationTokens(v.context).length >= 8
              );
            }
            return true;
          })
          .map(([id, v]) => [
            id,
            {
              stance: v.stance as Exclude<MomentStance, "unset">,
              intent: v.intent,
              context: v.context,
            },
          ]),
      );

      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "recompose-portrait",
          focusPerson: analysis.focusPerson,
          moments: analysis.moments,
          userInterpretations,
          currentPortrait: analysis.collaboratorPortrait,
          currentTriggers: analysis.triggers,
          lang,
        }),
      });

      let result: {
        collaboratorPortrait: CollaboratorPortrait;
        triggers: NextMoveTrigger[];
      } | null = null;

      if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as {
          fallback?: {
            collaboratorPortrait: CollaboratorPortrait;
            triggers: NextMoveTrigger[];
          };
        } | null;
        if (errData?.fallback) {
          result = errData.fallback;
        } else {
          throw new Error("Recompose failed");
        }
      } else {
        result = (await response.json()) as {
          collaboratorPortrait: CollaboratorPortrait;
          triggers: NextMoveTrigger[];
        };
      }

      if (!result) return;

      setAnalysis((cur) =>
        cur
          ? {
              ...cur,
              collaboratorPortrait: result.collaboratorPortrait,
              triggers: result.triggers,
            }
          : cur,
      );
      setTouchedSinceCompose(new Set());
      if (result.triggers.length > 0) {
        const keepCurrent = chosenTriggerId
          ? result.triggers.find((t) => t.id === chosenTriggerId)
          : undefined;
        const nextTrig = keepCurrent ?? result.triggers[0];
        setChosenTriggerId(nextTrig.id);
        setCustomWhenCue(nextTrig.whenCue);
        setCustomThenMove(nextTrig.thenMove);
      }
    } catch {
      // retain existing portrait on error
    } finally {
      setIsRecomposing(false);
    }
  }, [analysis, reflections, chosenTriggerId, lang]);

  const selectTrigger = useCallback(
    (id: string | null) => {
      setChosenTriggerId(id);
      if (!id || !analysis) return;
      const found = analysis.triggers.find((tr) => tr.id === id);
      if (found) {
        setCustomWhenCue(found.whenCue);
        setCustomThenMove(found.thenMove);
      }
    },
    [analysis],
  );

  const setCheckIn = useCallback((patch: Partial<CheckInState>) => {
    setCheckInState((cur) => ({ ...cur, ...patch }));
  }, []);

  const checkFollowUp = useCallback(async () => {
    if (!chosenTrigger || !followUpTranscript.trim()) return;
    setIsCheckingFollowUp(true);
    try {
      const effectiveTrigger: NextMoveTrigger = {
        ...chosenTrigger,
        whenCue: customWhenCue.trim() || chosenTrigger.whenCue,
        thenMove: customThenMove.trim() || chosenTrigger.thenMove,
      };
      const response = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chosenTrigger: effectiveTrigger,
          laterTranscript: followUpTranscript,
          focusPerson: analysis?.focusPerson ?? focusPerson,
          lang,
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as {
          fallback?: FollowUpReport;
        } | null;
        if (errData?.fallback) {
          setFollowUpReport(errData.fallback);
          return;
        }
        throw new Error("Follow-up failed");
      }
      const report = (await response.json()) as FollowUpReport;
      setFollowUpReport(report);
    } catch {
      setFollowUpReport(null);
    } finally {
      setIsCheckingFollowUp(false);
    }
  }, [
    chosenTrigger,
    customWhenCue,
    customThenMove,
    followUpTranscript,
    analysis,
    focusPerson,
    lang,
  ]);

  const buildStudyTelemetryExport = useCallback((): StudyTelemetryExport => {
    const contestedAuditTrail = Object.entries(reflections)
      .filter(([, r]) => r.stance === "contested")
      .map(([momentId, r]) => {
        const m = analysis?.moments.find((item) => item.id === momentId);
        return {
          momentId,
          timestamp: m ? `${m.timestampStart}-${m.timestampEnd}` : "",
          title: m?.title ?? momentId,
          counterRationale: r.context.trim() || r.intent.trim(),
          applied: Boolean(r.refined),
        };
      });

    const packOrigin: PackOrigin =
      rashomonPack.origin ??
      (validTeamPackets.length > 0
        ? teamPacketsSimulated
          ? "simulated-merged"
          : "real-merged"
        : "preset");

    const sessionId = telemetry.sessionId || createSessionId();
    const resolvedTeamId = teamId.trim() || telemetry.teamId || "";

    const telemetrySnapshot: StudyTelemetry = {
      ...telemetry,
      sessionId,
      teamId: resolvedTeamId,
      pinJotCount: Object.keys(pinJots).length,
      bridgeCarriedCount: carriedBridges.length,
      packOrigin,
    };

    return {
      exportedAt: new Date().toISOString(),
      version: "mm-study-v1",
      sessionId,
      teamId: resolvedTeamId,
      studyCondition,
      participantId,
      lang,
      presetId,
      transcriptHash,
      turnCount: parsedTranscript.turns.length,
      focusPerson: analysis?.focusPerson ?? focusPerson,
      mirrorMode,
      mediationMode,
      packOrigin,
      mergedTeamPacketCount: validTeamPackets.length,
      prediction,
      calibration,
      rashomonSummary,
      reflections,
      contestedAuditTrail,
      chosenTrigger: chosenTrigger
        ? {
            id: chosenTrigger.id,
            whenCue: customWhenCue.trim() || chosenTrigger.whenCue,
            thenMove: customThenMove.trim() || chosenTrigger.thenMove,
          }
        : null,
      checkIn,
      postProbe,
      withinModeProbe,
      telemetry: telemetrySnapshot,
    };
  }, [
    reflections,
    analysis,
    rashomonPack.origin,
    validTeamPackets.length,
    teamPacketsSimulated,
    telemetry,
    teamId,
    pinJots,
    carriedBridges.length,
    studyCondition,
    participantId,
    lang,
    presetId,
    transcriptHash,
    parsedTranscript.turns.length,
    focusPerson,
    mirrorMode,
    mediationMode,
    prediction,
    calibration,
    rashomonSummary,
    chosenTrigger,
    customWhenCue,
    customThenMove,
    checkIn,
    postProbe,
    withinModeProbe,
  ]);

  const hasResumableSession =
    hasStartedSession ||
    Boolean(analysis) ||
    prediction.markedTurnIds.length > 0;

  const resumeRoute: "/predict" | "/mirror" | "/takeaway" | null = useMemo(() => {
    if (!hasResumableSession) return null;
    if (
      chosenTriggerId !== null &&
      (Object.values(reflections).some((r) => r.refined) || checkIn.saved)
    ) {
      return "/takeaway";
    }
    if (
      analysis !== null &&
      (studyCondition === "C0" ||
        prediction.markedTurnIds.length > 0 ||
        prediction.predictedDissentClosed !== null)
    ) {
      return "/mirror";
    }
    return "/predict";
  }, [
    hasResumableSession,
    chosenTriggerId,
    reflections,
    checkIn.saved,
    analysis,
    studyCondition,
    prediction.markedTurnIds.length,
    prediction.predictedDissentClosed,
  ]);

  const resetSession = useCallback(() => {
    analyzeSeqRef.current += 1;
    setIsAnalyzing(false);
    const { hasResearchParam, urlCond } = readUrlStudyParams();
    setIsResearchMode(
      hasResearchParam || urlCond !== null || studyCondition !== null,
    );
    setHasStartedSession(false);
    setPureBlindModeState(studyCondition === "C0" ? false : true);
    setPredictionState(emptyPrediction());
    setPinJots({});
    setCarriedBridges([]);
    resetSensitiveStudyGates();
    setUiFlags(createInitialUiFlags());
    setAnalysis(null);
    setActiveMomentId(null);
    setActiveTurnId(null);
    setReflections({});
    setSelfFlaggedNotes({});
    setTouchedSinceCompose(new Set());
    setChosenTriggerId(null);
    setCustomWhenCue("");
    setCustomThenMove("");
    setCheckInState(INITIAL_CHECK_IN);
    setFollowUpTranscript("");
    setFollowUpReport(null);
    setTeamPackets([]);
    setTeamPacketsSimulated(false);
    setMediatedOverrides({});
    setMediatedRoomIllusion(null);
    setTelemetry(createInitialTelemetry(teamId.trim()));
    setError("");
  }, [studyCondition, resetSensitiveStudyGates, teamId]);

  const value: MeetingMirrorContextValue = {
    presetId,
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    parsedTranscript,
    transcriptHash,
    meetingGoal,
    setMeetingGoal,
    role,
    setRole,
    hierarchy,
    setHierarchy,
    mirrorMode,
    setMirrorMode,
    mediationMode,
    setMediationMode,
    pureBlindMode,
    setPureBlindMode,
    isResearchMode,
    studyCondition,
    setStudyCondition,
    participantId,
    setParticipantId,
    teamId,
    setTeamId,
    telemetry,
    recordContestedBlocked,
    recordBlindRecallCompleted,
    recordKeyboardScrubUsed,
    buildStudyTelemetryExport,
    rawRevealConsented,
    setRawRevealConsented,
    facilitatorUnlocked,
    setFacilitatorUnlocked,
    teamPacketsSimulated,
    validTeamPackets,
    expectedPeerCount,
    pinJots,
    setPinJot,
    carriedBridges,
    toggleCarriedBridge,
    removeCarriedBridge,
    postProbe,
    setPostProbeItem,
    withinModeProbe,
    setWithinModeProbeItem,
    uiFlags,
    setUiFlag,
    teamPackets,
    isMediating,
    exportMyPacket,
    importTeamPacket,
    removeTeamPacket,
    clearTeamPackets,
    loadDemoTeamPackets,
    refreshMediation,
    hasStartedSession,
    isHydrated,
    hasResumableSession,
    resumeRoute,
    prediction,
    setPrediction,
    toggleMarkedTurn,
    setPinFeel,
    analysis,
    calibration,
    rashomonPack,
    rashomonSummary,
    activeMomentId,
    setActiveMomentId,
    activeMoment,
    activeTurnId,
    setActiveTurnId,
    reflections,
    updateReflection,
    selfFlaggedNotes,
    setSelfFlaggedNote,
    touchedSinceCompose,
    chosenTriggerId,
    chosenTrigger,
    selectTrigger,
    customWhenCue,
    setCustomWhenCue,
    customThenMove,
    setCustomThenMove,
    checkIn,
    setCheckIn,
    followUpTranscript,
    setFollowUpTranscript,
    followUpReport,
    isAnalyzing,
    isRefining,
    isRecomposing,
    isCheckingFollowUp,
    error,
    loadPreset,
    startSession,
    startExample,
    retryAnalyze,
    refineMoment,
    recomposePortrait,
    checkFollowUp,
    resetSession,
  };

  return (
    <MeetingMirrorContext.Provider value={value}>
      {children}
    </MeetingMirrorContext.Provider>
  );
}

export function useMeetingMirror(): MeetingMirrorContextValue {
  const ctx = useContext(MeetingMirrorContext);
  if (!ctx) {
    throw new Error(
      "useMeetingMirror must be used within MeetingMirrorProvider",
    );
  }
  return ctx;
}
