"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import {
  buildMinutesPatch,
  buildRoleFollowUpDraft,
  formatDecisionLedgerMarkdown,
  getDefaultFollowUpAudience,
  type DecisionLedgerRow,
  type DecisionResolutionRecord,
  type DecisionResolutionStatus,
  type FollowUpAudience,
  type FollowUpChannel,
  type FollowUpTone,
} from "@/lib/ledger";
import { FeelGlyph, LedgerStatusChip, TOPIC_FEEL_KEY } from "./DecisionLedgerRail";
import {
  CheckIcon,
  CopyIcon,
  FollowUpIcon,
  LedgerIcon,
  LockIcon,
  PatchIcon,
  RotateCcwIcon,
  ResolutionStatusIcon,
} from "./icons";

type KitTab = "ledger" | "patch" | "message";
type CopyKind = "ledger" | "patch" | "followup";

const TABS: { key: KitTab; labelKey: MessageKey }[] = [
  { key: "ledger", labelKey: "kit.tabLedger" },
  { key: "patch", labelKey: "kit.tabPatch" },
  { key: "message", labelKey: "kit.tabMessage" },
];

const STATUS_ORDER: DecisionResolutionStatus[] = ["needs-check", "sent", "resolved"];
const STATUS_KEY: Record<DecisionResolutionStatus, MessageKey> = {
  "needs-check": "kit.status.needsCheck",
  sent: "kit.status.sent",
  resolved: "kit.status.resolved",
};

const AUDIENCE_KEY: Record<FollowUpAudience, MessageKey> = {
  "team-channel": "kit.audience.team",
  "lead-1on1": "kit.audience.lead",
  "owner-peer": "kit.audience.owner",
};
const TONE_KEY: Record<FollowUpTone, MessageKey> = {
  gentle: "kit.tone.gentle",
  clear: "kit.tone.clear",
};
const CHANNEL_KEY: Record<FollowUpChannel, MessageKey> = {
  slack: "kit.channel.chat",
  email: "kit.channel.email",
  spoken: "kit.channel.inPerson",
};

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Panel                                                                */
/* ------------------------------------------------------------------ */

export function RepairKitPanel() {
  const { t } = useLang();
  const [tab, setTab] = useState<KitTab>("ledger");
  const [copied, setCopied] = useState<CopyKind | null>(null);
  const [copyFailed, setCopyFailed] = useState<CopyKind | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { recordRepairCopy } = useMeetingMirror();

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  async function copy(kind: CopyKind, text: string, meta?: string) {
    const ok = await writeClipboard(text);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (ok) {
      recordRepairCopy(kind, meta);
      setCopyFailed(null);
      setCopied(kind);
      timerRef.current = setTimeout(() => setCopied(null), 2000);
    } else {
      setCopied(null);
      setCopyFailed(kind);
    }
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    setTab(TABS[next].key);
    tabRefs.current[next]?.focus();
  }

  const icons: Record<KitTab, typeof LedgerIcon> = {
    ledger: LedgerIcon,
    patch: PatchIcon,
    message: FollowUpIcon,
  };

  return (
    <section aria-labelledby="mm-kit-title" className="mm-card overflow-hidden">
      <header className="space-y-1 border-b border-white/[0.06] px-5 pb-4 pt-5 sm:px-6">
        <h2 id="mm-kit-title" className="text-lg font-semibold text-[#F4F5F7]">
          {t("kit.r3.title")}
        </h2>
        <p className="mm-help">{t("kit.r3.purpose")}</p>
      </header>

      <div
        role="tablist"
        aria-label={t("kit.r3.title")}
        className="flex gap-1 overflow-x-auto border-b border-white/[0.06] px-3 sm:px-4"
      >
        {TABS.map((item, idx) => {
          const active = tab === item.key;
          const Icon = icons[item.key];
          return (
            <button
              key={item.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`mm-kit-tab-${item.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`mm-kit-panel-${item.key}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(item.key)}
              onKeyDown={(e) => onTabKey(e, idx)}
              className={`mm-focus inline-flex min-h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm transition-colors ${
                active
                  ? "border-[#F97316] font-semibold text-[#F4F5F7]"
                  : "border-transparent text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t(item.labelKey)}
            </button>
          );
        })}
      </div>

      <div
        id={`mm-kit-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`mm-kit-tab-${tab}`}
        tabIndex={0}
        className="mm-focus p-5 sm:p-6"
      >
        {tab === "ledger" ? (
          <LedgerTab
            copied={copied === "ledger"}
            failed={copyFailed === "ledger"}
            onCopy={(text) => void copy("ledger", text)}
          />
        ) : tab === "patch" ? (
          <PatchTab
            copied={copied === "patch"}
            failed={copyFailed === "patch"}
            onCopy={(text) => void copy("patch", text)}
          />
        ) : (
          <MessageTab
            copied={copied === "followup"}
            failed={copyFailed === "followup"}
            onCopy={(text, meta) => void copy("followup", text, meta)}
          />
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */

function CopyButton({
  label,
  copied,
  onClick,
  disabled = false,
}: {
  label: string;
  copied: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { t } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mm-cta mm-focus !min-h-10 !px-4 !text-[13px] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
      <span aria-live="polite">{copied ? t("kit.copied") : label}</span>
    </button>
  );
}

function CopyFailedNote({ show }: { show: boolean }) {
  const { t } = useLang();
  if (!show) return null;
  return (
    <p role="status" className="text-[13px] text-amber-200">
      {t("kit.r3.copyFailed")}
    </p>
  );
}

function useRowResolution(row: DecisionLedgerRow): DecisionResolutionRecord {
  const { decisionResolutions } = useMeetingMirror();
  return decisionResolutions[row.id] ?? row.resolution;
}

/* ------------------------------------------------------------------ */
/* ① Ledger                                                             */
/* ------------------------------------------------------------------ */

function LedgerTab({
  copied,
  failed,
  onCopy,
}: {
  copied: boolean;
  failed: boolean;
  onCopy: (text: string) => void;
}) {
  const { lang, t } = useLang();
  const { decisionLedger, meetingBrief, focusPerson, decisionResolutions } = useMeetingMirror();

  const rows = useMemo(
    () =>
      decisionLedger.map((row) => ({
        ...row,
        resolution: decisionResolutions[row.id] ?? row.resolution,
      })),
    [decisionLedger, decisionResolutions],
  );

  if (rows.length === 0) return <p className="mm-help">{t("kit.r3.noRows")}</p>;

  function handleCopy() {
    onCopy(
      formatDecisionLedgerMarkdown({ rows, brief: meetingBrief, focusPerson, lang }),
    );
  }

  return (
    <div className="space-y-4">
      {/* Wide: real table */}
      <div className="hidden overflow-x-auto rounded-[12px] border border-white/[0.06] lg:block">
        <table className="w-full border-collapse text-left text-[13px] leading-6">
          <caption className="sr-only">{t("kit.tabLedger")}</caption>
          <thead className="bg-white/[0.03] text-xs text-zinc-400">
            <tr>
              <th scope="col" className="w-[18%] px-4 py-2.5 font-medium">{t("kit.r3.colTopic")}</th>
              <th scope="col" className="w-[20%] px-4 py-2.5 font-medium">{t("kit.r3.colRecorded")}</th>
              <th scope="col" className="w-[16%] px-4 py-2.5 font-medium">{t("kit.r3.colMemory")}</th>
              <th scope="col" className="w-[26%] px-4 py-2.5 font-medium">{t("kit.r3.colOpen")}</th>
              <th scope="col" className="w-[20%] px-4 py-2.5 font-medium">{t("kit.r3.colStatus")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((row) => (
              <tr key={row.id} className="align-top">
                <th scope="row" className="px-4 py-3 font-normal">
                  <TopicCell row={row} />
                </th>
                <td className="px-4 py-3 text-zinc-400">
                  {row.recordedAs || t("kit.r3.recordedPending")}
                </td>
                <td className="px-4 py-3">
                  <MemoryCell row={row} />
                </td>
                <td className="px-4 py-3">
                  <OpenCell row={row} />
                </td>
                <td className="px-4 py-3">
                  <StatusControl row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Narrow: stacked cards */}
      <ol className="space-y-3 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="space-y-3 rounded-[12px] border border-white/[0.06] p-4">
            <TopicCell row={row} />
            <dl className="space-y-2.5 text-[13px] leading-6">
              <div>
                <dt className="text-xs text-zinc-500">{t("kit.r3.colRecorded")}</dt>
                <dd className="text-zinc-400">{row.recordedAs || t("kit.r3.recordedPending")}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">{t("kit.r3.colMemory")}</dt>
                <dd>
                  <MemoryCell row={row} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">{t("kit.r3.colOpen")}</dt>
                <dd>
                  <OpenCell row={row} />
                </dd>
              </div>
            </dl>
            <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
              <p className="text-xs text-zinc-500">{t("kit.r3.colStatus")}</p>
              <StatusControl row={row} />
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <CopyButton label={t("kit.r3.copyTableFull")} copied={copied} onClick={handleCopy} />
        <CopyFailedNote show={failed} />
      </div>
    </div>
  );
}

function TopicCell({ row }: { row: DecisionLedgerRow }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-baseline gap-2">
        <span className="text-xs font-semibold tabular-nums text-zinc-500">{row.order}</span>
        <span className="font-medium text-[#F4F5F7]">{row.topicTitle}</span>
      </p>
      <p className="font-mono text-xs tabular-nums text-zinc-500">{row.timestampRange}</p>
      <LedgerStatusChip status={row.ledgerStatus} />
    </div>
  );
}

function MemoryCell({ row }: { row: DecisionLedgerRow }) {
  const { t } = useLang();
  const feel = row.myMemoryFeel;
  return (
    <span className="inline-flex items-center gap-1.5 text-sky-100">
      <FeelGlyph feel={feel} />
      {feel === "unset" ? t("ledger.memoryUnset") : t(TOPIC_FEEL_KEY[feel])}
    </span>
  );
}

function OpenCell({ row }: { row: DecisionLedgerRow }) {
  const { t } = useLang();
  const router = useRouter();
  const { setActiveMomentId } = useMeetingMirror();
  if (row.openConditions.length === 0) {
    return <span className="text-zinc-500">{t("ledger.noOpen")}</span>;
  }
  function jump() {
    if (row.linkedMomentId) setActiveMomentId(row.linkedMomentId);
    router.push("/mirror");
  }
  return (
    <ul className="space-y-2">
      {row.openConditions.map((c) => (
        <li key={c.id} className="space-y-1">
          <p className="flex gap-2 text-zinc-200">
            <span aria-hidden="true" className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
            {c.label}
          </p>
          {c.timestamps.length > 0 ? (
            <div className="flex flex-wrap gap-1 pl-3.5">
              {c.timestamps.slice(0, 3).map((ts) => (
                <button
                  key={ts}
                  type="button"
                  onClick={jump}
                  aria-label={t("kit.r3.jumpEvidence", { time: ts })}
                  className="mm-ts-chip"
                >
                  {ts}
                </button>
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function StatusControl({ row }: { row: DecisionLedgerRow }) {
  const { t } = useLang();
  const { setDecisionResolution } = useMeetingMirror();
  const resolution = useRowResolution(row);
  const groupLabel = t("kit.r3.statusGroup", { topic: row.topicTitle });

  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={groupLabel} className="flex flex-wrap gap-1.5">
        {STATUS_ORDER.map((status) => {
          const active = resolution.status === status;
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setDecisionResolution(row.id, { status })}
              data-status={active ? status : undefined}
              className={`mm-status-pill mm-focus !gap-1 before:!hidden ${
                active ? "" : "!border-white/[0.08] !text-zinc-500 hover:!text-zinc-300"
              }`}
            >
              <ResolutionStatusIcon status={status} className="h-3.5 w-3.5" />
              {t(STATUS_KEY[status])}
            </button>
          );
        })}
      </div>
      {resolution.status === "resolved" ? (
        <input
          type="text"
          maxLength={120}
          value={resolution.note}
          onChange={(e) => setDecisionResolution(row.id, { note: e.target.value.slice(0, 120) })}
          placeholder={t("kit.status.notePlaceholder")}
          aria-label={`${t("kit.r3.noteLabel")}: ${row.topicTitle}`}
          className="mm-focus h-9 w-full rounded-[10px] border border-emerald-400/25 bg-[#0D1016] px-3 text-[13px] text-[#F4F5F7] placeholder:text-zinc-500 focus:border-emerald-400/60"
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ② Notes patch                                                        */
/* ------------------------------------------------------------------ */

function PatchTab({
  copied,
  failed,
  onCopy,
}: {
  copied: boolean;
  failed: boolean;
  onCopy: (text: string) => void;
}) {
  const { lang, t } = useLang();
  const { decisionLedger, decisionResolutions, meetingBrief } = useMeetingMirror();
  const [showText, setShowText] = useState(false);
  const patch = useMemo(
    () => buildMinutesPatch({ rows: decisionLedger, brief: meetingBrief, lang }),
    [decisionLedger, meetingBrief, lang],
  );
  const allResolved =
    decisionLedger.length > 0 &&
    decisionLedger.some(
      (r) => (decisionResolutions[r.id] ?? r.resolution).status === "resolved",
    );

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-sm leading-6 text-zinc-300">{t("kit.patchHint")}</p>
        <p className="flex items-center gap-1.5 text-[13px] text-emerald-200/80">
          <LockIcon className="h-3.5 w-3.5 shrink-0" />
          {t("kit.r3.patchSafety")}
        </p>
      </div>

      {patch.blocks.length === 0 ? (
        allResolved ? (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-[12px] border border-emerald-400/25 bg-emerald-500/[0.07] px-4 py-3 text-sm text-emerald-200"
          >
            <CheckIcon className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{t("kit.r3.patchAllResolved")}</span>
          </div>
        ) : (
          <p className="rounded-[12px] border border-dashed border-white/[0.08] px-4 py-3 text-sm text-zinc-500">
            {t("kit.r3.patchEmpty")}
          </p>
        )
      ) : (
        <ol className="space-y-3">
          {patch.blocks.map((block) => (
            <li key={block.rowId} className="space-y-1.5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                <span className="font-medium text-[#F4F5F7]">{block.topicTitle}</span>
                <span className="text-xs text-zinc-500">{block.statusLabel}</span>
              </p>
              <div className="mm-diff-block">
                <div className="mm-diff-base">
                  <span>
                    <span className="text-xs text-zinc-500">{t("kit.patchBase")} · </span>
                    {block.recordedAs}
                  </span>
                </div>
                {block.addedConditions.map((cond) => (
                  <div key={cond} className="mm-diff-add">
                    <span>
                      <span className="text-xs text-emerald-300/80">{t("kit.patchAdd")} · </span>
                      {cond}
                      <span className="text-xs text-zinc-500"> ({t("kit.patchOwner")})</span>
                    </span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <CopyButton
          label={t("kit.copyPatch")}
          copied={copied}
          disabled={patch.blocks.length === 0}
          onClick={() => onCopy(patch.markdownText)}
        />
        <button
          type="button"
          aria-expanded={showText}
          onClick={() => setShowText((v) => !v)}
          className="mm-focus rounded-[8px] py-1 text-[13px] font-medium text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline"
        >
          {t("kit.r3.patchPreview")}
        </button>
        <CopyFailedNote show={failed} />
      </div>
      {showText || failed ? (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-[12px] bg-[#0D1016] p-4 font-mono text-xs leading-5 text-zinc-300">
          {patch.markdownText}
        </pre>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ③ Follow-up message                                                  */
/* ------------------------------------------------------------------ */

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <div className="mm-seg flex-wrap" role="group" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
            className="mm-focus !text-[13px]"
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageTab({
  copied,
  failed,
  onCopy,
}: {
  copied: boolean;
  failed: boolean;
  onCopy: (text: string, meta: string) => void;
}) {
  const { lang, t } = useLang();
  const {
    decisionLedger,
    meetingBrief,
    focusProfile,
    followUpDraftOverrides,
    setFollowUpDraftOverride,
  } = useMeetingMirror();

  const [audience, setAudience] = useState<FollowUpAudience>(() =>
    getDefaultFollowUpAudience(focusProfile.roleType),
  );
  const [tone, setTone] = useState<FollowUpTone>("gentle");
  const [channel, setChannel] = useState<FollowUpChannel>("slack");
  const [includeReason, setIncludeReason] = useState(false);

  const canIncludeReason = decisionLedger.some(
    (r) => r.ledgerStatus === "contested" && r.myCounterReason.trim().length > 0,
  );
  const withReason = canIncludeReason && includeReason;
  const key = `${audience}:${tone}:${channel}:${withReason ? 1 : 0}`;

  const draft = useMemo(
    () =>
      buildRoleFollowUpDraft({
        rows: decisionLedger,
        brief: meetingBrief,
        focusProfile,
        audience,
        tone,
        channel,
        includeContestedReason: withReason,
        lang,
      }),
    [decisionLedger, meetingBrief, focusProfile, audience, tone, channel, withReason, lang],
  );

  const override = followUpDraftOverrides[key] ?? "";
  const edited = override.trim().length > 0 && override !== draft;
  const text = override.trim().length > 0 ? override : draft;
  const hasOpenRows = decisionLedger.some(
    (r) =>
      r.resolution.status !== "resolved" &&
      (r.openConditions.length > 0 || r.ledgerStatus !== "settled"),
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <Segmented
          label={t("kit.audience")}
          value={audience}
          onChange={setAudience}
          options={(Object.keys(AUDIENCE_KEY) as FollowUpAudience[]).map((v) => ({
            value: v,
            label: t(AUDIENCE_KEY[v]),
          }))}
        />
        <Segmented
          label={t("kit.tone")}
          value={tone}
          onChange={setTone}
          options={(Object.keys(TONE_KEY) as FollowUpTone[]).map((v) => ({
            value: v,
            label: t(TONE_KEY[v]),
          }))}
        />
        <Segmented
          label={t("kit.channel")}
          value={channel}
          onChange={setChannel}
          options={(Object.keys(CHANNEL_KEY) as FollowUpChannel[]).map((v) => ({
            value: v,
            label: t(CHANNEL_KEY[v]),
          }))}
        />
      </div>

      {canIncludeReason ? (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={includeReason}
            onChange={(e) => setIncludeReason(e.target.checked)}
            className="h-4 w-4 accent-sky-400"
          />
          {t("kit.includeReason")}
        </label>
      ) : null}

      {!hasOpenRows ? <p className="mm-help">{t("kit.noOpenRows")}</p> : null}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="mm-kit-message" className="text-xs font-medium text-zinc-500">
            {t("kit.r3.messageLabel")}
            {edited ? <span className="ml-2 text-sky-300">{t("kit.r3.edited")}</span> : null}
          </label>
          {edited ? (
            <button
              type="button"
              onClick={() => setFollowUpDraftOverride(key, "")}
              className="mm-focus inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[13px] text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              {t("kit.r3.reload")}
            </button>
          ) : null}
        </div>
        <textarea
          id="mm-kit-message"
          value={text}
          onChange={(e) => setFollowUpDraftOverride(key, e.target.value)}
          rows={7}
          className="mm-focus score-scroll w-full resize-y rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-4 text-sm leading-7 text-[#F4F5F7] focus:border-white/25"
        />
        <p className="mm-help">{t("kit.messageHint")}</p>
        <p className="flex items-center gap-1.5 text-[13px] text-emerald-200/80">
          <LockIcon className="h-3.5 w-3.5 shrink-0" />
          {t("kit.messageSafety")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <CopyButton
          label={t("kit.copyMessage")}
          copied={copied}
          disabled={!text.trim()}
          onClick={() => onCopy(text, `${audience}:${tone}:${channel}`)}
        />
        <CopyFailedNote show={failed} />
      </div>
    </div>
  );
}
