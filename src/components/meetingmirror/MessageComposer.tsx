"use client";

import { useMemo, useRef, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  buildRoleFollowUpDraft,
  getDefaultFollowUpAudience,
  type FollowUpAudience,
  type FollowUpChannel,
  type FollowUpTone,
} from "@/lib/ledger";
import { RotateCcwIcon } from "./icons";
import { CopyButton, Segmented } from "./primitives";
import { MIN_REASON, writeClipboard } from "./lib";

/*
 * Message composer — a live draft that rewrites itself whenever the
 * patches, audience, tone or channel change. Edits stick per setting.
 */
export function MessageComposer() {
  const { t, lang } = useLang();
  const {
    decisionLedger,
    meetingBrief,
    focusProfile,
    selectedCounterfactuals,
    followUpDraftOverrides,
    setFollowUpDraftOverride,
    recordRepairCopy,
  } = useMeetingMirror();

  const [audience, setAudience] = useState<FollowUpAudience>(() => getDefaultFollowUpAudience(focusProfile.roleType));
  const [tone, setTone] = useState<FollowUpTone>("gentle");
  const [channel, setChannel] = useState<FollowUpChannel>("slack");
  const [includeReason, setIncludeReason] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canIncludeReason = decisionLedger.some(
    (r) => r.ledgerStatus === "contested" && r.myCounterReason.trim().length >= MIN_REASON,
  );
  const withReason = canIncludeReason && includeReason;
  const cfSignature = Object.entries(selectedCounterfactuals)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join(",");
  const key = `${audience}:${tone}:${channel}:${withReason ? 1 : 0}:${cfSignature}`;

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
        selectedCounterfactuals,
        lang,
      }),
    [decisionLedger, meetingBrief, focusProfile, audience, tone, channel, withReason, selectedCounterfactuals, lang],
  );

  const override = followUpDraftOverrides[key] ?? "";
  const edited = override.trim().length > 0 && override !== draft;
  const text = override.trim().length > 0 ? override : draft;

  async function copy() {
    if (!(await writeClipboard(text))) return;
    recordRepairCopy("followup", `${audience}:${tone}:${channel}`);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="mm-card flex flex-col" aria-labelledby="composer-title">
      <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line px-4">
        <h2 id="composer-title" className="text-[15px] font-semibold text-ink">
          {t("composer.title")}
        </h2>
        {edited ? (
          <button
            type="button"
            onClick={() => setFollowUpDraftOverride(key, "")}
            className="inline-flex items-center gap-1 text-[13px] text-graphite hover:text-ink"
          >
            <RotateCcwIcon className="h-3.5 w-3.5" />
            {t("composer.reset")}
          </button>
        ) : null}
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <Segmented<FollowUpAudience>
            size="sm"
            label={t("composer.audience")}
            value={audience}
            onChange={setAudience}
            options={[
              { value: "team-channel", label: t("composer.team") },
              { value: "lead-1on1", label: t("composer.lead") },
              { value: "owner-peer", label: t("composer.owner") },
            ]}
          />
          <Segmented<FollowUpTone>
            size="sm"
            label={t("composer.tone")}
            value={tone}
            onChange={setTone}
            options={[
              { value: "gentle", label: t("composer.gentle") },
              { value: "clear", label: t("composer.clear") },
            ]}
          />
          <Segmented<FollowUpChannel>
            size="sm"
            label={t("composer.channel")}
            value={channel}
            onChange={setChannel}
            options={[
              { value: "slack", label: t("composer.slack") },
              { value: "email", label: t("composer.email") },
              { value: "spoken", label: t("composer.spoken") },
            ]}
          />
        </div>
        <textarea
          value={text}
          onChange={(e) => setFollowUpDraftOverride(key, e.target.value)}
          aria-label={t("composer.title")}
          rows={10}
          className="mm-field score-scroll min-h-[240px] resize-y !text-[14px] leading-6"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {canIncludeReason ? (
            <label className="inline-flex items-center gap-2 text-[13px] text-ink-2">
              <input
                type="checkbox"
                checked={includeReason}
                onChange={(e) => setIncludeReason(e.target.checked)}
                className="h-4 w-4 accent-[var(--ink)]"
              />
              {t("composer.withReason")}
            </label>
          ) : (
            <span />
          )}
          <CopyButton label={t("composer.copy")} copiedLabel={t("common.copied")} copied={copied} onClick={() => void copy()} />
        </div>
      </div>
    </section>
  );
}
