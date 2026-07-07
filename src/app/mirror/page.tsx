"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DemoBanner } from "@/components/DemoBanner";
import { InfoNote } from "@/components/Hint";
import { StageNav } from "@/components/StageNav";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { MeetingRecord, MeetingType } from "@/lib/runningmirror";

export default function MirrorPage() {
  const router = useRouter();
  const store = useMeetingStore();
  const { lang, t } = useLanguage();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);

  useEffect(() => {
    if (store.hydrated && !store.me) {
      router.replace("/onboarding");
    }
  }, [router, store.hydrated, store.me]);

  const postReadCount = useMemo(
    () => store.meetings.filter((meeting) => meeting.postRead).length,
    [store.meetings],
  );
  const typeContrasts = useMemo(() => buildTypeContrasts(store.meetings), [store.meetings]);

  const refreshMirror = async () => {
    if (postReadCount < 2) {
      return;
    }

    setRefreshing(true);
    setRefreshFailed(false);

    try {
      await store.refreshRunningMirror(lang);
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (store.hydrated && store.me && postReadCount >= 2 && !store.runningMirror) {
      const timeoutId = window.setTimeout(() => {
        void refreshMirror();
      }, 0);

      return () => window.clearTimeout(timeoutId);
    }
    // refreshMirror intentionally stays outside dependencies to avoid re-running on local loading changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postReadCount, store.hydrated, store.me, store.runningMirror]);

  if (!store.hydrated || !store.me) {
    return null;
  }

  const mirror = store.runningMirror;

  return (
    <section className="animate-rise mx-auto max-w-3xl py-6">
      <div className="mb-10">
        <p className="mb-3 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
          {t.stages.overTime.title}
        </p>
        <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
          {t.runningMirror.title}
        </h1>
        <div className="mt-5">
          <InfoNote>{t.runningMirror.note}</InfoNote>
        </div>
      </div>

      {store.isDemo ? (
        <div className="mb-8">
          <DemoBanner />
        </div>
      ) : null}

      <div className="mb-8">
        <StageNav current="overTime" />
      </div>

      {postReadCount < 2 ? (
        <div className="rounded-lg border border-line bg-raised p-6 shadow-sm sm:p-8">
          <p className="font-serif text-2xl leading-snug font-semibold text-ink">
            {t.runningMirror.needMore}
          </p>
          <p className="mt-4 text-sm leading-6 text-muted">
            {t.runningMirror.readCount.replace("{count}", String(postReadCount))}
          </p>
          <Link
            className="mt-6 inline-flex rounded-lg border border-line bg-base px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
            href="/inbox"
          >
            {t.runningMirror.backToInbox}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
            <p className="text-sm leading-6 text-muted">
              {mirror
                ? t.runningMirror.meetingsConsidered.replace(
                    "{count}",
                    String(mirror.meetingsConsidered),
                  )
                : t.runningMirror.meetingsConsidered.replace("{count}", String(postReadCount))}
            </p>
            <button
              className="rounded-lg border border-line bg-raised px-4 py-2.5 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink disabled:opacity-55"
              disabled={refreshing}
              onClick={refreshMirror}
              type="button"
            >
              {refreshing ? t.runningMirror.refreshing : t.runningMirror.refresh}
            </button>
          </div>

          {refreshFailed ? (
            <p className="mb-6 rounded-lg border border-danger-soft bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
              {t.common.analysisFailed}
            </p>
          ) : null}

          {mirror ? (
            <article className="space-y-12">
              <MemoSection eyebrow={t.runningMirror.whatRepeats} text={mirror.whatRepeats} />

              <section className="border-t border-line pt-10">
                <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
                  {t.runningMirror.whereItChanges}
                </p>
                <p className="break-words font-serif text-2xl leading-snug font-semibold text-ink sm:text-3xl">
                  {mirror.whereItChanges}
                </p>
                {typeContrasts.length > 0 ? (
                  <div className="mt-6 grid gap-3">
                    {typeContrasts.map((contrast) => (
                      <div
                        className="grid gap-3 rounded-lg border border-line bg-raised p-4 shadow-xs sm:grid-cols-[9rem_1fr] sm:items-start"
                        key={contrast.type}
                      >
                        <p className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${typeBadgeClass(contrast.type)}`}>
                          {t.inbox.meetingTypes[contrast.type]}
                        </p>
                        <p className="min-w-0 text-sm leading-6 break-words text-secondary">{contrast.pattern}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {mirror.whatShifted.trim() ? (
                  <div className="mt-7 border-l-2 border-line-strong pl-5">
                    <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                      {t.runningMirror.whatShifted}
                    </p>
                    <p className="text-base leading-7 break-words text-secondary">{mirror.whatShifted}</p>
                  </div>
                ) : null}
              </section>

              <section className="rounded-lg bg-accent-soft p-6">
                <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
                  {t.runningMirror.nextToTest}
                </p>
                <p className="break-words font-serif text-2xl leading-snug font-semibold text-ink">
                  {mirror.nextToTest}
                </p>
              </section>

              <div className="flex flex-wrap gap-2 text-xs font-medium text-muted">
                <span>
                  {t.runningMirror.meetingsConsidered.replace(
                    "{count}",
                    String(mirror.meetingsConsidered),
                  )}
                </span>
                {mirror.usedMock ? (
                  <span className="rounded-full bg-sunken px-2.5 py-1">{t.common.mockNotice}</span>
                ) : null}
              </div>
            </article>
          ) : null}
        </>
      )}
    </section>
  );
}

function buildTypeContrasts(meetings: MeetingRecord[]): Array<{ type: MeetingType; pattern: string }> {
  const contrasts = new Map<MeetingType, string>();

  [...meetings]
    .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())
    .forEach((meeting) => {
      if (!meeting.postRead || contrasts.has(meeting.type)) {
        return;
      }

      contrasts.set(meeting.type, meeting.postRead.pattern);
    });

  const preferredOrder: MeetingType[] = ["decision", "one_on_one", "brainstorm", "team_sync", "status", "client", "other"];

  return preferredOrder
    .filter((type) => contrasts.has(type))
    .map((type) => ({ type, pattern: contrasts.get(type) ?? "" }));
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

function MemoSection({ eyebrow, text }: { eyebrow: string; text: string }) {
  return (
    <section>
      <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
        {eyebrow}
      </p>
      <p className="break-words font-serif text-2xl leading-snug font-semibold text-ink sm:text-3xl">
        {text}
      </p>
    </section>
  );
}
