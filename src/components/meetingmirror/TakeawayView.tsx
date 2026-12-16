"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { EvidenceBullet, Moment } from "@/lib/meetingmirror";
import { PORTRAIT_CATEGORY_KEY } from "./lib";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CopyIcon,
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
      className={`space-y-2.5 rounded-[10px] border border-zinc-200/80 border-t-2 bg-zinc-50/75 p-4 ${accentClass}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-600">
        {title}
      </p>
      <ul className="space-y-2.5">
        {bullets.map((bullet, idx) => (
          <li
            key={idx}
            className="rounded-[8px] border border-zinc-200/70 bg-white p-3 text-sm leading-6 text-zinc-900 shadow-2xs"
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
                      className="tabular-nums inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 transition hover:border-orange-400 hover:bg-orange-100/70"
                    >
                      <span>#{mIdx + 1}</span>
                      <span>·</span>
                      <span className="font-mono">{m.timestampStart}</span>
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
    resetSession,
  } = useMeetingMirror();

  const [copied, setCopied] = useState(false);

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

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
            {t("takeaway.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-[34px] sm:leading-[1.14]">
            {t("takeaway.title")}
          </h1>
        </div>
        <span className="tabular-nums rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-2xs">
          {t("takeaway.calibrationRecap")}:{" "}
          {t("mirror.gapOverlapCounts", {
            aligned: calibration.alignedMomentIds.length,
            blind: calibration.blindSpotMomentIds.length,
            self: calibration.selfFlaggedTurnIds.length,
          })}
        </span>
      </div>

      {/* Block 1: Constructed Collaborator Dossier */}
      <section className="bezel-outer">
        <div className="bezel-inner space-y-5 p-5 sm:p-6">
          <div className="border-b border-zinc-100 pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
              {t("takeaway.portraitTitle")}
            </p>
            <p className="font-display mt-1.5 text-xl font-bold leading-snug text-zinc-950">
              {portrait.headline}
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              {portrait.signature}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <BulletSection
              title={t("takeaway.strengths")}
              accentClass="border-t-emerald-500"
              bullets={portrait.strengths}
              moments={analysis.moments}
              onJumpToMoment={jumpToMoment}
            />
            <BulletSection
              title={t("takeaway.pressures")}
              accentClass="border-t-blue-500"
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
            <div className="space-y-2 rounded-[10px] border border-blue-200/80 bg-blue-50/40 p-4">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-blue-700">
                <PinIcon className="h-3 w-3" />
                {t("takeaway.selfNotesTitle")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {nonEmptySelfNotes.map(({ turn, turnId, note }) => (
                  <div
                    key={turnId}
                    className="rounded-[8px] border border-blue-200/70 bg-white px-3 py-2 text-xs"
                  >
                    {turn ? (
                      <p className="font-mono text-[10px] text-zinc-500">
                        [{turn.timestamp}] {turn.speaker}
                      </p>
                    ) : null}
                    <p className="mt-1 text-zinc-800">{note}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {portrait.openQuestions.length > 0 ? (
            <div className="space-y-2 border-t border-zinc-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                {t("takeaway.openQuestions")}
              </p>
              <ul className="space-y-2">
                {portrait.openQuestions.map((q, idx) => (
                  <li
                    key={idx}
                    className="font-display border-l-2 border-blue-500 pl-3.5 text-base font-medium text-zinc-700"
                  >
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="border-t border-zinc-100 pt-4">
            {touchedCount >= 1 ? (
              <button
                type="button"
                disabled={isRecomposing}
                onClick={() => void recomposePortrait()}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-950 bg-white px-4 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-950 hover:text-white disabled:opacity-50"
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
        </div>
      </section>

      {/* Block 2 & 3 Asymmetric Grid: Studio If-Then Trigger + 30s Check-in */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.85fr]">
        {/* Block 2: Implementation Intention (If-Then Trigger) */}
        <section className="bezel-outer">
          <div className="bezel-inner space-y-4 p-5">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                {t("takeaway.triggerTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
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
                    className={`studio-ease w-full rounded-[12px] border p-4 text-left transition-all duration-150 active:scale-[0.99] ${
                      selected
                        ? "border-zinc-950 bg-zinc-50/75 ring-1 ring-zinc-950/[0.06]"
                        : "border-zinc-200 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 ring-1 ring-blue-200/80">
                        {t("takeaway.whenLabel")}
                      </span>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                        {t(PORTRAIT_CATEGORY_KEY[tr.motivatedByPortraitBullet])}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-zinc-900">
                      {tr.whenCue}
                    </p>

                    <div className="my-2.5 flex items-center gap-2 text-emerald-700">
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200/80">
                        {t("takeaway.thenLabel")}
                      </span>
                    </div>

                    <p className="font-display text-base font-semibold leading-6 text-zinc-950">
                      “{tr.thenMove}”
                    </p>
                    <p className="mt-2 text-[11px] leading-4 text-zinc-500">
                      {t("takeaway.shiftLabel")}: {tr.expectedShift}
                    </p>
                  </button>
                );
              })}
            </div>

            {chosenTrigger ? (
              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <label className="block">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                    {t("takeaway.whenLabel")}
                  </span>
                  <input
                    type="text"
                    value={customWhenCue}
                    onChange={(e) => setCustomWhenCue(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-3 text-xs text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    {t("takeaway.thenLabel")}
                  </span>
                  <textarea
                    value={customThenMove}
                    onChange={(e) => setCustomThenMove(e.target.value)}
                    className="mt-1 h-20 w-full resize-none rounded-[8px] border border-zinc-200 bg-zinc-50/80 p-3 text-xs leading-5 text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void copyTriggerCue()}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400 hover:bg-white"
                >
                  {copied ? (
                    <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                  <span>
                    {copied ? t("takeaway.copied") : t("takeaway.copyReminder")}
                  </span>
                </button>
              </div>
            ) : null}
          </div>
        </section>

        {/* Block 3: 30-second Post-Meeting Check-in */}
        <section className="flex flex-col justify-between gap-4 rounded-[14px] border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                <ClockIcon className="h-3 w-3" />
                30s Check-in
              </span>
              <h2 className="mt-2 text-base font-semibold text-zinc-950">
                {t("takeaway.checkinTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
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
                    onClick={() => setCheckIn({ outcome: value, saved: false })}
                    className={`flex w-full items-center justify-between rounded-[9px] border px-3.5 py-2.5 text-left text-xs font-semibold transition active:scale-[0.98] ${
                      selected
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-zinc-400 hover:bg-white"
                    }`}
                  >
                    <span>{label}</span>
                    {selected ? <CheckIcon className="h-3.5 w-3.5" /> : null}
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
              className="h-24 w-full resize-none rounded-[9px] border border-zinc-200 bg-zinc-50/80 p-3 text-xs leading-5 text-zinc-950 outline-none focus:border-zinc-950 focus:bg-white"
            />
          </div>

          <div className="space-y-2 border-t border-zinc-100 pt-4">
            <button
              type="button"
              disabled={checkIn.outcome === "unset"}
              onClick={() => setCheckIn({ saved: true })}
              className="inline-flex h-10 w-full items-center justify-center rounded-full bg-zinc-950 px-4 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
            >
              {t("takeaway.checkinSave")}
            </button>
            {checkIn.saved ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckIcon className="h-3.5 w-3.5" />
                {t("takeaway.checkinSaved")}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      {/* Block 4: Optional Transcript Follow-up Drawer */}
      <details className="group rounded-[12px] border border-zinc-200/90 bg-white [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between px-5 py-3.5 text-sm font-semibold text-zinc-900">
          <span>{t("takeaway.followUpDrawer")}</span>
          <ChevronDownIcon className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
        </summary>

        <div className="grid gap-5 border-t border-zinc-100 bg-zinc-50/50 p-5 lg:grid-cols-2 rounded-b-[12px]">
          <div className="space-y-3">
            <textarea
              value={followUpTranscript}
              onChange={(e) => setFollowUpTranscript(e.target.value)}
              placeholder={t("takeaway.followUpPlaceholder")}
              className="score-scroll h-40 w-full resize-none rounded-[10px] border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-6 text-zinc-950 outline-none focus:border-zinc-950"
            />
            <button
              type="button"
              disabled={
                !chosenTrigger ||
                followUpTranscript.trim().length === 0 ||
                isCheckingFollowUp
              }
              onClick={() => void checkFollowUp()}
              className="inline-flex h-10 items-center justify-center rounded-full bg-zinc-950 px-5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
            >
              {isCheckingFollowUp
                ? t("takeaway.followUpChecking")
                : t("takeaway.followUpRun")}
            </button>
          </div>

          <div className="rounded-[10px] border border-zinc-200 bg-white p-4">
            {!followUpReport ? (
              <p className="text-xs leading-5 text-zinc-500">
                {t("takeaway.followUpPlaceholder")}
              </p>
            ) : (
              <div className="space-y-3 text-xs leading-5 text-zinc-900">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    followUpReport.appeared
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {followUpReport.appeared
                    ? t("takeaway.appeared")
                    : t("takeaway.notDetected")}
                </span>

                {followUpReport.evidenceQuotes.length > 0 ? (
                  <ul className="space-y-1.5">
                    {followUpReport.evidenceQuotes.map((q, idx) => (
                      <li
                        key={idx}
                        className="font-display rounded-[8px] border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900"
                      >
                        “{q}”
                      </li>
                    ))}
                  </ul>
                ) : null}

                <p className="font-display text-sm font-semibold text-zinc-950">
                  {followUpReport.reflectionPrompt}
                </p>
                <p className="text-zinc-600">
                  {followUpReport.portraitDelta.note}
                </p>

                {followUpReport.portraitDelta.addToStrengths.length > 0 ? (
                  <div className="border-t border-zinc-100 pt-2">
                    <p className="font-semibold text-emerald-700">
                      {t("takeaway.deltaStrengths")}
                    </p>
                    {followUpReport.portraitDelta.addToStrengths.map(
                      (item, i) => (
                        <p key={i} className="mt-1">
                          · {item.text}
                        </p>
                      ),
                    )}
                  </div>
                ) : null}

                {followUpReport.portraitDelta.addToBlindSpots.length > 0 ? (
                  <div className="border-t border-zinc-100 pt-2">
                    <p className="font-semibold text-orange-700">
                      {t("takeaway.deltaBlindSpots")}
                    </p>
                    {followUpReport.portraitDelta.addToBlindSpots.map(
                      (item, i) => (
                        <p key={i} className="mt-1">
                          · {item.text}
                        </p>
                      ),
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </details>

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5">
        <button
          type="button"
          onClick={() => router.push("/mirror")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>{t("takeaway.back")}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            resetSession();
            router.push("/");
          }}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-950 bg-white px-4 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-950 hover:text-white"
        >
          <RotateCcwIcon className="h-3.5 w-3.5" />
          <span>{t("takeaway.newSession")}</span>
        </button>
      </div>
    </div>
  );
}
