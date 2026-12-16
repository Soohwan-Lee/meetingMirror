"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { MeetingScoreTimeline } from "./MeetingScoreTimeline";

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
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#1D4E73]">
          {t("predict.eyebrow")}
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-[#1C1917] sm:text-4xl">
          {t("predict.title")}
        </h1>
        <p className="text-sm leading-6 text-[#6D6861]">{t("predict.desc")}</p>
      </div>

      {/* Pre-reveal Self-Prediction Panel */}
      <section className="grid gap-5 rounded-[8px] border border-[#E6E2D8] bg-white p-5 lg:grid-cols-3">
        {/* Q1: Dissent closed count */}
        <div className="space-y-2.5">
          <p className="text-sm font-semibold leading-5 text-[#1C1917]">
            {t("predict.q1", { name: focusPerson })}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {dissentOptions.map((opt) => {
              const active = prediction.predictedDissentClosed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setPrediction({ predictedDissentClosed: opt.value })
                  }
                  className={`rounded-[5px] border px-3 py-2 text-xs font-medium transition active:scale-[0.98] ${
                    active
                      ? "border-[#1D4E73] bg-[#E8F1F8] text-[#1D4E73]"
                      : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1D4E73]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q2: Quietest / constrained voice */}
        <div className="space-y-2.5 border-t border-[#E6E2D8] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <p className="text-sm font-semibold leading-5 text-[#1C1917]">
            {t("predict.q2")}
          </p>
          <div className="flex flex-wrap gap-2">
            {parsedTranscript.speakers.map((sp) => {
              const active = prediction.predictedQuietSpeaker === sp.name;
              return (
                <button
                  key={sp.name}
                  type="button"
                  onClick={() =>
                    setPrediction({ predictedQuietSpeaker: sp.name })
                  }
                  className={`rounded-[5px] border px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                    active
                      ? "border-[#1D4E73] bg-[#E8F1F8] text-[#1D4E73]"
                      : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1D4E73]"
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
              className={`rounded-[5px] border px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                prediction.predictedQuietSpeaker === t("predict.q2.none")
                  ? "border-[#1D4E73] bg-[#E8F1F8] text-[#1D4E73]"
                  : "border-[#E6E2D8] bg-[#FBF9F5] text-[#6D6861] hover:border-[#1D4E73]"
              }`}
            >
              {t("predict.q2.none")}
            </button>
          </div>
        </div>

        {/* Q3: Intended stance + 1-line note */}
        <div className="space-y-2.5 border-t border-[#E6E2D8] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <p className="text-sm font-semibold leading-5 text-[#1C1917]">
            {t("predict.q3")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {stanceOptions.map((label) => {
              const active = prediction.intendedStance === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setPrediction({ intendedStance: label })}
                  className={`rounded-[5px] border px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                    active
                      ? "border-[#1D4E73] bg-[#E8F1F8] text-[#1D4E73]"
                      : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1D4E73]"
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
            className="h-9 w-full rounded-[5px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 text-xs text-[#1C1917] outline-none transition focus:border-[#1D4E73] focus:bg-white"
          />
        </div>
      </section>

      {/* Blind Score Pinning */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t("predict.scoreTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-[#6D6861]">
              {t("predict.scoreHint")}
            </p>
          </div>
          <span className="tabular-nums rounded-[4px] border border-[#8BB3D1] bg-[#E8F1F8] px-2.5 py-1 text-xs font-medium text-[#1D4E73]">
            {t("predict.pinnedCount", { n: prediction.markedTurnIds.length })}
          </span>
        </div>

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

        {/* Verbatim preview of clicked turn */}
        <div className="rounded-[8px] border border-[#E6E2D8] bg-[#FBF9F5] px-4 py-3">
          {previewTurn ? (
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="tabular-nums font-mono text-xs text-[#6D6861]">
                [{previewTurn.timestamp}]
              </span>
              <span className="text-xs font-semibold text-[#1C1917]">
                {previewTurn.speaker}
              </span>
              <p className="font-display text-base font-medium leading-6 text-[#1C1917]">
                “{previewTurn.text}”
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#6D6861]">
              {t("predict.previewEmpty")}
            </p>
          )}
        </div>
      </section>

      {error && waitingToAdvance ? (
        <div className="flex items-center justify-between rounded-[6px] border border-[#DC8A55] bg-[#FDF0E7] px-4 py-3 text-xs text-[#9A3F13]">
          <span>{t("predict.error")}</span>
          <button
            type="button"
            onClick={() => void retryAnalyze()}
            className="rounded border border-[#9A3F13] bg-white px-2.5 py-1 font-medium text-[#9A3F13]"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2D8] pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#E6E2D8] bg-white px-4 text-sm font-medium text-[#1C1917] transition hover:border-[#1C1917]"
        >
          ← {t("predict.back")}
        </button>

        <button
          type="button"
          disabled={waitingToAdvance && isAnalyzing}
          onClick={handleProceed}
          className="inline-flex h-11 items-center justify-center rounded-[6px] bg-[#1C1917] px-5 text-sm font-semibold text-white transition duration-200 hover:bg-[#33302D] active:scale-[0.98] disabled:bg-[#6D6861]"
        >
          {waitingToAdvance && isAnalyzing
            ? t("predict.waiting")
            : `${t("predict.cta")} →`}
        </button>
      </div>
    </div>
  );
}
