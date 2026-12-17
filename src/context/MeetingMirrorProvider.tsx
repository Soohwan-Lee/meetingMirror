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
import {
  computeCalibrationGap,
  emptyPrediction,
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
  computeRashomonSummary,
  getRashomonPack,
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

const STORAGE_KEY = "meetingmirror:v3";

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
  hasStartedSession: boolean;
  prediction: UserPrediction;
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

  hasStartedSession: boolean;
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
  const initialPreset = TRANSCRIPT_PRESETS[0];

  const [presetId, setPresetId] = useState<string>(initialPreset.id);
  const [focusPerson, setFocusPerson] = useState<string>(
    initialPreset.defaultFocusKo,
  );
  const [transcript, setTranscript] = useState<string>(
    initialPreset.transcriptKo,
  );
  const [meetingGoal, setMeetingGoal] = useState<string>(
    initialPreset.meetingGoalKo,
  );
  const [role, setRole] = useState<string>(initialPreset.roleKo);
  const [hierarchy, setHierarchy] = useState<string>(initialPreset.hierarchyKo);
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>("rashomon");
  const [mediationMode, setMediationMode] = useState<MediationMode>("mediated");
  const [pureBlindMode, setPureBlindModeState] = useState<boolean>(true);

  const [hasStartedSession, setHasStartedSession] = useState(false);
  const [prediction, setPredictionState] = useState<UserPrediction>(
    emptyPrediction,
  );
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

  // Hydrate once from sessionStorage (client only).
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<PersistShape>;
      if (typeof saved.presetId === "string") setPresetId(saved.presetId);
      if (typeof saved.focusPerson === "string")
        setFocusPerson(saved.focusPerson);
      if (typeof saved.transcript === "string") setTranscript(saved.transcript);
      if (typeof saved.meetingGoal === "string")
        setMeetingGoal(saved.meetingGoal);
      if (typeof saved.role === "string") setRole(saved.role);
      if (typeof saved.hierarchy === "string") setHierarchy(saved.hierarchy);
      if (saved.mirrorMode === "rashomon" || saved.mirrorMode === "solo")
        setMirrorMode(saved.mirrorMode);
      if (saved.mediationMode === "mediated" || saved.mediationMode === "raw")
        setMediationMode(saved.mediationMode);
      if (typeof saved.pureBlindMode === "boolean")
        setPureBlindModeState(saved.pureBlindMode);
      if (typeof saved.hasStartedSession === "boolean")
        setHasStartedSession(saved.hasStartedSession);
      if (saved.prediction)
        setPredictionState({ ...emptyPrediction(), ...saved.prediction });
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
    } catch {
      // ignore corrupt session cache
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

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
    setTranscript(targetTranscript);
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
        hasStartedSession,
        prediction,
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
    hasStartedSession,
    prediction,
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

  const calibration = useMemo(() => {
    if (!analysis) return null;
    return computeCalibrationGap(prediction, analysis, parsedTranscript.turns);
  }, [analysis, prediction, parsedTranscript.turns]);

  const rashomonPack = useMemo(
    () => getRashomonPack(presetId, parsedTranscript.turns, analysis, lang),
    [presetId, parsedTranscript.turns, analysis, lang],
  );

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
      setTranscript(lang === "ko" ? preset.transcriptKo : preset.transcriptEn);
      setFocusPerson(
        lang === "ko" ? preset.defaultFocusKo : preset.defaultFocusEn,
      );
      setMeetingGoal(
        lang === "ko" ? preset.meetingGoalKo : preset.meetingGoalEn,
      );
      setRole(lang === "ko" ? preset.roleKo : preset.roleEn);
      setHierarchy(lang === "ko" ? preset.hierarchyKo : preset.hierarchyEn);
      setHasStartedSession(false);
      setAnalysis(null);
      setError("");
    },
    [lang],
  );

  const setPrediction = useCallback((patch: Partial<UserPrediction>) => {
    setPredictionState((cur) => ({ ...cur, ...patch }));
  }, []);

  const setPureBlindMode = useCallback((enabled: boolean) => {
    setPureBlindModeState(enabled);
    if (!enabled) {
      setPredictionState((cur) =>
        cur.peekedTranscript ? cur : { ...cur, peekedTranscript: true },
      );
    }
  }, []);

  const toggleMarkedTurn = useCallback(
    (turnId: string, feel: PinFeel = "unresolved") => {
      setPredictionState((cur) => {
        const exists = cur.markedTurnIds.includes(turnId);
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
  }, []);

  const runAnalysisRequest = useCallback(async (): Promise<boolean> => {
    setIsAnalyzing(true);
    setError("");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          focusPerson,
          meetingGoal: meetingGoal.trim() || undefined,
          role: role.trim() || undefined,
          hierarchy: hierarchy.trim() || undefined,
          lang,
        }),
      });
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          fallback?: AnalysisResult;
        } | null;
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
      setError("analyze-failed");
      return false;
    } finally {
      setIsAnalyzing(false);
    }
  }, [transcript, focusPerson, meetingGoal, role, hierarchy, lang]);

  const startSession = useCallback(() => {
    setHasStartedSession(true);
    setPureBlindModeState(true);
    setPredictionState(emptyPrediction());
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
    void runAnalysisRequest();
  }, [runAnalysisRequest]);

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
      const userInterpretations = Object.fromEntries(
        Object.entries(reflections)
          .filter(([, v]) => v.stance !== "unset")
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

  const resetSession = useCallback(() => {
    setHasStartedSession(false);
    setPureBlindModeState(true);
    setPredictionState(emptyPrediction());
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
    setError("");
  }, []);

  const value: MeetingMirrorContextValue = {
    presetId,
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    parsedTranscript,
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
    hasStartedSession,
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
    retryAnalyze: runAnalysisRequest,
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
