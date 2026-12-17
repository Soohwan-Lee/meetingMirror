"use client";

import { useEffect, useMemo, useState } from "react";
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
    retryAnalyze,
  } = useMeetingMirror();

  const [previewTurnId, setPreviewTurnId] = useState<string | null>(null);
  const [activePinFeel, setActivePinFeel] = useState<PinFeel>("unresolved");
  const [waitingToAdvance, setWaitingToAdvance] = useState(false);
  const [showExportTray, setShowExportTray] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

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
  }, [studyCondition, parsedTranscript.turns.length, hasStartedSession, analysis, router]);

  // Auto-advance once background analysis finishes if user already clicked proceed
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

  const feelOptions: { value: PinFeel; label: string; activeClass: string; dotClass: string }[] = [
    {
      value: "unresolved",
      label: t("predict.feelUnresolved"),
      activeClass: "border-sky-400/60 bg-sky-500/15 text-sky-200",
      dotClass: "bg-sky-400",
    },
    {
      value: "cutoff",
      label: t("predict.feelCutoff"),
      activeClass: "border-orange-400/60 bg-orange-500/15 text-orange-200",
      dotClass: "bg-orange-400",
    },
    {
      value: "aligned",
      label: t("predict.feelAligned"),
      activeClass: "border-emerald-400/60 bg-emerald-500/15 text-emerald-200",
      dotClass: "bg-emerald-400",
    },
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

  const canShowPacketExport =
    mirrorMode === "rashomon" || studyCondition === "C2";

  return (
    <div className="space-y-6">
      {/* Header + Sealed AI & Room Status */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-400">
            {t("predict.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px] sm:leading-[1.12]">
            {t("predict.title")}
          </h1>
          <p className="text-sm leading-6 text-[#8B92A2]">{t("predict.desc")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Unified 3-Column Hairline Recall Strip */}
      <section className="obsidian-panel grid divide-y divide-white/[0.08] overflow-hidden rounded-[10px] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {/* Q1 */}
        <div className="p-5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              01
            </span>
            <p className="text-sm font-semibold leading-5 text-[#F4F5F7]">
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
                  className={`studio-ease rounded-[7px] border px-3 py-2 text-xs font-semibold transition-all duration-150 ${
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
        <div className="p-5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              02
            </span>
            <p className="text-sm font-semibold leading-5 text-[#F4F5F7]">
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
                  className={`studio-ease rounded-[7px] border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                      : "border-white/[0.08] bg-[#0D1016] text-zinc-300 hover:border-white/25"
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
              className={`studio-ease rounded-[7px] border px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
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
        <div className="p-5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-sky-400">
              03
            </span>
            <p className="text-sm font-semibold leading-5 text-[#F4F5F7]">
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
                  className={`studio-ease rounded-[7px] border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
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
            className="mt-2.5 h-9 w-full rounded-[7px] border border-white/[0.08] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-sky-400/60"
          />
        </div>
      </section>

      {/* Pure Blind Rhythm Score */}
      <section className="obsidian-panel overflow-hidden rounded-[12px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F5F7]">
              {t("predict.scoreTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-[#8B92A2]">
              {t("predict.scoreHint")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pure Blind Toggle */}
            <button
              type="button"
              onClick={() => setPureBlindMode(!pureBlindMode)}
              className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-medium transition ${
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

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-[7px] border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-sky-300">
              <PinIcon className="h-3.5 w-3.5" />
              {t("predict.pinnedCount", { n: prediction.markedTurnIds.length })}
            </span>
          </div>
        </div>

        {/* Pin Feel Selector Bar */}
        <div className="flex flex-wrap items-center gap-2 border-y border-white/[0.06] py-2.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
            {t("predict.pinFeelLabel")}:
          </span>
          {feelOptions.map((opt) => {
            const active = activePinFeel === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActivePinFeel(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? opt.activeClass
                    : "border-white/[0.08] bg-[#0D1016] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${opt.dotClass}`} />
                <span>{opt.label}</span>
              </button>
            );
          })}
          {pureBlindMode ? (
            <span className="ml-auto font-mono text-[10px] text-emerald-400/90">
              ● {t("predict.blindModeOn")}
            </span>
          ) : null}
        </div>

        <MeetingScoreTimeline
          turns={parsedTranscript.turns}
          focusPerson={focusPerson}
          mode="predict"
          mirrorMode={mirrorMode}
          pureBlind={pureBlindMode}
          markedTurnIds={prediction.markedTurnIds}
          pinFeels={prediction.pinFeels}
          activeTurnId={previewTurn?.id ?? null}
          onTurnClick={(turn) => {
            setPreviewTurnId(turn.id);
            toggleMarkedTurn(turn.id, activePinFeel);
          }}
        />

        {/* Selected Beat Status Strip (Strict Masking in Pure Blind Mode) */}
        <div className="rounded-[8px] border border-white/[0.07] bg-[#0B0D12] px-4 py-3">
          {previewTurn ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-2.5">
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

              {prediction.markedTurnIds.includes(previewTurn.id) ? (
                <div className="flex items-center gap-1.5">
                  {feelOptions.map((opt) => {
                    const isFeel =
                      (prediction.pinFeels[previewTurn.id] ?? "unresolved") ===
                      opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPinFeel(previewTurn.id, opt.value)}
                        className={`rounded-[5px] border px-2 py-0.5 text-[10px] font-medium transition ${
                          isFeel
                            ? opt.activeClass
                            : "border-white/[0.08] text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="inline-flex items-center gap-2 text-xs text-zinc-500">
              <MessageIcon className="h-3.5 w-3.5 text-zinc-500" />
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
            className="rounded-[6px] border border-orange-400/50 bg-[#141821] px-3 py-1 font-semibold text-orange-200"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Optional Blind Pin Packet Export Tray */}
      {canShowPacketExport && showExportTray ? (
        <section className="obsidian-panel space-y-3 rounded-[10px] border-sky-400/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-300">
              {t("packet.exportBtn")} · HASH {transcriptHash}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPacketJson}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#141822] px-3 text-xs font-medium text-zinc-200 transition hover:border-white/30"
              >
                <DownloadIcon className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t("packet.downloadJson")}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyPacketCode()}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition hover:border-sky-400/70"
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
            </div>
          </div>
          <p className="text-xs text-zinc-400">{t("packet.privacyNote")}</p>
        </section>
      ) : null}

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("predict.back")}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {canShowPacketExport ? (
            <button
              type="button"
              onClick={() => setShowExportTray((v) => !v)}
              className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition ${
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
            className="studio-ease group inline-flex h-11 items-center gap-3 rounded-full bg-[#F4F5F7] pl-5 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98] disabled:bg-zinc-700 disabled:text-zinc-400"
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
