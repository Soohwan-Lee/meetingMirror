"use client";

import { useRouter } from "next/navigation";

export function StepNav({
  prev,
  next,
}: {
  prev?: { label: string; route: string };
  next?: { label: string; route: string };
}) {
  const router = useRouter();
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      {prev ? (
        <button
          type="button"
          onClick={() => router.push(prev.route)}
          className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-secondary transition-colors duration-150 hover:bg-sunken hover:text-ink"
        >
          <span aria-hidden>←</span>
          {prev.label}
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button
          type="button"
          onClick={() => router.push(next.route)}
          className="inline-flex h-10 items-center gap-1.5 rounded-md bg-accent px-4 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:bg-accent-hover hover:-translate-y-px active:translate-y-0"
        >
          {next.label}
          <span aria-hidden>→</span>
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}
