"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { InfoNote } from "@/components/Hint";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import { INTENTIONS, MEETING_TYPES, type IntentionKey, type MeetingType } from "@/lib/runningmirror";

export function PreMeetingPrime() {
  const store = useMeetingStore();
  const { t } = useLanguage();
  const [meetingType, setMeetingType] = useState<MeetingType>("decision");
  const [choosing, setChoosing] = useState(false);
  const [selectedIntention, setSelectedIntention] = useState<IntentionKey>(() => {
    const latestDecisionRead = findLatestPostRead(store.meetings, "decision");

    return (
      normalizeIntention(store.activeIntention) ??
      normalizeIntention(latestDecisionRead ? inferIntention(latestDecisionRead.oneThing) : undefined) ??
      "ask_before_asserting"
    );
  });

  const latestPostRead = useMemo(() => findLatestPostRead(store.meetings, meetingType), [meetingType, store.meetings]);

  const chooseIntention = (intention: IntentionKey) => {
    setSelectedIntention(intention);
    setChoosing(false);
  };

  const chooseMeetingType = (type: MeetingType) => {
    const nextPostRead = findLatestPostRead(store.meetings, type);
    const nextSuggestion =
      normalizeIntention(store.activeIntention) ??
      normalizeIntention(nextPostRead ? inferIntention(nextPostRead.oneThing) : undefined) ??
      "ask_before_asserting";

    setMeetingType(type);
    setSelectedIntention(nextSuggestion);
    setChoosing(false);
  };

  const useIntention = () => {
    store.setActiveIntention(selectedIntention);
  };

  return (
    <section className="rounded-lg border border-line bg-raised p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
            {t.preMeeting.title}
          </p>
          <h2 className="font-serif text-2xl leading-snug font-semibold text-ink">
            {t.preMeeting.todaysIntention}
          </h2>
        </div>
        <label className="sr-only" htmlFor="prime-meeting-type">
          {t.addMeeting.meetingType}
        </label>
        <select
          className="rounded-lg border border-line-input bg-base px-3 py-2 text-sm font-medium text-secondary shadow-xs outline-none transition duration-150 ease-rm focus:border-accent"
          id="prime-meeting-type"
          onChange={(event) => chooseMeetingType(event.target.value as MeetingType)}
          value={meetingType}
        >
          {MEETING_TYPES.map((type) => (
            <option key={type} value={type}>
              {t.inbox.meetingTypes[type]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <InfoNote tone="accent">{t.preMeeting.note}</InfoNote>
      </div>

      <div className="mt-5 rounded-lg bg-sunken px-4 py-3">
        <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
          {t.preMeeting.recentPattern}
        </p>
        <p className="mt-2 text-sm leading-6 text-secondary">
          {latestPostRead
            ? `${t.preMeeting.recentPatternPrefix.replace("{type}", t.inbox.meetingTypes[meetingType])} ${latestPostRead.pattern}`
            : t.preMeeting.noHistoryYet.replace("{type}", t.inbox.meetingTypes[meetingType])}
        </p>
      </div>

      <div className="mt-5">
        <button
          aria-pressed
          className="rounded-full border border-accent bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-ink"
          type="button"
        >
          {t.intentions[selectedIntention]}
        </button>
      </div>

      {choosing ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {INTENTIONS.map((intention) => (
            <button
              aria-pressed={selectedIntention === intention}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition duration-150 ease-rm ${
                selectedIntention === intention
                  ? "border-accent bg-accent text-on-accent shadow-xs"
                  : "border-line bg-base text-secondary hover:border-line-strong hover:text-ink"
              }`}
              key={intention}
              onClick={() => chooseIntention(intention)}
              type="button"
            >
              {t.intentions[intention]}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:bg-accent-hover"
          onClick={useIntention}
          type="button"
        >
          {t.preMeeting.useThis}
        </button>
        <button
          className="rounded-lg border border-line bg-base px-4 py-2.5 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
          onClick={() => setChoosing((current) => !current)}
          type="button"
        >
          {t.preMeeting.chooseAnother}
        </button>
        {store.activeIntention ? (
          <Link
            className="rounded-lg border border-line bg-raised px-4 py-2.5 text-sm font-semibold text-accent-ink shadow-xs transition duration-150 ease-rm hover:border-accent hover:bg-accent-soft"
            href="/during"
          >
            {t.nav.during}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function normalizeIntention(value: IntentionKey | string | undefined): IntentionKey | undefined {
  return INTENTIONS.find((intention) => intention === value);
}

function findLatestPostRead(meetings: ReturnType<typeof useMeetingStore>["meetings"], meetingType: MeetingType) {
  return meetings
    .filter((meeting) => meeting.postRead && meeting.postRead.meetingType === meetingType)
    .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())[0]
    ?.postRead;
}

function inferIntention(oneThing: string): IntentionKey | undefined {
  const normalized = oneThing.toLowerCase();

  if (normalized.includes("ask") || normalized.includes("묻")) {
    return "ask_before_asserting";
  }

  if (normalized.includes("wait") || normalized.includes("space") || normalized.includes("기다")) {
    return "leave_space_after_i_speak";
  }

  if (normalized.includes("trade-off") || normalized.includes("tradeoff") || normalized.includes("트레이드오프")) {
    return "name_the_tradeoff";
  }

  if (normalized.includes("quiet") || normalized.includes("조용")) {
    return "invite_one_quieter_person";
  }

  if (normalized.includes("short") || normalized.includes("짧")) {
    return "make_my_point_shorter";
  }

  if (normalized.includes("decision") || normalized.includes("결정")) {
    return "clarify_the_decision";
  }

  return undefined;
}
