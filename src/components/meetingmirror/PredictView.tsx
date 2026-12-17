"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { encodePacketCode, type PinFeel } from "@/lib/rashomon";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MessageIcon,
  NoteIcon,
  PinIcon,
  XIcon,
} from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

type ScoreKeyAction =
  | { kind: "toggle-pin"; turnId: string }
  | { kind: "set-feel"; turnId: string; feel: PinFeel }
  | { kind: "open-jot"; turnId: string };

export function PredictView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    parsedTranscript,
    focusPerson,
    hasStartedSession,
    analysis,
    isAnalyzing,
    error,
    mirrorMode,
    studyCondition,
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
  } = useMeetingMirror();

  const [previewTurnId, setPreviewTurnId] = useState<string | null>(null);
  const [focusedTurnId, setFocusedTurnId] = useState<string | null>(null);
  const [activePinFeel, setActivePinFeel] = useState<PinFeel>("unresolved");
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);
  const [showExportTray, setShowExportTray] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showPeekConfirm, setShowPeekConfirm] = useState(false);
  const [scoreFocused, setScoreFocused] = useState(false);

  const [jotEditingTurnId, setJotEditingTurnId] = useState<string | null>(null);
  const [jotDraft, setJotDraft] = useState("");
  const skipBlurSaveRef = useRef(false);
  const jotInputRef = useRef<HTMLInputElement>(null);

  const q1SectionRef = useRef<HTMLDivElement>(null);
  const q2SectionRef = useRef<HTMLDivElement>(null);
  const q3SectionRef = useRef<HTMLDivElement>(null);
  const scoreSectionRef = useRef<HTMLElement>(null);

  // Guard: C0 skips Blind Recall directly to /mirror; otherwise require valid parsed transcript & active session
  useEffect(() => {
    if (studyCondition === "C0") {
      router.replace("/mirror");
      return;
    }
    if (
      parsedTranscript.turns.length === 0 ||
      (!hasStartedSession && !analysis)
    ) {
      router.replace("/");
    }
  }, [
    studyCondition,
    parsedTranscript.turns.length,
    hasStartedSession,
    analysis,
    router,
  ]);

  // Auto-advance once background analysis finishes if user already clicked proceed
  useEffect(() => {
    if (waitingToAdvance && analysis) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWaitingToAdvance(false);
      router.push("/mirror");
    }
  }, [waitingToAdvance, analysis, router]);

  useEffect(() => {
    if (jotEditingTurnId) {
      jotInputRef.current?.focus();
    }
  }, [jotEditingTurnId]);

  const previewTurn = useMemo(() => {
    const targetId =
      previewTurnId ??
      prediction.markedTurnIds[prediction.markedTurnIds.length - 1] ??
      null;
    if (!targetId) return null;
    return parsedTranscript.turns.find((tr) => tr.id === targetId) ?? null;
  }, [previewTurnId, prediction.markedTurnIds, parsedTranscript.turns]);

  const canShowPacketExport =
    mirrorMode === "rashomon" || studyCondition === "C2";

  const packetSnapshot = useMemo(() => {
    if (!canShowPacketExport || !showExportTray || parsedTranscript.turns.length === 0) {
      return null;
    }
    const packet = exportMyPacket();
    const code = encodePacketCode(packet);
    return { packet, code };
  }, [canShowPacketExport, showExportTray, parsedTranscript.turns.length, exportMyPacket]);

  const openJotEditor = useCallback(
    (turnId: string, existingNote: string) => {
      skipBlurSaveRef.current = false;
      setJotDraft(existingNote.slice(0, 80));
      setJotEditingTurnId(turnId);
    },
    [],
  );

  const commitJotEditor = useCallback(
    (turnId: string) => {
      if (skipBlurSaveRef.current) {
        skipBlurSaveRef.current = false;
        return;
      }
      setPinJot(turnId, jotDraft);
      setJotEditingTurnId(null);
    },
    [jotDraft, setPinJot],
  );

  const returnFocusToScore = useCallback((turnId: string) => {
    const container = scoreSectionRef.current;
    if (!container) return;
    const target =
      container.querySelector<HTMLElement>(`[data-turn-id="${turnId}"]`) ??
      container.querySelector<HTMLElement>('[role="group"][aria-roledescription="meeting score"]');
    target?.focus();
  }, []);

  const handleScoreKeyAction = useCallback(
    (action: ScoreKeyAction) => {
      if (action.kind === "toggle-pin") {
        const wasPinned = prediction.markedTurnIds.includes(action.turnId);
        setFocusedTurnId(action.turnId);
        setPreviewTurnId(action.turnId);
        toggleMarkedTurn(action.turnId, activePinFeel);
        if (wasPinned && jotEditingTurnId === action.turnId) {
          setJotEditingTurnId(null);
        }
        return;
      }
      if (action.kind === "set-feel") {
        setActivePinFeel(action.feel);
        setFocusedTurnId(action.turnId);
        setPreviewTurnId(action.turnId);
        setPinFeel(action.turnId, action.feel);
        return;
      }
      if (action.kind === "open-jot") {
        setFocusedTurnId(action.turnId);
        setPreviewTurnId(action.turnId);
        if (!prediction.markedTurnIds.includes(action.turnId)) {
          toggleMarkedTurn(action.turnId, activePinFeel);
        }
        openJotEditor(action.turnId, pinJots[action.turnId] ?? "");
      }
    },
    [
      activePinFeel,
      jotEditingTurnId,
      openJotEditor,
      pinJots,
      prediction.markedTurnIds,
      setPinFeel,
      toggleMarkedTurn,
    ],
  );

  if (parsedTranscript.turns.length === 0) return null;

  const q1Done = prediction.predictedDissentClosed !== null;
  const q2Done = prediction.predictedQuietSpeaker.trim() !== "";
  const q3Done = prediction.intendedStance.trim() !== "";
  const pinsDone = prediction.markedTurnIds.length >= 1;
  const doneCount = [q1Done, q2Done, q3Done, pinsDone].filter(Boolean).length;
  const unansweredCount = 4 - doneCount;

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

  const feelOptions: {
    value: PinFeel;
    kbd: string;
    label: string;
    activeClass: string;
    shapeClass: string;
  }[] = [
    {
      value: "unresolved",
      kbd: "1",
      label: t("predict.feelUnresolved"),
      activeClass: "border-sky-400/60 bg-sky-500/15 text-sky-200",
      shapeClass: "h-2 w-2 rounded-full ring-[1.5px] ring-sky-400 bg-transparent",
    },
    {
      value: "cutoff",
      kbd: "2",
      label: t("predict.feelCutoff"),
      activeClass: "border-orange-400/60 bg-orange-500/15 text-orange-200",
      shapeClass: "h-2 w-2 rotate-45 rounded-[1.5px] bg-orange-400",
    },
    {
      value: "aligned",
      kbd: "3",
      label: t("predict.feelAligned"),
      activeClass: "border-emerald-400/60 bg-emerald-500/15 text-emerald-200",
      shapeClass: "h-2 w-2 rounded-full bg-emerald-400",
    },
  ];

  const checklistSteps = [
    {
      id: "q1",
      num: "1",
      label: t("predict.check.q1"),
      done: q1Done,
      targetRef: q1SectionRef,
    },
    {
      id: "q2",
      num: "2",
      label: t("predict.check.q2"),
      done: q2Done,
      targetRef: q2SectionRef,
    },
    {
      id: "q3",
      num: "3",
      label: t("predict.check.q3"),
      done: q3Done,
      targetRef: q3SectionRef,
    },
    {
      id: "pins",
      num: "4",
      label:
        prediction.markedTurnIds.length > 0
          ? t("predict.pinnedCount", { n: prediction.markedTurnIds.length })
          : t("predict.check.pins"),
      done: pinsDone,
      targetRef: scoreSectionRef,
    },
  ];

  function scrollToChecklistStep(
    targetRef: { current: HTMLElement | null },
  ) {
    const el = targetRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const firstFocusable = el.querySelector<HTMLElement>(
      'button:not([disabled]), [tabindex="0"], input',
    );
    firstFocusable?.focus({ preventScroll: true });
  }

  function handlePeekButtonClick() {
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

  function handleConfirmPeek() {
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
    if (!isAnalyzing && error) {
      void retryAnalyze();
    }
  }

  function handleDownloadPacketJson() {
    const packet = exportMyPacket();
    const slug =
      packet.speaker
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9가-힣]+/g, "-")
        .replace(/^-+|-+$/g, "") || "speaker";
    const blob = new Blob([JSON.stringify(packet, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `meetingmirror-pin-${slug}-${transcriptHash}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyPacketCode() {
    const code = encodePacketCode(exportMyPacket());
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  }

  const isPreviewPinned = previewTurn
    ? prediction.markedTurnIds.includes(previewTurn.id)
    : false;
  const currentJot = previewTurn ? pinJots[previewTurn.id] ?? "" : "";
  const isEditingJot = previewTurn
    ? jotEditingTurnId === previewTurn.id
    : false;

  return (
    <div className="space-y-6">
      {/* Header + Read-Only Lens Chip + Sealed Status */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="mm-eyebrow text-sky-400">{t("predict.eyebrow")}</p>
          <h1 className="font-display text-[26px] leading-[1.12] font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px]">
            {t("predict.title")}
          </h1>
          <p className="text-sm leading-6 text-[#8B92A2]">{t("predict.desc")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#141822] px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-200">
            {t("lens.chip", { name: focusPerson })}
          </span>
          {prediction.peekedTranscript ? (
            <span className="rounded-[6px] border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] text-amber-300">
              {t("predict.peekedBadge")}
            </span>
          ) : null}
          <span
            className={`inline-flex items-center gap-2 rounded-[6px] border px-3 py-1.5 font-mono text-[11px] font-medium ${
              analysis
                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                : "border-sky-400/30 bg-sky-500/10 text-sky-300"
            }`}
          >
            <LockIcon className="h-3.5 w-3.5" />
            <span>
              {analysis
                ? t("predict.readySealedBadge")
                : t("predict.sealedBadge")}
            </span>
          </span>
        </div>
      </div>

      {/* Sticky Recall Checklist Rail */}
      <nav
        aria-label="Blind recall checklist"
        className="obsidian-panel flex flex-wrap items-center gap-2 rounded-[10px] px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-[#11141B]/90 lg:sticky lg:top-[64px] lg:z-30"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {checklistSteps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => scrollToChecklistStep(step.targetRef)}
              className={`mm-focus-recall inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition ${
                step.done
                  ? "border-sky-400/40 bg-sky-500/10 text-sky-100 hover:border-sky-400/70"
                  : "border-white/[0.10] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
              }`}
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-semibold ${
                  step.done
                    ? "bg-sky-400 text-[#0A0B0D]"
                    : "border border-white/20 text-zinc-300"
                }`}
              >
                {step.done ? <CheckIcon className="h-2.5 w-2.5" /> : step.num}
              </span>
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          <div className="h-1 w-24 overflow-hidden rounded-full bg-white/[0.08] sm:w-28">
            <div
              className="h-full rounded-full bg-sky-400 transition-all duration-200"
              style={{ width: `${(doneCount / 4) * 100}%` }}
            />
          </div>
          <span className="font-mono text-[11px] tabular-nums text-zinc-300">
            {doneCount}/4
          </span>
        </div>
      </nav>

      {/* Unified 3-Column Hairline Recall Strip */}
      <section className="obsidian-panel grid divide-y divide-white/[0.08] overflow-hidden rounded-[10px] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {/* Q1 */}
        <div
          ref={q1SectionRef}
          className={`p-5 transition-shadow duration-200 ${
            q1Done ? "shadow-[inset_0_2px_0_#38BDF8]" : ""
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              01
            </span>
            {q1Done ? (
              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            ) : null}
            <p
              id="predict-q1-label"
              className="text-sm font-semibold leading-5 text-[#F4F5F7]"
            >
              {t("predict.q1", { name: focusPerson })}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="predict-q1-label"
            className="mt-3.5 grid grid-cols-2 gap-2"
          >
            {dissentOptions.map((opt) => {
              const active = prediction.predictedDissentClosed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    setPrediction({ predictedDissentClosed: opt.value })
                  }
                  className={`mm-focus-recall studio-ease min-h-9 rounded-[8px] border px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                      : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q2 */}
        <div
          ref={q2SectionRef}
          className={`p-5 transition-shadow duration-200 ${
            q2Done ? "shadow-[inset_0_2px_0_#38BDF8]" : ""
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              02
            </span>
            {q2Done ? (
              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            ) : null}
            <p
              id="predict-q2-label"
              className="text-sm font-semibold leading-5 text-[#F4F5F7]"
            >
              {t("predict.q2")}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="predict-q2-label"
            className="mt-3.5 flex flex-wrap gap-2"
          >
            {parsedTranscript.speakers.map((sp, idx) => {
              const active = prediction.predictedQuietSpeaker === sp.name;
              const isFocus =
                sp.name.trim().toLowerCase() ===
                focusPerson.trim().toLowerCase();
              const tone = getSpeakerTone(idx, isFocus);
              return (
                <button
                  key={sp.name}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    setPrediction({ predictedQuietSpeaker: sp.name })
                  }
                  className={`mm-focus-recall studio-ease inline-flex min-h-9 items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                      : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                  >
                    {getInitials(sp.name)}
                  </span>
                  <span>{sp.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={
                prediction.predictedQuietSpeaker === t("predict.q2.none")
              }
              onClick={() =>
                setPrediction({ predictedQuietSpeaker: t("predict.q2.none") })
              }
              className={`mm-focus-recall studio-ease min-h-9 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                prediction.predictedQuietSpeaker === t("predict.q2.none")
                  ? "border-sky-400 bg-sky-500/15 font-semibold text-[#F4F5F7]"
                  : "border-white/[0.08] bg-[#0D1016] text-zinc-400 hover:border-white/25"
              }`}
            >
              {t("predict.q2.none")}
            </button>
          </div>
        </div>

        {/* Q3 */}
        <div
          ref={q3SectionRef}
          className={`p-5 transition-shadow duration-200 ${
            q3Done ? "shadow-[inset_0_2px_0_#38BDF8]" : ""
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              03
            </span>
            {q3Done ? (
              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            ) : null}
            <p
              id="predict-q3-label"
              className="text-sm font-semibold leading-5 text-[#F4F5F7]"
            >
              {t("predict.q3")}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="predict-q3-label"
            className="mt-3.5 flex flex-wrap gap-1.5"
          >
            {stanceOptions.map((label) => {
              const active = prediction.intendedStance === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPrediction({ intendedStance: label })}
                  className={`mm-focus-recall studio-ease min-h-9 rounded-[8px] border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                      : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
                  }`}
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
            className="mm-focus-recall mt-2.5 h-9 w-full rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400/60"
          />
        </div>
      </section>

      {/* Pure Blind Rhythm Score */}
      <section
        ref={scoreSectionRef}
        className="obsidian-panel space-y-3 overflow-hidden rounded-[12px] p-4"
      >
        {/* Integrated Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F5F7]">
              {t("predict.scoreTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-[#8B92A2]">
              {t("predict.scoreHint")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Integrated Feel Selector */}
            <div
              role="radiogroup"
              aria-label={t("predict.pinFeelLabel")}
              className="mm-seg"
            >
              {feelOptions.map((opt) => {
                const active = activePinFeel === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setActivePinFeel(opt.value)}
                    className="mm-focus-recall inline-flex items-center gap-1.5"
                  >
                    <kbd className="mm-kbd">{opt.kbd}</kbd>
                    <span className={opt.shapeClass} aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Pure Blind Status Chip */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-1 font-mono text-[10px] font-medium ${
                pureBlindMode
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-400/35 bg-amber-500/10 text-amber-300"
              }`}
            >
              {pureBlindMode ? (
                <>
                  <EyeOffIcon className="h-3 w-3" />
                  <span>{t("predict.blindModeOn")}</span>
                </>
              ) : (
                <>
                  <EyeIcon className="h-3 w-3" />
                  <span>{t("predict.peekedBadge")}</span>
                </>
              )}
            </span>

            {/* Peek Toggle */}
            <button
              type="button"
              onClick={handlePeekButtonClick}
              className={`mm-focus-recall inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[11px] font-medium transition ${
                pureBlindMode
                  ? "border-white/20 bg-[#171B26] text-zinc-200 hover:border-white/40"
                  : "border-amber-400/40 bg-amber-500/15 text-amber-200"
              }`}
            >
              {pureBlindMode ? (
                <>
                  <EyeOffIcon className="h-3.5 w-3.5 text-sky-400" />
                  <span>{t("predict.peekWords")}</span>
                </>
              ) : (
                <>
                  <EyeIcon className="h-3.5 w-3.5 text-amber-300" />
                  <span>{t("predict.hideWords")}</span>
                </>
              )}
            </button>

            {showPeekConfirm && pureBlindMode ? (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-[6px] border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px]">
                <span className="text-amber-200">
                  {t("predict.peekConfirm")}
                </span>
                <button
                  type="button"
                  onClick={handleConfirmPeek}
                  className="mm-focus rounded-[4px] bg-amber-400 px-2 py-0.5 font-semibold text-[#0A0B0D] transition hover:bg-amber-300"
                >
                  {t("predict.peekConfirmAction")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPeekConfirm(false)}
                  className="mm-focus rounded-[4px] border border-white/[0.14] px-2 py-0.5 text-zinc-300 transition hover:text-white"
                >
                  {t("predict.peekConfirmCancel")}
                </button>
              </div>
            ) : null}

            {/* Pinned Counter */}
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-[6px] border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-sky-300">
              <PinIcon className="h-3.5 w-3.5" />
              {t("predict.pinnedCount", {
                n: prediction.markedTurnIds.length,
              })}
            </span>
          </div>
        </div>

        {/* Timeline */}
        <MeetingScoreTimeline
          turns={parsedTranscript.turns}
          focusPerson={focusPerson}
          mode="predict"
          mirrorMode={mirrorMode}
          pureBlind={pureBlindMode}
          markedTurnIds={prediction.markedTurnIds}
          pinFeels={prediction.pinFeels}
          pinJots={pinJots}
          activeTurnId={previewTurn?.id ?? null}
          focusedTurnId={focusedTurnId}
          onFocusTurn={(turnId) => {
            setFocusedTurnId(turnId);
            setPreviewTurnId(turnId);
          }}
          onTurnClick={(turn) => {
            const wasPinned = prediction.markedTurnIds.includes(turn.id);
            setFocusedTurnId(turn.id);
            setPreviewTurnId(turn.id);
            toggleMarkedTurn(turn.id, activePinFeel);
            if (wasPinned && jotEditingTurnId === turn.id) {
              setJotEditingTurnId(null);
            }
          }}
          onKeyAction={handleScoreKeyAction}
          onKeyboardScrub={recordKeyboardScrubUsed}
          onScoreFocusChange={setScoreFocused}
        />

        {/* Keyboard Hint Bar */}
        {!uiFlags.keyHintDismissed ? (
          <div
            className={`hidden flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[8px] border bg-[#0B0D12] px-3 py-2 text-[11px] text-zinc-400 transition-colors duration-150 md:flex [@media(hover:none)]:hidden ${
              scoreFocused
                ? "border-sky-400/30 text-zinc-300"
                : "border-white/[0.06]"
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">←</kbd>
              <kbd className="mm-kbd">→</kbd>
              <span>{t("kbd.move")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">↑</kbd>
              <kbd className="mm-kbd">↓</kbd>
              <span>{t("kbd.lane")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">PgUp</kbd>
              <kbd className="mm-kbd">PgDn</kbd>
              <span>{t("kbd.phase")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">Space</kbd>
              <span>{t("kbd.pin")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">1</kbd>
              <kbd className="mm-kbd">2</kbd>
              <kbd className="mm-kbd">3</kbd>
              <span>{t("kbd.feel")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">J</kbd>
              <span>{t("kbd.jot")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="mm-kbd">Esc</kbd>
              <span>{t("kbd.close")}</span>
            </span>
            <button
              type="button"
              onClick={() => setUiFlag("keyHintDismissed", true)}
              aria-label={t("kbd.close")}
              className="mm-focus ml-auto rounded-[4px] p-1 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200"
            >
              <XIcon className="h-3 w-3" />
            </button>
          </div>
        ) : null}

        {/* Beat Inspector + Private Memory Jot */}
        <div className="space-y-2.5 rounded-[8px] border border-white/[0.07] bg-[#0B0D12] px-4 py-3">
          {previewTurn ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-baseline gap-2.5">
                  <span className="tabular-nums rounded-[4px] border border-white/[0.1] bg-[#141821] px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-300">
                    {previewTurn.timestamp}
                  </span>
                  <span className="text-xs font-bold text-[#F4F5F7]">
                    {previewTurn.speaker}
                  </span>
                  {pureBlindMode ? (
                    <p className="font-mono text-xs text-zinc-400">
                      {t("predict.maskedBeatLabel", {
                        n: previewTurn.charCount,
                        speaker: previewTurn.speaker,
                      })}
                    </p>
                  ) : (
                    <p className="font-display text-[15px] font-medium leading-6 text-zinc-200">
                      “{previewTurn.text}”
                    </p>
                  )}
                </div>

                {isPreviewPinned ? (
                  <div
                    role="radiogroup"
                    aria-label={t("predict.pinFeelLabel")}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {feelOptions.map((opt) => {
                      const isFeel =
                        (prediction.pinFeels[previewTurn.id] ??
                          "unresolved") === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={isFeel}
                          onClick={() => setPinFeel(previewTurn.id, opt.value)}
                          className={`mm-focus-recall inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[10px] font-medium transition ${
                            isFeel
                              ? opt.activeClass
                              : "border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <span className={opt.shapeClass} aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* Private 1-line Memory Jot (pinned beats only; zero raw text leakage) */}
              {isPreviewPinned ? (
                <div className="space-y-1.5 border-t border-white/[0.06] pt-2.5">
                  {isEditingJot ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={jotInputRef}
                        type="text"
                        maxLength={80}
                        value={jotDraft}
                        onChange={(e) =>
                          setJotDraft(e.target.value.slice(0, 80))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitJotEditor(previewTurn.id);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            skipBlurSaveRef.current = true;
                            setJotEditingTurnId(null);
                            returnFocusToScore(previewTurn.id);
                          }
                        }}
                        onBlur={() => commitJotEditor(previewTurn.id)}
                        placeholder={t("predict.jotPlaceholder")}
                        className="mm-focus-recall h-9 min-w-[200px] flex-1 rounded-[8px] border border-sky-400/40 bg-[#0D1016] px-3 text-xs text-[#F4F5F7] placeholder:text-zinc-500 focus:border-sky-400"
                      />
                      <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                        {jotDraft.length}/80
                      </span>
                    </div>
                  ) : currentJot.trim() ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <NoteIcon className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                      <span className="text-[11px] font-medium text-zinc-400">
                        {t("predict.jotYourNote")}:
                      </span>
                      <span className="text-sky-100">{currentJot}</span>
                      <button
                        type="button"
                        onClick={() => openJotEditor(previewTurn.id, currentJot)}
                        className="mm-focus-recall ml-auto rounded-[4px] font-mono text-[10px] font-medium text-sky-300 underline-offset-2 hover:underline"
                      >
                        {t("predict.jotEdit")}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openJotEditor(previewTurn.id, "")}
                      className="mm-focus-recall inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-dashed border-white/[0.14] px-2.5 text-[11px] text-zinc-400 transition hover:border-sky-400/50 hover:text-sky-200"
                    >
                      <NoteIcon className="h-3 w-3" />
                      <span>{t("predict.jotAdd")}</span>
                      <kbd className="mm-kbd ml-0.5">J</kbd>
                    </button>
                  )}

                  <p className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
                    <LockIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                    <span>{t("predict.jotPrivacy")}</span>
                  </p>
                </div>
              ) : null}
            </>
          ) : (
            <p className="inline-flex items-center gap-2 text-xs text-zinc-400">
              <MessageIcon className="h-3.5 w-3.5 text-zinc-400" />
              <span>{t("predict.previewEmpty")}</span>
            </p>
          )}
        </div>
      </section>

      {error && waitingToAdvance ? (
        <div className="flex items-center justify-between rounded-[8px] border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-xs text-orange-200">
          <span>{t("predict.error")}</span>
          <button
            type="button"
            onClick={() => void retryAnalyze()}
            className="mm-focus rounded-[6px] border border-orange-400/50 bg-[#141821] px-3 py-1 font-semibold text-orange-200"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Blind Pin Packet Share Card */}
      {canShowPacketExport && showExportTray && packetSnapshot ? (
        <section className="obsidian-panel grid gap-4 rounded-[10px] border-sky-400/30 p-4 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0 space-y-3">
            <p className="mm-eyebrow text-sky-300">
              BLIND PIN PACKET · mm-packet-v1
            </p>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[8px] border border-white/[0.08] bg-[#0B0D12] px-2.5 py-2">
                <p className="mm-eyebrow">{t("packet.hashLabel")}</p>
                <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-[#F4F5F7]">
                  {transcriptHash}
                </p>
              </div>
              <div className="rounded-[8px] border border-white/[0.08] bg-[#0B0D12] px-2.5 py-2">
                <p className="mm-eyebrow">PINS</p>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-[#F4F5F7]">
                  {prediction.markedTurnIds.length}
                </p>
              </div>
              <div className="rounded-[8px] border border-white/[0.08] bg-[#0B0D12] px-2.5 py-2">
                <p className="mm-eyebrow">WORDS</p>
                <p
                  className={`mt-0.5 font-mono text-xs ${
                    prediction.peekedTranscript
                      ? "text-amber-300"
                      : "text-emerald-300"
                  }`}
                >
                  {lang === "ko"
                    ? prediction.peekedTranscript
                      ? "원문 열람"
                      : "봉인됨"
                    : prediction.peekedTranscript
                      ? "Peeked"
                      : "Sealed"}
                </p>
              </div>
            </div>

            <div className="grid gap-3 rounded-[8px] border border-white/[0.06] bg-[#0B0D12] p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="mm-eyebrow text-emerald-300">
                  {t("packet.contains")}
                </p>
                <ul className="space-y-1 text-[11px] text-zinc-300">
                  <li className="flex items-center gap-1.5">
                    <CheckIcon className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span>{t("packet.containsPins")}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckIcon className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span>{t("packet.containsQ")}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckIcon className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span>{t("packet.containsHash")}</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <p className="mm-eyebrow text-zinc-400">
                  {t("packet.neverContains")}
                </p>
                <ul className="space-y-1 text-[11px] text-zinc-400">
                  <li className="flex items-center gap-1.5">
                    <XIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                    <span>{t("packet.neverWords")}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <XIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                    <span>{t("packet.neverJots")}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <XIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                    <span>{t("packet.neverOtherNames")}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="truncate rounded-[6px] border border-white/[0.08] bg-[#090B0F] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300">
              {packetSnapshot.code.length > 36
                ? `${packetSnapshot.code.slice(0, 20)}…${packetSnapshot.code.slice(-8)}`
                : packetSnapshot.code}{" "}
              · {packetSnapshot.code.length} chars
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2 md:w-48">
            <button
              type="button"
              onClick={() => void handleCopyPacketCode()}
              className="mm-focus-recall inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition hover:border-sky-400/70"
            >
              {copiedCode ? (
                <CheckIcon className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <CopyIcon className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedCode ? t("packet.copied") : t("packet.copyCode")}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPacketJson}
              className="mm-focus-recall inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#141822] px-3 text-xs font-medium text-zinc-200 transition hover:border-white/30"
            >
              <DownloadIcon className="h-3.5 w-3.5 text-zinc-400" />
              <span>{t("packet.downloadJson")}</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mm-focus inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("predict.back")}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {unansweredCount > 0 ? (
            <span className="text-[11px] text-zinc-400">
              {t("predict.nudge", { n: unansweredCount })}
            </span>
          ) : null}

          {canShowPacketExport ? (
            <button
              type="button"
              onClick={() => setShowExportTray((v) => !v)}
              className={`mm-focus-recall inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition ${
                showExportTray
                  ? "border-sky-400/50 bg-sky-500/15 text-sky-200"
                  : "border-white/[0.12] bg-[#11141B] text-zinc-200 hover:border-white/30"
              }`}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>{t("packet.exportBtn")}</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={waitingToAdvance && isAnalyzing}
            onClick={handleProceed}
            className="mm-focus studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98] disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            <span>
              {waitingToAdvance && isAnalyzing
                ? t("predict.waiting")
                : t("predict.cta")}
            </span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
