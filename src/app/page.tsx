"use client";

import Link from "next/link";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function Home() {
  const { t } = useLanguage();
  const { me } = useMeetingStore();

  return (
    <section className="animate-rise flex min-h-[calc(100vh-13rem)] items-center justify-center py-12 text-center sm:py-20">
      <div className="max-w-2xl">
        <p className="mb-5 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
          {t.appName}
        </p>
        <h1 className="font-serif text-5xl leading-[1.03] font-semibold tracking-normal text-ink sm:text-7xl">
          {t.appName}
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-xl leading-8 text-secondary sm:text-2xl">
          {t.home.landingHeadline}
        </p>
        <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
          {t.home.landingSub}
        </p>
        <div className="mx-auto mt-8 max-w-xl text-left">
          <p className="mb-3 text-center text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
            {t.home.howItWorks.title}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {[t.home.howItWorks.paste, t.home.howItWorks.read, t.home.howItWorks.track].map(
              (step, index) => (
                <div
                  className="flex items-start gap-3 rounded-lg bg-sunken px-3 py-3 text-sm leading-5 text-secondary"
                  key={step}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-accent-ink shadow-xs">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ),
            )}
          </div>
        </div>
        <div className="mt-10">
          <Link
            className="inline-flex rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg"
            href={me ? "/inbox" : "/onboarding"}
          >
            {t.home.getStarted}
          </Link>
        </div>
      </div>
    </section>
  );
}
