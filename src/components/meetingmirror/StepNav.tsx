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
    <div className="flex items-center justify-between gap-3">
      {prev ? (
        <button
          type="button"
          onClick={() => router.push(prev.route)}
          className="inline-flex h-10 items-center justify-center border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 transition hover:border-stone-900"
        >
          ← {prev.label}
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button
          type="button"
          onClick={() => router.push(next.route)}
          className="inline-flex h-10 items-center justify-center bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800"
        >
          {next.label} →
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}
