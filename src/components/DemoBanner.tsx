"use client";

import { useRouter } from "next/navigation";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";

export function DemoBanner() {
  const router = useRouter();
  const { reset } = useMeetingStore();
  const { t } = useLanguage();

  // reset() clears `me`, which every gated page redirects on. Send the user home
  // deliberately instead of letting them get bounced to the onboarding wall.
  const startFresh = () => {
    reset();
    router.push("/");
  };

  return (
    <div className="rounded-lg border border-accent/35 bg-accent-soft px-4 py-3 shadow-xs sm:flex sm:items-center sm:justify-between sm:gap-4">
      <p className="text-sm leading-6 text-accent-ink">{t.demo.banner}</p>
      <button
        className="mt-3 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent shadow-xs transition duration-150 ease-rm hover:bg-accent-hover sm:mt-0 sm:shrink-0"
        onClick={startFresh}
        type="button"
      >
        {t.demo.startFresh}
      </button>
    </div>
  );
}
