"use client";

import type { ChangeEvent } from "react";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  UploadIcon,
  UsersIcon,
} from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

export function SetupView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    presetId,
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    parsedTranscript,
    meetingGoal,
    setMeetingGoal,
    role,
    setRole,
    hierarchy,
    setHierarchy,
    loadPreset,
    startSession,
  } = useMeetingMirror();

  const canProceed =
    parsedTranscript.turns.length > 0 && focusPerson.trim().length > 0;

  const parsedMetrics = useMemo(() => {
    const cutoffs = parsedTranscript.turns.filter(
      (tr) => tr.isCutoffCandidate,
    ).length;
    const minimals = parsedTranscript.turns.filter(
      (tr) => tr.isMinimalResponse,
    ).length;
    const totalChars = parsedTranscript.speakers.reduce(
      (sum, sp) => sum + sp.charCount,
      0,
    );
    return { cutoffs, minimals, totalChars: Math.max(1, totalChars) };
  }, [parsedTranscript]);

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setTranscript(await file.text());
  }

  function handleStart() {
    if (!canProceed) return;
    startSession();
    router.push("/predict");
  }

  return (
    <div className="space-y-6">
      {/* Studio Hero */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200/90 bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>{t("setup.localReady")}</span>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {t("setup.eyebrow")}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-[34px] sm:leading-[1.12]">
            {t("setup.title")}
          </h1>
          <p className="text-sm leading-6 text-zinc-600">{t("setup.desc")}</p>
        </div>
      </div>

      {/* 4-Scenario Showcase Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500">
            {t("setup.presets")}
          </p>
          <span className="tabular-nums font-mono text-[11px] text-zinc-400">
            0{TRANSCRIPT_PRESETS.length} scenarios
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {TRANSCRIPT_PRESETS.map((preset) => {
            const isActive = presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className={`studio-ease group relative flex flex-col justify-between rounded-[12px] border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                  isActive
                    ? "border-zinc-950 bg-white shadow-[0_1px_3px_rgba(9,9,11,0.06),0_10px_24px_-14px_rgba(37,99,235,0.22)] ring-1 ring-zinc-950/[0.08]"
                    : "border-zinc-200/85 bg-white/75 hover:border-zinc-400 hover:bg-white hover:shadow-xs"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? "bg-zinc-950 text-white"
                            : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {lang === "ko" ? preset.categoryKo : preset.categoryEn}
                      </span>
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-700 ring-1 ring-orange-200/70">
                        {lang === "ko" ? preset.signalTagKo : preset.signalTagEn}
                      </span>
                    </div>

                    {isActive ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                        <CheckIcon className="h-3 w-3" />
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2.5 text-sm font-semibold text-zinc-950">
                    {lang === "ko" ? preset.labelKo : preset.labelEn}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-zinc-600">
                    {lang === "ko" ? preset.descKo : preset.descEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Asymmetric Double-Bezel Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.95fr]">
        {/* Left: Transcript Editor */}
        <section className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3.5">
              <div>
                <label
                  htmlFor="transcript-input"
                  className="text-sm font-semibold text-zinc-950"
                >
                  {t("setup.transcript")}
                </label>
                <div className="tabular-nums mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                  {parsedTranscript.turns.length > 0 ? (
                    <>
                      <span>
                        {t("setup.turnsDetected", {
                          turns: parsedTranscript.turns.length,
                          speakers: parsedTranscript.speakers.length,
                        })}
                      </span>
                      {parsedMetrics.cutoffs > 0 ? (
                        <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-700 ring-1 ring-orange-200/80">
                          {t("setup.cutoffDetected", {
                            n: parsedMetrics.cutoffs,
                          })}
                        </span>
                      ) : null}
                      {parsedMetrics.minimals > 0 ? (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-700">
                          {t("setup.minimalDetected", {
                            n: parsedMetrics.minimals,
                          })}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span>{t("setup.noTurns")}</span>
                  )}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-zinc-400 hover:bg-white">
                <UploadIcon className="h-3.5 w-3.5 text-zinc-500" />
                <span>{t("setup.upload")}</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            <textarea
              id="transcript-input"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="score-scroll mt-3.5 h-[300px] flex-1 resize-y rounded-[10px] border border-zinc-200/80 bg-zinc-50/75 p-4 font-mono text-xs leading-6 text-zinc-900 outline-none transition focus:border-zinc-950 focus:bg-white focus:ring-2 focus:ring-zinc-950/5"
            />
          </div>
        </section>

        {/* Right: Focus Lens & Context */}
        <aside className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col justify-between gap-5 p-5">
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="focus-person-input"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-950"
                  >
                    <UsersIcon className="h-4 w-4 text-zinc-500" />
                    <span>{t("setup.focusLabel")}</span>
                  </label>
                </div>

                {parsedTranscript.speakers.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {parsedTranscript.speakers.map((sp, idx) => {
                      const selected =
                        sp.name.trim().toLowerCase() ===
                        focusPerson.trim().toLowerCase();
                      const sharePct = Math.max(
                        4,
                        Math.round(
                          (sp.charCount / parsedMetrics.totalChars) * 100,
                        ),
                      );
                      const tone = getSpeakerTone(idx, selected);

                      return (
                        <button
                          key={sp.name}
                          type="button"
                          onClick={() => setFocusPerson(sp.name)}
                          className={`studio-ease flex w-full items-center justify-between gap-3 rounded-[10px] border px-3 py-2 text-left transition-all duration-150 active:scale-[0.99] ${
                            selected
                              ? "border-zinc-950 bg-zinc-950 text-white shadow-xs"
                              : "border-zinc-200 bg-zinc-50/60 text-zinc-900 hover:border-zinc-400 hover:bg-white"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                selected
                                  ? "bg-white text-zinc-950"
                                  : tone.avatar
                              }`}
                            >
                              {getInitials(sp.name)}
                            </span>
                            <span className="truncate text-xs font-semibold">
                              {sp.name}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            <div className="hidden w-16 overflow-hidden rounded-full bg-zinc-200/70 sm:block">
                              <div
                                className={`h-1.5 rounded-full transition-all ${
                                  selected ? "bg-blue-400" : tone.bar
                                }`}
                                style={{ width: `${sharePct}%` }}
                              />
                            </div>
                            <span
                              className={`tabular-nums text-[11px] font-medium ${
                                selected ? "text-zinc-300" : "text-zinc-500"
                              }`}
                            >
                              {t("setup.turnsCount", { n: sp.turnCount })} ·{" "}
                              {sharePct}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <input
                  id="focus-person-input"
                  type="text"
                  value={focusPerson}
                  onChange={(e) => setFocusPerson(e.target.value)}
                  placeholder={t("setup.focusPlaceholder")}
                  className="mt-2.5 h-10 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-3 text-xs text-zinc-950 outline-none transition focus:border-zinc-950 focus:bg-white"
                />
              </div>

              <details className="group border-t border-zinc-100 pt-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-zinc-600 transition hover:text-zinc-950">
                  <span>{t("setup.contextToggle")}</span>
                  <ChevronDownIcon className="h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="mt-3 space-y-3">
                  <label className="block">
                    <span className="text-[11px] font-medium text-zinc-500">
                      {t("setup.goalLabel")}
                    </span>
                    <input
                      type="text"
                      value={meetingGoal}
                      onChange={(e) => setMeetingGoal(e.target.value)}
                      placeholder={t("setup.goalPlaceholder")}
                      className="mt-1 h-9 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-2.5 text-xs text-zinc-950 outline-none transition focus:border-zinc-950 focus:bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-zinc-500">
                      {t("setup.roleLabel")}
                    </span>
                    <input
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder={t("setup.rolePlaceholder")}
                      className="mt-1 h-9 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-2.5 text-xs text-zinc-950 outline-none transition focus:border-zinc-950 focus:bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-zinc-500">
                      {t("setup.hierarchyLabel")}
                    </span>
                    <input
                      type="text"
                      value={hierarchy}
                      onChange={(e) => setHierarchy(e.target.value)}
                      placeholder={t("setup.hierarchyPlaceholder")}
                      className="mt-1 h-9 w-full rounded-[8px] border border-zinc-200 bg-zinc-50/80 px-2.5 text-xs text-zinc-950 outline-none transition focus:border-zinc-950 focus:bg-white"
                    />
                  </label>
                </div>
              </details>
            </div>

            <div className="space-y-2.5 border-t border-zinc-100 pt-4">
              <button
                type="button"
                disabled={!canProceed}
                onClick={handleStart}
                className="studio-ease group inline-flex h-12 w-full items-center justify-between rounded-full bg-zinc-950 pl-5 pr-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(9,9,11,0.1),0_10px_24px_-12px_rgba(9,9,11,0.45)] transition-all duration-200 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                <span>{t("setup.cta")}</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </button>
              <p className="px-1 text-[11px] leading-4 text-zinc-500">
                {t("setup.mockHint")}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
