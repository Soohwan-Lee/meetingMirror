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
import type {
  AnalysisResult,
  CollaboratorPortrait,
  Episode,
  Experiment,
  FollowUpReport,
} from "@/lib/meetingmirror";
import {
  SAMPLE_FOCUS,
  sampleTranscriptFor,
} from "@/lib/meetingmirror";
import { useLang } from "@/i18n/LanguageProvider";

/** True if the transcript is still an untouched sample (either language). */
function isPristineSample(value: string): boolean {
  return (
    value.trim() === sampleTranscriptFor("en").trim() ||
    value.trim() === sampleTranscriptFor("ko").trim() ||
    value.trim() === ""
  );
}

/**
 * AEN (Accountable Evidence Negotiation) resolution states, replacing the old
 * accept/revise/reject model. The key semantic shift from Ver.1: the third
 * state is "unresolved" (the AI reading is PRESERVED as a visible tension), not
 * "rejected" (silently dropped) — so an evidence-backed observation can never
 * disappear without a trace. The system forces process, not conclusion.
 */
export type Stance = "unset" | "supported" | "reframed" | "unresolved";

export type ReflectionState = Record<
  string,
  {
    stance: Stance;
    response: string;
    context: string;
    refined: boolean;
  }
>;

const STORAGE_KEY = "meetingmirror:v1";

type PersistShape = {
  focusPerson: string;
  transcript: string;
  meetingGoal: string;
  role: string;
  analysis: AnalysisResult | null;
  activeEpisodeId: string | null;
  reflections: ReflectionState;
  chosenExperimentId: string | null;
  touchedSinceCompose: string[];
  followUpTranscript: string;
  followUpReport: FollowUpReport | null;
};

type MeetingMirrorContextValue = {
  // input state
  focusPerson: string;
  setFocusPerson: (value: string) => void;
  transcript: string;
  setTranscript: (value: string) => void;
  meetingGoal: string;
  setMeetingGoal: (value: string) => void;
  role: string;
  setRole: (value: string) => void;

  // analysis state
  analysis: AnalysisResult | null;
  activeEpisodeId: string | null;
  setActiveEpisodeId: (id: string | null) => void;
  activeEpisode: Episode | null;
  reflections: ReflectionState;
  chosenExperimentId: string | null;
  setChosenExperimentId: (id: string | null) => void;
  chosenExperiment: Experiment | null;
  touchedSinceCompose: Set<string>;
  followUpTranscript: string;
  setFollowUpTranscript: (value: string) => void;
  followUpReport: FollowUpReport | null;

  // loading / error
  isAnalyzing: boolean;
  isRefining: Record<string, boolean>;
  isRecomposing: boolean;
  isCheckingFollowUp: boolean;
  error: string;

  // actions
  analyzeTranscript: () => Promise<boolean>;
  updateReflection: (
    episodeId: string,
    patch: Partial<ReflectionState[string]>,
  ) => void;
  refineEpisode: (episodeId: string) => Promise<void>;
  recomposePortrait: () => Promise<void>;
  checkFollowUp: () => Promise<void>;
};

const MeetingMirrorContext = createContext<MeetingMirrorContextValue | null>(
  null,
);

export function MeetingMirrorProvider({ children }: { children: ReactNode }) {
  const { lang } = useLang();
  const [focusPerson, setFocusPerson] = useState<string>(SAMPLE_FOCUS.en);
  const [transcript, setTranscript] = useState<string>(sampleTranscriptFor("en"));
  const [meetingGoal, setMeetingGoal] = useState("");
  const [role, setRole] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [reflections, setReflections] = useState<ReflectionState>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});
  const [isRecomposing, setIsRecomposing] = useState(false);
  const [error, setError] = useState("");
  const [chosenExperimentId, setChosenExperimentId] = useState<string | null>(
    null,
  );
  const [touchedSinceCompose, setTouchedSinceCompose] = useState<Set<string>>(
    new Set(),
  );
  const [followUpTranscript, setFollowUpTranscript] = useState("");
  const [followUpReport, setFollowUpReport] = useState<FollowUpReport | null>(
    null,
  );
  const [isCheckingFollowUp, setIsCheckingFollowUp] = useState(false);

  // Hydrate once from sessionStorage (client only, post-mount to avoid SSR mismatch).
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    // Hydrating from sessionStorage on mount is a legitimate external-sync effect;
    // the synchronous setState calls here intentionally restore persisted state.
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<PersistShape>;
      if (typeof saved.focusPerson === "string") setFocusPerson(saved.focusPerson);
      if (typeof saved.transcript === "string") setTranscript(saved.transcript);
      if (typeof saved.meetingGoal === "string") setMeetingGoal(saved.meetingGoal);
      if (typeof saved.role === "string") setRole(saved.role);
      if (saved.analysis) setAnalysis(saved.analysis);
      if (saved.activeEpisodeId !== undefined)
        setActiveEpisodeId(saved.activeEpisodeId);
      if (saved.reflections) setReflections(saved.reflections);
      if (saved.chosenExperimentId !== undefined)
        setChosenExperimentId(saved.chosenExperimentId);
      if (Array.isArray(saved.touchedSinceCompose))
        setTouchedSinceCompose(new Set(saved.touchedSinceCompose));
      if (typeof saved.followUpTranscript === "string")
        setFollowUpTranscript(saved.followUpTranscript);
      if (saved.followUpReport !== undefined)
        setFollowUpReport(saved.followUpReport);
    } catch {
      // ignore corrupt storage
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // When the user switches language, swap the SAMPLE transcript + default focus
  // name to match — but only while the transcript is still an untouched sample
  // and no analysis has run, so we never clobber the user's own input.
  useEffect(() => {
    if (!hydrated.current) return;
    if (analysis) return;
    // Swapping the sample on a language change is a legitimate external-sync
    // effect; the functional updaters only touch untouched sample values.
    /* eslint-disable react-hooks/set-state-in-effect */
    setTranscript((cur) => (isPristineSample(cur) ? sampleTranscriptFor(lang) : cur));
    setFocusPerson((cur) =>
      cur === SAMPLE_FOCUS.en || cur === SAMPLE_FOCUS.ko || cur === ""
        ? SAMPLE_FOCUS[lang]
        : cur,
    );
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Persist on change (session only — transcripts are sensitive, never localStorage).
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      const payload: PersistShape = {
        focusPerson,
        transcript,
        meetingGoal,
        role,
        analysis,
        activeEpisodeId,
        reflections,
        chosenExperimentId,
        touchedSinceCompose: Array.from(touchedSinceCompose),
        followUpTranscript,
        followUpReport,
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota / serialization errors
    }
  }, [
    focusPerson,
    transcript,
    meetingGoal,
    role,
    analysis,
    activeEpisodeId,
    reflections,
    chosenExperimentId,
    touchedSinceCompose,
    followUpTranscript,
    followUpReport,
  ]);

  const activeEpisode = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.episodes.find((ep) => ep.id === activeEpisodeId) ??
      analysis.episodes[0]
    );
  }, [activeEpisodeId, analysis]);

  const chosenExperiment = useMemo(() => {
    if (!analysis || !chosenExperimentId) return null;
    return (
      analysis.experiments.find((exp) => exp.id === chosenExperimentId) ?? null
    );
  }, [analysis, chosenExperimentId]);

  const analyzeTranscript = useCallback(async (): Promise<boolean> => {
    setIsAnalyzing(true);
    setError("");
    setReflections({});
    setChosenExperimentId(null);
    setTouchedSinceCompose(new Set());
    setFollowUpReport(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          focusPerson,
          meetingGoal: meetingGoal.trim() || undefined,
          role: role.trim() || undefined,
          lang,
        }),
      });
      if (!response.ok) throw new Error("Analysis request failed");
      const result = (await response.json()) as AnalysisResult;
      setAnalysis(result);
      setActiveEpisodeId(result.episodes[0]?.id ?? null);
      return true;
    } catch {
      setError("Analysis failed. Please try again.");
      return false;
    } finally {
      setIsAnalyzing(false);
    }
  }, [transcript, focusPerson, meetingGoal, role, lang]);

  const updateReflection = useCallback(
    (episodeId: string, patch: Partial<ReflectionState[string]>) => {
      setReflections((cur) => ({
        ...cur,
        [episodeId]: {
          ...(cur[episodeId] ?? {
            stance: "unset",
            response: "",
            context: "",
            refined: false,
          }),
          ...patch,
        },
      }));
    },
    [],
  );

  const refineEpisode = useCallback(
    async (episodeId: string) => {
      if (!analysis) return;
      const episode = analysis.episodes.find((ep) => ep.id === episodeId);
      if (!episode) return;

      const reflection = reflections[episodeId];
      const stance: Stance = reflection?.stance ?? "unset";
      if (stance === "unset") return;

      setIsRefining((cur) => ({ ...cur, [episodeId]: true }));

      try {
        const response = await fetch("/api/refine", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "refine-moment",
            episode,
            stance,
            chosenResponseOption: reflection?.response ?? "",
            userContext: reflection?.context ?? "",
            focusPerson: analysis.focusPerson,
            lang,
          }),
        });

        if (!response.ok) throw new Error("Refinement failed");

        const refined = (await response.json()) as {
          observation: string;
          possibleImpact: string;
          microBehaviorSuggestions: string[];
          refinedDyadPattern: string;
          refinedConfidence: "low" | "medium" | "high";
        };

        setAnalysis((cur) => {
          if (!cur) return cur;
          return {
            ...cur,
            episodes: cur.episodes.map((ep) =>
              ep.id === episodeId
                ? {
                    ...ep,
                    observation: refined.observation,
                    possibleImpact: refined.possibleImpact,
                    microBehaviorSuggestions: refined.microBehaviorSuggestions,
                    internalAnalysis: {
                      ...ep.internalAnalysis,
                      tkiDyadPattern: refined.refinedDyadPattern,
                      confidence: refined.refinedConfidence,
                    },
                  }
                : ep,
            ),
          };
        });

        updateReflection(episodeId, { refined: true });
        setTouchedSinceCompose((cur) => {
          const next = new Set(cur);
          next.add(episodeId);
          return next;
        });
      } catch {
        // keep existing episode data on failure
      } finally {
        setIsRefining((cur) => ({ ...cur, [episodeId]: false }));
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
              stance: v.stance as "supported" | "reframed" | "unresolved",
              chosenResponseOption: v.response,
              userIntent: v.context,
            },
          ]),
      );

      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "recompose-portrait",
          focusPerson: analysis.focusPerson,
          episodes: analysis.episodes,
          userInterpretations,
          currentPortrait: analysis.collaboratorPortrait,
          currentExperiments: analysis.experiments,
          lang,
        }),
      });
      if (!response.ok) throw new Error("Recompose failed");
      const result = (await response.json()) as {
        collaboratorPortrait: CollaboratorPortrait;
        experiments: Experiment[];
      };
      setAnalysis((cur) =>
        cur
          ? {
              ...cur,
              collaboratorPortrait: result.collaboratorPortrait,
              experiments: result.experiments,
            }
          : cur,
      );
      setTouchedSinceCompose(new Set());
      if (
        chosenExperimentId &&
        !result.experiments.some((e) => e.id === chosenExperimentId)
      ) {
        setChosenExperimentId(null);
      }
    } catch {
      // keep current portrait on failure
    } finally {
      setIsRecomposing(false);
    }
  }, [analysis, reflections, chosenExperimentId, lang]);

  const checkFollowUp = useCallback(async () => {
    if (!chosenExperiment || !followUpTranscript.trim()) return;
    setIsCheckingFollowUp(true);
    try {
      const response = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chosenExperiment,
          laterTranscript: followUpTranscript,
          focusPerson: analysis?.focusPerson ?? "",
          lang,
        }),
      });
      if (!response.ok) throw new Error("Follow-up failed");
      const report = (await response.json()) as FollowUpReport;
      setFollowUpReport(report);
    } catch {
      setFollowUpReport(null);
    } finally {
      setIsCheckingFollowUp(false);
    }
  }, [chosenExperiment, followUpTranscript, analysis, lang]);

  const value: MeetingMirrorContextValue = {
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    meetingGoal,
    setMeetingGoal,
    role,
    setRole,
    analysis,
    activeEpisodeId,
    setActiveEpisodeId,
    activeEpisode,
    reflections,
    chosenExperimentId,
    setChosenExperimentId,
    chosenExperiment,
    touchedSinceCompose,
    followUpTranscript,
    setFollowUpTranscript,
    followUpReport,
    isAnalyzing,
    isRefining,
    isRecomposing,
    isCheckingFollowUp,
    error,
    analyzeTranscript,
    updateReflection,
    refineEpisode,
    recomposePortrait,
    checkFollowUp,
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
    throw new Error("useMeetingMirror must be used within MeetingMirrorProvider");
  }
  return ctx;
}
