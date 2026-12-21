"use client";

import { useMemo, useRef, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  buildRoleFollowUpClauses,
  getDefaultFollowUpAudience,
  type FollowUpAudience,
  type FollowUpChannel,
  type FollowUpClauseItem,
  type FollowUpTone,
} from "@/lib/ledger";
import { EditPenIcon, RotateCcwIcon } from "./icons";
import { Avatar, Button, CopyButton, RoleTag, Segmented } from "./primitives";
import { anchorHandlers, fnv32Hex, lit, MIN_REASON, writeClipboard, type ProvAnchorProps } from "./lib";

/*
 * Step 4 — the follow-up message, drawn as a messenger card. One clause
 * per chosen repair, each pinned to its notes row and the remark it came
 * from; hovering a clause lights its emerald "+" line on the left, and
 * vice versa. "Edit" detaches to plain text (keyed to the exact draft, so
 * any upstream change invalidates a stale override); "Back to clauses"
 * restores the linked draft.
 */
export function MessageComposer({ anchor, onAnchor }: ProvAnchorProps) {
  const { t, lang } = useLang();
  const {
    decisionLedger,
    meetingBrief,
    focusProfile,
    focusPerson,
    attendeeProfiles,
    parsedTranscript,
    selectedCounterfactuals,
    followUpDraftOverrides,
    setFollowUpDraftOverride,
    recordRepairCopy,
    customMinutesRewrites,
    isResearchMode,
    studyCondition,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  // Direct minutes rewrites from /mirror flow into the message (never in study sessions).
  const rewrites = useMemo(
    () => (generalMode ? customMinutesRewrites : undefined),
    [generalMode, customMinutesRewrites],
  );

  const [audience, setAudience] = useState<FollowUpAudience>(() => getDefaultFollowUpAudience(focusProfile.roleType));
  const [tone, setTone] = useState<FollowUpTone>("gentle");
  const [channel, setChannel] = useState<FollowUpChannel>("slack");
  const [includeReason, setIncludeReason] = useState(false);
  // General mode sends the check as a neutral "notes check" by default (face-saving framing).
  const [neutralFrame, setNeutralFrame] = useState(generalMode);
  const neutral = generalMode && neutralFrame;
  const [editKey, setEditKey] = useState<string | null>(null);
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
  const rwSignature = fnv32Hex(
    Object.entries(rewrites ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n"),
  );

  const out = useMemo(
    () =>
      buildRoleFollowUpClauses({
        rows: decisionLedger,
        brief: meetingBrief,
        focusProfile,
        audience,
        tone,
        channel,
        includeContestedReason: withReason,
        neutralMirrorFrame: neutral,
        selectedCounterfactuals,
        customMinutesRewrites: rewrites,
        attendeeNames: attendeeProfiles.map((a) => a.name),
        parsedTranscript,
        lang,
      }),
    [
      decisionLedger,
      meetingBrief,
      focusProfile,
      audience,
      tone,
      channel,
      withReason,
      neutral,
      selectedCounterfactuals,
      rewrites,
      attendeeProfiles,
      parsedTranscript,
      lang,
    ],
  );

  const key = `${lang}:${audience}:${tone}:${channel}:${withReason ? 1 : 0}:${neutral ? 1 : 0}:${cfSignature}:${rwSignature}:${fnv32Hex(out.plainText)}`;
  const hasOverride = Object.prototype.hasOwnProperty.call(followUpDraftOverrides, key);
  const editing = editKey === key || hasOverride;
  const editText = hasOverride ? followUpDraftOverrides[key] : out.plainText;
  const text = editing ? editText : out.plainText;

  function startEdit() {
    setFollowUpDraftOverride(key, out.plainText);
    setEditKey(key);
  }

  function restore() {
    setFollowUpDraftOverride(key, null);
    setEditKey(null);
  }

  async function copy() {
    if (!(await writeClipboard(text))) return;
    recordRepairCopy("followup", `${audience}:${tone}:${channel}`);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  const me = focusProfile.name || focusPerson;
  const showClauses = out.clauses.length > 0;

  return (
    <section className="mm-shell" aria-labelledby="composer-title" data-editing={editing ? "true" : undefined}>
      <div className="mm-core mm-msgr">
        <header className="mm-msgr-head">
          <h2 id="composer-title" className="mm-msgr-channel">
            <span className="mm-msgr-hash" aria-hidden="true">
              #
            </span>
            <span className="truncate">{t("done.channel")}</span>
            <span className="sr-only">{t("composer.title")}</span>
          </h2>
        </header>

        <div className="mm-msgr-controls">
          <div className="mm-msgr-row">
            <div className="mm-msgr-control">
              <span className="mm-msgr-control-label">{t("composer.channel")}</span>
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
            <div className="mm-msgr-control">
              <span className="mm-msgr-control-label">{t("composer.tone")}</span>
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
            </div>
          </div>
          <div className="mm-msgr-row">
            <div className="mm-msgr-control">
              <span className="mm-msgr-control-label">{t("composer.audience")}</span>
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
            </div>
          </div>
          {generalMode ? (
            <label className="mm-check mm-msgr-neutral">
              <input type="checkbox" checked={neutralFrame} onChange={(e) => setNeutralFrame(e.target.checked)} />
              <span>{t("composer.neutral")}</span>
            </label>
          ) : null}
        </div>

        <div className="mm-msgr-post">
          <Avatar name={me} who="me" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="mm-msgr-author">
              <span className="font-semibold text-ink">{me}</span>
              <RoleTag tag={focusProfile.roleTag} />
              <span className="mm-t-ts">{t("done.now")}</span>
            </p>

            {editing ? (
              <div className="mm-msgr-edit">
                <span className="mm-msgr-editing">
                  <EditPenIcon className="h-3.5 w-3.5" />
                  {t("composer.editing")}
                </span>
                <textarea
                  value={editText}
                  onChange={(e) => {
                    setEditKey(key);
                    setFollowUpDraftOverride(key, e.target.value);
                  }}
                  aria-label={t("composer.title")}
                  rows={10}
                  className="mm-field score-scroll resize-y !text-[14px] leading-6"
                />
              </div>
            ) : (
              <div className="mm-msgr-body" key={key}>
                {out.opener ? <p className="whitespace-pre-line">{out.opener}</p> : null}
                {showClauses ? (
                  <ol className="mm-clauses" aria-label={t("composer.clausesAria")}>
                    {out.clauses.map((cl) => (
                      <Clause key={cl.id} clause={cl} anchor={anchor} onAnchor={onAnchor} />
                    ))}
                  </ol>
                ) : null}
                {!out.hasSelectedPatches ? <p className="mm-msgr-empty">{t("composer.emptyClauses")}</p> : null}
                {out.closer ? <p className="whitespace-pre-line">{out.closer}</p> : null}
              </div>
            )}
            {showClauses && !editing ? <p className="mm-msgr-hint">{t("composer.hoverHint")}</p> : null}
          </div>
        </div>

        <footer className="mm-msgr-foot">
          <div className="flex flex-wrap items-center gap-2">
            {canIncludeReason ? (
              <label className="mm-check">
                <input type="checkbox" checked={includeReason} onChange={(e) => setIncludeReason(e.target.checked)} />
                <span>{t("composer.withReason")}</span>
              </label>
            ) : null}
            {editing ? (
              <Button variant="quiet" size="sm" leading={<RotateCcwIcon className="h-3.5 w-3.5" />} onClick={restore}>
                {t("composer.restore")}
              </Button>
            ) : (
              <Button variant="secondary" size="sm" leading={<EditPenIcon className="h-3.5 w-3.5" />} onClick={startEdit}>
                {t("composer.edit")}
              </Button>
            )}
          </div>
          <CopyButton label={t("composer.copy")} copiedLabel={t("common.copied")} copied={copied} onClick={() => void copy()} />
        </footer>
      </div>
    </section>
  );
}

function Clause({ clause, anchor, onAnchor }: { clause: FollowUpClauseItem } & ProvAnchorProps) {
  const { t } = useLang();
  const on = Boolean(
    anchor && (clause.cfId ? anchor.cfId === clause.cfId : anchor.rowId === clause.rowId && !anchor.cfId),
  );
  const ts = clause.timestamps[0];
  return (
    <li
      className="mm-clause"
      data-tone={clause.tone}
      data-anchor={clause.cfId ? `cf:${clause.cfId}` : `row:${clause.rowId}`}
      data-lit={lit(on)}
      tabIndex={0}
      aria-label={`${t("composer.linkedTo", { n: clause.rowOrder })}: ${clause.text}`}
      {...anchorHandlers(onAnchor, { turnIds: clause.turnIds, rowId: clause.rowId, cfId: clause.cfId })}
    >
      <span className="mm-clause-mark" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block">{clause.text}</span>
        {clause.sideCheckText ? <span className="mt-0.5 block text-[13px] text-ink-3">{clause.sideCheckText}</span> : null}
      </span>
      <span className="mm-clause-prov" aria-hidden="true">
        <span className="mm-ts-chip">{t("composer.fromRow", { n: clause.rowOrder })}</span>
        {ts ? <span className="mm-ts-chip">{ts}</span> : null}
      </span>
    </li>
  );
}
