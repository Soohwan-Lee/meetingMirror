"use client";

import type { ReactNode } from "react";
import type { Moment, MomentStance } from "@/lib/meetingmirror";
import { useLang } from "@/i18n/LanguageProvider";
import { ChevronDownIcon } from "./icons";
import { getInitials, getSpeakerTone, TKI_AXES } from "./lib";

/* ------------------------------------------------------------------ */
/* Small shared building blocks (v3 · plain-language product UI)       */
/* ------------------------------------------------------------------ */

export function StanceDot({ stance }: { stance: MomentStance }) {
  if (stance === "unset") return null;
  const styles: Record<Exclude<MomentStance, "unset">, string> = {
    confirmed: "h-2 w-2 rounded-full bg-emerald-400",
    "intent-gap":
      "h-2 w-2 rounded-full border border-sky-400 bg-[linear-gradient(90deg,#38BDF8_50%,transparent_50%)]",
    contested: "h-2 w-2 rotate-45 rounded-[1.5px] bg-amber-400",
  };
  return (
    <span
      className={`inline-block shrink-0 ${styles[stance]}`}
      aria-hidden="true"
    />
  );
}

/** Round avatar with initials. `isMe` gets the bone fill. */
export function PersonAvatar({
  name,
  index,
  isMe = false,
  size = "md",
  className = "",
}: {
  name: string;
  index: number;
  isMe?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const tone = getSpeakerTone(index, isMe);
  const dims =
    size === "sm"
      ? "h-6 w-6 text-[11px]"
      : size === "lg"
        ? "h-11 w-11 text-sm"
        : "h-8 w-8 text-xs";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims} ${tone.avatar} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

/** Page heading used by every step: small step line, big question, one helper line. */
export function PageIntro({
  step,
  title,
  desc,
  aside,
}: {
  step: string;
  title: string;
  desc?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[640px] space-y-2">
        <p className="mm-label">{step}</p>
        <h1 className="font-display text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#F4F5F7] sm:text-[32px]">
          {title}
        </h1>
        {desc ? (
          <p className="text-[15px] leading-7 text-zinc-400">{desc}</p>
        ) : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** Section heading inside a page. */
export function SectionTitle({
  children,
  hint,
  id,
}: {
  children: ReactNode;
  hint?: ReactNode;
  id?: string;
}) {
  return (
    <div className="space-y-1">
      <h2 id={id} className="text-[17px] font-semibold text-[#F4F5F7]">
        {children}
      </h2>
      {hint ? <p className="mm-help">{hint}</p> : null}
    </div>
  );
}

/** Small rounded chip (status, tags). */
export function Chip({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "orange" | "sky" | "emerald" | "amber";
  className?: string;
}) {
  const tones = {
    neutral: "border-white/[0.10] bg-white/[0.04] text-zinc-300",
    orange: "border-orange-400/35 bg-orange-500/10 text-orange-200",
    sky: "border-sky-400/35 bg-sky-500/10 text-sky-200",
    emerald: "border-emerald-400/35 bg-emerald-500/10 text-emerald-200",
    amber: "border-amber-400/35 bg-amber-500/10 text-amber-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

function AxisBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-zinc-400">{label}</span>
        <span className="tabular-nums font-mono text-xs text-zinc-400">
          {pct}%
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="h-full rounded-full bg-[#F4F5F7] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ConfidenceChip({ level }: { level: "low" | "medium" | "high" }) {
  const classes = {
    low: "bg-white/[0.05] text-zinc-400 ring-1 ring-white/10",
    medium: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25",
    high: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25",
  };
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 font-mono text-xs ${classes[level]}`}
    >
      {level}
    </span>
  );
}

/**
 * Expert-only analysis details. Theory labels (IPA / TKI) live only here,
 * collapsed by default, so they never pre-anchor the reader (FIT invariant).
 */
export function InteractionDynamicsPanel({ moment }: { moment: Moment }) {
  const { ipaFunctions, tkiMode, tkiDyadPattern, confidence } =
    moment.internalAnalysis;
  const { t } = useLang();
  const axes = TKI_AXES[tkiMode] ?? TKI_AXES.mixed;

  return (
    <details className="group rounded-[12px] border border-white/[0.06] [&_summary::-webkit-details-marker]:hidden">
      <summary className="mm-focus flex cursor-pointer items-center justify-between rounded-[12px] px-4 py-3 text-[13px] text-zinc-500 transition hover:text-zinc-300">
        <span>{t("dynamics.summary")}</span>
        <ChevronDownIcon className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="space-y-4 rounded-b-[12px] border-t border-white/[0.06] p-4 text-[13px]">
        <p className="leading-6 text-zinc-400">{t("dynamics.explain")}</p>

        <div>
          <p className="font-medium text-zinc-200">{t("dynamics.moves")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ipaFunctions.map((fn) => (
              <span
                key={fn}
                className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-xs text-zinc-300"
              >
                {fn}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="font-medium text-zinc-200">
            {t("dynamics.conflict")}
            <span className="ml-2 font-mono text-xs font-normal text-zinc-500">
              ({tkiMode})
            </span>
          </p>
          <div className="mt-2 space-y-2">
            <AxisBar label={t("dynamics.assertive")} value={axes.assertive} />
            <AxisBar
              label={t("dynamics.cooperative")}
              value={axes.cooperative}
            />
          </div>
        </div>

        <div>
          <p className="font-medium text-zinc-200">{t("dynamics.pattern")}</p>
          <p className="mt-1 leading-6 text-zinc-400">{tkiDyadPattern}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-zinc-400">{t("dynamics.confidence")}</span>
          <ConfidenceChip level={confidence} />
        </div>
      </div>
    </details>
  );
}

/**
 * Public role tag (e.g. "PM", "ML engineer"). Only for public speaker
 * contexts: briefs, map tracks, chat bubbles. Never inside anonymized peer
 * summaries, notes patches, or follow-up messages.
 */
export function RoleTag({ tag, className = "" }: { tag?: string | null; className?: string }) {
  if (!tag || !tag.trim()) return null;
  return <span className={`mm-role-tag ${className}`}>{tag}</span>;
}
