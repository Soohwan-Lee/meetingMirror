"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { EvidenceBullet, Moment } from "@/lib/meetingmirror";
import { PORTRAIT_CATEGORY_KEY } from "./lib";

function BulletSection({
  title,
  bullets,
  moments,
  onJumpToMoment,
}: {
  title: string;
  bullets: EvidenceBullet[];
  moments: Moment[];
  onJumpToMoment: (momentId: string) => void;
}) {
  if (bullets.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
        {title}
      </p>
      <ul className="space-y-2.5">
        {bullets.map((bullet, idx) => (
          <li
            key={idx}
            className="rounded-[6px] border border-[#ECE8E0] bg-[#FBF9F5] p-3 text-sm leading-6 text-[#1C1917]"
          >
            <p>{bullet.text}</p>
            {bullet.evidenceMomentIds.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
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
                      className="tabular-nums rounded-[4px] border border-[#E6E2D8] bg-white px-2 py-0.5 text-[11px] font-medium text-[#9A3F13] transition hover:border-[#9A3F13]"
                    >
                      #{mIdx + 1} · {m.timestampStart}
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
    calibration,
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
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#2B5C35]">
          {t("takeaway.eyebrow")}
        </p>
        <h1 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-[#1C1917] sm:text-4xl">
          {t("takeaway.title")}
        </h1>
      </div>

      {/* Block 1: Calibration Recap + Constructed Portrait */}
      <section className="space-y-5 rounded-[8px] border border-[#E6E2D8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D8] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
              {t("takeaway.portraitTitle")}
            </p>
            <p className="font-editorial mt-1.5 text-xl font-medium leading-snug text-[#1C1917]">
              {portrait.headline}
            </p>
          </div>
          <span className="tabular-nums rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 py-1 text-xs font-medium text-[#6D6861]">
            {t("takeaway.calibrationRecap")}:{" "}
            {t("mirror.gapOverlapCounts", {
              aligned: calibration.alignedMomentIds.length,
              blind: calibration.blindSpotMomentIds.length,
              self: calibration.selfFlaggedTurnIds.length,
            })}
          </span>
        </div>

        <p className="text-sm leading-6 text-[#6D6861]">{portrait.signature}</p>

        <div className="grid gap-5 md:grid-cols-3">
          <BulletSection
            title={t("takeaway.strengths")}
            bullets={portrait.strengths}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
          <BulletSection
            title={t("takeaway.pressures")}
            bullets={portrait.pressures}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
          <BulletSection
            title={t("takeaway.blindSpots")}
            bullets={portrait.blindSpots}
            moments={analysis.moments}
            onJumpToMoment={jumpToMoment}
          />
        </div>

        {portrait.openQuestions.length > 0 ? (
          <div className="space-y-2 border-t border-[#E6E2D8] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6D6861]">
              {t("takeaway.openQuestions")}
            </p>
            <ul className="space-y-1.5">
              {portrait.openQuestions.map((q, idx) => (
                <li
                  key={idx}
                  className="font-editorial border-l-2 border-[#E6E2D8] pl-3 text-base italic text-[#6D6861]"
                >
                  {q}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="border-t border-[#E6E2D8] pt-4">
          {touchedCount >= 1 ? (
            <button
              type="button"
              disabled={isRecomposing}
              onClick={() => void recomposePortrait()}
              className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#1C1917] bg-white px-4 text-xs font-semibold text-[#1C1917] transition hover:bg-[#1C1917] hover:text-white disabled:opacity-50"
            >
              {isRecomposing
                ? t("takeaway.recomposing")
                : t("takeaway.recompose", { n: touchedCount })}
            </button>
          ) : (
            <p className="text-xs text-[#6D6861]">
              {t("takeaway.recomposeHint")}
            </p>
          )}
        </div>
      </section>

      {/* Block 2 & 3 Asymmetric Grid: If-Then Trigger + 30s Check-in */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.85fr]">
        {/* Block 2: Implementation Intention (If-Then Trigger) */}
        <section className="space-y-4 rounded-[8px] border border-[#E6E2D8] bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t("takeaway.triggerTitle")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#6D6861]">
              {t("takeaway.triggerDesc")}
            </p>
          </div>

          <div className="space-y-2.5">
            {analysis.triggers.map((tr) => {
              const selected = chosenTriggerId === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => selectTrigger(tr.id)}
                  className={`w-full rounded-[6px] border p-3.5 text-left transition active:scale-[0.99] ${
                    selected
                      ? "border-[#1C1917] bg-[#FBF9F5]"
                      : "border-[#E6E2D8] bg-white hover:border-[#1C1917]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4E73]">
                      {t("takeaway.whenLabel")}
                    </span>
                    <span className="rounded bg-[#F7F5F0] px-1.5 py-0.5 text-[10px] font-medium text-[#6D6861]">
                      {t(PORTRAIT_CATEGORY_KEY[tr.motivatedByPortraitBullet])}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#1C1917]">
                    {tr.whenCue}
                  </p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#2B5C35]">
                    {t("takeaway.thenLabel")}
                  </p>
                  <p className="font-editorial mt-0.5 text-base font-medium leading-6 text-[#1C1917]">
                    “{tr.thenMove}”
                  </p>
                  <p className="mt-2 text-[11px] leading-4 text-[#6D6861]">
                    {t("takeaway.shiftLabel")}: {tr.expectedShift}
                  </p>
                </button>
              );
            })}
          </div>

          {chosenTrigger ? (
            <div className="space-y-3 border-t border-[#E6E2D8] pt-4">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4E73]">
                  {t("takeaway.whenLabel")}
                </span>
                <input
                  type="text"
                  value={customWhenCue}
                  onChange={(e) => setCustomWhenCue(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[5px] border border-[#E6E2D8] bg-[#FBF9F5] px-3 text-xs text-[#1C1917] outline-none focus:border-[#1C1917] focus:bg-white"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2B5C35]">
                  {t("takeaway.thenLabel")}
                </span>
                <textarea
                  value={customThenMove}
                  onChange={(e) => setCustomThenMove(e.target.value)}
                  className="mt-1 h-20 w-full resize-none rounded-[5px] border border-[#E6E2D8] bg-[#FBF9F5] p-2.5 text-xs leading-5 text-[#1C1917] outline-none focus:border-[#1C1917] focus:bg-white"
                />
              </label>
              <button
                type="button"
                onClick={() => void copyTriggerCue()}
                className="inline-flex h-9 items-center justify-center rounded-[5px] border border-[#E6E2D8] bg-[#FBF9F5] px-3 text-xs font-medium text-[#1C1917] transition hover:border-[#1C1917]"
              >
                {copied ? t("takeaway.copied") : t("takeaway.copyReminder")}
              </button>
            </div>
          ) : null}
        </section>

        {/* Block 3: 30-second Post-Meeting Check-in */}
        <section className="flex flex-col justify-between gap-4 rounded-[8px] border border-[#E6E2D8] bg-white p-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {t("takeaway.checkinTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#6D6861]">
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
                    className={`w-full rounded-[5px] border px-3 py-2 text-left text-xs font-medium transition active:scale-[0.98] ${
                      selected
                        ? "border-[#1C1917] bg-[#1C1917] text-white"
                        : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1C1917]"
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
              className="h-24 w-full resize-none rounded-[5px] border border-[#E6E2D8] bg-[#FBF9F5] p-3 text-xs leading-5 text-[#1C1917] outline-none focus:border-[#1C1917] focus:bg-white"
            />
          </div>

          <div className="space-y-2 border-t border-[#E6E2D8] pt-4">
            <button
              type="button"
              disabled={checkIn.outcome === "unset"}
              onClick={() => setCheckIn({ saved: true })}
              className="inline-flex h-10 w-full items-center justify-center rounded-[6px] bg-[#1C1917] px-4 text-xs font-semibold text-white transition hover:bg-[#33302D] disabled:cursor-not-allowed disabled:bg-[#B5AFA5]"
            >
              {t("takeaway.checkinSave")}
            </button>
            {checkIn.saved ? (
              <p className="text-xs font-medium text-[#2B5C35]">
                {t("takeaway.checkinSaved")}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      {/* Block 4: Optional Transcript Follow-up Drawer */}
      <details className="group rounded-[8px] border border-[#E6E2D8] bg-[#FBF9F5] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between px-5 py-3.5 text-sm font-medium text-[#1C1917]">
          <span>{t("takeaway.followUpDrawer")}</span>
          <span className="font-mono text-xs text-[#6D6861] group-open:hidden">
            +
          </span>
          <span className="hidden font-mono text-xs text-[#6D6861] group-open:inline">
            −
          </span>
        </summary>

        <div className="grid gap-5 border-t border-[#E6E2D8] bg-white p-5 lg:grid-cols-2">
          <div className="space-y-3">
            <textarea
              value={followUpTranscript}
              onChange={(e) => setFollowUpTranscript(e.target.value)}
              placeholder={t("takeaway.followUpPlaceholder")}
              className="h-40 w-full resize-none rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] p-3 font-mono text-xs leading-6 text-[#1C1917] outline-none focus:border-[#1C1917] focus:bg-white"
            />
            <button
              type="button"
              disabled={
                !chosenTrigger ||
                followUpTranscript.trim().length === 0 ||
                isCheckingFollowUp
              }
              onClick={() => void checkFollowUp()}
              className="inline-flex h-10 items-center justify-center rounded-[6px] bg-[#1C1917] px-4 text-xs font-semibold text-white transition hover:bg-[#33302D] disabled:cursor-not-allowed disabled:bg-[#B5AFA5]"
            >
              {isCheckingFollowUp
                ? t("takeaway.followUpChecking")
                : t("takeaway.followUpRun")}
            </button>
          </div>

          <div className="rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] p-4">
            {!followUpReport ? (
              <p className="text-xs leading-5 text-[#6D6861]">
                {t("takeaway.followUpPlaceholder")}
              </p>
            ) : (
              <div className="space-y-3 text-xs leading-5 text-[#1C1917]">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    followUpReport.appeared
                      ? "bg-[#EBF4EC] text-[#2B5C35]"
                      : "bg-[#E6E2D8] text-[#6D6861]"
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
                        className="font-editorial rounded border border-[#E6E2D8] bg-white px-3 py-2 text-sm text-[#1C1917]"
                      >
                        “{q}”
                      </li>
                    ))}
                  </ul>
                ) : null}

                <p className="font-editorial text-sm italic text-[#1C1917]">
                  {followUpReport.reflectionPrompt}
                </p>
                <p className="text-[#6D6861]">
                  {followUpReport.portraitDelta.note}
                </p>

                {followUpReport.portraitDelta.addToStrengths.length > 0 ? (
                  <div className="border-t border-[#E6E2D8] pt-2">
                    <p className="font-semibold text-[#2B5C35]">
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
                  <div className="border-t border-[#E6E2D8] pt-2">
                    <p className="font-semibold text-[#9A3F13]">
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2D8] pt-5">
        <button
          type="button"
          onClick={() => router.push("/mirror")}
          className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#E6E2D8] bg-white px-4 text-sm font-medium text-[#1C1917] transition hover:border-[#1C1917]"
        >
          ← {t("takeaway.back")}
        </button>
        <button
          type="button"
          onClick={() => {
            resetSession();
            router.push("/");
          }}
          className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#1C1917] bg-white px-4 text-xs font-semibold text-[#1C1917] transition hover:bg-[#1C1917] hover:text-white"
        >
          {t("takeaway.newSession")}
        </button>
      </div>
    </div>
  );
}
