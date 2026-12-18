"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { encodePacketCode, type PinFeel } from "@/lib/rashomon";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getMyPlanTrack, getTopicExecutionSpec, type MyPlanTrackStop } from "@/lib/ledger";
import { MeetingScoreTimeline, type FlowRange } from "./MeetingScoreTimeline";
import { ArrowRightIcon, ChevronDownIcon, DownloadIcon, EyeToggleIcon, RefreshIcon } from "./icons";
import { BottomBar, CopyButton, Dialog, MoreRow, PersonAvatar, RoleTag, Segmented } from "./primitives";
import { isSameName, shortMeetingMeta, writeClipboard } from "./lib";

/*
 * Step 2 — Recall. One centred sheet: the meeting's topics as plain
 * lines, one tap each for "what I'm doing next". Nothing about what was
 * recorded, what is open, or who disagreed is shown here (strict blind).
 */

const FEELS: PinFeel[] = ["unresolved", "cutoff", "aligned"];

export function PredictView() {
  const router = useRouter();
  const { t, lang } = useLang();
  const {
    presetId,
    parsedTranscript,
    focusPerson,
    focusProfile,
    meetingBrief,
    attendeeProfiles,
    topics,
    hasStartedSession,
    isHydrated,
    analysis,
    isAnalyzing,
    error,
    mirrorMode,
    studyCondition,
    isResearchMode,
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
    topicActionChoices,
    setTopicActionChoice,
    recordBlindRecallCompleted,
    recordKeyboardScrubUsed,
    retryAnalyze,
  } = useMeetingMirror();

  const [briefOpen, setBriefOpen] = useState(false);
  const [peekAsk, setPeekAsk] = useState(false);
  const [pinsOpen, setPinsOpen] = useState(false);
  const [range, setRange] = useState<FlowRange>("all");
  const [litTopic, setLitTopic] = useState<string | null>(null);
  const [popover, setPopover] = useState<{ turnId: string; left: number; top: number } | null>(null);
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);
  const [copied, setCopied] = useState(false);
  const flowWrapRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const briefRef = useRef<HTMLDivElement>(null);

  /* Guards */
  useEffect(() => {
    if (!isHydrated) return;
    if (studyCondition === "C0") {
      router.replace("/mirror");
      return;
    }
    if (parsedTranscript.turns.length === 0 || (!hasStartedSession && !analysis)) router.replace("/");
  }, [isHydrated, studyCondition, parsedTranscript.turns.length, hasStartedSession, analysis, router]);

  useEffect(() => {
    if (waitingToAdvance && analysis) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWaitingToAdvance(false);
      router.push("/mirror");
    }
  }, [waitingToAdvance, analysis, router]);

  /* Close floating layers on Escape / outside click */
  useEffect(() => {
    if (!popover && !briefOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (popover) {
        const id = popover.turnId;
        setPopover(null);
        flowWrapRef.current?.querySelector<HTMLElement>(`[data-turn-id="${id}"]`)?.focus();
      }
      setBriefOpen(false);
    }
    function onDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (popover && !popoverRef.current?.contains(target) && !target.closest?.("[data-turn-id]")) setPopover(null);
      if (briefOpen && !briefRef.current?.contains(target)) setBriefOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [popover, briefOpen]);

  const specs = useMemo(
    () =>
      new Map(
        topics.map((topic) => [topic.id, getTopicExecutionSpec({ presetId, parsedTranscript, topic, lang })]),
      ),
    [topics, presetId, parsedTranscript, lang],
  );

  const isExample = useMemo(
    () => TRANSCRIPT_PRESETS.some((p) => transcript === p.transcriptKo || transcript === p.transcriptEn),
    [transcript],
  );
  const canShare = (mirrorMode === "rashomon" && !isExample) || studyCondition === "C2";
  const packetCode = useMemo(() => {
    if (!canShare || parsedTranscript.turns.length === 0) return "";
    return encodePacketCode(exportMyPacket());
  }, [canShare, parsedTranscript.turns.length, exportMyPacket]);

  if (!isHydrated || parsedTranscript.turns.length === 0) return null;

  const doneCount = topics.filter((tp) => Boolean(topicActionChoices[tp.id])).length;
  const plan = getMyPlanTrack({ topics, specs, topicActionChoices });
  const planByTopic = new Map(plan.map((stop) => [stop.topicId, stop]));

  function goToRow(topicId: string) {
    const el = document.getElementById(`recall-${topicId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"], [role="radio"]')?.focus({ preventScroll: true });
  }
  const waiting = waitingToAdvance && isAnalyzing;
  const showQuestions = isResearchMode || studyCondition !== null;
  const questionsOpen = isResearchMode && (studyCondition === "C1" || studyCondition === "C2");

  /* ---------- pins on the map ---------- */

  const popTurn = popover ? parsedTranscript.turns.find((tr) => tr.id === popover.turnId) ?? null : null;
  const popMarked = popTurn ? prediction.markedTurnIds.includes(popTurn.id) : false;
  const popFeel = popTurn ? prediction.pinFeels[popTurn.id] : undefined;
  const feelLabel: Record<PinFeel, string> = {
    unresolved: t("pin.unresolved"),
    cutoff: t("pin.cutoff"),
    aligned: t("pin.aligned"),
  };

  function openPopoverFor(turnId: string, anchor: HTMLElement) {
    const wrap = flowWrapRef.current;
    if (!wrap) return;
    const wr = wrap.getBoundingClientRect();
    const ar = anchor.getBoundingClientRect();
    const width = Math.min(320, wr.width - 16);
    const centre = ar.left - wr.left + ar.width / 2;
    setPopover({
      turnId,
      left: Math.max(8, Math.min(wr.width - width - 8, centre - width / 2)),
      top: ar.bottom - wr.top + 10,
    });
  }

  function chooseFeel(turnId: string, feel: PinFeel) {
    if (prediction.markedTurnIds.includes(turnId)) setPinFeel(turnId, feel);
    else toggleMarkedTurn(turnId, feel);
  }

  /* ---------- actions ---------- */

  function handleEye() {
    if (pureBlindMode) setPeekAsk(true);
    else setPureBlindMode(true);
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
    if (await writeClipboard(encodePacketCode(exportMyPacket()))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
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
    const blob = new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meetingmirror-memory-${slug}-${transcriptHash}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const dissentOptions = [
    { value: "0" as const, label: "0" },
    { value: "1" as const, label: "1" },
    { value: "2" as const, label: "2" },
    { value: "3+" as const, label: "3+" },
  ];
  const stanceOptions = [t("q.stancePace"), t("q.stanceListen"), t("q.stanceHarmony"), t("q.stanceUnsure")];
  const noneLabel = t("q.none");

  return (
    <div className="mx-auto max-w-[760px] pb-8">
      {/* 1-line header */}
      <div className="relative mb-4 flex min-h-12 items-center justify-between gap-3" ref={briefRef}>
        <button
          type="button"
          aria-expanded={briefOpen}
          onClick={() => setBriefOpen((v) => !v)}
          className="flex min-w-0 items-center gap-2 rounded-[6px] py-1 pr-2 text-left text-[14px] hover:bg-wash"
        >
          <PersonAvatar name={focusProfile.name || focusPerson} isMe size="sm" />
          <span className="shrink-0 font-medium text-ink">{focusProfile.name || focusPerson}</span>
          <RoleTag tag={focusProfile.roleTag} className="hidden sm:inline-flex" />
          <span aria-hidden="true" className="text-line-strong">
            |
          </span>
          <span className="truncate text-graphite">
            {meetingBrief.title} · {shortMeetingMeta(meetingBrief).split(" · ").pop()}
          </span>
          <ChevronDownIcon className={`h-3.5 w-3.5 shrink-0 text-stone transition-transform ${briefOpen ? "rotate-180" : ""}`} />
        </button>
        <button
          type="button"
          onClick={handleEye}
          aria-pressed={!pureBlindMode}
          title={pureBlindMode ? t("predict.peek") : t("predict.hide")}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-line-strong bg-sheet px-2.5 text-[13px] text-ink hover:bg-wash"
        >
          <EyeToggleIcon open={!pureBlindMode} className="h-4 w-4" />
          <span className="hidden sm:inline">{pureBlindMode ? t("predict.peek") : t("predict.hide")}</span>
        </button>

        {briefOpen ? (
          <div className="mm-popover absolute left-0 top-full z-30 mt-1 w-[min(420px,100%)] space-y-3 p-4">
            <dl className="space-y-2 text-[14px]">
              <div>
                <dt className="mm-label">{t("brief.goal")}</dt>
                <dd className="text-ink">{meetingBrief.goal}</dd>
              </div>
              <div>
                <dt className="mm-label">{t("brief.decision")}</dt>
                <dd className="text-ink">{meetingBrief.decisionNeeded}</dd>
              </div>
            </dl>
            <ul className="flex flex-wrap gap-1.5 border-t border-line pt-3">
              {attendeeProfiles.map((a) => (
                <li key={a.name} className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
                  {a.name}
                  <RoleTag tag={a.roleTag} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Orientation */}
      <div className="mm-page-lead mb-5">
        <h1>{t("predict.lead")}</h1>
        <p>{t("predict.help")}</p>
        {isExample && pureBlindMode ? (
          <button type="button" onClick={handleEye} className="mm-link self-start text-[14px]">
            {t("predict.exampleHelp")}
          </button>
        ) : null}
      </div>

      {/* The Note in recall mode */}
      <section className="mm-note-sheet" aria-labelledby="recall-title">
        <div className="mm-note-head">
          <h2 id="recall-title" className="text-[15px] font-semibold text-ink">
            {t("predict.title")}
          </h2>
          <span className="mm-t-meta tabular-nums">
            {doneCount}/{topics.length}
          </span>
        </div>
        {topics.map((topic) => {
          const spec = specs.get(topic.id);
          const chosen = topicActionChoices[topic.id] ?? null;
          return (
            <div
              key={topic.id}
              id={`recall-${topic.id}`}
              className="mm-note-row !items-start scroll-mt-24"
              data-selected={chosen ? "true" : undefined}
            >
              <span
                className="mm-note-num pt-0.5"
                data-anchor={`row:${topic.id}`}
                data-lit={litTopic === topic.id ? "true" : undefined}
              >
                {topic.order}
              </span>
              <div className="min-w-0 space-y-2.5">
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-[16px] font-medium text-ink">{topic.neutralTitle}</span>
                  <span className="mm-t-ts">{topic.timestampStart}</span>
                </p>
                {spec ? (
                  <>
                    <p id={`q-${topic.id}`} className="mm-t-meta">
                      {spec.questionPrompt}
                    </p>
                    <div role="radiogroup" aria-labelledby={`q-${topic.id}`} className="mm-choice-seg">
                      {spec.actionOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={chosen === opt.id}
                          onClick={() => setTopicActionChoice(topic.id, opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <MiniTrack stop={planByTopic.get(topic.id)} />
                  </>
                ) : null}
              </div>
              <span />
            </div>
          );
        })}
      </section>

      {/* Optional: pin specific remarks */}
      <div className="mt-6 space-y-3">
        <button type="button" aria-expanded={pinsOpen} onClick={() => setPinsOpen((v) => !v)} className="mm-link text-[14px]">
          {pinsOpen ? t("predict.pinsClose") : t("predict.pinsOpen")}
        </button>
        {pinsOpen ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented<FlowRange>
                size="sm"
                label={t("map.range")}
                value={range}
                onChange={setRange}
                options={[
                  { value: "all", label: t("map.all") },
                  { value: "early", label: t("map.early") },
                  { value: "middle", label: t("map.middle") },
                  { value: "late", label: t("map.late") },
                ]}
              />
              <span className="mm-t-meta tabular-nums">{t("predict.pinCount", { n: prediction.markedTurnIds.length })}</span>
            </div>
            <div ref={flowWrapRef} className="relative">
              <MeetingScoreTimeline
                turns={parsedTranscript.turns}
                focusPerson={focusPerson}
                hideWords={pureBlindMode}
                showCutIcons={!pureBlindMode}
                markedTurnIds={prediction.markedTurnIds}
                pinFeels={prediction.pinFeels}
                pinJots={pinJots}
                range={range}
                topics={topics}
                activeTurnId={popover?.turnId ?? null}
                onTurnClick={(turn, anchor) => openPopoverFor(turn.id, anchor)}
                onKeyboardScrub={recordKeyboardScrubUsed}
              />
              {popover && popTurn ? (
                <div
                  ref={popoverRef}
                  role="dialog"
                  aria-label={`${popTurn.timestamp} ${popTurn.speaker}`}
                  className="mm-popover absolute z-30 w-[min(320px,calc(100%-16px))] space-y-3 p-3"
                  style={{ left: popover.left, top: popover.top }}
                >
                  <p className="flex items-center gap-2 text-[13px] text-graphite">
                    <span className="mm-t-ts">{popTurn.timestamp}</span>
                    <span className="font-medium text-ink">{popTurn.speaker}</span>
                  </p>
                  {pureBlindMode ? null : <p className="line-clamp-3 text-[14px] leading-6 text-ink-2">{popTurn.text}</p>}
                  <div role="radiogroup" aria-label={t("pin.feel")} className="mm-choice-seg w-full">
                    {FEELS.map((feel) => (
                      <button
                        key={feel}
                        type="button"
                        role="radio"
                        aria-checked={popMarked && popFeel === feel}
                        onClick={() => chooseFeel(popTurn.id, feel)}
                        className="flex-1 justify-center"
                      >
                        {feelLabel[feel]}
                      </button>
                    ))}
                  </div>
                  {popMarked ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={pinJots[popTurn.id] ?? ""}
                        onChange={(e) => setPinJot(popTurn.id, e.target.value)}
                        placeholder={t("pin.jot")}
                        className="mm-field !min-h-9 !text-[14px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          toggleMarkedTurn(popTurn.id);
                          setPopover(null);
                        }}
                        className="shrink-0 text-[13px] text-graphite hover:text-brick"
                      >
                        {t("common.remove")}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {(showQuestions || canShare) && (
        <div className="mt-8">
          {showQuestions ? (
            <MoreRow title={t("q.title")} defaultOpen={questionsOpen}>
              <div className="space-y-5 pb-5">
                <fieldset className="space-y-2">
                  <legend className="mm-label">{t("q.q1", { name: focusPerson })}</legend>
                  <Segmented
                    label={t("q.q1", { name: focusPerson })}
                    value={prediction.predictedDissentClosed ?? ("" as "0")}
                    onChange={(v) => setPrediction({ predictedDissentClosed: v })}
                    options={dissentOptions}
                  />
                </fieldset>
                <fieldset className="space-y-2">
                  <legend className="mm-label">{t("q.q2")}</legend>
                  <div role="radiogroup" aria-label={t("q.q2")} className="mm-choice-seg">
                    {[...parsedTranscript.speakers.map((s) => s.name), noneLabel].map((name) => (
                      <button
                        key={name}
                        type="button"
                        role="radio"
                        aria-checked={prediction.predictedQuietSpeaker === name}
                        onClick={() => setPrediction({ predictedQuietSpeaker: name })}
                      >
                        {name}
                        {isSameName(name, focusPerson) ? <span className="text-stone"> · {t("common.me")}</span> : null}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="space-y-2">
                  <legend className="mm-label">{t("q.q3")}</legend>
                  <div role="radiogroup" aria-label={t("q.q3")} className="mm-choice-seg">
                    {stanceOptions.map((label) => (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={prediction.intendedStance === label}
                        onClick={() => setPrediction({ intendedStance: label })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={prediction.intendedNote}
                    onChange={(e) => setPrediction({ intendedNote: e.target.value })}
                    placeholder={t("q.note")}
                    aria-label={t("q.note")}
                    className="mm-field"
                  />
                </fieldset>
              </div>
            </MoreRow>
          ) : null}
          {canShare ? (
            <MoreRow title={t("code.title")}>
              <div className="space-y-3 pb-5">
                <p className="mm-help">{t("code.help")}</p>
                <textarea
                  readOnly
                  value={packetCode}
                  aria-label={t("code.title")}
                  rows={2}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mm-field resize-none break-all font-mono !text-[12px]"
                />
                <div className="flex flex-wrap gap-2">
                  <CopyButton label={t("common.copy")} copiedLabel={t("common.copied")} copied={copied} onClick={() => void copyCode()} />
                  <button type="button" onClick={downloadCode} className="mm-cta-ghost !min-h-9 !text-[13px]">
                    <DownloadIcon className="h-3.5 w-3.5" />
                    JSON
                  </button>
                </div>
              </div>
            </MoreRow>
          ) : null}
        </div>
      )}

      <BottomBar
        top={<PlanStrip plan={plan} onHover={setLitTopic} onGo={goToRow} />}
        back={{ label: t("common.back"), onClick: () => router.push("/") }}
        middle={
          <span className="tabular-nums">
            {t("predict.progress", { n: doneCount, total: topics.length })}
          </span>
        }
        action={
          <button type="button" onClick={handleProceed} disabled={waiting} className="mm-cta">
            {waiting ? (
              <>
                <RefreshIcon className="h-4 w-4 animate-spin" />
                {t("common.loading")}
              </>
            ) : (
              <>
                {t("predict.cta")}
                <ArrowRightIcon className="h-4 w-4" />
              </>
            )}
          </button>
        }
      />

      {peekAsk ? (
        <Dialog
          title={t("peek.title")}
          labelledBy="peek-title"
          onClose={() => setPeekAsk(false)}
          footer={
            <>
              <button type="button" onClick={() => setPeekAsk(false)} className="mm-cta-ghost">
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeekAsk(false);
                  setPureBlindMode(false);
                }}
                className="mm-cta"
              >
                {t("peek.confirm")}
              </button>
            </>
          }
        >
          <p className="mm-t-body">{t("peek.body")}</p>
        </Dialog>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My tomorrow — drawn from my own choices only (blind: no transcript   */
/* outcomes, no one else's track).                                     */
/* ------------------------------------------------------------------ */

function MiniTrack({ stop }: { stop?: MyPlanTrackStop }) {
  const { t } = useLang();
  if (!stop || !stop.optionId) return null;
  const unsure = stop.polarity === "unsure" || !stop.firstStep;
  if (unsure) {
    return <p className="mm-mini-fuzzy">{t("predict.fuzzy")}</p>;
  }
  return (
    <div className="mm-mini-track" key={stop.optionId}>
      <span className="mm-mini-track-label">{t("predict.myOrder")}</span>
      <span className="mm-mini-track-step">{stop.firstStep}</span>
      {stop.secondStep ? (
        <>
          <span className="mm-mini-track-sep" aria-hidden="true">→</span>
          <span className="mm-mini-track-step" data-step="second">
            {stop.secondStep}
          </span>
        </>
      ) : null}
    </div>
  );
}

function PlanStrip({
  plan,
  onHover,
  onGo,
}: {
  plan: MyPlanTrackStop[];
  onHover: (topicId: string | null) => void;
  onGo: (topicId: string) => void;
}) {
  const { t } = useLang();
  if (plan.length === 0) return null;
  return (
    <div className="mm-plan-strip" role="group" aria-label={t("predict.planAria")}>
      <span className="mm-plan-strip-label">{t("predict.myTomorrow")}</span>
      <div className="mm-plan-strip-track score-scroll">
        {plan.map((stop, idx) => {
          const chosen = Boolean(stop.optionId);
          const unsure = chosen && (stop.polarity === "unsure" || !stop.firstStep);
          const label = chosen ? (unsure ? stop.choiceLabel : stop.firstStep || stop.choiceLabel) || "" : "";
          return (
            <span key={stop.topicId} className="flex min-w-0 items-center gap-1">
              {idx > 0 ? <span aria-hidden="true" className="mm-mini-track-sep">→</span> : null}
              <button
                type="button"
                className="mm-plan-seg"
                key={stop.optionId ?? "none"}
                data-empty={chosen ? undefined : "true"}
                data-unsure={unsure ? "true" : undefined}
                aria-label={`${t("predict.goToRow", { n: stop.order })}: ${label || t("predict.planUnset")}`}
                title={label || t("predict.planUnset")}
                onMouseEnter={() => onHover(stop.topicId)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(stop.topicId)}
                onBlur={() => onHover(null)}
                onClick={() => onGo(stop.topicId)}
              >
                <span className="mm-plan-seg-num" aria-hidden="true">
                  {stop.order}
                </span>
                {label ? <span className="truncate">{label}</span> : null}
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}
