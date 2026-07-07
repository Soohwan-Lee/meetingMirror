"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AddMeeting } from "@/components/AddMeeting";
import { DemoBanner } from "@/components/DemoBanner";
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

      {store.isDemo ? (
        <div className="mb-7">
          <DemoBanner />
        </div>
      ) : null}

      <div className="mb-7 grid gap-3 rounded-lg border border-line bg-raised p-4 shadow-xs sm:grid-cols-4">
        {[
          t.demo.loop.before,
          t.demo.loop.during,
          t.demo.loop.after,
          t.demo.loop.overTime,
        ].map((step, index) => (
          <div className="flex items-start gap-3" key={step}>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sunken text-xs font-semibold text-accent-ink">
              {index + 1}
            </span>
            <p className="text-sm leading-5 text-secondary">{step}</p>
          </div>
        ))}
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
            <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
              {t.inbox.weekLabel.replace("{week}", String(group.week))}
            </p>
            <div className="relative space-y-4 pl-6 before:absolute before:top-3 before:bottom-3 before:left-2 before:w-px before:bg-line">
              {group.meetings.map((meeting) => (
                <div className="relative space-y-3" key={meeting.id}>
                  <span
                    className="absolute top-6 -left-[1.15rem] size-3 rounded-full border-2 border-base bg-accent shadow-xs"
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
