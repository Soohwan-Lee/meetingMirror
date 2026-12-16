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
  const [confirmed, setConfirmed] = useState(false);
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
    setConfirmed(false);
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
    setConfirmed(false);
  };

  const useIntention = () => {
    store.setActiveIntention(selectedIntention);
    setConfirmed(true);
  };

  return (
    <section className="rounded-lg border border-line bg-raised p-5 shadow-sm sm:p-6">
      <div className="mb-6">
        <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
          {t.stages.before.title}
        </p>
        <h2 className="font-serif text-3xl leading-tight font-semibold text-ink">
          {t.preMeeting.title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-secondary">{t.preMeeting.note}</p>
      </div>

      <div className="space-y-5">
        <div className="rounded-lg border border-line bg-base p-4">
          <StepLabel number={1} label={t.preMeeting.stepChooseType} />
          <label className="sr-only" htmlFor="prime-meeting-type">
            {t.addMeeting.meetingType}
          </label>
          <select
            className="mt-3 w-full rounded-lg border border-line-input bg-base px-3 py-2 text-sm font-medium text-secondary shadow-xs outline-none transition duration-150 ease-rm focus:border-accent"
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

        <div className="rounded-lg border border-line bg-sunken px-4 py-3">
          <StepLabel number={2} label={t.preMeeting.stepReviewPattern} />
          <p className="mt-3 text-sm leading-6 text-secondary">
            {latestPostRead
              ? `${t.preMeeting.recentPatternPrefix.replace("{type}", t.inbox.meetingTypes[meetingType])} ${latestPostRead.claim}`
              : t.preMeeting.noHistoryYet.replace("{type}", t.inbox.meetingTypes[meetingType])}
          </p>
        </div>

        <div>
          <StepLabel number={3} label={t.preMeeting.stepPickIntention} />
          <div className="mt-3">
            {/* A display chip, not a control — the buttons below change it. */}
            <span className="inline-block max-w-full rounded-full border border-accent bg-accent-soft px-3 py-2 text-sm font-semibold break-words text-accent-ink">
              {t.intentions[selectedIntention]}
            </span>
          </div>
        </div>

        {choosing ? (
          <div className="flex flex-wrap gap-2">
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

        <div className="flex flex-wrap gap-3">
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
        </div>

        {confirmed || store.activeIntention ? (
          <InfoNote tone="accent">
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{t.preMeeting.nextNote}</span>
              <Link className="font-semibold text-accent-ink underline underline-offset-4" href="/during">
                {t.preMeeting.openDuring}
              </Link>
            </span>
          </InfoNote>
        ) : null}
      </div>
    </section>
  );
}

function StepLabel({ number, label }: { number: number; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">
        {number}
      </span>
      <p className="text-sm font-semibold text-ink">{label}</p>
    </div>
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
