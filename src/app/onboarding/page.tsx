"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Hint, InfoNote } from "@/components/Hint";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import { MEETING_TYPES, type MeetingType } from "@/lib/runningmirror";
import {
  detectSpeakers,
  SAMPLE_TRANSCRIPT_EN,
  SAMPLE_TRANSCRIPT_KO,
  speakerLineCount,
} from "@/lib/transcript";

export default function OnboardingPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { addMeeting, analyzeMeeting, loadDemo, me, setMe } = useMeetingStore();
  const [transcript, setTranscript] = useState("");
  const [selectedSpeaker, setSelectedSpeaker] = useState("");
  const [role, setRole] = useState("");
  const [meetingType, setMeetingType] = useState<MeetingType>("decision");
  const [starting, setStarting] = useState(false);

  const speakers = useMemo(() => detectSpeakers(transcript), [transcript]);

  useEffect(() => {
    if (me) {
      router.replace("/inbox");
    }
  }, [me, router]);

  const useSample = () => {
    const sample = lang === "ko" ? SAMPLE_TRANSCRIPT_KO : SAMPLE_TRANSCRIPT_EN;
    setTranscript(sample);
    const sampleSpeakers = detectSpeakers(sample);
    setSelectedSpeaker(sampleSpeakers.length === 1 ? sampleSpeakers[0] : "");
  };

  const updateTranscript = (nextTranscript: string) => {
    setTranscript(nextTranscript);
    const nextSpeakers = detectSpeakers(nextTranscript);

    if (nextSpeakers.length === 1) {
      setSelectedSpeaker(nextSpeakers[0]);
    } else if (selectedSpeaker && !nextSpeakers.includes(selectedSpeaker)) {
      setSelectedSpeaker("");
    }
  };

  const continueToInbox = async () => {
    const speaker = selectedSpeaker.trim();

    if (!speaker || starting) {
      return;
    }

    setStarting(true);
    setMe(speaker, role.trim());
    const meetingId = addMeeting({
      title: deriveMeetingTitle(transcript, t.onboarding.defaultMeetingTitle),
      type: meetingType,
      source: "manual",
      transcript,
    });

    // Read it right away. Landing on an unanalyzed row makes the user hunt for the payoff
    // they were just promised; a failure here still lands them on the inbox with a retry.
    try {
      await analyzeMeeting(meetingId, lang);
    } catch {
      // The inbox surfaces the retry.
    }

    router.push(`/inbox?open=${meetingId}`);
  };

  const seeDemo = () => {
    loadDemo(lang);
    router.push(`/inbox?open=demo-${lang}-1`);
  };

  return (
    <section className="animate-rise mx-auto max-w-3xl">
      <div className="mb-9 text-center sm:mb-11">
        <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
          {t.onboarding.whichNameIsYou}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-secondary sm:text-lg">
          {t.onboarding.connectOrPaste}
        </p>
      </div>

      <div className="space-y-7">
        <InfoNote>{t.onboarding.whyName}</InfoNote>

        {transcript.trim() ? null : (
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-raised p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-6 font-medium text-secondary">
              {t.onboarding.noTranscriptYet}
            </p>
            <button
              className="shrink-0 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg"
              onClick={useSample}
              type="button"
            >
              {t.onboarding.useSample}
            </button>
          </div>
        )}

        <div>
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-medium text-secondary">
              <span>{t.onboarding.transcriptLabel}</span>
              <Hint label={t.common.hintLabel}>{t.onboarding.transcriptHint}</Hint>
            </div>
            {transcript.trim() ? (
              <button
                className="text-sm font-medium text-accent-ink underline-offset-4 transition-colors duration-150 ease-rm hover:text-accent-hover hover:underline"
                onClick={useSample}
                type="button"
              >
                {t.onboarding.useSample}
              </button>
            ) : null}
          </div>
          <label className="sr-only" htmlFor="onboarding-transcript">
            {t.onboarding.transcriptLabel}
          </label>
          <textarea
            className="min-h-72 w-full resize-y rounded-lg border border-line-input bg-raised px-5 py-4 font-mono text-sm leading-7 text-ink shadow-sm outline-none transition duration-150 ease-rm placeholder:text-muted focus:border-accent focus:shadow-md"
            id="onboarding-transcript"
            onChange={(event) => updateTranscript(event.target.value)}
            placeholder={t.onboarding.transcriptPlaceholder}
            value={transcript}
          />
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-muted">
            <span aria-hidden="true">🔒</span>
            <span>{t.onboarding.privacyNote}</span>
          </p>
        </div>

        {transcript.trim() ? (
          <div className="rounded-lg border border-line bg-raised p-5 shadow-sm sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-ink">{t.onboarding.selectYou}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {speakers.length > 1 ? t.onboarding.speakersFound : t.onboarding.fewSpeakersHint}
            </p>
            {speakers.length > 0 ? (
              <p className="mt-4 text-sm font-semibold text-ink">{t.onboarding.tapNameThatsYou}</p>
            ) : null}
            {speakers.length > 0 ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {speakers.map((speaker) => {
                  const selected = speaker === selectedSpeaker;
                  const countText = t.onboarding.youSpokeN.replace(
                    "{count}",
                    String(speakerLineCount(transcript, speaker)),
                  );

                  return (
                    <button
                      aria-pressed={selected}
                      className={`flex min-w-0 items-center gap-3 rounded-lg border px-4 py-3 text-left shadow-xs transition duration-150 ease-rm hover:-translate-y-0.5 hover:shadow-md ${
                        selected
                          ? "border-accent bg-accent-soft text-ink"
                          : "border-line bg-base text-ink hover:border-line-strong"
                      }`}
                      key={speaker}
                      onClick={() => setSelectedSpeaker(speaker)}
                      type="button"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-base font-semibold text-accent-ink">
                        {speakerInitial(speaker)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-lg leading-6 font-semibold text-ink">
                          {speaker}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted">{countText}</span>
                      </span>
                      {selected ? (
                        <span
                          className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-on-accent"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {transcript.trim() ? (
          <div className="grid gap-3">
            <label className="text-sm font-medium text-secondary" htmlFor="onboarding-meeting-type">
              {t.addMeeting.meetingType}
            </label>
            <select
              className="w-full rounded-lg border border-line-input bg-raised px-4 py-3 text-base text-ink shadow-sm outline-none transition duration-150 ease-rm focus:border-accent focus:shadow-md"
              id="onboarding-meeting-type"
              onChange={(event) => setMeetingType(event.target.value as MeetingType)}
              value={meetingType}
            >
              {MEETING_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t.inbox.meetingTypes[type]}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="grid gap-3">
          <label className="text-sm font-medium text-secondary" htmlFor="role">
            {t.onboarding.roleOptional}
          </label>
          <input
            className="w-full rounded-lg border border-line-input bg-raised px-4 py-3 text-base text-ink shadow-sm outline-none transition duration-150 ease-rm placeholder:text-muted focus:border-accent focus:shadow-md"
            id="role"
            onChange={(event) => setRole(event.target.value)}
            placeholder={t.onboarding.rolePlaceholder}
            type="text"
            value={role}
          />
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            className="self-start text-sm font-medium text-accent-ink underline-offset-4 transition-colors duration-150 ease-rm hover:text-accent-hover hover:underline sm:self-auto"
            onClick={seeDemo}
            type="button"
          >
            {t.onboarding.seeDemoFirst}
          </button>
          <button
            aria-busy={starting}
            className="rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:bg-accent-hover disabled:opacity-45"
            disabled={!selectedSpeaker || starting}
            onClick={continueToInbox}
            type="button"
          >
            {starting ? t.common.analyzing : t.onboarding.continue}
          </button>
        </div>
      </div>
    </section>
  );
}

function speakerInitial(speaker: string): string {
  return Array.from(speaker.trim())[0]?.toUpperCase() ?? "?";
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

  return snippet.length > 44 ? `${snippet.slice(0, 44).trim()}...` : snippet;
}
