"use client";

import { useLanguage } from "@/i18n/LanguageProvider";

export default function Home() {
  const { t } = useLanguage();

  return (
    <section className="animate-rise py-14 sm:py-20">
      <p className="mb-4 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
        {t.appName}
      </p>
      <h1 className="max-w-2xl font-serif text-5xl leading-[1.05] font-semibold tracking-normal text-ink sm:text-6xl">
        {t.appName}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-secondary sm:text-xl">{t.tagline}</p>
      <p className="mt-10 rounded-lg border border-line bg-raised px-5 py-4 text-sm leading-6 text-muted shadow-sm">
        {t.home.onboardingComingNext}
      </p>
    </section>
  );
}
