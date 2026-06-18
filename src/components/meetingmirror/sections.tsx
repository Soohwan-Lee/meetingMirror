"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ChangeEvent } from "react";
import type { Episode, Experiment } from "@/lib/meetingmirror";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import {
  PORTRAIT_CATEGORY_LABEL,
  collectIpaCounts,
} from "./lib";
import {
  InteractionDynamicsPanel,
  PatternItem,
  StanceBadge,
  StanceButtons,
  TextBlock,
} from "./primitives";

/** Bounce back to the Frame page if there is no analysis yet. */
export function useRequireAnalysis() {
  const { analysis } = useMeetingMirror();
  const router = useRouter();
  useEffect(() => {
    if (!analysis) router.replace("/");
  }, [analysis, router]);
  return analysis;
}

/* ----------------------------- M1 · Frame ----------------------------- */

export function FrameForm() {
  const {
    focusPerson,
    setFocusPerson,
    transcript,
    setTranscript,
    meetingGoal,
    setMeetingGoal,
    role,
    setRole,
    isAnalyzing,
    error,
    analyzeTranscript,
  } = useMeetingMirror();
  const router = useRouter();

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setTranscript(await file.text());
  }

  async function runAnalysis() {
    const ok = await analyzeTranscript();
    if (ok) router.push("/mirror");
  }

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M1 · Frame
        </p>
        <h2 className="mt-1 text-xl font-semibold">Set the lens</h2>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Name the focus person, paste a speaker-labeled transcript, and
          optionally add meeting context. MeetingMirror returns a brutally
          honest mirror plus a self-portrait you construct moment by moment.
        </p>
      </div>
      <div className="space-y-4 p-5">
        <label className="block">
          <span className="text-sm font-medium text-stone-700">Focus person</span>
          <input
            className="mt-2 h-11 w-full border border-stone-300 bg-[#fbfaf7] px-3 text-sm outline-none transition focus:border-stone-900"
            placeholder="Example: Soohwan"
            value={focusPerson}
            onChange={(e) => setFocusPerson(e.target.value)}
          />
        </label>
        <details className="border border-stone-200 bg-[#fbfaf7]">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-stone-700">
            Optional context
          </summary>
          <div className="space-y-2 border-t border-stone-200 p-3">
            <label className="block">
              <span className="text-xs font-medium text-stone-600">
                Meeting goal
              </span>
              <input
                className="mt-1 h-9 w-full border border-stone-300 bg-white px-2 text-sm outline-none transition focus:border-stone-900"
                placeholder="What was this meeting trying to decide?"
                value={meetingGoal}
                onChange={(e) => setMeetingGoal(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-stone-600">
                Focus person&apos;s role / hierarchy
              </span>
              <input
                className="mt-1 h-9 w-full border border-stone-300 bg-white px-2 text-sm outline-none transition focus:border-stone-900"
                placeholder="e.g. team lead, new joiner, advisor"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </label>
          </div>
        </details>
        <label className="block">
          <span className="text-sm font-medium text-stone-700">Transcript</span>
          <textarea
            className="mt-2 h-64 w-full resize-y border border-stone-300 bg-[#fbfaf7] p-3 font-mono text-sm leading-6 outline-none transition focus:border-stone-900"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="inline-flex h-11 cursor-pointer items-center justify-center border border-stone-300 px-4 text-sm font-medium text-stone-700 transition hover:border-stone-900">
            Upload .txt
            <input
              accept=".txt,text/plain"
              className="hidden"
              type="file"
              onChange={handleFileUpload}
            />
          </label>
          <button
            className="inline-flex h-11 flex-1 items-center justify-center bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
            disabled={isAnalyzing || transcript.trim().length === 0}
            onClick={runAnalysis}
            type="button"
          >
            {isAnalyzing ? "Analyzing..." : `Analyze ${focusPerson || "person"}`}
          </button>
        </div>

        {error ? (
          <p className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <p className="text-xs leading-5 text-stone-500">
          Without an API key, MeetingMirror falls back to deterministic mock
          analysis so the full flow stays testable.
        </p>
      </div>
    </section>
  );
}

/* ----------------------------- Mirror ----------------------------- */

export function MirrorPanel() {
  const { analysis } = useMeetingMirror();
  const router = useRouter();
  if (!analysis) return null;
  const advice = analysis.personalAdvice;
  const topMoves = collectIpaCounts(analysis.episodes).slice(0, 3);

  return (
    <div className="space-y-5">
      <section className="border border-stone-300 bg-white">
        <div className="border-b border-stone-200 px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                Honest read · a starting point, not a verdict
              </p>
              <h2 className="mt-1 text-2xl font-semibold">
                For {analysis.focusPerson}
              </h2>
            </div>
            <span className="border border-stone-300 bg-[#fbfaf7] px-2 py-1 text-xs font-medium text-stone-600">
              {analysis.usedMock ? "mock" : analysis.modelUsed}
            </span>
          </div>
          {topMoves.length > 0 && (
            <div className="mt-4 border-t border-stone-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                Dominant moves
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {topMoves.map(([fn, count]) => (
                  <span
                    key={fn}
                    className="inline-flex items-center gap-1 border border-stone-300 bg-[#fbfaf7] px-2 py-1 text-xs font-medium text-stone-700"
                  >
                    {fn}
                    <span className="text-stone-400">×{count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="p-5 text-sm leading-6 text-stone-700">
          <p className="mb-4 text-lg font-semibold leading-8 text-stone-950">
            {advice.headline}
          </p>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <PatternItem label="Easy to work with?" value={advice.easyToWorkWith} />
            <PatternItem label="Listening" value={advice.listening} />
            <PatternItem label="Communication style" value={advice.communicationStyle} />
            <PatternItem label="Impact on others" value={advice.impactOnOthers} />
            <PatternItem label="Leadership signal" value={advice.leadershipSignal} />
            <PatternItem label="Strongest asset" value={advice.strongestAsset} />
            <PatternItem label="Biggest risk" value={advice.biggestRisk} />
            <PatternItem label="One thing to try" value={advice.oneThingToTry} />
          </div>
        </div>
      </section>

      <TeamPattern />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => router.push("/moments")}
          className="inline-flex h-11 items-center justify-center bg-stone-950 px-5 text-sm font-semibold text-white transition hover:bg-stone-800"
        >
          Build your portrait →
        </button>
      </div>
    </div>
  );
}

export function TeamPattern() {
  const { analysis } = useMeetingMirror();
  if (!analysis) return null;
  return (
    <section className="border border-stone-300 bg-[#fdfbf7]">
      <div className="border-b border-stone-200 px-5 py-3">
        <h2 className="text-lg font-semibold">Evidence pattern</h2>
      </div>
      <div className="grid gap-x-6 gap-y-3 p-5 text-sm leading-6 text-stone-700 sm:grid-cols-2">
        <PatternItem label="Strength" value={analysis.teamPattern.strength} />
        <PatternItem label="Risk" value={analysis.teamPattern.risk} />
        <div className="sm:col-span-2">
          <PatternItem label="Experiment" value={analysis.teamPattern.experiment} />
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Moments (M2 + M3) ----------------------------- */

export function MomentStrip() {
  const { analysis, activeEpisode, reflections, setActiveEpisodeId } =
    useMeetingMirror();
  if (!analysis || !activeEpisode) return null;

  return (
    <nav className="border border-stone-200 bg-[#fbfaf7]">
      <div className="border-b border-stone-200 px-5 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M2 · Surface moments
        </p>
        <h2 className="mt-1 text-base font-semibold leading-snug">
          {analysis.meetingTitle}
        </h2>
      </div>
      <div className="flex gap-2 overflow-x-auto p-3">
        {analysis.episodes.map((ep, index) => {
          const stance = reflections[ep.id]?.stance ?? "unset";
          return (
            <button
              className={`min-w-[160px] shrink-0 border px-3 py-2 text-left transition ${
                ep.id === activeEpisode.id
                  ? "border-stone-950 bg-white"
                  : "border-stone-200 bg-transparent hover:border-stone-400"
              }`}
              key={ep.id}
              onClick={() => setActiveEpisodeId(ep.id)}
              type="button"
            >
              <span className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                <span>Moment {index + 1}</span>
                <StanceBadge stance={stance} />
              </span>
              <span className="mt-1 block text-sm font-semibold text-stone-950 line-clamp-1">
                {ep.title}
              </span>
              <span className="mt-0.5 block text-xs text-stone-500">
                {ep.timestampStart}–{ep.timestampEnd}
              </span>
            </button>
          );
        })}
      </div>
      <p className="border-t border-stone-100 px-4 py-2 text-xs leading-5 text-stone-500">
        {analysis.summary}
      </p>
    </nav>
  );
}

export function MomentProgress() {
  const { analysis, activeEpisode, reflections, setActiveEpisodeId } =
    useMeetingMirror();
  if (!analysis || !activeEpisode) return null;

  const episodes = analysis.episodes;
  const interpreted = episodes.filter(
    (ep) => (reflections[ep.id]?.stance ?? "unset") !== "unset",
  ).length;
  const pct = Math.round((interpreted / episodes.length) * 100);
  const allDone = interpreted === episodes.length;

  const idx = episodes.findIndex((e) => e.id === activeEpisode.id);
  const order = [...episodes.slice(idx + 1), ...episodes.slice(0, idx)];
  const nextUn = order.find(
    (ep) => (reflections[ep.id]?.stance ?? "unset") === "unset",
  );

  return (
    <div className="border border-stone-200 bg-white">
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <p className="text-sm font-medium text-stone-700">
          Interpreted{" "}
          <span className="font-semibold text-stone-950">{interpreted}</span> of{" "}
          {episodes.length} moments
          {allDone && (
            <span className="ml-2 font-semibold text-emerald-700">
              all done ✓
            </span>
          )}
        </p>
        {!allDone && nextUn && (
          <button
            type="button"
            onClick={() => setActiveEpisodeId(nextUn.id)}
            className="inline-flex h-9 items-center justify-center border border-stone-900 bg-white px-3 text-sm font-semibold text-stone-950 transition hover:bg-stone-950 hover:text-white"
          >
            Next moment →
          </button>
        )}
      </div>
      <div className="h-1.5 w-full overflow-hidden bg-stone-100">
        <div
          className="h-full bg-emerald-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function MomentCard({ episode }: { episode: Episode }) {
  const { reflections, updateReflection } = useMeetingMirror();
  const reflection = reflections[episode.id] ?? {
    stance: "unset" as const,
    response: "",
    context: "",
    refined: false,
  };

  return (
    <article className="border border-stone-300">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
            Moment card
          </p>
          <h3 className="mt-2 text-2xl font-semibold text-stone-950">
            {episode.title}
          </h3>
          <p className="mt-1 text-xs text-stone-500">
            Stance: {reflection.stance === "unset" ? "not set" : reflection.stance}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700">
            {episode.timestampStart}–{episode.timestampEnd}
          </div>
          <StanceButtons
            stance={reflection.stance}
            onChange={(stance) =>
              updateReflection(episode.id, { stance, refined: false })
            }
          />
        </div>
      </div>

      <div className="p-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="min-w-0 space-y-5">
            <TextBlock label="Transcript excerpt" value={episode.excerpt} />
            <TextBlock label="Observation" value={episode.observation} />
            <TextBlock label="Possible team impact" value={episode.possibleImpact} />
          </div>
          <InteractionDynamicsPanel episode={episode} />
        </div>
      </div>
    </article>
  );
}

export function ReflectionPanel({ episode }: { episode: Episode }) {
  const { reflections, isRefining, updateReflection, refineEpisode } =
    useMeetingMirror();
  const reflection = reflections[episode.id] ?? {
    stance: "unset" as const,
    response: "",
    context: "",
    refined: false,
  };
  const saving = isRefining[episode.id] ?? false;

  const canSave =
    reflection.stance === "accepted" ||
    reflection.stance === "rejected" ||
    (reflection.stance === "revised" &&
      (reflection.response.trim().length > 0 ||
        reflection.context.trim().length > 0));

  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M3 · Interpret
        </p>
        <h3 className="mt-1 text-lg font-semibold">Interpret this moment</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          The observation is transcript evidence only. Tell the system how to
          read it: accept, revise with your intent, or reject.
        </p>
      </div>
      <div className="space-y-4 p-5">
        <p className="text-base font-medium leading-7 text-stone-950">
          {episode.reflectionQuestion}
        </p>
        <div className="space-y-2">
          {episode.responseOptions.map((option) => (
            <label
              className={`flex cursor-pointer gap-3 border px-3 py-3 text-sm leading-6 transition ${
                reflection.response === option
                  ? "border-stone-950 bg-stone-950 text-white"
                  : "border-stone-200 hover:border-stone-500"
              }`}
              key={option}
            >
              <input
                checked={reflection.response === option}
                className="mt-1"
                name={episode.id}
                onChange={() =>
                  updateReflection(episode.id, { response: option, refined: false })
                }
                type="radio"
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        <label className="block">
          <span className="text-sm font-medium text-stone-700">
            Add missing context (intent the transcript cannot show)
          </span>
          <textarea
            className="mt-2 h-24 w-full resize-none border border-stone-300 bg-[#fbfaf7] p-3 text-sm leading-6 outline-none transition focus:border-stone-900"
            placeholder="Example: We had already discussed this risk in a previous meeting."
            value={reflection.context}
            onChange={(e) =>
              updateReflection(episode.id, { context: e.target.value, refined: false })
            }
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            className="inline-flex h-10 items-center justify-center bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
            disabled={!canSave || saving}
            onClick={() => refineEpisode(episode.id)}
            type="button"
          >
            {saving ? "Saving…" : "Save my interpretation"}
          </button>
          {reflection.refined && !saving && (
            <span className="text-xs text-stone-500">
              Saved. Recompose the portrait when ready.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- M4 · Self-portrait ----------------------------- */

export function PortraitPanel() {
  const {
    analysis,
    touchedSinceCompose,
    isRecomposing,
    recomposePortrait,
    setActiveEpisodeId,
  } = useMeetingMirror();
  const router = useRouter();
  if (!analysis) return null;
  const portrait = analysis.collaboratorPortrait;
  const touchedCount = touchedSinceCompose.size;
  const showRecompose = touchedCount >= 2;

  function jumpToMoment(id: string) {
    setActiveEpisodeId(id);
    router.push("/moments");
  }

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M4 · Self-portrait
        </p>
        <h2 className="mt-1 text-xl font-semibold">Constructed portrait</h2>
        <p className="mt-1 text-xs leading-5 text-stone-600">
          Every bullet links back to a moment. Revise interpretations in the
          Moments step, then recompose.
        </p>
      </div>
      <div className="space-y-4 p-5 text-sm leading-6 text-stone-700">
        <div>
          <p className="text-base font-semibold leading-7 text-stone-950">
            {portrait.headline}
          </p>
          <p className="mt-2 text-sm leading-6 text-stone-700">
            {portrait.signature}
          </p>
        </div>
        <PortraitBulletList
          label="Strengths"
          bullets={portrait.strengths}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label="Pressures on others"
          bullets={portrait.pressures}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label="Blind spots"
          bullets={portrait.blindSpots}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        {portrait.openQuestions.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Questions to sit with
            </p>
            <ul className="mt-2 space-y-2">
              {portrait.openQuestions.map((q, idx) => (
                <li
                  key={idx}
                  className="border-l-2 border-stone-300 pl-3 text-sm italic text-stone-600"
                >
                  {q}
                </li>
              ))}
            </ul>
          </div>
        )}
        {showRecompose ? (
          <button
            className="w-full border border-stone-900 bg-white px-3 py-2 text-sm font-semibold text-stone-950 transition hover:bg-stone-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isRecomposing}
            onClick={recomposePortrait}
            type="button"
          >
            {isRecomposing
              ? "Recomposing..."
              : `Recompose with my interpretations (${touchedCount} touched)`}
          </button>
        ) : (
          <p className="text-xs italic text-stone-500">
            Interpret at least two moments to unlock recompose.
          </p>
        )}
      </div>
    </section>
  );
}

function PortraitBulletList({
  label,
  bullets,
  onJumpToMoment,
  episodes,
}: {
  label: string;
  bullets: { text: string; evidenceMomentIds: string[] }[];
  onJumpToMoment: (id: string) => void;
  episodes: Episode[];
}) {
  if (bullets.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
        {label}
      </p>
      <ul className="mt-2 space-y-3">
        {bullets.map((b, idx) => (
          <li key={idx} className="text-sm leading-6 text-stone-700">
            <p>{b.text}</p>
            {b.evidenceMomentIds.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {b.evidenceMomentIds.map((id) => {
                  const ep = episodes.find((e) => e.id === id);
                  const epIndex = episodes.findIndex((e) => e.id === id);
                  if (!ep) return null;
                  return (
                    <button
                      key={id}
                      className="inline-flex border border-stone-300 bg-[#fbfaf7] px-2 py-0.5 text-xs font-medium text-stone-600 transition hover:border-stone-900 hover:text-stone-950"
                      onClick={() => onJumpToMoment(id)}
                      type="button"
                      title={ep.title}
                    >
                      ep{epIndex + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ----------------------------- M5 · Experiment ----------------------------- */

export function ExperimentPanel() {
  const { analysis, activeEpisode, chosenExperimentId, setChosenExperimentId } =
    useMeetingMirror();
  if (!analysis) return null;

  const episode = activeEpisode;
  const tied = episode
    ? analysis.experiments.filter((exp) =>
        exp.motivatedByMomentIds.includes(episode.id),
      )
    : [];
  const others = analysis.experiments.filter(
    (exp) => !episode || !exp.motivatedByMomentIds.includes(episode.id),
  );

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M5 · Experiment
        </p>
        <h3 className="mt-1 text-lg font-semibold">Pick one sentence to try</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          A useful experiment is a literal sentence you can say next meeting,
          tied to a moment that motivated it.
        </p>
      </div>
      <div className="space-y-4 p-5">
        {tied.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Tied to the current moment
            </p>
            {tied.map((exp) => (
              <ExperimentOption
                key={exp.id}
                experiment={exp}
                selected={chosenExperimentId === exp.id}
                onSelect={() => setChosenExperimentId(exp.id)}
              />
            ))}
          </div>
        )}
        {others.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              {tied.length > 0 ? "Other experiments" : "Experiments"}
            </p>
            {others.map((exp) => (
              <ExperimentOption
                key={exp.id}
                experiment={exp}
                selected={chosenExperimentId === exp.id}
                onSelect={() => setChosenExperimentId(exp.id)}
              />
            ))}
          </div>
        )}
        {chosenExperimentId && (
          <button
            className="text-xs text-stone-500 underline transition hover:text-stone-950"
            onClick={() => setChosenExperimentId(null)}
            type="button"
          >
            Clear chosen experiment
          </button>
        )}
      </div>
    </section>
  );
}

function ExperimentOption({
  experiment,
  selected,
  onSelect,
}: {
  experiment: Experiment;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`w-full border px-3 py-3 text-left text-sm leading-6 transition ${
        selected
          ? "border-stone-950 bg-stone-950 text-white"
          : "border-stone-200 bg-white hover:border-stone-500"
      }`}
      onClick={onSelect}
      type="button"
    >
      <p className={`font-semibold ${selected ? "text-white" : "text-stone-950"}`}>
        “{experiment.sentence}”
      </p>
      <p className={`mt-1 text-xs ${selected ? "text-stone-300" : "text-stone-500"}`}>
        based on: {PORTRAIT_CATEGORY_LABEL[experiment.motivatedByPortraitBullet]} ·
        expected shift: {experiment.expectedDyadicShift}
      </p>
    </button>
  );
}

/* ----------------------------- M6 · Follow up ----------------------------- */

export function FollowUpPanel() {
  const {
    chosenExperiment,
    followUpTranscript,
    followUpReport,
    isCheckingFollowUp,
    setFollowUpTranscript,
    checkFollowUp,
  } = useMeetingMirror();

  const canCheck = Boolean(
    chosenExperiment && followUpTranscript.trim().length > 0,
  );

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M6 · Follow up
        </p>
        <h3 className="mt-1 text-lg font-semibold">Did the sentence land?</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Paste a later transcript. MeetingMirror looks for your committed
          experiment sentence and reports the delta.
        </p>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="border border-stone-200 bg-[#fbfaf7] p-3 text-sm leading-6 text-stone-700">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Committed experiment
            </p>
            {chosenExperiment ? (
              <p className="mt-2 font-medium text-stone-950">
                “{chosenExperiment.sentence}”
              </p>
            ) : (
              <p className="mt-2 italic text-stone-500">
                Pick an experiment in the Experiment step to enable follow-up.
              </p>
            )}
          </div>
          <textarea
            className="h-44 resize-none border border-stone-300 bg-[#fbfaf7] p-3 font-mono text-sm leading-6 outline-none transition focus:border-stone-900"
            placeholder="[22:16] Suhwan: Can we do a quick blocker check before deciding?"
            value={followUpTranscript}
            onChange={(e) => setFollowUpTranscript(e.target.value)}
          />
          <button
            className="inline-flex h-10 items-center justify-center bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
            disabled={!canCheck || isCheckingFollowUp}
            onClick={checkFollowUp}
            type="button"
          >
            {isCheckingFollowUp ? "Checking…" : "Check follow-up"}
          </button>
        </div>
        <div className="border border-stone-200 bg-[#fbfaf7] p-4">
          <p className="text-sm font-semibold text-stone-950">Follow-up result</p>
          {!followUpReport ? (
            <p className="mt-3 text-sm leading-6 text-stone-600">
              Result will appear after you check a later transcript.
            </p>
          ) : (
            <div className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                    followUpReport.appeared
                      ? "bg-emerald-200 text-emerald-800"
                      : "bg-stone-300 text-stone-700"
                  }`}
                >
                  {followUpReport.appeared ? "Appeared" : "Not detected"}
                </span>
              </div>
              {followUpReport.evidenceQuotes.length > 0 && (
                <ul className="space-y-2">
                  {followUpReport.evidenceQuotes.map((q, idx) => (
                    <li
                      key={idx}
                      className="border border-stone-200 bg-white p-2 text-xs leading-5 text-stone-700"
                    >
                      “{q}”
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-sm italic text-stone-600">
                {followUpReport.reflectionPrompt}
              </p>
              <p className="text-xs text-stone-500">
                {followUpReport.portraitDelta.note}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
