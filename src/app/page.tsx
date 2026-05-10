"use client";

import { ChangeEvent, useMemo, useState } from "react";
import type { AnalysisResult, Episode } from "@/lib/meetingmirror";
import { sampleTranscript } from "@/lib/meetingmirror";

type ReflectionState = Record<
  string,
  {
    response: string;
    context: string;
    goal: string;
  }
>;

const steps = [
  "Transcript",
  "Episode detection",
  "Reflection",
  "Micro-goal",
  "Follow-up",
];

export default function Home() {
  const [focusPerson, setFocusPerson] = useState("Suhwan");
  const [transcript, setTranscript] = useState(sampleTranscript);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [reflections, setReflections] = useState<ReflectionState>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [followUpTranscript, setFollowUpTranscript] = useState("");

  const activeEpisode = useMemo(() => {
    if (!analysis) {
      return null;
    }

    return (
      analysis.episodes.find((episode) => episode.id === activeEpisodeId) ??
      analysis.episodes[0]
    );
  }, [activeEpisodeId, analysis]);

  const selectedGoals = Object.entries(reflections).filter(([, value]) =>
    value.goal.trim(),
  );

  async function analyzeTranscript() {
    setIsAnalyzing(true);
    setError("");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ transcript, focusPerson }),
      });

      if (!response.ok) {
        throw new Error("Analysis request failed");
      }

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
    const emptyReflection = {
      response: "",
      context: "",
      goal: "",
    };

    setReflections((current) => ({
      ...current,
      [episodeId]: {
        ...(current[episodeId] ?? emptyReflection),
        ...patch,
      },
    }));
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    setTranscript(text);
  }

  return (
    <main className="min-h-screen bg-[#f6f3ee] text-stone-950">
      <section className="border-b border-stone-300 bg-[#fdfbf7]">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 py-8 sm:px-8 lg:px-10">
          <nav className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
                MeetingMirror
              </p>
              <h1 className="mt-3 max-w-4xl text-4xl font-semibold leading-tight text-stone-950 sm:text-5xl">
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

          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="max-w-3xl text-lg leading-8 text-stone-700">
              MeetingMirror gives one named person direct collaboration advice
              from meeting evidence: whether they listen, how they communicate,
              what effect they have on others, and what to try next. It now uses
              OpenAI when an API key is configured, with mock fallback for local
              development.
            </div>
            <div className="grid gap-3 sm:grid-cols-5 lg:grid-cols-1">
              {steps.map((step, index) => (
                <div
                  className="flex items-center gap-3 border border-stone-300 bg-white px-4 py-3"
                  key={step}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-white">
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

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[420px_1fr] lg:px-10">
        <aside className="flex flex-col gap-6">
          <section className="border border-stone-300 bg-white">
            <div className="border-b border-stone-200 px-5 py-4">
              <h2 className="text-lg font-semibold">Transcript input</h2>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Pick the focus person, then paste a speaker-labeled transcript
                or upload a .txt file.
              </p>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="text-sm font-medium text-stone-700">
                  Focus person
                </span>
                <input
                  className="mt-2 h-11 w-full border border-stone-300 bg-[#fbfaf7] px-3 text-sm outline-none transition focus:border-stone-900"
                  placeholder="Example: Soohwan"
                  value={focusPerson}
                  onChange={(event) => setFocusPerson(event.target.value)}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-stone-700">
                  Transcript
                </span>
                <textarea
                  className="mt-2 h-80 w-full resize-none border border-stone-300 bg-[#fbfaf7] p-3 font-mono text-sm leading-6 outline-none transition focus:border-stone-900"
                  value={transcript}
                  onChange={(event) => setTranscript(event.target.value)}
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
              followUpTranscript={followUpTranscript}
              selectedGoals={selectedGoals}
              setActiveEpisodeId={setActiveEpisodeId}
              setFollowUpTranscript={setFollowUpTranscript}
              updateReflection={updateReflection}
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

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
              Personal advice
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              For {analysis.focusPerson}
            </h2>
          </div>
          <span className="border border-stone-300 bg-[#fbfaf7] px-2 py-1 text-xs font-medium text-stone-600">
            {analysis.usedMock ? "mock" : analysis.modelUsed}
          </span>
        </div>
      </div>
      <div className="space-y-4 p-5 text-sm leading-6 text-stone-700">
        <p className="text-base font-semibold leading-7 text-stone-950">
          {advice.headline}
        </p>
        <PatternItem label="Easy to work with?" value={advice.easyToWorkWith} />
        <PatternItem label="Listening" value={advice.listening} />
        <PatternItem
          label="Communication style"
          value={advice.communicationStyle}
        />
        <PatternItem label="Impact on others" value={advice.impactOnOthers} />
        <PatternItem label="Leadership signal" value={advice.leadershipSignal} />
        <PatternItem label="Strongest asset" value={advice.strongestAsset} />
        <PatternItem label="Biggest risk" value={advice.biggestRisk} />
        <PatternItem label="One thing to try" value={advice.oneThingToTry} />
      </div>
    </section>
  );
}

function TeamPattern({ analysis }: { analysis: AnalysisResult }) {
  return (
    <section className="border border-stone-300 bg-[#fdfbf7]">
      <div className="border-b border-stone-200 px-5 py-4">
        <h2 className="text-lg font-semibold">Evidence pattern</h2>
      </div>
      <div className="space-y-4 p-5 text-sm leading-6 text-stone-700">
        <PatternItem label="Strength" value={analysis.teamPattern.strength} />
        <PatternItem label="Risk" value={analysis.teamPattern.risk} />
        <PatternItem label="Experiment" value={analysis.teamPattern.experiment} />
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
  followUpTranscript,
  selectedGoals,
  setActiveEpisodeId,
  setFollowUpTranscript,
  updateReflection,
}: {
  activeEpisode: Episode;
  analysis: AnalysisResult;
  reflections: ReflectionState;
  followUpTranscript: string;
  selectedGoals: [string, ReflectionState[string]][];
  setActiveEpisodeId: (episodeId: string) => void;
  setFollowUpTranscript: (value: string) => void;
  updateReflection: (
    episodeId: string,
    patch: Partial<ReflectionState[string]>,
  ) => void;
}) {
  const reflection = reflections[activeEpisode.id] ?? {
    response: "",
    context: "",
    goal: "",
  };

  return (
    <div className="grid min-h-[720px] lg:grid-cols-[280px_1fr]">
      <nav className="border-b border-stone-200 bg-[#fbfaf7] lg:border-b-0 lg:border-r">
        <div className="border-b border-stone-200 px-5 py-4">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-stone-500">
            Analysis
          </p>
          <h2 className="mt-2 text-xl font-semibold">{analysis.meetingTitle}</h2>
          <p className="mt-2 text-sm font-semibold text-stone-950">
            Coaching focus: {analysis.focusPerson}
          </p>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            {analysis.summary}
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto p-3 lg:flex-col">
          {analysis.episodes.map((episode, index) => (
            <button
              className={`min-w-64 border px-4 py-3 text-left transition lg:min-w-0 ${
                episode.id === activeEpisode.id
                  ? "border-stone-950 bg-white"
                  : "border-stone-200 bg-transparent hover:border-stone-400"
              }`}
              key={episode.id}
              onClick={() => setActiveEpisodeId(episode.id)}
              type="button"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                Episode {index + 1}
              </span>
              <span className="mt-2 block text-sm font-semibold text-stone-950">
                {episode.title}
              </span>
              <span className="mt-1 block text-xs text-stone-500">
                {episode.timestampStart}-{episode.timestampEnd}
              </span>
            </button>
          ))}
        </div>
      </nav>

      <div className="space-y-6 p-5 sm:p-6">
        <FeedbackCard episode={activeEpisode} />

        <section className="grid gap-5 xl:grid-cols-2">
          <ReflectionPanel
            episode={activeEpisode}
            reflection={reflection}
            updateReflection={updateReflection}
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
          {episode.timestampStart}-{episode.timestampEnd}
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-5">
          <TextBlock label="Transcript excerpt" value={episode.excerpt} />
          <TextBlock label="Observation" value={episode.observation} />
          <TextBlock label="Possible team impact" value={episode.possibleImpact} />
        </div>
        <div className="border border-stone-200 bg-[#fbfaf7] p-4">
          <p className="text-sm font-semibold text-stone-950">
            Internal analysis preview
          </p>
          <p className="mt-3 text-sm leading-6 text-stone-600">
            These labels are shown here for prototype debugging. In the final
            product, they should remain internal and be translated into
            behavior-level feedback.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {episode.internalAnalysis.interactionFunctions.map((item) => (
              <span
                className="border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700"
                key={item}
              >
                {item}
              </span>
            ))}
          </div>
          <div className="mt-5 space-y-3 text-sm">
            <PatternItem
              label="Latent pattern"
              value={episode.internalAnalysis.latentConflictPattern}
            />
            <PatternItem
              label="Confidence"
              value={episode.internalAnalysis.confidence}
            />
          </div>
        </div>
      </div>
    </article>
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
  updateReflection,
}: {
  episode: Episode;
  reflection: ReflectionState[string];
  updateReflection: (
    episodeId: string,
    patch: Partial<ReflectionState[string]>,
  ) => void;
}) {
  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
        <h3 className="text-lg font-semibold">Confirm or correct</h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          The system asks before turning an observation into advice.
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
                  updateReflection(episode.id, { response: option })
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
            className="mt-2 h-28 w-full resize-none border border-stone-300 bg-[#fbfaf7] p-3 text-sm leading-6 outline-none transition focus:border-stone-900"
            placeholder="Example: We had already discussed this risk in a previous meeting."
            value={reflection.context}
            onChange={(event) =>
              updateReflection(episode.id, { context: event.target.value })
            }
          />
        </label>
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
  updateReflection: (
    episodeId: string,
    patch: Partial<ReflectionState[string]>,
  ) => void;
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
            onChange={(event) =>
              updateReflection(episode.id, { goal: event.target.value })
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
          onChange={(event) => setFollowUpTranscript(event.target.value)}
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
                  <li className="border border-stone-200 bg-white p-3" key={episodeId}>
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
