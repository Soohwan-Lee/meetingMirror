"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import {
  extractCitationTimestamps,
  isLowEffortRationale,
  stripCitationTokens,
  type MomentStance,
} from "@/lib/meetingmirror";
import type { TranscriptTurn } from "@/lib/transcript";
import {
  buildLockedSpeakerAliasMap,
  getRowProofQuotes,
  maskLockedSpeakerNamesInText,
  type DecisionLedgerRow,
  type RowCollisionResult,
} from "@/lib/ledger";
import { aliasInitial } from "./SummaryDocument";
import { CheckIcon, LockTinyIcon } from "./icons";
import { Bubble, Button, Chip, DocLine, Fold, InteractionDynamicsPanel, LikertScale, Sheet } from "./primitives";
import { isSameName, MIN_REASON, STANCE_KEY, whoTone } from "./lib";

/*
 * Inspector — evidence and "my stance" for one notes line, as a Clear
 * Glass slide-over (bottom sheet on phones). Opens only on an explicit
 * card / timestamp / evidence request. Per-person reactions render only
 * when names are shown; names inside remarks are masked when locked.
 */

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toggleCitation(text: string, ts: string, cited: boolean): string {
  if (cited) {
    return text
      .replace(new RegExp(`\\[${escapeRegExp(ts)}\\]`, "g"), "")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  const sep = text && !/\s$/.test(text) ? " " : "";
  return `${text}${sep}[${ts}] `;
}

const REACTION_KEY = {
  aligned: "reaction.aligned",
  unresolved: "reaction.unresolved",
  cutoff: "reaction.cutoff",
  unmarked: "reaction.unmarked",
} as const satisfies Record<string, MessageKey>;

export function InspectorSheet({
  row,
  collision,
  turnId,
  showTeam,
  onClose,
}: {
  row: DecisionLedgerRow;
  collision: RowCollisionResult | null;
  turnId: string | null;
  showTeam: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useLang();
  const {
    analysis,
    parsedTranscript,
    topics,
    attendeeProfiles,
    focusPerson,
    rashomonPack,
    mediationMode,
    setMediationMode,
    studyCondition,
    facilitatorUnlocked,
    rawRevealConsented,
    setRawRevealConsented,
    setUiFlag,
    reflections,
    updateReflection,
    refineMoment,
    isRefining,
    recordContestedBlocked,
    carriedBridges,
    toggleCarriedBridge,
    isResearchMode,
    withinModeProbe,
    setWithinModeProbeItem,
    setActiveTurnId,
  } = useMeetingMirror();

  const [showAll, setShowAll] = useState(false);
  const [askNames, setAskNames] = useState(false);
  const [flash, setFlash] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const turns = parsedTranscript.turns;
  const topic = topics.find((tp) => tp.id === row.topicId);
  const hotspot = row.linkedHotspotId ? rashomonPack.hotspots.find((h) => h.id === row.linkedHotspotId) ?? null : null;
  const momentId =
    [row.linkedMomentId, hotspot?.linkedMomentId].find((id) => id && analysis?.moments.some((m) => m.id === id)) ??
    null;
  const moment = momentId ? analysis?.moments.find((m) => m.id === momentId) ?? null : null;
  const me = analysis?.focusPerson || focusPerson;

  const namesLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const isProtected = mediationMode === "mediated" || namesLocked;

  const roleOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of attendeeProfiles) if (a.roleTag?.trim()) map.set(a.name.trim().toLowerCase(), a.roleTag);
    return map;
  }, [attendeeProfiles]);

  const speakerList = useMemo(() => turns.map((turn) => turn.speaker), [turns]);
  const aliasOf = useMemo(() => buildLockedSpeakerAliasMap(speakerList, lang), [speakerList, lang]);
  const roster = useMemo(() => {
    const order: string[] = [];
    for (const s of speakerList) if (!isSameName(s, me) && !order.some((n) => isSameName(n, s))) order.push(s);
    return order;
  }, [speakerList, me]);

  /* 3–5 verbatim remarks around the focus turn, else the evidence, else the topic start. */
  const excerpt: TranscriptTurn[] = useMemo(() => {
    const byId = new Map(turns.map((tr) => [tr.id, tr]));
    if (turnId && byId.has(turnId)) {
      const idx = byId.get(turnId)!.index;
      return turns.filter((tr) => tr.index >= idx - 2 && tr.index <= idx + 2);
    }
    const evidence = (collision?.evidenceTurnIds ?? []).map((id) => byId.get(id)).filter(Boolean) as TranscriptTurn[];
    if (evidence.length >= 3) return evidence.slice(0, 5);
    const ids = topic?.turnIds ?? [];
    const topicTurns = ids.map((id) => byId.get(id)).filter(Boolean) as TranscriptTurn[];
    const merged = [...evidence, ...topicTurns.filter((tr) => !evidence.some((e) => e.id === tr.id))];
    return merged.sort((a, b) => a.index - b.index).slice(0, 5);
  }, [turns, turnId, collision?.evidenceTurnIds, topic?.turnIds]);

  const shownTurns = showAll ? turns : excerpt;

  /* Remarks already quoted on the card — marked, not repeated. */
  const quotedIds = useMemo(() => {
    if (!collision) return new Set<string>();
    const items = getRowProofQuotes({ row, collision, turns, topics, attendeeProfiles, lang }).items;
    return new Set(items.map((q) => q.turnId));
  }, [row, collision, turns, topics, attendeeProfiles, lang]);

  useEffect(() => {
    if (!showAll || !turnId) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-chat-turn="${turnId}"]`);
    el?.scrollIntoView({ block: "center" });
  }, [showAll, turnId]);

  /* ---------- my stance ---------- */
  const reflection = momentId
    ? reflections[momentId] ?? { stance: "unset" as const, intent: "", context: "", refined: false }
    : null;
  const cited = new Set(reflection ? extractCitationTimestamps(reflection.context) : []);
  const substantive = reflection ? stripCitationTokens(reflection.context).length : 0;
  const lowEffort = Boolean(reflection) && substantive >= MIN_REASON && isLowEffortRationale(reflection!.context);
  const saving = momentId ? isRefining[momentId] ?? false : false;
  const canCite = Boolean(reflection && reflection.stance !== "unset" && reflection.stance !== "confirmed");
  const canSave = Boolean(
    reflection &&
      (reflection.stance === "confirmed" ||
        reflection.stance === "contested" ||
        (reflection.stance === "intent-gap" && (reflection.intent.trim() || reflection.context.trim()))),
  );

  function setStance(stance: MomentStance) {
    if (!momentId) return;
    setFlash(false);
    updateReflection(momentId, { stance, refined: false });
  }

  function handleSave() {
    if (!momentId || !reflection) return;
    if (reflection.stance === "contested" && substantive < MIN_REASON) {
      recordContestedBlocked();
      setFlash(true);
      reasonRef.current?.focus();
      return;
    }
    setFlash(false);
    void refineMoment(momentId);
  }

  function cite(turn: TranscriptTurn) {
    setActiveTurnId(turn.id);
    if (!momentId || !reflection || reflection.stance === "unset" || reflection.stance === "confirmed") return;
    const next = toggleCitation(reflection.context, turn.timestamp, cited.has(turn.timestamp));
    if (stripCitationTokens(next).length >= MIN_REASON) setFlash(false);
    updateReflection(momentId, { context: next, refined: false });
  }

  /* ---------- names consent ---------- */
  function showNames() {
    if (namesLocked) return;
    if (rawRevealConsented) {
      setMediationMode("raw");
      return;
    }
    setAskNames(true);
  }
  function confirmNames() {
    setRawRevealConsented(true);
    setUiFlag("rawWarningSeen", true);
    setAskNames(false);
    setMediationMode("raw");
  }

  /* ---------- bridge ---------- */
  const firstCond = row.openConditions[0];
  const bridgeKey = hotspot && showTeam ? hotspot.id : row.id;
  const bridgeText =
    hotspot && showTeam ? hotspot.bridgeQuestion : firstCond ? t("bridge.fallback", { label: firstCond.label }) : "";
  const carried = carriedBridges.some((b) => b.hotspotId === bridgeKey);
  const carryFull = carriedBridges.length >= 3 && !carried;

  /* ---------- research probe (team rows only) ---------- */
  const probeLocked = Boolean(
    withinModeProbe.targetHotspotId && hotspot && withinModeProbe.targetHotspotId !== hotspot.id,
  );
  const rating = withinModeProbe[mediationMode];

  const stances: Exclude<MomentStance, "unset">[] = ["confirmed", "intent-gap", "contested"];
  const minutesLine = row.recordedAs || row.displayTitle || row.topicTitle;

  return (
    <Sheet
      onClose={onClose}
      title={
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="mm-num shrink-0">{t("gap.topicN", { n: row.order })}</span>
          <span className="truncate">{t("inspector.title")}</span>
        </span>
      }
    >
      <div className="space-y-6">
        <DocLine>
          <span className="text-[15px] font-medium leading-6 text-ink">{minutesLine}</span>
        </DocLine>

        {/* Evidence */}
        <section className="space-y-3" aria-labelledby="insp-said">
          <div className="flex items-center justify-between gap-2">
            <h3 id="insp-said" className="mm-gap-label !mb-0">
              {t("inspector.said")}
            </h3>
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mm-textlink text-[13px]">
              {showAll ? t("inspector.less") : t("inspector.all")}
            </button>
          </div>
          {canCite ? <p className="mm-help">{t("inspector.citeHint")}</p> : null}
          <ol ref={listRef} className="mm-thread">
            {shownTurns.map((turn) => {
              const isMe = isSameName(turn.speaker, me);
              const speakerKey = turn.speaker.trim().toLowerCase();
              const speakerLabel = namesLocked ? aliasOf[speakerKey] ?? t("quote.speakerHidden", { n: 1 }) : turn.speaker;
              const role = namesLocked ? undefined : roleOf.get(speakerKey);
              const isFocus = turn.id === turnId;
              const isCited = cited.has(turn.timestamp);
              const quoted = quotedIds.has(turn.id);
              return (
                <li key={turn.id} data-chat-turn={turn.id} data-focus={isFocus ? "true" : undefined} className="mm-insp-turn">
                  <Bubble
                    name={speakerLabel}
                    who={whoTone(speakerLabel, namesLocked ? roster.map((r) => aliasOf[r.trim().toLowerCase()] ?? r) : roster, isMe)}
                    avatarLabel={namesLocked ? aliasInitial(speakerLabel) : undefined}
                    role={role}
                    time={turn.timestamp}
                    onTime={() => cite(turn)}
                    timeLabel={canCite ? `${turn.timestamp} · ${t("inspector.cite")}` : turn.timestamp}
                    timePressed={canCite ? isCited : undefined}
                    variant={turn.isCutoffCandidate ? "cut" : isMe ? "me" : "normal"}
                    lit={isFocus || isCited}
                    tag={
                      quoted || turn.isCutoffCandidate ? (
                        <>
                          {turn.isCutoffCandidate ? (
                            <span className="mm-msg-tag" data-tone="cut">
                              {t("bubble.cut")}
                            </span>
                          ) : null}
                          {quoted ? (
                            <span className="mm-msg-tag" data-tone="accent">
                              {t("inspector.quoted")}
                            </span>
                          ) : null}
                        </>
                      ) : null
                    }
                  >
                    {namesLocked ? maskLockedSpeakerNamesInText(turn.text, speakerList, lang, aliasOf) : turn.text}
                  </Bubble>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Team read */}
        {showTeam && hotspot ? (
          <section className="mm-insp-sec space-y-2">
            <h3 className="mm-gap-label">{t("inspector.team")}</h3>
            {isProtected ? (
              <>
                <p className="text-[14px] leading-6 text-ink">{hotspot.mediatedSummary}</p>
                {namesLocked ? (
                  <p className="flex items-center gap-1.5 text-[12px] text-muted">
                    <LockTinyIcon />
                    {t("inspector.namesLocked")}
                  </p>
                ) : askNames ? (
                  <div className="space-y-3 rounded-[14px] bg-gap-tint p-3.5 text-[13px] text-gap">
                    <p>{t("inspector.namesWarn")}</p>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setAskNames(false)}>
                        {t("common.cancel")}
                      </Button>
                      <Button size="sm" onClick={confirmNames}>
                        {t("inspector.namesShow")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={showNames} className="mm-textlink text-[13px]">
                    {t("inspector.namesShow")}
                  </button>
                )}
              </>
            ) : (
              <>
                <ul className="space-y-2">
                  {hotspot.reactions.map((r) => (
                    <li key={r.speaker} className="text-[14px] leading-6">
                      <span className="font-medium text-ink">{r.speaker}</span>
                      <span className="text-ink-3"> · {t(REACTION_KEY[r.feel])}</span>
                      {r.privateRead ? <span className="block text-ink-2">{r.privateRead}</span> : null}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => setMediationMode("mediated")} className="mm-textlink text-[13px]">
                  {t("inspector.namesHide")}
                </button>
              </>
            )}
          </section>
        ) : null}

        {/* My stance */}
        {moment && reflection ? (
          <section className="mm-insp-sec space-y-3">
            <h3 id="stance-label" className="mm-gap-label">
              {t("inspector.stance")}
            </h3>
            <div role="radiogroup" aria-labelledby="stance-label" className="mm-segmented flex w-full">
              {stances.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={reflection.stance === s}
                  onClick={() => setStance(s)}
                  className="flex-1"
                >
                  {t(STANCE_KEY[s])}
                </button>
              ))}
            </div>

            {reflection.stance === "intent-gap" && moment.starterIntents.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {moment.starterIntents.map((intent) => {
                  const on = reflection.intent === intent;
                  const displayIntent = namesLocked
                    ? maskLockedSpeakerNamesInText(intent, speakerList, lang, aliasOf)
                    : intent;
                  return (
                    <button
                      key={intent}
                      type="button"
                      aria-pressed={on}
                      onClick={() => updateReflection(moment.id, { intent: on ? "" : intent, refined: false })}
                      className="mm-cf !h-auto !min-h-8 !whitespace-normal py-1.5 text-left"
                    >
                      {displayIntent}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {reflection.stance !== "unset" && reflection.stance !== "confirmed" ? (
              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-[13px] text-ink-3">
                  {reflection.stance === "contested" ? t("inspector.why") : t("inspector.context")}
                  {reflection.stance === "contested" ? (
                    <span className={`mm-num ${substantive >= MIN_REASON ? "!text-added" : ""}`}>
                      {Math.min(substantive, MIN_REASON)}/{MIN_REASON}
                    </span>
                  ) : null}
                </span>
                <textarea
                  ref={reasonRef}
                  rows={3}
                  value={reflection.context}
                  onChange={(e) => {
                    if (stripCitationTokens(e.target.value).length >= MIN_REASON) setFlash(false);
                    updateReflection(moment.id, { context: e.target.value, refined: false });
                  }}
                  placeholder={t("inspector.whyPh")}
                  aria-invalid={flash || undefined}
                  className={`mm-field resize-y !text-[14px] leading-6 ${flash ? "mm-flash !shadow-[inset_0_0_0_1.5px_var(--cut)]" : ""}`}
                />
                {flash ? <span className="block text-[12px] text-cut">{t("inspector.whyMin", { n: MIN_REASON })}</span> : null}
                {lowEffort ? <span className="block text-[12px] text-gap">{t("inspector.lowEffort")}</span> : null}
              </label>
            ) : null}

            {reflection.stance !== "unset" ? (
              <div className="flex items-center gap-3">
                <Button size="sm" onClick={handleSave} disabled={!canSave || saving}>
                  {saving ? t("common.saving") : t("common.save")}
                </Button>
                {reflection.refined ? (
                  <Chip tone="added" icon={<CheckIcon className="h-3 w-3" />}>
                    {t("common.saved")}
                  </Chip>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Carry a first question */}
        {bridgeText ? (
          <section className="mm-insp-sec space-y-3">
            <h3 className="mm-gap-label">{t("inspector.bridge")}</h3>
            <p className="text-[14px] leading-6 text-ink">{bridgeText}</p>
            <Button
              variant={carried ? "secondary" : "primary"}
              size="sm"
              aria-pressed={carried}
              disabled={carryFull}
              leading={carried ? <CheckIcon className="h-4 w-4" /> : undefined}
              onClick={() => toggleCarriedBridge(bridgeKey, bridgeText)}
            >
              {carried ? t("inspector.carried") : t("inspector.carry")}
            </Button>
            {carryFull ? <p className="text-[12px] text-muted">{t("inspector.carryFull")}</p> : null}
          </section>
        ) : null}

        {/* Research only */}
        {isResearchMode ? (
          <section className="space-y-2">
            {hotspot && showTeam ? (
              <Fold inset title={t("probe.title")} defaultOpen={studyCondition === "C2"}>
                <div className="space-y-4">
                  {probeLocked ? <p className="mm-help !text-gap">{t("probe.locked")}</p> : null}
                  {(["W1", "W2", "W3"] as const).map((key) => (
                    <div key={key} className="space-y-2">
                      <p id={`probe-${key}`} className="text-[14px] leading-6 text-ink">
                        {t(`probe.${key}`)}
                      </p>
                      <LikertScale
                        labelId={`probe-${key}`}
                        value={rating[key]}
                        disabled={probeLocked}
                        onChange={(v) => setWithinModeProbeItem(mediationMode, key, v, hotspot.id)}
                      />
                    </div>
                  ))}
                </div>
              </Fold>
            ) : null}
            {moment ? (
              <Fold inset title={t("dynamics.title")}>
                <InteractionDynamicsPanel moment={moment} />
              </Fold>
            ) : null}
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}
