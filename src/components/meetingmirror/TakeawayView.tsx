"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { EvidenceBullet, Moment } from "@/lib/meetingmirror";
import { PORTRAIT_CATEGORY_KEY } from "./lib";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  PinIcon,
  RotateCcwIcon,
} from "./icons";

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
      className={`space-y-2.5 rounded-[9px] border border-white/[0.08] border-t-2 bg-[#0D1016] p-4 ${accentClass}`}
    >
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
        {title}
      </p>
      <ul className="space-y-2.5">
        {bullets.map((bullet, idx) => (
          <li
            key={idx}
            className="rounded-[7px] border border-white/[0.07] bg-[#121620] p-3 text-sm leading-6 text-zinc-200"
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
                      className="tabular-nums inline-flex items-center gap-1 rounded-[5px] border border-orange-400/35 bg-orange-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-300 transition hover:border-orange-400/60"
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

export function TakeawayView() {
  const router = useRouter();
  const { t } = useLang();
  const {
    analysis,
    parsedTranscript,
    calibration,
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

  const [copied, setCopied] = useState(false);
  const [exportedLog, setExportedLog] = useState(false);

  useEffect(() => {
    if (!analysis) {
      router.replace("/");
    }
  }, [analysis, router]);

  if (!analysis || !calibration) return null;

  const portrait = analysis.collaboratorPortrait;
  const touchedCount = touchedSinceCompose.size;

  const nonEmptySelfNotes = Object.entries(selfFlaggedNotes)
    .filter(([, text]) => text.trim().length > 0)
    .map(([turnId, note]) => ({
      turn: parsedTranscript.turns.find((tr) => tr.id === turnId) ?? null,
      turnId,
      note: note.trim(),
    }));

  const contestedItems = Object.entries(reflections)
    .filter(([, r]) => r.stance === "contested")
    .map(([momentId, r]) => ({
      moment: analysis.moments.find((m) => m.id === momentId) ?? null,
      momentId,
      reason: r.context.trim() || r.intent.trim() || t("takeaway.contestedNoReason"),
    }))
    .filter((item) => item.moment !== null);

  function jumpToMoment(momentId: string) {
    setActiveMomentId(momentId);
    router.push("/mirror");
  }

  async function copyTriggerCue() {
    const whenText = customWhenCue.trim() || chosenTrigger?.whenCue || "";
    const thenText = customThenMove.trim() || chosenTrigger?.thenMove || "";
    if (!whenText && !thenText) return;
    const text = `[MeetingMirror]\n${t("takeaway.whenLabel")}: ${whenText}\n${t("takeaway.thenLabel")}: "${thenText}"`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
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
    setTimeout(() => setExportedLog(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
            {t("takeaway.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-[34px] sm:leading-[1.12]">
            {t("takeaway.title")}
          </h1>
        </div>
        <span className="tabular-nums rounded-[6px] border border-white/[0.08] bg-[#11141B] px-3 py-1.5 font-mono text-xs text-zinc-300">
          {t("takeaway.calibrationRecap")}:{" "}
          {t("mirror.gapOverlapCounts", {
            aligned: calibration.alignedMomentIds.length,
            blind: calibration.blindSpotMomentIds.length,
            self: calibration.selfFlaggedTurnIds.length,
          })}
        </span>
      </div>

      {/* Block 1: Constructed Collaborator Dossier */}
      <section className="obsidian-panel space-y-5 rounded-[12px] p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
            {t("takeaway.portraitTitle")}
          </p>
          <p className="font-display mt-2 text-xl font-bold leading-snug text-[#F4F5F7]">
            {portrait.headline}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#8B92A2]">
            {portrait.signature}
          </p>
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

        {nonEmptySelfNotes.length > 0 ? (
          <div className="space-y-2 rounded-[9px] border border-sky-400/25 bg-sky-500/[0.06] p-4">
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">
              <PinIcon className="h-3 w-3" />
              {t("takeaway.selfNotesTitle")}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {nonEmptySelfNotes.map(({ turn, turnId, note }) => (
                <div
                  key={turnId}
                  className="rounded-[7px] border border-white/[0.08] bg-[#121620] px-3 py-2 text-xs"
                >
                  {turn ? (
                    <p className="font-mono text-[10px] text-zinc-500">
                      [{turn.timestamp}] {turn.speaker}
                    </p>
                  ) : null}
                  <p className="mt-1 text-zinc-200">{note}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Transparent Anti-Collusion Audit Trail */}
        {contestedItems.length > 0 ? (
          <div className="space-y-2 rounded-[9px] border border-amber-400/30 bg-amber-500/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-300">
                <AlertTriangleIcon className="h-3.5 w-3.5" />
                {t("takeaway.contestedTitle")}
              </p>
              <span className="text-[11px] text-amber-200/80">
                {t("takeaway.contestedDesc")}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {contestedItems.map(({ moment, momentId, reason }) =>
                moment ? (
                  <button
                    key={momentId}
                    type="button"
                    onClick={() => jumpToMoment(momentId)}
                    className="rounded-[7px] border border-white/[0.08] bg-[#12151C] p-3 text-left transition hover:border-amber-400/50"
                  >
                    <p className="font-mono text-[10px] text-amber-300">
                      {moment.timestampStart}–{moment.timestampEnd} · {moment.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-zinc-300">
                      {reason}
                    </p>
                  </button>
                ) : null,
              )}
            </div>
          </div>
        ) : null}

        {portrait.openQuestions.length > 0 ? (
          <div className="space-y-2 border-t border-white/[0.08] pt-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
              {t("takeaway.openQuestions")}
            </p>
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
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F4F5F7] px-4 text-xs font-semibold text-[#0A0B0D] transition hover:bg-white disabled:opacity-50"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>
                {isRecomposing
                  ? t("takeaway.recomposing")
                  : t("takeaway.recompose", { n: touchedCount })}
              </span>
            </button>
          ) : (
            <p className="text-xs text-zinc-500">
              {t("takeaway.recomposeHint")}
            </p>
          )}
        </div>
      </section>

      {/* Block 2 & 3: If-Then Studio + 30s Post-Meeting Check-in */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.85fr]">
        <section className="obsidian-panel space-y-4 rounded-[12px] p-5">
          <div>
            <h2 className="text-base font-semibold text-[#F4F5F7]">
              {t("takeaway.triggerTitle")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#8B92A2]">
              {t("takeaway.triggerDesc")}
            </p>
          </div>

          <div className="space-y-3">
            {analysis.triggers.map((tr) => {
              const selected = chosenTriggerId === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => selectTrigger(tr.id)}
                  className={`studio-ease w-full rounded-[9px] border p-4 text-left transition-all duration-150 ${
                    selected
                      ? "border-white/50 bg-[#171B26]"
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
                  <p className="mt-2 text-[11px] leading-4 text-[#8B92A2]">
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
                  className="mt-1 h-9 w-full rounded-[7px] border border-white/[0.1] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] outline-none focus:border-white/40"
                />
              </label>
              <label className="block">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  {t("takeaway.thenLabel")}
                </span>
                <textarea
                  value={customThenMove}
                  onChange={(e) => setCustomThenMove(e.target.value)}
                  className="mt-1 h-20 w-full resize-none rounded-[7px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] outline-none focus:border-white/40"
                />
              </label>
              <button
                type="button"
                onClick={() => void copyTriggerCue()}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.12] bg-[#161A23] px-3.5 text-xs font-semibold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                {copied ? (
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5 text-zinc-400" />
                )}
                <span>
                  {copied ? t("takeaway.copied") : t("takeaway.copyReminder")}
                </span>
              </button>
            </div>
          ) : null}
        </section>

        <section className="obsidian-panel flex flex-col justify-between gap-4 rounded-[12px] p-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                <ClockIcon className="h-3 w-3" />
                30s Check-in
              </span>
              <h2 className="mt-2 text-base font-semibold text-[#F4F5F7]">
                {t("takeaway.checkinTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#8B92A2]">
                {t("takeaway.checkinDesc")}
              </p>
            </div>

            <div className="space-y-2">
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
                    onClick={() =>
                      setCheckIn({ outcome: value, saved: false })
                    }
                    className={`w-full rounded-[7px] border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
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
              className="h-24 w-full resize-none rounded-[7px] border border-white/[0.1] bg-[#0D1016] p-3 text-xs leading-5 text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-white/40"
            />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={checkIn.outcome === "unset"}
              onClick={() => setCheckIn({ saved: true })}
              className="h-10 w-full rounded-full bg-[#F4F5F7] text-xs font-semibold text-[#0A0B0D] transition hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
            >
              {t("takeaway.checkinSave")}
            </button>
            {checkIn.saved ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("takeaway.checkinSaved")}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      {/* Collapsible Follow-up Transcript Drawer */}
      <details className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:text-[#F4F5F7]">
          <span>{t("takeaway.followUpDrawer")}</span>
          <ChevronDownIcon className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="space-y-4 border-t border-white/[0.08] bg-[#0C0E14] p-5 rounded-b-[10px]">
          <textarea
            value={followUpTranscript}
            onChange={(e) => setFollowUpTranscript(e.target.value)}
            placeholder={t("takeaway.followUpPlaceholder")}
            className="score-scroll h-32 w-full rounded-[8px] border border-white/[0.1] bg-[#090B0E] p-3 font-mono text-xs leading-6 text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-white/40"
          />
          <button
            type="button"
            disabled={
              isCheckingFollowUp ||
              !chosenTrigger ||
              !followUpTranscript.trim()
            }
            onClick={() => void checkFollowUp()}
            className="h-9 rounded-full bg-[#F4F5F7] px-4 text-xs font-semibold text-[#0A0B0D] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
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
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("takeaway.back")}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportStudyLog}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/10 px-4 text-xs font-semibold text-sky-200 transition hover:border-sky-400/60"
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
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-[#11141B] px-4 text-xs font-semibold text-zinc-200 transition hover:border-white/30"
          >
            <RotateCcwIcon className="h-3.5 w-3.5" />
            <span>{t("takeaway.newSession")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
