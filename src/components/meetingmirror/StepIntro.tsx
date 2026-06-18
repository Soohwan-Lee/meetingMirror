import type { ReactNode } from "react";

/**
 * Friendly per-step guidance banner so a first-time user always knows
 * what this screen is for and why it matters.
 */
export function StepIntro({
  badge,
  title,
  children,
}: {
  badge: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 border border-stone-200 bg-[#fdfbf7] px-4 py-3">
      <span className="mt-0.5 shrink-0 rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
        {badge}
      </span>
      <div>
        <p className="text-sm font-semibold text-stone-950">{title}</p>
        <p className="mt-0.5 text-sm leading-6 text-stone-600">{children}</p>
      </div>
    </div>
  );
}
