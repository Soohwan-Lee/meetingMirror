"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import {
  buildLockedSpeakerAliasMap,
  evaluateRowRepairState,
  getDivergenceHero,
  getRowExecutionAudit,
  getRowProofQuotes,
  maskLockedSpeakerNamesInText,
  type ProofQuoteItem,
} from "@/lib/ledger";
import {
  buildTomorrowStoryboard,
  evaluateLiveMinutesRewrite,
  getSuggestedQuickRewrite,
} from "@/lib/continuity";
import { MeetingScoreTimeline, type FlowMarker, type FlowReaction } from "./MeetingScoreTimeline";
import { InspectorSheet } from "./InspectorSheet";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { DivergenceHero, GapCard, makePeopleDisplay, type DisplayQuote } from "./GapCard";
import { conditionViews, quoteText, rowTitle } from "./SummaryDocument";
import type { TomorrowWorkbenchData } from "./TomorrowWorkbench";

const NO_REWRITES: Record<string, string> = {};
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  PlusLineIcon,
  RefreshIcon,
  RotateCcwIcon,
  UsersIcon,
} from "./icons";
import { Avatar, Button, DocLine, Fold, GlassBar, RoleTag } from "./primitives";
import { isSameName, whoTone, type ProvAnchor } from "./lib";

/*
 * Step 3 — Find gaps.
 *   Title + seat switcher, then the divergence hero ("same line, different
 *   tomorrows"), the conversation strip, and one gap card per notes line,
 *   strongest first. Evidence opens in a slide-over only when asked.
 */
export function MirrorView() {
  const router = useRouter();
  const { t, lang } = useLang();
  const {
    presetId,
    transcript,
    analysis,
    calibration,
    isAnalyzing,
    hasStartedSession,
    isHydrated,
    error,
    retryAnalyze,
    parsedTranscript,
    focusPerson,
    topics,
    attendeeProfiles,
    decisionLedger,
    rowCollisions,
    activePatchCount,
    selectedCounterfactuals,
    topicActionChoices,
    inspectorSelection,
    setInspectorSelection,
    meetingBrief,
    rashomonPack,
    mirrorMode,
    mediationMode,
    studyCondition,
    isResearchMode,
    participantId,
    facilitatorUnlocked,
    validTeamPackets,
    expectedPeerCount,
    reflections,
    updateReflection,
    startDirectAudit,
    customMinutesRewrites,
    setCustomMinutesRewrite,
    applyRecommendedFixes,
    clearAllFixes,
  } = useMeetingMirror();

  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({});
  const [anchor, setAnchor] = useState<ProvAnchor>(null);
  const [timelineOpen, setTimelineOpen] = useState(false);

  const c2ScopeKey = `${studyCondition ?? "free"}:${participantId.trim()}`;
  const [c2PreviewBypass, setC2PreviewBypass] = useState(false);
  const [prevC2ScopeKey, setPrevC2ScopeKey] = useState(c2ScopeKey);
  if (prevC2ScopeKey !== c2ScopeKey) {
    setPrevC2ScopeKey(c2ScopeKey);
    if (c2PreviewBypass) setC2PreviewBypass(false);
  }

  useEffect(() => {
    if (!isHydrated) return;
    if (!analysis && !isAnalyzing && !hasStartedSession) {
      router.replace("/");
      return;
    }
    if (hasStartedSession && !analysis && !isAnalyzing && !error) void retryAnalyze();
  }, [isHydrated, analysis, isAnalyzing, hasStartedSession, error, retryAnalyze, router]);

  /* ---------- derived ---------- */
  const turns = parsedTranscript.turns;
  const namesLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const isProtected = mediationMode === "mediated" || namesLocked;
  const showTeam = mirrorMode === "rashomon" && studyCondition !== "C1";
  const generalMode = !isResearchMode && studyCondition === null;
  const me = analysis?.focusPerson || focusPerson;
  // Direct rewrites only count outside study conditions, so C0/C1/C2 stay faithful.
  const rewrites = generalMode ? customMinutesRewrites : NO_REWRITES;

  const rowsById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);
  const turnById = useMemo(() => new Map(turns.map((tr) => [tr.id, tr])), [turns]);
  const speakers = useMemo(() => {
    const order: string[] = [];
    for (const tr of turns) if (!order.some((n) => isSameName(n, tr.speaker))) order.push(tr.speaker);
    return order;
  }, [turns]);
  const aliasMap = useMemo(() => buildLockedSpeakerAliasMap(turns.map((tr) => tr.speaker), lang), [turns, lang]);
  const roleTags = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of attendeeProfiles) if (a.roleTag?.trim()) map[a.name] = a.roleTag;
    return map;
  }, [attendeeProfiles]);

  const people = useMemo(
    () =>
      makePeopleDisplay({
        speakers,
        focusPerson: me,
        masked: namesLocked,
        nameOf: (raw) => (namesLocked ? aliasMap[raw.trim().toLowerCase()] ?? raw : raw),
      }),
    [speakers, me, namesLocked, aliasMap],
  );

  const toDisplayQuote = useMemo(
    () =>
      (q: ProofQuoteItem, n: number): DisplayQuote => {
        const raw = turnById.get(q.turnId)?.speaker ?? q.speaker;
        const name = (raw ? people.nameOf(raw) : "") || t("quote.speakerHidden", { n });
        const text = namesLocked ? maskLockedSpeakerNamesInText(quoteText(q), speakers, lang, aliasMap) : quoteText(q);
        return {
          q,
          name,
          who: people.toneOf(name, Boolean(raw) && isSameName(raw, me)),
          avatarLabel: people.labelOf(name),
          role: namesLocked ? undefined : q.roleTag,
          text,
        };
      },
    [turnById, people, namesLocked, speakers, lang, aliasMap, me, t],
  );

  const cards = useMemo(
    () =>
      rowCollisions.map((c) => {
        const row = rowsById.get(c.rowId);
        const audit = getRowExecutionAudit({
          presetId,
          row,
          collision: c,
          turns,
          topics,
          attendeeProfiles,
          topicActionChoices,
          selectedCounterfactuals,
          customMinutesRewrites: rewrites,
          peerPackets: validTeamPackets,
          focusPerson: me,
          allowTeamReadings: showTeam && !isProtected,
          protectSpeakerNames: namesLocked,
          lang,
        });
        const quotes = getRowProofQuotes({
          row,
          collision: c,
          turns,
          topics,
          attendeeProfiles,
          protectSpeakerNames: namesLocked,
          lang,
        }).items.map((q, i) => toDisplayQuote(q, i + 1));
        const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang });
        const views = conditionViews(row, c, selectedCounterfactuals);

        let workbench: TomorrowWorkbenchData | null = null;
        let composed = evaluation.composedTrack;
        if (generalMode && row) {
          const rewrite = rewrites[row.id]?.trim() ? rewrites[row.id] : null;
          // Score the draft against the line's slots as they were before any rewrite.
          const baseSlots = rewrite
            ? getRowExecutionAudit({
                presetId,
                row,
                collision: c,
                turns,
                topics,
                attendeeProfiles,
                topicActionChoices,
                selectedCounterfactuals,
                peerPackets: validTeamPackets,
                focusPerson: me,
                allowTeamReadings: showTeam && !isProtected,
                protectSpeakerNames: namesLocked,
                lang,
              }).slots
            : audit.slots;
          const original = row.recordedAs || rowTitle(c);
          const liveEval = evaluateLiveMinutesRewrite({
            presetId,
            row,
            slots: baseSlots,
            draftText: rewrite ?? original,
            lang,
          });
          const storyboard = buildTomorrowStoryboard({
            presetId,
            row,
            collision: c,
            audit,
            evaluation,
            customRewrite: rewrite,
            liveRedline: rewrite ? liveEval : null,
            turns,
            protectSpeakerNames: namesLocked,
            lang,
          });
          const rowId = row.id;
          workbench = {
            storyboard,
            liveEval,
            rewrite,
            original,
            sample: getSuggestedQuickRewrite({ presetId, row, lang }),
            onRewrite: (text) => setCustomMinutesRewrite(rowId, text),
          };
          // A direct rewrite that closes an item lines both lanes up on the replayed morning.
          if (!composed && liveEval.isEdited && liveEval.hasAnyClosed && storyboard.mode === "repaired") {
            const [first, second] = storyboard.beats;
            if (first) composed = { firstStep: first.action, ...(second ? { secondStep: second.action } : {}) };
          }
        }
        const openConds = row && row.resolution.status !== "resolved" ? row.openConditions : [];
        const byRewrite = new Set(
          workbench?.liveEval.isEdited
            ? workbench.liveEval.checks.filter((ck) => ck.satisfied && ck.conditionId).map((ck) => ck.conditionId as string)
            : [],
        );
        const isCovered = (id: string) => Boolean(selectedCounterfactuals[id]) || byRewrite.has(id);
        const openTotal = openConds.length;
        const openRemaining = openConds.filter((cond) => !isCovered(cond.id)).length;
        const fillable = openTotal > 0 && views.some((v) => v.options.length > 0 && !isCovered(v.cond.id));
        return { c, row, audit, quotes, evaluation, views, workbench, composed, openTotal, openRemaining, fillable };
      }),
    [
      rowCollisions,
      rowsById,
      presetId,
      turns,
      topics,
      attendeeProfiles,
      topicActionChoices,
      selectedCounterfactuals,
      rewrites,
      generalMode,
      setCustomMinutesRewrite,
      validTeamPackets,
      me,
      showTeam,
      isProtected,
      namesLocked,
      lang,
      toDisplayQuote,
    ],
  );

  const hero = useMemo(
    () =>
      getDivergenceHero({
        presetId,
        rows: decisionLedger,
        collisions: rowCollisions,
        turns,
        topics,
        attendeeProfiles,
        topicActionChoices,
        selectedCounterfactuals,
        customMinutesRewrites: rewrites,
        peerPackets: validTeamPackets,
        focusPerson: me,
        allowTeamReadings: showTeam && !isProtected,
        protectSpeakerNames: namesLocked,
        lang,
      }),
    [
      presetId,
      decisionLedger,
      rowCollisions,
      turns,
      topics,
      attendeeProfiles,
      topicActionChoices,
      selectedCounterfactuals,
      rewrites,
      validTeamPackets,
      me,
      showTeam,
      isProtected,
      namesLocked,
      lang,
    ],
  );

  if (!isHydrated) return null;

  /* ---------- loading / error ---------- */
  if (!analysis || !calibration) {
    if (!(isAnalyzing || hasStartedSession)) return null;
    return (
      <div className="mx-auto flex max-w-[420px] flex-col items-center gap-4 py-24 text-center">
        {error && !isAnalyzing ? (
          <>
            <p className="mm-t-body">{t("mirror.error")}</p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/")}>
                {t("common.back")}
              </Button>
              <Button size="sm" leading={<RefreshIcon className="h-4 w-4" />} onClick={() => void retryAnalyze()}>
                {t("common.retry")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <span className="mm-skeleton h-1.5 w-40" aria-hidden="true" />
            <p className="mm-t-body" role="status">
              {t("mirror.loading")}
            </p>
          </>
        )}
      </div>
    );
  }

  /* ---------- C2 readiness gate ---------- */
  const packOrigin = rashomonPack.origin ?? "preset";
  const c2Satisfied = packOrigin === "real-merged" && validTeamPackets.length >= expectedPeerCount;
  const needsC2Gate =
    isResearchMode && studyCondition === "C2" && !c2Satisfied && !(facilitatorUnlocked && c2PreviewBypass);

  if (needsC2Gate) {
    return (
      <div className="mx-auto max-w-[640px] pb-8 pt-6">
        <section className="mm-shell" aria-labelledby="c2-gate-title">
          <div className="mm-core space-y-5 p-6 sm:p-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[30%] bg-accent-tint text-accent">
              <UsersIcon className="h-5 w-5" />
            </span>
            <div className="space-y-2">
              <h1 id="c2-gate-title" className="mm-t-h1">
                {t("mirror.c2Title")}
              </h1>
              <p className="mm-t-body">{t("mirror.c2Desc")}</p>
            </div>
            {facilitatorUnlocked ? (
              <div className="space-y-4 border-t border-hair pt-5">
                <TeamPacketPanel />
                <Button
                  variant="secondary"
                  size="sm"
                  leading={<EyeIcon className="h-4 w-4" />}
                  onClick={() => setC2PreviewBypass(true)}
                >
                  {t("mirror.c2Preview")}
                </Button>
              </div>
            ) : null}
          </div>
        </section>
        <GlassBar
          left={
            <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/predict")}>
              {t("common.back")}
            </Button>
          }
        />
      </div>
    );
  }

  /* ---------- C0: plain summary baseline (no gaps, no hero) ---------- */
  if (studyCondition === "C0") {
    return (
      <div className="mx-auto max-w-[760px] space-y-6 pb-8 pt-4">
        <section className="mm-shell" aria-labelledby="c0-title">
          <div className="mm-core space-y-5 p-6 sm:p-8">
            <h1 id="c0-title" className="mm-t-h2">
              {t("mirror.c0Title")}
            </h1>
            <ol className="space-y-3">
              {decisionLedger.map((row) => (
                <li key={row.id}>
                  <DocLine>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span>{row.recordedAs || row.topicTitle}</span>
                      <span className="mm-t-ts">{row.timestampRange}</span>
                    </span>
                  </DocLine>
                </li>
              ))}
            </ol>
            <p className="mm-t-body border-t border-hair pt-4">{analysis.oneLineMirror.tradeoffSummary}</p>
          </div>
        </section>
        <div className="space-y-3">
          {analysis.moments.map((m) => (
            <Fold key={m.id} title={m.title} meta={<span className="mm-t-ts">{m.timestampStart}</span>}>
              <div className="space-y-3">
                <p className="mm-t-body">{m.observation}</p>
                <textarea
                  rows={3}
                  value={reflections[m.id]?.context ?? ""}
                  onChange={(e) =>
                    updateReflection(m.id, {
                      stance: "confirmed",
                      context: e.target.value,
                      refined: Boolean(e.target.value.trim()),
                    })
                  }
                  placeholder={t("mirror.c0NotePh")}
                  aria-label={`${m.title} · ${t("mirror.c0NotePh")}`}
                  className="mm-field resize-y !text-[14px]"
                />
              </div>
            </Fold>
          ))}
        </div>
        <GlassBar
          left={
            <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/")}>
              {t("common.back")}
            </Button>
          }
          right={
            <Button orb onClick={() => router.push("/takeaway")}>
              {t("common.next")}
            </Button>
          }
        />
      </div>
    );
  }

  /* ---------- main ---------- */
  const collided = cards
    .filter(({ c, audit }) => c.kind !== "aligned" && !(audit.verdict === "executable" && c.kind !== "plan-split"))
    .map(({ c }) => c);
  const defaultOpenId = generalMode
    ? collided[0]?.rowId ?? cards[0]?.c.rowId ?? null
    : (hero?.rowId && collided.some((c) => c.rowId === hero.rowId) ? hero.rowId : null) ??
      collided[0]?.rowId ??
      null;
  const gapRows = cards.filter((x) => x.openTotal > 0);
  const filledRows = gapRows.filter((x) => x.openRemaining === 0).length;
  const readyRows = cards.filter((x) => x.openRemaining === 0).length;
  const openLeft = gapRows.reduce((sum, x) => sum + x.openRemaining, 0);
  const canFillAll = cards.some((x) => x.fillable);
  const hasAnyFix =
    activePatchCount > 0 || cards.some((x) => Boolean(x.workbench?.liveEval.isEdited));
  const progressLine =
    gapRows.length === 0
      ? t("gap.subNone")
      : openLeft === 0
        ? t("gap.progressDone")
        : filledRows === 0
          ? t("gap.progressNone", { total: cards.length, n: gapRows.length })
          : t("gap.progressSome", { total: gapRows.length, n: filledRows, open: openLeft });
  const isOpen = (rowId: string) => expandedOverride[rowId] ?? rowId === defaultOpenId;
  const topicById = new Map(topics.map((tp) => [tp.id, tp]));

  const markers: FlowMarker[] = collided
    .map((c): FlowMarker | null => {
      const turnId = c.evidenceTurnIds[0] ?? topicById.get(c.topicId)?.turnIds[0];
      return turnId
        ? { id: c.rowId, turnId, label: String(c.order), active: inspectorSelection?.rowId === c.rowId }
        : null;
    })
    .filter((m): m is FlowMarker => m !== null);

  const reactions: FlowReaction[] =
    showTeam && !isProtected
      ? rashomonPack.hotspots.flatMap((h) =>
          h.reactions.map((r) => ({ turnId: h.anchorTurnId, speaker: r.speaker, feel: r.feel })),
        )
      : [];

  function toggleRow(rowId: string) {
    const open = isOpen(rowId);
    setExpandedOverride((cur) => ({ ...cur, [rowId]: !open }));
  }

  function inspect(rowId: string, turnId?: string | null) {
    setExpandedOverride((cur) => ({ ...cur, [rowId]: true }));
    setInspectorSelection({ rowId, turnId: turnId ?? null });
  }

  function revealRow(rowId: string) {
    setExpandedOverride((cur) => ({ ...cur, [rowId]: true }));
    requestAnimationFrame(() =>
      document.getElementById(`row-${rowId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  function switchSeat(name: string) {
    if (!generalMode || namesLocked || isSameName(name, me)) return;
    const isPreset = TRANSCRIPT_PRESETS.some((p) => transcript === p.transcriptKo || transcript === p.transcriptEn);
    setExpandedOverride({});
    startDirectAudit(isPreset ? presetId : undefined, name);
  }

  const heroCard = hero ? cards.find((x) => x.c.rowId === hero.rowId) ?? null : null;
  const heroCause = hero?.causeQuote ? toDisplayQuote(hero.causeQuote, 1) : null;

  const inspRow = inspectorSelection ? rowsById.get(inspectorSelection.rowId) ?? null : null;
  const inspCollision = inspRow ? rowCollisions.find((c) => c.rowId === inspRow.id) ?? null : null;

  return (
    <div className="mx-auto max-w-[960px] pb-8">
      {generalMode ? (
        <header className="mm-gap-band" aria-labelledby="gap-band-title">
          <div className="mm-gap-band-main">
            <p className="mm-t-xs">{t("gap.bandEyebrow")}</p>
            <h1 id="gap-band-title" className="mm-gap-band-title">
              {meetingBrief.title}
            </h1>
            <p className="mm-gap-band-progress" data-done={gapRows.length > 0 && openLeft === 0 ? "true" : undefined} aria-live="polite">
              {gapRows.length > 0 && openLeft === 0 ? <CheckIcon className="h-3.5 w-3.5 shrink-0" /> : null}
              <span>{progressLine}</span>
            </p>
          </div>
          <div className="mm-gap-band-tools">
            {!namesLocked && attendeeProfiles.length > 0 ? (
              <SeatSwitcher
                current={me}
                seats={attendeeProfiles.map((a) => ({ name: a.name, roleTag: a.roleTag }))}
                onPick={switchSeat}
              />
            ) : null}
            <button
              type="button"
              className="mm-band-link"
              aria-expanded={timelineOpen}
              aria-controls="gap-strip"
              onClick={() => setTimelineOpen((v) => !v)}
            >
              {timelineOpen ? t("gap.timelineHide") : t("gap.timelineShow")}
            </button>
            {canFillAll ? (
              <Button variant="secondary" size="sm" leading={<PlusLineIcon className="h-4 w-4" />} onClick={applyRecommendedFixes}>
                {t("gap.fillAll")}
              </Button>
            ) : hasAnyFix ? (
              <Button variant="quiet" size="sm" leading={<RotateCcwIcon className="h-3.5 w-3.5" />} onClick={clearAllFixes}>
                {t("gap.clearAll")}
              </Button>
            ) : null}
          </div>
        </header>
      ) : (
      <header className="mm-gap-head">
        <div className="min-w-0 space-y-2">
          <h1 className="mm-t-h1">{t("gap.title")}</h1>
          <p className="mm-t-body mm-prose">
            {collided.length > 0
              ? t("gap.sub", { total: rowCollisions.length, gaps: collided.length })
              : t("gap.subNone")}
          </p>
        </div>
        {generalMode && !namesLocked && attendeeProfiles.length > 0 ? (
          <SeatSwitcher
            current={me}
            seats={attendeeProfiles.map((a) => ({ name: a.name, roleTag: a.roleTag }))}
            onPick={switchSeat}
          />
        ) : null}
      </header>
      )}

      {!generalMode && hero && heroCard ? (
        <DivergenceHero
          hero={hero}
          composed={heroCard.composed}
          people={people}
          causeQuote={heroCause}
          onSeeTalk={() => revealRow(hero.rowId)}
        />
      ) : null}

      {!generalMode || timelineOpen ? (
      <section id="gap-strip" className="mm-gap-strip" aria-labelledby="strip-title">
        <div className="mm-sec-head">
          <h2 id="strip-title" className="mm-t-h3">
            {t("gap.stripTitle")}
          </h2>
          <p className="mm-help">{t("gap.stripHelp")}</p>
        </div>
        <MeetingScoreTimeline
          density="thin"
          turns={turns}
          focusPerson={me}
          topics={topics}
          roleTags={namesLocked ? undefined : roleTags}
          maskSpeakerNames={namesLocked}
          markers={markers}
          reactions={reactions}
          showCutIcons
          litTurnIds={anchor?.turnIds}
          onTurnHover={(turnId) => setAnchor(turnId ? { turnIds: [turnId] } : null)}
          activeTurnId={inspectorSelection?.turnId ?? null}
          onMarkerClick={(id) => revealRow(id)}
          onTurnClick={(turn) => {
            const c = rowCollisions.find((x) => topicById.get(x.topicId)?.turnIds.includes(turn.id));
            if (c) inspect(c.rowId, turn.id);
          }}
        />
      </section>
      ) : null}

      <section className="mm-gap-list" aria-labelledby="cards-title">
        <div className="mm-sec-head">
          <h2 id="cards-title" className="mm-t-h3">
            {t("gap.cardsTitle")}
          </h2>
          <span className="mm-t-ts">{t("gap.cardsMeta", { n: collided.length, total: rowCollisions.length })}</span>
        </div>
        <div className="space-y-3">
          {cards.map(({ c, row, audit, quotes, evaluation, views, workbench, composed, openTotal, openRemaining }) => {
            return (
              <GapCard
                key={c.rowId}
                collision={c}
                row={row}
                audit={audit}
                quotes={quotes}
                views={views}
                evaluation={evaluation}
                open={isOpen(c.rowId)}
                selected={inspectorSelection?.rowId === c.rowId}
                people={people}
                choice={null}
                showTeam={showTeam}
                hasMergedTeamPackets={validTeamPackets.length > 0}
                openTotal={openTotal}
                openRemaining={openRemaining}
                composed={composed}
                workbench={workbench}
                onToggle={() => toggleRow(c.rowId)}
                onInspect={inspect}
                anchor={anchor}
                onAnchor={setAnchor}
              />
            );
          })}
        </div>
      </section>

      {mirrorMode === "rashomon" && !namesLocked ? (
        <div className="mt-6">
          <Fold title={t("mirror.teamCodes")} icon={<UsersIcon className="h-4 w-4" />}>
            <TeamPacketPanel />
          </Fold>
        </div>
      ) : null}

      <GlassBar
        width="max-w-[960px]"
        left={
          <>
            <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push(generalMode ? "/" : "/predict")}>
              <span className="sr-only sm:not-sr-only">{t("common.back")}</span>
            </Button>
            <span className="truncate text-[13px] tabular-nums text-ink-3">
              {generalMode
                ? t("gap.barFilled", {
                    total: gapRows.length > 0 ? gapRows.length : cards.length,
                    n: gapRows.length > 0 ? filledRows : readyRows,
                  })
                : t("gap.bar", { n: collided.length, m: activePatchCount })}
            </span>
          </>
        }
        right={
          <Button orb onClick={() => router.push("/takeaway")}>
            {generalMode ? t("gap.ctaCopy") : t("gap.cta")}
          </Button>
        }
      />

      {inspRow ? (
        <InspectorSheet
          key={inspRow.id}
          row={inspRow}
          collision={inspCollision}
          turnId={inspectorSelection?.turnId ?? null}
          showTeam={showTeam}
          onClose={() => setInspectorSelection(null)}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* "Viewing as" seat switcher                                           */
/* ------------------------------------------------------------------ */

function SeatSwitcher({
  current,
  seats,
  onPick,
}: {
  current: string;
  seats: { name: string; roleTag?: string }[];
  onPick: (name: string) => void;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const roster = seats.map((s) => s.name).filter((n) => !isSameName(n, current));
  const currentSeat = seats.find((s) => isSameName(s.name, current));

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        className="mm-seat-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-muted">{t("gap.viewAs")}</span>
        <Avatar name={current} who="me" size="sm" />
        <span className="max-w-[120px] truncate font-semibold text-ink">{current}</span>
        {currentSeat?.roleTag ? <RoleTag tag={currentSeat.roleTag} className="hidden sm:inline-flex" /> : null}
        <ChevronDownIcon className={`h-4 w-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" aria-label={t("gap.viewAs")} className="mm-popover absolute right-0 top-[calc(100%+8px)] z-30 w-[min(300px,calc(100vw-32px))] p-1.5">
          <p className="px-2.5 pb-1.5 pt-2 text-[12px] font-medium text-muted">{t("gap.seatHelp")}</p>
          {seats.map((s) => {
            const on = isSameName(s.name, current);
            return (
              <button
                key={s.name}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                className="mm-seat-item"
                onClick={() => {
                  setOpen(false);
                  onPick(s.name);
                }}
              >
                <Avatar name={s.name} who={on ? "me" : whoTone(s.name, roster)} size="sm" />
                <span className="min-w-0 flex-1 truncate text-left">{s.name}</span>
                {s.roleTag ? <RoleTag tag={s.roleTag} /> : null}
                {on ? <CheckIcon className="h-3.5 w-3.5 text-accent" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
