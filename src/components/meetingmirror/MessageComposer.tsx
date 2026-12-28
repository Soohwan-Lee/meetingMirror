"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  buildLockedSpeakerAliasMap,
  buildRoleFollowUpClauses,
  getDefaultFollowUpAudience,
  maskLockedSpeakerNamesInText,
  type FollowUpAudience,
  type FollowUpChannel,
  type FollowUpClauseItem,
  type FollowUpTone,
} from "@/lib/ledger";
import { ChevronDownIcon } from "./icons";
import { CopyButton, RoleTag, Segmented } from "./primitives";
import { anchorHandlers, fnv32Hex, isSameName, lit, MIN_REASON, writeClipboard, type ProvAnchorProps } from "./lib";

/*
 * The message to the team, on a dark card beside the notes. One numbered
 * clause per line written in; pointing at a clause lights its line on the
 * sheet, and vice versa. "Edit" detaches to plain text (keyed to the exact
 * draft, so any upstream change invalidates a stale override); "Back to
 * clauses" restores the linked draft. One white button copies it, and a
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
    facilitatorUnlocked,
    groupFramingMode,
    groupFramingExplicit,
    recheckProbes,
    recheckStaleByRow,
    exportRecheckPacketCode,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  const participantLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const namesLocked = participantLocked || (groupFramingExplicit && groupFramingMode === "anon");
  // The code carries only answers given to the current wording.
  const hasRecheckAnswers = Object.keys(recheckProbes).some((id) => !recheckStaleByRow[id]);
  const me = focusProfile.name || focusPerson;
  const allSpeakers = useMemo(() => {
    const seen: string[] = [];
    for (const tr of parsedTranscript.turns) {
      if (tr.speaker && !seen.some((n) => isSameName(n, tr.speaker))) seen.push(tr.speaker);
    }
    for (const a of attendeeProfiles) {
      if (a.name && !seen.some((n) => isSameName(n, a.name))) seen.push(a.name);
    }
    if (me && !seen.some((n) => isSameName(n, me))) seen.push(me);
    return seen;
  }, [parsedTranscript.turns, attendeeProfiles, me]);
  const aliasMap = useMemo(() => buildLockedSpeakerAliasMap(allSpeakers, lang), [allSpeakers, lang]);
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
  const out = useMemo(() => {
    if (!namesLocked) return rawOut;
    const mask = (s: string) => maskLockedSpeakerNamesInText(s, allSpeakers, lang, aliasMap);
    return {
      ...rawOut,
      opener: mask(rawOut.opener),
      closer: mask(rawOut.closer),
      plainText: mask(rawOut.plainText),
      clauses: rawOut.clauses.map((cl) => ({
        ...cl,
        text: mask(cl.text),
        sideCheckText: cl.sideCheckText ? mask(cl.sideCheckText) : cl.sideCheckText,
      })),
    };
  }, [rawOut, namesLocked, allSpeakers, lang, aliasMap]);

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
    setCopiedText(text);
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
      variant="light"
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
      data-surface="klein"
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
          {generalMode ? mobileExtra : null}
          {copyButton}
        </div>
        {generalMode ? (
          <p className="mm-msgr-note mm-msgr-after" aria-live="polite">
            {copiedText === text ? t("composer.gCopied") : t("composer.gNoAutoSend")}
          </p>
        ) : null}
        {generalMode && out.hasSelectedPatches ? (
          <div className="mm-msgr-code">
            <button
              type="button"
              className="mm-textlink"
              disabled={!hasRecheckAnswers}
              onClick={() => void copyCode()}
            >
              <span aria-live="polite">{codeCopied ? t("common.copied") : t("intent.copyCode")}</span>
            </button>
            <p className="mm-msgr-note">
              {hasRecheckAnswers ? t("composer.codeHelp") : t("composer.codeNeedAnswer")}
            </p>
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
  anchor,
  onAnchor,
}: { clause: FollowUpClauseItem; index: number; showRow: boolean } & ProvAnchorProps) {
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
        {clause.sideCheckText ? <span className="mm-clause-side">{clause.sideCheckText}</span> : null}
      </span>
      <span className="mm-clause-prov" aria-hidden="true">
        {showRow ? <span className="mm-clause-row">{t("composer.fromRow", { n: clause.rowOrder })}</span> : null}
        {ts ? <span className="mm-clause-ts">{ts}</span> : null}
      </span>
    </li>
  );
}
