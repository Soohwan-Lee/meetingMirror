"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { encodePacketCode, type PinFeel } from "@/lib/rashomon";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { getMyPlanTrack, getTopicExecutionSpec, type MyPlanTrackStop } from "@/lib/ledger";
import { MeetingScoreTimeline, type FlowRange } from "./MeetingScoreTimeline";
import { ArrowLeftIcon, ChevronDownIcon, DownloadIcon, EyeToggleIcon, RefreshIcon } from "./icons";
import {
  Button,
  CopyButton,
  Dialog,
  DocLine,
  Eyebrow,
  FlowLane,
  Fold,
  GlassBar,
  OptionCard,
  PersonAvatar,
  Pills,
  RoleTag,
  RoomScale,
  roomPickKey,
  Segmented,
  type RoomPick,
} from "./primitives";
import { isSameName, shortMeetingMeta, writeClipboard } from "./lib";

/*
 * Step 2 — My read (optional).
 *
 * General mode: "with only this line, what would you do first tomorrow?",
 * then "would teammates pick the same?". One notes line per card, one card
 * in focus at a time, a mini lane once chosen. No transcript, no peek dialog.
 *
 * Research mode (?mode=research, C1, C2): strict pure-blind recall. Only
 * neutral topic titles (never the recorded line), masked conversation
 * lanes with zero cut-off cues while words are hidden, peek telemetry,
 * and no skip under C1 / C2.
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
    decisionLedger,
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
    roomExpectations,
    roomExpectationsFrozenAt,
    setRoomExpectation,
    setActiveMirrorLens,
    recordBlindRecallCompleted,
    recordKeyboardScrubUsed,
    retryAnalyze,
  } = useMeetingMirror();

  const [briefOpen, setBriefOpen] = useState(false);
  const [peekAsk, setPeekAsk] = useState(false);
  const [pinsOpen, setPinsOpen] = useState(false);
  const [range, setRange] = useState<FlowRange>("all");
  const [litTopic, setLitTopic] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [popover, setPopover] = useState<{ turnId: string; left: number; top: number } | null>(null);
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);
  const [copied, setCopied] = useState(false);
  const flowWrapRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const briefRef = useRef<HTMLDivElement>(null);
  const advanceTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

  const blindProtocol = studyCondition === "C1" || studyCondition === "C2";
  const researchRecall = isResearchMode || blindProtocol;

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

  const rowIdFor = (topicId: string) => decisionLedger.find((r) => r.topicId === topicId)?.id ?? null;
  /* A read made before the results were seen can't be changed afterwards. */
  const isLocked = (rowId: string) =>
    roomExpectationsFrozenAt !== null && roomExpectations[rowId]?.timing === "before-mirror";
  const isUnsure = (topicId: string, optionId: string) =>
    specs.get(topicId)?.actionOptions.find((o) => o.id === optionId)?.polarity === "unsure";
  /* General mode: an action, plus a read of the team when there is one to ask for. */
  const isFinished = (topicId: string) => {
    const choice = topicActionChoices[topicId];
    if (!choice) return false;
    const rowId = rowIdFor(topicId);
    return !rowId || Boolean(roomExpectations[rowId]) || isUnsure(topicId, choice);
  };
  const doneCount = topics.filter((tp) =>
    researchRecall ? Boolean(topicActionChoices[tp.id]) : isFinished(tp.id),
  ).length;
  const plan = getMyPlanTrack({ topics, specs, topicActionChoices });
  const planByTopic = new Map(plan.map((stop) => [stop.topicId, stop]));
  const waiting = waitingToAdvance && isAnalyzing;
  const me = focusProfile.name || focusPerson;

  function goToRow(topicId: string) {
    const el = document.getElementById(`recall-${topicId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"], [role="radio"]')?.focus({ preventScroll: true });
  }

  function handleProceed() {
    recordBlindRecallCompleted();
    if (!researchRecall && Object.keys(roomExpectations).length > 0) setActiveMirrorLens("personal");
    if (analysis) {
      router.push("/mirror");
      return;
    }
    setWaitingToAdvance(true);
    if (!isAnalyzing && error) void retryAnalyze();
  }

  function handleSkip() {
    if (!researchRecall) setActiveMirrorLens("group");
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

  const shareFold = canShare ? (
    <Fold title={t("code.title")}>
      <div className="space-y-3">
        <p className="mm-help">{t("code.help")}</p>
        <textarea
          readOnly
          value={packetCode}
          aria-label={t("code.title")}
          rows={2}
          onFocus={(e) => e.currentTarget.select()}
          className="mm-field resize-none break-all !text-[13px]"
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton label={t("common.copy")} copiedLabel={t("common.copied")} copied={copied} onClick={() => void copyCode()} />
          <Button variant="secondary" size="sm" leading={<DownloadIcon className="h-3.5 w-3.5" />} onClick={downloadCode}>
            JSON
          </Button>
        </div>
      </div>
    </Fold>
  ) : null;

  const proceedButton = (
    <Button onClick={handleProceed} disabled={waiting} leading={waiting ? <RefreshIcon className="h-4 w-4 animate-spin" /> : undefined}>
      {waiting ? t("common.loading") : researchRecall ? t("predict.cta") : t("read.cta")}
    </Button>
  );

  /* ================================================================ */
  /* General mode — 30-second read check                               */
  /* ================================================================ */
  if (!researchRecall) {
    const recordedByTopic = new Map(decisionLedger.map((r) => [r.topicId, r.recordedAs]));
    const firstOpen = topics.find((tp) => !isFinished(tp.id))?.id ?? null;
    const currentId = activeId === "none" ? null : activeId ?? firstOpen;

    const nextOpen = (topicId: string) => {
      const idx = topics.findIndex((tp) => tp.id === topicId);
      const next =
        topics.slice(idx + 1).find((tp) => !isFinished(tp.id)) ??
        topics.slice(0, idx).find((tp) => !isFinished(tp.id));
      return next ? next.id : "none";
    };

    const openCard = (topicId: string) => {
      window.clearTimeout(advanceTimer.current);
      setActiveId(topicId);
    };

    const choose = (topicId: string, optionId: string) => {
      setTopicActionChoice(topicId, optionId);
      // Stay for the second question, unless there is none left to answer.
      const rowId = rowIdFor(topicId);
      const stay = rowId !== null && !isUnsure(topicId, optionId) && !isLocked(rowId);
      openCard(stay ? topicId : nextOpen(topicId));
      if (stay) {
        // On a phone the second question opens under the bar.
        requestAnimationFrame(() =>
          document.getElementById(`room-${topicId}`)?.parentElement?.scrollIntoView({ block: "nearest" }),
        );
      }
    };

    const pickRoom = (topicId: string, rowId: string, pick: RoomPick) => {
      setRoomExpectation(rowId, pick);
      openCard(topicId);
      const next = nextOpen(topicId);
      advanceTimer.current = window.setTimeout(() => setActiveId(next), 260);
    };

    const order = plan
      .filter((s) => s.optionId)
      .map((s) => (s.polarity === "unsure" || !s.firstStep ? "?" : s.firstStep));

    return (
      <div className="mm-page" data-ink="plain">
        <div className="mx-auto max-w-[760px] pb-8">
        <div className="mm-read-top">
          <Eyebrow>{t("read.eyebrow")}</Eyebrow>
          <button type="button" className="mm-textlink text-[14px]" onClick={handleSkip}>
            {t("read.skip")}
          </button>
        </div>
        <header className="mm-read-head">
          <h1 className="mm-t-h1">{t("read.title")}</h1>
          <p className="mm-t-body mm-prose">{t("read.sub")}</p>
        </header>

        <ol className="mm-read-list">
          {topics.map((topic) => {
            const spec = specs.get(topic.id);
            const chosen = topicActionChoices[topic.id] ?? null;
            const finished = isFinished(topic.id);
            const state = topic.id === currentId ? "active" : finished ? "done" : "todo";
            const rowId = rowIdFor(topic.id);
            const askRoom = rowId && chosen && !isUnsure(topic.id, chosen) ? rowId : null;
            const roomKey = askRoom ? roomPickKey(roomExpectations[askRoom]) : null;
            const line = recordedByTopic.get(topic.id) || topic.neutralTitle;
            const stop = planByTopic.get(topic.id);
            const main = spec?.actionOptions.filter((o) => o.polarity !== "unsure") ?? [];
            const unsure = spec?.actionOptions.find((o) => o.polarity === "unsure") ?? null;
            return (
              <li
                key={topic.id}
                id={`recall-${topic.id}`}
                className="mm-read-card scroll-mt-24"
                data-state={state}
              >
                <div className="mm-read-card-head">
                  <span className="mm-t-xs">{t("read.topicOf", { n: topic.order, total: topics.length })}</span>
                  {state !== "active" ? (
                    <button type="button" className="mm-textlink ml-auto text-[13px]" onClick={() => openCard(topic.id)}>
                      {finished ? t("read.edit") : t("read.pick")}
                    </button>
                  ) : null}
                </div>
                <DocLine>
                  <span className="mm-read-line">{line}</span>
                </DocLine>

                {state === "active" && spec ? (
                  <div className="mm-read-body">
                    <p id={`q-${topic.id}`} className="mm-read-q">
                      {spec.questionPrompt}
                    </p>
                    <div role="radiogroup" aria-labelledby={`q-${topic.id}`} className="space-y-3">
                      <div className="mm-read-options">
                        {main.map((opt) => (
                          <OptionCard
                            key={opt.id}
                            checked={chosen === opt.id}
                            onSelect={() => choose(topic.id, opt.id)}
                            title={opt.label}
                            desc={
                              opt.trackVisual.secondStep
                                ? `${opt.trackVisual.firstStep} → ${opt.trackVisual.secondStep}`
                                : opt.trackVisual.firstStep
                            }
                          />
                        ))}
                      </div>
                      {unsure ? (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={chosen === unsure.id}
                          className="mm-read-unsure"
                          onClick={() => choose(topic.id, unsure.id)}
                        >
                          {t("read.unsure")}
                        </button>
                      ) : null}
                    </div>
                    {askRoom ? (
                      <div className="mm-read-room">
                        <p id={`room-${topic.id}`} className="mm-read-q">
                          {t("room.q")}
                        </p>
                        <RoomScale
                          value={roomExpectations[askRoom] ?? null}
                          onChange={(pick) => pickRoom(topic.id, askRoom, pick)}
                          labelledBy={`room-${topic.id}`}
                          locked={isLocked(askRoom)}
                        />
                        <p className="mm-help">{t(isLocked(askRoom) ? "room.locked" : "room.private")}</p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {state !== "active" && stop?.optionId ? (
                  <div className="mm-read-mini">
                    {stop.polarity === "unsure" || !stop.firstStep ? (
                      <p className="mm-help">{t("read.fuzzy")}</p>
                    ) : (
                      <FlowLane
                        key={stop.optionId}
                        name={me}
                        steps={[
                          { text: stop.firstStep, tone: "me" },
                          ...(stop.secondStep ? [{ text: stop.secondStep, tone: "ghost" as const }] : []),
                        ]}
                      />
                    )}
                    {state === "done" && roomKey ? (
                      <p className="mm-help mt-2">
                        {t("room.mine")} {t(roomKey)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {shareFold ? <div className="mt-6">{shareFold}</div> : null}

        <GlassBar
          left={
            <>
              <span className="mm-read-progress" aria-hidden="true">
                {topics.map((tp) => (
                  <span key={tp.id} data-on={isFinished(tp.id) ? "true" : undefined} />
                ))}
              </span>
              <span className="mm-count shrink-0">{t("read.progress", { n: doneCount, total: topics.length })}</span>
              {order.length > 0 ? (
                <span className="hidden min-w-0 truncate text-[13px] text-ink-3 md:inline">
                  <span className="font-medium text-ink">{t("read.yourTomorrow")}</span> {order.join(" → ")}
                </span>
              ) : null}
            </>
          }
          right={proceedButton}
        />
        </div>
      </div>
    );
  }

  /* ================================================================ */
  /* Research mode — strict pure-blind recall                          */
  /* ================================================================ */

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

  function handleEye() {
    if (pureBlindMode) setPeekAsk(true);
    else setPureBlindMode(true);
  }

  const questionsOpen = isResearchMode && blindProtocol;
  const dissentOptions = [
    { value: "0" as const, label: "0" },
    { value: "1" as const, label: "1" },
    { value: "2" as const, label: "2" },
    { value: "3+" as const, label: "3+" },
  ];
  const stanceOptions = [t("q.stancePace"), t("q.stanceListen"), t("q.stanceHarmony"), t("q.stanceUnsure")];
  const noneLabel = t("q.none");
  const popSpeaker = popTurn ? popTurn.speaker : "";

  return (
    <div className="mm-page" data-ink="plain">
      <div className="mx-auto max-w-[760px] pb-8">
      {/* Who · which meeting · transcript visibility */}
      <div className="relative mb-2 flex min-h-12 items-center justify-between gap-3 pt-2" ref={briefRef}>
        <button
          type="button"
          aria-expanded={briefOpen}
          onClick={() => setBriefOpen((v) => !v)}
          className="mm-brief-btn"
        >
          <PersonAvatar name={me} isMe size="sm" />
          <span className="shrink-0 font-semibold text-ink">{me}</span>
          <RoleTag tag={focusProfile.roleTag} className="hidden sm:inline-flex" />
          <span aria-hidden="true" className="text-faint">
            ·
          </span>
          <span className="truncate text-ink-3">
            {meetingBrief.title} · {shortMeetingMeta(meetingBrief).split(" · ").pop()}
          </span>
          <ChevronDownIcon className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${briefOpen ? "rotate-180" : ""}`} />
        </button>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleEye}
          aria-pressed={!pureBlindMode}
          title={pureBlindMode ? t("predict.peek") : t("predict.hide")}
          leading={<EyeToggleIcon open={!pureBlindMode} className="h-4 w-4" />}
        >
          <span className="hidden sm:inline">{pureBlindMode ? t("predict.peek") : t("predict.hide")}</span>
        </Button>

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
            <ul className="flex flex-wrap gap-1.5 border-t border-hair pt-3">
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

      <header className="mm-read-head">
        <h1 className="mm-t-h1">{t("predict.lead")}</h1>
        <p className="mm-t-body mm-prose">{t("predict.help")}</p>
        {isExample && pureBlindMode ? (
          <button type="button" onClick={handleEye} className="mm-textlink self-start text-[14px]">
            {t("predict.exampleHelp")}
          </button>
        ) : null}
      </header>

      {/* Recall sheet: neutral topic titles only */}
      <section className="mm-shell" aria-labelledby="recall-title">
        <div className="mm-core">
          <div className="mm-recall-head">
            <h2 id="recall-title" className="mm-t-h3">
              {t("predict.title")}
            </h2>
            <span className="mm-num">
              {doneCount}/{topics.length}
            </span>
          </div>
          <ol className="mm-recall-rows">
            {topics.map((topic) => {
              const spec = specs.get(topic.id);
              const chosen = topicActionChoices[topic.id] ?? null;
              const stop = planByTopic.get(topic.id);
              const rowId = rowIdFor(topic.id);
              const askRoom = rowId && chosen && !isUnsure(topic.id, chosen) ? rowId : null;
              return (
                <li
                  key={topic.id}
                  id={`recall-${topic.id}`}
                  className="mm-recall-row scroll-mt-24"
                  data-selected={chosen ? "true" : undefined}
                >
                  <span className="mm-read-num" data-anchor={`row:${topic.id}`} data-lit={litTopic === topic.id ? "true" : undefined}>
                    {topic.order}
                  </span>
                  <div className="min-w-0 space-y-3">
                    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[16px] font-semibold text-ink">{topic.neutralTitle}</span>
                      <span className="mm-t-ts">{topic.timestampStart}</span>
                    </p>
                    {spec ? (
                      <>
                        <p id={`q-${topic.id}`} className="mm-help">
                          {spec.questionPrompt}
                        </p>
                        <Pills
                          labelledBy={`q-${topic.id}`}
                          value={chosen}
                          onChange={(id) => setTopicActionChoice(topic.id, id)}
                          options={spec.actionOptions.map((opt) => ({ value: opt.id, label: opt.label }))}
                        />
                        {stop?.optionId ? (
                          stop.polarity === "unsure" || !stop.firstStep ? (
                            <p className="mm-help">{t("predict.fuzzy")}</p>
                          ) : (
                            <FlowLane
                              key={stop.optionId}
                              name={t("predict.myOrder")}
                              steps={[
                                { text: stop.firstStep, tone: "me" },
                                ...(stop.secondStep ? [{ text: stop.secondStep, tone: "ghost" as const }] : []),
                              ]}
                            />
                          )
                        ) : null}
                        {askRoom ? (
                          <div className="mm-read-room">
                            <p id={`room-${topic.id}`} className="mm-read-q">
                              {t("room.q")}
                            </p>
                            <RoomScale
                              value={roomExpectations[askRoom] ?? null}
                              onChange={(pick) => setRoomExpectation(askRoom, pick)}
                              labelledBy={`room-${topic.id}`}
                          locked={isLocked(askRoom)}
                            />
                            <p className="mm-help">{t(isLocked(askRoom) ? "room.locked" : "room.privateStudy")}</p>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Optional: pin specific remarks on the masked lanes */}
      <div className="mt-6 space-y-3">
        <button type="button" aria-expanded={pinsOpen} onClick={() => setPinsOpen((v) => !v)} className="mm-textlink text-[14px]">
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
              <span className="mm-count">{t("predict.pinCount", { n: prediction.markedTurnIds.length })}</span>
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
                  aria-label={`${popTurn.timestamp} ${popSpeaker}`}
                  className="mm-popover absolute z-30 w-[min(320px,calc(100%-16px))] space-y-3 p-3"
                  style={{ left: popover.left, top: popover.top }}
                >
                  <p className="flex items-center gap-2 text-[13px] text-ink-3">
                    <span className="mm-t-ts">{popTurn.timestamp}</span>
                    <span className="font-medium text-ink">{popSpeaker}</span>
                  </p>
                  {pureBlindMode ? null : <p className="line-clamp-3 text-[14px] leading-6 text-ink-2">{popTurn.text}</p>}
                  <div role="radiogroup" aria-label={t("pin.feel")} className="mm-segmented flex w-full">
                    {FEELS.map((feel) => (
                      <button
                        key={feel}
                        type="button"
                        role="radio"
                        aria-checked={popMarked && popFeel === feel}
                        onClick={() => chooseFeel(popTurn.id, feel)}
                        className="flex-1"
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
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => {
                          toggleMarkedTurn(popTurn.id);
                          setPopover(null);
                        }}
                      >
                        {t("common.remove")}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-8 space-y-3">
        <Fold title={t("q.title")} defaultOpen={questionsOpen}>
            <div className="space-y-5">
              <fieldset className="space-y-2">
                <legend className="mm-label mb-2">{t("q.q1", { name: focusPerson })}</legend>
                <Segmented
                  label={t("q.q1", { name: focusPerson })}
                  value={prediction.predictedDissentClosed ?? ("" as "0")}
                  onChange={(v) => setPrediction({ predictedDissentClosed: v })}
                  options={dissentOptions}
                />
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="mm-label mb-2">{t("q.q2")}</legend>
                <Pills
                  label={t("q.q2")}
                  value={prediction.predictedQuietSpeaker || null}
                  onChange={(name) => setPrediction({ predictedQuietSpeaker: name })}
                  options={[...parsedTranscript.speakers.map((s) => s.name), noneLabel].map((name) => ({
                    value: name,
                    label: isSameName(name, focusPerson) ? `${name} · ${t("common.me")}` : name,
                  }))}
                />
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="mm-label mb-2">{t("q.q3")}</legend>
                <Pills
                  label={t("q.q3")}
                  value={prediction.intendedStance || null}
                  onChange={(label) => setPrediction({ intendedStance: label })}
                  options={stanceOptions.map((label) => ({ value: label, label }))}
                />
                <input
                  type="text"
                  value={prediction.intendedNote}
                  onChange={(e) => setPrediction({ intendedNote: e.target.value })}
                  placeholder={t("q.note")}
                  aria-label={t("q.note")}
                  className="mm-field mt-2"
                />
              </fieldset>
            </div>
        </Fold>
        {shareFold}
      </div>

      <GlassBar
        sticky={topics.length > 4}
        top={<PlanStrip plan={plan} onHover={setLitTopic} onGo={goToRow} />}
        left={
          <>
            <Button variant="quiet" size="sm" leading={<ArrowLeftIcon className="h-4 w-4" />} onClick={() => router.push("/")}>
              <span className="sr-only sm:not-sr-only">{t("common.back")}</span>
            </Button>
            <span className="mm-count truncate">{t("predict.progress", { n: doneCount, total: topics.length })}</span>
          </>
        }
        right={
          <>
            {!blindProtocol ? (
              <Button variant="quiet" size="sm" className="hidden sm:inline-flex" onClick={handleSkip}>
                {t("read.skip")}
              </Button>
            ) : null}
            {proceedButton}
          </>
        }
      />

      {peekAsk ? (
        <Dialog
          title={t("peek.title")}
          labelledBy="peek-title"
          onClose={() => setPeekAsk(false)}
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setPeekAsk(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setPeekAsk(false);
                  setPureBlindMode(false);
                }}
              >
                {t("peek.confirm")}
              </Button>
            </>
          }
        >
          <p className="mm-t-body">{t("peek.body")}</p>
        </Dialog>
      ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My tomorrow — drawn from my own choices only (blind: no transcript   */
/* outcomes, no one else's track).                                     */
/* ------------------------------------------------------------------ */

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
    <div className="mm-plan" role="group" aria-label={t("predict.planAria")}>
      <span className="mm-plan-label">{t("predict.myTomorrow")}</span>
      <div className="mm-plan-track score-scroll">
        {plan.map((stop, idx) => {
          const chosen = Boolean(stop.optionId);
          const unsure = chosen && (stop.polarity === "unsure" || !stop.firstStep);
          const label = chosen ? (unsure ? stop.choiceLabel : stop.firstStep || stop.choiceLabel) || "" : "";
          return (
            <span key={stop.topicId} className="flex min-w-0 items-center gap-1">
              {idx > 0 ? (
                <span aria-hidden="true" className="mm-plan-sep">
                  →
                </span>
              ) : null}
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
