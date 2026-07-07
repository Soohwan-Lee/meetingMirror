"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function MirrorPage() {
  const { t } = useLanguage();

  return (
    <section className="animate-rise mx-auto max-w-2xl py-10">
      <p className="mb-4 text-sm font-medium tracking-[0.18em] text-accent-ink uppercase">
        {t.nav.mirror}
      </p>
      <h1 className="font-serif text-4xl leading-tight font-semibold text-ink sm:text-5xl">
        {t.nav.mirror}
      </h1>
      <p className="mt-5 text-base leading-7 text-secondary">{t.runningMirror.comingNext}</p>
      <Link
        className="mt-8 inline-flex rounded-lg border border-line bg-raised px-4 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
        href="/inbox"
      >
        {t.nav.inbox}
      </Link>
    </section>
  );
}
