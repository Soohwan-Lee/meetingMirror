"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { STEPS } from "./lib";

export function AppHeader() {
  const { analysis, focusPerson } = useMeetingMirror();

  return (
    <section className="border-b border-stone-300 bg-[#fdfbf7]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
            MeetingMirror
          </p>
          <h1 className="mt-1 max-w-3xl text-2xl font-semibold leading-tight text-stone-950 sm:text-3xl">
            A scaffold for constructing how you showed up.
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {analysis ? (
            <span className="border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700">
              Focus: {focusPerson || analysis.focusPerson}
              <span className="ml-2 text-stone-400">
                {analysis.usedMock ? "mock" : analysis.modelUsed}
              </span>
            </span>
          ) : null}
          <a
            className="inline-flex h-10 items-center justify-center border border-stone-900 px-4 text-sm font-medium transition hover:bg-stone-950 hover:text-white"
            href="https://github.com/Soohwan-Lee/meetingMirror/blob/main/docs/PRD.md"
            rel="noreferrer"
            target="_blank"
          >
            PRD
          </a>
        </div>
      </div>
    </section>
  );
}

export function Stepper() {
  const pathname = usePathname();
  const router = useRouter();
  const { analysis } = useMeetingMirror();

  const activeIndex = STEPS.findIndex((s) =>
    s.route === "/" ? pathname === "/" : pathname.startsWith(s.route),
  );

  return (
    <nav className="border-b border-stone-200 bg-white">
      <ol className="mx-auto flex max-w-7xl flex-wrap gap-2 px-5 py-3 sm:px-8 lg:px-10">
        {STEPS.map((step, index) => {
          const locked = step.needsAnalysis && !analysis;
          const isActive = index === activeIndex;
          const isDone = activeIndex > -1 && index < activeIndex && !locked;
          return (
            <li key={step.route}>
              <button
                type="button"
                disabled={locked}
                onClick={() => router.push(step.route)}
                className={`flex items-center gap-2 border px-3 py-2 text-left text-sm transition ${
                  isActive
                    ? "border-stone-950 bg-stone-950 text-white"
                    : locked
                      ? "cursor-not-allowed border-stone-200 bg-stone-50 text-stone-400"
                      : "border-stone-300 bg-white text-stone-700 hover:border-stone-900"
                }`}
                title={
                  locked
                    ? "Run an analysis first"
                    : `${step.plain} (${step.concept})`
                }
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    isActive
                      ? "bg-white text-stone-950"
                      : isDone
                        ? "bg-emerald-500 text-white"
                        : locked
                          ? "bg-stone-200 text-stone-400"
                          : "bg-stone-900 text-white"
                  }`}
                >
                  {isDone ? "✓" : step.n}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="font-medium">{step.plain}</span>
                  <span
                    className={`text-[10px] uppercase tracking-wide ${
                      isActive ? "text-stone-300" : "text-stone-400"
                    }`}
                  >
                    {step.concept}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
