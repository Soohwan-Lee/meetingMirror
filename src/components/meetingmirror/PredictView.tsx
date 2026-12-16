"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  LockIcon,
  MessageIcon,
  PinIcon,
} from "./icons";

export function PredictView() {
  const router = useRouter();
  const { t } = useLang();
  const {
    parsedTranscript,
    focusPerson,
    hasStartedSession,
    analysis,
    isAnalyzing,
    error,
    prediction,
    setPrediction,
    toggleMarkedTurn,
    retryAnalyze,
  } = useMeetingMirror();

  const [previewTurnId, setPreviewTurnId] = useState<string | null>(null);
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);

  // Guard: require valid parsed transcript & active session
  useEffect(() => {
    if (
      parsedTranscript.turns.length === 0 ||
      (!hasStartedSession && !analysis)
    ) {
      router.replace("/");
    }
  }, [parsedTranscript.turns.length, hasStartedSession, analysis, router]);

  // If user clicked Proceed while background analysis was finishing, advance automatically
  useEffect(() => {
    if (waitingToAdvance && analysis) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWaitingToAdvance(false);
      router.push("/mirror");
    }
  }, [waitingToAdvance, analysis, router]);

  const previewTurn = useMemo(() => {
    const targetId =
      previewTurnId ??
      prediction.markedTurnIds[prediction.markedTurnIds.length - 1] ??
      null;
    if (!targetId) return null;
    return parsedTranscript.turns.find((tr) => tr.id === targetId) ?? null;
  }, [previewTurnId, prediction.markedTurnIds, parsedTranscript.turns]);

  if (parsedTranscript.turns.length === 0) return null;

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

  function handleProceed() {
    if (analysis) {
      router.push("/mirror");
      return;
    }
    setWaitingToAdvance(true);
    if (!isAnalyzing && error) {
      void retryAnalyze();
    }
  }

  return (
    <div className="space-y-7">
      {/* Header + Sealed AI Pill */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
            {t("predict.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-[34px] sm:leading-[1.14]">
            {t("predict.title")}
          </h1>
          <p className="text-sm leading-6 text-zinc-600">{t("predict.desc")}</p>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-2xs ${
            analysis
              ? "border-emerald-200 bg-emerald-50/85 text-emerald-800"
              : "border-blue-200 bg-blue-50/85 text-blue-700"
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

      {/* 3-Card Bento Self-Prediction Panel */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* Q1: Dissent closed count */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold text-blue-600">
              01
            </span>
            <p className="text-sm font-semibold leading-5 text-zinc-950">
              {t("predict.q1", { name: focusPerson })}
            </p>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            {dissentOptions.map((opt) => {
              const active = prediction.predictedDissentClosed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setPrediction({ predictedDissentClosed: opt.value })
                  }
                  className={`studio-ease rounded-[8px] border px-3 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? "border-blue-600 bg-blue-50/90 text-blue-700 ring-1 ring-blue-500/20"
                      : "border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-blue-400 hover:bg-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q2: Quietest / constrained voice */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold text-blue-600">
              02
            </span>
            <p className="text-sm font-semibold leading-5 text-zinc-950">
              {t("predict.q2")}
            </p>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {parsedTranscript.speakers.map((sp) => {
              const active = prediction.predictedQuietSpeaker === sp.name;
              return (
                <button
                  key={sp.name}
                  type="button"
                  onClick={() =>
                    setPrediction({ predictedQuietSpeaker: sp.name })
                  }
                  className={`studio-ease rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? "border-blue-600 bg-blue-50/90 text-blue-700 ring-1 ring-blue-500/20"
                      : "border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-blue-400 hover:bg-white"
                  }`}
                >
                  {sp.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setPrediction({ predictedQuietSpeaker: t("predict.q2.none") })
              }
              className={`studio-ease rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                prediction.predictedQuietSpeaker === t("predict.q2.none")
                  ? "border-blue-600 bg-blue-50/90 font-semibold text-blue-700 ring-1 ring-blue-500/20"
                  : "border-zinc-200 bg-zinc-50/70 text-zinc-600 hover:border-blue-400 hover:bg-white"
              }`}
            >
              {t("predict.q2.none")}
            </button>
          </div>
        </div>

        {/* Q3: Intended stance + 1-line note */}
        <div className="rounded-[12px] border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold text-blue-600">
              03
            </span>
            <p className="text-sm font-semibold leading-5 text-zinc-950">
              {t("predict.q3")}
            </p>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {stanceOptions.map((label) => {
              const active = prediction.intendedStance === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setPrediction({ intendedStance: label })}
                  className={`studio-ease rounded-[8px] border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? "border-blue-600 bg-blue-50/90 text-blue-700 ring-1 ring-blue-500/20"
                      : "border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-blue-400 hover:bg-white"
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
            className="mt-2.5 h-9 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-3 text-xs text-zinc-950 outline-none transition focus:border-blue-600 focus:bg-white"
          />
        </div>
      </section>

      {/* Hero Blind Score Pinning */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              {t("predict.scoreTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {t("predict.scoreHint")}
            </p>
          </div>
          <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <PinIcon className="h-3.5 w-3.5" />
            {t("predict.pinnedCount", { n: prediction.markedTurnIds.length })}
          </span>
        </div>

        <div className="bezel-outer">
          <div className="bezel-inner overflow-hidden p-1.5">
            <MeetingScoreTimeline
              turns={parsedTranscript.turns}
              focusPerson={focusPerson}
              mode="predict"
              markedTurnIds={prediction.markedTurnIds}
              activeTurnId={previewTurn?.id ?? null}
              onTurnClick={(turn) => {
                setPreviewTurnId(turn.id);
                toggleMarkedTurn(turn.id);
              }}
            />

            {/* Floating Verbatim Preview Strip */}
            <div className="mt-2 rounded-[10px] border border-zinc-200/80 bg-zinc-50/90 px-4 py-3">
              {previewTurn ? (
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="tabular-nums rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200">
                    {previewTurn.timestamp}
                  </span>
                  <span className="text-xs font-bold text-zinc-950">
                    {previewTurn.speaker}
                  </span>
                  <p className="font-display text-[15px] font-medium leading-6 text-zinc-900">
                    “{previewTurn.text}”
                  </p>
                </div>
              ) : (
                <p className="inline-flex items-center gap-2 text-xs text-zinc-500">
                  <MessageIcon className="h-3.5 w-3.5 text-zinc-400" />
                  <span>{t("predict.previewEmpty")}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {error && waitingToAdvance ? (
        <div className="flex items-center justify-between rounded-[10px] border border-orange-300 bg-orange-50 px-4 py-3 text-xs text-orange-800">
          <span>{t("predict.error")}</span>
          <button
            type="button"
            onClick={() => void retryAnalyze()}
            className="rounded-full border border-orange-400 bg-white px-3 py-1 font-semibold text-orange-800"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("predict.back")}</span>
        </button>

        <button
          type="button"
          disabled={waitingToAdvance && isAnalyzing}
          onClick={handleProceed}
          className="studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-zinc-950 pl-5 pr-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(9,9,11,0.1),0_10px_24px_-12px_rgba(9,9,11,0.45)] transition-all duration-200 hover:bg-zinc-800 active:scale-[0.98] disabled:bg-zinc-400"
        >
          <span>
            {waitingToAdvance && isAnalyzing
              ? t("predict.waiting")
              : t("predict.cta")}
          </span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-200 group-hover:translate-x-0.5">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
