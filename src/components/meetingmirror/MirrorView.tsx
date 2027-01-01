"use client";

import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  evaluateRowRepairState,
  getDivergenceHero,
  getRowExecutionAudit,
  getRowProofQuotes,
  type ProofQuoteItem,
} from "@/lib/ledger";
import { MeetingScoreTimeline, type FlowMarker, type FlowReaction } from "./MeetingScoreTimeline";
import { InspectorSheet } from "./InspectorSheet";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { DivergenceHero, GapCard, makePeopleDisplay, type DisplayQuote } from "./GapCard";
import { conditionViews, maskCollision, maskRow, quoteText, useSpeakerMask } from "./SummaryDocument";
import { NotesWorkspace } from "./NotesWorkspace";
import { ArrowLeftIcon } from "./icons";
import { PersonalMirrorView } from "./PersonalMirrorView";
import { Button, DocLine, Fold, GlassBar, LensTabs } from "./primitives";
import { isSameName, type ProvAnchor } from "./lib";
import { useRecallPending } from "./useRecallPending";

// Direct rewrites only count in general mode, so C0/C1/C2 stay faithful.
const NO_REWRITES: Record<string, string> = {};

/*
 * Step 3, check.
 *   General mode: the notes as one document (NotesWorkspace).
 *   Study mode: the divergence hero, the conversation strip and one gap card
 *   per notes line; C0 gets the plain summary and nothing else. Personal View
 *   (PersonalMirrorView) sits behind a second tab when the link asks for it.
 */
export function MirrorView() {
  const router = useRouter();
  const {
    analysis,
    isAnalyzing,
    hasStartedSession,
    isHydrated,
    isNotesOnlySession,
    error,
    retryAnalyze,
    isResearchMode,
    studyCondition,
  } = useMeetingMirror();
  const generalMode = !isResearchMode && studyCondition === null;
  // Pasted notes alone have no conversation to analyse, so there is nothing to wait for.
  const notesOnly = generalMode && isNotesOnlySession && hasStartedSession;

  const recallPending = useRecallPending();

  useEffect(() => {
    if (!isHydrated || notesOnly) return;
    if (!analysis && !isAnalyzing && !hasStartedSession) {
      router.replace("/");
      return;
    }
    if (recallPending) {
      router.replace("/predict");
      return;
    }
    if (hasStartedSession && !analysis && !isAnalyzing && !error) void retryAnalyze();
  }, [isHydrated, notesOnly, recallPending, analysis, isAnalyzing, hasStartedSession, error, retryAnalyze, router]);

  if (!isHydrated || recallPending) return null;
  if (!generalMode) return <StudyMirrorView />;
  if (notesOnly || analysis) return <NotesWorkspace />;
  return hasStartedSession || isAnalyzing ? <ReadingState /> : null;
}

/** While the conversation is being read, or when that failed. */
function ReadingState() {
  const router = useRouter();
  const { t } = useLang();
  const { error, isAnalyzing, retryAnalyze } = useMeetingMirror();
  return (
    <div className="mm-page flex flex-col items-center gap-4 !py-32 text-center">
      {error && !isAnalyzing ? (
        <>
          <p className="mm-t-body">{t("mirror.error")}</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => router.push("/")}>
              {t("common.back")}
            </Button>
            <Button size="sm" onClick={() => void retryAnalyze()}>
              {t("common.retry")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <span className="mm-loading" aria-hidden="true">
            <span className="mm-skeleton" />
            <span className="mm-skeleton" />
            <span className="mm-skeleton" />
          </span>
          <p className="mm-t-body" role="status">
            {t("mirror.loading")}
          </p>
        </>
      )}
    </div>
  );
}

function StudyMirrorView() {
  const router = useRouter();
  const { t, lang } = useLang();
  const {
    presetId,
    analysis,
    calibration,
    isAnalyzing,
    hasStartedSession,
    isHydrated,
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
    rashomonPack,
    mirrorMode,
    mediationMode,
    studyCondition,
    isResearchMode,
    facilitatorUnlocked,
    validTeamPackets,
    expectedPeerCount,
    reflections,
    updateReflection,
    activeMirrorLens,
    setActiveMirrorLens,
    studyViewMode,
    groupFramingExplicit,
    groupFramingByRow,
  } = useMeetingMirror();

  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({});
  const [anchor, setAnchor] = useState<ProvAnchor>(null);
  const [pickedLine, setPickedLine] = useState<string | null>(null);

  /* ---------- derived ---------- */
  const turns = parsedTranscript.turns;
  const participantLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  // The anon arm hides names everywhere on the page, not just in its banner.
  const { namesLocked, mask, aliasMap } = useSpeakerMask();
  const isProtected = mediationMode === "mediated" || namesLocked;
  const showTeam = mirrorMode === "rashomon" && studyCondition !== "C1";
  const me = analysis?.focusPerson || focusPerson;

  const rowsById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);
  const turnById = useMemo(() => new Map(turns.map((tr) => [tr.id, tr])), [turns]);
  const speakers = useMemo(() => {
    const order: string[] = [];
    for (const tr of turns) if (!order.some((n) => isSameName(n, tr.speaker))) order.push(tr.speaker);
    return order;
  }, [turns]);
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
        const text = mask(quoteText(q));
        return {
          q,
          name,
          who: people.toneOf(name, Boolean(raw) && isSameName(raw, me)),
          avatarLabel: people.labelOf(name),
          role: namesLocked ? undefined : q.roleTag,
          text,
        };
      },
    [turnById, people, namesLocked, mask, me, t],
  );

  const cards = useMemo(
    () =>
      rowCollisions.map((rawC) => {
        // Scoring reads the notes as written; everything below that is shown reads the masked copy.
        const rawRow = rowsById.get(rawC.rowId);
        const c = maskCollision(rawC, mask);
        const row = rawRow ? maskRow(rawRow, mask) : undefined;
        const rawAudit = getRowExecutionAudit({
          presetId,
          row: rawRow,
          collision: rawC,
          turns,
          topics,
          attendeeProfiles,
          topicActionChoices,
          selectedCounterfactuals,
          customMinutesRewrites: NO_REWRITES,
          peerPackets: validTeamPackets,
          focusPerson: me,
          allowTeamReadings: showTeam && !isProtected,
          protectSpeakerNames: namesLocked,
          lang,
        });
        const audit = {
          ...rawAudit,
          minutesLine: mask(rawAudit.minutesLine),
          slots: rawAudit.slots.map((s) => ({
            ...s,
            label: mask(s.label),
            value: s.value ? mask(s.value) : s.value,
            blankPrompt: s.blankPrompt ? mask(s.blankPrompt) : s.blankPrompt,
          })),
        };
        const quotes = getRowProofQuotes({
          row: rawRow,
          collision: rawC,
          turns,
          topics,
          attendeeProfiles,
          protectSpeakerNames: namesLocked,
          lang,
        }).items.map((q, i) => toDisplayQuote(q, i + 1));
        const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals, lang });
        const views = conditionViews(row, c, selectedCounterfactuals);
        const hasConflict = Boolean(evaluation.hasInternalOrderConflict);

        // Marked done by hand closes a line, unless the picked sentences still clash.
        const openConds = row && (row.resolution.status !== "resolved" || hasConflict) ? row.openConditions : [];
        const isCovered = (id: string) => Boolean(selectedCounterfactuals[id]);
        const openTotal = openConds.length;
        const openRemaining = openConds.filter((cond) => !isCovered(cond.id)).length;
        // The two lanes line up on the timeline's own terms: everything covered, nothing clashing.
        const settled =
          !hasConflict &&
          (row?.openConditions ?? []).every((cond) => isCovered(cond.id));
        const composed = settled ? evaluation.composedTrack : null;
        return {
          c,
          row,
          audit,
          quotes,
          evaluation,
          views,
          composed,
          openTotal,
          openRemaining,
        };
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
      validTeamPackets,
      me,
      showTeam,
      isProtected,
      namesLocked,
      mask,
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
        customMinutesRewrites: NO_REWRITES,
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
    return <ReadingState />;

  }

  /* ---------- C2 readiness gate ---------- */
  const packOrigin = rashomonPack.origin ?? "preset";
  const c2Satisfied = packOrigin === "real-merged" && validTeamPackets.length >= expectedPeerCount;
  const needsC2Gate = isResearchMode && studyCondition === "C2" && !c2Satisfied && !facilitatorUnlocked;

  if (needsC2Gate) {
    return (
      <div className="mm-page">
        <div className="mx-auto max-w-[640px] pb-8 pt-6">
        <section className="mm-shell" aria-labelledby="c2-gate-title">
          <div className="mm-core space-y-5 p-6 sm:p-8">
            <div className="space-y-2">
              <h1 id="c2-gate-title" className="mm-t-h1">
                {t("mirror.c2Title")}
              </h1>
              <p className="mm-t-body">{t("mirror.c2Desc")}</p>
            </div>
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
      </div>
    );
  }

  /* ---------- C0: plain summary baseline (no gaps, no hero) ---------- */
  if (studyCondition === "C0") {
    return (
      <div className="mm-page" data-ink="plain">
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
                    <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 sm:flex-nowrap">
                      <span>{mask(row.recordedAs || row.topicTitle)}</span>
                      <span className="mm-t-ts flex-none">{row.timestampRange}</span>
                    </span>
                  </DocLine>
                </li>
              ))}
            </ol>
            <p className="mm-t-body border-t border-hair pt-4">{mask(analysis.oneLineMirror.tradeoffSummary)}</p>
          </div>
        </section>
        <div>
          {analysis.moments.map((m) => (
            <Fold key={m.id} title={mask(m.title)} meta={<span className="mm-t-ts">{m.timestampStart}</span>}>
              <div className="space-y-3">
                <p className="mm-t-body">{mask(m.observation)}</p>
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
                  aria-label={`${mask(m.title)} · ${t("mirror.c0NotePh")}`}
                  className="mm-field resize-y"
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
      </div>
    );
  }

  /* ---------- main ---------- */
  const hasLenses = studyViewMode === "split";
  const lens = hasLenses ? activeMirrorLens : "group";
  const collided = cards
    .filter(({ c, audit }) => c.kind !== "aligned" && !(audit.verdict === "executable" && c.kind !== "plan-split"))
    .map(({ c }) => c);
  const defaultOpenId =
    (hero?.rowId && collided.some((c) => c.rowId === hero.rowId) ? hero.rowId : null) ?? collided[0]?.rowId ?? null;
  const gapRows = cards.filter((x) => x.openTotal > 0);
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

  /** Flip between Group View (Daylight) and Personal View (Obsidian) along the seam. */
  function switchLens(next: "group" | "personal") {
    const run = () => {
      flushSync(() => setActiveMirrorLens(next));
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    if (
      !doc.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      run();
      return;
    }
    document.documentElement.dataset.flip = next;
    doc.startViewTransition(run).finished.finally(() => {
      delete document.documentElement.dataset.flip;
    });
  }

  /** From Personal View back to the shared notes, on the same line. */
  function fixInGroup(rowId: string) {
    switchLens("group");
    revealRow(rowId);
  }

  const lensTabs = hasLenses ? (
    <div className="mm-lens" data-study="true" data-ink={lens === "personal" ? "plain" : undefined}>
      <LensTabs value={lens} onChange={switchLens} idBase="lens" />
    </div>
  ) : null;
  const groupPanel = hasLenses
    ? { role: "tabpanel" as const, id: "lens-panel-group", "aria-labelledby": "lens-tab-group" }
    : {};
  const personalView = (
    <div role="tabpanel" id="lens-panel-personal" aria-labelledby="lens-tab-personal">
      <PersonalMirrorView
        pickedId={pickedLine}
        onPick={setPickedLine}
        fixableIds={new Set(gapRows.filter((x) => x.openRemaining > 0).map((x) => x.c.rowId))}
        onFixInGroup={fixInGroup}
        onSend={() => router.push("/takeaway")}
      />
    </div>
  );

  const heroCard = hero ? cards.find((x) => x.c.rowId === hero.rowId) ?? null : null;
  const heroCause = hero?.causeQuote ? toDisplayQuote(hero.causeQuote, 1) : null;

  const inspRow = (inspectorSelection && cards.find((x) => x.c.rowId === inspectorSelection.rowId)?.row) || null;
  const inspCollision = inspRow ? cards.find((x) => x.c.rowId === inspRow.id)?.c ?? null : null;

  const timeline = (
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
  );

  const inspector = inspRow ? (
    <InspectorSheet
      key={`talk-${inspRow.id}`}
      row={inspRow}
      collision={inspCollision}
      turnId={inspectorSelection?.turnId ?? null}
      showTeam={showTeam}
      onClose={() => setInspectorSelection(null)}
    />
  ) : null;

  const teamCodes =
    mirrorMode === "rashomon" && !participantLocked ? (
      <Fold title={t("mirror.teamCodes")} >
        <TeamPacketPanel />
      </Fold>
    ) : null;

  /* ---------- study mode ---------- */
  if (lens === "personal") {
    return (
      <div className="mm-page">
        {lensTabs}
        {personalView}
      </div>
    );
  }

  // Shown for every framing arm alike, and only when the study link asks for one.
  const framing = groupFramingExplicit
    ? groupFramingByRow[hero?.rowId ?? collided[0]?.rowId ?? cards[0]?.c.rowId ?? ""] ?? null
    : null;
  // The raw arm names people by design; every other arm follows the page.
  const maskFraming = (text: string) => (framing?.mode === "raw" ? text : mask(text));

  return (
    <div className="mm-page">
      {lensTabs}
      <div className="mx-auto max-w-[960px] pb-8" {...groupPanel}>
      <header className="mm-gap-head">
        <div className="min-w-0 space-y-2">
          <h1 className="mm-t-h1">{t("gap.title")}</h1>
          <p className="mm-t-body mm-prose">
            {collided.length > 0
              ? t("gap.sub", { total: rowCollisions.length, gaps: collided.length })
              : t("gap.subNone")}
          </p>
          {showTeam && rashomonPack.roomConsensusIllusion ? (
            <p className="mm-margin-note mt-2">{mask(rashomonPack.roomConsensusIllusion)}</p>
          ) : null}
        </div>
      </header>

      {framing ? (
        <section className="mm-framing" aria-label={t("framing.aria")} data-framing={framing.mode}>
          <span className="mm-pill">{framing.badge}</span>
          <h2>{maskFraming(framing.headline)}</h2>
          <p>{maskFraming(framing.body)}</p>
          {framing.entries && framing.entries.length > 0 ? (
            <ul>
              {framing.entries.map((entry, i) => (
                <li key={`${entry.label}-${i}`}>
                  <strong className="font-semibold text-ink">{maskFraming(entry.label)}</strong> {maskFraming(entry.stanceLabel)}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mm-framing-q">{maskFraming(framing.promptQuestion)}</p>
        </section>
      ) : null}

      {hero && heroCard ? (
        <DivergenceHero
          hero={{ ...hero, minutesLine: mask(hero.minutesLine), causeSummary: mask(hero.causeSummary) }}
          composed={heroCard.composed}
          causeQuote={heroCause}
          onSeeTalk={() => revealRow(hero.rowId)}
        />
      ) : null}

      {timeline}

      <section className="mm-gap-list" aria-labelledby="cards-title">
        <div className="mm-sec-head">
          <h2 id="cards-title" className="mm-t-h3">
            {t("gap.cardsTitle")}
          </h2>
          <span className="mm-count">{t("gap.cardsMeta", { n: collided.length, total: rowCollisions.length })}</span>
        </div>
        <div className="space-y-3">
          {cards.map(({ c, row, audit, quotes, evaluation, views, composed, openRemaining }) => {
            const hotspot = row?.linkedHotspotId
              ? rashomonPack.hotspots.find((h) => h.id === row.linkedHotspotId) ?? null
              : null;
            return (
              <GapCard
                key={c.rowId}
                collision={c}
                row={row}
                audit={audit}
                quotes={quotes}
                views={views}
                evaluation={evaluation}
                composed={composed}
                openRemaining={openRemaining}
                hotspot={hotspot}
                open={isOpen(c.rowId)}
                selected={inspectorSelection?.rowId === c.rowId}
                people={people}
                choice={null}
                showTeam={showTeam}
                onToggle={() => toggleRow(c.rowId)}
                onInspect={inspect}
                anchor={anchor}
                onAnchor={setAnchor}
              />
            );
          })}
        </div>
      </section>

      {teamCodes ? <div className="mt-6">{teamCodes}</div> : null}

      <GlassBar
        width="max-w-[960px]"
        left={
          <>
            <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/predict")}>
              <span className="sr-only sm:not-sr-only">{t("common.back")}</span>
            </Button>
            <span className="truncate text-[0.8125rem] tabular-nums text-ink-3">
              {t("gap.bar", { n: collided.length, m: activePatchCount })}
            </span>
          </>
        }
        right={
          <Button orb onClick={() => router.push("/takeaway")}>
            {t("gap.cta")}
          </Button>
        }
      />

      {inspector}
      </div>
    </div>
  );
}
