"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AddMeeting } from "@/components/AddMeeting";
import { Hint, InfoNote } from "@/components/Hint";
import { PostReadCard } from "@/components/PostReadCard";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { MeetingRecord, MeetingType } from "@/lib/runningmirror";

export default function InboxPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const store = useMeetingStore();
  const [showAddMeeting, setShowAddMeeting] = useState(false);
  const [openMeetingId, setOpenMeetingId] = useState<string | null>(null);
  const [analyzingMeetingId, setAnalyzingMeetingId] = useState<string | null>(null);
  const [analysisErrorId, setAnalysisErrorId] = useState<string | null>(null);

  useEffect(() => {
    if (store.hydrated && !store.me) {
      router.replace("/onboarding");
    }
  }, [router, store.hydrated, store.me]);

  const meetings = useMemo(
    () =>
      [...store.meetings].sort(
        (first, second) => new Date(second.date).getTime() - new Date(first.date).getTime(),
      ),
    [store.meetings],
  );

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));

  const analyzeMeeting = async (meetingId: string) => {
    setAnalyzingMeetingId(meetingId);
    setAnalysisErrorId(null);

    try {
      await store.analyzeMeeting(meetingId, lang);
      setOpenMeetingId(meetingId);
    } catch {
      setAnalysisErrorId(meetingId);
    } finally {
      setAnalyzingMeetingId(null);
    }
  };

  if (!store.hydrated || !store.me) {
    return null;
  }

  return (
    <section className="animate-rise mx-auto max-w-3xl">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-3 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
            {t.nav.inbox}
          </p>
          <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
            {t.inbox.yourMeetings}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            className="inline-flex max-w-40 flex-col rounded-lg border border-line bg-raised px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
            href="/prime"
          >
            <span>{t.inbox.primeNextMeeting}</span>
            <span className="mt-1 text-xs leading-4 font-normal text-muted">{t.inbox.primeHint}</span>
          </Link>
          {store.activeIntention ? (
            <Link
              className="inline-flex max-w-40 flex-col rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink shadow-xs transition duration-150 ease-rm hover:bg-raised"
              href="/during"
            >
              <span>{t.inbox.during}</span>
              <span className="mt-1 text-xs leading-4 font-normal text-muted">{t.inbox.duringHint}</span>
            </Link>
          ) : null}
          <Link
            className="inline-flex max-w-44 flex-col rounded-lg border border-line bg-raised px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
            href="/mirror"
          >
            <span>{t.inbox.viewRunningMirror}</span>
            <span className="mt-1 text-xs leading-4 font-normal text-muted">{t.inbox.mirrorHint}</span>
          </Link>
          <button
            className="inline-flex rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg"
            onClick={() => setShowAddMeeting((current) => !current)}
            type="button"
          >
            {t.inbox.addMeeting}
          </button>
        </div>
      </div>

      <div className="mb-7">
        <InfoNote>{t.inbox.note}</InfoNote>
      </div>

      {showAddMeeting ? (
        <div className="mb-7">
          <AddMeeting
            onAnalyzingChange={setAnalyzingMeetingId}
            onCancel={() => setShowAddMeeting(false)}
            onComplete={(meetingId) => {
              setShowAddMeeting(false);
              setOpenMeetingId(meetingId);
            }}
          />
        </div>
      ) : null}

      {meetings.length <= 1 ? (
        <p className="mb-6 rounded-lg border border-line bg-raised px-4 py-3 text-sm leading-6 text-secondary shadow-xs">
          {meetings.length === 0 ? t.inbox.empty : t.inbox.seededEmpty}
        </p>
      ) : null}

      <div className="space-y-4">
        {meetings.map((meeting) => (
          <div className="space-y-3" key={meeting.id}>
            <MeetingRow
              analyzing={analyzingMeetingId === meeting.id}
              analysisError={analysisErrorId === meeting.id}
              formatDate={formatDate}
              meeting={meeting}
              onAnalyze={() => analyzeMeeting(meeting.id)}
              onRead={() =>
                setOpenMeetingId((current) => (current === meeting.id ? null : meeting.id))
              }
              t={t}
            />
            {openMeetingId === meeting.id && meeting.postRead ? <PostReadCard meeting={meeting} /> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

type MeetingRowProps = {
  analyzing: boolean;
  analysisError: boolean;
  formatDate: (date: string) => string;
  meeting: MeetingRecord;
  onAnalyze: () => void;
  onRead: () => void;
  t: ReturnType<typeof useLanguage>["t"];
};

function MeetingRow({ analyzing, analysisError, formatDate, meeting, onAnalyze, onRead, t }: MeetingRowProps) {
  return (
    <article className="rounded-lg border border-line bg-raised p-5 shadow-sm transition duration-150 ease-rm hover:-translate-y-0.5 hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${typeBadgeClass(meeting.type)}`}>
              {t.inbox.meetingTypes[meeting.type]}
            </span>
            <time className="text-sm text-muted" dateTime={meeting.date}>
              {formatDate(meeting.date)}
            </time>
          </div>
          <h2 className="break-words font-serif text-2xl leading-snug font-semibold text-ink">
            {meeting.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t.inbox.participantHint}: {meeting.focusSpeaker || "-"} · {t.inbox.sourceHint}:{" "}
            {sourceLabel(meeting.source, t)}
          </p>
          {meeting.postRead ? (
            <p className="mt-3 line-clamp-2 text-sm leading-6 break-words text-secondary">
              {meeting.postRead.pattern}
            </p>
          ) : null}
          {analysisError ? (
            <p className="mt-3 text-sm font-medium text-danger">{t.common.analysisFailed}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {meeting.postRead ? (
            <button
              className="w-full rounded-lg border border-line bg-base px-4 py-2.5 text-sm font-semibold text-accent-ink shadow-xs transition duration-150 ease-rm hover:border-accent hover:bg-accent-soft sm:w-auto"
              onClick={onRead}
              type="button"
            >
              {t.inbox.readMirror}
            </button>
          ) : (
            <>
              <button
                className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:bg-accent-hover disabled:opacity-55 sm:w-auto"
                aria-busy={analyzing}
                disabled={analyzing}
                onClick={onAnalyze}
                type="button"
              >
                {analyzing ? t.common.analyzing : t.inbox.analyze}
              </button>
              <Hint align="right" label={t.common.hintLabel}>
                {t.inbox.analyzeHint}
              </Hint>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function typeBadgeClass(type: MeetingType): string {
  if (type === "decision") {
    return "bg-tension-soft text-tension";
  }

  if (type === "brainstorm") {
    return "bg-supported-soft text-supported";
  }

  if (type === "client") {
    return "bg-danger-soft text-danger";
  }

  if (type === "team_sync" || type === "status") {
    return "bg-accent-soft text-accent-ink";
  }

  return "bg-sunken text-secondary";
}

function sourceLabel(source: string, t: ReturnType<typeof useLanguage>["t"]): string {
  if (source === "manual" || source === "zoom" || source === "otter" || source === "fireflies") {
    return t.inbox.sourceNames[source];
  }

  return t.inbox.sourceNames.other;
}
