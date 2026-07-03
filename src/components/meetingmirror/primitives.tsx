"use client";

import type { Episode } from "@/lib/meetingmirror";
import type { Stance } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TKI_AXES } from "./lib";

export function PatternItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="mt-1 text-sm leading-6 text-secondary">{value}</p>
    </div>
  );
}

export function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
        {label}
      </p>
      <p className="mt-2 text-[15px] leading-7 text-secondary">{value}</p>
    </div>
  );
}

const STANCE_CHIP: Record<Exclude<Stance, "unset">, string> = {
  supported: "bg-supported-soft text-supported",
  reframed: "bg-accent-soft text-accent-ink",
  unresolved: "bg-tension-soft text-tension",
};

export function StanceBadge({ stance }: { stance: Stance }) {
  if (stance === "unset") return null;
  const label: Record<Exclude<Stance, "unset">, string> = {
    supported: "✓",
    reframed: "↻",
    unresolved: "⚠",
  };
  return (
    <span
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold normal-case ${STANCE_CHIP[stance]}`}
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
  const options: {
    value: Exclude<Stance, "unset">;
    label: string;
    hint: string;
    active: string;
  }[] = [
    {
      value: "supported",
      label: t("stance.supported"),
      hint: t("stance.supportedHint"),
      active: "bg-supported text-on-accent",
    },
    {
      value: "reframed",
      label: t("stance.reframed"),
      hint: t("stance.reframedHint"),
      active: "bg-accent text-on-accent",
    },
    {
      value: "unresolved",
      label: t("stance.unresolved"),
      hint: t("stance.unresolvedHint"),
      active: "bg-tension text-on-accent",
    },
  ];
  return (
    <div className="inline-flex gap-1 rounded-lg bg-sunken p-1">
      {options.map(({ value, label, hint, active }) => (
        <button
          key={value}
          title={hint}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
            stance === value
              ? `${active} shadow-xs`
              : "text-secondary hover:text-ink"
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
        <span className="text-xs text-secondary">{label}</span>
        <span className="text-xs text-muted">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunken">
        <div
          className="h-full rounded-full bg-accent/70 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ConfidencePip({ level }: { level: "low" | "medium" | "high" }) {
  const colors = {
    low: "bg-sunken text-muted",
    medium: "bg-tension-soft text-tension",
    high: "bg-supported-soft text-supported",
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
    <details className="rounded-lg bg-sunken [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center justify-between px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          {t("dynamics.summary")}
        </span>
        <span className="text-[10px] text-muted">{t("dynamics.optional")}</span>
      </summary>
      <div className="flex flex-col gap-5 border-t border-line px-4 py-4">
        <p className="text-xs leading-5 text-muted">{t("dynamics.explain")}</p>

        <div>
          <p className="text-sm font-semibold text-ink">{t("dynamics.moves")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ipaFunctions.map((fn) => (
              <span
                key={fn}
                className="rounded-full bg-raised px-2 py-1 text-xs font-medium text-secondary shadow-xs"
              >
                {fn}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-ink">
            {t("dynamics.conflict")}
            <span className="ml-2 text-xs font-normal text-muted">
              ({tkiMode})
            </span>
          </p>
          <div className="mt-3 space-y-3">
            <AxisBar label={t("dynamics.assertive")} value={axes.assertive} />
            <AxisBar label={t("dynamics.cooperative")} value={axes.cooperative} />
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-ink">{t("dynamics.pattern")}</p>
          <p className="mt-1 text-sm leading-6 text-secondary">{tkiDyadPattern}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">{t("dynamics.confidence")}</span>
          <ConfidencePip level={confidence} />
        </div>
      </div>
    </details>
  );
}
