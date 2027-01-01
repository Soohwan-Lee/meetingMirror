"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror, type CheckInState, type PostProbeState } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { stripCitationTokens, type EvidenceBullet } from "@/lib/meetingmirror";
import { evaluateRowRepairState } from "@/lib/ledger";
import { evaluateLiveMinutesRewrite } from "@/lib/continuity";
import { NoteSheet } from "./NoteSheet";
import { MessageComposer } from "./MessageComposer";
import { ContinuityPanel } from "./ContinuityPanel";
import { MaskedInput, MaskedTextArea, useSpeakerMask } from "./SummaryDocument";
import { useMinutesPatch } from "./useMinutesPatch";
import { useRecallPending } from "./useRecallPending";
import type { ProvAnchor } from "./lib";
import type { MessageKey } from "@/i18n/messages";
import { ArrowLeftIcon, DownloadIcon, LockIcon, RefreshIcon, RotateCcwIcon, XIcon } from "./icons";
import { Button, Chip, CopyButton, Dialog, Fold, GlassBar, LikertScale, Pills, Segmented } from "./primitives";
import { markdownToPlain, MIN_REASON, writeClipboard } from "./lib";

/*
 * Step 4, send.
 *   Left: the updated notes. Right: the message, with the one primary button.
 *   Below: quiet folds only, the next-week comparison first (general mode);
 *   study sessions keep all four folds and the export.
 */

const PROBE_KEYS: Array<keyof PostProbeState> = ["G1", "G2", "G3"];

function BulletList({
  title,
  bullets,
  mask = (s: string) => s,
}: {
  title: string;
  bullets: EvidenceBullet[];
  mask?: (s: string) => string;
}) {
  if (bullets.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="mm-label">{title}</p>
      <ul className="space-y-1">
        {bullets.map((b, i) => (
          <li key={i} className="text-base text-ink-2">
            {mask(b.text)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Mounts its children only while the fold around it is open, so nothing private sits in a shut page. */
function WhileFoldOpen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const fold = ref.current?.closest("details");
    if (!fold) return;
    const sync = () => setOpen(fold.open);
    fold.addEventListener("toggle", sync);
    return () => fold.removeEventListener("toggle", sync);
  }, []);
  return <div ref={ref}>{open ? children : null}</div>;
}

/* Saved practice questions. They stay out of notes, messages and codes. */
function PrivateNotes({ mask = (s: string) => s }: { mask?: (s: string) => string }) {
  const { t } = useLang();
  const { personalCards, personalHabits, setPersonalHabitObservedUse, isResearchMode, studyCondition } =
    useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  const saved = [...personalCards]
    .sort((a, b) => a.order - b.order)
    .flatMap((card) => {
      const habit = personalHabits[card.rowId];
      return habit?.savedIntention ? [{ card, habit }] : [];
    });

  return (
    <div className="mm-done-private" data-surface="obsidian">
      <p className="mm-help">{t(generalMode ? "personal.gFoldHelp" : "personal.foldHelp")}</p>
      {saved.length > 0 ? (
        <ul>
          {saved.map(({ card, habit }) => {
            const labelId = `private-use-${card.rowId}`;
            return (
              <li key={card.rowId}>
                <p className="text-base text-ink">{mask(habit.phrase || card.microHabit.defaultPhrase)}</p>
                <p className="mm-help">{mask(card.microHabit.cue)}</p>
                <p id={labelId} className="mm-label">
                  {t("personal.useQ")}
                </p>
                <Pills<"unset" | "used" | "skipped">
                  labelledBy={labelId}
                  value={habit.observedUse ?? "unset"}
                  onChange={(v) => setPersonalHabitObservedUse(card.rowId, v)}
                  options={[
                    { value: "unset", label: t("personal.useUnset") },
                    { value: "used", label: t("personal.useUsed") },
                    { value: "skipped", label: t("personal.useSkipped") },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mm-help">{t("personal.foldEmpty")}</p>
      )}
    </div>
  );
}

export function TakeawayView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    isHydrated,
    analysis,
    decisionLedger,
    orderedRowCollisions,
    selectedCounterfactuals,
    recordRepairCopy,
    carriedBridges,
    removeCarriedBridge,
    reflections,
    chosenTriggerId,
    chosenTrigger,
    selectTrigger,
    customWhenCue,
    setCustomWhenCue,
    customThenMove,
    setCustomThenMove,
    touchedSinceCompose,
    isRecomposing,
    recomposePortrait,
    checkIn,
    setCheckIn,
    followUpTranscript,
    setFollowUpTranscript,
    followUpReport,
    isCheckingFollowUp,
    checkFollowUp,
    isResearchMode,
    studyCondition,
    participantId,
    postProbe,
    setPostProbeItem,
    buildStudyTelemetryExport,
    resetSession,
    customMinutesRewrites,
    activePatchCount,
    applyRecommendedFixes,
    clearAllFixes,
    presetId,
    rowVerificationStates,
    studyViewMode,
    setActiveMirrorLens,
    attachedQuestions,
    personalHabits,
    isNotesOnlySession,
    hasStartedSession,
  } = useMeetingMirror();

  const [format, setFormat] = useState<"md" | "text">("md");
  const [mobileTab, setMobileTab] = useState<"msg" | "notes">("msg");
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [anchor, setAnchor] = useState<ProvAnchor>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const generalMode = !isResearchMode && studyCondition === null;

  const recallPending = useRecallPending();

  useEffect(() => {
    if (!isHydrated) return;
    if (recallPending && hasStartedSession) {
      router.replace("/predict");
      return;
    }
    if (analysis) return;
    // Pasted notes alone have no message or next-week check, only the document.
    router.replace(generalMode && isNotesOnlySession && hasStartedSession ? "/mirror" : "/");
  }, [isHydrated, recallPending, analysis, generalMode, isNotesOnlySession, hasStartedSession, router]);
  const { mask: maskText } = useSpeakerMask();
  const rowsById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);

  const { patch, unifiedText } = useMinutesPatch();

  // Lines whose wording works against itself: two orders at once, or a draft that skips its own check.
  // They stay open even when marked done by hand.
  const conflictIds = useMemo(
    () =>
      new Set(
        orderedRowCollisions
          .filter((c) => {
            const row = rowsById.get(c.rowId);
            if (row?.resolution.status === "resolved" && (rowVerificationStates[row.id]?.stage ?? "open") === "open") {
              return true;
            }
            if (generalMode && row) {
              const rawDraft = customMinutesRewrites[row.id];
              const redline = rawDraft?.trim()
                ? evaluateLiveMinutesRewrite({ presetId, row, draftText: rawDraft, lang })
                : null;
              if (redline?.isEdited) return Boolean(redline.hasContradiction);
            }
            return evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang })
              .hasInternalOrderConflict;
          })
          .map((c) => c.rowId),
      ),
    [
      orderedRowCollisions,
      rowsById,
      selectedCounterfactuals,
      generalMode,
      customMinutesRewrites,
      rowVerificationStates,
      presetId,
      lang,
    ],
  );

  // General mode: open conditions not yet covered by a picked line or a direct rewrite (or blocked by order conflict).
  const openCount = useMemo(() => {
    if (!generalMode) return 0;
    return decisionLedger.reduce((n, row) => {
      const conflict = conflictIds.has(row.id);
      if (row.openConditions.length === 0) return conflict ? n + 1 : n;
      if (row.resolution.status === "resolved" && !conflict) return n;
      // A question goes out with the line, so nothing is left to fill in here.
      if (!conflict && attachedQuestions[row.id]?.trim()) return n;
      const draft = customMinutesRewrites[row.id];
      const redline = draft?.trim() ? evaluateLiveMinutesRewrite({ presetId, row, draftText: draft, lang }) : null;
      const left = row.openConditions.filter((cond) =>
        redline?.isEdited
          ? !redline.checks.some((ck) => ck.conditionId === cond.id && ck.satisfied)
          : !selectedCounterfactuals[cond.id],
      );
      if (left.length > 0) return n + left.length;
      if (conflict || rowVerificationStates[row.id]?.stage === "open") return n + 1;
      return n;
    }, 0);
  }, [generalMode, decisionLedger, customMinutesRewrites, selectedCounterfactuals, presetId, lang, rowVerificationStates, conflictIds, attachedQuestions]);
  const hasUncovered = openCount > 0;
  const hasActiveRewrite = useMemo(() => {
    if (!generalMode) return false;
    return decisionLedger.some((row) => {
      if (row.resolution.status === "resolved" && !conflictIds.has(row.id)) return false;
      const draft = customMinutesRewrites[row.id];
      return Boolean(draft?.trim()) && evaluateLiveMinutesRewrite({ presetId, row, draftText: draft, lang }).isEdited;
    });
  }, [generalMode, decisionLedger, customMinutesRewrites, presetId, lang, conflictIds]);
  const hasAnyFix = activePatchCount > 0 || hasActiveRewrite || patch.blocks.some((b) => b.addedConditions.length > 0);
  const anyConfirmed = decisionLedger.some((row) => row.resolution.status === "resolved" && !conflictIds.has(row.id));
  // Marked done by hand and not rechecked. It adds no line, so no subline may say one is waiting.
  const selfMarkedCount = decisionLedger.filter(
    (row) => rowVerificationStates[row.id]?.stage === "self-marked" && !conflictIds.has(row.id),
  ).length;
  const headline: MessageKey = !generalMode
    ? "done.title"
    : hasAnyFix
      ? "done.gTitle"
      : hasUncovered
        ? "done.emptyTitle"
        : anyConfirmed
          ? "done.gTitle"
          : "done.fineTitle";
  const subline: MessageKey = !generalMode
    ? "done.sub"
    : hasAnyFix
      ? hasUncovered
        ? "done.partSub"
        : "done.gSub"
      : hasUncovered
        ? "done.emptySub"
        : selfMarkedCount > 0
          ? "map.countSelf"
          : anyConfirmed
            ? "done.gSub"
            : "done.fineSub";

  const contestedItems = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(reflections)
      .filter(([, r]) => r.stance === "contested" && r.refined && stripCitationTokens(r.context).trim().length >= MIN_REASON)
      .map(([momentId, r]) => ({ moment: analysis.moments.find((m) => m.id === momentId) ?? null, reason: r.context.trim() }))
      .filter((it) => it.moment !== null);
  }, [analysis, reflections]);

  if (!isHydrated || !analysis || recallPending) return null;

  const portrait = analysis.collaboratorPortrait;
  const whenCue = maskText(customWhenCue || chosenTrigger?.whenCue || "");
  const thenMove = maskText(customThenMove || chosenTrigger?.thenMove || "");

  async function copyPatch() {
    // General mode copies the same full notes as /mirror; study sessions keep the added lines.
    const body = generalMode
      ? unifiedText
      : maskText(format === "md" ? patch.markdownText : markdownToPlain(patch.markdownText));
    if (!(await writeClipboard(body))) return;
    recordRepairCopy("patch", generalMode ? "text" : format);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  function exportLog() {
    const payload = buildStudyTelemetryExport();
    const cond = studyCondition ?? "free";
    const id =
      (participantId.trim() || "anon")
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "anon";
    const date = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meetingmirror-study-${cond}-${id}-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 1800);
  }

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    const to =
      e.key === "Home"
        ? "msg"
        : e.key === "End"
          ? "notes"
          : e.key === "ArrowLeft" || e.key === "ArrowRight"
            ? mobileTab === "msg"
              ? "notes"
              : "msg"
            : null;
    if (!to) return;
    e.preventDefault();
    setMobileTab(to);
    document.getElementById(`done-tab-${to}`)?.focus();
  }
  const panelProps = (tab: "msg" | "notes") =>
    generalMode ? { role: "tabpanel" as const, "aria-labelledby": `done-tab-${tab}` } : {};

  const outcomes: { value: Exclude<CheckInState["outcome"], "unset">; label: string }[] = [
    { value: "tried", label: t("checkin.tried") },
    { value: "missed", label: t("checkin.missed") },
    { value: "no-chance", label: t("checkin.noChance") },
  ];

  const formatSwitch = (
    <Segmented<"md" | "text">
      size="sm"
      label={t("takeaway.format")}
      value={format}
      onChange={setFormat}
      options={[
        { value: "md", label: t("takeaway.formatted") },
        { value: "text", label: t("takeaway.text") },
      ]}
    />
  );

  const copyNotes = (
    <CopyButton
      variant="ghost"
      label={generalMode ? t("doc.copyNotes") : t("done.copyNotes")}
      copiedLabel={t("common.copied")}
      copied={copied}
      onClick={() => void copyPatch()}
    />
  );

  const studyToolbar = (
    <>
      {formatSwitch}
      {copyNotes}
    </>
  );

  const actions = (
    <>
      {copyNotes}
      {hasAnyFix ? (
        <button type="button" className="mm-textlink" onClick={clearAllFixes}>
          {t("gap.clearAll")}
        </button>
      ) : null}
    </>
  );

  const openAction =
    generalMode && hasUncovered ? (
      <Button variant="secondary" size="sm" onClick={applyRecommendedFixes}>
        {t("done.fillAll")}
      </Button>
    ) : null;

  const bridgesBody = (
    <div className="space-y-5">
      {carriedBridges.length > 0 ? (
        <ol className="space-y-2">
          {carriedBridges.map((b, i) => (
            <li key={b.hotspotId} className="flex items-start gap-3 text-base text-ink">
              <span className="mm-num w-4 shrink-0 pt-0.5">{i + 1}</span>
              <span className="flex-1">{maskText(b.text)}</span>
              <button
                type="button"
                onClick={() => removeCarriedBridge(b.hotspotId)}
                aria-label={t("common.remove")}
                className="mm-icon-btn"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mm-help">{t("more.bridgesEmpty")}</p>
      )}
      {analysis.triggers.length > 0 ? (
        <div className="space-y-2">
          <p className="mm-label">{t("more.cue")}</p>
          <div role="radiogroup" aria-label={t("more.cue")} className="space-y-2">
            {analysis.triggers.map((tr) => (
              <button
                key={tr.id}
                type="button"
                role="radio"
                aria-checked={chosenTriggerId === tr.id}
                onClick={() => selectTrigger(chosenTriggerId === tr.id ? null : tr.id)}
                className="mm-cue"
              >
                <span className="font-medium text-ink">{maskText(tr.whenCue)}</span>
                <span aria-hidden="true" className="text-ink-3">
                  →
                </span>
                <span>{maskText(tr.thenMove)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="mm-label">{t("more.when")}</span>
          <input value={whenCue} onChange={(e) => setCustomWhenCue(e.target.value)} className="mm-field" />
        </label>
        <label className="block space-y-1.5">
          <span className="mm-label">{t("more.then")}</span>
          <input value={thenMove} onChange={(e) => setCustomThenMove(e.target.value)} className="mm-field" />
        </label>
      </div>
    </div>
  );

  const habitsBody = (
    <div className="space-y-4">
      <p className="text-base text-ink">{maskText(portrait.headline)}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <BulletList title={t("more.strengths")} bullets={portrait.strengths} mask={maskText} />
        <BulletList title={t("more.pressures")} bullets={portrait.pressures} mask={maskText} />
        <BulletList title={t("more.blindSpots")} bullets={portrait.blindSpots} mask={maskText} />
      </div>
      {touchedSinceCompose.size >= 1 ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={isRecomposing}
          leading={<RotateCcwIcon className={`h-3.5 w-3.5 ${isRecomposing ? "animate-spin" : ""}`} />}
          onClick={() => void recomposePortrait()}
        >
          {t("more.recompose")}
        </Button>
      ) : null}
    </div>
  );

  const auditFold = (
    <Fold
      inset
      id="audit"
      title={t("done.setAside")}
      meta={contestedItems.length > 0 ? <span className="mm-num">{contestedItems.length}</span> : null}
    >
      {contestedItems.length > 0 ? (
        <ul className="space-y-3">
          {contestedItems.map((it) => (
            <li key={it.moment!.id} className="space-y-1.5">
              <p className="flex items-baseline gap-2 text-base font-medium text-ink">
                <span className="mm-t-ts">{it.moment!.timestampStart}</span>
                {maskText(it.moment!.title)}
              </p>
              <p className="mm-margin-note">{maskText(it.reason)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mm-help">{t("more.auditEmpty")}</p>
      )}
    </Fold>
  );

  return (
    <div
      className="mm-page mm-done"
      data-tone={generalMode ? "document" : undefined}
      data-ink={studyCondition === "C0" ? "plain" : undefined}
    >
      <header className="mm-done-head">
        <h1 className={generalMode ? "mm-done-h1" : "mm-t-h1"}>{t(headline)}</h1>
        <p className="mm-done-sub">{t(subline, { n: selfMarkedCount })}</p>
        {headline === "done.emptyTitle" ? (
          <div className="mm-done-head-actions">
            {/* Copying the message is the page's one primary action. */}
            <Button variant="secondary" onClick={applyRecommendedFixes}>
              {t("done.fillAll")}
            </Button>
            <button
              type="button"
              className="mm-textlink"
              onClick={() => {
                setActiveMirrorLens("group");
                router.push("/mirror");
              }}
            >
              {t("done.gOneByOne")}
            </button>
          </div>
        ) : null}
      </header>

      {generalMode ? (
        <div className="mm-done-tabs" role="tablist" aria-label={t("done.title")} onKeyDown={onTabKey}>
          <button
            type="button"
            role="tab"
            id="done-tab-msg"
            aria-selected={mobileTab === "msg"}
            aria-controls="done-panel-msg"
            tabIndex={mobileTab === "msg" ? 0 : -1}
            className="mm-done-tab"
            onClick={() => setMobileTab("msg")}
          >
            {t("done.tabMsg")}
          </button>
          <button
            type="button"
            role="tab"
            id="done-tab-notes"
            aria-selected={mobileTab === "notes"}
            aria-controls="done-panel-notes"
            tabIndex={mobileTab === "notes" ? 0 : -1}
            className="mm-done-tab"
            onClick={() => setMobileTab("notes")}
          >
            <span>{t("done.tabNotes")}</span>
            {openCount > 0 ? <span className="mm-done-tab-count">{openCount}</span> : null}
          </button>
        </div>
      ) : null}

      <div className="mm-done-grid" data-mobile-tab={generalMode ? mobileTab : undefined}>
        <div id="done-panel-notes" className="mm-done-notes min-w-0" {...panelProps("notes")}>
          <NoteSheet
            collisions={orderedRowCollisions}
            rowsById={rowsById}
            anchor={anchor}
            onAnchor={setAnchor}
            openCount={openCount}
            openAction={openAction}
            toolbar={generalMode ? undefined : studyToolbar}
            actions={generalMode ? actions : undefined}
            footer={<div className="mm-done-foot">{auditFold}</div>}
          />
        </div>
        <div id="done-panel-msg" className="mm-done-side" {...panelProps("msg")}>
          <MessageComposer anchor={anchor} onAnchor={setAnchor} />
        </div>
      </div>

      {generalMode ? <p className="mm-help mm-done-session">{t("done.gSessionNote")}</p> : null}

      {/* Everything optional, as one ruled list. */}
      <div className="mm-folds">
      {generalMode ? <ContinuityPanel /> : null}

      {(generalMode ? Object.values(personalHabits).some((h) => h?.savedIntention) : studyViewMode === "split") ? (
        <Fold
          title={t(generalMode ? "personal.gFoldTitle" : "personal.foldTitle")}
          meta={
            <>
              <LockIcon />
              {t("personal.foldMeta")}
            </>
          }
        >
          <WhileFoldOpen>
            <PrivateNotes mask={maskText} />
          </WhileFoldOpen>
        </Fold>
      ) : null}

      <section className="mm-done-more" aria-label={t("done.moreAria")}>
        {generalMode ? (
          <Fold
            title={t("more.reflect")}
            meta={<span className="mm-help hidden sm:inline">{t("more.reflectMeta")}</span>}
          >
            <div className="mm-reflect">
              <section className="mm-reflect-sec" aria-labelledby="reflect-bridges">
                <h3 id="reflect-bridges" className="mm-reflect-h">
                  {t("more.bridges")}
                </h3>
                {bridgesBody}
              </section>
              <section className="mm-reflect-sec" aria-labelledby="reflect-habits">
                <h3 id="reflect-habits" className="mm-reflect-h">
                  {t("more.habits")}
                </h3>
                {habitsBody}
              </section>
            </div>
          </Fold>
        ) : (
          <>
            <Fold
              title={t("more.bridges")}
              meta={carriedBridges.length > 0 ? <span className="mm-num">{carriedBridges.length}</span> : null}
            >
              {bridgesBody}
            </Fold>

            <Fold title={t("more.habits")}>
              {habitsBody}
            </Fold>
          </>
        )}

        {!generalMode ? (
        <Fold title={t("more.checkin")}>
          <div className="space-y-6">
            <div className="space-y-2">
              <p id="checkin-label" className="mm-label">
                {t("checkin.q")}
              </p>
              <Pills
                labelledBy="checkin-label"
                value={checkIn.outcome === "unset" ? null : checkIn.outcome}
                onChange={(v) => setCheckIn({ outcome: v, saved: false })}
                options={outcomes}
              />
              <div className="flex gap-2 pt-1">
                <MaskedInput
                  mask={maskText}
                  value={checkIn.note}
                  onChange={(e) => setCheckIn({ note: e.target.value, saved: false })}
                  placeholder={t("checkin.notePh")}
                  aria-label={t("checkin.notePh")}
                  className="mm-field"
                />
                <Button size="sm" className="!min-h-11" disabled={checkIn.outcome === "unset"} onClick={() => setCheckIn({ saved: true })}>
                  {checkIn.saved ? t("common.saved") : t("common.save")}
                </Button>
              </div>
            </div>
            <div className="space-y-2 border-t border-hair pt-5">
              <label htmlFor="followup-transcript" className="mm-label">
                {t("followup.label")}
              </label>
              <MaskedTextArea
                mask={maskText}
                id="followup-transcript"
                rows={4}
                value={followUpTranscript}
                onChange={(e) => setFollowUpTranscript(e.target.value)}
                placeholder={t("followup.ph")}
                className="mm-field resize-y"
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={!followUpTranscript.trim() || isCheckingFollowUp}
                leading={isCheckingFollowUp ? <RefreshIcon className="h-3.5 w-3.5 animate-spin" /> : undefined}
                onClick={() => void checkFollowUp()}
              >
                {t("followup.check")}
              </Button>
              {followUpReport ? (
                <div className="space-y-2 pt-2">
                  <Chip tone={followUpReport.appeared ? "ok" : "neutral"}>
                    {followUpReport.appeared ? t("followup.appeared") : t("followup.notYet")}
                  </Chip>
                  {followUpReport.evidenceQuotes.map((q, i) => (
                    <p key={i} className="rounded-[4px] bg-accent-tint px-3 py-2 text-base text-ink">
                      {maskText(q)}
                    </p>
                  ))}
                  <p className="text-base text-ink">{maskText(followUpReport.reflectionPrompt)}</p>
                </div>
              ) : null}
            </div>
          </div>
        </Fold>
        ) : null}

        {isResearchMode ? (
          <Fold title={t("research.after")} defaultOpen={studyCondition !== null}>
            <div className="space-y-5">
              {PROBE_KEYS.map((k) => (
                <div key={k} className="space-y-2">
                  <p id={`probe-${k}`} className="text-base text-ink">
                    {t(`probe.${k}`)}
                  </p>
                  <LikertScale labelId={`probe-${k}`} value={postProbe[k]} onChange={(v) => setPostProbeItem(k, v)} />
                </div>
              ))}
              <Button variant="secondary" size="sm" leading={<DownloadIcon className="h-3.5 w-3.5" />} onClick={exportLog}>
                {exported ? t("common.saved") : t("research.export")}
              </Button>
            </div>
          </Fold>
        ) : null}
      </section>
      </div>

      <GlassBar
        width="max-w-none"
        sticky={false}
        left={
          <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/mirror")}>
            <span className="sr-only sm:not-sr-only">{t("common.back")}</span>
          </Button>
        }
        right={
          <Button variant="secondary" size="sm" onClick={() => setConfirmNew(true)}>
            {t("takeaway.new")}
          </Button>
        }
      />

      {confirmNew ? (
        <Dialog
          title={t("takeaway.newTitle")}
          labelledBy="new-title"
          onClose={() => setConfirmNew(false)}
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setConfirmNew(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  resetSession();
                  router.push("/");
                }}
              >
                {t("takeaway.newYes")}
              </Button>
            </>
          }
        >
          <p className="mm-t-body">{t("takeaway.newBody")}</p>
        </Dialog>
      ) : null}
    </div>
  );
}
