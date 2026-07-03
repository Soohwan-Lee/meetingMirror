"use client";

import { useLang } from "@/i18n/LanguageProvider";

/**
 * Friendly, visual welcome for first-timers. Three illustrated steps answer
 * "what is this and what do I do?" at a glance — replacing the old text wall.
 */
export function FrameIntro() {
  const { t } = useLang();

  const steps = [
    { icon: "📄", title: t("welcome.s1.title"), body: t("welcome.s1.body") },
    { icon: "🪞", title: t("welcome.s2.title"), body: t("welcome.s2.body") },
    { icon: "🖊️", title: t("welcome.s3.title"), body: t("welcome.s3.body") },
  ];

  return (
    <section className="animate-rise overflow-hidden rounded-xl bg-raised shadow-sm">
      <div className="px-6 pt-6 pb-2">
        <p className="font-serif text-2xl font-medium tracking-tight text-ink">
          {t("welcome.title")}
        </p>
        <p className="mt-2 text-[15px] leading-7 text-secondary">
          {t("welcome.subtitle")}
        </p>
      </div>
      <div className="grid gap-3 px-6 py-5 sm:grid-cols-3">
        {steps.map((s, i) => (
          <div key={i} className="rounded-lg bg-sunken px-4 py-4">
            <div className="flex items-center gap-2">
              <span aria-hidden className="text-xl">
                {s.icon}
              </span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                {i + 1}
              </span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-ink">{s.title}</p>
            <p className="mt-1 text-sm leading-6 text-secondary">{s.body}</p>
          </div>
        ))}
      </div>
      <p className="mx-6 mb-5 rounded-lg bg-accent-soft px-4 py-3 text-xs leading-5 text-accent-ink">
        {t("welcome.reassure")}
      </p>
    </section>
  );
}
