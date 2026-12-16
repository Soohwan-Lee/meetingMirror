"use client";

import type { ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { TRANSCRIPT_PRESETS } from "@/lib/transcript";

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
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#6D6861]">
          {t("setup.eyebrow")}
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-[#1C1917] sm:text-4xl">
          {t("setup.title")}
        </h1>
        <p className="text-sm leading-6 text-[#6D6861]">{t("setup.desc")}</p>
      </div>

      {/* Preset Selector */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#6D6861]">
          {t("setup.presets")}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {TRANSCRIPT_PRESETS.map((preset) => {
            const isActive = presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className={`rounded-[8px] border p-4 text-left transition duration-200 active:scale-[0.99] ${
                  isActive
                    ? "border-[#1C1917] bg-white"
                    : "border-[#E6E2D8] bg-[#FBF9F5] hover:border-[#1C1917] hover:bg-white"
                }`}
              >
                <p className="text-sm font-semibold text-[#1C1917]">
                  {lang === "ko" ? preset.labelKo : preset.labelEn}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#6D6861]">
                  {lang === "ko" ? preset.descKo : preset.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Asymmetric Two-Column Editor */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.95fr]">
        {/* Left: Transcript */}
        <section className="rounded-[8px] border border-[#E6E2D8] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="transcript-input"
              className="text-sm font-semibold text-[#1C1917]"
            >
              {t("setup.transcript")}
            </label>
            <label className="cursor-pointer rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 py-1 text-xs font-medium text-[#1C1917] transition hover:border-[#1C1917]">
              {t("setup.upload")}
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
            className="mt-3 h-[340px] w-full resize-y rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] p-3.5 font-mono text-xs leading-6 text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
          />

          <p className="tabular-nums mt-2 text-xs text-[#6D6861]">
            {parsedTranscript.turns.length > 0
              ? t("setup.turnsDetected", {
                  turns: parsedTranscript.turns.length,
                  speakers: parsedTranscript.speakers.length,
                })
              : t("setup.noTurns")}
          </p>
        </section>

        {/* Right: Focus Lens & Optional Context */}
        <aside className="flex flex-col justify-between gap-5 rounded-[8px] border border-[#E6E2D8] bg-white p-5">
          <div className="space-y-5">
            <div>
              <label
                htmlFor="focus-person-input"
                className="block text-sm font-semibold text-[#1C1917]"
              >
                {t("setup.focusLabel")}
              </label>

              {parsedTranscript.speakers.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {parsedTranscript.speakers.map((sp) => {
                    const selected =
                      sp.name.trim().toLowerCase() ===
                      focusPerson.trim().toLowerCase();
                    return (
                      <button
                        key={sp.name}
                        type="button"
                        onClick={() => setFocusPerson(sp.name)}
                        className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                          selected
                            ? "border-[#1C1917] bg-[#1C1917] text-white"
                            : "border-[#E6E2D8] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1C1917]"
                        }`}
                      >
                        <span>{sp.name}</span>
                        <span
                          className={`tabular-nums text-[10px] ${
                            selected ? "text-[#D4CFC5]" : "text-[#6D6861]"
                          }`}
                        >
                          {t("setup.turnsCount", { n: sp.turnCount })}
                        </span>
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
                className="mt-2.5 h-10 w-full rounded-[6px] border border-[#E6E2D8] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
              />
            </div>

            <details className="group border-t border-[#E6E2D8] pt-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#6D6861] transition hover:text-[#1C1917]">
                <span>{t("setup.contextToggle")}</span>
                <span className="font-mono group-open:hidden">+</span>
                <span className="hidden font-mono group-open:inline">−</span>
              </summary>
              <div className="mt-3 space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-[#6D6861]">
                    {t("setup.goalLabel")}
                  </span>
                  <input
                    type="text"
                    value={meetingGoal}
                    onChange={(e) => setMeetingGoal(e.target.value)}
                    placeholder={t("setup.goalPlaceholder")}
                    className="mt-1 h-9 w-full rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 text-xs text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#6D6861]">
                    {t("setup.roleLabel")}
                  </span>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder={t("setup.rolePlaceholder")}
                    className="mt-1 h-9 w-full rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 text-xs text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#6D6861]">
                    {t("setup.hierarchyLabel")}
                  </span>
                  <input
                    type="text"
                    value={hierarchy}
                    onChange={(e) => setHierarchy(e.target.value)}
                    placeholder={t("setup.hierarchyPlaceholder")}
                    className="mt-1 h-9 w-full rounded-[4px] border border-[#E6E2D8] bg-[#FBF9F5] px-2.5 text-xs text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
                  />
                </label>
              </div>
            </details>
          </div>

          <div className="space-y-2.5 border-t border-[#E6E2D8] pt-4">
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleStart}
              className="inline-flex h-11 w-full items-center justify-center rounded-[6px] bg-[#1C1917] px-4 text-sm font-semibold text-white transition duration-200 hover:bg-[#33302D] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#B5AFA5]"
            >
              {t("setup.cta")} →
            </button>
            <p className="text-[11px] leading-4 text-[#6D6861]">
              {t("setup.mockHint")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
