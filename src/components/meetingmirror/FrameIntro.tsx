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
    <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="bg-[#fdfbf7] px-5 py-4">
        <p className="text-lg font-semibold text-stone-950">
          {t("welcome.title")}
        </p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          {t("welcome.subtitle")}
        </p>
      </div>
      <div className="grid gap-px bg-stone-200 sm:grid-cols-3">
        {steps.map((s, i) => (
          <div key={i} className="bg-white px-4 py-4">
            <div className="flex items-center gap-2">
              <span aria-hidden className="text-xl">
                {s.icon}
              </span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-900 text-[11px] font-bold text-white">
                {i + 1}
              </span>
            </div>
            <p className="mt-2 text-sm font-semibold text-stone-950">
              {s.title}
            </p>
            <p className="mt-1 text-sm leading-6 text-stone-600">{s.body}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-stone-100 px-5 py-3 text-xs leading-5 text-stone-500">
        {t("welcome.reassure")}
      </p>
    </section>
  );
}
