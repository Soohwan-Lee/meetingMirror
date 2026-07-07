"use client";

import Link from "next/link";
import { Hint, InfoNote } from "@/components/Hint";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import { INTENTIONS, type IntentionKey } from "@/lib/runningmirror";

export function DuringMeeting() {
  const store = useMeetingStore();
  const { t } = useLanguage();
  const intentionLabel = intentionText(store.activeIntention, t);

  return (
    <section className="animate-rise mx-auto max-w-2xl py-6">
      <div className="mb-8">
        <p className="mb-3 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
          {t.stages.before.title}
        </p>
        <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
          {t.during.title}
        </h1>
        <p className="mt-4 text-base leading-7 text-secondary">{t.during.note}</p>
      </div>

      <div className="rounded-lg border border-line bg-raised p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <div className="inline-flex max-w-full rounded-full border border-accent/35 bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-ink">
            <span className="truncate">
              {t.during.intentionChipToday.replace("{intention}", intentionLabel)}
            </span>
          </div>
          <Hint label={t.common.hintLabel}>{t.during.intentionHint}</Hint>
        </div>
        <p className="mt-4 text-sm leading-6 text-secondary">{t.during.ambientHint}</p>
      </div>

      <section className="mt-6 rounded-lg border border-dashed border-line-strong bg-raised/72 p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">
            {t.during.ambientPreviewLabel}
          </p>
          <span className="rounded-full border border-line bg-sunken px-2.5 py-1 text-xs font-semibold text-muted">
            {t.during.ambientNotLive}
          </span>
        </div>

        <div className="mb-5">
          <InfoNote>{t.during.previewHint}</InfoNote>
        </div>

        <div className="grid gap-5 sm:grid-cols-[7rem_1fr] sm:items-center">
          <div
            aria-hidden="true"
            className="relative mx-auto grid size-28 place-items-center rounded-full border border-line bg-sunken"
          >
            <div className="absolute size-20 rounded-full border-4 border-line-strong" />
            <div className="absolute size-20 rounded-full border-4 border-transparent border-t-accent/45 border-r-accent/20" />
            <div className="size-3 rounded-full bg-accent/45" />
          </div>

          <div className="min-w-0 rounded-lg bg-sunken p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="size-2 rounded-full bg-accent/45" aria-hidden="true" />
              <div className="h-2 w-28 rounded-full bg-line-strong" />
            </div>
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-line" />
              <div className="h-2 w-4/5 rounded-full bg-line" />
              <div className="h-2 w-3/5 rounded-full bg-line" />
            </div>
            <p className="mt-4 text-sm leading-6 text-muted">{t.during.ambientNotLive}</p>
          </div>
        </div>
      </section>

      <div className="mt-7 flex flex-wrap gap-3">
        <Link
          className="rounded-lg border border-line bg-raised px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
          href="/prime"
        >
          {t.during.backToBefore}
        </Link>
        <Link
          className="rounded-lg border border-line bg-raised px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
          href="/inbox"
        >
          {t.during.backToInbox}
        </Link>
      </div>
    </section>
  );
}

function intentionText(value: IntentionKey | string | undefined, t: ReturnType<typeof useLanguage>["t"]): string {
  const knownIntention = INTENTIONS.find((intention) => intention === value);

  if (knownIntention) {
    return t.intentions[knownIntention];
  }

  return value || t.intentions.ask_before_asserting;
}
