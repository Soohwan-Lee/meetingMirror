"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function Home() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { loadDemo, me } = useMeetingStore();

  const seeDemo = () => {
    loadDemo(lang);
    router.push("/inbox");
  };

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
            {[
              t.home.howItWorks.before,
              t.home.howItWorks.after,
              t.home.howItWorks.overTime,
            ].map(
              (step, index) => (
                <div
                  className="rounded-lg bg-sunken px-3 py-3"
                  key={step.title}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-accent-ink shadow-xs">
                      {index + 1}
                    </span>
                    <p className="truncate text-sm font-semibold text-ink">{step.title}</p>
                  </div>
                  <p className="text-sm leading-5 text-secondary">{step.description}</p>
                </div>
              ),
            )}
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            className="inline-flex rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-on-accent shadow-md transition duration-150 ease-rm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-lg"
            href={me ? "/inbox" : "/onboarding"}
          >
            {t.home.getStarted}
          </Link>
          <button
            className="inline-flex rounded-lg border border-line bg-raised px-6 py-3 text-sm font-semibold text-secondary shadow-xs transition duration-150 ease-rm hover:-translate-y-0.5 hover:border-line-strong hover:text-ink"
            onClick={seeDemo}
            type="button"
          >
            {t.home.seeDemo}
          </button>
        </div>
      </div>
    </section>
  );
}
