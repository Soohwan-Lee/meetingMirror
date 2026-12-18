"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { MeetingScoreTimeline, type FlowMarker, type FlowReaction } from "./MeetingScoreTimeline";
import { InspectorSheet } from "./InspectorSheet";
import { XrayNote } from "./SummaryDocument";
import { TeamPacketPanel } from "./TeamPacketPanel";
import { ArrowLeftIcon, ArrowRightIcon, EyeIcon, RefreshIcon, ScissorsIcon } from "./icons";
import { BottomBar, MoreRow } from "./primitives";
import type { ProvAnchor } from "./lib";

/*
 * Step 3 — Compare. A thin conversation map on top, the meeting note in
 * X-ray mode in the centre (strongest collision first), and an inspector
 * that opens only when asked.
 */
export function MirrorView() {
  const router = useRouter();
  const { t } = useLang();
  const {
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
    inspectorSelection,
    setInspectorSelection,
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
  } = useMeetingMirror();

  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({});
  const [anchor, setAnchor] = useState<ProvAnchor>(null);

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

  const rowsById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);
  const roleTags = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of attendeeProfiles) if (a.roleTag?.trim()) map[a.name] = a.roleTag;
    return map;
  }, [attendeeProfiles]);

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
              <button type="button" onClick={() => router.push("/")} className="mm-cta-ghost !min-h-10 !text-sm">
                <ArrowLeftIcon className="h-4 w-4" />
                {t("common.back")}
              </button>
              <button type="button" onClick={() => void retryAnalyze()} className="mm-cta !min-h-10 !text-sm">
                <RefreshIcon className="h-4 w-4" />
                {t("common.retry")}
              </button>
            </div>
          </>
        ) : (
          <>
            <RefreshIcon className="h-5 w-5 animate-spin text-stone" />
            <p className="mm-t-body">{t("mirror.loading")}</p>
          </>
        )}
      </div>
    );
  }

  /* ---------- gates ---------- */
  const packOrigin = rashomonPack.origin ?? "preset";
  const namesLocked = (studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked;
  const isProtected = mediationMode === "mediated" || namesLocked;
  const c2Satisfied = packOrigin === "real-merged" && validTeamPackets.length >= expectedPeerCount;
  const needsC2Gate =
    isResearchMode && studyCondition === "C2" && !c2Satisfied && !(facilitatorUnlocked && c2PreviewBypass);

  if (needsC2Gate) {
    return (
      <div className="mx-auto max-w-[640px] pb-8">
        <section className="mm-card space-y-5 p-6 sm:p-8" aria-labelledby="c2-gate-title">
          <div className="space-y-2">
            <h1 id="c2-gate-title" className="mm-t-display !text-[24px]">
              {t("mirror.c2Title")}
            </h1>
            <p className="mm-t-body">{t("mirror.c2Desc")}</p>
          </div>
          {facilitatorUnlocked ? (
            <div className="space-y-4 border-t border-line pt-5">
              <TeamPacketPanel />
              <button type="button" onClick={() => setC2PreviewBypass(true)} className="mm-cta-ghost !min-h-9 !text-[13px]">
                <EyeIcon className="h-4 w-4" />
                {t("mirror.c2Preview")}
              </button>
            </div>
          ) : null}
        </section>
        <BottomBar back={{ label: t("common.back"), onClick: () => router.push("/predict") }} />
      </div>
    );
  }

  /* ---------- C0: plain summary baseline (no X-ray) ---------- */
  if (studyCondition === "C0") {
    return (
      <div className="mx-auto max-w-[760px] space-y-6 pb-8">
        <section className="mm-note-sheet" aria-labelledby="c0-title">
          <div className="mm-note-head">
            <h1 id="c0-title" className="text-[15px] font-semibold text-ink">
              {t("mirror.c0Title")}
            </h1>
          </div>
          {decisionLedger.map((row) => (
            <div key={row.id} className="mm-note-row">
              <span className="mm-note-num">{row.order}</span>
              <span className="mm-note-text text-[15px] text-ink">{row.recordedAs || row.topicTitle}</span>
              <span className="mm-t-ts">{row.timestampRange}</span>
            </div>
          ))}
        </section>
        <p className="mm-t-body px-1">{analysis.oneLineMirror.tradeoffSummary}</p>
        <div className="border-t border-line">
          {analysis.moments.map((m) => (
            <MoreRow key={m.id} title={m.title} meta={<span className="mm-t-ts">{m.timestampStart}</span>}>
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
            </MoreRow>
          ))}
        </div>
        <BottomBar
          back={{ label: t("common.back"), onClick: () => router.push("/") }}
          action={
            <button type="button" onClick={() => router.push("/takeaway")} className="mm-cta">
              {t("common.next")}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          }
        />
      </div>
    );
  }

  /* ---------- main: map + X-ray note ---------- */
  const showTeam = mirrorMode === "rashomon" && studyCondition !== "C1";
  const collided = rowCollisions.filter((c) => c.kind !== "aligned");
  const defaultOpenId = collided[0]?.rowId ?? null;
  const expanded = new Set(
    rowCollisions
      .filter((c) => c.kind !== "aligned")
      .filter((c) => expandedOverride[c.rowId] ?? c.rowId === defaultOpenId)
      .map((c) => c.rowId),
  );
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
    const isOpen = expanded.has(rowId);
    setExpandedOverride((cur) => ({ ...cur, [rowId]: !isOpen }));
  }

  function inspect(rowId: string, turnId?: string | null) {
    setExpandedOverride((cur) => ({ ...cur, [rowId]: true }));
    setInspectorSelection({ rowId, turnId: turnId ?? null });
  }

  function focusRowFromMap(rowId: string, turnId?: string | null) {
    inspect(rowId, turnId);
    requestAnimationFrame(() =>
      document.getElementById(`row-${rowId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  const inspRow = inspectorSelection ? rowsById.get(inspectorSelection.rowId) ?? null : null;
  const inspCollision = inspRow ? rowCollisions.find((c) => c.rowId === inspRow.id) ?? null : null;

  return (
    <div className={inspRow ? "mm-has-inspector" : ""}>
      <div className="mx-auto max-w-[880px] space-y-5 pb-8">
        <section aria-labelledby="map-title">
          <div className="mm-map-head">
            <div className="min-w-0 space-y-0.5">
              <h2 id="map-title" className="text-[14px] font-semibold text-ink">
                {t("map.title")}
              </h2>
              <p className="text-[13px] leading-5 text-graphite">{t("map.help")}</p>
            </div>
            <span className="mm-map-legend" aria-hidden="true">
              <span>
                <span className="inline-block h-2 w-4 rounded-[2px] bg-pencil" />
                {t("map.legendMe")}
              </span>
              <span>
                <ScissorsIcon className="h-3 w-3 text-brick" />
                {t("map.legendCut")}
              </span>
              <span>
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-brick shadow-[inset_0_0_0_1.5px_var(--brick)]">
                  1
                </span>
                {t("map.legendPin")}
              </span>
            </span>
          </div>
        <MeetingScoreTimeline
          density="thin"
          turns={parsedTranscript.turns}
          focusPerson={analysis.focusPerson || focusPerson}
          topics={topics}
          roleTags={namesLocked ? undefined : roleTags}
          maskSpeakerNames={namesLocked}
          markers={markers}
          reactions={reactions}
          showCutIcons
          litTurnIds={anchor?.turnIds}
          onTurnHover={(turnId) => setAnchor(turnId ? { turnIds: [turnId] } : null)}
          activeTurnId={inspectorSelection?.turnId ?? null}
          onMarkerClick={(id) => {
            const c = collided.find((x) => x.rowId === id);
            focusRowFromMap(id, c?.evidenceTurnIds[0] ?? null);
          }}
          onTurnClick={(turn) => {
            const c = rowCollisions.find((x) => topicById.get(x.topicId)?.turnIds.includes(turn.id));
            if (c) focusRowFromMap(c.rowId, turn.id);
          }}
        />
        </section>

        <XrayNote
          collisions={rowCollisions}
          rowsById={rowsById}
          expanded={expanded}
          selectedRowId={inspectorSelection?.rowId ?? null}
          showTeam={showTeam}
          turns={parsedTranscript.turns}
          attendeeProfiles={attendeeProfiles}
          protectNames={namesLocked}
          anchor={anchor}
          onAnchor={setAnchor}
          onToggle={toggleRow}
          onInspect={inspect}
        />

        {mirrorMode === "rashomon" && !namesLocked ? (
          <div className="border-t border-line">
            <MoreRow title={t("mirror.teamCodes")}>
              <TeamPacketPanel />
            </MoreRow>
          </div>
        ) : null}

        <BottomBar
          width="max-w-[880px]"
          back={{ label: t("common.back"), onClick: () => router.push("/predict") }}
          middle={t("mirror.count", { n: collided.length, m: activePatchCount })}
          action={
            <button type="button" onClick={() => router.push("/takeaway")} className="mm-cta">
              {t("mirror.cta")}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          }
        />
      </div>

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
