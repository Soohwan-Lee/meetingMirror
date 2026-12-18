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
import { CheckIcon, LockTinyIcon, XIcon } from "./icons";
import { InteractionDynamicsPanel, LikertScale, MoreRow, RoleTag } from "./primitives";
import { isSameName, MIN_REASON, STANCE_KEY } from "./lib";

/*
 * Inspector — evidence and "my stance" for one row. Side sheet ≥1280px,
 * bottom sheet below. Opens only on an explicit row / timestamp / evidence
 * request. Per-person reactions render only when names are shown.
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
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, [row.id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const turns = parsedTranscript.turns;
  const topic = topics.find((tp) => tp.id === row.topicId);
  const hotspot = row.linkedHotspotId ? rashomonPack.hotspots.find((h) => h.id === row.linkedHotspotId) ?? null : null;
  const momentId =
    [row.linkedMomentId, hotspot?.linkedMomentId].find((id) => id && analysis?.moments.some((m) => m.id === id)) ??
    null;
  const moment = momentId ? analysis?.moments.find((m) => m.id === momentId) ?? null : null;

  const namesLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const isProtected = mediationMode === "mediated" || namesLocked;

  const roleOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of attendeeProfiles) if (a.roleTag?.trim()) map.set(a.name.trim().toLowerCase(), a.roleTag);
    return map;
  }, [attendeeProfiles]);

  const speakerList = useMemo(() => turns.map((turn) => turn.speaker), [turns]);
  const aliasOf = useMemo(
    () => buildLockedSpeakerAliasMap(speakerList, lang),
    [speakerList, lang],
  );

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

  /* Remarks already quoted inline in the note — marked, not repeated. */
  const quotedIds = useMemo(() => {
    if (!collision) return new Set<string>();
    const items = getRowProofQuotes({ row, collision, turns, attendeeProfiles, lang }).items;
    return new Set(items.map((q) => q.turnId));
  }, [row, collision, turns, attendeeProfiles, lang]);

  useEffect(() => {
    if (!showAll || !turnId) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-chat-turn="${turnId}"]`);
    if (el && listRef.current) listRef.current.scrollTop = Math.max(0, el.offsetTop - 80);
  }, [showAll, turnId]);

  /* ---------- my stance ---------- */
  const reflection = momentId
    ? reflections[momentId] ?? { stance: "unset" as const, intent: "", context: "", refined: false }
    : null;
  const cited = new Set(reflection ? extractCitationTimestamps(reflection.context) : []);
  const substantive = reflection ? stripCitationTokens(reflection.context).length : 0;
  const lowEffort = Boolean(reflection) && substantive >= MIN_REASON && isLowEffortRationale(reflection!.context);
  const saving = momentId ? isRefining[momentId] ?? false : false;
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

  return (
    <aside className="mm-inspector-sheet" aria-labelledby="inspector-title" role="complementary">
      <div className="mm-inspector-head">
        <h2 id="inspector-title" className="flex min-w-0 items-baseline gap-2 text-[15px] font-semibold text-ink">
          <span className="tabular-nums text-stone">{row.order}</span>
          <span className="truncate">{row.recordedAs || row.displayTitle || row.topicTitle}</span>
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="rounded-[6px] p-2 text-graphite hover:bg-wash hover:text-ink"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="mm-inspector-body score-scroll space-y-6">
        {/* Evidence */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="mm-label">{t("inspector.said")}</p>
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mm-link text-[13px]">
              {showAll ? t("inspector.less") : t("inspector.all")}
            </button>
          </div>
          <ol ref={listRef} className={`space-y-1 ${showAll ? "score-scroll max-h-[44dvh] overflow-y-auto pr-1" : ""}`}>
            {shownTurns.map((turn) => {
              const isMe = analysis ? isSameName(turn.speaker, analysis.focusPerson) : false;
              const speakerKey = turn.speaker.trim().toLowerCase();
              const speakerLabel = namesLocked
                ? aliasOf[speakerKey] ?? t("quote.speakerHidden", { n: 1 })
                : turn.speaker;
              const role = namesLocked ? undefined : roleOf.get(speakerKey);
              const isFocus = turn.id === turnId;
              const isCited = cited.has(turn.timestamp);
              return (
                <li key={turn.id} data-chat-turn={turn.id}>
                  <button
                    type="button"
                    onClick={() => cite(turn)}
                    aria-pressed={isCited}
                    className={`grid w-full grid-cols-[40px_minmax(0,1fr)] gap-2 rounded-[6px] px-2 py-1.5 text-left transition-colors hover:bg-wash ${
                      isFocus ? "bg-wash" : ""
                    } ${isCited ? "shadow-[inset_2px_0_0_var(--pencil)]" : ""}`}
                  >
                    <span className="mm-t-ts pt-0.5">{turn.timestamp}</span>
                    <span className="space-y-0.5">
                      <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium">
                        <span className={isMe ? "text-pencil" : "text-ink"}>{speakerLabel}</span>
                        <RoleTag tag={role} />
                        {turn.isCutoffCandidate ? <span className="text-[12px] text-brick">{t("inspector.cut")}</span> : null}
                        {quotedIds.has(turn.id) ? (
                          <span className="mm-mark" data-tone="pencil">
                            {t("inspector.quoted")}
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[14px] leading-6 text-ink-2">
                        {namesLocked
                          ? maskLockedSpeakerNamesInText(turn.text, speakerList, lang, aliasOf)
                          : turn.text}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Team read */}
        {showTeam && hotspot ? (
          <section className="space-y-2 border-t border-line pt-5">
            <p className="mm-label">{t("inspector.team")}</p>
            {isProtected ? (
              <>
                <p className="text-[14px] leading-6 text-ink">{hotspot.mediatedSummary}</p>
                {namesLocked ? (
                  <p className="flex items-center gap-1.5 text-[12px] text-stone">
                    <LockTinyIcon />
                    {t("inspector.namesLocked")}
                  </p>
                ) : askNames ? (
                  <div className="space-y-2 rounded-[8px] border border-ochre-line bg-ochre-tint p-3 text-[13px] text-ochre">
                    <p>{t("inspector.namesWarn")}</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setAskNames(false)} className="mm-cta-ghost !min-h-8 !px-3 !text-[13px]">
                        {t("common.cancel")}
                      </button>
                      <button type="button" onClick={confirmNames} className="mm-cta !min-h-8 !px-3 !text-[13px]">
                        {t("inspector.namesShow")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={showNames} className="mm-link text-[13px]">
                    {t("inspector.namesShow")}
                  </button>
                )}
              </>
            ) : (
              <>
                <ul className="space-y-1.5">
                  {hotspot.reactions.map((r) => (
                    <li key={r.speaker} className="text-[14px] leading-6">
                      <span className="font-medium text-ink">{r.speaker}</span>
                      <span className="text-graphite"> · {t(REACTION_KEY[r.feel])}</span>
                      {r.privateRead ? <span className="block text-ink-2">{r.privateRead}</span> : null}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => setMediationMode("mediated")} className="mm-link text-[13px]">
                  {t("inspector.namesHide")}
                </button>
              </>
            )}
          </section>
        ) : null}

        {/* My stance */}
        {moment && reflection ? (
          <section className="space-y-3 border-t border-line pt-5">
            <p id="stance-label" className="mm-label">
              {t("inspector.stance")}
            </p>
            <div role="radiogroup" aria-labelledby="stance-label" className="mm-choice-seg w-full">
              {stances.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={reflection.stance === s}
                  onClick={() => setStance(s)}
                  className="flex-1 justify-center"
                >
                  {t(STANCE_KEY[s])}
                </button>
              ))}
            </div>

            {reflection.stance === "intent-gap" && moment.starterIntents.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {moment.starterIntents.map((intent) => {
                  const on = reflection.intent === intent;
                  return (
                    <button
                      key={intent}
                      type="button"
                      aria-pressed={on}
                      onClick={() => updateReflection(moment.id, { intent: on ? "" : intent, refined: false })}
                      className="mm-cf-chip !min-h-8 !whitespace-normal !text-left"
                    >
                      {intent}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {reflection.stance !== "unset" && reflection.stance !== "confirmed" ? (
              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-[13px] text-graphite">
                  {reflection.stance === "contested" ? t("inspector.why") : t("inspector.context")}
                  {reflection.stance === "contested" ? (
                    <span className={`tabular-nums ${substantive >= MIN_REASON ? "text-forest" : "text-stone"}`}>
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
                  className={`mm-field resize-y !text-[14px] leading-6 ${flash ? "!border-brick mm-flash" : ""}`}
                />
                {flash ? <span className="block text-[12px] text-brick">{t("inspector.whyMin", { n: MIN_REASON })}</span> : null}
                {lowEffort ? <span className="block text-[12px] text-ochre">{t("inspector.lowEffort")}</span> : null}
              </label>
            ) : null}

            {reflection.stance !== "unset" ? (
              <div className="flex items-center gap-3">
                <button type="button" onClick={handleSave} disabled={!canSave || saving} className="mm-cta !min-h-9 !text-[14px]">
                  {saving ? t("common.saving") : t("common.save")}
                </button>
                {reflection.refined ? (
                  <span className="inline-flex items-center gap-1 text-[13px] text-forest">
                    <CheckIcon className="h-3.5 w-3.5" />
                    {t("common.saved")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Carry a first question */}
        {bridgeText ? (
          <section className="space-y-2 border-t border-line pt-5">
            <p className="mm-label">{t("inspector.bridge")}</p>
            <p className="text-[14px] leading-6 text-ink">{bridgeText}</p>
            <button
              type="button"
              aria-pressed={carried}
              disabled={carryFull}
              onClick={() => toggleCarriedBridge(bridgeKey, bridgeText)}
              className={`${carried ? "mm-cta-ghost" : "mm-cta"} !min-h-9 !text-[14px]`}
            >
              {carried ? <CheckIcon className="h-4 w-4" /> : null}
              {carried ? t("inspector.carried") : t("inspector.carry")}
            </button>
            {carryFull ? <p className="text-[12px] text-stone">{t("inspector.carryFull")}</p> : null}
          </section>
        ) : null}

        {/* Research only */}
        {isResearchMode ? (
          <section className="border-t border-line">
            {hotspot && showTeam ? (
              <MoreRow title={t("probe.title")} defaultOpen={studyCondition === "C2"}>
                <div className="space-y-4">
                  {probeLocked ? <p className="mm-help text-ochre">{t("probe.locked")}</p> : null}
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
              </MoreRow>
            ) : null}
            {moment ? (
              <MoreRow title={t("dynamics.title")}>
                <InteractionDynamicsPanel moment={moment} />
              </MoreRow>
            ) : null}
          </section>
        ) : null}
      </div>
    </aside>
  );
}
