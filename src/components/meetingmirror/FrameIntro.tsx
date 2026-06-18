"use client";

import { useLang } from "@/i18n/LanguageProvider";

export function FrameIntro() {
  const { t } = useLang();
  return (
    <details
      open
      className="border border-stone-200 bg-[#fdfbf7] [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-semibold text-stone-950">
        {t("frameIntro.summary")}
        <span className="text-xs font-normal text-stone-500">
          {t("frameIntro.hide")}
        </span>
      </summary>
      <div className="space-y-3 border-t border-stone-200 px-4 py-3 text-sm leading-6 text-stone-700">
        <p>{t("frameIntro.p1")}</p>
        <ol className="ml-4 list-decimal space-y-1">
          <li>{t("frameIntro.li1")}</li>
          <li>{t("frameIntro.li2")}</li>
        </ol>
        <p>{t("frameIntro.p2")}</p>
      </div>
    </details>
  );
}
