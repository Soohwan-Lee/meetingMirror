"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageProvider";

type Stage = "before" | "after" | "overTime";

type StageNavProps = {
  current: Stage;
};

const stageOrder: Array<{ key: Stage; href: string }> = [
  { key: "before", href: "/prime" },
  { key: "after", href: "/inbox" },
  { key: "overTime", href: "/mirror" },
];

export function StageNav({ current }: StageNavProps) {
  const { t } = useLanguage();

  return (
    <nav aria-label={t.stages.ariaLabel} className="grid gap-3 sm:grid-cols-3">
      {stageOrder.map((stage, index) => {
        const stageText = t.stages[stage.key];
        const isCurrent = current === stage.key;
        const content = (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                  isCurrent ? "bg-accent text-on-accent" : "bg-sunken text-accent-ink"
                }`}
              >
                {index + 1}
              </span>
              {index < stageOrder.length - 1 ? (
                <span className="hidden h-px flex-1 bg-line-strong sm:block" aria-hidden="true" />
              ) : null}
            </div>
            <p className="truncate text-base font-semibold text-ink">{stageText.title}</p>
            <p className="mt-1 text-sm leading-5 text-muted">{stageText.description}</p>
            {isCurrent ? (
              <p className="mt-4 text-xs font-semibold tracking-[0.14em] text-accent-ink uppercase">
                {t.stages.current}
              </p>
            ) : null}
          </>
        );

        if (isCurrent) {
          return (
            <div
              aria-current="step"
              className="min-w-0 rounded-lg border border-accent/45 bg-accent-soft p-4 shadow-xs"
              key={stage.key}
            >
              {content}
            </div>
          );
        }

        return (
          <Link
            className="min-w-0 rounded-lg border border-line bg-raised p-4 shadow-xs transition duration-150 ease-rm hover:-translate-y-0.5 hover:border-line-strong hover:shadow-sm"
            href={stage.href}
            key={stage.key}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
