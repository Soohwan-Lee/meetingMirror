"use client";

import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function InboxPage() {
  const { t } = useLanguage();
  const { meetings } = useMeetingStore();

  return (
    <section className="animate-rise mx-auto max-w-2xl py-10">
      <p className="mb-4 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
        {t.nav.inbox}
      </p>
      <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
        Inbox — coming next
      </h1>
      <p className="mt-5 text-base leading-7 text-secondary">
        {meetings.length} {meetings.length === 1 ? "meeting" : "meetings"} saved.
      </p>
    </section>
  );
}
