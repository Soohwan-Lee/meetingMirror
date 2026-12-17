"use client";

import type { ChangeEvent } from "react";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  useMeetingMirror,
  type StudyCondition,
} from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { TeamPacketPanel } from "./TeamPacketPanel";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  SlidersIcon,
  SplitIcon,
  UploadIcon,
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
    mirrorMode,
    setMirrorMode,
    studyCondition,
    setStudyCondition,
    participantId,
    setParticipantId,
    teamPackets,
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
    router.push(studyCondition === "C0" ? "/mirror" : "/predict");
  }

  const studyOptions: { value: StudyCondition; label: string; desc?: string }[] = [
    { value: null, label: t("study.free") },
    { value: "C0", label: t("study.c0"), desc: t("study.c0Desc") },
    { value: "C1", label: t("study.c1"), desc: t("study.c1Desc") },
    { value: "C2", label: t("study.c2"), desc: t("study.c2Desc") },
  ];

  return (
    <div className="space-y-6">
      {/* Crisp Architectural Left-Aligned Hero (Ref: ref_ui_setup) */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-[-0.032em] text-[#F4F5F7] sm:text-[38px] sm:leading-[1.08]">
            {t("setup.title")}
          </h1>
          <p className="text-sm leading-6 text-[#8B92A2]">{t("setup.desc")}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-[6px] border border-white/[0.08] bg-[#11141B] px-3 py-1.5 font-mono text-[11px] text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>{t("setup.localReady")}</span>
        </div>
      </div>

      {/* Asymmetric Split Architectural Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1.48fr_0.92fr]">
        {/* Left Column: 2x2 Architectural Scenarios + Recessed Monospace Transcript */}
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {TRANSCRIPT_PRESETS.map((preset, idx) => {
              const isActive = presetId === preset.id;
              const numLabel = String(idx + 1).padStart(2, "0");
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => loadPreset(preset.id)}
                  className={`studio-ease group relative overflow-hidden rounded-[10px] border p-4 text-left transition-all duration-150 active:scale-[0.99] ${
                    isActive
                      ? "border-white/60 bg-[#151822] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border-white/[0.08] bg-[#101218] hover:border-white/25 hover:bg-[#13161E]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`tabular-nums font-mono text-2xl font-medium tracking-tight ${
                        isActive ? "text-[#F4F5F7]" : "text-zinc-500"
                      }`}
                    >
                      {numLabel}
                    </span>
                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F4F5F7]" />
                        {t("setup.activeScenario")}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                        {lang === "ko" ? preset.categoryKo : preset.categoryEn}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-3 text-sm font-semibold ${
                      isActive ? "text-[#F4F5F7]" : "text-zinc-200"
                    }`}
                  >
                    {lang === "ko" ? preset.labelKo : preset.labelEn}
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-[#8B92A2]">
                    {lang === "ko" ? preset.descKo : preset.descEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Recessed Dark Transcript Terminal */}
          <section className="overflow-hidden rounded-[10px] border border-white/[0.08] bg-[#0D1016]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#10131A] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="transcript-input"
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-300"
                >
                  {t("setup.transcript")}
                </label>
                {parsedTranscript.turns.length > 0 ? (
                  <div className="tabular-nums flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
                    <span>
                      {t("setup.turnsDetected", {
                        turns: parsedTranscript.turns.length,
                        speakers: parsedTranscript.speakers.length,
                      })}
                    </span>
                    {parsedMetrics.cutoffs > 0 ? (
                      <span className="text-orange-400">
                        · {t("setup.cutoffDetected", { n: parsedMetrics.cutoffs })}
                      </span>
                    ) : null}
                    {parsedMetrics.minimals > 0 ? (
                      <span>
                        · {t("setup.minimalDetected", { n: parsedMetrics.minimals })}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    {t("setup.noTurns")}
                  </span>
                )}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-white/[0.1] bg-[#161A23] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-[#F4F5F7]">
                <UploadIcon className="h-3 w-3 text-zinc-400" />
                <span>+ {t("setup.upload")}</span>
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
              className="score-scroll h-[272px] w-full resize-y bg-transparent p-4 font-mono text-xs leading-6 text-zinc-300 outline-none placeholder:text-zinc-600 focus:text-[#F4F5F7]"
            />
          </section>

          {/* Collapsible Multi-Party Team Packets & Study Mode */}
          <details
            open={teamPackets.length > 0 || studyCondition !== null}
            className="group obsidian-panel rounded-[10px] [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:text-[#F4F5F7]">
              <span className="inline-flex items-center gap-2">
                <SlidersIcon className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t("study.drawerTitle")}</span>
                {teamPackets.length > 0 ? (
                  <span className="rounded-[4px] border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                    {teamPackets.length}P
                  </span>
                ) : null}
                {studyCondition ? (
                  <span className="rounded-[4px] border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    {studyCondition}
                  </span>
                ) : null}
              </span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 group-open:rotate-180" />
            </summary>

            <div className="space-y-4 border-t border-white/[0.08] bg-[#0B0D12] p-4 rounded-b-[10px]">
              <TeamPacketPanel compact />

              {/* Researcher Study Condition Controls */}
              <div className="space-y-3 rounded-[9px] border border-white/[0.08] bg-[#0C0E14] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                    {t("study.conditionLabel")}
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="study-pid-input"
                      className="font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                    >
                      {t("study.pidLabel")}
                    </label>
                    <input
                      id="study-pid-input"
                      type="text"
                      value={participantId}
                      onChange={(e) => setParticipantId(e.target.value)}
                      placeholder={t("study.pidPlaceholder")}
                      className="h-7 w-24 rounded-[5px] border border-white/[0.1] bg-[#090B0F] px-2 font-mono text-[11px] text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-sky-400/60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {studyOptions.map((opt) => {
                    const active = studyCondition === opt.value;
                    return (
                      <button
                        key={opt.value ?? "free"}
                        type="button"
                        onClick={() => setStudyCondition(opt.value)}
                        className={`rounded-[6px] border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                          active
                            ? "border-sky-400 bg-sky-500/15 text-[#F4F5F7]"
                            : "border-white/[0.08] bg-[#12151E] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {studyCondition ? (
                  <p className="font-mono text-[11px] leading-5 text-sky-300/90">
                    {studyOptions.find((o) => o.value === studyCondition)?.desc}
                  </p>
                ) : null}
              </div>
            </div>
          </details>
        </div>

        {/* Right Column: Perspective & Mode Instrument Panel */}
        <aside className="obsidian-panel flex flex-col justify-between gap-5 rounded-[12px] p-5">
          <div className="space-y-5">
            {/* Panel Title */}
            <div className="flex items-center gap-2 border-b border-white/[0.07] pb-3.5">
              <SplitIcon className="h-3.5 w-3.5 text-zinc-400" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300">
                {t("setup.perspectiveMode")}
              </span>
            </div>

            {/* Rashomon vs Solo Segmented Switch */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-white/[0.08] bg-[#0B0D12] p-1">
                {(
                  [
                    ["rashomon", t("mode.rashomon")],
                    ["solo", t("mode.solo")],
                  ] as const
                ).map(([modeKey, label]) => {
                  const active = mirrorMode === modeKey;
                  const disabled = studyCondition !== null;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      disabled={disabled}
                      onClick={() => setMirrorMode(modeKey)}
                      className={`rounded-[6px] px-2.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[#1C212E] text-[#F4F5F7] ring-1 ring-white/15"
                          : "text-zinc-400 hover:text-zinc-200"
                      } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {studyCondition ? (
                <p className="font-mono text-[11px] leading-5 text-sky-300/90">
                  {t("study.lockedHint", { cond: studyCondition })}
                </p>
              ) : (
                <p className="text-[11px] leading-5 text-[#8B92A2]">
                  {mirrorMode === "rashomon"
                    ? t("mode.rashomonHint")
                    : t("mode.soloHint")}
                </p>
              )}
            </div>

            {/* Speakers List + Precision Share Bars */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <label
                  htmlFor="focus-person-input"
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400"
                >
                  {t("setup.focusLabel")}
                </label>
                <span className="tabular-nums font-mono text-[10px] text-zinc-500">
                  {parsedTranscript.speakers.length} ACTIVE
                </span>
              </div>

              {parsedTranscript.speakers.length > 0 ? (
                <div className="space-y-2">
                  {parsedTranscript.speakers.map((sp, idx) => {
                    const selected =
                      sp.name.trim().toLowerCase() ===
                      focusPerson.trim().toLowerCase();
                    const sharePct = Math.max(
                      4,
                      Math.round((sp.charCount / parsedMetrics.totalChars) * 100),
                    );
                    const tone = getSpeakerTone(idx, selected);

                    return (
                      <button
                        key={sp.name}
                        type="button"
                        onClick={() => setFocusPerson(sp.name)}
                        className={`studio-ease w-full rounded-[8px] border px-3 py-2.5 text-left transition-all duration-150 ${
                          selected
                            ? "border-white/50 bg-[#171B26]"
                            : "border-white/[0.07] bg-[#0D1016] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[10px] font-bold ${tone.avatar}`}
                            >
                              {getInitials(sp.name)}
                            </span>
                            <span
                              className={`truncate text-xs font-semibold ${
                                selected ? "text-[#F4F5F7]" : "text-zinc-300"
                              }`}
                            >
                              {sp.name}
                            </span>
                          </div>
                          <span className="tabular-nums font-mono text-[11px] text-zinc-400">
                            {t("setup.turnsCount", { n: sp.turnCount })} ·{" "}
                            {sharePct}%
                          </span>
                        </div>
                        <div className="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              selected ? "bg-[#F4F5F7]" : "bg-white/40"
                            }`}
                            style={{ width: `${sharePct}%` }}
                          />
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
                className="mt-2.5 h-9 w-full rounded-[8px] border border-white/[0.08] bg-[#0D1016] px-3 text-xs text-[#F4F5F7] outline-none placeholder:text-zinc-600 focus:border-white/40"
              />
            </div>

            {/* Collapsible Context */}
            <details className="group border-t border-white/[0.07] pt-3.5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between text-xs font-medium text-zinc-400 transition hover:text-zinc-200">
                <span>{t("setup.contextToggle")}</span>
                <ChevronDownIcon className="h-3.5 w-3.5 text-zinc-500 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-2.5">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.goalLabel")}
                  </span>
                  <input
                    type="text"
                    value={meetingGoal}
                    onChange={(e) => setMeetingGoal(e.target.value)}
                    placeholder={t("setup.goalPlaceholder")}
                    className="mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] outline-none focus:border-white/40"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.roleLabel")}
                  </span>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder={t("setup.rolePlaceholder")}
                    className="mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] outline-none focus:border-white/40"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">
                    {t("setup.hierarchyLabel")}
                  </span>
                  <input
                    type="text"
                    value={hierarchy}
                    onChange={(e) => setHierarchy(e.target.value)}
                    placeholder={t("setup.hierarchyPlaceholder")}
                    className="mt-1 h-8 w-full rounded-[6px] border border-white/[0.08] bg-[#0D1016] px-2.5 text-xs text-[#F4F5F7] outline-none focus:border-white/40"
                  />
                </label>
              </div>
            </details>
          </div>

          {/* High-Contrast Bone-White CTA + Nested Circle Icon */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleStart}
              className="studio-ease group inline-flex h-12 w-full items-center justify-between rounded-full bg-[#F4F5F7] pl-6 pr-2 text-sm font-semibold text-[#0A0B0D] transition-all duration-150 hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
            >
              <span>
                {studyCondition === "C0" ? t("study.c0Cta") : t("setup.cta")}
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0B0D] text-[#F4F5F7] transition-transform duration-150 group-hover:translate-x-0.5">
                <ArrowRightIcon className="h-4 w-4" />
              </span>
            </button>
            <p className="px-1 text-[11px] leading-4 text-zinc-500">
              {t("setup.mockHint")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
