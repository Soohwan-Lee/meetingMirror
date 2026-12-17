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
  type EvidenceBullet,
  type Moment,
  type MomentStance,
} from "@/lib/meetingmirror";
import { PORTRAIT_CATEGORY_KEY, STANCE_KEY } from "./lib";
import { StanceDot } from "./primitives";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CitationIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  NoteIcon,
  PinIcon,
  RotateCcwIcon,
  XIcon,
} from "./icons";

function renderTextWithCitations(text: string): ReactNode {
  const matches = Array.from(text.matchAll(CITATION_TOKEN_RE));
  if (matches.length === 0) return text;

  const parts: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((match, idx) => {
    const start = match.index ?? 0;
    if (start > cursor) {
      parts.push(text.slice(cursor, start));
    }
    parts.push(
      <span
        key={`${start}-${idx}`}
        className="mx-0.5 inline-flex items-center gap-1 rounded-[4px] border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 align-baseline font-mono text-[10px] font-semibold text-amber-200"
      >
        <CitationIcon className="h-2.5 w-2.5" />
        <span className="tabular-nums">{match[1]}</span>
      </span>,
    );
    cursor = start + match[0].length;
  });

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts;
}

function buildPocketAgendaText(params: {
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
  const {
    format,
    lang,
    meetingTitle,
    bridges,
    whenCue,
    thenMove,
    contested,
    includeTitles,
    includeReasons,
  } = params;

  const ko = lang === "ko";
  const lines: string[] = [];

  if (format === "markdown") {
    lines.push(
      ko ? `## 다음 회의 — ${meetingTitle}` : `## Next meeting — ${meetingTitle}`,
    );
    if (bridges.length > 0) {
      lines.push("", ko ? "**이렇게 시작하기**" : "**Open with**");
      bridges.forEach((b, idx) => {
        lines.push(`${idx + 1}. ${b.text}`);
      });
    }
    if (whenCue || thenMove) {
      lines.push("", ko ? "**나의 신호**" : "**My cue**");
      lines.push(`- ${ko ? "언제" : "When"}: ${whenCue || "—"}`);
      lines.push(`- ${ko ? "이렇게 말하기" : "Then say"}: "${thenMove || "—"}"`);
    }
    if (includeTitles && contested.length > 0) {
      lines.push(
        "",
        ko ? "**다시 짚을 것** _(선택)_" : "**Revisit** _(optional)_",
      );
      contested.forEach((item) => {
        const suffix =
          includeReasons && item.reason ? ` — ${item.reason}` : "";
        lines.push(`- ${item.timestamp} ${item.title}${suffix}`);
      });
    }
    lines.push(
      "",
      ko ? "_MeetingMirror로 정리됨_" : "_Prepared with MeetingMirror_",
    );
    return lines.join("\n");
  }

  lines.push(
    ko ? `*다음 회의 — ${meetingTitle}*` : `*Next meeting — ${meetingTitle}*`,
  );
  if (bridges.length > 0) {
    lines.push("", ko ? "*이렇게 시작하기*" : "*Open with*");
    bridges.forEach((b) => {
      lines.push(`• ${b.text}`);
    });
  }
  if (whenCue || thenMove) {
    lines.push("", ko ? "*나의 신호*" : "*My cue*");
    lines.push(`• ${ko ? "언제" : "When"}: ${whenCue || "—"}`);
    lines.push(`• ${ko ? "이렇게 말하기" : "Then say"}: "${thenMove || "—"}"`);
  }
  if (includeTitles && contested.length > 0) {
    lines.push("", ko ? "*다시 짚을 것*" : "*Revisit*");
    contested.forEach((item) => {
      const suffix = includeReasons && item.reason ? ` — ${item.reason}` : "";
      lines.push(`• ${item.timestamp} ${item.title}${suffix}`);
    });
  }
  return lines.join("\n");
}

function stanceChipClasses(stance: Exclude<MomentStance, "unset">): string {
  if (stance === "confirmed") {
    return "border-emerald-400/35 bg-emerald-500/15 text-emerald-200";
  }
  if (stance === "intent-gap") {
    return "border-sky-400/35 bg-sky-500/15 text-sky-200";
  }
  return "border-amber-400/35 bg-amber-500/15 text-amber-200";
}

function BulletSection({
  title,
  accentClass,
  bullets,
  moments,
  onJumpToMoment,
}: {
  title: string;
  accentClass: string;
  bullets: EvidenceBullet[];
  moments: Moment[];
  onJumpToMoment: (momentId: string) => void;
}) {
  if (bullets.length === 0) return null;
  return (
    <div
      className={`space-y-2.5 rounded-[10px] border border-white/[0.08] border-t-2 bg-[#0D1016] p-4 ${accentClass}`}
    >
      <p className="mm-eyebrow">{title}</p>
      <ul className="space-y-2.5">
        {bullets.map((bullet, idx) => (
          <li
            key={idx}
            className="rounded-[8px] border border-white/[0.07] bg-[#121620] p-3 text-sm leading-6 text-zinc-200"
          >
            <p>{bullet.text}</p>
            {bullet.evidenceMomentIds.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {bullet.evidenceMomentIds.map((id) => {
                  const mIdx = moments.findIndex((m) => m.id === id);
                  const m = moments[mIdx];
                  if (!m) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onJumpToMoment(id)}
                      title={m.title}
                      className="mm-focus tabular-nums inline-flex items-center gap-1 rounded-[4px] border border-orange-400/35 bg-orange-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-300 transition hover:border-orange-400/60"
                    >
                      <span>#{mIdx + 1}</span>
                      <span>·</span>
                      <span>{m.timestampStart}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

const PROBE_KEYS: Array<keyof PostProbeState> = ["G1", "G2", "G3"];
const LIKERT_VALUES: LikertValue[] = [1, 2, 3, 4, 5, 6, 7];

export function TakeawayView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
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
    studyCondition,
    participantId,
    focusPerson,
    buildStudyTelemetryExport,
    resetSession,
  } = useMeetingMirror();

  const [showAllJourney, setShowAllJourney] = useState(false);
  const [agendaFormat, setAgendaFormat] = useState<"markdown" | "slack">(
    "markdown",
  );
  const [includeContestedTitles, setIncludeContestedTitles] = useState(false);
  const [includeMyReasons, setIncludeMyReasons] = useState(false);
  const [agendaCopiedFormat, setAgendaCopiedFormat] = useState<
    "markdown" | "slack" | null
  >(null);
  const [showAgendaPreview, setShowAgendaPreview] = useState(false);
  const [exportedLog, setExportedLog] = useState(false);

  const agendaCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportLogTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const probeRadioRefs = useRef<Record<string, Array<HTMLButtonElement | null>>>(
    {},
  );

  useEffect(() => {
    if (!analysis) {
      router.replace("/");
    }
  }, [analysis, router]);

  useEffect(() => {
    return () => {
      if (agendaCopyTimerRef.current) clearTimeout(agendaCopyTimerRef.current);
      if (exportLogTimerRef.current) clearTimeout(exportLogTimerRef.current);
    };
  }, []);

  const effectiveWhenCue =
    customWhenCue.trim() || chosenTrigger?.whenCue || "";
  const effectiveThenMove =
    customThenMove.trim() || chosenTrigger?.thenMove || "";

  const contestedItems = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(reflections)
      .filter(([, r]) => r.stance === "contested")
      .map(([momentId, r]) => {
        const moment = analysis.moments.find((m) => m.id === momentId) ?? null;
        return {
          moment,
          momentId,
          reason:
            r.context.trim() || r.intent.trim() || t("takeaway.contestedNoReason"),
        };
      })
      .filter(
        (
          item,
        ): item is { moment: Moment; momentId: string; reason: string } =>
          item.moment !== null,
      );
  }, [analysis, reflections, t]);

  const agendaText = useMemo(() => {
    if (!analysis) return "";
    return buildPocketAgendaText({
      format: agendaFormat,
      lang,
      meetingTitle: analysis.meetingTitle,
      bridges: carriedBridges.slice(0, 3),
      whenCue: effectiveWhenCue,
      thenMove: effectiveThenMove,
      contested: contestedItems.map((item) => ({
        timestamp: item.moment.timestampStart,
        title: item.moment.title,
        reason: item.reason,
      })),
      includeTitles: includeContestedTitles,
      includeReasons: includeContestedTitles && includeMyReasons,
    });
  }, [
    analysis,
    agendaFormat,
    lang,
    carriedBridges,
    effectiveWhenCue,
    effectiveThenMove,
    contestedItems,
    includeContestedTitles,
    includeMyReasons,
  ]);

  if (!analysis || !calibration) return null;

  const portrait = analysis.collaboratorPortrait;
  const touchedCount = touchedSinceCompose.size;

  const markedTurnSet = new Set(prediction.markedTurnIds);
  const alignedMomentSet = new Set(calibration.alignedMomentIds);
  const calibratedMomentsCount = analysis.moments.filter(
    (m) => (reflections[m.id]?.stance ?? "unset") !== "unset",
  ).length;
  const visibleJourneyMoments = showAllJourney
    ? analysis.moments
    : analysis.moments.slice(0, 6);

  const nonEmptyPinJots = Object.entries(pinJots)
    .filter(([, text]) => text.trim().length > 0)
    .map(([turnId, jot]) => ({
      turn: parsedTranscript.turns.find((tr) => tr.id === turnId) ?? null,
      turnId,
      jot: jot.trim(),
    }));

  const nonEmptySelfNotes = Object.entries(selfFlaggedNotes)
    .filter(([, text]) => text.trim().length > 0)
    .map(([turnId, note]) => ({
      turn: parsedTranscript.turns.find((tr) => tr.id === turnId) ?? null,
      turnId,
      note: note.trim(),
    }));

  const hasAgendaContent =
    carriedBridges.length > 0 ||
    Boolean(effectiveWhenCue) ||
    Boolean(effectiveThenMove) ||
    (includeContestedTitles && contestedItems.length > 0);

  const answeredProbeCount = PROBE_KEYS.filter(
    (k) => postProbe[k] !== null,
  ).length;
  const unansweredProbeCount = PROBE_KEYS.length - answeredProbeCount;

  function jumpToMoment(momentId: string) {
    setActiveMomentId(momentId);
    router.push("/mirror");
  }

  async function handleCopyAgenda() {
    if (!hasAgendaContent || !agendaText) return;
    try {
      await navigator.clipboard.writeText(agendaText);
      const copiedFmt = agendaFormat;
      setAgendaCopiedFormat(copiedFmt);
      setIncludeContestedTitles(false);
      setIncludeMyReasons(false);
      if (agendaCopyTimerRef.current) clearTimeout(agendaCopyTimerRef.current);
      agendaCopyTimerRef.current = setTimeout(() => {
        setAgendaCopiedFormat(null);
      }, 2000);
    } catch {
      setShowAgendaPreview(true);
    }
  }

  function handleExportStudyLog() {
    const payload = buildStudyTelemetryExport();
    const condPart = studyCondition ?? "free";
    const idRaw = participantId.trim() || focusPerson.trim() || "session";
    const idPart =
      idRaw
        .toLowerCase()
        .replace(/[^a-z0-9가-힣]+/g, "-")
        .replace(/^-+|-+$/g, "") || "session";
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `meetingmirror-study-${condPart}-${idPart}-${dateStr}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setExportedLog(true);
    if (exportLogTimerRef.current) clearTimeout(exportLogTimerRef.current);
    exportLogTimerRef.current = setTimeout(() => {
      setExportedLog(false);
    }, 2000);
  }

  function handleProbeKeyDown(
    keyName: keyof PostProbeState,
    idx: number,
    e: React.KeyboardEvent<HTMLButtonElement>,
  ) {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = Math.min(LIKERT_VALUES.length - 1, idx + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = Math.max(0, idx - 1);
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = LIKERT_VALUES.length - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    setPostProbeItem(keyName, LIKERT_VALUES[nextIdx]);
    probeRadioRefs.current[keyName]?.[nextIdx]?.focus();
  }

  const probeCardBody = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="mm-eyebrow text-sky-300">{t("probe.generalTitle")}</p>
        <span className="tabular-nums font-mono text-xs text-zinc-300">
          {answeredProbeCount}/{PROBE_KEYS.length}
        </span>
      </div>

      <div className="space-y-4">
        {PROBE_KEYS.map((probeKey) => {
          const currentVal = postProbe[probeKey];
          const labelId = `takeaway-probe-${probeKey}`;
          return (
            <div
              key={probeKey}
              className="space-y-2 rounded-[8px] border border-white/[0.07] bg-[#0C0E13] p-3.5"
            >
              <p id={labelId} className="text-xs leading-5 text-zinc-200">
                <span className="mr-1.5 font-mono text-[10px] font-semibold text-sky-300">
                  {probeKey}
                </span>
                {t(`probe.${probeKey}`)}
              </p>

              <div
                role="radiogroup"
                aria-labelledby={labelId}
                className="grid grid-cols-7 gap-1.5"
              >
                {LIKERT_VALUES.map((val, valIdx) => {
                  const selected = currentVal === val;
                  const tabbable =
                    selected || (currentVal === null && valIdx === 0);
                  return (
                    <button
                      key={val}
                      ref={(el) => {
                        if (!probeRadioRefs.current[probeKey]) {
                          probeRadioRefs.current[probeKey] = [];
                        }
                        probeRadioRefs.current[probeKey][valIdx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={tabbable ? 0 : -1}
                      onClick={() => setPostProbeItem(probeKey, val)}
                      onKeyDown={(e) =>
                        handleProbeKeyDown(probeKey, valIdx, e)
                      }
                      className={`mm-focus-recall h-9 rounded-[6px] border font-mono text-xs tabular-nums transition ${
                        selected
                          ? "border-sky-400 bg-sky-500/20 font-semibold text-[#F4F5F7]"
                          : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span>1 · {t("probe.low")}</span>
                <span>7 · {t("probe.high")}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="mm-eyebrow text-emerald-400">{t("takeaway.eyebrow")}</p>
          <h1 className="font-display text-[26px] leading-[1.12] font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px]">
            {t("takeaway.title")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[6px] border border-white/[0.1] bg-[#11141B] px-2.5 py-1.5 font-mono text-[11px] font-medium text-zinc-200">
            {t("lens.chip", { name: analysis.focusPerson })}
          </span>
          <span className="tabular-nums rounded-[6px] border border-white/[0.08] bg-[#11141B] px-3 py-1.5 font-mono text-xs text-zinc-300">
            {t("takeaway.calibrationRecap")}:{" "}
            {t("mirror.gapOverlapCounts", {
              aligned: calibration.alignedMomentIds.length,
              blind: calibration.blindSpotMomentIds.length,
              self: calibration.selfFlaggedTurnIds.length,
            })}
          </span>
        </div>
      </div>

      {/* 2. Collapsible Calibration Journey Strip (default collapsed) */}
      <details className="group obsidian-panel overflow-hidden rounded-[12px] [&_summary::-webkit-details-marker]:hidden">
        <summary className="mm-focus flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-white/[0.02] sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="mm-eyebrow text-zinc-300">
              {t("takeaway.journey.title")}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
              {t("takeaway.journey.summary", {
                pins: prediction.markedTurnIds.length,
                dissent: calibration.observedDissentCount,
                calibrated: calibratedMomentsCount,
                total: analysis.moments.length,
              })}
            </span>
            <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
          </div>
        </summary>

        {analysis.moments.length > 0 ? (
          <div>
            {/* Desktop 4-col table */}
            <div className="hidden md:block">
              <div className="grid grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] border-y border-white/[0.08] bg-[#0D1016]">
                <div className="px-4 py-3">
                  <p className="mm-eyebrow">{t("takeaway.journey.moment")}</p>
                </div>
                <div className="relative border-l border-white/[0.06] px-4 py-3">
                  <p className="mm-eyebrow text-sky-300">
                    {t("takeaway.journey.pre")}
                  </p>
                  <p className="tabular-nums mt-0.5 font-mono text-[11px] text-zinc-300">
                    {prediction.markedTurnIds.length} {t("predict.check.pins")}
                  </p>
                  <ArrowRightIcon className="pointer-events-none absolute -right-1.5 top-1/2 z-10 h-3 w-3 -translate-y-1/2 bg-[#0D1016] text-zinc-400" />
                </div>
                <div className="relative border-l border-white/[0.06] px-4 py-3">
                  <p className="mm-eyebrow text-orange-300">
                    {t("takeaway.journey.revealed")}
                  </p>
                  <p className="tabular-nums mt-0.5 font-mono text-[11px] text-zinc-300">
                    {calibration.alignedMomentIds.length} /{" "}
                    {analysis.moments.length}
                  </p>
                  <ArrowRightIcon className="pointer-events-none absolute -right-1.5 top-1/2 z-10 h-3 w-3 -translate-y-1/2 bg-[#0D1016] text-zinc-400" />
                </div>
                <div className="border-l border-white/[0.06] px-4 py-3">
                  <p className="mm-eyebrow text-emerald-300">
                    {t("takeaway.journey.calibrated")}
                  </p>
                  <p className="tabular-nums mt-0.5 font-mono text-[11px] text-zinc-300">
                    {calibratedMomentsCount} / {analysis.moments.length}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {visibleJourneyMoments.map((m, idx) => {
                  const isAligned = alignedMomentSet.has(m.id);
                  const isPinned =
                    m.turnIds.some((tid) => markedTurnSet.has(tid)) ||
                    isAligned;
                  const stance = reflections[m.id]?.stance ?? "unset";

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => jumpToMoment(m.id)}
                      className="mm-focus grid w-full grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] items-center text-left transition hover:bg-white/[0.025]"
                    >
                      <div className="min-w-0 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-mono text-[11px] font-semibold text-zinc-400">
                            #{String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="truncate text-xs font-medium text-[#F4F5F7]">
                            {m.title}
                          </span>
                        </div>
                        <p className="tabular-nums mt-0.5 font-mono text-[10px] text-zinc-400">
                          {m.timestampStart}–{m.timestampEnd}
                        </p>
                      </div>

                      <div className="border-l border-white/[0.06] px-4 py-3">
                        {isPinned ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-200">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-1 ring-white/80"
                            />
                            <span>{t("takeaway.journey.pinned")}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-400">
                            — {t("takeaway.journey.notRecalled")}
                          </span>
                        )}
                      </div>

                      <div className="border-l border-white/[0.06] px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            isAligned
                              ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                              : "border-orange-400/30 bg-orange-500/15 text-orange-300"
                          }`}
                        >
                          {isAligned
                            ? t("inspector.badgeAligned")
                            : t("inspector.badgeBlindSpot")}
                        </span>
                      </div>

                      <div className="border-l border-white/[0.06] px-4 py-3">
                        {stance !== "unset" ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${stanceChipClasses(stance)}`}
                          >
                            <StanceDot stance={stance} />
                            <span>{t(STANCE_KEY[stance])}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-[4px] border border-dashed border-white/20 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                            <span>{t("takeaway.journey.pending")}</span>
                            <span>·</span>
                            <span className="text-zinc-200">
                              {t("takeaway.journey.resolve")}
                            </span>
                            <ArrowRightIcon className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile vertical step cards */}
            <div className="space-y-2.5 border-t border-white/[0.08] p-3 md:hidden">
              {visibleJourneyMoments.map((m, idx) => {
                const isAligned = alignedMomentSet.has(m.id);
                const isPinned =
                  m.turnIds.some((tid) => markedTurnSet.has(tid)) || isAligned;
                const stance = reflections[m.id]?.stance ?? "unset";

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => jumpToMoment(m.id)}
                    className="mm-focus w-full rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3 text-left transition hover:border-white/25"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#F4F5F7]">
                        <span className="tabular-nums mr-1.5 font-mono text-[11px] text-zinc-400">
                          #{String(idx + 1).padStart(2, "0")}
                        </span>
                        {m.title}
                      </span>
                      <span className="tabular-nums shrink-0 font-mono text-[10px] text-zinc-400">
                        {m.timestampStart}
                      </span>
                    </div>

                    <div className="mt-2.5 ml-1.5 space-y-2 border-l-2 border-white/[0.1] pl-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="mm-eyebrow text-sky-300">
                          {t("takeaway.journey.pre")}
                        </span>
                        {isPinned ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-sky-200">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full bg-sky-400 ring-1 ring-white/80"
                            />
                            {t("takeaway.journey.pinned")}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400">
                            {t("takeaway.journey.notRecalled")}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="mm-eyebrow text-orange-300">
                          {t("takeaway.journey.revealed")}
                        </span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isAligned
                              ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                              : "border-orange-400/30 bg-orange-500/15 text-orange-300"
                          }`}
                        >
                          {isAligned
                            ? t("inspector.badgeAligned")
                            : t("inspector.badgeBlindSpot")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="mm-eyebrow text-emerald-300">
                          {t("takeaway.journey.calibrated")}
                        </span>
                        {stance !== "unset" ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${stanceChipClasses(stance)}`}
                          >
                            <StanceDot stance={stance} />
                            <span>{t(STANCE_KEY[stance])}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-[4px] border border-dashed border-white/20 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {t("takeaway.journey.pending")} ·{" "}
                            {t("takeaway.journey.resolve")}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {analysis.moments.length > 6 && !showAllJourney ? (
              <div className="border-t border-white/[0.06] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setShowAllJourney(true)}
                  className="mm-focus rounded-[6px] px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-300 transition hover:bg-white/[0.04] hover:text-[#F4F5F7]"
                >
                  {t("takeaway.journey.showMore", {
                    n: analysis.moments.length - 6,
                  })}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </details>

      {/* 3. Action Blueprint (left) | Sticky Next-Meeting Pocket Agenda Card (right) */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)]">
        {/* Left: Action Blueprint */}
        <section className="obsidian-panel space-y-4 rounded-[12px] p-5">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#F4F5F7]">
              {t("takeaway.triggerTitle")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#8B92A2]">
              {t("takeaway.triggerDesc")}
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label={t("takeaway.triggerTitle")}
            className="space-y-3"
          >
            {analysis.triggers.map((tr) => {
              const selected = chosenTriggerId === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectTrigger(tr.id)}
                  className={`mm-focus studio-ease w-full rounded-[10px] border p-4 text-left transition-all duration-150 ${
                    selected
                      ? "border-white/50 bg-[#171B26] shadow-[inset_2px_0_0_#34D399]"
                      : "border-white/[0.08] bg-[#0D1016] hover:border-white/25"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-[4px] border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {t("takeaway.whenLabel")}
                    </span>
                    <span className="rounded-[4px] bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                      {t(PORTRAIT_CATEGORY_KEY[tr.motivatedByPortraitBullet])}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-zinc-200">
                    {tr.whenCue}
                  </p>

                  <div className="my-2.5 flex items-center gap-2 text-emerald-400">
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                    <span className="rounded-[4px] border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      {t("takeaway.thenLabel")}
                    </span>
                  </div>

                  <p className="font-display text-base font-semibold leading-6 text-[#F4F5F7]">
                    “{tr.thenMove}”
                  </p>
                  <p className="mt-2 text-[11px] leading-4 text-zinc-400">
                    {t("takeaway.shiftLabel")}: {tr.expectedShift}
                  </p>
                </button>
              );
            })}
          </div>

          {chosenTrigger ? (
            <div className="space-y-3 border-t border-white/[0.08] pt-4">
              <label className="block">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                  {t("takeaway.whenLabel")}
                </span>
                <input
                  type="text"
                  value={customWhenCue}
                  onChange={(e) => setCustomWhenCue(e.target.value)}
                  className="mm-focus mt-1 h-9 w-full rounded-[8px] border border-white/[0.1] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] focus:border-white/40"
                />
              </label>
              <label className="block">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  {t("takeaway.thenLabel")}
                </span>
                <textarea
                  value={customThenMove}
                  onChange={(e) => setCustomThenMove(e.target.value)}
                  className="mm-focus mt-1 h-20 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] focus:border-white/40"
                />
              </label>
            </div>
          ) : null}
        </section>

        {/* Right: Sticky Next-Meeting Pocket Agenda Card */}
        <section className="obsidian-panel overflow-hidden rounded-[12px] lg:sticky lg:top-[72px] lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3.5">
            <span className="mm-eyebrow">{t("takeaway.agenda.eyebrow")}</span>
            <div
              className="mm-seg"
              role="group"
              aria-label={t("takeaway.agenda.eyebrow")}
            >
              <button
                type="button"
                aria-pressed={agendaFormat === "markdown"}
                onClick={() => setAgendaFormat("markdown")}
                className="mm-focus"
              >
                {t("takeaway.agenda.markdown")}
              </button>
              <button
                type="button"
                aria-pressed={agendaFormat === "slack"}
                onClick={() => setAgendaFormat("slack")}
                className="mm-focus"
              >
                {t("takeaway.agenda.slack")}
              </button>
            </div>
          </div>

          <div className="space-y-4 bg-[radial-gradient(ellipse_at_top_right,rgba(249,115,22,0.05),transparent_60%)] p-5">
            <p className="font-mono text-[11px] text-zinc-400">
              {analysis.meetingTitle} ·{" "}
              {t("lens.chip", { name: analysis.focusPerson })}
            </p>

            {/* §1 Open with */}
            <div className="space-y-2">
              <p className="mm-eyebrow text-orange-300">
                {t("takeaway.agenda.openWith")}
              </p>
              {carriedBridges.length > 0 ? (
                <ul className="space-y-2">
                  {carriedBridges.slice(0, 3).map((bridge, idx) => (
                    <li
                      key={bridge.hotspotId}
                      className="flex items-start gap-2.5 rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 py-2.5"
                    >
                      <span className="tabular-nums mt-0.5 shrink-0 font-mono text-[11px] font-semibold text-orange-300">
                        Q{idx + 1}
                      </span>
                      <p className="min-w-0 flex-1 text-sm leading-6 text-zinc-100">
                        {bridge.text}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeCarriedBridge(bridge.hotspotId)}
                        aria-label={`${t("mirror.carryUndo")} Q${idx + 1}`}
                        className="mm-focus inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100 max-md:h-9 max-md:w-9"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-dashed border-white/[0.12] bg-[#0C0E13] px-3.5 py-3 text-xs text-zinc-400">
                  <span>{t("takeaway.agenda.emptyBridge")}</span>
                  <button
                    type="button"
                    onClick={() => router.push("/mirror")}
                    className="mm-focus inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 font-semibold text-orange-300 underline-offset-2 hover:underline"
                  >
                    <span>{t("takeaway.agenda.pickStep3")}</span>
                    <ArrowRightIcon className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* §2 My cue */}
            <div className="space-y-2">
              <p className="mm-eyebrow text-emerald-300">
                {t("takeaway.agenda.myCue")}
              </p>
              <div className="space-y-2 rounded-[8px] border border-white/[0.08] bg-[#0D1016] p-3.5">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0 rounded-[4px] border border-sky-400/30 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    {t("takeaway.whenLabel")}
                  </span>
                  <p className="text-xs leading-5 text-zinc-200">
                    {effectiveWhenCue || "—"}
                  </p>
                </div>
                <div className="flex items-start gap-2 border-t border-white/[0.06] pt-2">
                  <span className="mt-0.5 shrink-0 rounded-[4px] border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    {t("takeaway.thenLabel")}
                  </span>
                  <p className="font-display text-sm font-semibold leading-6 text-[#F4F5F7]">
                    {effectiveThenMove ? `“${effectiveThenMove}”` : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* §3 Revisit (optional) — only when contestedItems exist */}
            {contestedItems.length > 0 ? (
              <div className="space-y-3 rounded-[8px] border border-amber-400/20 bg-amber-500/[0.04] p-3.5">
                <p className="mm-eyebrow text-amber-300">
                  {t("takeaway.agenda.revisit")}
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      id="agenda-include-titles-label"
                      className="text-xs text-zinc-200"
                    >
                      {t("takeaway.agenda.includeTitles")}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={includeContestedTitles}
                      aria-labelledby="agenda-include-titles-label"
                      onClick={() => {
                        const next = !includeContestedTitles;
                        setIncludeContestedTitles(next);
                        if (!next) setIncludeMyReasons(false);
                      }}
                      className={`mm-focus inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                        includeContestedTitles
                          ? "border-amber-400/70 bg-amber-500/30"
                          : "border-white/[0.14] bg-[#0B0D12]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                          includeContestedTitles
                            ? "translate-x-4 bg-amber-300"
                            : "translate-x-0 bg-zinc-400"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span
                      id="agenda-include-reasons-label"
                      className={`text-xs ${
                        includeContestedTitles
                          ? "text-zinc-200"
                          : "text-zinc-500"
                      }`}
                    >
                      {t("takeaway.agenda.includeReasons")}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      disabled={!includeContestedTitles}
                      aria-checked={includeContestedTitles && includeMyReasons}
                      aria-labelledby="agenda-include-reasons-label"
                      onClick={() => setIncludeMyReasons((v) => !v)}
                      className={`mm-focus inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        includeContestedTitles && includeMyReasons
                          ? "border-amber-400/70 bg-amber-500/30"
                          : "border-white/[0.14] bg-[#0B0D12]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                          includeContestedTitles && includeMyReasons
                            ? "translate-x-4 bg-amber-300"
                            : "translate-x-0 bg-zinc-400"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {includeContestedTitles ? (
                  <ul className="space-y-1.5 border-t border-white/[0.06] pt-2.5 text-xs text-zinc-300">
                    {contestedItems.map((item) => (
                      <li key={item.momentId} className="leading-5">
                        <span className="tabular-nums mr-1.5 font-mono text-[10px] text-amber-300">
                          {item.moment.timestampStart}
                        </span>
                        <span>{item.moment.title}</span>
                        {includeMyReasons ? (
                          <span className="text-zinc-400">
                            {" "}
                            — {item.reason}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            <p className="text-[10px] leading-4 text-zinc-400">
              {t("takeaway.agenda.privacyNote")}
            </p>
          </div>

          <div className="space-y-3 border-t border-white/[0.08] bg-[#0D1016] px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={!hasAgendaContent}
                onClick={() => void handleCopyAgenda()}
                className="mm-focus inline-flex h-10 items-center gap-2 rounded-full bg-[#F4F5F7] px-4 text-xs font-semibold text-[#0A0B0D] transition hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
              >
                {agendaCopiedFormat ? (
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5" />
                )}
                <span>
                  {agendaCopiedFormat === "markdown"
                    ? t("takeaway.agenda.copiedMd")
                    : agendaCopiedFormat === "slack"
                      ? t("takeaway.agenda.copiedSlack")
                      : t("takeaway.agenda.copyBtn")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowAgendaPreview((v) => !v)}
                className="mm-focus inline-flex h-9 items-center rounded-[6px] border border-white/[0.1] bg-[#11141B] px-3 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-[#F4F5F7]"
              >
                {showAgendaPreview
                  ? t("takeaway.agenda.hidePreview")
                  : t("takeaway.agenda.preview")}
              </button>
            </div>

            {showAgendaPreview ? (
              <pre className="score-scroll max-h-56 select-all overflow-auto whitespace-pre-wrap break-words rounded-[8px] border border-white/[0.08] bg-[#090B0E] p-3 font-mono text-[11px] leading-5 text-zinc-200">
                {agendaText}
              </pre>
            ) : null}
          </div>
        </section>
      </div>

      {/* 4. Collaborator Dossier */}
      <section className="obsidian-panel space-y-5 rounded-[12px] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="min-w-0 flex-1">
            <p className="mm-eyebrow">{t("takeaway.portraitTitle")}</p>
            <p className="font-display mt-2 text-xl font-bold leading-snug text-[#F4F5F7]">
              {portrait.headline}
            </p>
            <p className="mt-2 text-sm leading-6 text-[#8B92A2]">
              {portrait.signature}
            </p>
          </div>
          <span className="shrink-0 rounded-[6px] border border-white/[0.1] bg-[#0D1016] px-2.5 py-1 font-mono text-[10px] font-medium text-zinc-300">
            {t("lens.chip", { name: analysis.focusPerson })}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <BulletSection
            title={t("takeaway.strengths")}
            accentClass="border-t-emerald-400"
            bullets={portrait.strengths}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
          <BulletSection
            title={t("takeaway.pressures")}
            accentClass="border-t-sky-400"
            bullets={portrait.pressures}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
          <BulletSection
            title={t("takeaway.blindSpots")}
            accentClass="border-t-orange-500"
            bullets={portrait.blindSpots}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
        </div>

        {nonEmptyPinJots.length > 0 || nonEmptySelfNotes.length > 0 ? (
          <div className="space-y-4 rounded-[10px] border border-sky-400/25 bg-sky-500/[0.06] p-4">
            {nonEmptyPinJots.length > 0 ? (
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">
                  <NoteIcon className="h-3 w-3" />
                  <span>{t("predict.jotYourNote")}</span>
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {nonEmptyPinJots.map(({ turn, turnId, jot }) => (
                    <div
                      key={turnId}
                      className="rounded-[8px] border border-white/[0.08] bg-[#121620] px-3 py-2 text-xs"
                    >
                      {turn ? (
                        <p className="font-mono text-[10px] text-zinc-400">
                          [{turn.timestamp}] {turn.speaker}
                        </p>
                      ) : null}
                      <p className="mt-1 text-sky-100">{jot}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {nonEmptySelfNotes.length > 0 ? (
              <div
                className={
                  nonEmptyPinJots.length > 0
                    ? "space-y-2 border-t border-white/[0.06] pt-3"
                    : "space-y-2"
                }
              >
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">
                  <PinIcon className="h-3 w-3" />
                  <span>{t("takeaway.selfNotesTitle")}</span>
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {nonEmptySelfNotes.map(({ turn, turnId, note }) => (
                    <div
                      key={turnId}
                      className="rounded-[8px] border border-white/[0.08] bg-[#121620] px-3 py-2 text-xs"
                    >
                      {turn ? (
                        <p className="font-mono text-[10px] text-zinc-400">
                          [{turn.timestamp}] {turn.speaker}
                        </p>
                      ) : null}
                      <p className="mt-1 text-zinc-200">{note}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Transparent Anti-Collusion Audit Trail (Preserved) */}
        {contestedItems.length > 0 ? (
          <div className="space-y-2 rounded-[10px] border border-amber-400/30 bg-amber-500/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-300">
                <AlertTriangleIcon className="h-3.5 w-3.5" />
                <span>{t("takeaway.contestedTitle")}</span>
              </p>
              <span className="text-[11px] text-amber-200/80">
                {t("takeaway.contestedDesc")}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {contestedItems.map(({ moment, momentId, reason }) => (
                <button
                  key={momentId}
                  type="button"
                  onClick={() => jumpToMoment(momentId)}
                  className="mm-focus rounded-[8px] border border-white/[0.08] bg-[#12151C] p-3 text-left transition hover:border-amber-400/50"
                >
                  <p className="tabular-nums font-mono text-[10px] text-amber-300">
                    {moment.timestampStart}–{moment.timestampEnd} ·{" "}
                    {moment.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-zinc-300">
                    {renderTextWithCitations(reason)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {portrait.openQuestions.length > 0 ? (
          <div className="space-y-2 border-t border-white/[0.08] pt-4">
            <p className="mm-eyebrow">{t("takeaway.openQuestions")}</p>
            <ul className="space-y-2">
              {portrait.openQuestions.map((q, idx) => (
                <li
                  key={idx}
                  className="font-display border-l-2 border-sky-400 pl-3.5 text-base font-medium text-zinc-200"
                >
                  {q}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="border-t border-white/[0.08] pt-4">
          {touchedCount >= 1 ? (
            <button
              type="button"
              disabled={isRecomposing}
              onClick={() => void recomposePortrait()}
              className="mm-focus inline-flex h-10 items-center gap-2 rounded-full bg-[#F4F5F7] px-4 text-xs font-semibold text-[#0A0B0D] transition hover:bg-white disabled:opacity-50"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>
                {isRecomposing
                  ? t("takeaway.recomposing")
                  : t("takeaway.recompose", { n: touchedCount })}
              </span>
            </button>
          ) : (
            <p className="text-xs text-zinc-400">
              {t("takeaway.recomposeHint")}
            </p>
          )}
        </div>
      </section>

      {/* 5. 30s Check-in | Post-Session General Probe (G1–G3) */}
      <div
        className={
          studyCondition !== null ? "grid gap-6 lg:grid-cols-2" : "space-y-4"
        }
      >
        <section className="obsidian-panel flex flex-col justify-between gap-4 rounded-[12px] p-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                <ClockIcon className="h-3 w-3" />
                30s Check-in
              </span>
              <h2 className="font-display mt-2 text-lg font-bold tracking-tight text-[#F4F5F7]">
                {t("takeaway.checkinTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#8B92A2]">
                {t("takeaway.checkinDesc")}
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label={t("takeaway.checkinTitle")}
              className="space-y-2"
            >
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
                    onClick={() =>
                      setCheckIn({ outcome: value, saved: false })
                    }
                    className={`mm-focus min-h-11 w-full rounded-[8px] border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                      selected
                        ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-100"
                        : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <textarea
              value={checkIn.note}
              onChange={(e) =>
                setCheckIn({ note: e.target.value, saved: false })
              }
              placeholder={t("takeaway.checkinPlaceholder")}
              className="mm-focus h-24 w-full resize-none rounded-[8px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] placeholder:text-zinc-500 focus:border-white/40"
            />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={checkIn.outcome === "unset"}
              onClick={() => setCheckIn({ saved: true })}
              className="mm-focus h-10 w-full rounded-full bg-[#F4F5F7] text-xs font-semibold text-[#0A0B0D] transition hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
            >
              {t("takeaway.checkinSave")}
            </button>
            {checkIn.saved ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckIcon className="h-3.5 w-3.5" />
                <span>{t("takeaway.checkinSaved")}</span>
              </p>
            ) : null}
          </div>
        </section>

        {studyCondition !== null ? (
          <section className="obsidian-panel rounded-[12px] p-5">
            {probeCardBody}
          </section>
        ) : (
          <details className="group obsidian-panel rounded-[12px] [&_summary::-webkit-details-marker]:hidden">
            <summary className="mm-focus flex cursor-pointer items-center justify-between px-5 py-3.5 text-xs font-semibold text-zinc-300 transition hover:text-[#F4F5F7]">
              <span>{t("probe.optionalToggle")}</span>
              <ChevronDownIcon className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="rounded-b-[12px] border-t border-white/[0.08] bg-[#0C0E14] p-5">
              {probeCardBody}
            </div>
          </details>
        )}
      </div>

      {/* 6. Collapsible Follow-up Transcript Drawer */}
      <details className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden">
        <summary className="mm-focus flex cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:text-[#F4F5F7]">
          <span>{t("takeaway.followUpDrawer")}</span>
          <ChevronDownIcon className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="space-y-4 rounded-b-[10px] border-t border-white/[0.08] bg-[#0C0E14] p-5">
          <textarea
            value={followUpTranscript}
            onChange={(e) => setFollowUpTranscript(e.target.value)}
            placeholder={t("takeaway.followUpPlaceholder")}
            className="mm-focus score-scroll h-32 w-full rounded-[8px] border border-white/[0.1] bg-[#090B0E] p-3 font-mono text-xs leading-6 text-zinc-200 placeholder:text-zinc-500 focus:border-white/40"
          />
          <button
            type="button"
            disabled={
              isCheckingFollowUp ||
              !chosenTrigger ||
              !followUpTranscript.trim()
            }
            onClick={() => void checkFollowUp()}
            className="mm-focus h-9 rounded-full bg-[#F4F5F7] px-4 text-xs font-semibold text-[#0A0B0D] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            {isCheckingFollowUp
              ? t("takeaway.followUpChecking")
              : t("takeaway.followUpRun")}
          </button>

          {followUpReport ? (
            <div className="space-y-3 rounded-[8px] border border-white/[0.08] bg-[#11141B] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    followUpReport.appeared
                      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                      : "border-orange-400/35 bg-orange-500/15 text-orange-300"
                  }`}
                >
                  {followUpReport.appeared
                    ? t("takeaway.appeared")
                    : t("takeaway.notDetected")}
                </span>
              </div>
              {followUpReport.evidenceQuotes.length > 0 ? (
                <ul className="space-y-1.5 font-mono text-xs text-zinc-300">
                  {followUpReport.evidenceQuotes.map((q, idx) => (
                    <li
                      key={idx}
                      className="rounded-[6px] border border-white/[0.07] bg-[#0C0E14] px-3 py-2"
                    >
                      “{q}”
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="text-xs leading-5 text-zinc-300">
                {followUpReport.reflectionPrompt}
              </p>
              <p className="text-xs leading-5 text-zinc-400">
                {followUpReport.portraitDelta.note}
              </p>
            </div>
          ) : null}
        </div>
      </details>

      {/* Bottom Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          onClick={() => router.push("/mirror")}
          className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("takeaway.back")}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {studyCondition !== null && unansweredProbeCount > 0 ? (
            <span className="font-mono text-[11px] text-amber-300">
              {t("probe.unanswered", { n: unansweredProbeCount })}
            </span>
          ) : null}

          <button
            type="button"
            onClick={handleExportStudyLog}
            className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/10 px-4 text-xs font-semibold text-sky-200 transition hover:border-sky-400/60"
          >
            {exportedLog ? (
              <CheckIcon className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <DownloadIcon className="h-3.5 w-3.5" />
            )}
            <span>
              {exportedLog ? t("study.exportedLog") : t("study.exportLogBtn")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetSession();
              router.push("/");
            }}
            className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
          >
            <RotateCcwIcon className="h-3.5 w-3.5" />
            <span>{t("takeaway.newSession")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
