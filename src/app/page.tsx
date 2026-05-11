"use client";

import { ChangeEvent, useMemo, useState } from "react";
import type { AnalysisResult, Episode, IpaFunction, TkiMode } from "@/lib/meetingmirror";
import { sampleTranscript } from "@/lib/meetingmirror";

type ReflectionState = Record<
  string,
  {
    response: string;
    context: string;
    goal: string;
    refined: boolean;
  }
>;

const steps = [
  "Transcript",
  "Episode detection",
  "Reflection",
  "Micro-goal",
  "Follow-up",
];

const TKI_AXES: Record<TkiMode, { assertive: number; cooperative: number }> = {
  competing:     { assertive: 1.0, cooperative: 0.1 },
  collaborating: { assertive: 1.0, cooperative: 1.0 },
  compromising:  { assertive: 0.5, cooperative: 0.5 },
  avoiding:      { assertive: 0.1, cooperative: 0.1 },
  accommodating: { assertive: 0.1, cooperative: 1.0 },
  mixed:         { assertive: 0.5, cooperative: 0.5 },
};

function collectIpaCounts(episodes: Episode[]): [IpaFunction, number][] {
  const counts: Partial<Record<IpaFunction, number>> = {};
  for (const ep of episodes) {
    for (const fn of ep.internalAnalysis.ipaFunctions) {
      counts[fn] = (counts[fn] ?? 0) + 1;
    }
  }
  return (Object.entries(counts) as [IpaFunction, number][]).sort(
    (a, b) => b[1] - a[1],
  );
}

export default function Home() {
  const [focusPerson, setFocusPerson] = useState("Suhwan");
  const [transcript, setTranscript] = useState(sampleTranscript);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [reflections, setReflections] = useState<ReflectionState>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [followUpTranscript, setFollowUpTranscript] = useState("");

  const activeEpisode = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.episodes.find((ep) => ep.id === activeEpisodeId) ??
      analysis.episodes[0]
    );
  }, [activeEpisodeId, analysis]);

  const selectedGoals = Object.entries(reflections).filter(([, v]) =>
    v.goal.trim(),
  );

  async function analyzeTranscript() {
    setIsAnalyzing(true);
    setError("");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, focusPerson }),
      });
      if (!response.ok) throw new Error("Analysis request failed");
      const result = (await response.json()) as AnalysisResult;
      setAnalysis(result);
      setActiveEpisodeId(result.episodes[0]?.id ?? null);
    } catch {
      setError("Analysis failed. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function updateReflection(
    episodeId: string,
    patch: Partial<ReflectionState[string]>,
  ) {
    setReflections((cur) => ({
      ...cur,
      [episodeId]: {
        ...(cur[episodeId] ?? { response: "", context: "", goal: "", refined: false }),
        ...patch,
      },
    }));
  }

  async function refineEpisode(episodeId: string) {
    if (!analysis) return;
    const episode = analysis.episodes.find((ep) => ep.id === episodeId);
    if (!episode) return;

    const reflection = reflections[episodeId];
    setIsRefining((cur) => ({ ...cur, [episodeId]: true }));

    try {
      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          episode,
          userResponse: reflection?.response ?? "",
          userContext: reflection?.context ?? "",
          focusPerson: analysis.focusPerson,
        }),
      });

      if (!response.ok) throw new Error("Refinement failed");

      const refined = await response.json() as {
        observation: string;
        possibleImpact: string;
        microBehaviorSuggestions: string[];
      };

      setAnalysis((cur) => {
        if (!cur) return cur;
        return {
          ...cur,
          episodes: cur.episodes.map((ep) =>
            ep.id === episodeId
              ? { ...ep, ...refined }
              : ep,
          ),
        };
      });

      updateReflection(episodeId, { refined: true });
    } catch {
      // keep existing episode data on failure
    } finally {
      setIsRefining((cur) => ({ ...cur, [episodeId]: false }));
    }
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setTranscript(await file.text());
  }

  return (
    <main className="min-h-screen bg-[#f6f3ee] text-stone-950">
      {/* Header */}
      <section className="border-b border-stone-300 bg-[#fdfbf7]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-5 sm:px-8 lg:px-10">
          <nav className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
                MeetingMirror
              </p>
              <h1 className="mt-2 max-w-4xl text-3xl font-semibold leading-tight text-stone-950 sm:text-4xl">
                Reflect on meeting moments before they become habits.
              </h1>
            </div>
            <a
              className="inline-flex h-11 items-center justify-center border border-stone-900 px-4 text-sm font-medium transition hover:bg-stone-950 hover:text-white"
              href="https://github.com/Soohwan-Lee/meetingTraining/blob/main/docs/PRD.md"
              rel="noreferrer"
              target="_blank"
            >
              PRD in repo
            </a>
          </nav>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl text-base leading-7 text-stone-700">
              MeetingMirror gives one named person direct collaboration advice
              from meeting evidence: whether they listen, how they communicate,
              what effect they have on others, and what to try next.
            </div>
            <div className="flex flex-wrap gap-2">
              {steps.map((step, index) => (
                <div
                  className="flex items-center gap-2 border border-stone-300 bg-white px-3 py-2"
                  key={step}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-900 text-xs font-semibold text-white">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-stone-700">
                    {step}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main content */}
      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[300px_1fr] lg:px-10">
        <aside className="flex flex-col gap-5">
          {/* Transcript input */}
          <section className="border border-stone-300 bg-white">
            <div className="border-b border-stone-200 px-4 py-3">
              <h2 className="text-lg font-semibold">Transcript input</h2>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Pick the focus person, then paste a speaker-labeled transcript
                or upload a .txt file.
              </p>
            </div>
            <div className="space-y-3 p-4">
              <label className="block">
                <span className="text-sm font-medium text-stone-700">
                  Focus person
                </span>
                <input
                  className="mt-2 h-11 w-full border border-stone-300 bg-[#fbfaf7] px-3 text-sm outline-none transition focus:border-stone-900"
                  placeholder="Example: Soohwan"
                  value={focusPerson}
                  onChange={(e) => setFocusPerson(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-stone-700">
                  Transcript
                </span>
                <textarea
                  className="mt-2 h-48 w-full resize-y border border-stone-300 bg-[#fbfaf7] p-3 font-mono text-sm leading-6 outline-none transition focus:border-stone-900"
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
                  onClick={analyzeTranscript}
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
            </div>
          </section>

          {analysis ? <PersonalAdvicePanel analysis={analysis} /> : null}
          {analysis ? <TeamPattern analysis={analysis} /> : null}
        </aside>

        <section className="min-h-[720px] border border-stone-300 bg-white">
          {analysis && activeEpisode ? (
            <AnalysisWorkspace
              activeEpisode={activeEpisode}
              analysis={analysis}
              reflections={reflections}
              isRefining={isRefining}
              followUpTranscript={followUpTranscript}
              selectedGoals={selectedGoals}
              setActiveEpisodeId={setActiveEpisodeId}
              setFollowUpTranscript={setFollowUpTranscript}
              updateReflection={updateReflection}
              refineEpisode={refineEpisode}
            />
          ) : (
            <EmptyState />
          )}
        </section>
      </section>
    </main>
  );
}

function EmptyState() {
  return (
    <div className="flex h-full min-h-[720px] items-center justify-center p-8 text-center">
      <div className="max-w-xl">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
          Ready for analysis
        </p>
        <h2 className="mt-4 text-3xl font-semibold text-stone-950">
          Run the sample transcript to see feedback cards.
        </h2>
        <p className="mt-4 text-base leading-7 text-stone-600">
          The first implementation uses deterministic mock analysis so the core
          interaction can be tested before connecting a live model.
        </p>
      </div>
    </div>
  );
}

function PersonalAdvicePanel({ analysis }: { analysis: AnalysisResult }) {
  const advice = analysis.personalAdvice;
  const topMoves = collectIpaCounts(analysis.episodes).slice(0, 3);

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
              Personal advice
            </p>
            <h2 className="mt-1 text-xl font-semibold">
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

      <div className="p-4 text-sm leading-6 text-stone-700">
        <p className="mb-4 text-base font-semibold leading-7 text-stone-950">
          {advice.headline}
        </p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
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
  );
}

function TeamPattern({ analysis }: { analysis: AnalysisResult }) {
  return (
    <section className="border border-stone-300 bg-[#fdfbf7]">
      <div className="border-b border-stone-200 px-4 py-3">
        <h2 className="text-lg font-semibold">Evidence pattern</h2>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm leading-6 text-stone-700">
        <PatternItem label="Strength" value={analysis.teamPattern.strength} />
        <PatternItem label="Risk" value={analysis.teamPattern.risk} />
        <div className="col-span-2">
          <PatternItem label="Experiment" value={analysis.teamPattern.experiment} />
        </div>
      </div>
    </section>
  );
}

function PatternItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-semibold text-stone-950">{label}</p>
      <p className="mt-1">{value}</p>
    </div>
  );
}

function AnalysisWorkspace({
  activeEpisode,
  analysis,
  reflections,
  isRefining,
  followUpTranscript,
  selectedGoals,
  setActiveEpisodeId,
  setFollowUpTranscript,
  updateReflection,
  refineEpisode,
}: {
  activeEpisode: Episode;
  analysis: AnalysisResult;
  reflections: ReflectionState;
  isRefining: Record<string, boolean>;
  followUpTranscript: string;
  selectedGoals: [string, ReflectionState[string]][];
  setActiveEpisodeId: (id: string) => void;
  setFollowUpTranscript: (value: string) => void;
  updateReflection: (id: string, patch: Partial<ReflectionState[string]>) => void;
  refineEpisode: (id: string) => Promise<void>;
}) {
  const reflection = reflections[activeEpisode.id] ?? {
    response: "",
    context: "",
    goal: "",
    refined: false,
  };

  return (
    <div className="flex min-h-[720px] flex-col">
      {/* Episode nav — horizontal strip */}
      <nav className="border-b border-stone-200 bg-[#fbfaf7]">
        <div className="flex flex-col lg:flex-row">
          <div className="shrink-0 border-b border-stone-200 px-5 py-4 lg:w-64 lg:border-b-0 lg:border-r">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
              Analysis
            </p>
            <h2 className="mt-1 text-base font-semibold leading-snug">
              {analysis.meetingTitle}
            </h2>
            <p className="mt-1 text-sm font-semibold text-stone-950">
              Focus: {analysis.focusPerson}
            </p>
          </div>
          <div className="flex flex-1 flex-col">
            <div className="flex gap-2 overflow-x-auto p-3">
              {analysis.episodes.map((ep, index) => (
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
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                    Episode {index + 1}
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-stone-950 line-clamp-1">
                    {ep.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-500">
                    {ep.timestampStart}–{ep.timestampEnd}
                  </span>
                </button>
              ))}
            </div>
            <p className="border-t border-stone-100 px-4 py-2 text-xs leading-5 text-stone-500">
              {analysis.summary}
            </p>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="space-y-6 p-6 sm:p-8">
        <FeedbackCard episode={activeEpisode} />

        <section className="grid gap-5 lg:grid-cols-2">
          <ReflectionPanel
            episode={activeEpisode}
            reflection={reflection}
            isRefining={isRefining[activeEpisode.id] ?? false}
            updateReflection={updateReflection}
            refineEpisode={refineEpisode}
          />
          <GoalPanel
            episode={activeEpisode}
            reflection={reflection}
            updateReflection={updateReflection}
          />
        </section>

        <FollowUpPanel
          followUpTranscript={followUpTranscript}
          selectedGoals={selectedGoals}
          setFollowUpTranscript={setFollowUpTranscript}
        />
      </div>
    </div>
  );
}

function FeedbackCard({ episode }: { episode: Episode }) {
  return (
    <article className="border border-stone-300">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
            Feedback card
          </p>
          <h3 className="mt-2 text-2xl font-semibold text-stone-950">
            {episode.title}
          </h3>
        </div>
        <div className="border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700">
          {episode.timestampStart}–{episode.timestampEnd}
        </div>
      </div>

      <div className="p-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="space-y-5 min-w-0">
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

function InteractionDynamicsPanel({ episode }: { episode: Episode }) {
  const { ipaFunctions, tkiMode, tkiDyadPattern, confidence } =
    episode.internalAnalysis;
  const axes = TKI_AXES[tkiMode];

  return (
    <div className="flex flex-col gap-5 border border-stone-200 bg-[#fbfaf7] p-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
          Interaction dynamics
        </p>
      </div>

      {/* IPA: focus person's moves */}
      <div>
        <p className="text-sm font-semibold text-stone-950">
          Focus person&apos;s moves
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ipaFunctions.map((fn) => (
            <span
              key={fn}
              className="border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700"
            >
              {fn}
            </span>
          ))}
        </div>
      </div>

      {/* TKI: conflict moment axes */}
      <div>
        <p className="text-sm font-semibold text-stone-950">
          Conflict moment
          <span className="ml-2 text-xs font-normal text-stone-500">
            ({tkiMode})
          </span>
        </p>
        <div className="mt-3 space-y-3">
          <AxisBar label="Assertive" value={axes.assertive} />
          <AxisBar label="Cooperative" value={axes.cooperative} />
        </div>
      </div>

      {/* TKI: dyad pattern */}
      <div>
        <p className="text-sm font-semibold text-stone-950">Pattern</p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          {tkiDyadPattern}
        </p>
      </div>

      {/* Confidence */}
      <div className="mt-auto flex items-center gap-2">
        <span className="text-xs text-stone-500">Confidence</span>
        <ConfidencePip level={confidence} />
      </div>
    </div>
  );
}

function AxisBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-stone-600">{label}</span>
        <span className="text-xs text-stone-400">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full rounded-full bg-stone-800 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ConfidencePip({ level }: { level: "low" | "medium" | "high" }) {
  const colors = {
    low: "bg-stone-300 text-stone-600",
    medium: "bg-amber-200 text-amber-800",
    high: "bg-emerald-200 text-emerald-800",
  };
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${colors[level]}`}
    >
      {level}
    </span>
  );
}

function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-stone-950">{label}</p>
      <p className="mt-2 text-base leading-7 text-stone-700">{value}</p>
    </div>
  );
}

function ReflectionPanel({
  episode,
  reflection,
  isRefining,
  updateReflection,
  refineEpisode,
}: {
  episode: Episode;
  reflection: ReflectionState[string];
  isRefining: boolean;
  updateReflection: (id: string, patch: Partial<ReflectionState[string]>) => void;
  refineEpisode: (id: string) => Promise<void>;
}) {
  const hasResponse = reflection.response.trim().length > 0;

  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <h3 className="text-lg font-semibold">Was the AI reading right?</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          The observation above is based on transcript evidence alone. Select
          the interpretation that fits best, or add context the transcript
          cannot show.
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
            Add missing context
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
            disabled={!hasResponse || isRefining}
            onClick={() => refineEpisode(episode.id)}
            type="button"
          >
            {isRefining ? "Updating…" : "Update feedback"}
          </button>
          {reflection.refined && !isRefining && (
            <span className="text-xs text-stone-500">
              Feedback updated based on your response.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function GoalPanel({
  episode,
  reflection,
  updateReflection,
}: {
  episode: Episode;
  reflection: ReflectionState[string];
  updateReflection: (id: string, patch: Partial<ReflectionState[string]>) => void;
}) {
  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <h3 className="text-lg font-semibold">Choose a micro-goal</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          A useful goal is a sentence the user can actually try next time.
        </p>
      </div>
      <div className="space-y-4 p-5">
        {episode.microBehaviorSuggestions.map((goal) => (
          <button
            className={`w-full border px-3 py-3 text-left text-sm font-medium leading-6 transition ${
              reflection.goal === goal
                ? "border-stone-950 bg-stone-950 text-white"
                : "border-stone-200 hover:border-stone-500"
            }`}
            key={goal}
            onClick={() => updateReflection(episode.id, { goal })}
            type="button"
          >
            {goal}
          </button>
        ))}
        <label className="block">
          <span className="text-sm font-medium text-stone-700">
            Or write your own
          </span>
          <input
            className="mt-2 h-11 w-full border border-stone-300 bg-[#fbfaf7] px-3 text-sm outline-none transition focus:border-stone-900"
            placeholder="A sentence I can use next meeting..."
            value={
              episode.microBehaviorSuggestions.includes(reflection.goal)
                ? ""
                : reflection.goal
            }
            onChange={(e) =>
              updateReflection(episode.id, { goal: e.target.value })
            }
          />
        </label>
      </div>
    </section>
  );
}

function FollowUpPanel({
  followUpTranscript,
  selectedGoals,
  setFollowUpTranscript,
}: {
  followUpTranscript: string;
  selectedGoals: [string, ReflectionState[string]][];
  setFollowUpTranscript: (value: string) => void;
}) {
  const hasFollowUp = followUpTranscript.trim().length > 0;

  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <h3 className="text-lg font-semibold">Follow-up preview</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Paste a later transcript to preview how the product would check
          whether a selected goal appeared.
        </p>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <textarea
          className="h-44 resize-none border border-stone-300 bg-[#fbfaf7] p-3 font-mono text-sm leading-6 outline-none transition focus:border-stone-900"
          placeholder="[22:16] Suhwan: Can we do a quick blocker check before deciding?"
          value={followUpTranscript}
          onChange={(e) => setFollowUpTranscript(e.target.value)}
        />
        <div className="border border-stone-200 bg-[#fbfaf7] p-4">
          <p className="text-sm font-semibold text-stone-950">
            Follow-up result
          </p>
          {selectedGoals.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-stone-600">
              Choose at least one micro-goal to generate a follow-up summary.
            </p>
          ) : (
            <div className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
              <p>
                {hasFollowUp
                  ? "The prototype would compare the later transcript against the selected goal language."
                  : "A selected goal is ready. Paste a later transcript to test the follow-up flow."}
              </p>
              <ul className="space-y-2">
                {selectedGoals.map(([episodeId, value]) => (
                  <li
                    className="border border-stone-200 bg-white p-3"
                    key={episodeId}
                  >
                    {value.goal}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
