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
    <div className="animate-rise rounded-lg bg-sunken px-5 py-4">
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-ink">
        {badge}
      </span>
      <p className="mt-1.5 text-lg font-semibold tracking-tight text-ink">
        {title}
      </p>
      <p className="mt-1 text-sm leading-6 text-secondary">{children}</p>
    </div>
  );
}
