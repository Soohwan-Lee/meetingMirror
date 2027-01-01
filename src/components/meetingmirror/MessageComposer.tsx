"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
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
import { ChevronDownIcon } from "./icons";
import { CopyButton, RoleTag, Segmented } from "./primitives";
import { anchorHandlers, fnv32Hex, lit, MIN_REASON, writeClipboard, type ProvAnchorProps } from "./lib";
import { useSpeakerMask } from "./SummaryDocument";

/*
 * The message to the team, on a neutral card beside the notes. One numbered
 * clause per line written in; pointing at a clause lights its line on the
 * sheet, and vice versa. "Edit" detaches to plain text (keyed to the exact
 * draft, so any upstream change invalidates a stale override); "Back to
 * clauses" restores the linked draft. The one brand-coloured button copies it, and a
 * short code lets teammates answer the revised lines on their own.
 */
export function MessageComposer({
  anchor,
  onAnchor,
  mobileExtra,
}: {
  /** Second action in the phone action bar (copying the added lines). */
  mobileExtra?: ReactNode;
} & ProvAnchorProps) {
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
    recheckProbes,
    recheckStaleByRow,
    exportRecheckPacketCode,
    attachedQuestions,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  const { namesLocked, mask, aliasMap } = useSpeakerMask();
  // The code carries only answers given to the current wording.
  const hasRecheckAnswers = Object.keys(recheckProbes).some((id) => !recheckStaleByRow[id]);
  const me = focusProfile.name || focusPerson;
  const displayMe = namesLocked
    ? aliasMap[me.trim().toLowerCase()] ?? t("quote.speakerHidden", { n: 1 })
    : me;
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
  // The exact text last copied, so the closing line lasts only while it is unchanged.
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const codeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const rawOut = useMemo(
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
  // Questions attached to a line on /mirror go out in the message too, in their own words.
  const withQuestions = useMemo(() => {
    const asked: FollowUpClauseItem[] = !generalMode
      ? []
      : decisionLedger.flatMap((row) => {
          const text = attachedQuestions[row.id]?.trim();
          if (!text) return [];
          return [
            { id: `ask-${row.id}`, rowId: row.id, rowOrder: row.order, conditionId: null, cfId: null, text, timestamps: [], turnIds: [], tone: "open" as const },
          ];
        });
    if (asked.length === 0) return rawOut;
    const list = asked.map((a) => `- ${a.text}`).join("\n");
    if (!rawOut.hasSelectedPatches) {
      const opener = t("composer.askOpener", { title: meetingBrief.title });
      return { ...rawOut, opener, closer: "", clauses: asked, plainText: `${opener}\n\n${list}`, hasSelectedPatches: true };
    }
    const at = rawOut.closer ? rawOut.plainText.lastIndexOf(rawOut.closer) : -1;
    const plainText =
      at < 0
        ? `${rawOut.plainText}\n${list}`
        : `${rawOut.plainText.slice(0, at).trimEnd()}\n${list}\n\n${rawOut.plainText.slice(at)}`;
    return { ...rawOut, clauses: [...rawOut.clauses, ...asked], plainText };
  }, [generalMode, decisionLedger, attachedQuestions, rawOut, meetingBrief.title, t]);
  const out = useMemo(() => {
    if (!namesLocked) return withQuestions;
    return {
      ...withQuestions,
      opener: mask(withQuestions.opener),
      closer: mask(withQuestions.closer),
      plainText: mask(withQuestions.plainText),
      clauses: withQuestions.clauses.map((cl) => ({
        ...cl,
        text: mask(cl.text),
        sideCheckText: cl.sideCheckText ? mask(cl.sideCheckText) : cl.sideCheckText,
      })),
    };
  }, [withQuestions, namesLocked, mask]);

  const key = `${lang}:${audience}:${tone}:${channel}:${withReason ? 1 : 0}:${neutral ? 1 : 0}:${cfSignature}:${rwSignature}:${fnv32Hex(out.plainText)}`;
  const hasOverride = Object.prototype.hasOwnProperty.call(followUpDraftOverrides, key);
  const editing = editKey === key || hasOverride;
  const rawEditText = hasOverride ? followUpDraftOverrides[key] : out.plainText;
  const editText = namesLocked ? mask(rawEditText) : rawEditText;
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
    const outbound = namesLocked ? mask(text) : text;
    if (!(await writeClipboard(outbound))) return;
    recordRepairCopy("followup", `${audience}:${tone}:${channel}`);
    setCopiedText(outbound);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  async function copyCode() {
    if (!(await writeClipboard(exportRecheckPacketCode()))) return;
    setCodeCopied(true);
    if (codeTimer.current) clearTimeout(codeTimer.current);
    codeTimer.current = setTimeout(() => setCodeCopied(false), 1800);
  }

  const showClauses = out.clauses.length > 0;

  const copyButton = (
    <CopyButton
      variant="primary"
      size="lg"
      className="mm-msgr-copy"
      label={generalMode ? t("composer.copyMessage") : t("composer.copy")}
      copiedLabel={t("common.copied")}
      copied={copied}
      onClick={() => void copy()}
    />
  );

  return (
    <section
      className="mm-msgr"
      aria-labelledby="composer-title"
      data-general={generalMode ? "true" : undefined}
    >
      <header className="mm-msgr-head">
        {generalMode ? (
          <div className="mm-msgr-heading">
            <h2 id="composer-title" className="mm-msgr-title">
              {t("composer.gTitle")}
            </h2>
            <p className="mm-msgr-note">{t("composer.gSub")}</p>
          </div>
        ) : (
          <h2 id="composer-title" className="mm-msgr-title">
            {t("composer.title")}
          </h2>
        )}
        <Segmented<FollowUpChannel>
          size="sm"
          className="mm-msgr-channel"
          label={t("composer.channel")}
          value={channel}
          onChange={setChannel}
          options={[
            { value: "slack", label: t("composer.slack") },
            { value: "email", label: t("composer.email") },
            { value: "spoken", label: t("composer.spoken") },
          ]}
        />
      </header>

      {!generalMode ? (
        <p className="mm-msgr-author">
          <span className="font-bold">{displayMe}</span>
          {!namesLocked ? <RoleTag tag={focusProfile.roleTag} /> : null}
          <span className="mm-msgr-note">{t("done.now")}</span>
        </p>
      ) : null}

      {editing ? (
        <div className="mm-msgr-edit">
          <span className="mm-msgr-note">{t("composer.editing")}</span>
          <textarea
            value={editText}
            onChange={(e) => {
              setEditKey(key);
              setFollowUpDraftOverride(key, e.target.value);
            }}
            aria-label={t("composer.title")}
            rows={10}
            className="mm-msgr-field score-scroll"
          />
        </div>
      ) : (
        <div className="mm-msgr-body">
          {out.opener ? <p className="whitespace-pre-line">{out.opener}</p> : null}
          {showClauses ? (
            <ol className="mm-clauses" aria-label={t("composer.clausesAria")}>
              {out.clauses.map((cl, i) => (
                <Clause
                  key={cl.id}
                  clause={cl}
                  index={i + 1}
                  showRow={!generalMode}
                  showSideCheck={!generalMode}
                  anchor={anchor}
                  onAnchor={onAnchor}
                />
              ))}
            </ol>
          ) : null}
          {!out.hasSelectedPatches ? (
            <p className="mm-msgr-note">{generalMode ? t("composer.gEmpty") : t("composer.emptyClauses")}</p>
          ) : null}
          {out.closer ? <p className="whitespace-pre-line">{out.closer}</p> : null}
        </div>
      )}
      {showClauses && !editing && !generalMode ? <p className="mm-msgr-note">{t("composer.hoverHint")}</p> : null}

      <div className="mm-msgr-tools">
        <button type="button" className="mm-textlink" onClick={editing ? restore : startEdit}>
          {editing ? t("composer.restore") : t("composer.edit")}
        </button>
        <details className="mm-msgr-more" open={generalMode ? undefined : true}>
          <summary>
            {t("composer.options")}
            <ChevronDownIcon className="mm-msgr-chev h-4 w-4" />
          </summary>
          <div className="mm-msgr-controls">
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
        </details>
      </div>

      <footer className="mm-msgr-foot">
        {generalMode ? (
          <label className="mm-check">
            <input type="checkbox" className="mm-check-switch" checked={neutralFrame} onChange={(e) => setNeutralFrame(e.target.checked)} />
            <span>{t("composer.neutral")}</span>
          </label>
        ) : null}
        {canIncludeReason ? (
          <label className="mm-check">
            <input type="checkbox" checked={includeReason} onChange={(e) => setIncludeReason(e.target.checked)} />
            <span>{t("composer.withReason")}</span>
          </label>
        ) : null}
        <div className="mm-msgr-send">
          {!generalMode ? mobileExtra : null}
          {copyButton}
        </div>
        {generalMode ? (
          <p className="mm-msgr-note mm-msgr-after" aria-live="polite">
            {copiedText !== text
              ? t("composer.gNoAutoSend")
              : t("doc.copied")}
          </p>
        ) : null}
        {generalMode && out.hasSelectedPatches && hasRecheckAnswers ? (
          <div className="mm-msgr-code">
            <button
              type="button"
              className="mm-textlink"
              onClick={() => void copyCode()}
            >
              <span aria-live="polite">{codeCopied ? t("common.copied") : t("intent.copyCode")}</span>
            </button>
            <p className="mm-msgr-note">{t("composer.codeHelp")}</p>
          </div>
        ) : null}
      </footer>
    </section>
  );
}

function Clause({
  clause,
  index,
  showRow,
  showSideCheck,
  anchor,
  onAnchor,
}: { clause: FollowUpClauseItem; index: number; showRow: boolean; showSideCheck: boolean } & ProvAnchorProps) {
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
      <span className="mm-clause-num" aria-hidden="true">
        {index}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block">{clause.text}</span>
        {showSideCheck && clause.sideCheckText ? <span className="mm-clause-side">{clause.sideCheckText}</span> : null}
      </span>
      <span className="mm-clause-prov" aria-hidden="true">
        {showRow ? <span className="mm-clause-row">{t("composer.fromRow", { n: clause.rowOrder })}</span> : null}
        {ts ? <span className="mm-clause-ts">{ts}</span> : null}
      </span>
    </li>
  );
}
