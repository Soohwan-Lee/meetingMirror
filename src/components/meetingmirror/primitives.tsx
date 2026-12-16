"use client";

import type { Moment, MomentStance } from "@/lib/meetingmirror";
import { useLang } from "@/i18n/LanguageProvider";
import { TKI_AXES } from "./lib";

export function StanceDot({ stance }: { stance: MomentStance }) {
  if (stance === "unset") return null;
  const styles: Record<Exclude<MomentStance, "unset">, string> = {
    confirmed: "bg-[#2B5C35]",
    "intent-gap": "bg-[#1D4E73]",
    contested: "bg-[#6D6861]",
  };
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${styles[stance]}`}
      aria-hidden="true"
    />
  );
}

function AxisBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-[#6D6861]">{label}</span>
        <span className="tabular-nums text-xs text-[#6D6861]">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E2D8]">
        <div
          className="h-full rounded-full bg-[#1C1917] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ConfidenceChip({ level }: { level: "low" | "medium" | "high" }) {
  const classes = {
    low: "bg-[#E6E2D8] text-[#6D6861]",
    medium: "bg-[#FBF3DB] text-[#956400]",
    high: "bg-[#EBF4EC] text-[#2B5C35]",
  };
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${classes[level]}`}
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
    <details className="group border border-[#E6E2D8] bg-[#FBF9F5] [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-xs font-medium text-[#6D6861] transition hover:text-[#1C1917]">
        <span>{t("dynamics.summary")}</span>
        <span className="font-mono text-xs text-[#6D6861] group-open:hidden">+</span>
        <span className="hidden font-mono text-xs text-[#6D6861] group-open:inline">−</span>
      </summary>
      <div className="space-y-4 border-t border-[#E6E2D8] p-4 text-xs">
        <p className="leading-5 text-[#6D6861]">{t("dynamics.explain")}</p>

        <div>
          <p className="font-semibold text-[#1C1917]">{t("dynamics.moves")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ipaFunctions.map((fn) => (
              <span
                key={fn}
                className="border border-[#E6E2D8] bg-white px-2 py-0.5 font-mono text-[11px] text-[#1C1917]"
              >
                {fn}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="font-semibold text-[#1C1917]">
            {t("dynamics.conflict")}
            <span className="ml-2 font-mono text-[11px] font-normal text-[#6D6861]">
              ({tkiMode})
            </span>
          </p>
          <div className="mt-2 space-y-2">
            <AxisBar label={t("dynamics.assertive")} value={axes.assertive} />
            <AxisBar label={t("dynamics.cooperative")} value={axes.cooperative} />
          </div>
        </div>

        <div>
          <p className="font-semibold text-[#1C1917]">{t("dynamics.pattern")}</p>
          <p className="mt-1 leading-5 text-[#6D6861]">{tkiDyadPattern}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[#6D6861]">{t("dynamics.confidence")}</span>
          <ConfidenceChip level={confidence} />
        </div>
      </div>
    </details>
  );
}
