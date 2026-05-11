"use client";

import { ChangeEvent, useMemo, useState } from "react";
import type {
  AnalysisResult,
  CollaboratorPortrait,
  Episode,
  Experiment,
  FollowUpReport,
  IpaFunction,
  PortraitBulletCategory,
  TkiMode,
} from "@/lib/meetingmirror";
import { sampleTranscript } from "@/lib/meetingmirror";

type Stance = "unset" | "accepted" | "revised" | "rejected";

type ReflectionState = Record<
  string,
  {
    stance: Stance;
    response: string;
    context: string;
    refined: boolean;
  }
>;

const steps = [
  "Frame",
  "Surface moments",
  "Interpret",
  "Self-portrait",
  "Experiment",
  "Follow up",
];

const TKI_AXES: Record<TkiMode, { assertive: number; cooperative: number }> = {
  competing:     { assertive: 1.0, cooperative: 0.1 },
  collaborating: { assertive: 1.0, cooperative: 1.0 },
  compromising:  { assertive: 0.5, cooperative: 0.5 },
  avoiding:      { assertive: 0.1, cooperative: 0.1 },
  accommodating: { assertive: 0.1, cooperative: 1.0 },
  mixed:         { assertive: 0.5, cooperative: 0.5 },
};

const PORTRAIT_CATEGORY_LABEL: Record<PortraitBulletCategory, string> = {
  signature: "signature",
  strengths: "strength",
  pressures: "pressure on others",
  blindSpots: "blind spot",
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
  const [meetingGoal, setMeetingGoal] = useState("");
  const [role, setRole] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [reflections, setReflections] = useState<ReflectionState>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});
  const [isRecomposing, setIsRecomposing] = useState(false);
  const [error, setError] = useState("");
  const [chosenExperimentId, setChosenExperimentId] = useState<string | null>(null);
  const [touchedSinceCompose, setTouchedSinceCompose] = useState<Set<string>>(
    new Set(),
  );
  const [followUpTranscript, setFollowUpTranscript] = useState("");
  const [followUpReport, setFollowUpReport] = useState<FollowUpReport | null>(null);
  const [isCheckingFollowUp, setIsCheckingFollowUp] = useState(false);

  const activeEpisode = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.episodes.find((ep) => ep.id === activeEpisodeId) ??
      analysis.episodes[0]
    );
  }, [activeEpisodeId, analysis]);

  const chosenExperiment = useMemo(() => {
    if (!analysis || !chosenExperimentId) return null;
    return analysis.experiments.find((exp) => exp.id === chosenExperimentId) ?? null;
  }, [analysis, chosenExperimentId]);

  async function analyzeTranscript() {
    setIsAnalyzing(true);
    setError("");
    setReflections({});
    setChosenExperimentId(null);
    setTouchedSinceCompose(new Set());
    setFollowUpReport(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          focusPerson,
          meetingGoal: meetingGoal.trim() || undefined,
          role: role.trim() || undefined,
        }),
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
        ...(cur[episodeId] ?? { stance: "unset", response: "", context: "", refined: false }),
        ...patch,
      },
    }));
  }

  async function refineEpisode(episodeId: string) {
    if (!analysis) return;
    const episode = analysis.episodes.find((ep) => ep.id === episodeId);
    if (!episode) return;

    const reflection = reflections[episodeId];
    const stance: Stance = reflection?.stance ?? "unset";
    if (stance === "unset") return;

    setIsRefining((cur) => ({ ...cur, [episodeId]: true }));

    try {
      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "refine-moment",
          episode,
          stance,
          chosenResponseOption: reflection?.response ?? "",
          userContext: reflection?.context ?? "",
          focusPerson: analysis.focusPerson,
        }),
      });

      if (!response.ok) throw new Error("Refinement failed");

      const refined = await response.json() as {
        observation: string;
        possibleImpact: string;
        microBehaviorSuggestions: string[];
        refinedDyadPattern: string;
        refinedConfidence: "low" | "medium" | "high";
      };

      setAnalysis((cur) => {
        if (!cur) return cur;
        return {
          ...cur,
          episodes: cur.episodes.map((ep) =>
            ep.id === episodeId
              ? {
                  ...ep,
                  observation: refined.observation,
                  possibleImpact: refined.possibleImpact,
                  microBehaviorSuggestions: refined.microBehaviorSuggestions,
                  internalAnalysis: {
                    ...ep.internalAnalysis,
                    tkiDyadPattern: refined.refinedDyadPattern,
                    confidence: refined.refinedConfidence,
                  },
                }
              : ep,
          ),
        };
      });

      updateReflection(episodeId, { refined: true });
      setTouchedSinceCompose((cur) => {
        const next = new Set(cur);
        next.add(episodeId);
        return next;
      });
    } catch {
      // keep existing episode data on failure
    } finally {
      setIsRefining((cur) => ({ ...cur, [episodeId]: false }));
    }
  }

  async function recomposePortrait() {
    if (!analysis) return;
    setIsRecomposing(true);
    try {
      const userInterpretations = Object.fromEntries(
        Object.entries(reflections)
          .filter(([, v]) => v.stance !== "unset")
          .map(([id, v]) => [
            id,
            {
              stance: v.stance as "accepted" | "revised" | "rejected",
              chosenResponseOption: v.response,
              userIntent: v.context,
            },
          ]),
      );

      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "recompose-portrait",
          focusPerson: analysis.focusPerson,
          episodes: analysis.episodes,
          userInterpretations,
          currentPortrait: analysis.collaboratorPortrait,
          currentExperiments: analysis.experiments,
        }),
      });
      if (!response.ok) throw new Error("Recompose failed");
      const result = (await response.json()) as {
        collaboratorPortrait: CollaboratorPortrait;
        experiments: Experiment[];
      };
      setAnalysis((cur) =>
        cur
          ? {
              ...cur,
              collaboratorPortrait: result.collaboratorPortrait,
              experiments: result.experiments,
            }
          : cur,
      );
      setTouchedSinceCompose(new Set());
      // If the chosen experiment no longer exists, clear it.
      if (chosenExperimentId && !result.experiments.some((e) => e.id === chosenExperimentId)) {
        setChosenExperimentId(null);
      }
    } catch {
      // keep current portrait on failure
    } finally {
      setIsRecomposing(false);
    }
  }

  async function checkFollowUp() {
    if (!chosenExperiment || !followUpTranscript.trim()) return;
    setIsCheckingFollowUp(true);
    try {
      const response = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chosenExperiment,
          laterTranscript: followUpTranscript,
          focusPerson: analysis?.focusPerson ?? "",
        }),
      });
      if (!response.ok) throw new Error("Follow-up failed");
      const report = (await response.json()) as FollowUpReport;
      setFollowUpReport(report);
    } catch {
      setFollowUpReport(null);
    } finally {
      setIsCheckingFollowUp(false);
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
                A scaffold for constructing how you showed up.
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
              MeetingMirror reads a meeting transcript and gives you both a
              brutally honest mirror and an evidence-linked self-portrait you
              construct moment by moment. Confirm, revise, or reject each
              reading; commit one sentence to try next time.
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
          {/* M1 Frame — Transcript input */}
          <section className="border border-stone-300 bg-white">
            <div className="border-b border-stone-200 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                M1 · Frame
              </p>
              <h2 className="mt-1 text-lg font-semibold">Set the lens</h2>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Name the focus person, paste a speaker-labeled transcript, and
                optionally add meeting context.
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
          {analysis ? (
            <CollaboratorPortraitPanel
              analysis={analysis}
              touchedCount={touchedSinceCompose.size}
              isRecomposing={isRecomposing}
              onRecompose={recomposePortrait}
              onJumpToMoment={(id) => setActiveEpisodeId(id)}
            />
          ) : null}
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
              followUpReport={followUpReport}
              isCheckingFollowUp={isCheckingFollowUp}
              chosenExperiment={chosenExperiment}
              chosenExperimentId={chosenExperimentId}
              setActiveEpisodeId={setActiveEpisodeId}
              setFollowUpTranscript={setFollowUpTranscript}
              setChosenExperimentId={setChosenExperimentId}
              updateReflection={updateReflection}
              refineEpisode={refineEpisode}
              checkFollowUp={checkFollowUp}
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
          Run the sample transcript to see your mirror and self-portrait.
        </h2>
        <p className="mt-4 text-base leading-7 text-stone-600">
          Without an API key, MeetingMirror falls back to deterministic mock
          analysis so the full flow is testable.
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
              The mirror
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

function CollaboratorPortraitPanel({
  analysis,
  touchedCount,
  isRecomposing,
  onRecompose,
  onJumpToMoment,
}: {
  analysis: AnalysisResult;
  touchedCount: number;
  isRecomposing: boolean;
  onRecompose: () => void;
  onJumpToMoment: (id: string) => void;
}) {
  const portrait = analysis.collaboratorPortrait;
  const showRecompose = touchedCount >= 2;

  return (
    <section className="border border-stone-300 bg-white">
      <div className="border-b border-stone-200 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
          M4 · Self-portrait
        </p>
        <h2 className="mt-1 text-xl font-semibold">Constructed portrait</h2>
        <p className="mt-1 text-xs leading-5 text-stone-600">
          Every bullet links back to a moment. Revise interpretations in the
          workspace, then recompose.
        </p>
      </div>
      <div className="space-y-4 p-4 text-sm leading-6 text-stone-700">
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
          onJumpToMoment={onJumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label="Pressures on others"
          bullets={portrait.pressures}
          onJumpToMoment={onJumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label="Blind spots"
          bullets={portrait.blindSpots}
          onJumpToMoment={onJumpToMoment}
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
        {showRecompose && (
          <button
            className="w-full border border-stone-900 bg-white px-3 py-2 text-sm font-semibold text-stone-950 transition hover:bg-stone-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isRecomposing}
            onClick={onRecompose}
            type="button"
          >
            {isRecomposing
              ? "Recomposing..."
              : `Recompose with my interpretations (${touchedCount} touched)`}
          </button>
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
  followUpReport,
  isCheckingFollowUp,
  chosenExperiment,
  chosenExperimentId,
  setActiveEpisodeId,
  setFollowUpTranscript,
  setChosenExperimentId,
  updateReflection,
  refineEpisode,
  checkFollowUp,
}: {
  activeEpisode: Episode;
  analysis: AnalysisResult;
  reflections: ReflectionState;
  isRefining: Record<string, boolean>;
  followUpTranscript: string;
  followUpReport: FollowUpReport | null;
  isCheckingFollowUp: boolean;
  chosenExperiment: Experiment | null;
  chosenExperimentId: string | null;
  setActiveEpisodeId: (id: string) => void;
  setFollowUpTranscript: (value: string) => void;
  setChosenExperimentId: (id: string | null) => void;
  updateReflection: (id: string, patch: Partial<ReflectionState[string]>) => void;
  refineEpisode: (id: string) => Promise<void>;
  checkFollowUp: () => Promise<void>;
}) {
  const reflection = reflections[activeEpisode.id] ?? {
    stance: "unset" as Stance,
    response: "",
    context: "",
    refined: false,
  };

  return (
    <div className="flex min-h-[720px] flex-col">
      {/* M2 — Surface moments nav */}
      <nav className="border-b border-stone-200 bg-[#fbfaf7]">
        <div className="flex flex-col lg:flex-row">
          <div className="shrink-0 border-b border-stone-200 px-5 py-4 lg:w-64 lg:border-b-0 lg:border-r">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
              M2 · Surface moments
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
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="space-y-6 p-6 sm:p-8">
        <MomentCard episode={activeEpisode} reflection={reflection} updateReflection={updateReflection} />

        <section className="grid gap-5 lg:grid-cols-2">
          <ReflectionPanel
            episode={activeEpisode}
            reflection={reflection}
            isRefining={isRefining[activeEpisode.id] ?? false}
            updateReflection={updateReflection}
            refineEpisode={refineEpisode}
          />
          <ExperimentPanel
            analysis={analysis}
            episode={activeEpisode}
            chosenExperimentId={chosenExperimentId}
            setChosenExperimentId={setChosenExperimentId}
          />
        </section>

        <FollowUpPanel
          chosenExperiment={chosenExperiment}
          followUpTranscript={followUpTranscript}
          followUpReport={followUpReport}
          isCheckingFollowUp={isCheckingFollowUp}
          setFollowUpTranscript={setFollowUpTranscript}
          checkFollowUp={checkFollowUp}
        />
      </div>
    </div>
  );
}

function StanceBadge({ stance }: { stance: Stance }) {
  if (stance === "unset") return null;
  const colors: Record<Exclude<Stance, "unset">, string> = {
    accepted: "bg-emerald-200 text-emerald-800",
    revised: "bg-amber-200 text-amber-800",
    rejected: "bg-stone-300 text-stone-700",
  };
  const label: Record<Exclude<Stance, "unset">, string> = {
    accepted: "✓",
    revised: "↻",
    rejected: "✗",
  };
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full px-1.5 text-[10px] font-bold normal-case ${colors[stance]}`}
    >
      {label[stance]}
    </span>
  );
}

function MomentCard({
  episode,
  reflection,
  updateReflection,
}: {
  episode: Episode;
  reflection: ReflectionState[string];
  updateReflection: (id: string, patch: Partial<ReflectionState[string]>) => void;
}) {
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
            onChange={(stance) => updateReflection(episode.id, { stance, refined: false })}
          />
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

function StanceButtons({
  stance,
  onChange,
}: {
  stance: Stance;
  onChange: (stance: Stance) => void;
}) {
  const options: { value: Exclude<Stance, "unset">; label: string }[] = [
    { value: "accepted", label: "Accept" },
    { value: "revised", label: "Revise" },
    { value: "rejected", label: "Reject" },
  ];
  return (
    <div className="flex border border-stone-300">
      {options.map(({ value, label }) => (
        <button
          key={value}
          className={`px-3 py-1.5 text-xs font-semibold transition ${
            stance === value
              ? "bg-stone-950 text-white"
              : "bg-white text-stone-700 hover:bg-stone-100"
          }`}
          onClick={() => onChange(value)}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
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
        <p className="text-[10px] text-stone-400">internal · debug</p>
      </div>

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

      <div>
        <p className="text-sm font-semibold text-stone-950">Pattern</p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          {tkiDyadPattern}
        </p>
      </div>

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
          The observation above is transcript evidence only. Tell the system
          how to read it: accept, revise with your intent, or reject.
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
            disabled={!canSave || isRefining}
            onClick={() => refineEpisode(episode.id)}
            type="button"
          >
            {isRefining ? "Saving…" : "Save my interpretation"}
          </button>
          {reflection.refined && !isRefining && (
            <span className="text-xs text-stone-500">
              Saved. Recompose the portrait when ready.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function ExperimentPanel({
  analysis,
  episode,
  chosenExperimentId,
  setChosenExperimentId,
}: {
  analysis: AnalysisResult;
  episode: Episode;
  chosenExperimentId: string | null;
  setChosenExperimentId: (id: string | null) => void;
}) {
  const tied = analysis.experiments.filter((exp) =>
    exp.motivatedByMomentIds.includes(episode.id),
  );
  const others = analysis.experiments.filter(
    (exp) => !exp.motivatedByMomentIds.includes(episode.id),
  );

  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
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
              Tied to this moment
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
        {tied.length === 0 && episode.microBehaviorSuggestions.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Seed suggestions from this moment
            </p>
            {episode.microBehaviorSuggestions.map((sentence, idx) => (
              <div
                key={idx}
                className="border border-stone-200 bg-[#fbfaf7] px-3 py-2 text-sm leading-6 text-stone-700"
              >
                {sentence}
              </div>
            ))}
            <p className="text-xs italic text-stone-500">
              Save your interpretation, then recompose to surface tied experiments.
            </p>
          </div>
        )}
        {others.length > 0 && (
          <details className="border border-stone-200">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Other experiments ({others.length})
            </summary>
            <div className="space-y-2 border-t border-stone-200 p-2">
              {others.map((exp) => (
                <ExperimentOption
                  key={exp.id}
                  experiment={exp}
                  selected={chosenExperimentId === exp.id}
                  onSelect={() => setChosenExperimentId(exp.id)}
                />
              ))}
            </div>
          </details>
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
        based on: {PORTRAIT_CATEGORY_LABEL[experiment.motivatedByPortraitBullet]} · expected shift:{" "}
        {experiment.expectedDyadicShift}
      </p>
    </button>
  );
}

function FollowUpPanel({
  chosenExperiment,
  followUpTranscript,
  followUpReport,
  isCheckingFollowUp,
  setFollowUpTranscript,
  checkFollowUp,
}: {
  chosenExperiment: Experiment | null;
  followUpTranscript: string;
  followUpReport: FollowUpReport | null;
  isCheckingFollowUp: boolean;
  setFollowUpTranscript: (value: string) => void;
  checkFollowUp: () => Promise<void>;
}) {
  const canCheck = Boolean(chosenExperiment && followUpTranscript.trim().length > 0);

  return (
    <section className="border border-stone-300">
      <div className="border-b border-stone-200 bg-[#fdfbf7] px-5 py-4">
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
                Pick an experiment in M5 to enable follow-up.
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
          <p className="text-sm font-semibold text-stone-950">
            Follow-up result
          </p>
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
