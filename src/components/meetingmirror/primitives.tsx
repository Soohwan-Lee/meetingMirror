"use client";

import type { Episode } from "@/lib/meetingmirror";
import type { Stance } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TKI_AXES } from "./lib";

export function PatternItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-semibold text-stone-950">{label}</p>
      <p className="mt-1">{value}</p>
    </div>
  );
}

export function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-stone-950">{label}</p>
      <p className="mt-2 text-base leading-7 text-stone-700">{value}</p>
    </div>
  );
}

export function StanceBadge({ stance }: { stance: Stance }) {
  if (stance === "unset") return null;
  const colors: Record<Exclude<Stance, "unset">, string> = {
    supported: "bg-emerald-200 text-emerald-800",
    reframed: "bg-amber-200 text-amber-800",
    unresolved: "bg-orange-200 text-orange-800",
  };
  const label: Record<Exclude<Stance, "unset">, string> = {
    supported: "✓",
    reframed: "↻",
    unresolved: "⚠",
  };
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full px-1.5 text-[10px] font-bold normal-case ${colors[stance]}`}
    >
      {label[stance]}
    </span>
  );
}

export function StanceButtons({
  stance,
  onChange,
}: {
  stance: Stance;
  onChange: (stance: Stance) => void;
}) {
  const { t } = useLang();
  const options: { value: Exclude<Stance, "unset">; label: string; hint: string }[] = [
    { value: "supported", label: t("stance.supported"), hint: t("stance.supportedHint") },
    { value: "reframed", label: t("stance.reframed"), hint: t("stance.reframedHint") },
    { value: "unresolved", label: t("stance.unresolved"), hint: t("stance.unresolvedHint") },
  ];
  return (
    <div className="flex border border-stone-300">
      {options.map(({ value, label, hint }) => (
        <button
          key={value}
          title={hint}
          className={`px-3 py-1.5 text-xs font-semibold transition ${
            stance === value
              ? "bg-stone-950 text-white"
              : "bg-white text-stone-700 hover:bg-stone-100"
          }`}
          onClick={() => onChange(value)}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function AxisBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-stone-600">{label}</span>
        <span className="text-xs text-stone-400">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full rounded-full bg-stone-800 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ConfidencePip({ level }: { level: "low" | "medium" | "high" }) {
  const colors = {
    low: "bg-stone-300 text-stone-600",
    medium: "bg-amber-200 text-amber-800",
    high: "bg-emerald-200 text-emerald-800",
  };
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${colors[level]}`}
    >
      {level}
    </span>
  );
}

export function InteractionDynamicsPanel({ episode }: { episode: Episode }) {
  const { ipaFunctions, tkiMode, tkiDyadPattern, confidence } =
    episode.internalAnalysis;
  const { t } = useLang();
  const axes = TKI_AXES[tkiMode];

  return (
    <details className="border border-stone-200 bg-[#fbfaf7] [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center justify-between px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
          {t("dynamics.summary")}
        </span>
        <span className="text-[10px] text-stone-400">{t("dynamics.optional")}</span>
      </summary>
      <div className="flex flex-col gap-5 border-t border-stone-200 p-4">
        <p className="text-xs leading-5 text-stone-500">{t("dynamics.explain")}</p>

        <div>
          <p className="text-sm font-semibold text-stone-950">
            {t("dynamics.moves")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ipaFunctions.map((fn) => (
              <span
                key={fn}
                className="border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700"
              >
                {fn}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-stone-950">
            {t("dynamics.conflict")}
            <span className="ml-2 text-xs font-normal text-stone-500">
              ({tkiMode})
            </span>
          </p>
          <div className="mt-3 space-y-3">
            <AxisBar label={t("dynamics.assertive")} value={axes.assertive} />
            <AxisBar label={t("dynamics.cooperative")} value={axes.cooperative} />
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-stone-950">
            {t("dynamics.pattern")}
          </p>
          <p className="mt-1 text-sm leading-6 text-stone-600">{tkiDyadPattern}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-stone-500">{t("dynamics.confidence")}</span>
          <ConfidencePip level={confidence} />
        </div>
      </div>
    </details>
  );
}
