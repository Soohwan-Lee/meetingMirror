"use client";

import { useState } from "react";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import { MEETING_TYPES, type MeetingType } from "@/lib/runningmirror";
import { SAMPLE_TRANSCRIPT_EN, SAMPLE_TRANSCRIPT_KO } from "@/lib/transcript";

type AddMeetingProps = {
  onCancel: () => void;
  onComplete: (meetingId: string) => void;
  onAnalyzingChange?: (meetingId: string | null) => void;
};

export function AddMeeting({ onCancel, onComplete, onAnalyzingChange }: AddMeetingProps) {
  const store = useMeetingStore();
  const { lang, t } = useLanguage();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<MeetingType>("other");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const useSample = () => {
    setTranscript(lang === "ko" ? SAMPLE_TRANSCRIPT_KO : SAMPLE_TRANSCRIPT_EN);
    setError("");
  };

  const submitMeeting = async () => {
    const trimmedTranscript = transcript.trim();

    if (!trimmedTranscript) {
      setError(t.addMeeting.transcriptRequired);
      return;
    }

    const meetingId = store.addMeeting({
      title: title.trim() || deriveMeetingTitle(trimmedTranscript, t.addMeeting.defaultMeetingTitle),
      type,
      source: "manual",
      transcript: trimmedTranscript,
    });

    setIsAnalyzing(true);
    onAnalyzingChange?.(meetingId);

    try {
      await store.analyzeMeeting(meetingId, lang);
      onComplete(meetingId);
    } catch {
      setError(t.common.analysisFailed);
    } finally {
      onAnalyzingChange?.(null);
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="animate-rise rounded-lg border border-line bg-raised p-5 shadow-sm sm:p-6">
      <div className="grid gap-5">
        <div className="grid gap-2">
          <label className="text-sm font-medium text-secondary" htmlFor="meeting-title">
            {t.addMeeting.title}
          </label>
          <input
            className="w-full rounded-lg border border-line-input bg-base px-4 py-3 text-base text-ink shadow-xs outline-none transition duration-150 ease-rm placeholder:text-muted focus:border-accent focus:shadow-md"
            id="meeting-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t.addMeeting.titlePlaceholder}
            type="text"
            value={title}
          />
        </div>

        <div className="grid gap-3">
          <p className="text-sm font-medium text-secondary">{t.addMeeting.meetingType}</p>
          <div className="flex flex-wrap gap-2">
            {MEETING_TYPES.map((meetingType) => (
              <button
                aria-pressed={type === meetingType}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition duration-150 ease-rm ${
                  type === meetingType
                    ? "border-accent bg-accent-soft text-accent-ink"
                    : "border-line bg-base text-secondary hover:border-line-strong hover:text-ink"
                }`}
                key={meetingType}
                onClick={() => setType(meetingType)}
                type="button"
              >
                {t.inbox.meetingTypes[meetingType]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-4">
            <label className="text-sm font-medium text-secondary" htmlFor="meeting-transcript">
              {t.addMeeting.transcript}
            </label>
            <button
              className="text-sm font-medium text-accent-ink underline-offset-4 transition-colors duration-150 ease-rm hover:text-accent-hover hover:underline"
              onClick={useSample}
              type="button"
            >
              {t.addMeeting.useSample}
            </button>
          </div>
          <textarea
            className="min-h-64 w-full resize-y rounded-lg border border-line-input bg-base px-4 py-3 font-mono text-sm leading-7 text-ink shadow-xs outline-none transition duration-150 ease-rm placeholder:text-muted focus:border-accent focus:shadow-md"
            id="meeting-transcript"
            onChange={(event) => {
              setTranscript(event.target.value);
              setError("");
            }}
            placeholder={t.addMeeting.transcriptPlaceholder}
            value={transcript}
          />
          <p className="flex items-start gap-1.5 text-xs leading-5 text-muted">
            <span aria-hidden="true">🔒</span>
            <span>{t.onboarding.privacyNote}</span>
          </p>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            className="rounded-lg border border-line bg-base px-5 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink disabled:opacity-50"
            disabled={isAnalyzing}
            onClick={onCancel}
            type="button"
          >
            {t.addMeeting.cancel}
          </button>
          <button
            className="rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg disabled:translate-y-0 disabled:opacity-55"
            disabled={isAnalyzing}
            onClick={submitMeeting}
            type="button"
          >
            {isAnalyzing ? t.common.analyzing : t.addMeeting.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function deriveMeetingTitle(transcript: string, fallbackTitle: string): string {
  const firstLine = transcript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine) {
    return fallbackTitle;
  }

  const snippet = firstLine
    .replace(/^\s*\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/, "")
    .replace(/^\s*[^:\n]{1,40}:\s*/, "")
    .trim();

  if (!snippet) {
    return fallbackTitle;
  }

  return snippet.length > 56 ? `${snippet.slice(0, 56).trim()}...` : snippet;
}
