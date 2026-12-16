"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AddMeeting } from "@/components/AddMeeting";
import { DemoBanner } from "@/components/DemoBanner";
import { Hint } from "@/components/Hint";
import { PostReadCard } from "@/components/PostReadCard";
import { StageNav } from "@/components/StageNav";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { MeetingRecord, MeetingType } from "@/lib/runningmirror";

export default function InboxPage() {
  return (
    <Suspense fallback={null}>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();
  const store = useMeetingStore();
  const [showAddMeeting, setShowAddMeeting] = useState(false);
  // Onboarding hands off the meeting it just read, so the payoff is open on arrival.
  const [openMeetingId, setOpenMeetingId] = useState<string | null>(() => searchParams.get("open"));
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
        (first, second) => new Date(first.date).getTime() - new Date(second.date).getTime(),
      ),
    [store.meetings],
  );

  const timelineGroups = useMemo(() => groupMeetingsByDemoWeek(meetings), [meetings]);

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-US", {
      dateStyle: "medium",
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
      <div className="mb-8">
        <div>
          <p className="mb-3 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
            {t.stages.after.title}
          </p>
          <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
            {t.inbox.yourMeetings}
          </h1>
          <p className="mt-4 text-base leading-7 text-secondary">{t.inbox.note}</p>
        </div>
      </div>

      <div className="mb-8">
        <StageNav current="after" />
      </div>

      {store.isDemo ? (
        <div className="mb-7">
          <DemoBanner />
        </div>
      ) : null}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold tracking-[0.14em] text-accent-ink uppercase">
          {t.inbox.listTitle}
        </p>
        <button
          className="inline-flex justify-center rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg"
          onClick={() => setShowAddMeeting((current) => !current)}
          type="button"
        >
          {t.inbox.addMeeting}
        </button>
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

      <div className="space-y-7">
        {timelineGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-muted uppercase">
              {t.inbox.weekLabel.replace("{week}", String(group.week))}
            </p>
            <div className="relative space-y-4 pl-5 before:absolute before:top-3 before:bottom-3 before:left-1.5 before:w-px before:bg-line">
              {group.meetings.map((meeting) => (
                <div className="relative space-y-3" key={meeting.id}>
                  <span
                    className="absolute top-6 -left-[1.06rem] size-3 rounded-full border-2 border-base bg-accent shadow-xs"
                    aria-hidden="true"
                  />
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
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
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
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm leading-6 text-muted">
            <span>{t.inbox.participantHint}: {meeting.focusSpeaker || "-"}</span>
            <span aria-hidden="true">·</span>
            <span>{t.inbox.sourceHint}: {sourceLabel(meeting.source, t)}</span>
          </div>
          {meeting.postRead ? (
            <p className="mt-3 line-clamp-2 text-sm leading-6 break-words text-secondary">
              {meeting.postRead.claim}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {meeting.primedIntention ? (
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-ink">
                {t.inbox.watchedTag.replace("{intention}", intentionLabel(meeting.primedIntention, t))}
              </span>
            ) : null}
            {meeting.truthCheck ? (
              <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-medium text-muted">
                {truthCheckMark(meeting.truthCheck)} {truthCheckLabel(meeting.truthCheck, t)}
              </span>
            ) : null}
          </div>
          {analysisError ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-sm font-medium text-danger">{t.common.analysisFailed}</p>
              <button
                className="rounded-lg border border-line bg-base px-3 py-1.5 text-sm font-semibold text-accent-ink shadow-xs transition duration-150 ease-rm hover:border-accent hover:bg-accent-soft"
                onClick={onAnalyze}
                type="button"
              >
                {t.common.retry}
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:justify-end">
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

function groupMeetingsByDemoWeek(meetings: MeetingRecord[]) {
  const firstTime = meetings[0] ? new Date(meetings[0].date).getTime() : 0;
  const groups = new Map<number, MeetingRecord[]>();

  meetings.forEach((meeting) => {
    const daysFromFirst = Math.max(
      0,
      Math.floor((new Date(meeting.date).getTime() - firstTime) / 86_400_000),
    );
    const week = Math.floor(daysFromFirst / 7) + 1;
    groups.set(week, [...(groups.get(week) ?? []), meeting]);
  });

  return Array.from(groups.entries()).map(([week, groupMeetings]) => ({
    week,
    label: `week-${week}`,
    meetings: groupMeetings,
  }));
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

function intentionLabel(intention: string, t: ReturnType<typeof useLanguage>["t"]): string {
  if (intention in t.intentions) {
    return t.intentions[intention as keyof typeof t.intentions];
  }

  return intention;
}

function truthCheckMark(value: MeetingRecord["truthCheck"]): string {
  if (value === "true") {
    return "✓";
  }

  if (value === "partly") {
    return "～";
  }

  return "·";
}

function truthCheckLabel(value: MeetingRecord["truthCheck"], t: ReturnType<typeof useLanguage>["t"]): string {
  if (value === "true") {
    return t.postRead.feltTrue;
  }

  if (value === "partly") {
    return t.postRead.partlyTrue;
  }

  return t.postRead.off;
}
