"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import {
  evaluateRowRepairState,
  getDivergenceHero,
  getRowExecutionAudit,
  getRowProofQuotes,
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
import { conditionViews, maskCollision, maskRow, quoteText, rowTitle, useSpeakerMask } from "./SummaryDocument";
import type { TomorrowWorkbenchData } from "./TomorrowWorkbench";
import { DotMap, EvidenceBar, type DotMapLine, type StatusTone } from "./DotMap";
import { GuideStrip } from "./GuideStrip";
import { LineStage, type StageNext } from "./LineStage";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon } from "./icons";
import { PersonalMirrorView } from "./PersonalMirrorView";
import { Avatar, Button, DocLine, Fold, GlassBar, LensTabs, RoleTag } from "./primitives";
import { isSameName, type ProvAnchor } from "./lib";

const NO_REWRITES: Record<string, string> = {};
const NOTHING: ReadonlySet<string> = new Set<string>();

/*
 * Step 3, check.
 *   General mode: a short guide, the two tabs and one line on what this tab is
 *   for; then the decisions in a rail on the left (DotMap) and the one being
 *   checked on the right (LineStage). Evidence opens in a slide-over.
 *   Personal View (PersonalMirrorView) sits behind the second tab: the
 *   reader's own hunch about the team, never shared.
 *   Study mode: the divergence hero, the conversation strip and one gap card
 *   per notes line; C0 gets the plain summary and nothing else.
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
    dotMap,
    rowVerificationStates,
    activeMirrorLens,
    setActiveMirrorLens,
    studyViewMode,
    groupFramingExplicit,
    groupFramingByRow,
    roomExpectations,
  } = useMeetingMirror();

  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({});
  const [anchor, setAnchor] = useState<ProvAnchor>(null);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [teamCodesOpen, setTeamCodesOpen] = useState(false);
  const [pickedLine, setPickedLine] = useState<string | null>(null);
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);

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
  const participantLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  // The anon arm hides names everywhere on the page, not just in its banner.
  const { namesLocked, mask, aliasMap } = useSpeakerMask();
  const isProtected = mediationMode === "mediated" || namesLocked;
  const showTeam = mirrorMode === "rashomon" && studyCondition !== "C1";
  const generalMode = !isResearchMode && studyCondition === null;
  const me = analysis?.focusPerson || focusPerson;
  // Direct rewrites only count outside study conditions, so C0/C1/C2 stay faithful.
  const rewrites = generalMode ? customMinutesRewrites : NO_REWRITES;

  // Record Personal View visit in sessionStorage for GuideStrip when arriving on Personal View directly.
  useEffect(() => {
    if (!generalMode || activeMirrorLens !== "personal") return;
    try {
      const raw = window.sessionStorage.getItem("meetingmirror:guide");
      const saved = raw ? (JSON.parse(raw) as { dismissed?: boolean; personalSeen?: boolean } | null) : null;
      if (!saved?.personalSeen) {
        window.sessionStorage.setItem(
          "meetingmirror:guide",
          JSON.stringify({ dismissed: saved?.dismissed === true, personalSeen: true }),
        );
      }
    } catch {
      // Ignore blocked sessionStorage.
    }
  }, [generalMode, activeMirrorLens]);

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
          customMinutesRewrites: rewrites,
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
        const rawRewrite = generalMode && rawRow && rewrites[rawRow.id]?.trim() ? rewrites[rawRow.id] : null;
        const preLiveEval =
          generalMode && rawRow && rawRewrite
            ? evaluateLiveMinutesRewrite({
                presetId,
                row: rawRow,
                slots: rawAudit.slots,
                draftText: rawRewrite,
                lang,
              })
            : null;
        const rowRewriteActive = Boolean(preLiveEval?.isEdited);
        const rowSelectedCfs = rowRewriteActive ? {} : selectedCounterfactuals;
        const evaluation = evaluateRowRepairState({ row, collision: c, selectedCounterfactuals: rowSelectedCfs, lang });
        const views = conditionViews(row, c, rowSelectedCfs);
        const hasConflict = !rowRewriteActive && Boolean(evaluation.hasInternalOrderConflict);

        let workbench: TomorrowWorkbenchData | null = null;
        if (generalMode && rawRow) {
          const rewrite = rawRewrite;
          // Score the draft against the line's slots as they were before any rewrite.
          const baseSlots = rewrite
            ? getRowExecutionAudit({
                presetId,
                row: rawRow,
                collision: rawC,
                turns,
                topics,
                attendeeProfiles,
                topicActionChoices,
                selectedCounterfactuals: rowSelectedCfs,
                peerPackets: validTeamPackets,
                focusPerson: me,
                allowTeamReadings: showTeam && !isProtected,
                protectSpeakerNames: namesLocked,
                lang,
              }).slots
            : rawAudit.slots;
          const original = rawRow.recordedAs || rowTitle(rawC);
          const liveEval = evaluateLiveMinutesRewrite({
            presetId,
            row: rawRow,
            slots: baseSlots,
            draftText: rewrite ?? original,
            lang,
          });
          const storyboard = buildTomorrowStoryboard({
            presetId,
            row: rawRow,
            collision: rawC,
            audit: rawAudit,
            evaluation: evaluateRowRepairState({ row: rawRow, collision: rawC, selectedCounterfactuals: rowSelectedCfs, lang }),
            customRewrite: rewrite,
            liveRedline: rewrite ? liveEval : null,
            turns,
            protectSpeakerNames: namesLocked,
            // A clash outranks a mark made by hand.
            verificationStage: hasConflict ? "open" : undefined,
            verificationState: rowVerificationStates[rawRow.id],
            lang,
          });
          const rowId = rawRow.id;
          workbench = {
            storyboard,
            liveEval,
            rewrite: rewrite ? mask(rewrite) : null,
            original: mask(original),
            sample: mask(getSuggestedQuickRewrite({ presetId, row: rawRow, lang })),
            onRewrite: (text) => setCustomMinutesRewrite(rowId, text),
          };
        }
        // Marked done by hand closes a line, unless the picked sentences still clash.
        const openConds = row && (row.resolution.status !== "resolved" || hasConflict) ? row.openConditions : [];
        const byRewrite = new Set(
          workbench?.liveEval.isEdited
            ? workbench.liveEval.checks.filter((ck) => ck.satisfied && ck.conditionId).map((ck) => ck.conditionId as string)
            : [],
        );
        const isCovered = (id: string) =>
          workbench?.liveEval.isEdited ? byRewrite.has(id) : Boolean(selectedCounterfactuals[id]);
        const openTotal = openConds.length;
        const openRemaining = openConds.filter((cond) => !isCovered(cond.id)).length;
        // The two lanes line up on the timeline's own terms: everything covered, nothing clashing.
        const settled =
          !hasConflict &&
          !(workbench?.liveEval.isEdited && workbench.liveEval.hasContradiction) &&
          (row?.openConditions ?? []).every((cond) => isCovered(cond.id)) &&
          (!workbench || workbench.storyboard.mode === "repaired");
        let composed = settled ? evaluation.composedTrack : null;
        if (settled && !composed && workbench?.liveEval.isEdited) {
          const [first, second] = workbench.storyboard.beats;
          if (first) composed = { firstStep: first.action, ...(second ? { secondStep: second.action } : {}) };
        }
        const fillable = openTotal > 0 && views.some((v) => v.options.length > 0 && !isCovered(v.cond.id));
        return {
          c,
          row,
          audit,
          quotes,
          evaluation,
          views,
          workbench,
          composed,
          byRewrite,
          openTotal,
          openRemaining,
          fillable,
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
      rewrites,
      generalMode,
      setCustomMinutesRewrite,
      validTeamPackets,
      me,
      showTeam,
      isProtected,
      namesLocked,
      mask,
      lang,
      toDisplayQuote,
      rowVerificationStates,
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
  const canFillAll = cards.some((x) => x.fillable);
  const hasAnyFix =
    activePatchCount > 0 || cards.some((x) => Boolean(x.workbench?.liveEval.isEdited));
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
    if (generalMode) {
      goToLine(rowId);
      return;
    }
    setExpandedOverride((cur) => ({ ...cur, [rowId]: true }));
    requestAnimationFrame(() =>
      document.getElementById(`row-${rowId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  /** Move the stage to a line and hand it the keyboard. */
  function goToLine(rowId: string) {
    setPickedLine(rowId);
    requestAnimationFrame(() => stageHeadingRef.current?.focus());
  }

  function switchSeat(name: string) {
    if (!generalMode || namesLocked || isSameName(name, me)) return;
    const isPreset = TRANSCRIPT_PRESETS.some((p) => transcript === p.transcriptKo || transcript === p.transcriptEn);
    setExpandedOverride({});
    setPickedLine(null);
    startDirectAudit(isPreset ? presetId : undefined, name);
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

  // Study sessions only; general mode builds its own head around the same tabs.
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
        {generalMode ? null : <p className="mm-help">{t("gap.stripHelp")}</p>}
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
    generalMode || (mirrorMode === "rashomon" && !participantLocked) ? (
      <Fold title={t("mirror.teamCodes")} defaultOpen={generalMode}>
        <TeamPacketPanel />
      </Fold>
    ) : null;

  /* ---------- general mode: the guide, the decision rail and one decision ---------- */
  if (generalMode) {
    // Opens on the first line with something missing and stays there until the reader moves.
    const activeIndex = Math.max(
      0,
      cards.findIndex((x) => x.c.rowId === (pickedLine ?? gapRows[0]?.c.rowId ?? cards[0]?.c.rowId)),
    );
    const active = cards[activeIndex];
    const groups = new Map(dotMap.groups.map((g) => [g.rowId, g]));
    const isCardOpen = (x: (typeof cards)[number]) => {
      const vState = rowVerificationStates[x.c.rowId];
      const hasConflict = Boolean(x.evaluation.hasInternalOrderConflict);
      return x.openRemaining > 0 || hasConflict || (vState?.stage === "open" && x.openTotal > 0);
    };
    const lines: DotMapLine[] = cards.map((x) => {
      const vState = rowVerificationStates[x.c.rowId];
      const stage = vState?.stage;
      const rowOpen = isCardOpen(x);
      const tone: StatusTone = x.evaluation.hasInternalOrderConflict
        ? "open"
        : stage === "recheck-verified"
          ? "done"
          : stage === "self-marked"
            ? "self"
            : rowOpen
              ? "open"
              : x.openTotal > 0
                ? "filled"
                : "fine";
      const fullText =
        x.workbench?.liveEval.isEdited && x.workbench.rewrite
          ? x.workbench.rewrite
          : x.workbench?.original ?? rowTitle(x.c);
      const rawTopic = (x.row?.topicTitle || x.c.topicTitle || "").trim();
      const shortTopic =
        rawTopic && rawTopic.length <= 36
          ? rawTopic
          : fullText.length > 28
            ? `${fullText.slice(0, 27).trimEnd()}…`
            : fullText;
      return {
        id: x.c.rowId,
        order: x.c.order,
        text: shortTopic,
        fullText,
        dots: (groups.get(x.c.rowId)?.dots ?? []).map((d) => (namesLocked ? { ...d, excerpt: mask(d.excerpt) } : d)),
        status:
          tone === "open"
            ? x.openRemaining > 0
              ? t("map.missing", { n: x.openRemaining })
              : t("map.open")
            : t(
                tone === "done"
                  ? "map.done"
                  : tone === "self"
                    ? "map.self"
                    : tone === "filled"
                      ? "map.waiting"
                      : "map.fine",
              ),
        tone,
      };
    });
    // Counted per missing condition (or unresolved order conflict), so the rail adds up cleanly.
    const missing = cards.reduce(
      (n, x, i) => n + (x.openRemaining > 0 ? x.openRemaining : lines[i].tone === "open" ? 1 : 0),
      0,
    );
    const filled = cards.reduce(
      (n, x, i) =>
        n + (lines[i].tone === "done" || lines[i].tone === "open" || lines[i].tone === "self" ? 0 : x.openTotal - x.openRemaining),
      0,
    );
    const selfMarked = lines.filter((l) => l.tone === "self").length;
    const counts = [
      missing > 0 ? t("map.countOpen", { n: missing }) : null,
      filled > 0 ? t("map.countWaiting", { n: filled }) : null,
      selfMarked > 0 ? t("map.countSelf", { n: selfMarked }) : null,
    ].filter(Boolean);

    const laterOpen = cards.find((x, i) => i > activeIndex && isCardOpen(x));
    const anyOpen = laterOpen ?? cards.find((x, i) => i !== activeIndex && isCardOpen(x));
    const activeOpen = active ? isCardOpen(active) : false;
    const target = activeOpen ? laterOpen : anyOpen;
    const next: StageNext = {
      label: !target ? t("gap.goSend") : activeOpen ? t("gap.skipLine") : t("gap.nextLine"),
      quiet: activeOpen,
      onClick: () => (target ? goToLine(target.c.rowId) : router.push("/takeaway")),
    };

    const lensHead = hasLenses ? (
      <div className="mm-lens" data-ink={lens === "personal" ? "plain" : undefined}>
        <LensTabs value={lens} onChange={switchLens} idBase="lens" />
        {/* Contextual guide: only mounted in Group View so Personal View never shows Group prompts. */}
        {lens === "group" ? (
          <GuideStrip
            guessedFirst={Object.values(roomExpectations).some((e) => e?.timing === "before-mirror")}
            fixed={hasAnyFix}
            inPersonal={false}
            onFix={() => {
              const rowId = (gapRows.find((x) => x.openRemaining > 0) ?? gapRows[0] ?? cards[0])?.c.rowId;
              if (rowId) fixInGroup(rowId);
            }}
            onPersonal={() => {
              switchLens("personal");
              requestAnimationFrame(() => document.getElementById("lens-tab-personal")?.focus());
            }}
            onSend={() => router.push("/takeaway")}
          />
        ) : null}
      </div>
    ) : null;

    if (lens === "personal") {
      return (
        <>
          {lensHead}
          {personalView}
        </>
      );
    }

    const activeLine = lines[activeIndex];

    return (
      <>
      {lensHead}
      <div className="mm-mirror" {...groupPanel}>
        <DotMap
          title={mask(meetingBrief.title)}
          progress={
            counts.length > 0
              ? counts.join(" · ")
              : gapRows.length === 0 && lines.every((l) => l.tone !== "done")
                ? t("gap.progressFine")
                : t("gap.progressDone")
          }
          lines={lines}
          activeId={active?.c.rowId ?? null}
          onPick={setPickedLine}
          onTurn={(rowId, turnId) => {
            setPickedLine(rowId);
            inspect(rowId, turnId);
          }}
          foot={
            <Fold title={t("map.gMore")} className="mm-map-more">
              {attendeeProfiles.length > 0 && !namesLocked ? (
                <SeatSwitcher
                  current={me}
                  seats={attendeeProfiles.map((a) => ({ name: a.name, roleTag: a.roleTag }))}
                  onPick={switchSeat}
                />
              ) : null}
              {canFillAll ? (
                <Button variant="secondary" size="sm" onClick={applyRecommendedFixes}>
                  {t("gap.fillAll")}
                </Button>
              ) : null}
              {hasAnyFix ? (
                <button type="button" className="mm-textlink" onClick={clearAllFixes}>
                  {t("gap.clearAll")}
                </button>
              ) : null}
              <button
                type="button"
                className="mm-textlink"
                aria-expanded={timelineOpen}
                aria-controls="gap-strip"
                onClick={() => setTimelineOpen((v) => !v)}
              >
                {timelineOpen ? t("gap.timelineHide") : t("gap.timelineShow")}
              </button>
              {teamCodes ? (
                <button
                  type="button"
                  className="mm-textlink"
                  aria-expanded={teamCodesOpen}
                  onClick={() => setTeamCodesOpen((v) => !v)}
                >
                  {t("mirror.teamCodes")}
                </button>
              ) : null}
            </Fold>
          }
        />
        {timelineOpen || (teamCodes && teamCodesOpen) ? (
          <div className="mm-mirror-extra">
            {timelineOpen && activeLine && activeLine.dots.length > 0 ? (
              <div className="mm-card mm-map-evidence">
                <p className="mm-help">{t("map.gLegend")}</p>
                <EvidenceBar
                  dots={activeLine.dots}
                  total={dotMap.totalTurns}
                  label={t("turn.groupAria", { n: activeLine.order })}
                  verified={activeLine.tone === "done"}
                  activeTurnId={inspectorSelection?.turnId ?? null}
                  onPick={(dot) => inspect(activeLine.id, dot.turnId)}
                />
              </div>
            ) : null}
            {timelineOpen ? timeline : null}
            {teamCodesOpen ? teamCodes : null}
          </div>
        ) : null}
        {active?.workbench ? (
          <LineStage
            key={`stage-${active.c.rowId}`}
            collision={active.c}
            row={active.row}
            audit={active.audit}
            quotes={active.quotes}
            views={active.views}
            evaluation={active.evaluation}
            workbench={active.workbench}
            composed={active.composed}
            coveredIds={active.byRewrite.size > 0 ? active.byRewrite : NOTHING}
            openTotal={active.openTotal}
            openRemaining={active.openRemaining}
            people={people}
            teamNote={showTeam && validTeamPackets.length > 0 ? active.c.teamSignalLabel || null : null}
            position={t("gap.lineIndex", {
              n: String(activeIndex + 1).padStart(2, "0"),
              total: String(cards.length).padStart(2, "0"),
            })}
            tones={lines.map((l) => l.tone)}
            index={activeIndex}
            headingRef={stageHeadingRef}
            next={next}
            onBack={() => router.push("/")}
            onInspect={inspect}
          />
        ) : null}
        {inspector}
      </div>
      </>
    );
  }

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
    <div ref={wrapRef} className="mm-seat">
      <button
        ref={btnRef}
        type="button"
        className="mm-seat-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{t("gap.viewAs")}</span>
        <span className="max-w-[140px] truncate font-bold text-ink">{current}</span>
        {currentSeat?.roleTag ? <RoleTag tag={currentSeat.roleTag} /> : null}
        <ChevronDownIcon className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" aria-label={t("gap.viewAs")} className="mm-popover mm-seat-menu">
          <p className="mm-help px-3 pb-1.5 pt-2">{t("gap.seatHelp")}</p>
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
                <Avatar name={s.name} who={on ? "me" : "1"} size="sm" />
                <span className="min-w-0 flex-1 truncate text-left">{s.name}</span>
                {s.roleTag ? <RoleTag tag={s.roleTag} /> : null}
                {on ? <CheckIcon className="h-3.5 w-3.5" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
