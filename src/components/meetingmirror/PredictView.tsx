"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { encodePacketCode, type PinFeel } from "@/lib/rashomon";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import {
  MeetingScoreTimeline,
  phaseOfIndex,
  type FlowRange,
} from "./MeetingScoreTimeline";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  RefreshIcon,
  XIcon,
} from "./icons";
import { PageIntro, PersonAvatar, RoleTag } from "./primitives";
import {
  DecisionLedgerRail,
  FeelGlyph,
  NEXT_ACTION_KEY,
  TOPIC_FEEL_KEY,
  TOPIC_FEEL_ORDER,
} from "./DecisionLedgerRail";
import { MeetingBriefRail } from "./MeetingBriefCard";
import type { NextActionPlan } from "@/lib/ledger";

type QuestionId = 1 | 2 | 3;

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

const FEEL_ORDER: PinFeel[] = ["unresolved", "cutoff", "aligned"];

const FEEL_SHAPE: Record<PinFeel, string> = {
  unresolved: "h-2.5 w-2.5 rounded-full bg-sky-400",
  cutoff: "h-2.5 w-2.5 rotate-45 rounded-[2px] bg-sky-400",
  aligned: "h-2.5 w-2.5 rounded-full bg-sky-400/40 ring-1 ring-sky-300",
};

export function PredictView() {
  const router = useRouter();
  const { t } = useLang();
  const {
    parsedTranscript,
    focusPerson,
    hasStartedSession,
    isHydrated,
    analysis,
    isAnalyzing,
    error,
    mirrorMode,
    studyCondition,
    transcript,
    transcriptHash,
    exportMyPacket,
    pureBlindMode,
    setPureBlindMode,
    prediction,
    setPrediction,
    toggleMarkedTurn,
    setPinFeel,
    pinJots,
    setPinJot,
    uiFlags,
    setUiFlag,
    recordBlindRecallCompleted,
    recordKeyboardScrubUsed,
    retryAnalyze,
    meetingBrief,
    attendeeProfiles,
    topics,
    topicFeels,
    setTopicFeel,
    nextActionPlan,
    setNextActionPlan,
    nextActionNote,
    setNextActionNote,
    recallDecisionLedger,
  } = useMeetingMirror();

  const [openQ, setOpenQ] = useState<QuestionId | null | "auto">("auto");
  const [detailOpen, setDetailOpen] = useState<boolean | null>(null);
  const [range, setRange] = useState<FlowRange>("all");
  const [popover, setPopover] = useState<{ turnId: string; left: number; top: number; above: boolean } | null>(null);
  const [showPeekConfirm, setShowPeekConfirm] = useState(false);
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const flowWrapRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  /* Guards */
  useEffect(() => {
    if (!isHydrated) return;
    if (studyCondition === "C0") {
      router.replace("/mirror");
      return;
    }
    if (parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis)) {
      router.replace("/");
    }
  }, [isHydrated, studyCondition, parsedTranscript.turns.length, hasStartedSession, analysis, router]);

  useEffect(() => {
    if (waitingToAdvance && analysis) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWaitingToAdvance(false);
      router.push("/mirror");
    }
  }, [waitingToAdvance, analysis, router]);

  /* Close the popover on Escape / outside click */
  useEffect(() => {
    if (!popover) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        const id = popover?.turnId;
        setPopover(null);
        if (id) {
          flowWrapRef.current
            ?.querySelector<HTMLElement>(`[data-turn-id="${id}"]`)
            ?.focus();
        }
      }
    }
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if ((target as HTMLElement).closest?.("[data-turn-id]")) return;
      setPopover(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [popover]);

  const isExample = useMemo(
    () =>
      TRANSCRIPT_PRESETS.some(
        (p) => transcript === p.transcriptKo || transcript === p.transcriptEn,
      ),
    [transcript],
  );
  const canShare =
    (mirrorMode === "rashomon" && !isExample) || studyCondition === "C2";

  const packetCode = useMemo(() => {
    if (!canShare || parsedTranscript.turns.length === 0) return "";
    return encodePacketCode(exportMyPacket());
  }, [canShare, parsedTranscript.turns.length, exportMyPacket]);

  if (!isHydrated || parsedTranscript.turns.length === 0) return null;

  /* ---------- questions ---------- */

  const q1Done = prediction.predictedDissentClosed !== null;
  const q2Done = prediction.predictedQuietSpeaker.trim() !== "";
  const q3Done = prediction.intendedStance.trim() !== "";
  const answered = [q1Done, q2Done, q3Done].filter(Boolean).length;
  const firstOpen: QuestionId | null = !q1Done ? 1 : !q2Done ? 2 : !q3Done ? 3 : null;
  const currentOpen = openQ === "auto" ? firstOpen : openQ;

  function advanceFrom(q: QuestionId, done: { q1: boolean; q2: boolean; q3: boolean }) {
    const order: QuestionId[] = [1, 2, 3];
    const next = order.find((id) => id > q && !done[`q${id}` as const]) ??
      order.find((id) => !done[`q${id}` as const]) ??
      null;
    setOpenQ(next);
  }

  const dissentOptions: { value: "0" | "1" | "2" | "3+"; label: string }[] = [
    { value: "0", label: t("predict.q1.0") },
    { value: "1", label: t("predict.q1.1") },
    { value: "2", label: t("predict.q1.2") },
    { value: "3+", label: t("predict.q1.3") },
  ];
  const stanceOptions = [
    t("predict.stance.pace"),
    t("predict.stance.listen"),
    t("predict.stance.harmony"),
    t("predict.stance.unsure"),
  ];
  const noneLabel = t("predict.q2.none");

  const questionSummary: Record<QuestionId, string> = {
    1:
      dissentOptions.find((o) => o.value === prediction.predictedDissentClosed)?.label ??
      "",
    2: prediction.predictedQuietSpeaker,
    3: prediction.intendedStance,
  };
  const questionTitle: Record<QuestionId, string> = {
    1: t("predict.q1", { name: focusPerson }),
    2: t("predict.q2"),
    3: t("predict.q3"),
  };
  const doneMap: Record<QuestionId, boolean> = { 1: q1Done, 2: q2Done, 3: q3Done };

  function optionClass(active: boolean) {
    return `mm-focus-recall inline-flex min-h-11 items-center gap-2 rounded-[12px] border px-4 text-sm transition ${
      active
        ? "border-sky-400/80 bg-sky-500/15 font-medium text-[#F4F5F7]"
        : "border-white/[0.08] text-zinc-300 hover:border-white/25 hover:bg-white/[0.03]"
    }`;
  }

  function renderQuestionBody(q: QuestionId) {
    if (q === 1) {
      return (
        <div role="radiogroup" aria-labelledby="q-title-1" className="flex flex-wrap gap-2">
          {dissentOptions.map((opt) => {
            const active = prediction.predictedDissentClosed === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setPrediction({ predictedDissentClosed: opt.value });
                  advanceFrom(1, { q1: true, q2: q2Done, q3: q3Done });
                }}
                className={optionClass(active)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      );
    }
    if (q === 2) {
      return (
        <div role="radiogroup" aria-labelledby="q-title-2" className="flex flex-wrap gap-2">
          {parsedTranscript.speakers.map((sp, idx) => {
            const active = prediction.predictedQuietSpeaker === sp.name;
            return (
              <button
                key={sp.name}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setPrediction({ predictedQuietSpeaker: sp.name });
                  advanceFrom(2, { q1: q1Done, q2: true, q3: q3Done });
                }}
                className={`${optionClass(active)} !pl-1.5`}
              >
                <PersonAvatar
                  name={sp.name}
                  index={idx}
                  isMe={isSameName(sp.name, focusPerson)}
                  size="sm"
                />
                {sp.name}
              </button>
            );
          })}
          <button
            type="button"
            role="radio"
            aria-checked={prediction.predictedQuietSpeaker === noneLabel}
            onClick={() => {
              setPrediction({ predictedQuietSpeaker: noneLabel });
              advanceFrom(2, { q1: q1Done, q2: true, q3: q3Done });
            }}
            className={optionClass(prediction.predictedQuietSpeaker === noneLabel)}
          >
            {noneLabel}
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <div role="radiogroup" aria-labelledby="q-title-3" className="flex flex-wrap gap-2">
          {stanceOptions.map((label) => {
            const active = prediction.intendedStance === label;
            return (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPrediction({ intendedStance: label })}
                className={optionClass(active)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={prediction.intendedNote}
          onChange={(e) => setPrediction({ intendedNote: e.target.value })}
          placeholder={t("predict.notePlaceholder")}
          className="mm-focus-recall h-11 w-full rounded-[12px] border border-white/[0.08] bg-[#0D1016] px-3.5 text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
        />
        {q3Done ? (
          <button
            type="button"
            onClick={() => advanceFrom(3, { q1: q1Done, q2: q2Done, q3: true })}
            className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
          >
            {t("recall.done")}
          </button>
        ) : null}
      </div>
    );
  }

  /* ---------- marks ---------- */

  const popTurn = popover
    ? parsedTranscript.turns.find((tr) => tr.id === popover.turnId) ?? null
    : null;
  const popMarked = popTurn ? prediction.markedTurnIds.includes(popTurn.id) : false;
  const popFeel = popTurn ? prediction.pinFeels[popTurn.id] : undefined;

  const feelLabel: Record<PinFeel, string> = {
    unresolved: t("predict.feelUnresolved"),
    cutoff: t("predict.feelCutoff"),
    aligned: t("predict.feelAligned"),
  };
  const feelDesc: Record<PinFeel, string> = {
    unresolved: t("recall.feelUneasyDesc"),
    cutoff: t("recall.feelCutoffDesc"),
    aligned: t("recall.feelAgreedDesc"),
  };

  function openPopoverFor(turnId: string, anchor: HTMLElement) {
    const wrap = flowWrapRef.current;
    if (!wrap) return;
    const wr = wrap.getBoundingClientRect();
    const ar = anchor.getBoundingClientRect();
    const width = Math.min(340, wr.width - 16);
    const centre = ar.left - wr.left + ar.width / 2;
    const left = Math.max(8, Math.min(wr.width - width - 8, centre - width / 2));
    // Flip above the bar when there isn't room below (sticky action bar sits at the bottom).
    const above = window.innerHeight - ar.bottom < 420 && ar.top > 420;
    setPopover({
      turnId,
      left,
      top: above ? wr.bottom - ar.top + 10 : ar.bottom - wr.top + 10,
      above,
    });
    if (!uiFlags.coachTimelineSeen) setUiFlag("coachTimelineSeen", true);
  }

  function chooseFeel(turnId: string, feel: PinFeel) {
    if (prediction.markedTurnIds.includes(turnId)) setPinFeel(turnId, feel);
    else toggleMarkedTurn(turnId, feel);
  }

  function removeMark(turnId: string) {
    if (prediction.markedTurnIds.includes(turnId)) toggleMarkedTurn(turnId);
    setPopover(null);
  }

  function handlePeek() {
    if (!pureBlindMode) {
      setShowPeekConfirm(false);
      setPureBlindMode(true);
      return;
    }
    if (!uiFlags.peekConfirmSeen) {
      setShowPeekConfirm(true);
      return;
    }
    setPureBlindMode(false);
  }

  function confirmPeek() {
    setUiFlag("peekConfirmSeen", true);
    setShowPeekConfirm(false);
    setPureBlindMode(false);
  }

  function handleProceed() {
    recordBlindRecallCompleted();
    if (analysis) {
      router.push("/mirror");
      return;
    }
    setWaitingToAdvance(true);
    if (!isAnalyzing && error) void retryAnalyze();
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(encodePacketCode(exportMyPacket()));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard may be unavailable
    }
  }

  function downloadCode() {
    const packet = exportMyPacket();
    const slug =
      packet.speaker
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9가-힣]+/g, "-")
        .replace(/^-+|-+$/g, "") || "me";
    const blob = new Blob([JSON.stringify(packet, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meetingmirror-memory-${slug}-${transcriptHash}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const markedTurns = prediction.markedTurnIds
    .map((id) => parsedTranscript.turns.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const ranges: { key: FlowRange; label: string }[] = [
    { key: "all", label: t("recall.phaseAll") },
    { key: "early", label: t("recall.phaseEarly") },
    { key: "middle", label: t("recall.phaseMiddle") },
    { key: "late", label: t("recall.phaseLate") },
  ];

  const waiting = waitingToAdvance && isAnalyzing;

  /* ---------- r3: topics + right-after intent ---------- */

  const roleOf = new Map(attendeeProfiles.map((a) => [a.name.toLowerCase(), a.roleTag]));
  const topicsAnswered = topics.filter(
    (tp) => (topicFeels[tp.id] ?? "unset") !== "unset",
  ).length;
  const intentOptions: Exclude<NextActionPlan, "unset">[] = [
    "start-now",
    "check-first",
    "reopen",
    "custom",
  ];
  const intentLabel =
    nextActionPlan === "unset"
      ? null
      : nextActionPlan === "custom"
        ? nextActionNote.trim() || t("intent.custom")
        : t(NEXT_ACTION_KEY[nextActionPlan]);
  const showDetail = detailOpen ?? markedTurns.length > 0;

  const peekControl = (
    <div className="relative space-y-2 border-t border-white/[0.06] pt-4">
      <p className="flex items-center gap-1.5 text-xs text-zinc-400">
        {pureBlindMode ? (
          <LockIcon className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <EyeIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        )}
        <span className={pureBlindMode ? "" : "text-amber-200/90"}>
          {pureBlindMode ? t("brief.wordsHidden") : t("predict.peekedBadge")}
        </span>
      </p>
      <button
        type="button"
        onClick={handlePeek}
        aria-expanded={showPeekConfirm}
        className="mm-cta-ghost mm-focus w-full !min-h-9 !px-3 !text-[13px]"
      >
        {pureBlindMode ? (
          <>
            <EyeIcon className="h-3.5 w-3.5" />
            {t("predict.peekWords")}
          </>
        ) : (
          <>
            <EyeOffIcon className="h-3.5 w-3.5" />
            {t("predict.hideWords")}
          </>
        )}
      </button>
      {showPeekConfirm && pureBlindMode ? (
        <div
          role="alertdialog"
          aria-labelledby="peek-confirm-title"
          className="mm-popover absolute left-0 right-0 top-full z-30 mt-2 space-y-3 p-4"
        >
          <p id="peek-confirm-title" className="text-sm font-semibold text-[#F4F5F7]">
            {t("predict.peekTitle")}
          </p>
          <p className="text-[13px] leading-6 text-zinc-300">{t("predict.peekConfirm")}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPeekConfirm(false)}
              className="mm-cta mm-focus !min-h-9 !px-3 !text-[13px]"
            >
              {t("predict.peekConfirmCancel")}
            </button>
            <button
              type="button"
              onClick={confirmPeek}
              className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
            >
              {t("predict.peekConfirmAction")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-8 pb-28 pt-2 sm:pt-4 xl:pb-12">
      <PageIntro
        step={t("predict.r3.eyebrow")}
        title={t("predict.r3.title")}
        desc={t("predict.r3.desc")}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-3 py-1 text-[13px] text-zinc-400">
              <LockIcon className="h-3.5 w-3.5" />
              {analysis ? t("predict.readySealedBadge") : t("predict.sealedBadge")}
            </span>
          </div>
        }
      />

      <div className="mm-workspace-3pane">
        <MeetingBriefRail
          brief={meetingBrief}
          attendees={attendeeProfiles}
          focusName={focusPerson}
          footer={peekControl}
        />

        <div className="mm-work-pane space-y-10">
          {/* 1. Right after the meeting */}
          <section className="mm-card space-y-4 p-5 sm:p-6" aria-labelledby="intent-title">
            <h2 id="intent-title" className="text-[17px] font-semibold leading-7 text-[#F4F5F7]">
              {t("intent.question")}
            </h2>
            <div role="radiogroup" aria-labelledby="intent-title" className="grid gap-2 sm:grid-cols-2">
              {intentOptions.map((plan) => {
                const active = nextActionPlan === plan;
                return (
                  <button
                    key={plan}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setNextActionPlan(active ? "unset" : plan)}
                    className={`${optionClass(active)} justify-start text-left`}
                  >
                    {active ? <CheckIcon className="h-4 w-4 shrink-0 text-sky-300" /> : null}
                    {t(NEXT_ACTION_KEY[plan])}
                  </button>
                );
              })}
            </div>
            {nextActionPlan !== "unset" ? (
              <label className="block space-y-1.5">
                <span className="text-xs text-zinc-500">{t("intent.noteLabel")}</span>
                <input
                  type="text"
                  maxLength={120}
                  value={nextActionNote}
                  onChange={(e) => setNextActionNote(e.target.value.slice(0, 120))}
                  placeholder={t("intent.customPlaceholder")}
                  className="mm-focus-recall h-11 w-full rounded-[12px] border border-white/[0.08] bg-[#0D1016] px-3.5 text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
                />
              </label>
            ) : null}
          </section>

          {/* 2. Topic by topic */}
          <section className="space-y-4" aria-labelledby="topics-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2 id="topics-title" className="text-[17px] font-semibold text-[#F4F5F7]">
                  {t("chapter.sectionTitle")}
                </h2>
                <p className="mm-help">{t("chapter.sectionHint")}</p>
              </div>
              <span className="text-[13px] tabular-nums text-zinc-500">
                {t("chapter.answered", { n: topicsAnswered, total: topics.length })}
              </span>
            </div>

            <ol className="space-y-3">
              {topics.map((topic) => {
                const feel = topicFeels[topic.id] ?? "unset";
                const groupId = `topic-q-${topic.id}`;
                return (
                  <li key={topic.id} className="mm-card space-y-4 p-5">
                    <div className="mm-topic-band !border-0 !bg-transparent !p-0">
                      <span className="mm-topic-index">{t("chapter.label", { n: topic.order })}</span>
                      <span className="min-w-0 font-medium text-[#F4F5F7]">{topic.neutralTitle}</span>
                      <span className="mm-topic-range">{topic.timestampRange}</span>
                    </div>
                    {topic.speakers.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-zinc-500">{t("chapter.speakers")}</span>
                        {topic.speakers.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] py-0.5 pl-2 pr-1 text-xs text-zinc-300"
                          >
                            {name}
                            <RoleTag tag={roleOf.get(name.toLowerCase())} className="!h-[18px] !px-1.5" />
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="space-y-2">
                      <p id={groupId} className="text-sm text-zinc-300">
                        {t("chapter.question")}
                      </p>
                      <div role="radiogroup" aria-labelledby={groupId} className="grid gap-2 sm:grid-cols-2">
                        {TOPIC_FEEL_ORDER.map((option) => {
                          const active = feel === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setTopicFeel(topic.id, active ? "unset" : option)}
                              className={`${optionClass(active)} justify-start text-left`}
                            >
                              <FeelGlyph feel={option} />
                              {t(TOPIC_FEEL_KEY[option])}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="flex items-center gap-1.5 text-xs text-zinc-500">
              <LockIcon className="h-3 w-3" />
              {t("chapter.hiddenNote")}
            </p>
          </section>

          {/* 3. Point at specific moments (optional) */}
          <section className="space-y-4" aria-labelledby="recall-marks">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2 id="recall-marks" className="text-[17px] font-semibold text-[#F4F5F7]">
                  {t("predict.detailTitle")}
                </h2>
                <p className="mm-help">{t("predict.detailHint")}</p>
              </div>
              <div className="flex items-center gap-2">
                {prediction.markedTurnIds.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[13px] font-medium text-sky-200">
                    <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
                    {t("predict.pinnedCount", { n: prediction.markedTurnIds.length })}
                  </span>
                ) : null}
                <button
                  type="button"
                  aria-expanded={showDetail}
                  aria-controls="recall-detail"
                  onClick={() => {
                    setDetailOpen(!showDetail);
                    setPopover(null);
                  }}
                  className="mm-cta-ghost mm-focus !min-h-9 !px-3 !text-[13px]"
                >
                  {showDetail ? t("chapter.detailHide") : t("chapter.detailToggle")}
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 transition-transform ${showDetail ? "rotate-180" : ""}`}
                  />
                </button>
              </div>
            </div>

            {showDetail ? (
              <div id="recall-detail" className="space-y-4">
              <div className="mm-seg" role="group" aria-label={t("compare.positionLabel")}>
                {ranges.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={range === r.key}
                    onClick={() => {
                      setRange(r.key);
                      setPopover(null);
                    }}
                    className="mm-focus !text-[13px]"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            {!uiFlags.coachTimelineSeen ? (
              <div className="mm-coach flex items-center justify-between gap-3">
                <span>{t("recall.coach")}</span>
                <button
                  type="button"
                  onClick={() => setUiFlag("coachTimelineSeen", true)}
                  className="mm-focus shrink-0 rounded-[8px] px-2 py-1 text-[13px] font-medium text-sky-100 hover:bg-sky-400/10"
                >
                  {t("recall.coachDismiss")}
                </button>
              </div>
            ) : null}
            <div ref={flowWrapRef} className="relative">
              <MeetingScoreTimeline
                turns={parsedTranscript.turns}
                focusPerson={focusPerson}
                mode="predict"
                pureBlind={pureBlindMode}
                markedTurnIds={prediction.markedTurnIds}
                pinFeels={prediction.pinFeels}
                pinJots={pinJots}
                range={range}
                activeTurnId={popover?.turnId ?? null}
                onTurnClick={(turn, anchor) => {
                  if (popover?.turnId === turn.id) {
                    setPopover(null);
                    return;
                  }
                  openPopoverFor(turn.id, anchor);
                }}
                onKeyboardScrub={recordKeyboardScrubUsed}
              />

              {popover && popTurn ? (
                <div
                  ref={popoverRef}
                  role="dialog"
                  aria-label={t("recall.feelQuestion")}
                  className="mm-popover absolute z-30 space-y-3 p-4"
                  style={{
                    left: popover.left,
                    top: popover.above ? undefined : popover.top,
                    bottom: popover.above ? popover.top : undefined,
                    width: 340,
                    maxWidth: "calc(100% - 16px)",
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="flex items-center gap-2 text-[13px] text-zinc-400">
                        <span className="font-mono tabular-nums">{popTurn.timestamp}</span>
                        {t("recall.speakerRemark", { speaker: popTurn.speaker })}
                      </p>
                      {pureBlindMode ? (
                        <div className="flex gap-1.5 pt-1" aria-hidden="true">
                          <span className="mm-bubble-masked w-24" />
                          <span className="mm-bubble-masked w-12" />
                        </div>
                      ) : (
                        <p className="text-sm leading-6 text-zinc-200">“{popTurn.text}”</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopover(null)}
                      aria-label={t("kbd.close")}
                      className="mm-focus rounded-[8px] p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                    >
                      <XIcon className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="text-[15px] font-semibold text-[#F4F5F7]">{t("recall.feelQuestion")}</p>
                  <div role="radiogroup" aria-label={t("recall.feelQuestion")} className="space-y-1.5">
                    {FEEL_ORDER.map((feel) => {
                      const active = popMarked && (popFeel ?? "unresolved") === feel;
                      return (
                        <button
                          key={feel}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => chooseFeel(popTurn.id, feel)}
                          className={`mm-focus-recall flex w-full items-center gap-3 rounded-[10px] border px-3 py-2.5 text-left transition ${
                            active
                              ? "border-sky-400/70 bg-sky-500/15"
                              : "border-white/[0.08] hover:border-white/20 hover:bg-white/[0.03]"
                          }`}
                        >
                          <span aria-hidden="true" className={`shrink-0 ${FEEL_SHAPE[feel]}`} />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-[#F4F5F7]">
                              {feelLabel[feel]}
                            </span>
                            <span className="block text-xs text-zinc-500">{feelDesc[feel]}</span>
                          </span>
                          {active ? <CheckIcon className="ml-auto h-4 w-4 text-sky-300" /> : null}
                        </button>
                      );
                    })}
                  </div>

                  {popMarked ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        maxLength={80}
                        value={pinJots[popTurn.id] ?? ""}
                        onChange={(e) => setPinJot(popTurn.id, e.target.value.slice(0, 80))}
                        placeholder={t("recall.addNote")}
                        aria-label={t("recall.addNote")}
                        className="mm-focus-recall h-10 w-full rounded-[10px] border border-white/[0.08] bg-[#0D1016] px-3 text-sm text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
                      />
                      <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <LockIcon className="h-3 w-3" />
                        {t("predict.jotPrivacy")}
                      </p>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {popMarked ? (
                      <button
                        type="button"
                        onClick={() => removeMark(popTurn.id)}
                        className="mm-focus rounded-[8px] px-2 py-1.5 text-[13px] text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline"
                      >
                        {t("recall.removeMark")}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setPopover(null)}
                      className="mm-cta mm-focus !min-h-9 !px-4 !text-[13px]"
                    >
                      {t("recall.done")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {markedTurns.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label={t("recall.marksLabel")}>
                {markedTurns.map((turn) => {
                  const feel = prediction.pinFeels[turn.id] ?? "unresolved";
                  return (
                    <li key={turn.id}>
                      <button
                        type="button"
                        onClick={(e) => {
                          const phase = phaseOfIndex(
                            parsedTranscript.turns.findIndex((tr) => tr.id === turn.id),
                            parsedTranscript.turns.length,
                          );
                          if (range !== "all" && range !== phase) setRange("all");
                          const bar = flowWrapRef.current?.querySelector<HTMLElement>(
                            `[data-turn-id="${turn.id}"]`,
                          );
                          openPopoverFor(turn.id, bar ?? e.currentTarget);
                        }}
                        className="mm-focus-recall inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.08] px-3 text-[13px] text-zinc-300 transition hover:border-sky-400/40"
                      >
                        <span aria-hidden="true" className={FEEL_SHAPE[feel]} />
                        <span className="font-mono tabular-nums text-zinc-500">{turn.timestamp}</span>
                        {turn.speaker}
                        <span className="text-zinc-500">· {feelLabel[feel]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mm-help">{t("recall.noMarksYet")}</p>
            )}
              </div>
            ) : null}
          </section>

          {/* 4. Three quick questions (optional) */}
          <details className="group mm-card [&_summary::-webkit-details-marker]:hidden">
            <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 text-[15px] font-medium text-zinc-200 hover:text-[#F4F5F7]">
              <span>{t("predict.moreTitle")}</span>
              <span className="flex items-center gap-3">
                <span className="text-[13px] font-normal text-zinc-500">
                  {t("recall.answered", { n: answered })}
                </span>
                <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
              </span>
            </summary>
            <div className="border-t border-white/[0.06] p-3">
            <ol className="space-y-3">
              {([1, 2, 3] as const).map((q) => {
                const open = currentOpen === q;
                const done = doneMap[q];
                return (
                  <li key={q} className="mm-card overflow-hidden">
                    {open ? (
                      <div className="space-y-4 p-5 sm:p-6">
                        <p
                          id={`q-title-${q}`}
                          className="flex items-start gap-3 text-base font-medium leading-7 text-[#F4F5F7]"
                        >
                          <QNumber n={q} done={done} />
                          <span>{questionTitle[q]}</span>
                        </p>
                        <div className="sm:pl-9">{renderQuestionBody(q)}</div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOpenQ(q)}
                        aria-expanded={false}
                        className="mm-focus-recall flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-white/[0.02] sm:px-6"
                      >
                        <QNumber n={q} done={done} />
                        <span className="min-w-0 flex-1 truncate text-[15px] text-zinc-300">
                          {questionTitle[q]}
                        </span>
                        {done ? (
                          <span className="shrink-0 truncate text-sm font-medium text-sky-200">
                            {questionSummary[q]}
                          </span>
                        ) : null}
                        <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-500" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
            </div>
          </details>

          {canShare ? (
            <details className="group mm-card [&_summary::-webkit-details-marker]:hidden">
              <summary className="mm-focus flex cursor-pointer items-center justify-between gap-3 rounded-[16px] px-5 py-4 text-[15px] font-medium text-zinc-200 hover:text-[#F4F5F7]">
                <span>{t("recall.shareTitle")}</span>
                <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-4 border-t border-white/[0.06] px-5 py-5">
                <p className="text-sm leading-6 text-zinc-400">{t("recall.shareDesc")}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="mm-label text-emerald-300/90">{t("packet.contains")}</p>
                    <ul className="space-y-1.5 text-[13px] text-zinc-300">
                      {(["packet.containsPins", "packet.containsQ", "packet.containsHash"] as const).map((k) => (
                        <li key={k} className="flex items-center gap-2">
                          <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          {t(k)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <p className="mm-label">{t("packet.neverContains")}</p>
                    <ul className="space-y-1.5 text-[13px] text-zinc-400">
                      {(["packet.neverWords", "packet.neverJots", "packet.neverOtherNames"] as const).map((k) => (
                        <li key={k} className="flex items-center gap-2">
                          <XIcon className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          {t(k)}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <p className="truncate rounded-[10px] border border-white/[0.06] bg-[#0D1016] px-3 py-2 font-mono text-xs text-zinc-400">
                  {packetCode.length > 48
                    ? `${packetCode.slice(0, 28)}…${packetCode.slice(-10)}`
                    : packetCode}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyCode()}
                    className="mm-cta mm-focus !min-h-10 !text-sm"
                  >
                    {copiedCode ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
                    {copiedCode ? t("packet.copied") : t("packet.copyCode")}
                  </button>
                  <button
                    type="button"
                    onClick={downloadCode}
                    className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
                  >
                    <DownloadIcon className="h-4 w-4" />
                    {t("packet.downloadJson")}
                  </button>
                </div>
              </div>
            </details>
          ) : null}

          {error && waitingToAdvance && !isAnalyzing ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-orange-400/30 bg-orange-500/10 px-4 py-3 text-sm text-orange-100">
              <span>{t("predict.error")}</span>
              <button
                type="button"
                onClick={() => void retryAnalyze()}
                className="mm-cta-ghost mm-focus !min-h-9 !text-[13px]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                {t("takeaway.followUpRun")}
              </button>
            </div>
          ) : null}
        </div>

        <DecisionLedgerRail
          stage="recall"
          rows={recallDecisionLedger}
          intentLabel={intentLabel}
          cta={{
            label: waiting ? t("predict.waiting") : t("ledger.goCompare"),
            onClick: handleProceed,
            busy: waiting,
          }}
        />
      </div>

      {/* Sticky action bar (until the ledger rail is sticky at 1280+) */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-white/[0.06] bg-[#0A0B0D]/90 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8 xl:hidden">
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mm-cta-ghost mm-focus !min-h-10 !text-sm"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">{t("predict.back")}</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden text-[13px] tabular-nums text-zinc-500 sm:inline">
              {t("chapter.answered", { n: topicsAnswered, total: topics.length })}
            </span>
            <button
              type="button"
              disabled={waiting}
              onClick={handleProceed}
              className="mm-cta mm-focus"
            >
              {waiting ? t("predict.waiting") : t("ledger.goCompare")}
              {waiting ? (
                <RefreshIcon className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRightIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QNumber({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
        done ? "bg-sky-400 text-[#0A0B0D]" : "bg-white/[0.08] text-zinc-300"
      }`}
    >
      {done ? <CheckIcon className="h-3.5 w-3.5" /> : n}
    </span>
  );
}
