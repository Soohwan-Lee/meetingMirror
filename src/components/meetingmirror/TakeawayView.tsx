"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  useMeetingMirror,
  type LikertValue,
  type PostProbeState,
} from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  CITATION_TOKEN_RE,
  stripCitationTokens,
  type EvidenceBullet,
  type Moment,
} from "@/lib/meetingmirror";
import { STANCE_KEY } from "./lib";
import { PageIntro, RoleTag } from "./primitives";
import { RepairKitPanel } from "./RepairKitPanel";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CitationIcon,
  CopyIcon,
  DownloadIcon,
  RotateCcwIcon,
  XIcon,
} from "./icons";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function renderTextWithCitations(text: string): ReactNode {
  const matches = Array.from(text.matchAll(CITATION_TOKEN_RE));
  if (matches.length === 0) return text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, idx) => {
    const start = match.index ?? 0;
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <span
        key={`${start}-${idx}`}
        className="mx-0.5 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 align-baseline text-xs font-medium text-amber-200"
      >
        <CitationIcon className="h-3 w-3" />
        <span className="font-mono tabular-nums">{match[1]}</span>
      </span>,
    );
    cursor = start + match[0].length;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function buildNotesText(params: {
  format: "markdown" | "slack";
  lang: "en" | "ko";
  meetingTitle: string;
  bridges: Array<{ text: string }>;
  whenCue: string;
  thenMove: string;
  contested: Array<{ timestamp: string; title: string; reason: string }>;
  includeTitles: boolean;
  includeReasons: boolean;
}): string {
  const { format, lang, meetingTitle, bridges, whenCue, thenMove, contested, includeTitles, includeReasons } =
    params;
  const ko = lang === "ko";
  const lines: string[] = [];
  const bullet = format === "markdown" ? "-" : "•";
  const strong = (x: string) => (format === "markdown" ? `**${x}**` : `*${x}*`);

  lines.push(
    format === "markdown"
      ? ko
        ? `## 다음 회의 메모 — ${meetingTitle}`
        : `## Notes for next meeting — ${meetingTitle}`
      : ko
        ? `*다음 회의 메모 — ${meetingTitle}*`
        : `*Notes for next meeting — ${meetingTitle}*`,
  );
  if (bridges.length > 0) {
    lines.push("", strong(ko ? "이 질문으로 시작해요" : "Open with"));
    bridges.forEach((b, idx) =>
      lines.push(format === "markdown" ? `${idx + 1}. ${b.text}` : `${bullet} ${b.text}`),
    );
  }
  if (whenCue || thenMove) {
    lines.push("", strong(ko ? "내가 해볼 것" : "I'll try"));
    lines.push(`${bullet} ${ko ? "이럴 때" : "When"}: ${whenCue || "—"}`);
    lines.push(`${bullet} ${ko ? "이렇게 말해 보기" : "Try saying"}: "${thenMove || "—"}"`);
  }
  if (includeTitles && contested.length > 0) {
    lines.push("", strong(ko ? "다시 이야기해 볼 것" : "Worth revisiting"));
    contested.forEach((item) => {
      const suffix = includeReasons && item.reason ? ` — ${item.reason}` : "";
      lines.push(`${bullet} ${item.timestamp} ${item.title}${suffix}`);
    });
  }
  if (format === "markdown") {
    lines.push("", ko ? "_MeetingMirror로 정리했어요_" : "_Prepared with MeetingMirror_");
  }
  return lines.join("\n");
}

const PROBE_KEYS: Array<keyof PostProbeState> = ["G1", "G2", "G3"];
const LIKERT_VALUES: LikertValue[] = [1, 2, 3, 4, 5, 6, 7];

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

export function TakeawayView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    isHydrated,
    analysis,
    parsedTranscript,
    calibration,
    prediction,
    pinJots,
    carriedBridges,
    removeCarriedBridge,
    postProbe,
    setPostProbeItem,
    reflections,
    selfFlaggedNotes,
    touchedSinceCompose,
    isRecomposing,
    recomposePortrait,
    setActiveMomentId,
    chosenTriggerId,
    chosenTrigger,
    selectTrigger,
    customWhenCue,
    setCustomWhenCue,
    customThenMove,
    setCustomThenMove,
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
    focusPerson,
    focusProfile,
    decisionLedger,
    decisionResolutions,
    buildStudyTelemetryExport,
    resetSession,
  } = useMeetingMirror();

  const [format, setFormat] = useState<"markdown" | "slack">("markdown");
  const [includeTitles, setIncludeTitles] = useState(false);
  const [includeReasons, setIncludeReasons] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [exportedLog, setExportedLog] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const probeRefs = useRef<Record<string, Array<HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!isHydrated) return;
    if (!analysis) router.replace("/");
  }, [isHydrated, analysis, router]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    },
    [],
  );

  const whenCue = customWhenCue.trim() || chosenTrigger?.whenCue || "";
  const thenMove = customThenMove.trim() || chosenTrigger?.thenMove || "";

  const contestedItems = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(reflections)
      .filter(
        ([, r]) =>
          r.stance === "contested" &&
          r.refined &&
          stripCitationTokens(r.context).trim().length >= 8,
      )
      .map(([momentId, r]) => ({
        moment: analysis.moments.find((m) => m.id === momentId) ?? null,
        momentId,
        reason: r.context.trim() || r.intent.trim() || t("takeaway.contestedNoReason"),
      }))
      .filter((it): it is { moment: Moment; momentId: string; reason: string } => it.moment !== null);
  }, [analysis, reflections, t]);

  const notesText = useMemo(() => {
    if (!analysis) return "";
    return buildNotesText({
      format,
      lang,
      meetingTitle: analysis.meetingTitle,
      bridges: carriedBridges.slice(0, 3),
      whenCue,
      thenMove,
      contested: contestedItems.map((it) => ({
        timestamp: it.moment.timestampStart,
        title: it.moment.title,
        reason: it.reason,
      })),
      includeTitles,
      includeReasons: includeTitles && includeReasons,
    });
  }, [analysis, format, lang, carriedBridges, whenCue, thenMove, contestedItems, includeTitles, includeReasons]);

  if (!isHydrated || !analysis || !calibration) return null;

  const portrait = analysis.collaboratorPortrait;
  const touchedCount = touchedSinceCompose.size;
  const markedSet = new Set(prediction.markedTurnIds);
  const alignedSet = new Set(calibration.alignedMomentIds);
  const hasNotes =
    carriedBridges.length > 0 || Boolean(whenCue) || Boolean(thenMove) || (includeTitles && contestedItems.length > 0);

  const myNotes = [
    ...Object.entries(pinJots),
    ...Object.entries(selfFlaggedNotes).filter(([id]) => !pinJots[id]?.trim()),
  ]
    .filter(([, text]) => text.trim().length > 0)
    .map(([turnId, text]) => ({
      turnId,
      turn: parsedTranscript.turns.find((tr) => tr.id === turnId) ?? null,
      text: text.trim(),
    }));

  const answeredProbe = PROBE_KEYS.filter((k) => postProbe[k] !== null).length;

  function jumpToMoment(momentId: string) {
    setActiveMomentId(momentId);
    router.push("/mirror");
  }

  async function handleCopy() {
    if (!hasNotes || !notesText) return;
    try {
      await navigator.clipboard.writeText(notesText);
      setCopied(true);
      setIncludeTitles(false);
      setIncludeReasons(false);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowPreview(true);
    }
  }

  function handleExportLog() {
    const payload = buildStudyTelemetryExport();
    const condPart = studyCondition ?? "free";
    const idRaw = participantId.trim() || "anon";
    const idPart =
      idRaw
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "anon";
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meetingmirror-study-${condPart}-${idPart}-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedLog(true);
    if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    exportTimerRef.current = setTimeout(() => setExportedLog(false), 2000);
  }

  function onProbeKey(keyName: keyof PostProbeState, idx: number, e: React.KeyboardEvent<HTMLButtonElement>) {
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(LIKERT_VALUES.length - 1, idx + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, idx - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = LIKERT_VALUES.length - 1;
    if (next === null) return;
    e.preventDefault();
    setPostProbeItem(keyName, LIKERT_VALUES[next]);
    probeRefs.current[keyName]?.[next]?.focus();
  }

  const settledCount = decisionLedger.filter((r) => r.ledgerStatus === "settled").length;
  const openCount = decisionLedger.filter((r) => r.ledgerStatus === "needs-check").length;
  const contestedCount = decisionLedger.filter((r) => r.ledgerStatus === "contested").length;
  const resolvedCount = decisionLedger.filter(
    (r) => (decisionResolutions[r.id] ?? r.resolution).status === "resolved",
  ).length;

  return (
    <div className="mx-auto max-w-[1120px] space-y-10 pb-28 pt-2 sm:pt-4">
      <PageIntro step={t("takeaway.r3.eyebrow")} title={t("takeaway.r3.title")} />

      {/* 1. Outcome banner */}
      <section
        aria-label={t("takeaway.r3.title")}
        className="mm-card flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-l-[3px] !border-l-orange-400 px-5 py-4 sm:px-6"
      >
        <div className="space-y-1">
          <p className="text-[15px] font-medium leading-7 text-[#F4F5F7]">
            {t("takeaway.r3.banner", {
              topics: decisionLedger.length,
              settled: settledCount,
              open: openCount,
              contested: contestedCount,
            })}
          </p>
          {resolvedCount > 0 ? (
            <p className="text-[13px] text-emerald-300">
              {t("takeaway.r3.resolved", { n: resolvedCount })}
            </p>
          ) : null}
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[13px] text-sky-100">
          <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
          {focusProfile.name || focusPerson}
          <RoleTag tag={focusProfile.roleTag} />
        </span>
      </section>

      {/* 2. Repair kit */}
      <RepairKitPanel />

      {/* 3. Next meeting (left) + where I saw it differently (right) */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
      <section aria-labelledby="mm-notes-title" className="mm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-6">
          <h2 id="mm-notes-title" className="text-[17px] font-semibold text-[#F4F5F7]">
            {t("takeaway.r3.nextTitle")}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="mm-seg" role="group" aria-label={t("takeaway.agenda.preview")}>
              <button
                type="button"
                aria-pressed={format === "markdown"}
                onClick={() => setFormat("markdown")}
                className="mm-focus !text-[13px]"
              >
                {t("takeaway.agenda.markdown")}
              </button>
              <button
                type="button"
                aria-pressed={format === "slack"}
                onClick={() => setFormat("slack")}
                className="mm-focus !text-[13px]"
              >
                {t("takeaway.agenda.slack")}
              </button>
            </div>
            <button
              type="button"
              disabled={!hasNotes}
              onClick={() => void handleCopy()}
              className="mm-cta mm-focus !min-h-9 !px-4 !text-[13px] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
              {copied ? t("next.copied") : t("next.copyNotes")}
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* Open with */}
          <div className="space-y-2.5">
            <p className="mm-label">{t("takeaway.agenda.openWith")}</p>
            {carriedBridges.length > 0 ? (
              <ol className="space-y-2">
                {carriedBridges.map((b, idx) => (
                  <li key={b.hotspotId} className="flex items-start gap-3 rounded-[12px] bg-[#0D1016] px-4 py-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-semibold tabular-nums text-zinc-200">
                      {idx + 1}
                    </span>
                    <p className="min-w-0 flex-1 text-[15px] leading-6 text-[#F4F5F7]">{b.text}</p>
                    <button
                      type="button"
                      onClick={() => removeCarriedBridge(b.hotspotId)}
                      aria-label={`${t("compare.bridgeRemove")}: ${b.text}`}
                      className="mm-focus rounded-[8px] p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
                {t("next.emptyQuestions")}
                <button
                  type="button"
                  onClick={() => router.push("/mirror")}
                  className="mm-focus rounded-[6px] px-1 font-medium text-zinc-200 underline underline-offset-4 hover:text-white"
                >
                  {t("next.pickInCompare")}
                </button>
              </p>
            )}
          </div>

          {/* I'll try */}
          <div className="space-y-2.5">
            <p className="mm-label">{t("takeaway.agenda.myCue")}</p>
            <div className="grid gap-3">
              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-sky-200">{t("next.whenShort")}</span>
                <textarea
                  value={customWhenCue}
                  onChange={(e) => setCustomWhenCue(e.target.value)}
                  placeholder={chosenTrigger?.whenCue ?? ""}
                  rows={2}
                  className="mm-focus w-full resize-none rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3 text-sm leading-6 text-[#F4F5F7] placeholder:text-zinc-400"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-emerald-200">{t("next.thenShort")}</span>
                <textarea
                  value={customThenMove}
                  onChange={(e) => setCustomThenMove(e.target.value)}
                  placeholder={chosenTrigger?.thenMove ?? ""}
                  rows={2}
                  className="mm-focus w-full resize-none rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3 text-sm leading-6 text-[#F4F5F7] placeholder:text-zinc-400"
                />
              </label>
            </div>
            {chosenTrigger ? (
              <p className="text-[13px] leading-5 text-zinc-500">
                {t("takeaway.shiftLabel")}: {chosenTrigger.expectedShift}
              </p>
            ) : null}

            {analysis.triggers.length > 1 ? (
              <details className="group [&_summary::-webkit-details-marker]:hidden">
                <summary className="mm-focus inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] py-1 text-[13px] font-medium text-zinc-300 hover:text-[#F4F5F7]">
                  {t("next.otherWays")}
                  <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                </summary>
                <div role="radiogroup" aria-label={t("takeaway.triggerTitle")} className="mt-3 grid gap-2">
                  {analysis.triggers.map((tr) => {
                    const selected = chosenTriggerId === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          selectTrigger(tr.id);
                          setCustomWhenCue("");
                          setCustomThenMove("");
                        }}
                        className={`mm-focus w-full rounded-[12px] border p-3.5 text-left transition ${
                          selected
                            ? "border-emerald-400/60 bg-emerald-500/[0.07]"
                            : "border-white/[0.08] hover:border-white/25"
                        }`}
                      >
                        <span className="block text-[13px] text-zinc-400">
                          {t("next.whenShort")}: {tr.whenCue}
                        </span>
                        <span className="mt-1 block text-[15px] font-medium leading-6 text-[#F4F5F7]">
                          “{tr.thenMove}”
                        </span>
                      </button>
                    );
                  })}
                </div>
              </details>
            ) : null}
          </div>

          {/* Include topics */}
          {contestedItems.length > 0 ? (
            <div className="space-y-2 border-t border-white/[0.06] pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={includeTitles}
                  onChange={(e) => {
                    setIncludeTitles(e.target.checked);
                    if (!e.target.checked) setIncludeReasons(false);
                  }}
                  className="h-4 w-4 accent-sky-400"
                />
                {t("takeaway.agenda.includeTitles")}
              </label>
              {includeTitles ? (
                <label className="flex cursor-pointer items-center gap-2.5 pl-6 text-sm text-zinc-400">
                  <input
                    type="checkbox"
                    checked={includeReasons}
                    onChange={(e) => setIncludeReasons(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                  {t("takeaway.agenda.includeReasons")}
                </label>
              ) : null}
            </div>
          ) : null}

          <div>
            <button
              type="button"
              aria-expanded={showPreview}
              onClick={() => setShowPreview((v) => !v)}
              className="mm-focus rounded-[8px] py-1 text-[13px] font-medium text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline"
            >
              {showPreview ? t("takeaway.agenda.hidePreview") : t("takeaway.agenda.preview")}
            </button>
            {showPreview ? (
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-[12px] bg-[#0D1016] p-4 font-mono text-xs leading-5 text-zinc-300">
                {notesText}
              </pre>
            ) : null}
          </div>
        </div>
      </section>

      {/* 3. Where I saw it differently (audit trail — always kept) */}
      <section aria-labelledby="mm-contested-title" data-mm="contested-audit" className="mm-card space-y-4 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 id="mm-contested-title" className="text-[17px] font-semibold text-[#F4F5F7]">
            {t("takeaway.contestedTitle")}
          </h2>
          <p className="mm-help">{t("takeaway.contestedDesc")}</p>
        </div>
        {contestedItems.length > 0 ? (
          <ul className="space-y-2">
            {contestedItems.map((it) => (
              <li key={it.momentId} className="space-y-2 rounded-[12px] border border-white/[0.06] border-l-2 !border-l-amber-400/70 bg-[#0D1016] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[15px] font-medium text-[#F4F5F7]">{it.moment.title}</p>
                  <button
                    type="button"
                    onClick={() => jumpToMoment(it.momentId)}
                    className="mm-focus inline-flex items-center gap-1 rounded-[8px] px-2 py-1 font-mono text-xs tabular-nums text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  >
                    {it.moment.timestampStart}
                    <ArrowRightIcon className="h-3 w-3" />
                  </button>
                </div>
                <p className="text-sm leading-6 text-zinc-300">{renderTextWithCitations(it.reason)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[12px] border border-dashed border-white/[0.08] px-4 py-3 text-sm text-zinc-500">
            {t("next.noDisagreements")}
          </p>
        )}
      </section>
      </div>

      {/* 4. My conversation habits (collapsed) */}
      <details className="group mm-card [&_summary::-webkit-details-marker]:hidden">
        <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 sm:px-6">
          <span className="space-y-0.5">
            <span id="mm-you-title" className="block text-[17px] font-semibold text-[#F4F5F7]">
              {t("takeaway.r3.habitsTitle")}
            </span>
            <span className="block text-[13px] text-zinc-500">{t("takeaway.r3.habitsHint")}</span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180" />
        </summary>
      <section aria-labelledby="mm-you-title" className="space-y-4 border-t border-white/[0.06] p-5 sm:p-6">
        <div className="space-y-1">
          <p className="text-[15px] leading-7 text-zinc-300">{portrait.headline}</p>
          {portrait.signature ? <p className="text-sm leading-6 text-zinc-500">{portrait.signature}</p> : null}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <PortraitCard
            title={t("takeaway.strengths")}
            dot="bg-emerald-400"
            bullets={portrait.strengths}
            moments={analysis.moments}
            onJump={jumpToMoment}
          />
          <PortraitCard
            title={t("takeaway.pressures")}
            dot="bg-orange-400"
            bullets={portrait.pressures}
            moments={analysis.moments}
            onJump={jumpToMoment}
          />
          <PortraitCard
            title={t("takeaway.blindSpots")}
            dot="bg-sky-400"
            bullets={portrait.blindSpots}
            moments={analysis.moments}
            onJump={jumpToMoment}
          />
        </div>
        {portrait.openQuestions.length > 0 ? (
          <div className="mm-card space-y-2 p-5">
            <p className="mm-label">{t("takeaway.openQuestions")}</p>
            <ul className="space-y-1.5 text-sm leading-6 text-zinc-300">
              {portrait.openQuestions.map((q, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-zinc-500" aria-hidden="true">
                    ·
                  </span>
                  {q}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {touchedCount >= 1 ? (
          <button
            type="button"
            disabled={isRecomposing}
            onClick={() => void recomposePortrait()}
            className="mm-cta-ghost mm-focus !min-h-10 !text-sm disabled:opacity-50"
          >
            <RotateCcwIcon className={`h-4 w-4 ${isRecomposing ? "animate-spin" : ""}`} />
            {isRecomposing ? t("takeaway.recomposing") : t("takeaway.recompose", { n: touchedCount })}
          </button>
        ) : (
          <p className="mm-help">{t("takeaway.recomposeHint")}</p>
        )}
      </section>
      </details>

      {/* Moment by moment + my notes */}
      <details className="group mm-card [&_summary::-webkit-details-marker]:hidden">
        <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 text-[15px] font-medium text-zinc-200 hover:text-[#F4F5F7]">
          {t("takeaway.journey.title")}
          <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {analysis.moments.map((m, i) => {
            const stance = reflections[m.id]?.stance ?? "unset";
            const marked = m.turnIds.some((id) => markedSet.has(id)) || alignedSet.has(m.id);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => jumpToMoment(m.id)}
                  className="mm-focus flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-left transition hover:bg-white/[0.02]"
                >
                  <span className="text-xs tabular-nums text-zinc-500">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">{m.title}</span>
                  <span className={`text-xs ${marked ? "text-sky-300" : "text-zinc-500"}`}>
                    {marked ? t("takeaway.journey.pinned") : t("takeaway.journey.notRecalled")}
                  </span>
                  <span className="text-xs text-zinc-400">
                    {stance === "unset" ? t("takeaway.journey.pending") : t(STANCE_KEY[stance])}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {myNotes.length > 0 ? (
          <div className="space-y-2 border-t border-white/[0.06] p-5">
            <p className="mm-label">{t("next.myNotes", { n: myNotes.length })}</p>
            <ul className="space-y-1.5">
              {myNotes.map((n) => (
                <li key={n.turnId} className="flex gap-3 text-sm leading-6">
                  <span className="shrink-0 font-mono text-xs tabular-nums leading-6 text-zinc-500">
                    {n.turn?.timestamp ?? ""}
                  </span>
                  <span className="text-zinc-300">{n.text}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </details>

      {/* 4. 30-second check-in */}
      <section aria-labelledby="mm-checkin-title" className="mm-card space-y-4 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 id="mm-checkin-title" className="text-lg font-semibold text-[#F4F5F7]">
            {t("takeaway.checkinTitle")}
          </h2>
          <p className="mm-help">{t("takeaway.checkinDesc")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="mm-checkin-title" className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["tried", t("takeaway.outcomeTried")],
              ["missed", t("takeaway.outcomeMissed")],
              ["no-chance", t("takeaway.outcomeNoChance")],
            ] as const
          ).map(([value, label]) => {
            const selected = checkIn.outcome === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setCheckIn({ outcome: value, saved: false })}
                className={`mm-focus min-h-12 rounded-[12px] border px-4 text-left text-sm font-medium transition ${
                  selected
                    ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-100"
                    : "border-white/[0.08] text-zinc-300 hover:border-white/25"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <textarea
          value={checkIn.note}
          onChange={(e) => setCheckIn({ note: e.target.value, saved: false })}
          placeholder={t("takeaway.checkinPlaceholder")}
          aria-label={t("takeaway.checkinPlaceholder")}
          rows={2}
          className="mm-focus w-full resize-none rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3.5 text-sm leading-6 text-[#F4F5F7] placeholder:text-zinc-500"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={checkIn.outcome === "unset"}
            onClick={() => setCheckIn({ saved: true })}
            className="mm-cta mm-focus !min-h-10 !text-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("takeaway.checkinSave")}
          </button>
          {checkIn.saved ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-300">
              <CheckIcon className="h-4 w-4" />
              {t("takeaway.checkinSaved")}
            </span>
          ) : null}
        </div>

        <details className="group border-t border-white/[0.06] pt-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="mm-focus inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] py-1 text-[13px] font-medium text-zinc-300 hover:text-[#F4F5F7]">
            {t("takeaway.followUpDrawer")}
            <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 space-y-3">
            <textarea
              value={followUpTranscript}
              onChange={(e) => setFollowUpTranscript(e.target.value)}
              placeholder={t("takeaway.followUpPlaceholder")}
              aria-label={t("takeaway.followUpPlaceholder")}
              rows={5}
              className="mm-focus w-full resize-y rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3.5 text-sm leading-6 text-zinc-200 placeholder:text-zinc-500"
            />
            <button
              type="button"
              disabled={isCheckingFollowUp || !chosenTrigger || !followUpTranscript.trim()}
              onClick={() => void checkFollowUp()}
              className="mm-cta-ghost mm-focus !min-h-10 !text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isCheckingFollowUp ? t("takeaway.followUpChecking") : t("takeaway.followUpRun")}
            </button>
            {followUpReport ? (
              <div className="space-y-2.5 rounded-[12px] bg-[#0D1016] p-4" aria-live="polite">
                <p
                  className={`text-sm font-medium ${
                    followUpReport.appeared ? "text-emerald-300" : "text-orange-300"
                  }`}
                >
                  {followUpReport.appeared ? t("takeaway.appeared") : t("takeaway.notDetected")}
                </p>
                {followUpReport.evidenceQuotes.length > 0 ? (
                  <ul className="flex flex-col gap-1.5">
                    {followUpReport.evidenceQuotes.map((q, i) => (
                      <li key={i} className="mm-bubble mm-bubble-other !max-w-full text-sm">
                        “{q}”
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="text-sm leading-6 text-zinc-300">{followUpReport.reflectionPrompt}</p>
                <p className="text-[13px] leading-5 text-zinc-500">{followUpReport.portraitDelta.note}</p>
              </div>
            ) : null}
          </div>
        </details>
      </section>

      {/* 5. Research-only: survey + log */}
      {isResearchMode ? (
        <section aria-labelledby="mm-research-title" className="mm-card space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mm-research-title" className="text-[15px] font-semibold text-[#F4F5F7]">
              {t("probe.generalTitle")}
            </h2>
            <span className="text-[13px] tabular-nums text-zinc-500">
              {answeredProbe} / {PROBE_KEYS.length}
            </span>
          </div>
          <div className="space-y-3">
            {PROBE_KEYS.map((key) => {
              const current = postProbe[key];
              const labelId = `takeaway-probe-${key}`;
              return (
                <div key={key} className="space-y-3 rounded-[12px] bg-[#0D1016] p-4">
                  <p id={labelId} className="text-sm leading-6 text-zinc-200">
                    {t(`probe.${key}`)}
                  </p>
                  <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-7 gap-1.5">
                    {LIKERT_VALUES.map((val, idx) => {
                      const selected = current === val;
                      return (
                        <button
                          key={val}
                          ref={(el) => {
                            if (!probeRefs.current[key]) probeRefs.current[key] = [];
                            probeRefs.current[key][idx] = el;
                          }}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          tabIndex={selected || (current === null && idx === 0) ? 0 : -1}
                          onClick={() => setPostProbeItem(key, val)}
                          onKeyDown={(e) => onProbeKey(key, idx, e)}
                          className={`mm-focus-recall h-10 rounded-[10px] border text-sm tabular-nums transition ${
                            selected
                              ? "border-sky-400 bg-sky-500/20 font-semibold text-[#F4F5F7]"
                              : "border-white/[0.08] text-zinc-300 hover:border-white/25"
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>{t("probe.low")}</span>
                    <span>{t("probe.high")}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
            <button type="button" onClick={handleExportLog} className="mm-cta-ghost mm-focus !min-h-10 !text-sm">
              {exportedLog ? <CheckIcon className="h-4 w-4 text-emerald-300" /> : <DownloadIcon className="h-4 w-4" />}
              {exportedLog ? t("study.exportedLog") : t("study.exportLogBtn")}
            </button>
            {answeredProbe < PROBE_KEYS.length ? (
              <span className="text-[13px] text-amber-300">
                {t("probe.unanswered", { n: PROBE_KEYS.length - answeredProbe })}
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Bottom bar */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-white/[0.06] bg-[#0A0B0D]/90 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push("/mirror")}
            className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">{t("takeaway.back")}</span>
          </button>
          {confirmNew ? (
            <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={t("next.startAnother")}>
              <span className="text-[13px] text-zinc-400">{t("home.resumeConfirm")}</span>
              <button
                type="button"
                onClick={() => setConfirmNew(false)}
                className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
              >
                {t("home.resumeConfirmNo")}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSession();
                  router.push("/");
                }}
                className="mm-cta mm-focus !min-h-9 !px-3 !text-[13px]"
              >
                {t("home.resumeConfirmYes")}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmNew(true)} className="mm-cta mm-focus">
              <RotateCcwIcon className="h-4 w-4" />
              {t("next.startAnother")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PortraitCard({
  title,
  dot,
  bullets,
  moments,
  onJump,
}: {
  title: string;
  dot: string;
  bullets: EvidenceBullet[];
  moments: Moment[];
  onJump: (momentId: string) => void;
}) {
  return (
    <div className="mm-card space-y-3 p-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#F4F5F7]">
        <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
        {title}
      </p>
      {bullets.length > 0 ? (
        <ul className="space-y-3">
          {bullets.map((b, idx) => (
            <li key={idx} className="space-y-1.5 text-sm leading-6 text-zinc-300">
              <p>{b.text}</p>
              {b.evidenceMomentIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {b.evidenceMomentIds.map((id) => {
                    const m = moments.find((x) => x.id === id);
                    if (!m) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onJump(id)}
                        title={m.title}
                        aria-label={`${m.timestampStart} ${m.title}`}
                        className="mm-focus inline-flex items-center rounded-full border border-white/[0.10] px-2 py-0.5 font-mono text-xs tabular-nums text-zinc-400 transition hover:border-white/30 hover:text-zinc-200"
                      >
                        {m.timestampStart}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">—</p>
      )}
    </div>
  );
}
