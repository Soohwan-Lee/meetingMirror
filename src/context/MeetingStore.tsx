"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  IntentionKey,
  Lang,
  MeetingRecord,
  MeetingType,
  PostRead,
  RunningMirror,
} from "@/lib/runningmirror";

const STORAGE_KEY = "rm-store";

export type StoreState = {
  me: string;
  role: string;
  meetings: MeetingRecord[];
  runningMirror?: RunningMirror;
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
  setMe: (name: string, role?: string) => void;
  addMeeting: (input: AddMeetingInput) => string;
  setPostRead: (meetingId: string, postRead: PostRead) => void;
  setPrimedIntention: (meetingId: string, intention: IntentionKey | string) => void;
  refreshRunningMirror: () => Promise<void>;
  analyzeMeeting: (meetingId: string, lang: Lang) => Promise<PostRead | undefined>;
  reset: () => void;
};

const initialState: StoreState = {
  me: "",
  role: "",
  meetings: [],
};

const MeetingStoreContext = createContext<MeetingStoreValue | null>(null);

export function MeetingStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = readStoredState();
    if (stored) {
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

  const setMe = useCallback((name: string, role?: string) => {
    setState((current) => ({
      ...current,
      me: name,
      role: role ?? current.role,
    }));
  }, []);

  const addMeeting = useCallback((input: AddMeetingInput) => {
    const id = crypto.randomUUID();

    setState((current) => ({
      ...current,
      meetings: [
        {
          id,
          title: input.title,
          date: new Date().toISOString(),
          type: input.type,
          source: input.source,
          focusSpeaker: current.me,
          transcript: input.transcript,
        },
        ...current.meetings,
      ],
    }));

    return id;
  }, []);

  const setPostRead = useCallback((meetingId: string, postRead: PostRead) => {
    setState((current) => ({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, postRead } : meeting,
      ),
    }));
  }, []);

  const setPrimedIntention = useCallback((meetingId: string, intention: IntentionKey | string) => {
    setState((current) => ({
      ...current,
      meetings: current.meetings.map((meeting) =>
        meeting.id === meetingId ? { ...meeting, primedIntention: intention } : meeting,
      ),
    }));
  }, []);

  const refreshRunningMirror = useCallback(async () => {
    const postReadMeetings = state.meetings.filter((meeting) => meeting.postRead);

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
      }),
    });
    const payload = (await response.json()) as RunningMirror | RunningMirrorFallbackResponse;
    const runningMirror = response.ok ? (payload as RunningMirror) : (payload as RunningMirrorFallbackResponse).fallback;

    if (!runningMirror) {
      throw new Error("Running Mirror analysis failed");
    }

    setState((current) => ({ ...current, runningMirror }));
  }, [state.meetings]);

  const analyzeMeeting = useCallback(
    async (meetingId: string, lang: Lang) => {
      const meeting = state.meetings.find((candidate) => candidate.id === meetingId);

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
    [setPostRead, state.meetings],
  );

  const reset = useCallback(() => {
    setState(initialState);
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures; reset still works in memory.
    }
  }, []);

  const value = useMemo<MeetingStoreValue>(
    () => ({
      ...state,
      setMe,
      addMeeting,
      setPostRead,
      setPrimedIntention,
      refreshRunningMirror,
      analyzeMeeting,
      reset,
    }),
    [
      addMeeting,
      analyzeMeeting,
      refreshRunningMirror,
      reset,
      setMe,
      setPostRead,
      setPrimedIntention,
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
  };
}
