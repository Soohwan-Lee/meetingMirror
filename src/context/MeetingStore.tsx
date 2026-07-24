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
import { buildDemoMeetings, buildDemoRunningMirror } from "@/lib/demoData";
import type {
  EntryLevel,
  HonestyLevel,
  IntentionKey,
  Lang,
  MeetingRecord,
  MeetingType,
  PostRead,
  RunningMirror,
  TruthCheck,
} from "@/lib/runningmirror";

const STORAGE_KEY = "rm-store";

export type StoreState = {
  me: string;
  role: string;
  meetings: MeetingRecord[];
  runningMirror?: RunningMirror;
  activeIntention?: IntentionKey | string;
  isDemo: boolean;
};

type AddMeetingInput = {
  title: string;
  type: MeetingType;
  source: string;
  transcript: string;
};

type PostReadFallbackResponse = {
  fallback?: PostRead;
};

type RunningMirrorFallbackResponse = {
  fallback?: RunningMirror;
};

type MeetingStoreValue = StoreState & {
  hydrated: boolean;
  setMe: (name: string, role?: string) => void;
  addMeeting: (input: AddMeetingInput) => string;
  setPostRead: (meetingId: string, postRead: PostRead) => void;
  setPrimedIntention: (meetingId: string, intention: IntentionKey | string) => void;
  setActiveIntention: (intention: IntentionKey | string) => void;
  setTruthCheck: (meetingId: string, value: TruthCheck) => void;
  logDialEntry: (meetingId: string, initialShown: EntryLevel) => void;
  logDialAdjustment: (meetingId: string, to: HonestyLevel) => void;
  setFlinchResponse: (meetingId: string, text: string) => void;
  refreshRunningMirror: (lang?: Lang) => Promise<void>;
  analyzeMeeting: (meetingId: string, lang: Lang) => Promise<PostRead | undefined>;
  loadDemo: (lang: Lang) => void;
  reset: () => void;
};

const initialState: StoreState = {
  me: "",
  role: "",
  meetings: [],
  isDemo: false,
};

const MeetingStoreContext = createContext<MeetingStoreValue | null>(null);

export function MeetingStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(initialState);
  const stateRef = useRef<StoreState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = readStoredState();
    if (stored) {
      stateRef.current = stored;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(stored);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") {
      return;
    }

    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Transcripts stay in memory if sessionStorage is unavailable.
    }
  }, [hydrated, state]);

  const commitState = useCallback((nextState: StoreState) => {
    stateRef.current = nextState;
    setState(nextState);
  }, []);

  const setMe = useCallback((name: string, role?: string) => {
    const current = stateRef.current;
    commitState({
      ...current,
      me: name,
      role: role ?? current.role,
    });
  }, [commitState]);

  const addMeeting = useCallback((input: AddMeetingInput) => {
    const id = crypto.randomUUID();
    const current = stateRef.current;
    // Stamp the intention the user was carrying INTO this meeting, so the read can check
    // whether they actually did it. Consume it once so it never leaks onto a later meeting
    // the user didn't prime for.
    const carriedIntention = current.activeIntention;

    commitState({
      ...current,
      activeIntention: undefined,
      meetings: [
        {
          id,
          title: input.title,
          date: new Date().toISOString(),
          type: input.type,
          source: input.source,
          focusSpeaker: current.me,
          transcript: input.transcript,
          ...(carriedIntention ? { carriedIntention } : {}),
        },
        ...current.meetings,
      ],
    });

    return id;
  }, [commitState]);

  const setPostRead = useCallback((meetingId: string, postRead: PostRead) => {
    const current = stateRef.current;
    commitState({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, postRead } : meeting,
      ),
    });
  }, [commitState]);

  const setPrimedIntention = useCallback((meetingId: string, intention: IntentionKey | string) => {
    const current = stateRef.current;
    commitState({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, primedIntention: intention } : meeting,
      ),
    });
  }, [commitState]);

  const setActiveIntention = useCallback((intention: IntentionKey | string) => {
    const current = stateRef.current;
    commitState({
      ...current,
      activeIntention: intention,
    });
  }, [commitState]);

  const setTruthCheck = useCallback((meetingId: string, value: TruthCheck) => {
    const current = stateRef.current;
    commitState({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, truthCheck: value } : meeting,
      ),
    });
  }, [commitState]);

  // Records the intensity the read opened at. Idempotent: the first write for a meeting wins,
  // so a repeated mount (React StrictMode double-invokes effects) cannot log a second entry.
  const logDialEntry = useCallback((meetingId: string, initialShown: EntryLevel) => {
    const current = stateRef.current;
    const target = current.meetings.find((meeting) => meeting.id === meetingId);

    if (!target || target.dialLog) {
      return;
    }

    commitState({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId
          ? { ...meeting, dialLog: { initialShown, adjustments: [] } }
          : meeting,
      ),
    });
  }, [commitState]);

  // Records a genuine user dial change. The opening level is never an adjustment.
  const logDialAdjustment = useCallback((meetingId: string, to: HonestyLevel) => {
    const current = stateRef.current;
    commitState({
      ...current,
      meetings: current.meetings.map((meeting) => {
        if (meeting.id !== meetingId) {
          return meeting;
        }

        const existing = meeting.dialLog ?? { initialShown: "honest" as EntryLevel, adjustments: [] };

        return {
          ...meeting,
          dialLog: {
            initialShown: existing.initialShown,
            adjustments: [...existing.adjustments, { to, at: new Date().toISOString() }],
          },
        };
      }),
    });
  }, [commitState]);

  const setFlinchResponse = useCallback((meetingId: string, text: string) => {
    const current = stateRef.current;
    commitState({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, flinchResponse: text } : meeting,
      ),
    });
  }, [commitState]);

  const refreshRunningMirror = useCallback(async (lang: Lang = "en") => {
    const postReadMeetings = stateRef.current.meetings.filter((meeting) => meeting.postRead);

    if (postReadMeetings.length < 2) {
      return;
    }

    const response = await fetch("/api/running-mirror", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postReads: postReadMeetings.map((meeting) => meeting.postRead),
        meetingTypes: postReadMeetings.map((meeting) => meeting.type),
        primedIntentions: postReadMeetings.map((meeting) => meeting.primedIntention ?? ""),
        lang,
      }),
    });
    const payload = (await response.json()) as RunningMirror | RunningMirrorFallbackResponse;
    const runningMirror = response.ok ? (payload as RunningMirror) : (payload as RunningMirrorFallbackResponse).fallback;

    if (!runningMirror) {
      throw new Error("Running Mirror analysis failed");
    }

    const current = stateRef.current;
    commitState({ ...current, runningMirror });
  }, [commitState]);

  const analyzeMeeting = useCallback(
    async (meetingId: string, lang: Lang) => {
      const meeting = stateRef.current.meetings.find((candidate) => candidate.id === meetingId);

      if (!meeting) {
        return undefined;
      }

      const response = await fetch("/api/post-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: meeting.transcript,
          focusSpeaker: meeting.focusSpeaker,
          meetingType: meeting.type,
          carriedIntention: meeting.carriedIntention ?? "",
          lang,
        }),
      });
      const payload = (await response.json()) as PostRead | PostReadFallbackResponse;
      const postRead = response.ok ? (payload as PostRead) : (payload as PostReadFallbackResponse).fallback;

      if (!postRead) {
        throw new Error("Post-read analysis failed");
      }

      setPostRead(meetingId, postRead);
      return postRead;
    },
    [setPostRead],
  );

  const loadDemo = useCallback((lang: Lang) => {
    commitState({
      me: lang === "ko" ? "도현" : "Ethan",
      role: lang === "ko" ? "제품 리드" : "Product lead",
      meetings: buildDemoMeetings(lang),
      runningMirror: buildDemoRunningMirror(lang),
      activeIntention: "ask_before_asserting",
      isDemo: true,
    });
  }, [commitState]);

  const reset = useCallback(() => {
    commitState(initialState);
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures; reset still works in memory.
    }
  }, [commitState]);

  const value = useMemo<MeetingStoreValue>(
    () => ({
      ...state,
      hydrated,
      setMe,
      addMeeting,
      setPostRead,
      setPrimedIntention,
      setActiveIntention,
      setTruthCheck,
      logDialEntry,
      logDialAdjustment,
      setFlinchResponse,
      refreshRunningMirror,
      analyzeMeeting,
      loadDemo,
      reset,
    }),
    [
      addMeeting,
      analyzeMeeting,
      loadDemo,
      refreshRunningMirror,
      reset,
      setMe,
      setActiveIntention,
      setPostRead,
      setPrimedIntention,
      setTruthCheck,
      logDialEntry,
      logDialAdjustment,
      setFlinchResponse,
      hydrated,
      state,
    ],
  );

  return <MeetingStoreContext.Provider value={value}>{children}</MeetingStoreContext.Provider>;
}

export function useMeetingStore(): MeetingStoreValue {
  const context = useContext(MeetingStoreContext);

  if (!context) {
    throw new Error("useMeetingStore must be used within MeetingStoreProvider");
  }

  return context;
}

function readStoredState(): StoreState | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return undefined;
    }

    return normalizeStoredState(JSON.parse(raw) as Partial<StoreState>);
  } catch {
    return undefined;
  }
}

function normalizeStoredState(candidate: Partial<StoreState>): StoreState {
  return {
    me: typeof candidate.me === "string" ? candidate.me : "",
    role: typeof candidate.role === "string" ? candidate.role : "",
    meetings: Array.isArray(candidate.meetings) ? candidate.meetings : [],
    runningMirror: candidate.runningMirror,
    activeIntention: typeof candidate.activeIntention === "string" ? candidate.activeIntention : undefined,
    isDemo: candidate.isDemo === true,
  };
}
