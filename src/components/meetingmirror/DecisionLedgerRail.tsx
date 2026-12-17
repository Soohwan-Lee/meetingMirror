"use client";

import type { ReactNode } from "react";
import type { MessageKey } from "@/i18n/messages";
import { useLang } from "@/i18n/LanguageProvider";
import type {
  DecisionLedgerRow,
  LedgerRowStatus,
  NextActionPlan,
  TopicFeel,
} from "@/lib/ledger";
import { ArrowRightIcon, LedgerIcon, LockIcon, RefreshIcon } from "./icons";

/* ------------------------------------------------------------------ */
/* Shared label maps (reused by Step 2 / 3 / 4)                         */
/* ------------------------------------------------------------------ */

export const TOPIC_FEEL_KEY: Record<Exclude<TopicFeel, "unset">, MessageKey> = {
  settled: "chapter.feel.settled",
  conditional: "chapter.feel.gaps",
  unspoken: "chapter.feel.unsaid",
  unsure: "chapter.feel.unsure",
};

export const TOPIC_FEEL_ORDER: Exclude<TopicFeel, "unset">[] = [
  "settled",
  "conditional",
  "unspoken",
  "unsure",
];

export const NEXT_ACTION_KEY: Record<Exclude<NextActionPlan, "unset">, MessageKey> = {
  "start-now": "intent.start",
  "check-first": "intent.check",
  reopen: "intent.discuss",
  custom: "intent.custom",
};

export const LEDGER_STATUS_KEY: Record<LedgerRowStatus, MessageKey> = {
  "pending-recall": "ledger.status.pending",
  settled: "ledger.status.settledFull",
  "needs-check": "ledger.status.needsCheck",
  contested: "ledger.status.contestedFull",
};

const STATUS_TONE: Record<LedgerRowStatus, string> = {
  "pending-recall": "border-white/[0.10] bg-white/[0.04] text-zinc-400",
  settled: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  "needs-check": "border-orange-400/35 bg-orange-500/10 text-orange-200",
  contested: "border-amber-400/35 bg-amber-500/10 text-amber-200",
};

export function LedgerStatusChip({ status }: { status: LedgerRowStatus }) {
  const { t } = useLang();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}
    >
      {t(LEDGER_STATUS_KEY[status])}
    </span>
  );
}

/* Small feel glyph: shape + colour, so it never relies on colour alone. */
export function FeelGlyph({ feel }: { feel: TopicFeel }) {
  const cls: Record<TopicFeel, string> = {
    unset: "h-2 w-2 rounded-full border border-white/25",
    settled: "h-2 w-2 rounded-full bg-sky-400",
    conditional: "h-2 w-2 rounded-full border border-sky-400 bg-[linear-gradient(90deg,#38BDF8_50%,transparent_50%)]",
    unspoken: "h-2 w-2 rotate-45 rounded-[1.5px] bg-sky-400",
    unsure: "h-2 w-2 rounded-full border border-dashed border-sky-300",
  };
  return <span aria-hidden="true" className={`inline-block shrink-0 ${cls[feel]}`} />;
}

/* ------------------------------------------------------------------ */
/* Rail                                                                  */
/* ------------------------------------------------------------------ */

type RailCta = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
};

export type DecisionLedgerRailProps = {
  stage: "preview" | "recall" | "compare";
  rows?: DecisionLedgerRow[];
  /** Step 2: what I planned to do right after the meeting. */
  intentLabel?: string | null;
  activeRowId?: string | null;
  onRowClick?: (row: DecisionLedgerRow) => void;
  cta?: RailCta;
  footer?: ReactNode;
  className?: string;
};

export function DecisionLedgerRail({
  stage,
  rows = [],
  intentLabel,
  activeRowId,
  onRowClick,
  cta,
  footer,
  className = "",
}: DecisionLedgerRailProps) {
  const { t } = useLang();

  const purpose =
    stage === "recall"
      ? t("ledger.purposeRecall")
      : stage === "compare"
        ? t("ledger.purposeCompare")
        : t("ledger.purposePreview");

  const answered = rows.filter((r) => r.myMemoryFeel !== "unset").length;

  return (
    <aside
      aria-labelledby={`ledger-rail-${stage}`}
      className={`mm-ledger-rail flex flex-col gap-4 ${className}`}
    >
      <header className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h2
            id={`ledger-rail-${stage}`}
            className="mm-rail-title inline-flex items-center gap-2"
          >
            <LedgerIcon className="h-3.5 w-3.5 text-orange-300" />
            {stage === "preview" ? t("ledger.title") : t("ledger.live")}
          </h2>
          {stage === "recall" && rows.length > 0 ? (
            <span className="shrink-0 text-xs tabular-nums text-zinc-500">
              {t("ledger.progress", { n: answered, total: rows.length })}
            </span>
          ) : null}
        </div>
        <p className="mm-rail-purpose">{purpose}</p>
      </header>

      {stage === "recall" && intentLabel !== undefined ? (
        <div className="rounded-[10px] border border-sky-400/20 bg-sky-500/[0.06] px-3 py-2 text-[13px] leading-5 text-sky-100">
          {intentLabel
            ? t("ledger.myIntent", { intent: intentLabel })
            : t("ledger.myIntent", { intent: t("ledger.memoryUnset") })}
        </div>
      ) : null}

      {stage === "preview" ? (
        <PreviewRows />
      ) : rows.length === 0 ? (
        <p className="mm-help">{t("ledger.empty")}</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row) =>
            stage === "recall" ? (
              <RecallRow key={row.id} row={row} />
            ) : (
              <CompareRow
                key={row.id}
                row={row}
                active={activeRowId === row.id}
                onClick={onRowClick}
              />
            ),
          )}
        </ol>
      )}

      {stage === "recall" ? (
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <LockIcon className="h-3 w-3 shrink-0" />
          {t("ledger.fillsAfter")}
        </p>
      ) : null}

      {footer}

      {cta ? (
        <button
          type="button"
          onClick={cta.onClick}
          disabled={cta.disabled || cta.busy}
          className="mm-cta mm-focus w-full !text-sm"
        >
          {cta.label}
          {cta.busy ? (
            <RefreshIcon className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRightIcon className="h-4 w-4" />
          )}
        </button>
      ) : null}
    </aside>
  );
}

function RowHead({ row }: { row: DecisionLedgerRow }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-500">
        {row.order}
      </span>
      <span className="min-w-0 flex-1 text-[13px] font-medium leading-5 text-[#F4F5F7]">
        {row.topicTitle}
      </span>
      <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-500">
        {row.timestampRange}
      </span>
    </div>
  );
}

function RecallRow({ row }: { row: DecisionLedgerRow }) {
  const { t } = useLang();
  const feel = row.myMemoryFeel;
  return (
    <li className="rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <RowHead row={row} />
      <dl className="mt-2 space-y-1.5 text-xs">
        <div className="flex items-center gap-2">
          <dt className="w-[72px] shrink-0 text-zinc-500">{t("ledger.colMemory")}</dt>
          <dd
            className={`flex min-w-0 items-center gap-1.5 ${
              feel === "unset" ? "text-zinc-600" : "text-sky-100"
            }`}
          >
            <FeelGlyph feel={feel} />
            <span className="truncate">
              {feel === "unset" ? t("ledger.memoryUnset") : t(TOPIC_FEEL_KEY[feel])}
            </span>
          </dd>
        </div>
        {row.myPinSummary.pinnedCount > 0 ? (
          <div className="flex items-center gap-2">
            <dt className="w-[72px] shrink-0 text-zinc-500" aria-hidden="true" />
            <dd className="text-zinc-400">
              {t("ledger.marks", { n: row.myPinSummary.pinnedCount })}
            </dd>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <dt className="w-[72px] shrink-0 text-zinc-600">{t("ledger.colOpen")}</dt>
          <dd aria-hidden="true" className="flex flex-1 gap-1">
            <span className="h-1.5 w-full max-w-[96px] rounded-full bg-white/[0.05]" />
          </dd>
        </div>
      </dl>
    </li>
  );
}

function CompareRow({
  row,
  active,
  onClick,
}: {
  row: DecisionLedgerRow;
  active: boolean;
  onClick?: (row: DecisionLedgerRow) => void;
}) {
  const { t } = useLang();
  const feel = row.myMemoryFeel;
  const open = row.openConditions;
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <RowHead row={row} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <LedgerStatusChip status={row.ledgerStatus} />
        {row.assumptionGap === "divergent-plan" ? (
          <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-orange-400/30 bg-orange-500/[0.08] px-2 py-0.5 text-[11px] font-medium text-orange-200">
            {t("ledger.assumptionDivergent")}
          </span>
        ) : null}
      </div>
      <dl className="mt-2 space-y-1.5 text-xs leading-5">
        {row.recordedAs ? (
          <div className="space-y-0.5">
            <dt className="text-zinc-500">{t("ledger.colRecorded")}</dt>
            <dd className="line-clamp-2 min-w-0 text-zinc-400">{row.recordedAs}</dd>
          </div>
        ) : null}
        <div className="space-y-0.5">
          <dt className="text-zinc-500">{t("ledger.colMemory")}</dt>
          <dd className="flex min-w-0 items-center gap-1.5 text-sky-100">
            <FeelGlyph feel={feel} />
            <span className="truncate">
              {feel === "unset" ? t("ledger.memoryUnset") : t(TOPIC_FEEL_KEY[feel])}
            </span>
          </dd>
        </div>
        <div className="space-y-0.5">
          <dt className="text-zinc-500">{t("ledger.colOpen")}</dt>
          <dd className="min-w-0">
            {open.length === 0 ? (
              <span className="text-zinc-500">{t("ledger.noOpen")}</span>
            ) : (
              <>
                <span className="font-medium text-orange-200">
                  {t("ledger.openCount", { n: open.length })}
                </span>
                <ul className="mt-0.5 space-y-0.5">
                  {open.slice(0, 2).map((c) => (
                    <li key={c.id} className="flex gap-1.5 text-zinc-300">
                      <span
                        aria-hidden="true"
                        className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-orange-400"
                      />
                      <span className="line-clamp-2">{c.label}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </dd>
        </div>
      </dl>
    </>
  );

  const shell = `block w-full rounded-[12px] border px-3 py-2.5 text-left transition-colors ${
    active
      ? "border-orange-400/50 bg-orange-500/[0.07]"
      : "border-white/[0.06] bg-white/[0.02]"
  }`;

  return (
    <li>
      {onClick ? (
        <button
          type="button"
          onClick={() => onClick(row)}
          aria-current={active ? "true" : undefined}
          aria-label={`${t("ledger.jump")}: ${row.order}. ${row.topicTitle}`}
          className={`mm-focus ${shell} hover:border-white/20`}
        >
          {body}
        </button>
      ) : (
        <div className={shell}>{body}</div>
      )}
    </li>
  );
}

/* Illustrative rows for the home page (no real data). */
function PreviewRows() {
  const { t } = useLang();
  return (
    <div className="space-y-2">
      <div className="rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-xs leading-5">
        <p className="text-[13px] font-medium text-[#F4F5F7]">{t("ba.afterTopic")}</p>
        <p className="mt-1 text-zinc-400">{t("ba.afterRecorded")}</p>
        <p className="mt-1.5 font-medium text-orange-200">{t("ba.afterOpen")}</p>
        <ul className="mt-0.5 space-y-0.5 text-zinc-300">
          {(["ba.afterOpen1", "ba.afterOpen2"] as const).map((k) => (
            <li key={k} className="flex gap-1.5">
              <span
                aria-hidden="true"
                className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-orange-400"
              />
              {t(k)}
            </li>
          ))}
        </ul>
        <p className="mt-1.5 flex items-center gap-1.5 text-sky-200">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-400" />
          {t("ba.afterMemory")}
        </p>
      </div>
    </div>
  );
}
