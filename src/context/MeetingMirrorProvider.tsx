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
  computeDraftBoundRowSignature,
  computeMinutesHash,
  computeRashomonSummary,
  computeRecheckSignature,
  computeRowRecheckSignature,
  computeTranscriptHash,
  createBlindPinPacket,
  createSamplePeerPackets,
  decodeBlindPinPacket,
  encodePacketCode,
  getRashomonPack,
  type BlindPinPacket,
  type ConditionalActionStance,
  type MediatedOverride,
  type MediationMode,
  type MirrorMode,
  type PacketActionPolarity,
  type PinFeel,
  type RashomonSummary,
  type ScenarioRashomonPack,
} from "@/lib/rashomon";
import {
  buildDecisionLedger,
  buildMeetingBrief,
  buildNotesOnlyDecisionLedger,
  buildRowVerificationState,
  buildTurnDotMap,
  computeRowCollisions,
  computeSessionStartTelemetryCount,
  computeTranscriptSwitchPatch,
  evaluateExecutionCompatibility,
  evaluateRowRepairState,
  extractNeutralTopics,
  getAttendeeProfiles,
  getPresetBriefBundle,
  getRowCounterfactuals,
  getSamplePeerProbeStances,
  getTopicConditionalProbe,
  getTopicExecutionSpec,
  inferRequiredStanceForRow,
  parseActualMinutesLines,
  sanitizeStudyExportFields,
  shouldResetOnIdentitySwitch,
  type AttendeeProfile,
  type CollisionDimension,
  type ConditionOrigin,
  type CounterfactualOption,
  type CustomAttendeeRoleInput,
  type DecisionLedgerRow,
  type DecisionResolutionRecord,
  type EvidenceSourceKind,
  type ExecutionCompatibilityResult,
  type ExecutionCompatibilityStatus,
  type MeetingBrief,
  type MeetingDotMap,
  type NextActionPlan,
  type RowCollisionKind,
  type RowCollisionResult,
  type RowVerificationState,
  type SanitizedStudyAuditItem,
  type SanitizedStudyCheckIn,
  type SanitizedStudyReflection,
  type SanitizedStudyTrigger,
  type TopicActionOption,
  type TopicChapter,
  type TopicConditionalProbe,
  type TopicDotGroup,
  type TopicFeel,
  type TurnDotItem,
  type TurnDotState,
  type TwoWayReading,
  type VerificationStage,
} from "@/lib/ledger";
import {
  buildDynamicProbeFallback,
  buildGroupFramingView,
  buildPersonalMirrorReport,
  computeProbeInputHash,
  PROBE_VERSION,
  type CalibrationOutcome,
  type ComparisonBasis,
  type ConfidenceLevel,
  type DynamicProbeResponse,
  type DynamicProbeRow,
  type GroupFramingMode,
  type GroupFramingView,
  type PersonalCalibrationCard,
  type PersonalHabitDraft,
  type RoomBelief,
  type RoomExpectation,
  type SplitMirrorLens,
  type StudyViewMode,
} from "@/lib/personal";
import {
  analyzeNextMeetingDrift,
  buildCurrentContinuityRecord,
  evaluateLiveMinutesRewrite,
  getWeek2DemoPreset,
  type NextMeetingDriftReport,
  type RealityCheckOutcome,
  type SessionContinuityRecord,
} from "@/lib/continuity";
import { useLang } from "@/i18n/LanguageProvider";

export type {
  AttendeeProfile,
  CalibrationOutcome,
  CollisionDimension,
  ComparisonBasis,
  ConditionOrigin,
  ConditionalActionStance,
  ConfidenceLevel,
  CounterfactualOption,
  CustomAttendeeRoleInput,
  DecisionLedgerRow,
  DecisionResolutionRecord,
  DynamicProbeResponse,
  DynamicProbeRow,
  EvidenceSourceKind,
  ExecutionCompatibilityResult,
  ExecutionCompatibilityStatus,
  GroupFramingMode,
  GroupFramingView,
  MeetingBrief,
  MeetingDotMap,
  NextActionPlan,
  NextMeetingDriftReport,
  PersonalCalibrationCard,
  PersonalHabitDraft,
  RealityCheckOutcome,
  RoomBelief,
  RoomExpectation,
  RowCollisionKind,
  RowCollisionResult,
  RowVerificationState,
  SessionContinuityRecord,
  SplitMirrorLens,
  StudyViewMode,
  TopicActionOption,
  TopicChapter,
  TopicConditionalProbe,
  TopicDotGroup,
  TopicFeel,
  TurnDotItem,
  TurnDotState,
  TwoWayReading,
  VerificationStage,
};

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
  topicRecallCount: number;
  unsureTopicCount: number;
  nextActionPlan: NextActionPlan;
  exampleSkimOpenedCount: number;
  ledgerCopiedCount: number;
  patchCopiedCount: number;
  followUpCopiedCount: number;
  lastFollowUpCopyMeta: string | null;
  resolvedDecisionCount: number;
  xrayDemoToggledCount: number;
  patchToggledCount: number;
  counterfactualSwitchedCount: number;
};

export type ExecutionVerificationTelemetry = {
  observedConflictCount: number;
  recheckResolvedCount: number;
  executionConflictRate: number | null;
};

export type SplitMirrorConfidenceBucket = {
  total: number;
  blindSpot: number;
  calibrated: number;
};

export type SplitMirrorTelemetry = {
  framingMode: GroupFramingMode;
  framingExplicit: boolean;
  studyViewMode: StudyViewMode;
  minutesSourceKind: "actual-minutes" | "draft-extracted";
  roomExpectationsCount: number;
  validCalibrationCount: number;
  blindSpotCount: number;
  byConfidence: Record<"50" | "75" | "90", SplitMirrorConfidenceBucket>;
  personalViewVisits: number;
  savedIntentionCount: number;
  observedHabitUsedCount: number;
  selfMarkedRowCount: number;
  teamRecheckedRowCount: number;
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
  reflections: Record<string, SanitizedStudyReflection>;
  contestedAuditTrail: SanitizedStudyAuditItem[];
  chosenTrigger: SanitizedStudyTrigger | null;
  checkIn: SanitizedStudyCheckIn;
  postProbe: PostProbeState;
  withinModeProbe: WithinModeProbeState;
  telemetry: StudyTelemetry;
  executionVerification?: ExecutionVerificationTelemetry;
  splitMirror?: SplitMirrorTelemetry;
};

const STORAGE_KEY = "meetingmirror:v7";
const LEGACY_STORAGE_KEY_V6 = "meetingmirror:v6";
const LEGACY_STORAGE_KEY_V5 = "meetingmirror:v5";
const LEGACY_STORAGE_KEY_V4 = "meetingmirror:v4";
const LEGACY_STORAGE_KEY_V3 = "meetingmirror:v3";

function isConditionalActionStanceValue(
  v: unknown,
): v is ConditionalActionStance {
  return (
    v === "proceed" ||
    v === "gate" ||
    v === "clarify" ||
    v === "out-of-scope"
  );
}

function sanitizeStoredProbeMap(
  raw: unknown,
): Record<string, ConditionalActionStance> {
  const out: Record<string, ConditionalActionStance> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k.trim() && isConditionalActionStanceValue(v)) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeStoredRoomExpectations(
  raw: unknown,
): Record<string, RoomExpectation> {
  const out: Record<string, RoomExpectation> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k.trim() || !v || typeof v !== "object" || Array.isArray(v)) continue;
    const obj = v as Partial<RoomExpectation>;
    const belief: RoomBelief | null =
      obj.belief === "same" ||
      obj.belief === "different" ||
      obj.belief === "unsure"
        ? obj.belief
        : null;
    if (!belief) continue;
    const confidence: ConfidenceLevel =
      belief === "unsure"
        ? 50
        : obj.confidence === 90 || obj.confidence === 75 || obj.confidence === 50
          ? obj.confidence
          : 50;
    const timing: RoomExpectation["timing"] =
      obj.timing === "before-mirror" ? "before-mirror" : "after-mirror";
    out[k] = { belief, confidence, timing };
  }
  return out;
}

function sanitizeStoredPersonalHabits(
  raw: unknown,
): Record<string, PersonalHabitDraft> {
  const out: Record<string, PersonalHabitDraft> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k.trim() || !v || typeof v !== "object" || Array.isArray(v)) continue;
    const obj = v as Partial<PersonalHabitDraft>;
    const observedUse: PersonalHabitDraft["observedUse"] =
      obj.observedUse === "used" ||
      obj.observedUse === "skipped" ||
      obj.observedUse === "unset"
        ? obj.observedUse
        : "unset";
    out[k] = {
      rowId: typeof obj.rowId === "string" && obj.rowId.trim() ? obj.rowId : k,
      phrase: typeof obj.phrase === "string" ? obj.phrase : "",
      savedIntention: Boolean(obj.savedIntention),
      observedUse,
      updatedAt:
        typeof obj.updatedAt === "string" && obj.updatedAt
          ? obj.updatedAt
          : new Date(0).toISOString(),
    };
  }
  return out;
}

function sanitizeStoredStringMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k.trim() && typeof v === "string" && v.trim()) {
      out[k] = v.trim();
    }
  }
  return out;
}

function sanitizeStoredBoolMap(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k.trim() && typeof v === "boolean") {
      out[k] = v;
    }
  }
  return out;
}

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
  urlFraming: GroupFramingMode | null;
  urlViews: StudyViewMode | null;
} {
  if (typeof window === "undefined") {
    return {
      hasResearchParam: false,
      urlCond: null,
      urlPid: "",
      urlTeam: "",
      urlFraming: null,
      urlViews: null,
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
    const rawFraming = params.get("framing")?.trim().toLowerCase();
    const urlFraming: GroupFramingMode | null =
      rawFraming === "raw" ||
      rawFraming === "anon" ||
      rawFraming === "artifact"
        ? rawFraming
        : null;
    const rawViews = params.get("views")?.trim().toLowerCase();
    const urlViews: StudyViewMode | null =
      rawViews === "split" || rawViews === "group-only" ? rawViews : null;
    return {
      hasResearchParam: rawMode === "research",
      urlCond,
      urlPid: params.get("pid")?.trim() ?? "",
      urlTeam: params.get("team")?.trim() ?? "",
      urlFraming,
      urlViews,
    };
  } catch {
    return {
      hasResearchParam: false,
      urlCond: null,
      urlPid: "",
      urlTeam: "",
      urlFraming: null,
      urlViews: null,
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
    topicRecallCount: 0,
    unsureTopicCount: 0,
    nextActionPlan: "unset",
    exampleSkimOpenedCount: 0,
    ledgerCopiedCount: 0,
    patchCopiedCount: 0,
    followUpCopiedCount: 0,
    lastFollowUpCopyMeta: null,
    resolvedDecisionCount: 0,
    xrayDemoToggledCount: 0,
    patchToggledCount: 0,
    counterfactualSwitchedCount: 0,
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
  decisionNeeded: string;
  role: string;
  hierarchy: string;
  customAttendeeRoles: Record<string, CustomAttendeeRoleInput>;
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
  topicFeels: Record<string, TopicFeel>;
  topicActionChoices: Record<string, string>;
  nextActionPlan: NextActionPlan;
  nextActionNote: string;
  decisionResolutions: Record<string, DecisionResolutionRecord>;
  followUpDraftOverrides: Record<string, string>;
  selectedCounterfactuals: Record<string, string>;
  customMinutesRewrites: Record<string, string>;
  attachedQuestions?: Record<string, string>;
  realityChecks: Record<string, RealityCheckOutcome>;
  nextMeetingDraft: string;
  nextMeetingIsDemo: boolean;
  nextMeetingDriftActive: boolean;
  sessionHistory: SessionContinuityRecord[];
  showSampleTeamHistory: boolean;
  conditionalProbes: Record<string, ConditionalActionStance>;
  recheckProbes: Record<string, ConditionalActionStance>;
  recheckPrereqOwners?: Record<string, boolean>;
  recheckPackets: BlindPinPacket[];
  samplePeerProbesActive: boolean;
  actualMinutes: string;
  roomExpectations: Record<string, RoomExpectation>;
  roomExpectationsFrozenAt: string | null;
  preMirrorTopicActions: Record<string, string>;
  preMirrorConditionalProbes?: Record<string, ConditionalActionStance>;
  personalHabits: Record<string, PersonalHabitDraft>;
  activeMirrorLens: SplitMirrorLens;
  groupFramingMode: GroupFramingMode;
  groupFramingExplicit: boolean;
  studyViewMode: StudyViewMode;
  recheckProbeDraftSigs: Record<string, string>;
  personalViewVisits: number;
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
  decisionNeeded: string;
  setDecisionNeeded: (value: string) => void;
  role: string;
  setRole: (value: string) => void;
  hierarchy: string;
  setHierarchy: (value: string) => void;
  customAttendeeRoles: Record<string, CustomAttendeeRoleInput>;
  setCustomAttendeeRole: (
    speaker: string,
    input: CustomAttendeeRoleInput,
  ) => void;
  meetingBrief: MeetingBrief;
  attendeeProfiles: AttendeeProfile[];
  focusProfile: AttendeeProfile;
  topics: TopicChapter[];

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
  recordExampleSkimOpened: () => void;
  recordXrayDemoToggled: () => void;
  recordRepairCopy: (
    kind: "ledger" | "patch" | "followup",
    meta?: string,
  ) => void;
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
  topicFeels: Record<string, TopicFeel>;
  setTopicFeel: (topicId: string, feel: TopicFeel) => void;
  topicActionChoices: Record<string, string>;
  setTopicActionChoice: (topicId: string, optionId: string) => void;
  nextActionPlan: NextActionPlan;
  setNextActionPlan: (plan: NextActionPlan) => void;
  nextActionNote: string;
  setNextActionNote: (note: string) => void;

  analysis: AnalysisResult | null;
  calibration: CalibrationSummary | null;
  rashomonPack: ScenarioRashomonPack;
  rashomonSummary: RashomonSummary;
  recallDecisionLedger: DecisionLedgerRow[];
  decisionLedger: DecisionLedgerRow[];
  rowCollisions: RowCollisionResult[];
  orderedRowCollisions: RowCollisionResult[];
  selectedCounterfactuals: Record<string, string>;
  selectCounterfactual: (
    conditionId: string,
    counterfactualId: string | null,
  ) => void;
  toggleCounterfactual: (
    conditionId: string,
    counterfactualId: string,
  ) => void;
  applyRecommendedFixes: () => void;
  clearAllFixes: () => void;
  activePatchCount: number;
  inspectorSelection: { rowId: string; turnId?: string | null } | null;
  setInspectorSelection: (
    selection: { rowId: string; turnId?: string | null } | null,
  ) => void;
  decisionResolutions: Record<string, DecisionResolutionRecord>;
  setDecisionResolution: (
    rowId: string,
    patch: Partial<DecisionResolutionRecord>,
  ) => void;
  followUpDraftOverrides: Record<string, string>;
  setFollowUpDraftOverride: (key: string, text: string | null) => void;
  customMinutesRewrites: Record<string, string>;
  setCustomMinutesRewrite: (rowId: string, text: string | null) => void;
  attachedQuestions: Record<string, string>;
  setAttachedQuestion: (rowId: string, question: string | null) => void;
  isNotesOnlySession: boolean;
  realityChecks: Record<string, RealityCheckOutcome>;
  setRealityCheck: (conditionId: string, outcome: RealityCheckOutcome) => void;
  nextMeetingDraft: string;
  setNextMeetingDraft: (text: string) => void;
  nextMeetingIsDemo: boolean;
  nextMeetingDrift: NextMeetingDriftReport | null;
  loadWeek2Demo: () => void;
  runNextMeetingDrift: (customTranscript?: string) => void;
  clearNextMeetingDrift: () => void;
  sessionHistory: SessionContinuityRecord[];
  saveCurrentMeetingToSessionHistory: () => void;
  clearSessionHistory: () => void;
  showSampleTeamHistory: boolean;
  setShowSampleTeamHistory: (on: boolean) => void;
  conditionalProbes: Record<string, ConditionalActionStance>;
  setConditionalProbe: (
    rowId: string,
    stance: ConditionalActionStance | null,
  ) => void;
  recheckProbes: Record<string, ConditionalActionStance>;
  setRecheckProbe: (
    rowId: string,
    stance: ConditionalActionStance | null,
  ) => void;
  recheckPrereqOwners: Record<string, boolean>;
  setRecheckPrereqOwner: (rowId: string, owns: boolean) => void;
  recheckPackets: BlindPinPacket[];
  validRecheckPackets: BlindPinPacket[];
  importRecheckPacketCode: (
    code: string,
  ) =>
    | {
        ok: true;
        speaker: string;
        hashMismatch: boolean;
        signatureMismatch: boolean;
      }
    | {
        ok: false;
        error: string;
        selfDuplicate?: boolean;
        emptyRecheck?: boolean;
        speaker?: string;
      };
  clearRecheckPackets: () => void;
  exportRecheckPacketCode: () => string;
  samplePeerProbesActive: boolean;
  setSamplePeerProbesActive: (on: boolean) => void;
  dotMap: MeetingDotMap;
  rowVerificationStates: Record<string, RowVerificationState>;
  rowCompatibilities: Record<
    string,
    {
      initial: ExecutionCompatibilityResult;
      recheck: ExecutionCompatibilityResult | null;
    }
  >;
  actualMinutes: string;
  setActualMinutes: (text: string) => void;
  minutesSourceKind: "actual-minutes" | "draft-extracted";
  roomExpectations: Record<string, RoomExpectation>;
  setRoomExpectation: (
    rowId: string,
    exp: Pick<RoomExpectation, "belief" | "confidence">,
  ) => void;
  clearRoomExpectation: (rowId: string) => void;
  roomExpectationsFrozenAt: string | null;
  personalHabits: Record<string, PersonalHabitDraft>;
  setPersonalHabit: (rowId: string, phrase: string) => void;
  togglePersonalHabitIntention: (rowId: string) => void;
  setPersonalHabitObservedUse: (
    rowId: string,
    use: "unset" | "used" | "skipped",
  ) => void;
  activeMirrorLens: SplitMirrorLens;
  setActiveMirrorLens: (lens: SplitMirrorLens) => void;
  groupFramingMode: GroupFramingMode;
  setGroupFramingMode: (mode: GroupFramingMode) => void;
  groupFramingExplicit: boolean;
  studyViewMode: StudyViewMode;
  personalCards: PersonalCalibrationCard[];
  probesByRow: Record<string, TopicConditionalProbe>;
  groupFramingByRow: Record<string, GroupFramingView>;
  dynamicProbes: Record<string, DynamicProbeRow>;
  dynamicProbeStatus: "idle" | "loading" | "ready" | "fallback";
  recheckProbeDraftSigs: Record<string, string>;
  recheckStaleByRow: Record<string, boolean>;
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
  startDirectAudit: (targetPresetId?: string, customFocus?: string) => void;
  startNotesOnlyAudit: (notesText: string) => void;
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
  const [focusPerson, setFocusPersonState] = useState<string>(
    initialPreset.defaultFocusKo,
  );
  const [transcript, setTranscriptState] = useState<string>(
    initialPreset.transcriptKo,
  );
  const [meetingGoal, setMeetingGoal] = useState<string>(
    initialPreset.meetingGoalKo,
  );
  const [decisionNeeded, setDecisionNeeded] = useState<string>(
    () => getPresetBriefBundle(initialPreset.id, "ko").brief.decisionNeeded,
  );
  const [role, setRole] = useState<string>(initialPreset.roleKo);
  const [hierarchy, setHierarchy] = useState<string>(initialPreset.hierarchyKo);
  const [customAttendeeRoles, setCustomAttendeeRoles] = useState<
    Record<string, CustomAttendeeRoleInput>
  >({});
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
  const [topicFeels, setTopicFeels] = useState<Record<string, TopicFeel>>({});
  const [topicActionChoices, setTopicActionChoices] = useState<
    Record<string, string>
  >({});
  const [nextActionPlan, setNextActionPlanState] =
    useState<NextActionPlan>("unset");
  const [nextActionNote, setNextActionNote] = useState<string>("");
  const [decisionResolutions, setDecisionResolutions] = useState<
    Record<string, DecisionResolutionRecord>
  >({});
  const [followUpDraftOverrides, setFollowUpDraftOverrides] = useState<
    Record<string, string>
  >({});
  const [selectedCounterfactuals, setSelectedCounterfactuals] = useState<
    Record<string, string>
  >({});
  const [customMinutesRewrites, setCustomMinutesRewrites] = useState<
    Record<string, string>
  >({});
  const [attachedQuestions, setAttachedQuestions] = useState<
    Record<string, string>
  >({});
  const [realityChecks, setRealityChecks] = useState<
    Record<string, RealityCheckOutcome>
  >({});
  const [nextMeetingDraft, setNextMeetingDraftState] = useState<string>("");
  const [nextMeetingIsDemo, setNextMeetingIsDemo] = useState<boolean>(false);
  const [nextMeetingDriftActive, setNextMeetingDriftActive] =
    useState<boolean>(false);
  const [sessionHistory, setSessionHistory] = useState<
    SessionContinuityRecord[]
  >([]);
  const [showSampleTeamHistory, setShowSampleTeamHistory] =
    useState<boolean>(false);
  const [conditionalProbes, setConditionalProbes] = useState<
    Record<string, ConditionalActionStance>
  >({});
  const [recheckProbes, setRecheckProbes] = useState<
    Record<string, ConditionalActionStance>
  >({});
  const [recheckPrereqOwners, setRecheckPrereqOwners] = useState<
    Record<string, boolean>
  >({});
  const [recheckPackets, setRecheckPackets] = useState<BlindPinPacket[]>([]);
  const [samplePeerProbesActive, setSamplePeerProbesActiveState] =
    useState<boolean>(false);
  const [actualMinutes, setActualMinutesState] = useState<string>("");
  const [roomExpectations, setRoomExpectations] = useState<
    Record<string, RoomExpectation>
  >({});
  const [roomExpectationsFrozenAt, setRoomExpectationsFrozenAt] = useState<
    string | null
  >(null);
  const [preMirrorTopicActions, setPreMirrorTopicActions] = useState<
    Record<string, string>
  >({});
  const [preMirrorConditionalProbes, setPreMirrorConditionalProbes] = useState<
    Record<string, ConditionalActionStance>
  >({});
  const [personalHabits, setPersonalHabits] = useState<
    Record<string, PersonalHabitDraft>
  >({});
  const [activeMirrorLens, setActiveMirrorLensState] =
    useState<SplitMirrorLens>("group");
  const [groupFramingMode, setGroupFramingModeState] =
    useState<GroupFramingMode>("artifact");
  const [groupFramingExplicit, setGroupFramingExplicit] =
    useState<boolean>(false);
  const [studyViewMode, setStudyViewModeState] =
    useState<StudyViewMode>("split");
  const [recheckProbeDraftSigs, setRecheckProbeDraftSigs] = useState<
    Record<string, string>
  >({});
  const [personalViewVisits, setPersonalViewVisits] = useState<number>(0);
  const [dynamicProbes, setDynamicProbes] = useState<
    Record<string, DynamicProbeRow>
  >({});
  const [dynamicProbeStatus, setDynamicProbeStatus] = useState<
    "idle" | "loading" | "ready" | "fallback"
  >("idle");
  const [inspectorSelection, setInspectorSelection] = useState<{
    rowId: string;
    turnId?: string | null;
  } | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});
  const [isRecomposing, setIsRecomposing] = useState(false);
  const [isCheckingFollowUp, setIsCheckingFollowUp] = useState(false);
  const [error, setError] = useState("");
  const analyzeSeqRef = useRef(0);
  const probeSeqRef = useRef(0);
  const lastProbeHashRef = useRef("");
  const probeAbortRef = useRef<AbortController | null>(null);

  const resetR3Progress = useCallback(() => {
    probeSeqRef.current += 1;
    probeAbortRef.current?.abort();
    probeAbortRef.current = null;
    setTopicFeels({});
    setTopicActionChoices({});
    setNextActionPlanState("unset");
    setNextActionNote("");
    setDecisionResolutions({});
    setFollowUpDraftOverrides({});
    setSelectedCounterfactuals({});
    setCustomMinutesRewrites({});
    setAttachedQuestions({});
    setRealityChecks({});
    setNextMeetingDraftState("");
    setNextMeetingIsDemo(false);
    setNextMeetingDriftActive(false);
    setConditionalProbes({});
    setRecheckProbes({});
    setRecheckPrereqOwners({});
    setRecheckProbeDraftSigs({});
    setRecheckPackets([]);
    setSamplePeerProbesActiveState(false);
    setRoomExpectations({});
    setRoomExpectationsFrozenAt(null);
    setPreMirrorTopicActions({});
    setPreMirrorConditionalProbes({});
    setPersonalHabits({});
    setActiveMirrorLensState("group");
    setPersonalViewVisits(0);
    setDynamicProbes({});
    setDynamicProbeStatus("idle");
    lastProbeHashRef.current = "";
    setInspectorSelection(null);
    setTelemetry((t) => ({
      ...t,
      topicRecallCount: 0,
      unsureTopicCount: 0,
      nextActionPlan: "unset",
      resolvedDecisionCount: 0,
      patchToggledCount: 0,
      counterfactualSwitchedCount: 0,
    }));
  }, []);

  const setFocusPerson = useCallback((nextValue: string) => {
    setFocusPersonState((prev) => {
      if (prev.trim().toLowerCase() !== nextValue.trim().toLowerCase()) {
        probeSeqRef.current += 1;
        probeAbortRef.current?.abort();
        probeAbortRef.current = null;
        lastProbeHashRef.current = "";
        setDynamicProbes({});
        setDynamicProbeStatus("idle");
        setRoomExpectations({});
        setRoomExpectationsFrozenAt(null);
        setPreMirrorTopicActions({});
        setPreMirrorConditionalProbes({});
        setPersonalHabits({});
        setRecheckProbeDraftSigs({});
        setConditionalProbes({});
        setRecheckProbes({});
        setRecheckPrereqOwners({});
        setTopicActionChoices({});
        setActiveMirrorLensState("group");
        setPersonalViewVisits(0);
      }
      return nextValue;
    });
  }, []);

  const resetSensitiveStudyGates = useCallback(
    (options?: { preserveSessionHistory?: boolean }) => {
      setRawRevealConsented(false);
      setMediationModeState("mediated");
      setFacilitatorUnlocked(false);
      setWithinModeProbe(createInitialWithinModeProbe());
      setPostProbe(createInitialPostProbe());
      resetR3Progress();
      if (!options?.preserveSessionHistory) {
        setSessionHistory([]);
        setShowSampleTeamHistory(false);
      }
    },
    [resetR3Progress],
  );

  // Hydrate once from sessionStorage (client only), then honor ?condition=C0|C1|C2&pid=...&team=... query params.
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    /* eslint-disable react-hooks/set-state-in-effect */
    let savedCondition: StudyCondition = null;
    let savedIsResearchMode = false;
    let savedPid = "";
    let savedTeamId = "";
    let savedGroupFramingMode: GroupFramingMode = "artifact";
    let savedGroupFramingExplicit = false;
    try {
      const raw =
        sessionStorage.getItem(STORAGE_KEY) ??
        sessionStorage.getItem(LEGACY_STORAGE_KEY_V6) ??
        sessionStorage.getItem(LEGACY_STORAGE_KEY_V5) ??
        sessionStorage.getItem(LEGACY_STORAGE_KEY_V4) ??
        sessionStorage.getItem(LEGACY_STORAGE_KEY_V3);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PersistShape>;
        const savedPresetId =
          typeof saved.presetId === "string"
            ? saved.presetId
            : TRANSCRIPT_PRESETS[0].id;
        const savedTranscript =
          typeof saved.transcript === "string"
            ? saved.transcript
            : TRANSCRIPT_PRESETS[0].transcriptKo;
        if (typeof saved.presetId === "string") setPresetId(saved.presetId);
        if (typeof saved.focusPerson === "string")
          setFocusPersonState(saved.focusPerson);
        if (typeof saved.transcript === "string")
          setTranscriptState(saved.transcript);
        if (typeof saved.meetingGoal === "string")
          setMeetingGoal(saved.meetingGoal);
        if (typeof saved.decisionNeeded === "string") {
          setDecisionNeeded(saved.decisionNeeded);
        } else {
          const matchedPreset = TRANSCRIPT_PRESETS.find(
            (p) => p.id === savedPresetId,
          );
          if (matchedPreset) {
            const inferredLang =
              savedTranscript === matchedPreset.transcriptEn ? "en" : "ko";
            setDecisionNeeded(
              getPresetBriefBundle(matchedPreset.id, inferredLang).brief
                .decisionNeeded,
            );
          }
        }
        if (typeof saved.role === "string") setRole(saved.role);
        if (typeof saved.hierarchy === "string")
          setHierarchy(saved.hierarchy);
        if (
          saved.customAttendeeRoles &&
          typeof saved.customAttendeeRoles === "object" &&
          !Array.isArray(saved.customAttendeeRoles)
        ) {
          const cleanRoles: Record<string, CustomAttendeeRoleInput> = {};
          for (const [k, v] of Object.entries(saved.customAttendeeRoles)) {
            if (k.trim() && v && typeof v === "object" && !Array.isArray(v)) {
              cleanRoles[k] = v;
            }
          }
          setCustomAttendeeRoles(cleanRoles);
        }
        if (saved.mirrorMode === "rashomon" || saved.mirrorMode === "solo")
          setMirrorModeState(saved.mirrorMode);
        if (saved.mediationMode === "mediated" || saved.mediationMode === "raw")
          setMediationModeState(saved.mediationMode);
        if (typeof saved.pureBlindMode === "boolean")
          setPureBlindModeState(saved.pureBlindMode);
        if (Array.isArray(saved.teamPackets)) {
          setTeamPackets(
            saved.teamPackets.filter(
              (p): p is BlindPinPacket =>
                Boolean(p) &&
                typeof p === "object" &&
                (p as Partial<BlindPinPacket>).packetPhase !== "recheck",
            ),
          );
        }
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
          savedIsResearchMode = saved.isResearchMode;
          setIsResearchMode(saved.isResearchMode);
        } else if (savedCondition !== null) {
          savedIsResearchMode = true;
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
        const hydratedTopicFeels: Record<string, TopicFeel> = {};
        if (
          saved.topicFeels &&
          typeof saved.topicFeels === "object" &&
          !Array.isArray(saved.topicFeels)
        ) {
          for (const [k, v] of Object.entries(saved.topicFeels)) {
            if (typeof v === "string" && v.trim()) {
              hydratedTopicFeels[k] = v;
            }
          }
          setTopicFeels(hydratedTopicFeels);
        }
        let hydratedNextActionPlan: NextActionPlan = "unset";
        if (
          typeof saved.nextActionPlan === "string" &&
          saved.nextActionPlan.trim()
        ) {
          hydratedNextActionPlan = saved.nextActionPlan;
          setNextActionPlanState(hydratedNextActionPlan);
        }
        if (typeof saved.nextActionNote === "string") {
          setNextActionNote(saved.nextActionNote);
        }
        const hydratedResolutions: Record<string, DecisionResolutionRecord> =
          {};
        if (
          saved.decisionResolutions &&
          typeof saved.decisionResolutions === "object" &&
          !Array.isArray(saved.decisionResolutions)
        ) {
          for (const [k, v] of Object.entries(saved.decisionResolutions)) {
            if (v && typeof v === "object" && !Array.isArray(v)) {
              hydratedResolutions[k] = {
                status:
                  typeof v.status === "string" && v.status.trim()
                    ? v.status
                    : "needs-check",
                note: typeof v.note === "string" ? v.note : "",
                updatedAt:
                  typeof v.updatedAt === "string" || v.updatedAt === null
                    ? v.updatedAt
                    : null,
              };
            }
          }
          setDecisionResolutions(hydratedResolutions);
        }
        if (
          saved.topicActionChoices &&
          typeof saved.topicActionChoices === "object" &&
          !Array.isArray(saved.topicActionChoices)
        ) {
          const cleanChoices: Record<string, string> = {};
          for (const [k, v] of Object.entries(saved.topicActionChoices)) {
            if (k && typeof v === "string" && v.trim()) {
              cleanChoices[k] = v;
            }
          }
          setTopicActionChoices(cleanChoices);
        }
        if (
          saved.selectedCounterfactuals &&
          typeof saved.selectedCounterfactuals === "object" &&
          !Array.isArray(saved.selectedCounterfactuals)
        ) {
          const cleanCfs: Record<string, string> = {};
          for (const [k, v] of Object.entries(saved.selectedCounterfactuals)) {
            if (k && typeof v === "string" && v.trim()) {
              cleanCfs[k] = v;
            }
          }
          setSelectedCounterfactuals(cleanCfs);
        }
        if (
          saved.followUpDraftOverrides &&
          typeof saved.followUpDraftOverrides === "object" &&
          !Array.isArray(saved.followUpDraftOverrides)
        ) {
          const cleanDrafts: Record<string, string> = {};
          for (const [k, v] of Object.entries(saved.followUpDraftOverrides)) {
            if (k && typeof v === "string") {
              cleanDrafts[k] = v;
            }
          }
          setFollowUpDraftOverrides(cleanDrafts);
        }
        if (
          saved.customMinutesRewrites &&
          typeof saved.customMinutesRewrites === "object" &&
          !Array.isArray(saved.customMinutesRewrites)
        ) {
          const cleanRewrites: Record<string, string> = {};
          for (const [k, v] of Object.entries(saved.customMinutesRewrites)) {
            if (k && typeof v === "string" && v.trim()) {
              cleanRewrites[k] = v;
            }
          }
          setCustomMinutesRewrites(cleanRewrites);
        }
        if (saved.attachedQuestions) {
          setAttachedQuestions(sanitizeStoredStringMap(saved.attachedQuestions));
        }
        if (
          saved.realityChecks &&
          typeof saved.realityChecks === "object" &&
          !Array.isArray(saved.realityChecks)
        ) {
          const cleanChecks: Record<string, RealityCheckOutcome> = {};
          for (const [k, v] of Object.entries(saved.realityChecks)) {
            if (
              k &&
              (v === "unset" ||
                v === "prevented" ||
                v === "split-happened" ||
                v === "pending")
            ) {
              cleanChecks[k] = v;
            }
          }
          setRealityChecks(cleanChecks);
        }
        if (typeof saved.nextMeetingDraft === "string") {
          setNextMeetingDraftState(saved.nextMeetingDraft);
        }
        if (typeof saved.nextMeetingIsDemo === "boolean") {
          setNextMeetingIsDemo(saved.nextMeetingIsDemo);
        }
        if (typeof saved.nextMeetingDriftActive === "boolean") {
          setNextMeetingDriftActive(saved.nextMeetingDriftActive);
        } else {
          const legacyDrift = (
            saved as { nextMeetingDrift?: { items?: unknown[] } | null }
          ).nextMeetingDrift;
          if (
            legacyDrift &&
            typeof legacyDrift === "object" &&
            Array.isArray(legacyDrift.items)
          ) {
            setNextMeetingDriftActive(true);
          }
        }
        if (Array.isArray(saved.sessionHistory)) {
          const cleanHistory = (saved.sessionHistory as unknown[])
            .filter(
              (item): item is Partial<SessionContinuityRecord> & Pick<SessionContinuityRecord, "id" | "presetId" | "title" | "openConditionCount"> => {
                if (!item || typeof item !== "object") return false;
                const rec = item as Partial<SessionContinuityRecord>;
                return (
                  typeof rec.id === "string" &&
                  typeof rec.presetId === "string" &&
                  typeof rec.title === "string" &&
                  typeof rec.openConditionCount === "number"
                );
              },
            )
            .map((item): SessionContinuityRecord => {
              const repairedCount =
                typeof item.repairedCount === "number" ? item.repairedCount : 0;
              const driftHeldCount =
                typeof item.driftHeldCount === "number" ? item.driftHeldCount : 0;
              const realityPreventedCount =
                typeof item.realityPreventedCount === "number"
                  ? item.realityPreventedCount
                  : 0;
              const driftRecurredCount =
                typeof item.driftRecurredCount === "number"
                  ? item.driftRecurredCount
                  : 0;
              const realitySplitCount =
                typeof item.realitySplitCount === "number"
                  ? item.realitySplitCount
                  : 0;
              const fallbackUnrepaired = Math.max(
                0,
                item.openConditionCount - repairedCount,
              );
              return {
                id: item.id,
                presetId: item.presetId,
                title: item.title,
                savedAt:
                  typeof item.savedAt === "string"
                    ? item.savedAt
                    : new Date(0).toISOString(),
                totalRows:
                  typeof item.totalRows === "number" ? item.totalRows : 0,
                openConditionCount: item.openConditionCount,
                repairedCount,
                deferredToLaterCount:
                  typeof item.deferredToLaterCount === "number"
                    ? item.deferredToLaterCount
                    : 0,
                cutoffQuestionCount:
                  typeof item.cutoffQuestionCount === "number"
                    ? item.cutoffQuestionCount
                    : 0,
                realityPreventedCount,
                realitySplitCount,
                driftHeldCount,
                driftSlippedCount:
                  typeof item.driftSlippedCount === "number"
                    ? item.driftSlippedCount
                    : 0,
                driftRecurredCount,
                repairedTrackedCount:
                  typeof item.repairedTrackedCount === "number"
                    ? item.repairedTrackedCount
                    : repairedCount,
                repairedHeldOrPreventedCount:
                  typeof item.repairedHeldOrPreventedCount === "number"
                    ? item.repairedHeldOrPreventedCount
                    : Math.min(
                        repairedCount,
                        driftHeldCount + realityPreventedCount,
                      ),
                unrepairedTrackedCount:
                  typeof item.unrepairedTrackedCount === "number"
                    ? item.unrepairedTrackedCount
                    : fallbackUnrepaired,
                unrepairedSplitOrRecurredCount:
                  typeof item.unrepairedSplitOrRecurredCount === "number"
                    ? item.unrepairedSplitOrRecurredCount
                    : Math.min(
                        fallbackUnrepaired,
                        driftRecurredCount + realitySplitCount,
                      ),
              };
            });
          setSessionHistory(cleanHistory);
        }
        if (typeof saved.showSampleTeamHistory === "boolean") {
          setShowSampleTeamHistory(saved.showSampleTeamHistory);
        }
        if (saved.conditionalProbes) {
          setConditionalProbes(sanitizeStoredProbeMap(saved.conditionalProbes));
        }
        if (saved.recheckProbes) {
          setRecheckProbes(sanitizeStoredProbeMap(saved.recheckProbes));
        }
        if (saved.recheckPrereqOwners) {
          setRecheckPrereqOwners(sanitizeStoredBoolMap(saved.recheckPrereqOwners));
        }
        if (Array.isArray(saved.recheckPackets)) {
          setRecheckPackets(
            saved.recheckPackets.filter(
              (p): p is BlindPinPacket =>
                Boolean(p) &&
                typeof p === "object" &&
                (p as Partial<BlindPinPacket>).version === "mm-packet-v1" &&
                typeof (p as Partial<BlindPinPacket>).speaker === "string",
            ),
          );
        }
        if (
          typeof saved.samplePeerProbesActive === "boolean" &&
          !savedIsResearchMode &&
          savedCondition === null
        ) {
          setSamplePeerProbesActiveState(saved.samplePeerProbesActive);
        }
        if (typeof saved.actualMinutes === "string") {
          setActualMinutesState(saved.actualMinutes);
        }
        if (saved.roomExpectations) {
          setRoomExpectations(
            sanitizeStoredRoomExpectations(saved.roomExpectations),
          );
        }
        if (
          typeof saved.roomExpectationsFrozenAt === "string" ||
          saved.roomExpectationsFrozenAt === null
        ) {
          setRoomExpectationsFrozenAt(saved.roomExpectationsFrozenAt ?? null);
        }
        if (saved.preMirrorTopicActions) {
          setPreMirrorTopicActions(
            sanitizeStoredStringMap(saved.preMirrorTopicActions),
          );
        }
        if (saved.preMirrorConditionalProbes) {
          setPreMirrorConditionalProbes(
            sanitizeStoredProbeMap(saved.preMirrorConditionalProbes),
          );
        }
        if (saved.personalHabits) {
          setPersonalHabits(sanitizeStoredPersonalHabits(saved.personalHabits));
        }
        if (
          saved.activeMirrorLens === "group" ||
          saved.activeMirrorLens === "personal"
        ) {
          setActiveMirrorLensState(saved.activeMirrorLens);
        }
        if (
          saved.groupFramingMode === "raw" ||
          saved.groupFramingMode === "anon" ||
          saved.groupFramingMode === "artifact"
        ) {
          savedGroupFramingMode = saved.groupFramingMode;
          setGroupFramingModeState(saved.groupFramingMode);
        }
        if (typeof saved.groupFramingExplicit === "boolean") {
          savedGroupFramingExplicit = saved.groupFramingExplicit;
          setGroupFramingExplicit(saved.groupFramingExplicit);
        }
        if (
          saved.studyViewMode === "split" ||
          saved.studyViewMode === "group-only"
        ) {
          setStudyViewModeState(saved.studyViewMode);
        }
        if (saved.recheckProbeDraftSigs) {
          setRecheckProbeDraftSigs(
            sanitizeStoredStringMap(saved.recheckProbeDraftSigs),
          );
        }
        if (
          typeof saved.personalViewVisits === "number" &&
          Number.isFinite(saved.personalViewVisits) &&
          saved.personalViewVisits >= 0
        ) {
          setPersonalViewVisits(Math.floor(saved.personalViewVisits));
        }
        if (saved.telemetry && typeof saved.telemetry === "object") {
          const base = createInitialTelemetry(savedTeamId);
          const rawTel = saved.telemetry;
          const nextRecallCount = Object.values(hydratedTopicFeels).filter(
            (v) => v !== "unset",
          ).length;
          const nextUnsureCount = Object.values(hydratedTopicFeels).filter(
            (v) => v === "unsure",
          ).length;
          const nextResolvedCount = Object.values(hydratedResolutions).filter(
            (r) => r.status === "resolved",
          ).length;
          setTelemetry({
            ...base,
            ...rawTel,
            sessionId:
              typeof rawTel.sessionId === "string" && rawTel.sessionId.trim()
                ? rawTel.sessionId
                : base.sessionId,
            teamId:
              typeof rawTel.teamId === "string" ? rawTel.teamId : savedTeamId,
            topicRecallCount: nextRecallCount,
            unsureTopicCount: nextUnsureCount,
            nextActionPlan: hydratedNextActionPlan,
            exampleSkimOpenedCount:
              typeof rawTel.exampleSkimOpenedCount === "number" &&
              Number.isFinite(rawTel.exampleSkimOpenedCount)
                ? rawTel.exampleSkimOpenedCount
                : 0,
            ledgerCopiedCount:
              typeof rawTel.ledgerCopiedCount === "number" &&
              Number.isFinite(rawTel.ledgerCopiedCount)
                ? rawTel.ledgerCopiedCount
                : 0,
            patchCopiedCount:
              typeof rawTel.patchCopiedCount === "number" &&
              Number.isFinite(rawTel.patchCopiedCount)
                ? rawTel.patchCopiedCount
                : 0,
            followUpCopiedCount:
              typeof rawTel.followUpCopiedCount === "number" &&
              Number.isFinite(rawTel.followUpCopiedCount)
                ? rawTel.followUpCopiedCount
                : 0,
            lastFollowUpCopyMeta:
              typeof rawTel.lastFollowUpCopyMeta === "string"
                ? rawTel.lastFollowUpCopyMeta.slice(0, 64)
                : null,
            resolvedDecisionCount: nextResolvedCount,
            xrayDemoToggledCount:
              typeof rawTel.xrayDemoToggledCount === "number" &&
              Number.isFinite(rawTel.xrayDemoToggledCount)
                ? rawTel.xrayDemoToggledCount
                : 0,
            patchToggledCount:
              typeof rawTel.patchToggledCount === "number" &&
              Number.isFinite(rawTel.patchToggledCount)
                ? rawTel.patchToggledCount
                : 0,
            counterfactualSwitchedCount:
              typeof rawTel.counterfactualSwitchedCount === "number" &&
              Number.isFinite(rawTel.counterfactualSwitchedCount)
                ? rawTel.counterfactualSwitchedCount
                : 0,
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

    const {
      hasResearchParam,
      urlCond,
      urlPid,
      urlTeam,
      urlFraming,
      urlViews,
    } = readUrlStudyParams();

    const condChanged = urlCond !== null && urlCond !== savedCondition;
    const pidClearedOnStudyLink =
      (hasResearchParam || urlCond !== null) &&
      !urlPid &&
      savedPid.trim().length > 0;
    const pidChanged =
      (Boolean(urlPid) && urlPid !== savedPid) || pidClearedOnStudyLink;
    const teamChanged = Boolean(urlTeam) && urlTeam !== savedTeamId;
    const effectiveResearchMode =
      hasResearchParam || urlCond !== null || savedIsResearchMode;
    const effectiveCond: StudyCondition = urlCond ?? savedCondition;

    if (hasResearchParam || urlCond !== null) {
      setIsResearchMode(true);
      setSamplePeerProbesActiveState(false);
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
    // F4: Clear prior participant/session answers & reset sensitive gates when URL identity/condition/team differs or entering research mode
    const enteredResearchMode = hasResearchParam && !savedIsResearchMode;
    if (condChanged || pidChanged || teamChanged || enteredResearchMode) {
      resetSensitiveStudyGates();
      setActualMinutesState("");
      setGroupFramingModeState("artifact");
      setGroupFramingExplicit(false);
      setCustomAttendeeRoles({});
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

    if (effectiveCond !== null) {
      // Study conditions hide the actual-minutes input, so never carry over pasted minutes into a study run
      setActualMinutesState("");
    }

    // Apply ?framing and ?views guards strictly per Section 6 & Designer contract.
    // ?framing=anon is privacy-strengthening and preserved in general mode; ?framing=raw stays gated to research mode.
    if (effectiveCond === "C0") {
      setGroupFramingModeState("artifact");
      setGroupFramingExplicit(false);
    } else if (!effectiveResearchMode) {
      if (urlFraming === "anon") {
        setGroupFramingModeState("anon");
        setGroupFramingExplicit(true);
      } else if (urlFraming !== null) {
        setGroupFramingModeState("artifact");
        setGroupFramingExplicit(urlFraming === "artifact");
      } else if (!(savedGroupFramingExplicit && savedGroupFramingMode === "anon")) {
        setGroupFramingModeState("artifact");
        setGroupFramingExplicit(false);
      }
    } else if (urlFraming !== null) {
      const guardedFraming: GroupFramingMode =
        urlFraming === "raw" &&
        (effectiveCond === "C1" || effectiveCond === "C2")
          ? "anon"
          : urlFraming;
      setGroupFramingModeState(guardedFraming);
      setGroupFramingExplicit(true);
    }

    if (effectiveCond === "C0") {
      setStudyViewModeState("group-only");
      setActiveMirrorLensState("group");
    } else if (urlViews !== null) {
      setStudyViewModeState(urlViews);
      if (urlViews === "group-only") {
        setActiveMirrorLensState("group");
      }
    } else if (
      (effectiveCond === "C1" || effectiveCond === "C2") &&
      (condChanged ||
        pidChanged ||
        teamChanged ||
        enteredResearchMode ||
        !savedIsResearchMode)
    ) {
      setStudyViewModeState("group-only");
      setActiveMirrorLensState("group");
    } else if (!effectiveResearchMode) {
      setStudyViewModeState("split");
    }
    setIsHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [resetSensitiveStudyGates]);

  // Track route entry timestamps & initial /mirror mediation exposure order for study telemetry.
  useEffect(() => {
    if (!pathname || !isHydrated) return;
    const blockedByBlindRecall =
      (studyCondition === "C1" || studyCondition === "C2") &&
      !facilitatorUnlocked &&
      !telemetry.blindRecallCompletedAt &&
      (pathname.startsWith("/mirror") || pathname.startsWith("/takeaway"));
    if (blockedByBlindRecall) return;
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
      setRoomExpectationsFrozenAt((cur) => {
        if (cur !== null) return cur;
        setPreMirrorTopicActions({ ...topicActionChoices });
        setPreMirrorConditionalProbes({ ...conditionalProbes });
        return new Date().toISOString();
      });
      setWithinModeProbe((cur) => {
        if (cur.exposureOrder.includes(mediationMode)) return cur;
        return {
          ...cur,
          exposureOrder: [...cur.exposureOrder, mediationMode],
        };
      });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [
    pathname,
    isHydrated,
    studyCondition,
    facilitatorUnlocked,
    telemetry.blindRecallCompletedAt,
    mediationMode,
    topicActionChoices,
    conditionalProbes,
  ]);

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
      setFocusPersonState(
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
    const koBundle = getPresetBriefBundle(matched.id, "ko");
    const enBundle = getPresetBriefBundle(matched.id, "en");
    if (
      decisionNeeded === koBundle.brief.decisionNeeded ||
      decisionNeeded === enBundle.brief.decisionNeeded
    ) {
      setDecisionNeeded(
        lang === "ko"
          ? koBundle.brief.decisionNeeded
          : enBundle.brief.decisionNeeded,
      );
    }
    if (role === matched.roleKo || role === matched.roleEn) {
      setRole(lang === "ko" ? matched.roleKo : matched.roleEn);
    }
    if (hierarchy === matched.hierarchyKo || hierarchy === matched.hierarchyEn) {
      setHierarchy(lang === "ko" ? matched.hierarchyKo : matched.hierarchyEn);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [lang, transcript, focusPerson, meetingGoal, decisionNeeded, role, hierarchy, hasStartedSession, analysis]);

  // Persist session only (transcripts are sensitive — never localStorage).
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      const payload: PersistShape = {
        presetId,
        focusPerson,
        transcript,
        meetingGoal,
        decisionNeeded,
        role,
        hierarchy,
        customAttendeeRoles,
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
        topicFeels,
        topicActionChoices,
        nextActionPlan,
        nextActionNote,
        decisionResolutions,
        followUpDraftOverrides,
        selectedCounterfactuals,
        customMinutesRewrites,
        attachedQuestions,
        realityChecks,
        nextMeetingDraft,
        nextMeetingIsDemo,
        nextMeetingDriftActive,
        sessionHistory,
        showSampleTeamHistory,
        conditionalProbes,
        recheckProbes,
        recheckPrereqOwners,
        recheckPackets,
        samplePeerProbesActive,
        actualMinutes,
        roomExpectations,
        roomExpectationsFrozenAt,
        preMirrorTopicActions,
        preMirrorConditionalProbes,
        personalHabits,
        activeMirrorLens,
        groupFramingMode,
        groupFramingExplicit,
        studyViewMode,
        recheckProbeDraftSigs,
        personalViewVisits,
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
    decisionNeeded,
    role,
    hierarchy,
    customAttendeeRoles,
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
    topicFeels,
    topicActionChoices,
    nextActionPlan,
    nextActionNote,
    decisionResolutions,
    followUpDraftOverrides,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    realityChecks,
    nextMeetingDraft,
    nextMeetingIsDemo,
    nextMeetingDriftActive,
    sessionHistory,
    showSampleTeamHistory,
    conditionalProbes,
    recheckProbes,
    recheckPrereqOwners,
    recheckPackets,
    samplePeerProbesActive,
    actualMinutes,
    roomExpectations,
    roomExpectationsFrozenAt,
    preMirrorTopicActions,
    preMirrorConditionalProbes,
    personalHabits,
    activeMirrorLens,
    groupFramingMode,
    groupFramingExplicit,
    studyViewMode,
    recheckProbeDraftSigs,
    personalViewVisits,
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
      const patch = computeTranscriptSwitchPatch({
        prevPresetId: presetId,
        prevTranscriptHash: transcriptHash,
        nextTranscript,
        prevFocusPerson: focusPerson,
        prevMeetingGoal: meetingGoal,
        prevDecisionNeeded: decisionNeeded,
        prevRole: role,
        prevHierarchy: hierarchy,
      });

      if (patch.nextPresetId !== presetId) {
        setPresetId(patch.nextPresetId);
      }
      if (patch.nextMeetingGoal !== meetingGoal) {
        setMeetingGoal(patch.nextMeetingGoal);
      }
      if (patch.nextDecisionNeeded !== decisionNeeded) {
        setDecisionNeeded(patch.nextDecisionNeeded);
      }
      if (patch.nextRole !== role) {
        setRole(patch.nextRole);
      }
      if (patch.nextHierarchy !== hierarchy) {
        setHierarchy(patch.nextHierarchy);
      }

      if (patch.shouldInvalidateSession) {
        analyzeSeqRef.current += 1;
        setIsAnalyzing(false);
        setHasStartedSession(false);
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
        setPredictionState(emptyPrediction());
        setPinJots({});
        setCarriedBridges([]);
        resetR3Progress();
        setTeamPackets([]);
        setTeamPacketsSimulated(false);
        setMediatedOverrides({});
        setMediatedRoomIllusion(null);
        setCustomAttendeeRoles({});
        setError("");
      }

      if (patch.nextFocusPerson !== focusPerson) {
        setFocusPersonState(patch.nextFocusPerson);
      }
    },
    [
      transcriptHash,
      presetId,
      meetingGoal,
      decisionNeeded,
      role,
      hierarchy,
      focusPerson,
      resetR3Progress,
    ],
  );

  const calibration = useMemo(() => {
    if (!analysis) return null;
    return computeCalibrationGap(prediction, analysis, parsedTranscript.turns);
  }, [analysis, prediction, parsedTranscript.turns]);

  const topics = useMemo(
    () =>
      extractNeutralTopics({
        presetId,
        parsedTranscript,
        lang,
      }),
    [presetId, parsedTranscript, lang],
  );

  const myTopicActions = useMemo(() => {
    const sourceChoices =
      roomExpectationsFrozenAt !== null
        ? preMirrorTopicActions
        : topicActionChoices;
    const out: Record<string, PacketActionPolarity> = {};
    for (const topic of topics) {
      const chosenId = sourceChoices[topic.id];
      if (!chosenId) continue;
      const spec = getTopicExecutionSpec({
        presetId,
        parsedTranscript,
        topic,
        lang,
      });
      const matched = spec.actionOptions.find((o) => o.id === chosenId);
      if (matched) {
        out[topic.id] = matched.polarity;
      }
    }
    return out;
  }, [
    topics,
    roomExpectationsFrozenAt,
    preMirrorTopicActions,
    topicActionChoices,
    presetId,
    parsedTranscript,
    lang,
  ]);

  const selfPacket = useMemo(() => {
    if (!hasStartedSession || parsedTranscript.turns.length === 0) return null;
    return createBlindPinPacket({
      turns: parsedTranscript.turns,
      speaker: focusPerson,
      prediction,
      topicFeels,
      topicActions: myTopicActions,
      nextActionPlan,
    });
  }, [
    hasStartedSession,
    parsedTranscript.turns,
    focusPerson,
    prediction,
    topicFeels,
    myTopicActions,
    nextActionPlan,
  ]);

  // F5 & P0.3: Only initial peer packets matching current transcriptHash and NOT duplicating focusPerson enter live merge
  const validTeamPackets = useMemo(
    () =>
      teamPackets.filter(
        (pkt) =>
          pkt.packetPhase !== "recheck" &&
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

  const isNotesOnlySession =
    parsedTranscript.turns.length === 0 && actualMinutes.trim().length > 0;

  const meetingBrief = useMemo(() => {
    if (isNotesOnlySession) {
      const ko = lang === "ko";
      const lineCount = parseActualMinutesLines(actualMinutes).length;
      return {
        presetId: "custom",
        title: ko ? "붙여 넣은 회의록 점검" : "Meeting notes check",
        categoryLabel: ko ? "회의록 단독 점검" : "Notes-only check",
        durationLabel: ko ? `${lineCount}개 항목` : `${lineCount} items`,
        shortDurationLabel: ko ? `${lineCount}줄` : `${lineCount} lines`,
        hookLine: ko
          ? "회의록 문장에서 다르게 읽힐 수 있는 표현만 짚어 봐요."
          : "Checks pasted meeting notes strictly for lines that could be read two ways.",
        contextLine: ko
          ? "대화 원문 없이 회의록 문장만 기준으로 해석이 갈릴 수 있는 부분을 확인해요."
          : "Inspects only the pasted meeting notes for wording that leaves timing, ownership, or order open.",
        goal: ko
          ? "회의록 문장 중 팀에 다시 확인할 질문과 수정할 항목 정리"
          : "Separate clear lines from items that need a quick team check before sharing",
        decisionNeeded: ko
          ? "바로 시작할 항목과 시작 전 확인할 질문 구분"
          : "Which lines are ready to act on vs. which need a quick clarifying question",
        sceneSynopsis: ko
          ? [
              `회의록에서 ${lineCount}개 항목을 읽었어요.`,
              "기한·담당·순서가 분명한 문장은 그대로 두고, 해석이 갈릴 문장만 표시해요.",
              "확인이 필요한 항목에 질문을 붙여 한 문서로 복사할 수 있어요.",
            ]
          : [
              `Read ${lineCount} items from the pasted meeting notes.`,
              "Clear lines with concrete timing and ownership stay untouched; ambiguous wording is flagged.",
              "Attach clarifying questions and copy everything as one unified document.",
            ],
      };
    }
    return buildMeetingBrief({
      presetId,
      parsedTranscript,
      meetingGoal,
      decisionNeeded,
      lang,
    });
  }, [
    isNotesOnlySession,
    actualMinutes,
    presetId,
    parsedTranscript,
    meetingGoal,
    decisionNeeded,
    lang,
  ]);

  const attendeeProfiles = useMemo(
    () =>
      getAttendeeProfiles({
        presetId,
        parsedTranscript,
        customAttendeeRoles,
        lang,
      }),
    [presetId, parsedTranscript, customAttendeeRoles, lang],
  );

  const focusProfile = useMemo<AttendeeProfile>(
    () =>
      attendeeProfiles.find((p) => isSameSpeakerName(p.name, focusPerson)) ??
      attendeeProfiles[0] ?? {
        name: focusPerson || (lang === "ko" ? "나" : "Me"),
        roleTag: lang === "ko" ? "참석자" : "Attendee",
        roleType: "practitioner",
        stake: "",
        seatHint: "",
      },
    [attendeeProfiles, focusPerson, lang],
  );

  const minutesSourceKind: "actual-minutes" | "draft-extracted" =
    actualMinutes.trim().length > 0 ? "actual-minutes" : "draft-extracted";

  const minutesHash = useMemo(
    () => computeMinutesHash(actualMinutes),
    [actualMinutes],
  );

  const recallDecisionLedger = useMemo(() => {
    if (isNotesOnlySession) {
      return buildNotesOnlyDecisionLedger({ actualMinutes, lang }).map((row) => {
        const savedRes = decisionResolutions[row.id];
        if (!savedRes) return row;
        return {
          ...row,
          resolution: savedRes,
          ledgerStatus:
            savedRes.status === "resolved" ? "settled" : row.ledgerStatus,
        };
      });
    }
    return buildDecisionLedger({
      presetId,
      topics,
      parsedTranscript,
      analysis,
      rashomonPack,
      mirrorMode,
      focusPerson,
      prediction,
      topicFeels,
      nextActionPlan,
      nextActionNote,
      reflections,
      decisionResolutions,
      peerPackets: validTeamPackets,
      actualMinutes: actualMinutes.trim() ? actualMinutes : undefined,
      revealComparison: false,
      lang,
    });
  }, [
    isNotesOnlySession,
    presetId,
    topics,
    parsedTranscript,
    analysis,
    rashomonPack,
    mirrorMode,
    focusPerson,
    prediction,
    topicFeels,
    nextActionPlan,
    nextActionNote,
    reflections,
    decisionResolutions,
    validTeamPackets,
    actualMinutes,
    lang,
  ]);

  const decisionLedger = useMemo(() => {
    if (isNotesOnlySession) {
      return buildNotesOnlyDecisionLedger({ actualMinutes, lang }).map((row) => {
        const savedRes = decisionResolutions[row.id];
        if (!savedRes) return row;
        return {
          ...row,
          resolution: savedRes,
          ledgerStatus:
            savedRes.status === "resolved" ? "settled" : row.ledgerStatus,
        };
      });
    }
    return buildDecisionLedger({
      presetId,
      topics,
      parsedTranscript,
      analysis,
      rashomonPack,
      mirrorMode,
      focusPerson,
      prediction,
      topicFeels,
      nextActionPlan,
      nextActionNote,
      reflections,
      decisionResolutions,
      peerPackets: validTeamPackets,
      actualMinutes: actualMinutes.trim() ? actualMinutes : undefined,
      revealComparison: true,
      lang,
    });
  }, [
    isNotesOnlySession,
    presetId,
    topics,
    parsedTranscript,
    analysis,
    rashomonPack,
    mirrorMode,
    focusPerson,
    prediction,
    topicFeels,
    nextActionPlan,
    nextActionNote,
    reflections,
    decisionResolutions,
    validTeamPackets,
    actualMinutes,
    lang,
  ]);

  const orderedRowCollisions = useMemo(
    () =>
      computeRowCollisions({
        presetId,
        rows: decisionLedger,
        topics,
        topicActionChoices,
        peerPackets: validTeamPackets,
        parsedTranscript,
        prediction,
        mirrorMode,
        studyCondition,
        focusPerson,
        analysis,
        rashomonPack,
        lang,
      }),
    [
      presetId,
      decisionLedger,
      topics,
      topicActionChoices,
      validTeamPackets,
      parsedTranscript,
      prediction,
      mirrorMode,
      studyCondition,
      focusPerson,
      analysis,
      rashomonPack,
      lang,
    ],
  );

  const rowCollisions = useMemo(
    () =>
      [...orderedRowCollisions].sort(
        (a, b) => b.strength - a.strength || a.order - b.order,
      ),
    [orderedRowCollisions],
  );

  const validRecheckPackets = useMemo(
    () =>
      recheckPackets.filter(
        (pkt) =>
          pkt.transcriptHash === transcriptHash &&
          pkt.packetPhase === "recheck" &&
          Boolean(
            pkt.recheckProbes && Object.keys(pkt.recheckProbes).length > 0,
          ) &&
          (!focusPerson.trim() || !isSameSpeakerName(pkt.speaker, focusPerson)),
      ),
    [recheckPackets, transcriptHash, focusPerson],
  );

  const currentRowDraftSigs = useMemo(() => {
    const allowRewrites = !isResearchMode && studyCondition === null;
    const activeRewrites = allowRewrites ? customMinutesRewrites : {};
    const out: Record<string, string> = {};
    for (const row of decisionLedger) {
      const attachedQ = attachedQuestions[row.id]?.trim();
      const effectiveRewrites =
        attachedQ && !activeRewrites[row.id]?.trim()
          ? { ...activeRewrites, [row.id]: `__mm_q__:${attachedQ}` }
          : activeRewrites;
      out[row.id] = computeDraftBoundRowSignature({
        transcriptHash,
        minutesHash,
        rowId: row.id,
        conditionIds: row.openConditions.map((c) => c.id),
        selectedCounterfactuals,
        customMinutesRewrites: effectiveRewrites,
      });
    }
    return out;
  }, [
    decisionLedger,
    transcriptHash,
    minutesHash,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    isResearchMode,
    studyCondition,
  ]);

  const recheckStaleByRow = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const row of decisionLedger) {
      const hasAnswer = Boolean(
        recheckProbes[row.id] ?? recheckProbes[row.topicId],
      );
      if (!hasAnswer) {
        out[row.id] = false;
        continue;
      }
      const curSig = currentRowDraftSigs[row.id] ?? "";
      const boundSig = recheckProbeDraftSigs[row.id] ?? "";
      out[row.id] = !curSig || boundSig !== curSig;
    }
    return out;
  }, [decisionLedger, recheckProbes, currentRowDraftSigs, recheckProbeDraftSigs]);

  const peerStancesByRow = useMemo(() => {
    const out: Record<
      string,
      Array<{ speaker: string; stance: ConditionalActionStance }>
    > = {};
    // Strictly pre-edit initial teammate packets (NEVER backfill pre-edit calibration from post-edit recheckPackets!)
    const realInitialPackets = teamPacketsSimulated
      ? []
      : validTeamPackets.filter((pkt) => pkt.packetPhase !== "recheck");
    const mapActionPolarityToStance = (
      polarity: PacketActionPolarity | undefined,
    ): ConditionalActionStance | null => {
      if (polarity === "proceed") return "proceed";
      if (polarity === "gate") return "gate";
      if (polarity === "defer") return "clarify";
      if (polarity === "unsure") return "out-of-scope";
      return null;
    };
    for (const row of decisionLedger) {
      const bySpeaker = new Map<
        string,
        { speaker: string; stance: ConditionalActionStance }
      >();
      for (const pkt of realInitialPackets) {
        const key = pkt.speaker.trim().toLowerCase();
        // Prioritize frozen pre-exposure Step 2 topicActions over mutable conditionalProbes
        const stance =
          mapActionPolarityToStance(
            pkt.topicActions?.[row.topicId] ?? pkt.topicActions?.[row.id],
          ) ??
          pkt.conditionalProbes?.[row.id] ??
          pkt.conditionalProbes?.[row.topicId];
        if (key && stance) {
          bySpeaker.set(key, { speaker: pkt.speaker.trim(), stance });
        }
      }
      out[row.id] = Array.from(bySpeaker.values());
    }
    return out;
  }, [decisionLedger, teamPacketsSimulated, validTeamPackets]);

  const rowCompatibilities = useMemo(() => {
    const out: Record<
      string,
      {
        initial: ExecutionCompatibilityResult;
        recheck: ExecutionCompatibilityResult | null;
      }
    > = {};
    const allowSamplePeers =
      samplePeerProbesActive &&
      !isResearchMode &&
      studyCondition === null &&
      presetId !== "custom";
    const allowRewrites = !isResearchMode && studyCondition === null;
    const activeRewrites = allowRewrites ? customMinutesRewrites : {};
    const protectSmallTeam =
      isResearchMode ||
      studyCondition !== null ||
      parsedTranscript.speakers.length <= 5;

    for (const row of decisionLedger) {
      const selfInitial =
        conditionalProbes[row.id] ?? conditionalProbes[row.topicId] ?? null;

      // Real initial peer probes (never mixed with sample simulation)
      const realPeerInitialChoices = (peerStancesByRow[row.id] ?? []).map(
        (entry) => entry.stance,
      );

      let initial: ExecutionCompatibilityResult;
      if (realPeerInitialChoices.length > 0) {
        initial = evaluateExecutionCompatibility({
          rowId: row.id,
          selfChoice: selfInitial,
          peerChoices: realPeerInitialChoices,
          sourceHint: "observed-team",
          protectSmallTeam,
          lang,
        });
      } else if (allowSamplePeers) {
        const samplePeers = getSamplePeerProbeStances(
          presetId,
          row,
          selfInitial,
        );
        initial = evaluateExecutionCompatibility({
          rowId: row.id,
          selfChoice: selfInitial,
          peerChoices: samplePeers,
          sourceHint: "sample-simulation",
          protectSmallTeam,
          lang,
        });
      } else {
        initial = evaluateExecutionCompatibility({
          rowId: row.id,
          selfChoice: selfInitial,
          peerChoices: [],
          sourceHint: selfInitial ? "observed-self" : "inferred-transcript",
          protectSmallTeam,
          lang,
        });
      }

      // Independent recheck compatibility (strictly real observed packets matching THIS row's current draft-bound signature)
      const currentDraftRowSig = currentRowDraftSigs[row.id] ?? "";
      const legacyRowSig = computeRowRecheckSignature(
        row.id,
        row.openConditions.map((c) => c.id),
        selectedCounterfactuals,
        activeRewrites,
      );
      const matchesRowRecheck = (pkt: BlindPinPacket): boolean => {
        if (pkt.packetPhase !== "recheck") return false;
        if (!currentDraftRowSig) return false;
        const pktRowSig =
          pkt.rowRecheckSignatures?.[row.id] ??
          pkt.rowRecheckSignatures?.[row.topicId] ??
          "";
        if (!pktRowSig) return false;
        if (pktRowSig === currentDraftRowSig) return true;
        // Backward compatibility for legacy v20 packets when no actualMinutes hash is present
        return Boolean(!minutesHash && legacyRowSig && pktRowSig === legacyRowSig);
      };

      const rawSelfRecheck =
        recheckProbes[row.id] ?? recheckProbes[row.topicId] ?? null;
      const selfBoundSig = recheckProbeDraftSigs[row.id] ?? "";
      const selfRecheck =
        rawSelfRecheck && currentDraftRowSig && selfBoundSig === currentDraftRowSig
          ? rawSelfRecheck
          : null;

      const peerRecheckMap = new Map<string, ConditionalActionStance>();
      const matchingRecheckPeersBySpeaker = new Map<string, BlindPinPacket>();
      for (const pkt of validRecheckPackets) {
        if (!matchesRowRecheck(pkt)) continue;
        const key = pkt.speaker.trim().toLowerCase();
        const stance =
          pkt.recheckProbes?.[row.id] ?? pkt.recheckProbes?.[row.topicId] ?? null;
        if (key && stance) {
          peerRecheckMap.set(key, stance);
          matchingRecheckPeersBySpeaker.set(key, pkt);
        }
      }
      const peerRecheckChoices = Array.from(peerRecheckMap.values());
      const matchingRecheckPeers = Array.from(matchingRecheckPeersBySpeaker.values());
      const requiredStance = inferRequiredStanceForRow({
        row,
        selectedCounterfactuals,
        customMinutesRewrites: activeRewrites,
        presetId,
        lang,
      });
      const hasPrereqOwner =
        Boolean(
          selfRecheck &&
            (recheckPrereqOwners[row.id] ?? recheckPrereqOwners[row.topicId]),
        ) ||
        matchingRecheckPeers.some((pkt) =>
          Boolean(
            pkt.recheckPrereqOwners?.[row.id] ??
              pkt.recheckPrereqOwners?.[row.topicId],
          ),
        );
      const recheck =
        selfRecheck || peerRecheckChoices.length > 0
          ? evaluateExecutionCompatibility({
              rowId: row.id,
              selfChoice: selfRecheck,
              peerChoices: peerRecheckChoices,
              requiredStance,
              prerequisiteOwned:
                requiredStance === "gate" ? hasPrereqOwner : undefined,
              sourceHint:
                peerRecheckChoices.length > 0
                  ? "observed-team"
                  : "observed-self",
              protectSmallTeam,
              lang,
            })
          : null;

      out[row.id] = { initial, recheck };
    }
    return out;
  }, [
    decisionLedger,
    conditionalProbes,
    recheckProbes,
    recheckPrereqOwners,
    recheckProbeDraftSigs,
    currentRowDraftSigs,
    minutesHash,
    peerStancesByRow,
    selectedCounterfactuals,
    customMinutesRewrites,
    validRecheckPackets,
    samplePeerProbesActive,
    isResearchMode,
    studyCondition,
    presetId,
    parsedTranscript.speakers.length,
    lang,
  ]);

  const rowVerificationStates = useMemo(() => {
    const out: Record<string, RowVerificationState> = {};
    const allowRewrites = !isResearchMode && studyCondition === null;
    const hasRealPeers =
      (!teamPacketsSimulated && validTeamPackets.length > 0) ||
      validRecheckPackets.length > 0;
    const collisionByRowId = new Map(
      orderedRowCollisions.map((c) => [c.rowId, c]),
    );

    for (const row of decisionLedger) {
      const collision = collisionByRowId.get(row.id);
      const evaluation = collision
        ? evaluateRowRepairState({
            row,
            collision,
            selectedCounterfactuals,
            lang,
          })
        : null;
      const rawDraft = allowRewrites ? customMinutesRewrites[row.id] : undefined;
      const liveRedline =
        rawDraft && rawDraft.trim().length > 0
          ? evaluateLiveMinutesRewrite({
              presetId,
              row,
              draftText: rawDraft,
              lang,
            })
          : null;
      const compat = rowCompatibilities[row.id];
      out[row.id] = buildRowVerificationState({
        row,
        evaluation,
        liveRedline,
        attachedQuestion: attachedQuestions[row.id] ?? null,
        initialCompatibility: compat?.initial ?? null,
        recheckCompatibility: compat?.recheck ?? null,
        hasRealPeers,
        lang,
      });
    }
    return out;
  }, [
    decisionLedger,
    orderedRowCollisions,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    rowCompatibilities,
    isResearchMode,
    studyCondition,
    teamPacketsSimulated,
    validTeamPackets.length,
    validRecheckPackets.length,
    presetId,
    lang,
  ]);

  // Effective framing & view guards (Section 6 + Designer contract).
  // Preserve privacy-strengthening ?framing=anon in general mode; keep ?framing=raw gated to research mode.
  const effectiveGroupFramingMode: GroupFramingMode = useMemo(() => {
    if (studyCondition === "C0") return "artifact";
    if (!isResearchMode) {
      return groupFramingExplicit && groupFramingMode === "anon"
        ? "anon"
        : "artifact";
    }
    if (
      (studyCondition === "C1" || studyCondition === "C2") &&
      groupFramingMode === "raw"
    ) {
      return "anon";
    }
    return groupFramingMode;
  }, [isResearchMode, studyCondition, groupFramingMode, groupFramingExplicit]);

  const effectiveGroupFramingExplicit =
    studyCondition !== "C0" &&
    groupFramingExplicit &&
    (isResearchMode || groupFramingMode === "anon");

  const effectiveStudyViewMode: StudyViewMode = useMemo(() => {
    if (studyCondition === "C0") return "group-only";
    if (!isResearchMode && studyCondition === null) return "split";
    return studyViewMode;
  }, [isResearchMode, studyCondition, studyViewMode]);

  const effectiveActiveMirrorLens: SplitMirrorLens =
    effectiveStudyViewMode === "group-only" ? "group" : activeMirrorLens;

  // Populate dynamic probes: 100% local for notes-only sessions, async /api/probe for transcripts with custom/actual minutes
  useEffect(() => {
    if (!isHydrated || !hasStartedSession) return;
    if (isNotesOnlySession) {
      probeAbortRef.current?.abort();
      probeAbortRef.current = null;
      const expectedHash = computeProbeInputHash("", actualMinutes, lang);
      const requestKey = `local-notes|${PROBE_VERSION}|${expectedHash}`;
      if (lastProbeHashRef.current === requestKey) return;
      lastProbeHashRef.current = requestKey;
      const localResult = buildDynamicProbeFallback({
        transcript: "",
        actualMinutes,
        focusPerson: "",
        lang,
        presetId: "custom",
      });
      const byRow: Record<string, DynamicProbeRow> = {};
      for (const r of localResult.rows) {
        if (r?.rowId) byRow[r.rowId] = r;
      }
      setDynamicProbes(byRow);
      setDynamicProbeStatus("fallback");
      return;
    }

    const needsDynamicProbe =
      presetId === "custom" || actualMinutes.trim().length > 0;
    if (!needsDynamicProbe || parsedTranscript.turns.length === 0) {
      probeAbortRef.current?.abort();
      probeAbortRef.current = null;
      if (lastProbeHashRef.current !== "") {
        lastProbeHashRef.current = "";
        setDynamicProbes({});
        setDynamicProbeStatus("idle");
      }
      return;
    }

    const expectedHash = computeProbeInputHash(transcript, actualMinutes, lang);
    const requestKey = `${PROBE_VERSION}|${expectedHash}|${focusPerson.trim().toLowerCase()}|${presetId}`;
    if (lastProbeHashRef.current === requestKey) return;
    lastProbeHashRef.current = requestKey;

    probeAbortRef.current?.abort();
    const controller = new AbortController();
    probeAbortRef.current = controller;
    const seq = ++probeSeqRef.current;

    setDynamicProbeStatus("loading");

    void fetch("/api/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        transcript,
        actualMinutes: actualMinutes.trim() || undefined,
        focusPerson: focusPerson.trim() || undefined,
        lang,
        presetId,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DynamicProbeResponse | null) => {
        if (seq !== probeSeqRef.current || controller.signal.aborted) return;
        if (
          !data ||
          !Array.isArray(data.rows) ||
          data.inputHash !== expectedHash ||
          data.probeVersion !== PROBE_VERSION
        ) {
          setDynamicProbeStatus("fallback");
          return;
        }
        const byRow: Record<string, DynamicProbeRow> = {};
        for (const r of data.rows) {
          if (r?.rowId) byRow[r.rowId] = r;
        }
        setDynamicProbes(byRow);
        setDynamicProbeStatus(data.source === "openai" ? "ready" : "fallback");
      })
      .catch(() => {
        if (seq !== probeSeqRef.current || controller.signal.aborted) return;
        setDynamicProbeStatus("fallback");
      });

    return () => {
      controller.abort();
    };
  }, [
    isHydrated,
    hasStartedSession,
    isNotesOnlySession,
    presetId,
    actualMinutes,
    transcript,
    focusPerson,
    lang,
    parsedTranscript.turns.length,
  ]);

  const probesByRow = useMemo(() => {
    const out: Record<string, TopicConditionalProbe> = {};
    const genericTitleRe = /^(?:논의\s*구간|안건|결정|topic|discussion|decision)\s*#?\d+$/i;
    for (const row of decisionLedger) {
      const base = getTopicConditionalProbe({ presetId, row, lang });
      const dyn = dynamicProbes[row.id];
      const shouldApplyDyn =
        Boolean(dyn) &&
        (dynamicProbeStatus === "ready" ||
          dyn.sourceKind === "actual-minutes" ||
          !genericTitleRe.test(dyn.topicTitle.trim()));
      if (!dyn || !shouldApplyDyn) {
        out[row.id] = base;
        continue;
      }
      out[row.id] = {
        ...base,
        minutesLine: dyn.recordedLine || base.minutesLine,
        vignette: dyn.probePrompt || base.vignette,
        options: base.options.map((opt) => {
          if (opt.stance === "proceed" && dyn.proceedLabel) {
            return { ...opt, label: dyn.proceedLabel };
          }
          if (opt.stance === "gate" && dyn.gateLabel) {
            return { ...opt, label: dyn.gateLabel };
          }
          if (opt.stance === "clarify" && dyn.clarifyLabel) {
            return { ...opt, label: dyn.clarifyLabel };
          }
          if (opt.stance === "out-of-scope" && dyn.outOfScopeLabel) {
            return { ...opt, label: dyn.outOfScopeLabel };
          }
          return opt;
        }),
      };
    }
    return out;
  }, [decisionLedger, presetId, lang, dynamicProbes, dynamicProbeStatus]);

  const myTopicActionsByRow = useMemo(() => {
    const out: Record<
      string,
      { label: string; polarity: "proceed" | "gate" | "defer" | "unsure" }
    > = {};
    const sourceChoices =
      roomExpectationsFrozenAt !== null
        ? preMirrorTopicActions
        : topicActionChoices;
    const topicById = new Map(topics.map((t) => [t.id, t]));
    for (const row of decisionLedger) {
      const chosenId = sourceChoices[row.topicId];
      if (!chosenId) continue;
      const topic = topicById.get(row.topicId);
      if (!topic) continue;
      const spec = getTopicExecutionSpec({
        presetId,
        parsedTranscript,
        topic,
        lang,
      });
      const matched = spec.actionOptions.find((o) => o.id === chosenId);
      if (matched) {
        out[row.id] = { label: matched.label, polarity: matched.polarity };
      }
    }
    return out;
  }, [
    decisionLedger,
    topics,
    topicActionChoices,
    preMirrorTopicActions,
    roomExpectationsFrozenAt,
    presetId,
    parsedTranscript,
    lang,
  ]);

  const personalCards = useMemo(() => {
    const initialCompatByRow: Record<string, ExecutionCompatibilityResult> = {};
    for (const [rowId, entry] of Object.entries(rowCompatibilities)) {
      initialCompatByRow[rowId] = entry.initial;
    }
    const collisionByRow: Record<string, RowCollisionResult> = {};
    for (const col of orderedRowCollisions) {
      collisionByRow[col.rowId] = col;
    }
    return buildPersonalMirrorReport({
      presetId,
      parsedTranscript,
      focusPerson,
      decisionLedger,
      conditionalProbes,
      myTopicActionsByRow,
      roomExpectations,
      rowCompatibilities: initialCompatByRow,
      rowCollisions: collisionByRow,
      peerStancesByRow,
      probesByRow,
      customProbesByRow: dynamicProbes,
      protectSpeakerNames: isResearchMode && studyCondition === "C2",
      lang,
    });
  }, [
    presetId,
    parsedTranscript,
    focusPerson,
    decisionLedger,
    conditionalProbes,
    myTopicActionsByRow,
    roomExpectations,
    rowCompatibilities,
    orderedRowCollisions,
    peerStancesByRow,
    probesByRow,
    dynamicProbes,
    isResearchMode,
    studyCondition,
    lang,
  ]);

  const groupFramingByRow = useMemo(() => {
    const out: Record<string, GroupFramingView> = {};
    for (const row of decisionLedger) {
      const compat = rowCompatibilities[row.id]?.initial;
      if (!compat) continue;
      out[row.id] = buildGroupFramingView({
        mode: effectiveGroupFramingMode,
        row,
        compatibility: compat,
        peerStances: peerStancesByRow[row.id] ?? [],
        myStance:
          conditionalProbes[row.id] ?? conditionalProbes[row.topicId] ?? null,
        focusPerson,
        lang,
      });
    }
    return out;
  }, [
    decisionLedger,
    rowCompatibilities,
    effectiveGroupFramingMode,
    peerStancesByRow,
    conditionalProbes,
    focusPerson,
    lang,
  ]);

  const dotMap = useMemo(() => {
    const allowRewrites = !isResearchMode && studyCondition === null;
    return buildTurnDotMap({
      presetId,
      parsedTranscript,
      topics,
      rows: decisionLedger,
      selectedCounterfactuals,
      customMinutesRewrites: allowRewrites ? customMinutesRewrites : {},
      rowVerificationStates,
      protectSpeakerNames: isResearchMode && studyCondition === "C2",
      lang,
    });
  }, [
    presetId,
    parsedTranscript,
    topics,
    decisionLedger,
    selectedCounterfactuals,
    customMinutesRewrites,
    rowVerificationStates,
    isResearchMode,
    studyCondition,
    lang,
  ]);

  const activePatchCount = useMemo(() => {
    let count = 0;
    const allowRewrites = !isResearchMode && studyCondition === null;
    for (const row of decisionLedger) {
      if (row.resolution.status === "resolved") continue;
      let rowCounted = false;
      for (const cond of row.openConditions) {
        if (selectedCounterfactuals[cond.id]) {
          count += 1;
          rowCounted = true;
        }
      }
      if (allowRewrites) {
        const rawDraft = customMinutesRewrites[row.id];
        if (rawDraft && rawDraft.trim()) {
          const redline = evaluateLiveMinutesRewrite({
            presetId,
            row,
            draftText: rawDraft,
            lang,
          });
          if (redline.isEdited && redline.addedDeltaText) {
            count += 1;
            rowCounted = true;
          }
        }
      }
      if (!rowCounted && attachedQuestions[row.id]?.trim()) {
        count += 1;
      }
    }
    return count;
  }, [
    decisionLedger,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    presetId,
    lang,
    isResearchMode,
    studyCondition,
  ]);

  const resolvedNextMeetingDraft = useMemo(
    () =>
      nextMeetingIsDemo
        ? getWeek2DemoPreset(presetId, lang).transcript
        : nextMeetingDraft,
    [nextMeetingIsDemo, presetId, lang, nextMeetingDraft],
  );

  const nextMeetingDrift = useMemo<NextMeetingDriftReport | null>(() => {
    if (!nextMeetingDriftActive || !resolvedNextMeetingDraft.trim()) {
      return null;
    }
    const demoTitle = nextMeetingIsDemo
      ? getWeek2DemoPreset(presetId, lang).title
      : undefined;
    return analyzeNextMeetingDrift({
      presetId,
      prevRows: decisionLedger,
      selectedCounterfactuals,
      customMinutesRewrites,
      nextTranscript: resolvedNextMeetingDraft,
      isDemoWeek2: nextMeetingIsDemo,
      week2Title: demoTitle,
      lang,
    });
  }, [
    nextMeetingDriftActive,
    nextMeetingIsDemo,
    resolvedNextMeetingDraft,
    presetId,
    decisionLedger,
    selectedCounterfactuals,
    customMinutesRewrites,
    lang,
  ]);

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
      setFocusPersonState(
        lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
      );
      setActualMinutesState("");
      setMeetingGoal(
        lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
      );
      setDecisionNeeded(
        getPresetBriefBundle(preset.id, lang).brief.decisionNeeded,
      );
      setRole(lang === "ko" ? preset.roleKo : preset.roleEn);
      setHierarchy(lang === "ko" ? preset.hierarchyKo : preset.hierarchyEn);
      setCustomAttendeeRoles({});
      resetR3Progress();
      setTeamPackets([]);
      setTeamPacketsSimulated(false);
      setRecheckPackets([]);
      setSamplePeerProbesActiveState(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      analyzeSeqRef.current += 1;
      setIsAnalyzing(false);
      setHasStartedSession(false);
      setAnalysis(null);
      setError("");
    },
    [lang, resetR3Progress],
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

  const clearSessionForIdentitySwitch = useCallback(
    (nextTeamId: string) => {
      analyzeSeqRef.current += 1;
      setIsAnalyzing(false);
      setHasStartedSession(false);
      setPredictionState(emptyPrediction());
      setPinJots({});
      setCarriedBridges([]);
      resetSensitiveStudyGates();
      setActualMinutesState("");
      setGroupFramingModeState("artifact");
      setGroupFramingExplicit(false);
      setCustomAttendeeRoles({});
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
      setRecheckPackets([]);
      setSamplePeerProbesActiveState(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      setTelemetry(createInitialTelemetry(nextTeamId.trim()));
      setError("");
    },
    [resetSensitiveStudyGates],
  );

  const hasActiveSessionProgress =
    hasStartedSession ||
    analysis !== null ||
    actualMinutes.trim().length > 0 ||
    Object.keys(attachedQuestions).length > 0 ||
    Object.keys(roomExpectations).length > 0 ||
    Object.keys(personalHabits).length > 0 ||
    prediction.markedTurnIds.length > 0 ||
    Object.values(topicFeels).some((v) => v !== "unset") ||
    Object.keys(topicActionChoices).length > 0 ||
    Object.keys(reflections).length > 0;

  const setParticipantId = useCallback(
    (pid: string) => {
      const nextPid = pid;
      if (
        shouldResetOnIdentitySwitch({
          prevCondition: studyCondition,
          nextCondition: studyCondition,
          prevPid: participantId,
          nextPid,
          prevTeam: teamId,
          nextTeam: teamId,
          hasActiveProgress: hasActiveSessionProgress,
        })
      ) {
        clearSessionForIdentitySwitch(teamId);
      } else if (participantId.trim() !== nextPid.trim()) {
        resetSensitiveStudyGates();
      }
      setParticipantIdState(nextPid);
    },
    [
      studyCondition,
      participantId,
      hasActiveSessionProgress,
      clearSessionForIdentitySwitch,
      teamId,
      resetSensitiveStudyGates,
    ],
  );

  const setTeamId = useCallback(
    (nextTeamId: string) => {
      if (
        shouldResetOnIdentitySwitch({
          prevCondition: studyCondition,
          nextCondition: studyCondition,
          prevPid: participantId,
          nextPid: participantId,
          prevTeam: teamId,
          nextTeam: nextTeamId,
          hasActiveProgress: hasActiveSessionProgress,
        })
      ) {
        clearSessionForIdentitySwitch(nextTeamId);
      } else {
        if (teamId.trim() !== nextTeamId.trim()) {
          resetSensitiveStudyGates();
        }
        setTelemetry((t) => ({ ...t, teamId: nextTeamId.trim() }));
      }
      setTeamIdState(nextTeamId);
    },
    [
      studyCondition,
      participantId,
      teamId,
      hasActiveSessionProgress,
      clearSessionForIdentitySwitch,
      resetSensitiveStudyGates,
    ],
  );

  const setStudyCondition = useCallback(
    (cond: StudyCondition, pid?: string) => {
      const nextPid = pid !== undefined ? pid.trim() : participantId;
      if (
        shouldResetOnIdentitySwitch({
          prevCondition: studyCondition,
          nextCondition: cond,
          prevPid: participantId,
          nextPid,
          prevTeam: teamId,
          nextTeam: teamId,
          hasActiveProgress: hasActiveSessionProgress || pid !== undefined,
        })
      ) {
        clearSessionForIdentitySwitch(teamId);
      } else {
        resetSensitiveStudyGates();
      }
      setStudyConditionState(cond);
      if (cond !== null) {
        setIsResearchMode(true);
        setSamplePeerProbesActiveState(false);
        setActualMinutesState("");
      } else {
        const { hasResearchParam } = readUrlStudyParams();
        setIsResearchMode(hasResearchParam);
      }
      if (pid !== undefined) {
        setParticipantIdState(pid.trim());
      }
      if (cond === "C0") {
        setMirrorModeState("solo");
        setPureBlindModeState(false);
        setGroupFramingModeState("artifact");
        setGroupFramingExplicit(false);
        setStudyViewModeState("group-only");
        setActiveMirrorLensState("group");
      } else if (cond === "C1") {
        setMirrorModeState("solo");
        setPureBlindModeState(true);
        const nextViews: StudyViewMode =
          readUrlStudyParams().urlViews ?? "group-only";
        setStudyViewModeState(nextViews);
        if (nextViews === "group-only") {
          setActiveMirrorLensState("group");
        }
      } else if (cond === "C2") {
        setMirrorModeState("rashomon");
        setPureBlindModeState(true);
        setMediationModeState("mediated");
        const nextViews: StudyViewMode =
          readUrlStudyParams().urlViews ?? "group-only";
        setStudyViewModeState(nextViews);
        if (nextViews === "group-only") {
          setActiveMirrorLensState("group");
        }
      } else {
        setGroupFramingModeState("artifact");
        setGroupFramingExplicit(false);
        setStudyViewModeState("split");
      }
    },
    [
      participantId,
      studyCondition,
      teamId,
      hasActiveSessionProgress,
      clearSessionForIdentitySwitch,
      resetSensitiveStudyGates,
    ],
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

  const recordExampleSkimOpened = useCallback(() => {
    setTelemetry((cur) => ({
      ...cur,
      exampleSkimOpenedCount: cur.exampleSkimOpenedCount + 1,
    }));
  }, []);

  const recordXrayDemoToggled = useCallback(() => {
    setTelemetry((cur) => ({
      ...cur,
      xrayDemoToggledCount: cur.xrayDemoToggledCount + 1,
    }));
  }, []);

  const recordRepairCopy = useCallback(
    (kind: "ledger" | "patch" | "followup", meta?: string) => {
      setTelemetry((cur) => {
        if (kind === "ledger") {
          return { ...cur, ledgerCopiedCount: cur.ledgerCopiedCount + 1 };
        }
        if (kind === "patch") {
          return { ...cur, patchCopiedCount: cur.patchCopiedCount + 1 };
        }
        return {
          ...cur,
          followUpCopiedCount: cur.followUpCopiedCount + 1,
          lastFollowUpCopyMeta: meta
            ? meta.slice(0, 64)
            : cur.lastFollowUpCopyMeta,
        };
      });
    },
    [],
  );

  const setCustomAttendeeRole = useCallback(
    (speaker: string, input: CustomAttendeeRoleInput) => {
      const trimmedSpeaker = speaker.trim();
      if (!trimmedSpeaker) return;
      setCustomAttendeeRoles((cur) => ({
        ...cur,
        [trimmedSpeaker]: input,
      }));
    },
    [],
  );

  const setTopicFeel = useCallback((topicId: string, feel: TopicFeel) => {
    if (!topicId) return;
    setTopicFeels((cur) => {
      const next = { ...cur, [topicId]: feel };
      const topicRecallCount = Object.values(next).filter(
        (v) => v !== "unset",
      ).length;
      const unsureTopicCount = Object.values(next).filter(
        (v) => v === "unsure",
      ).length;
      setTelemetry((t) => ({
        ...t,
        firstPinAt:
          feel !== "unset" && !t.firstPinAt
            ? new Date().toISOString()
            : t.firstPinAt,
        topicRecallCount,
        unsureTopicCount,
      }));
      return next;
    });
  }, []);

  const setNextActionPlan = useCallback((plan: NextActionPlan) => {
    setNextActionPlanState(plan);
    setTelemetry((t) =>
      t.nextActionPlan === plan ? t : { ...t, nextActionPlan: plan },
    );
  }, []);

  const setTopicActionChoice = useCallback(
    (topicId: string, optionId: string) => {
      if (!topicId || !optionId) return;
      const topic = topics.find((t) => t.id === topicId);
      const spec = topic
        ? getTopicExecutionSpec({
            presetId,
            parsedTranscript,
            topic,
            lang,
          })
        : null;
      const option =
        spec?.actionOptions.find((o) => o.id === optionId) ?? null;
      const prevOptionId = topicActionChoices[topicId];
      const isChangingChoice =
        Boolean(prevOptionId) && prevOptionId !== optionId;

      setTopicActionChoices((cur) => ({
        ...cur,
        [topicId]: optionId,
      }));

      if (option) {
        if (
          roomExpectationsFrozenAt === null &&
          (option.polarity === "unsure" || isChangingChoice)
        ) {
          const matchedRowId =
            decisionLedger.find((r) => r.topicId === topicId)?.id ??
            (topic ? `decision-${topic.order}` : null);
          if (matchedRowId) {
            setRoomExpectations((cur) => {
              if (!(matchedRowId in cur)) return cur;
              const next = { ...cur };
              delete next[matchedRowId];
              return next;
            });
          }
        }
        setTopicFeels((cur) => {
          const next = { ...cur, [topicId]: option.impliedFeel };
          const topicRecallCount = Object.values(next).filter(
            (v) => v !== "unset",
          ).length;
          const unsureTopicCount = Object.values(next).filter(
            (v) => v === "unsure",
          ).length;
          setTelemetry((t) => ({
            ...t,
            firstPinAt:
              option.impliedFeel !== "unset" && !t.firstPinAt
                ? new Date().toISOString()
                : t.firstPinAt,
            topicRecallCount,
            unsureTopicCount,
          }));
          return next;
        });
      }
    },
    [
      topics,
      presetId,
      parsedTranscript,
      lang,
      topicActionChoices,
      roomExpectationsFrozenAt,
      decisionLedger,
    ],
  );

  const selectCounterfactual = useCallback(
    (conditionId: string, counterfactualId: string | null) => {
      if (!conditionId) return;
      const ownerRow = decisionLedger.find((r) =>
        r.openConditions.some((c) => c.id === conditionId),
      );
      const hadRowRewrite = Boolean(
        ownerRow && customMinutesRewrites[ownerRow.id]?.trim(),
      );
      if (ownerRow && counterfactualId !== null && hadRowRewrite) {
        setCustomMinutesRewrites((cur) => {
          if (!(ownerRow.id in cur)) return cur;
          const next = { ...cur };
          delete next[ownerRow.id];
          return next;
        });
      }
      if (ownerRow && counterfactualId !== null) {
        setAttachedQuestions((cur) => {
          if (!(ownerRow.id in cur)) return cur;
          const next = { ...cur };
          delete next[ownerRow.id];
          return next;
        });
      }
      if (ownerRow) {
        setRecheckPrereqOwners((cur) => {
          if (!(ownerRow.id in cur)) return cur;
          const next = { ...cur };
          delete next[ownerRow.id];
          return next;
        });
      }
      setSelectedCounterfactuals((cur) => {
        const prevId = cur[conditionId];
        const next = { ...cur };
        // If a custom rewrite was authoritative for this row, clear any stale sibling selections and apply the explicit pick cleanly.
        if (ownerRow && hadRowRewrite && counterfactualId !== null) {
          for (const cond of ownerRow.openConditions) {
            delete next[cond.id];
          }
          next[conditionId] = counterfactualId;
          setTelemetry((t) => ({
            ...t,
            patchToggledCount: t.patchToggledCount + 1,
          }));
          return next;
        }
        if (counterfactualId === null || prevId === counterfactualId) {
          if (!(conditionId in cur)) return cur;
          delete next[conditionId];
          setTelemetry((t) => ({
            ...t,
            patchToggledCount: t.patchToggledCount + 1,
          }));
          return next;
        }
        next[conditionId] = counterfactualId;
        const switched = Boolean(prevId && prevId !== counterfactualId);
        setTelemetry((t) => ({
          ...t,
          patchToggledCount: t.patchToggledCount + 1,
          counterfactualSwitchedCount: switched
            ? t.counterfactualSwitchedCount + 1
            : t.counterfactualSwitchedCount,
        }));
        return next;
      });
    },
    [decisionLedger, customMinutesRewrites],
  );

  const toggleCounterfactual = useCallback(
    (conditionId: string, counterfactualId: string) => {
      selectCounterfactual(conditionId, counterfactualId);
    },
    [selectCounterfactual],
  );

  const applyRecommendedFixes = useCallback(() => {
    const allowRewrites = !isResearchMode && studyCondition === null;
    const additions: Record<string, string> = {};
    const clearedRewriteRows: string[] = [];
    let addedCount = 0;

    for (const row of decisionLedger) {
      if (row.resolution.status === "resolved") continue;
      if (row.openConditions.length === 0) continue;

      const satisfiedByRewrite = new Set<string>();
      let hasIncompleteRewrite = false;
      if (allowRewrites) {
        const rawDraft = customMinutesRewrites[row.id];
        if (rawDraft && rawDraft.trim()) {
          const redline = evaluateLiveMinutesRewrite({
            presetId,
            row,
            draftText: rawDraft,
            lang,
          });
          if (redline.isEdited) {
            if (redline.allClosed && !redline.hasContradiction) {
              for (const chk of redline.checks) {
                if (chk.satisfied && chk.conditionId) {
                  satisfiedByRewrite.add(chk.conditionId);
                }
              }
            } else {
              hasIncompleteRewrite = true;
            }
          }
        }
      }

      const options = getRowCounterfactuals({
        presetId,
        parsedTranscript,
        row,
        lang,
      });

      let rowAdded = 0;
      for (const cond of row.openConditions) {
        if (!hasIncompleteRewrite && selectedCounterfactuals[cond.id]) continue;
        if (satisfiedByRewrite.has(cond.id)) continue;
        if (additions[cond.id]) continue;
        const firstOpt = options.find((opt) => opt.conditionId === cond.id);
        if (!firstOpt) continue;
        additions[cond.id] = firstOpt.id;
        addedCount += 1;
        rowAdded += 1;
      }
      if (hasIncompleteRewrite && rowAdded > 0) {
        clearedRewriteRows.push(row.id);
      }
    }

    if (addedCount === 0) return;

    if (clearedRewriteRows.length > 0) {
      setCustomMinutesRewrites((cur) => {
        const next = { ...cur };
        for (const rid of clearedRewriteRows) delete next[rid];
        return next;
      });
    }
    const addedCondIds = new Set(Object.keys(additions));
    const clearedQuestionRows = decisionLedger
      .filter((r) => r.openConditions.some((c) => addedCondIds.has(c.id)))
      .map((r) => r.id);
    if (clearedQuestionRows.length > 0) {
      setAttachedQuestions((cur) => {
        let changed = false;
        const next = { ...cur };
        for (const rid of clearedQuestionRows) {
          if (rid in next) {
            delete next[rid];
            changed = true;
          }
        }
        return changed ? next : cur;
      });
    }
    setSelectedCounterfactuals((cur) => ({ ...cur, ...additions }));
    setTelemetry((t) => ({
      ...t,
      patchToggledCount: t.patchToggledCount + addedCount,
    }));
  }, [
    decisionLedger,
    selectedCounterfactuals,
    customMinutesRewrites,
    presetId,
    parsedTranscript,
    lang,
    isResearchMode,
    studyCondition,
  ]);

  const clearAllFixes = useCallback(() => {
    setSelectedCounterfactuals({});
    setCustomMinutesRewrites({});
    setAttachedQuestions({});
    setRecheckPrereqOwners({});
  }, []);

  const setDecisionResolution = useCallback(
    (rowId: string, patch: Partial<DecisionResolutionRecord>) => {
      if (!rowId) return;
      setDecisionResolutions((cur) => {
        const prev: DecisionResolutionRecord = cur[rowId] ?? {
          status: "needs-check",
          note: "",
          updatedAt: null,
        };
        const nextRecord: DecisionResolutionRecord = {
          ...prev,
          ...patch,
          updatedAt:
            patch.updatedAt !== undefined
              ? patch.updatedAt
              : new Date().toISOString(),
        };
        const next = {
          ...cur,
          [rowId]: nextRecord,
        };
        const resolvedDecisionCount = Object.values(next).filter(
          (r) => r.status === "resolved",
        ).length;
        setTelemetry((t) =>
          t.resolvedDecisionCount === resolvedDecisionCount
            ? t
            : { ...t, resolvedDecisionCount },
        );
        return next;
      });
    },
    [],
  );

  const setFollowUpDraftOverride = useCallback(
    (key: string, text: string | null) => {
      if (!key) return;
      setFollowUpDraftOverrides((cur) => {
        if (text === null) {
          if (!(key in cur)) return cur;
          const next = { ...cur };
          delete next[key];
          return next;
        }
        return {
          ...cur,
          [key]: text,
        };
      });
    },
    [],
  );

  const setCustomMinutesRewrite = useCallback(
    (rowId: string, text: string | null) => {
      if (!rowId) return;
      const targetRow = decisionLedger.find((r) => r.id === rowId);
      const isActualEdit =
        text !== null &&
        text.trim().length > 0 &&
        (!targetRow ||
          text.trim().replace(/\s+/g, " ").toLowerCase() !==
            (targetRow.recordedAs ?? "").trim().replace(/\s+/g, " ").toLowerCase());
      setCustomMinutesRewrites((cur) => {
        if (!isActualEdit) {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        }
        return {
          ...cur,
          [rowId]: text as string,
        };
      });
      setRecheckPrereqOwners((cur) => {
        if (!(rowId in cur)) return cur;
        const next = { ...cur };
        delete next[rowId];
        return next;
      });
      // Enforce mutual exclusivity: an edited custom rewrite supersedes prior card selections and attached questions on that row.
      if (isActualEdit) {
        setAttachedQuestions((cur) => {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        });
      }
      if (isActualEdit && targetRow && targetRow.openConditions.length > 0) {
        setSelectedCounterfactuals((cur) => {
          let changed = false;
          const next = { ...cur };
          for (const cond of targetRow.openConditions) {
            if (cond.id in next) {
              delete next[cond.id];
              changed = true;
            }
          }
          return changed ? next : cur;
        });
      }
    },
    [decisionLedger],
  );

  const setAttachedQuestion = useCallback(
    (rowId: string, question: string | null) => {
      if (!rowId) return;
      const trimmed = question !== null ? question.trim() : "";
      if (!trimmed) {
        setAttachedQuestions((cur) => {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        });
        return;
      }
      const targetRow = decisionLedger.find((r) => r.id === rowId);
      setAttachedQuestions((cur) => ({
        ...cur,
        [rowId]: trimmed,
      }));
      setRecheckPrereqOwners((cur) => {
        if (!(rowId in cur)) return cur;
        const next = { ...cur };
        delete next[rowId];
        return next;
      });
      // Enforce clean mutual exclusivity: Attach Question clears custom rewrite and card patches on that row.
      setCustomMinutesRewrites((cur) => {
        if (!(rowId in cur)) return cur;
        const next = { ...cur };
        delete next[rowId];
        return next;
      });
      if (targetRow && targetRow.openConditions.length > 0) {
        setSelectedCounterfactuals((cur) => {
          let changed = false;
          const next = { ...cur };
          for (const cond of targetRow.openConditions) {
            if (cond.id in next) {
              delete next[cond.id];
              changed = true;
            }
          }
          return changed ? next : cur;
        });
      }
    },
    [decisionLedger],
  );

  const setRealityCheck = useCallback(
    (conditionId: string, outcome: RealityCheckOutcome) => {
      if (!conditionId) return;
      setRealityChecks((cur) => ({
        ...cur,
        [conditionId]: outcome,
      }));
    },
    [],
  );

  const setNextMeetingDraft = useCallback((text: string) => {
    setNextMeetingDraftState(text);
    setNextMeetingIsDemo(false);
  }, []);

  const loadWeek2Demo = useCallback(() => {
    const demo = getWeek2DemoPreset(presetId, lang);
    setNextMeetingDraftState(demo.transcript);
    setNextMeetingIsDemo(true);
    setNextMeetingDriftActive(true);
  }, [presetId, lang]);

  const runNextMeetingDrift = useCallback(
    (customTranscript?: string) => {
      const targetText =
        customTranscript !== undefined
          ? customTranscript
          : resolvedNextMeetingDraft;
      if (customTranscript !== undefined) {
        setNextMeetingDraftState(customTranscript);
        setNextMeetingIsDemo(false);
      }
      setNextMeetingDriftActive(Boolean(targetText.trim()));
    },
    [resolvedNextMeetingDraft],
  );

  const clearNextMeetingDrift = useCallback(() => {
    setNextMeetingDraftState("");
    setNextMeetingIsDemo(false);
    setNextMeetingDriftActive(false);
  }, []);

  const saveCurrentMeetingToSessionHistory = useCallback(() => {
    if (decisionLedger.length === 0) return;
    const recordId = `${presetId}:${transcriptHash}`;
    const record = buildCurrentContinuityRecord({
      id: recordId,
      presetId,
      title: meetingBrief.title,
      rows: decisionLedger,
      turns: parsedTranscript.turns,
      selectedCounterfactuals,
      customMinutesRewrites,
      realityChecks,
      nextMeetingDrift,
      lang,
    });
    setSessionHistory((cur) => {
      const idx = cur.findIndex((item) => item.id === record.id);
      if (idx >= 0) {
        const next = [...cur];
        next[idx] = record;
        return next;
      }
      return [...cur, record];
    });
  }, [
    presetId,
    transcriptHash,
    meetingBrief.title,
    decisionLedger,
    parsedTranscript.turns,
    selectedCounterfactuals,
    customMinutesRewrites,
    realityChecks,
    nextMeetingDrift,
    lang,
  ]);

  const clearSessionHistory = useCallback(() => {
    setSessionHistory([]);
  }, []);

  const setConditionalProbe = useCallback(
    (rowId: string, stance: ConditionalActionStance | null) => {
      if (!rowId) return;
      setConditionalProbes((cur) => {
        if (stance === null) {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        }
        return { ...cur, [rowId]: stance };
      });
    },
    [],
  );

  const setActualMinutes = useCallback((text: string) => {
    setActualMinutesState(text);
  }, []);

  const setRoomExpectation = useCallback(
    (rowId: string, exp: Pick<RoomExpectation, "belief" | "confidence">) => {
      if (!rowId) return;
      const belief: RoomBelief =
        exp.belief === "same" ||
        exp.belief === "different" ||
        exp.belief === "unsure"
          ? exp.belief
          : "unsure";
      const confidence: ConfidenceLevel =
        belief === "unsure"
          ? 50
          : exp.confidence === 90 || exp.confidence === 75 || exp.confidence === 50
            ? exp.confidence
            : 50;

      setRoomExpectations((cur) => {
        const existing = cur[rowId];
        // NEVER overwrite a frozen before-mirror expectation once /mirror has been viewed
        if (
          roomExpectationsFrozenAt !== null &&
          existing?.timing === "before-mirror"
        ) {
          return cur;
        }
        const timing: RoomExpectation["timing"] =
          roomExpectationsFrozenAt === null ? "before-mirror" : "after-mirror";
        return {
          ...cur,
          [rowId]: { belief, confidence, timing },
        };
      });
    },
    [roomExpectationsFrozenAt],
  );

  const clearRoomExpectation = useCallback(
    (rowId: string) => {
      if (!rowId) return;
      setRoomExpectations((cur) => {
        const existing = cur[rowId];
        if (!existing) return cur;
        if (
          roomExpectationsFrozenAt !== null &&
          existing.timing === "before-mirror"
        ) {
          return cur;
        }
        const next = { ...cur };
        delete next[rowId];
        return next;
      });
    },
    [roomExpectationsFrozenAt],
  );

  const setPersonalHabit = useCallback((rowId: string, phrase: string) => {
    if (!rowId) return;
    setPersonalHabits((cur) => {
      const existing = cur[rowId];
      return {
        ...cur,
        [rowId]: {
          rowId,
          phrase,
          savedIntention: existing?.savedIntention ?? false,
          observedUse: existing?.observedUse ?? "unset",
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const togglePersonalHabitIntention = useCallback(
    (rowId: string) => {
      if (!rowId) return;
      const defaultPhrase =
        personalCards.find((c) => c.rowId === rowId)?.microHabit
          .defaultPhrase ?? "";
      setPersonalHabits((cur) => {
        const existing = cur[rowId];
        return {
          ...cur,
          [rowId]: {
            rowId,
            phrase: existing?.phrase ?? defaultPhrase,
            savedIntention: !(existing?.savedIntention ?? false),
            observedUse: existing?.observedUse ?? "unset",
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [personalCards],
  );

  const setPersonalHabitObservedUse = useCallback(
    (rowId: string, use: "unset" | "used" | "skipped") => {
      if (!rowId) return;
      const defaultPhrase =
        personalCards.find((c) => c.rowId === rowId)?.microHabit
          .defaultPhrase ?? "";
      setPersonalHabits((cur) => {
        const existing = cur[rowId];
        return {
          ...cur,
          [rowId]: {
            rowId,
            phrase: existing?.phrase ?? defaultPhrase,
            savedIntention: existing?.savedIntention ?? false,
            observedUse: use,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [personalCards],
  );

  const setActiveMirrorLens = useCallback(
    (lens: SplitMirrorLens) => {
      if (effectiveStudyViewMode === "group-only" && lens === "personal") {
        return;
      }
      setActiveMirrorLensState((prev) => {
        if (lens === "personal" && prev !== "personal") {
          setPersonalViewVisits((count) => count + 1);
        }
        return lens;
      });
    },
    [effectiveStudyViewMode],
  );

  const setGroupFramingMode = useCallback(
    (mode: GroupFramingMode) => {
      if (studyCondition === "C0") {
        setGroupFramingModeState("artifact");
        return;
      }
      if (!isResearchMode) {
        if (mode === "anon") {
          setGroupFramingModeState("anon");
          setGroupFramingExplicit(true);
        } else {
          setGroupFramingModeState("artifact");
          setGroupFramingExplicit(false);
        }
        return;
      }
      if (
        (studyCondition === "C1" || studyCondition === "C2") &&
        mode === "raw"
      ) {
        setGroupFramingModeState("anon");
        return;
      }
      setGroupFramingModeState(mode);
    },
    [isResearchMode, studyCondition],
  );

  const setRecheckPrereqOwner = useCallback((rowId: string, owns: boolean) => {
    if (!rowId) return;
    setRecheckPrereqOwners((cur) => ({
      ...cur,
      [rowId]: Boolean(owns),
    }));
  }, []);

  const setRecheckProbe = useCallback(
    (rowId: string, stance: ConditionalActionStance | null) => {
      if (!rowId) return;
      if (stance === null) {
        setRecheckProbes((cur) => {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        });
        setRecheckPrereqOwners((cur) => {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        });
        setRecheckProbeDraftSigs((cur) => {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        });
        return;
      }
      const boundSig = currentRowDraftSigs[rowId] ?? "";
      setRecheckProbes((cur) => ({ ...cur, [rowId]: stance }));
      setRecheckProbeDraftSigs((cur) => {
        if (!boundSig) {
          if (!(rowId in cur)) return cur;
          const next = { ...cur };
          delete next[rowId];
          return next;
        }
        return { ...cur, [rowId]: boundSig };
      });
    },
    [currentRowDraftSigs],
  );

  const setSamplePeerProbesActive = useCallback(
    (on: boolean) => {
      if (on && (isResearchMode || studyCondition !== null)) return;
      setSamplePeerProbesActiveState(on);
    },
    [isResearchMode, studyCondition],
  );

  const importRecheckPacketCode = useCallback(
    (code: string) => {
      const decoded = decodeBlindPinPacket(code);
      if (!decoded.ok) return decoded;
      const pkt = decoded.packet;
      if (focusPerson.trim() && isSameSpeakerName(pkt.speaker, focusPerson)) {
        return {
          ok: false as const,
          error: "self-duplicate",
          selfDuplicate: true,
          speaker: pkt.speaker,
        };
      }
      const hasRecheckAnswers = Boolean(
        pkt.packetPhase === "recheck" &&
          pkt.recheckProbes &&
          Object.keys(pkt.recheckProbes).length > 0,
      );
      if (!hasRecheckAnswers) {
        return {
          ok: false as const,
          error: "empty-recheck",
          emptyRecheck: true,
          speaker: pkt.speaker,
        };
      }
      const hashMismatch = pkt.transcriptHash !== transcriptHash;
      const allowRewrites = !isResearchMode && studyCondition === null;
      const activeRewrites = allowRewrites ? customMinutesRewrites : {};
      let anyRowMatches = false;
      if (!hashMismatch) {
        for (const row of decisionLedger) {
          const hasProbeForRow = Boolean(
            pkt.recheckProbes?.[row.id] ?? pkt.recheckProbes?.[row.topicId],
          );
          if (!hasProbeForRow) continue;
          const currentDraftRowSig = currentRowDraftSigs[row.id] ?? "";
          if (!currentDraftRowSig) continue;
          const legacyRowSig = computeRowRecheckSignature(
            row.id,
            row.openConditions.map((c) => c.id),
            selectedCounterfactuals,
            activeRewrites,
          );
          const pktRowSig =
            pkt.rowRecheckSignatures?.[row.id] ??
            pkt.rowRecheckSignatures?.[row.topicId] ??
            "";
          if (
            pktRowSig &&
            (pktRowSig === currentDraftRowSig ||
              (!minutesHash && legacyRowSig && pktRowSig === legacyRowSig))
          ) {
            anyRowMatches = true;
            break;
          }
        }
      }
      const signatureMismatch = !hashMismatch && !anyRowMatches;
      setRecheckPackets((cur) => {
        const key = pkt.speaker.trim().toLowerCase();
        const filtered = cur.filter(
          (p) => p.speaker.trim().toLowerCase() !== key,
        );
        return [...filtered, pkt];
      });
      setSamplePeerProbesActiveState(false);
      return {
        ok: true as const,
        speaker: pkt.speaker,
        hashMismatch,
        signatureMismatch,
      };
    },
    [
      focusPerson,
      transcriptHash,
      isResearchMode,
      studyCondition,
      customMinutesRewrites,
      selectedCounterfactuals,
      decisionLedger,
      currentRowDraftSigs,
      minutesHash,
    ],
  );

  const clearRecheckPackets = useCallback(() => {
    setRecheckPackets([]);
  }, []);

  const exportRecheckPacketCode = useCallback((): string => {
    const allowRewrites = !isResearchMode && studyCondition === null;
    const activeRewrites = allowRewrites ? customMinutesRewrites : {};
    const signature = computeRecheckSignature(
      selectedCounterfactuals,
      activeRewrites,
    );
    const freshRecheckProbes: Record<string, ConditionalActionStance> = {};
    const freshRecheckPrereqOwners: Record<string, boolean> = {};
    const rowRecheckSignatures: Record<string, string> = {};
    for (const row of decisionLedger) {
      const stance = recheckProbes[row.id];
      const currentDraftRowSig = currentRowDraftSigs[row.id] ?? "";
      const boundSig = recheckProbeDraftSigs[row.id] ?? "";
      if (stance && currentDraftRowSig && boundSig === currentDraftRowSig) {
        freshRecheckProbes[row.id] = stance;
        rowRecheckSignatures[row.id] = currentDraftRowSig;
        if (row.id in recheckPrereqOwners) {
          freshRecheckPrereqOwners[row.id] = Boolean(recheckPrereqOwners[row.id]);
        }
      }
    }
    const pkt = createBlindPinPacket({
      turns: parsedTranscript.turns,
      speaker: focusPerson,
      prediction: {
        predictedDissentClosed: null,
        predictedQuietSpeaker: "",
        intendedStance: "",
        intendedNote: "",
        markedTurnIds: [],
        pinFeels: {},
        peekedTranscript: false,
      },
      packetPhase: "recheck",
      ...(Object.keys(freshRecheckProbes).length > 0
        ? { recheckProbes: freshRecheckProbes }
        : {}),
      ...(Object.keys(freshRecheckPrereqOwners).length > 0
        ? { recheckPrereqOwners: freshRecheckPrereqOwners }
        : {}),
      ...(signature ? { recheckSignature: signature } : {}),
      ...(Object.keys(rowRecheckSignatures).length > 0
        ? { rowRecheckSignatures }
        : {}),
    });
    return encodePacketCode(pkt);
  }, [
    isResearchMode,
    studyCondition,
    selectedCounterfactuals,
    customMinutesRewrites,
    decisionLedger,
    currentRowDraftSigs,
    recheckProbeDraftSigs,
    parsedTranscript.turns,
    focusPerson,
    recheckProbes,
    recheckPrereqOwners,
  ]);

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
    // Once /mirror has been exposed, freeze initial conditionalProbes so post-exposure ExecutionProbe answers never leak into initial calibration packets!
    const frozenInitialProbes =
      roomExpectationsFrozenAt !== null ? preMirrorConditionalProbes : conditionalProbes;
    const hasProbes = Object.keys(frozenInitialProbes).length > 0;
    return createBlindPinPacket({
      turns: parsedTranscript.turns,
      speaker: focusPerson,
      prediction,
      topicFeels,
      topicActions: myTopicActions,
      nextActionPlan,
      ...(hasProbes ? { packetPhase: "initial" as const, conditionalProbes: frozenInitialProbes } : {}),
    });
  }, [
    parsedTranscript.turns,
    focusPerson,
    prediction,
    topicFeels,
    myTopicActions,
    nextActionPlan,
    roomExpectationsFrozenAt,
    preMirrorConditionalProbes,
    conditionalProbes,
  ]);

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
      // P0.3: Reject post-edit recheck packets in initial team packet ingestion
      if (pkt.packetPhase === "recheck") {
        return {
          ok: false as const,
          error: "recheck-phase-packet",
          speaker: pkt.speaker,
        };
      }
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
      setSamplePeerProbesActiveState(false);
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

  const beginSessionRun = useCallback(
    (options?: { preserveExampleSkimCount?: boolean }) => {
      setHasStartedSession(true);
      setPureBlindModeState(studyCondition === "C0" ? false : true);
      setPredictionState(emptyPrediction());
      setPinJots({});
      setCarriedBridges([]);
      resetSensitiveStudyGates({
        preserveSessionHistory: !isResearchMode && studyCondition === null,
      });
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
      setTelemetry((cur) => ({
        ...createInitialTelemetry(teamId.trim()),
        exampleSkimOpenedCount: computeSessionStartTelemetryCount({
          preserveExampleSkimCount: options?.preserveExampleSkimCount,
          prevExampleSkimOpenedCount: cur.exampleSkimOpenedCount,
        }),
      }));
      setError("");
    },
    [isResearchMode, studyCondition, resetSensitiveStudyGates, teamId],
  );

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
      setFocusPersonState(nextFocus);
      setActualMinutesState("");
      setMeetingGoal(nextGoal);
      setDecisionNeeded(
        getPresetBriefBundle(preset.id, lang).brief.decisionNeeded,
      );
      setRole(nextRole);
      setHierarchy(nextHierarchy);
      setCustomAttendeeRoles({});
      if (studyCondition === null || studyCondition === "C2") {
        setMirrorModeState("rashomon");
      }
      setTeamPackets([]);
      setTeamPacketsSimulated(false);
      setRecheckPackets([]);
      setSamplePeerProbesActiveState(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      beginSessionRun({ preserveExampleSkimCount: true });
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

  const startDirectAudit = useCallback(
    (targetPresetId?: string, customFocus?: string) => {
      if (targetPresetId) {
        const matched = TRANSCRIPT_PRESETS.find((p) => p.id === targetPresetId);
        if (matched) {
          startExample(matched.id, customFocus);
          return;
        }
      }
      const trimmedFocus = customFocus?.trim() ?? "";
      const seatChanged =
        Boolean(trimmedFocus) && !isSameSpeakerName(trimmedFocus, focusPerson);
      const nextFocus = trimmedFocus || focusPerson;
      if (seatChanged) {
        probeSeqRef.current += 1;
        probeAbortRef.current?.abort();
        probeAbortRef.current = null;
        lastProbeHashRef.current = "";
        setDynamicProbes({});
        setDynamicProbeStatus("idle");
        setFocusPersonState(trimmedFocus);
        setTopicActionChoices({});
        setPreMirrorTopicActions({});
        setPreMirrorConditionalProbes({});
        setRoomExpectations({});
        setRoomExpectationsFrozenAt(null);
        setPersonalHabits({});
        setRecheckProbeDraftSigs({});
        setConditionalProbes({});
        setRecheckProbes({});
        setRecheckPrereqOwners({});
        setActiveMirrorLensState("group");
        setPersonalViewVisits(0);
      }
      if (!hasStartedSession) {
        beginSessionRun();
      } else {
        setHasStartedSession(true);
      }
      if (!analysis || seatChanged) {
        void runAnalysisRequest({
          transcript,
          focusPerson: nextFocus,
          meetingGoal,
          role,
          hierarchy,
        });
      }
    },
    [
      startExample,
      focusPerson,
      hasStartedSession,
      beginSessionRun,
      analysis,
      runAnalysisRequest,
      transcript,
      meetingGoal,
      role,
      hierarchy,
    ],
  );

  const startNotesOnlyAudit = useCallback(
    (notesText: string) => {
      const trimmed = notesText.trim();
      if (!trimmed) return;
      analyzeSeqRef.current += 1;
      setIsAnalyzing(false);
      setPresetId("custom");
      setTranscriptState("");
      setActualMinutesState(trimmed);
      setFocusPersonState("");
      setMeetingGoal("");
      setDecisionNeeded("");
      setRole("");
      setHierarchy("");
      setCustomAttendeeRoles({});
      setTeamPackets([]);
      setTeamPacketsSimulated(false);
      setRecheckPackets([]);
      setSamplePeerProbesActiveState(false);
      setMediatedOverrides({});
      setMediatedRoomIllusion(null);
      beginSessionRun();
    },
    [beginSessionRun],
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
    const sanitized = sanitizeStudyExportFields({
      speakerOrder: parsedTranscript.speakers.map((s) => s.name),
      participantId,
      focusPerson: analysis?.focusPerson ?? focusPerson,
      prediction,
      reflections,
      moments: (analysis?.moments ?? []).map((m) => ({
        id: m.id,
        timestampStart: m.timestampStart,
        timestampEnd: m.timestampEnd,
      })),
      chosenTrigger: chosenTrigger
        ? {
            id: chosenTrigger.id,
            whenCue: chosenTrigger.whenCue,
            thenMove: chosenTrigger.thenMove,
          }
        : null,
      customWhenCue,
      customThenMove,
      checkIn,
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
    const topicRecallCount = Object.values(topicFeels).filter(
      (v) => v !== "unset",
    ).length;
    const unsureTopicCount = Object.values(topicFeels).filter(
      (v) => v === "unsure",
    ).length;
    const resolvedDecisionCount = Object.values(decisionResolutions).filter(
      (r) => r.status === "resolved",
    ).length;

    const telemetrySnapshot: StudyTelemetry = {
      ...telemetry,
      sessionId,
      teamId: resolvedTeamId,
      pinJotCount: Object.keys(pinJots).length,
      bridgeCarriedCount: carriedBridges.length,
      packOrigin,
      topicRecallCount,
      unsureTopicCount,
      nextActionPlan,
      resolvedDecisionCount,
    };

    const observedItems = Object.values(rowCompatibilities).filter(
      (entry) =>
        entry.initial.source === "observed-team" &&
        entry.initial.observedCount >= 2,
    );
    const observedConflictCount = observedItems.filter(
      (entry) => entry.initial.status === "incompatible",
    ).length;
    const recheckResolvedCount = Object.values(rowVerificationStates).filter(
      (state) => state.stage === "recheck-verified",
    ).length;
    const executionVerification: ExecutionVerificationTelemetry = {
      observedConflictCount,
      recheckResolvedCount,
      executionConflictRate:
        observedItems.length > 0
          ? Number((observedConflictCount / observedItems.length).toFixed(4))
          : null,
    };

    const validCalibrationCards = personalCards.filter(
      (c) =>
        c.myExpectation?.timing === "before-mirror" &&
        c.basis === "observed-team" &&
        c.outcome !== "unpredicted" &&
        c.outcome !== "unobservable",
    );
    const byConfidence: Record<"50" | "75" | "90", SplitMirrorConfidenceBucket> =
      {
        "50": { total: 0, blindSpot: 0, calibrated: 0 },
        "75": { total: 0, blindSpot: 0, calibrated: 0 },
        "90": { total: 0, blindSpot: 0, calibrated: 0 },
      };
    for (const card of validCalibrationCards) {
      const confKey = String(card.myExpectation?.confidence ?? 50) as
        | "50"
        | "75"
        | "90";
      const bucket = byConfidence[confKey];
      if (!bucket) continue;
      bucket.total += 1;
      if (card.outcome === "blind-spot") {
        bucket.blindSpot += 1;
      } else if (
        card.outcome === "calibrated-match" ||
        card.outcome === "calibrated-split"
      ) {
        bucket.calibrated += 1;
      }
    }
    const savedIntentionCount = Object.values(personalHabits).filter(
      (h) => h.savedIntention,
    ).length;
    const observedHabitUsedCount = Object.values(personalHabits).filter(
      (h) => h.observedUse === "used",
    ).length;
    const selfMarkedRowCount = Object.values(rowVerificationStates).filter(
      (state) => state.stage === "self-marked",
    ).length;
    const teamRecheckedRowCount = Object.values(rowVerificationStates).filter(
      (state) => state.stage === "recheck-verified",
    ).length;
    const splitMirror: SplitMirrorTelemetry = {
      framingMode: effectiveGroupFramingMode,
      framingExplicit: effectiveGroupFramingExplicit,
      studyViewMode: effectiveStudyViewMode,
      minutesSourceKind,
      roomExpectationsCount: Object.keys(roomExpectations).length,
      validCalibrationCount: validCalibrationCards.length,
      blindSpotCount: validCalibrationCards.filter(
        (c) => c.outcome === "blind-spot",
      ).length,
      byConfidence,
      personalViewVisits,
      savedIntentionCount,
      observedHabitUsedCount,
      selfMarkedRowCount,
      teamRecheckedRowCount,
    };

    return {
      exportedAt: new Date().toISOString(),
      version: "mm-study-v1",
      sessionId,
      teamId: resolvedTeamId,
      studyCondition,
      participantId: sanitized.participantId,
      lang,
      presetId,
      transcriptHash,
      turnCount: parsedTranscript.turns.length,
      focusPerson: sanitized.focusPerson,
      mirrorMode,
      mediationMode,
      packOrigin,
      mergedTeamPacketCount: validTeamPackets.length,
      prediction: sanitized.prediction,
      calibration,
      rashomonSummary,
      reflections: sanitized.reflections,
      contestedAuditTrail: sanitized.contestedAuditTrail,
      chosenTrigger: sanitized.chosenTrigger,
      checkIn: sanitized.checkIn,
      postProbe,
      withinModeProbe,
      telemetry: telemetrySnapshot,
      executionVerification,
      splitMirror,
    };
  }, [
    parsedTranscript.speakers,
    parsedTranscript.turns.length,
    reflections,
    analysis,
    rashomonPack.origin,
    validTeamPackets.length,
    teamPacketsSimulated,
    telemetry,
    teamId,
    pinJots,
    carriedBridges.length,
    topicFeels,
    nextActionPlan,
    decisionResolutions,
    studyCondition,
    participantId,
    lang,
    presetId,
    transcriptHash,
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
    rowCompatibilities,
    rowVerificationStates,
    personalCards,
    personalHabits,
    effectiveGroupFramingMode,
    effectiveGroupFramingExplicit,
    effectiveStudyViewMode,
    minutesSourceKind,
    roomExpectations,
    personalViewVisits,
  ]);

  const hasTopicRecall =
    Object.values(topicFeels).some((v) => v !== "unset") ||
    Object.keys(topicActionChoices).length > 0 ||
    nextActionPlan !== "unset";

  const hasResumableSession =
    hasStartedSession ||
    Boolean(analysis) ||
    prediction.markedTurnIds.length > 0 ||
    hasTopicRecall;

  const resumeRoute: "/predict" | "/mirror" | "/takeaway" | null = useMemo(() => {
    if (!hasResumableSession) return null;
    if (
      chosenTriggerId !== null &&
      (Object.values(reflections).some((r) => r.refined) || checkIn.saved)
    ) {
      return "/takeaway";
    }
    if (!isResearchMode && studyCondition === null) {
      return hasStartedSession ? "/mirror" : null;
    }
    if (
      analysis !== null &&
      (studyCondition === "C0" ||
        (Boolean(telemetry.blindRecallCompletedAt) &&
          (prediction.markedTurnIds.length > 0 ||
            prediction.predictedDissentClosed !== null ||
            hasTopicRecall)))
    ) {
      return "/mirror";
    }
    return "/predict";
  }, [
    hasResumableSession,
    chosenTriggerId,
    reflections,
    checkIn.saved,
    isResearchMode,
    hasStartedSession,
    analysis,
    studyCondition,
    telemetry.blindRecallCompletedAt,
    prediction.markedTurnIds.length,
    prediction.predictedDissentClosed,
    hasTopicRecall,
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
    resetSensitiveStudyGates({
      preserveSessionHistory: !isResearchMode && studyCondition === null,
    });
    setActualMinutesState("");
    setCustomAttendeeRoles({});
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
  }, [isResearchMode, studyCondition, resetSensitiveStudyGates, teamId]);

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
    decisionNeeded,
    setDecisionNeeded,
    role,
    setRole,
    hierarchy,
    setHierarchy,
    customAttendeeRoles,
    setCustomAttendeeRole,
    meetingBrief,
    attendeeProfiles,
    focusProfile,
    topics,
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
    recordExampleSkimOpened,
    recordXrayDemoToggled,
    recordRepairCopy,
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
    topicFeels,
    setTopicFeel,
    topicActionChoices,
    setTopicActionChoice,
    nextActionPlan,
    setNextActionPlan,
    nextActionNote,
    setNextActionNote,
    analysis,
    calibration,
    rashomonPack,
    rashomonSummary,
    recallDecisionLedger,
    decisionLedger,
    rowCollisions,
    orderedRowCollisions,
    selectedCounterfactuals,
    selectCounterfactual,
    toggleCounterfactual,
    applyRecommendedFixes,
    clearAllFixes,
    activePatchCount,
    inspectorSelection,
    setInspectorSelection,
    decisionResolutions,
    setDecisionResolution,
    followUpDraftOverrides,
    setFollowUpDraftOverride,
    customMinutesRewrites,
    setCustomMinutesRewrite,
    attachedQuestions,
    setAttachedQuestion,
    isNotesOnlySession,
    realityChecks,
    setRealityCheck,
    nextMeetingDraft: resolvedNextMeetingDraft,
    setNextMeetingDraft,
    nextMeetingIsDemo,
    nextMeetingDrift,
    loadWeek2Demo,
    runNextMeetingDrift,
    clearNextMeetingDrift,
    sessionHistory,
    saveCurrentMeetingToSessionHistory,
    clearSessionHistory,
    showSampleTeamHistory,
    setShowSampleTeamHistory,
    conditionalProbes,
    setConditionalProbe,
    recheckProbes,
    setRecheckProbe,
    recheckPrereqOwners,
    setRecheckPrereqOwner,
    recheckPackets,
    validRecheckPackets,
    importRecheckPacketCode,
    clearRecheckPackets,
    exportRecheckPacketCode,
    samplePeerProbesActive,
    setSamplePeerProbesActive,
    dotMap,
    rowVerificationStates,
    rowCompatibilities,
    actualMinutes,
    setActualMinutes,
    minutesSourceKind,
    roomExpectations,
    setRoomExpectation,
    clearRoomExpectation,
    roomExpectationsFrozenAt,
    personalHabits,
    setPersonalHabit,
    togglePersonalHabitIntention,
    setPersonalHabitObservedUse,
    activeMirrorLens: effectiveActiveMirrorLens,
    setActiveMirrorLens,
    groupFramingMode: effectiveGroupFramingMode,
    setGroupFramingMode,
    groupFramingExplicit: effectiveGroupFramingExplicit,
    studyViewMode: effectiveStudyViewMode,
    personalCards,
    probesByRow,
    groupFramingByRow,
    dynamicProbes,
    dynamicProbeStatus,
    recheckProbeDraftSigs,
    recheckStaleByRow,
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
    startDirectAudit,
    startNotesOnlyAudit,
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
