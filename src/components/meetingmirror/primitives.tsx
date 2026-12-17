"use client";

import type { Moment, MomentStance } from "@/lib/meetingmirror";
import { useLang } from "@/i18n/LanguageProvider";
import { ChevronDownIcon } from "./icons";
import { TKI_AXES } from "./lib";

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

function AxisBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-zinc-400">{label}</span>
        <span className="tabular-nums font-mono text-[11px] text-zinc-400">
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
      className={`inline-block rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${classes[level]}`}
    >
      {level}
    </span>
  );
}

export function InteractionDynamicsPanel({ moment }: { moment: Moment }) {
  const { ipaFunctions, tkiMode, tkiDyadPattern, confidence } =
    moment.internalAnalysis;
  const { t } = useLang();
  const axes = TKI_AXES[tkiMode] ?? TKI_AXES.mixed;

  return (
    <details className="group rounded-[8px] border border-white/[0.08] bg-[#0D1016] [&_summary::-webkit-details-marker]:hidden">
      <summary className="mm-focus flex cursor-pointer items-center justify-between rounded-[8px] px-4 py-2.5 text-xs font-medium text-zinc-400 transition hover:text-zinc-200">
        <span>{t("dynamics.summary")}</span>
        <ChevronDownIcon className="h-3.5 w-3.5 text-zinc-500 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-white/[0.08] bg-[#0A0C10] p-4 text-xs rounded-b-[8px]">
        <p className="leading-5 text-zinc-400">{t("dynamics.explain")}</p>

        <div>
          <p className="font-semibold text-zinc-200">{t("dynamics.moves")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ipaFunctions.map((fn) => (
              <span
                key={fn}
                className="rounded-[4px] border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
              >
                {fn}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="font-semibold text-zinc-200">
            {t("dynamics.conflict")}
            <span className="ml-2 font-mono text-[11px] font-normal text-zinc-400">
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
          <p className="font-semibold text-zinc-200">{t("dynamics.pattern")}</p>
          <p className="mt-1 leading-5 text-zinc-400">{tkiDyadPattern}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-zinc-400">{t("dynamics.confidence")}</span>
          <ConfidenceChip level={confidence} />
        </div>
      </div>
    </details>
  );
}
