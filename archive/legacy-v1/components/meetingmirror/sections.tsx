"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ChangeEvent } from "react";
import type { Episode, Experiment } from "@/lib/meetingmirror";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { PORTRAIT_CATEGORY_LABEL, collectIpaCounts } from "./lib";
import {
  InteractionDynamicsPanel,
  PatternItem,
  StanceBadge,
  StanceButtons,
  TextBlock,
} from "./primitives";
import { Hint } from "./Hint";
import { FirstTimeTip } from "./FirstTimeTip";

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
  const { t } = useLang();
  const router = useRouter();

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setTranscript(await file.text());
  }

  async function runAnalysis() {
    const ok = await analyzeTranscript();
    // AEN: go straight into negotiating moments; the Mirror is synthesized later.
    if (ok) router.push("/moments");
  }

  return (
    <section className="rounded-xl bg-raised shadow-sm">
      <div className="px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("frame.tag")}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-ink">{t("frame.setLens")}</h2>
        <p className="mt-1 text-sm leading-7 text-secondary">
          {t("frame.setLensDesc")}
        </p>
      </div>
      <div className="space-y-4 px-6 pb-6">
        <label className="block">
          <span className="text-sm font-medium text-secondary">
            {t("frame.focusPerson")}
          </span>
          <input
            className="mt-2 h-11 w-full rounded-md border border-line-input bg-sunken px-3 text-sm outline-none transition-colors duration-150 focus:border-accent"
            placeholder={t("frame.focusPlaceholder")}
            value={focusPerson}
            onChange={(e) => setFocusPerson(e.target.value)}
          />
        </label>
        <details className="rounded-lg bg-sunken">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-secondary">
            {t("frame.optionalContext")}
          </summary>
          <div className="space-y-2 border-t border-line p-3">
            <label className="block">
              <span className="text-xs font-medium text-secondary">
                {t("frame.meetingGoal")}
              </span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-line-input bg-raised px-2 text-sm outline-none transition-colors duration-150 focus:border-accent"
                placeholder={t("frame.meetingGoalPlaceholder")}
                value={meetingGoal}
                onChange={(e) => setMeetingGoal(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-secondary">
                {t("frame.role")}
              </span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-line-input bg-raised px-2 text-sm outline-none transition-colors duration-150 focus:border-accent"
                placeholder={t("frame.rolePlaceholder")}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </label>
          </div>
        </details>
        <label className="block">
          <span className="text-sm font-medium text-secondary">
            {t("frame.transcript")}
          </span>
          <textarea
            className="mt-2 h-64 w-full resize-y rounded-md border border-line-input bg-sunken p-3 font-mono text-sm leading-7 outline-none transition-colors duration-150 focus:border-accent"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-md border border-line-input px-4 text-sm font-medium text-secondary transition-colors duration-150 hover:border-accent hover:text-ink">
            {t("frame.upload")}
            <input
              accept=".txt,text/plain"
              className="hidden"
              type="file"
              onChange={handleFileUpload}
            />
          </label>
          <button
            className="inline-flex h-11 flex-1 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-accent-hover active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-muted"
            disabled={isAnalyzing || transcript.trim().length === 0}
            onClick={runAnalysis}
            type="button"
          >
            {isAnalyzing
              ? t("frame.analyzing")
              : t("frame.analyze", {
                  name: focusPerson || t("frame.analyzePerson"),
                })}
          </button>
        </div>

        {error ? (
          <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
            {t("frame.error")}
          </p>
        ) : null}
        <p className="text-xs leading-5 text-muted">{t("frame.mockNote")}</p>
      </div>
    </section>
  );
}

/* ----------------------------- Mirror ----------------------------- */

export function MirrorPanel() {
  const { analysis } = useMeetingMirror();
  const { t } = useLang();
  const router = useRouter();
  if (!analysis) return null;
  const advice = analysis.personalAdvice;
  const topMoves = collectIpaCounts(analysis.episodes).slice(0, 3);

  return (
    <div className="space-y-5">
      <section className="rounded-xl bg-raised shadow-sm">
        <div className="px-6 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                {t("mirror.eyebrow")}
                <Hint label={t("mirror.eyebrow")}>{t("mirror.hint")}</Hint>
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
                {t("mirror.for", { name: analysis.focusPerson })}
              </h2>
            </div>
            <span className="rounded-full bg-sunken px-2 py-1 text-xs font-medium text-secondary">
              {analysis.usedMock ? "mock" : analysis.modelUsed}
            </span>
          </div>
          {topMoves.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                {t("mirror.dominantMoves")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {topMoves.map(([fn, count]) => (
                  <span
                    key={fn}
                    className="inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-1 text-xs font-medium text-secondary"
                  >
                    {fn}
                    <span className="text-muted">×{count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="px-6 pb-6 text-sm leading-7 text-secondary">
          <p className="mb-4 font-serif text-lg font-semibold leading-8 text-ink">
            {advice.headline}
          </p>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <PatternItem label={t("advice.easyToWorkWith")} value={advice.easyToWorkWith} />
            <PatternItem label={t("advice.listening")} value={advice.listening} />
            <PatternItem label={t("advice.communicationStyle")} value={advice.communicationStyle} />
            <PatternItem label={t("advice.impactOnOthers")} value={advice.impactOnOthers} />
            <PatternItem label={t("advice.leadershipSignal")} value={advice.leadershipSignal} />
            <PatternItem label={t("advice.strongestAsset")} value={advice.strongestAsset} />
            <PatternItem label={t("advice.biggestRisk")} value={advice.biggestRisk} />
            <PatternItem label={t("advice.oneThingToTry")} value={advice.oneThingToTry} />
          </div>
        </div>
      </section>

      <TeamPattern />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => router.push("/experiment")}
          className="inline-flex h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-accent-hover active:translate-y-0"
        >
          {t("mirror.next")}
        </button>
      </div>
    </div>
  );
}

export function TeamPattern() {
  const { analysis } = useMeetingMirror();
  const { t } = useLang();
  if (!analysis) return null;
  return (
    <section className="rounded-xl bg-sunken shadow-sm">
      <div className="px-6 py-4">
        <h2 className="text-lg font-semibold text-ink">{t("team.title")}</h2>
      </div>
      <div className="grid gap-x-6 gap-y-3 px-6 pb-6 text-sm leading-7 text-secondary sm:grid-cols-2">
        <PatternItem label={t("team.strength")} value={analysis.teamPattern.strength} />
        <PatternItem label={t("team.risk")} value={analysis.teamPattern.risk} />
        <div className="sm:col-span-2">
          <PatternItem label={t("team.experiment")} value={analysis.teamPattern.experiment} />
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Moments (M2 + M3) ----------------------------- */

export function MomentStrip() {
  const { analysis, activeEpisode, reflections, setActiveEpisodeId } =
    useMeetingMirror();
  const { t } = useLang();
  if (!analysis || !activeEpisode) return null;

  return (
    <nav className="rounded-xl bg-sunken shadow-sm">
      <div className="px-6 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("moments.tag")}
        </p>
        <h2 className="mt-1 text-base font-semibold leading-snug text-ink">
          {analysis.meetingTitle}
        </h2>
      </div>
      <div className="flex gap-2 overflow-x-auto p-3">
        {analysis.episodes.map((ep, index) => {
          const stance = reflections[ep.id]?.stance ?? "unset";
          return (
            <button
              className={`min-w-[160px] shrink-0 rounded-md px-3 py-2 text-left transition-all duration-150 ${
                ep.id === activeEpisode.id
                  ? "bg-raised shadow-sm ring-2 ring-accent"
                  : "bg-raised/60 hover:bg-raised hover:shadow-xs"
              }`}
              key={ep.id}
              onClick={() => setActiveEpisodeId(ep.id)}
              type="button"
            >
              <span className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                <span>{t("moments.moment", { n: index + 1 })}</span>
                <StanceBadge stance={stance} />
              </span>
              <span className="mt-1 block text-sm font-semibold text-ink line-clamp-1">
                {ep.title}
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                {ep.timestampStart}–{ep.timestampEnd}
              </span>
            </button>
          );
        })}
      </div>
      <p className="border-t border-line px-4 py-2 text-xs leading-5 text-muted">
        {analysis.summary}
      </p>
    </nav>
  );
}

export function MomentProgress() {
  const { analysis, activeEpisode, reflections, setActiveEpisodeId } =
    useMeetingMirror();
  const { t } = useLang();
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
    <div className="overflow-hidden rounded-xl bg-raised shadow-sm">
      <div className="flex items-center justify-between gap-4 px-5 py-3">
        <p className="text-sm font-medium text-secondary">
          {t("progress.interpreted", { x: interpreted, n: episodes.length })}
          {allDone && (
            <span className="ml-2 font-semibold text-supported">
              {t("progress.allDone")}
            </span>
          )}
        </p>
        {!allDone && nextUn && (
          <button
            type="button"
            onClick={() => setActiveEpisodeId(nextUn.id)}
            className="inline-flex h-9 items-center justify-center rounded-md border border-line-strong bg-raised px-3 text-sm font-semibold text-ink transition-all duration-150 hover:border-accent hover:text-accent"
          >
            {t("progress.next")}
          </button>
        )}
      </div>
      <div className="h-1.5 w-full overflow-hidden bg-sunken">
        <div
          className="h-full bg-supported transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function MomentCard({ episode }: { episode: Episode }) {
  const { reflections, updateReflection } = useMeetingMirror();
  const { t } = useLang();
  const reflection = reflections[episode.id] ?? {
    stance: "unset" as const,
    response: "",
    context: "",
    refined: false,
  };
  const stanceLabel =
    reflection.stance === "supported"
      ? t("stance.supported")
      : reflection.stance === "reframed"
        ? t("stance.reframed")
        : reflection.stance === "unresolved"
          ? t("stance.unresolved")
          : t("card.notSet");

  return (
    <article className="overflow-hidden rounded-xl bg-raised shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-sunken px-6 py-5">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted">
            {t("card.title")}
          </p>
          <h3 className="mt-2 font-serif text-2xl font-semibold text-ink">
            {episode.title}
          </h3>
          <p className="mt-1 text-xs text-muted">
            {t("card.stance")}: {stanceLabel}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="rounded-md bg-raised px-3 py-2 text-sm font-medium text-secondary shadow-xs">
            {episode.timestampStart}–{episode.timestampEnd}
          </div>
          <div className="flex items-center gap-1.5">
            <StanceButtons
              stance={reflection.stance}
              onChange={(stance) =>
                updateReflection(episode.id, { stance, refined: false })
              }
            />
            <Hint label={t("reflect.title")}>{t("reflect.hint")}</Hint>
          </div>
        </div>
      </div>

      <div className="px-6 pt-5">
        <FirstTimeTip id="stance">{t("tip.stance")}</FirstTimeTip>
      </div>

      <div className="p-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="min-w-0 space-y-5">
            <TextBlock label={t("block.excerpt")} value={episode.excerpt} />
            <TextBlock label={t("block.observation")} value={episode.observation} />
            <TextBlock label={t("block.impact")} value={episode.possibleImpact} />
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
  const { t } = useLang();
  const reflection = reflections[episode.id] ?? {
    stance: "unset" as const,
    response: "",
    context: "",
    refined: false,
  };
  const saving = isRefining[episode.id] ?? false;

  // AEN: every resolution must be accountable, so each state requires some
  // input. "supported" needs the user to pick which reading fits; "reframed"
  // needs an alternative (option or context); "unresolved" needs a reason why
  // the evidence is insufficient — a blank dismissal is not allowed.
  const hasInput =
    reflection.response.trim().length > 0 ||
    reflection.context.trim().length > 0;
  const canSave =
    (reflection.stance === "supported" && reflection.response.trim().length > 0) ||
    (reflection.stance === "reframed" && hasInput) ||
    (reflection.stance === "unresolved" && reflection.context.trim().length > 0);

  return (
    <section className="overflow-hidden rounded-xl bg-raised shadow-sm">
      <div className="bg-sunken px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("reflect.tag")}
        </p>
        <h3 className="mt-1 text-lg font-semibold text-ink">{t("reflect.title")}</h3>
        <p className="mt-1 text-sm leading-7 text-secondary">{t("reflect.desc")}</p>
      </div>
      <div className="space-y-4 p-6">
        <p className="text-base font-medium leading-7 text-ink">
          {episode.reflectionQuestion}
        </p>
        <div className="space-y-2">
          {episode.responseOptions.map((option) => (
            <label
              className={`flex cursor-pointer gap-3 rounded-md px-3 py-3 text-sm leading-7 transition-all duration-150 ${
                reflection.response === option
                  ? "bg-accent text-on-accent"
                  : "bg-sunken hover:ring-1 hover:ring-accent"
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
          <span className="text-sm font-medium text-secondary">
            {t("reflect.addContext")}
          </span>
          <textarea
            className="mt-2 h-24 w-full resize-none rounded-md border border-line-input bg-sunken p-3 text-sm leading-7 outline-none transition-colors duration-150 focus:border-accent"
            placeholder={t("reflect.contextPlaceholder")}
            value={reflection.context}
            onChange={(e) =>
              updateReflection(episode.id, { context: e.target.value, refined: false })
            }
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            className="inline-flex h-10 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-accent-hover active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-muted"
            disabled={!canSave || saving}
            onClick={() => refineEpisode(episode.id)}
            type="button"
          >
            {saving ? t("reflect.saving") : t("reflect.save")}
          </button>
          {reflection.refined && !saving && (
            <span className="text-xs text-muted">{t("reflect.savedNote")}</span>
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
    reflections,
    touchedSinceCompose,
    isRecomposing,
    recomposePortrait,
    setActiveEpisodeId,
  } = useMeetingMirror();
  const { t } = useLang();
  const router = useRouter();
  if (!analysis) return null;
  const portrait = analysis.collaboratorPortrait;
  const touchedCount = touchedSinceCompose.size;
  const showRecompose = touchedCount >= 2;

  // AEN: moments the user could not dissolve stay VISIBLE here as open tensions
  // — the anti-collusion guarantee made concrete in the payoff artifact.
  const tensions = analysis.episodes.filter(
    (ep) => (reflections[ep.id]?.stance ?? "unset") === "unresolved",
  );

  function jumpToMoment(id: string) {
    setActiveEpisodeId(id);
    router.push("/moments");
  }

  return (
    <section className="rounded-xl bg-raised shadow-sm">
      <div className="px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("portrait.tag")}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-ink">{t("portrait.title")}</h2>
        <p className="mt-1 text-xs leading-5 text-secondary">{t("portrait.desc")}</p>
      </div>
      <div className="space-y-4 px-6 pb-6 text-sm leading-7 text-secondary">
        <div>
          <p className="font-serif text-lg font-semibold leading-8 text-ink">
            {portrait.headline}
          </p>
          <p className="mt-2 text-sm leading-7 text-secondary">
            {portrait.signature}
          </p>
        </div>
        <PortraitBulletList
          label={t("portrait.strengths")}
          bullets={portrait.strengths}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label={t("portrait.pressures")}
          bullets={portrait.pressures}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        <PortraitBulletList
          label={t("portrait.blindSpots")}
          bullets={portrait.blindSpots}
          onJumpToMoment={jumpToMoment}
          episodes={analysis.episodes}
        />
        {tensions.length > 0 && (
          <div className="rounded-lg bg-tension-soft p-4 ring-1 ring-tension/25">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-tension">
              {t("portrait.tensions")}
            </p>
            <p className="mt-1 text-xs leading-5 text-tension">
              {t("portrait.tensionsDesc")}
            </p>
            <ul className="mt-2 space-y-2">
              {tensions.map((ep) => {
                const epIndex = analysis.episodes.findIndex((e) => e.id === ep.id);
                const objection = reflections[ep.id]?.context?.trim();
                return (
                  <li key={ep.id} className="text-sm leading-7 text-secondary">
                    <p>
                      <span className="font-medium text-ink">
                        {ep.observation}
                      </span>
                      {objection ? (
                        <span className="text-secondary">
                          {" "}
                          — {t("portrait.youNoted")}: “{objection}”
                        </span>
                      ) : null}
                    </p>
                    <button
                      type="button"
                      onClick={() => jumpToMoment(ep.id)}
                      className="mt-1 inline-flex rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-tension shadow-xs transition-all duration-150 hover:ring-1 hover:ring-tension"
                      title={ep.title}
                    >
                      ep{epIndex + 1}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {portrait.openQuestions.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {t("portrait.openQuestions")}
            </p>
            <ul className="mt-2 space-y-2">
              {portrait.openQuestions.map((q, idx) => (
                <li
                  key={idx}
                  className="border-l-2 border-line-strong pl-3 text-sm italic text-secondary"
                >
                  {q}
                </li>
              ))}
            </ul>
          </div>
        )}
        {showRecompose ? (
          <button
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-accent-hover active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-muted"
            disabled={isRecomposing}
            onClick={recomposePortrait}
            type="button"
          >
            {isRecomposing
              ? t("portrait.recomposing")
              : t("portrait.recompose", { n: touchedCount })}
          </button>
        ) : (
          <p className="text-xs italic text-muted">{t("portrait.needTwo")}</p>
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
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      <ul className="mt-2 space-y-3">
        {bullets.map((b, idx) => (
          <li key={idx} className="text-sm leading-7 text-secondary">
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
                      className="inline-flex rounded-md bg-sunken px-2 py-0.5 text-xs font-medium text-secondary shadow-xs transition-colors duration-150 hover:text-ink"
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
  const { t } = useLang();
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
    <section className="rounded-xl bg-raised shadow-sm">
      <div className="px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("exp.tag")}
        </p>
        <h3 className="mt-1 text-lg font-semibold text-ink">{t("exp.title")}</h3>
        <p className="mt-1 text-sm leading-7 text-secondary">{t("exp.desc")}</p>
      </div>
      <div className="space-y-4 px-6 pb-6">
        {tied.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {t("exp.tied")}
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
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {tied.length > 0 ? t("exp.other") : t("exp.experiments")}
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
            className="text-xs text-muted underline transition-colors duration-150 hover:text-ink"
            onClick={() => setChosenExperimentId(null)}
            type="button"
          >
            {t("exp.clear")}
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
  const { t } = useLang();
  return (
    <button
      className={`w-full rounded-md px-3 py-3 text-left text-sm leading-7 transition-all duration-150 ${
        selected
          ? "bg-accent text-on-accent"
          : "bg-sunken hover:ring-1 hover:ring-accent"
      }`}
      onClick={onSelect}
      type="button"
    >
      <p className={`font-semibold ${selected ? "text-on-accent" : "text-ink"}`}>
        “{experiment.sentence}”
      </p>
      <p className={`mt-1 text-xs ${selected ? "text-on-accent/80" : "text-muted"}`}>
        {t("exp.basedOn")}: {PORTRAIT_CATEGORY_LABEL[experiment.motivatedByPortraitBullet]} ·{" "}
        {t("exp.expectedShift")}: {experiment.expectedDyadicShift}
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
  const { t } = useLang();

  const canCheck = Boolean(
    chosenExperiment && followUpTranscript.trim().length > 0,
  );

  return (
    <section className="rounded-xl bg-raised shadow-sm">
      <div className="px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t("follow.tag")}
        </p>
        <h3 className="mt-1 text-lg font-semibold text-ink">{t("follow.title")}</h3>
        <p className="mt-1 text-sm leading-7 text-secondary">{t("follow.desc")}</p>
      </div>
      <div className="grid gap-5 px-6 pb-6 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="rounded-lg bg-sunken p-4 text-sm leading-7 text-secondary">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {t("follow.committed")}
            </p>
            {chosenExperiment ? (
              <p className="mt-2 font-medium text-ink">
                “{chosenExperiment.sentence}”
              </p>
            ) : (
              <p className="mt-2 italic text-muted">{t("follow.pickFirst")}</p>
            )}
          </div>
          <textarea
            className="h-44 resize-none rounded-md border border-line-input bg-sunken p-3 font-mono text-sm leading-7 outline-none transition-colors duration-150 focus:border-accent"
            placeholder={t("follow.placeholder")}
            value={followUpTranscript}
            onChange={(e) => setFollowUpTranscript(e.target.value)}
          />
          <button
            className="inline-flex h-10 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-accent-hover active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-muted"
            disabled={!canCheck || isCheckingFollowUp}
            onClick={checkFollowUp}
            type="button"
          >
            {isCheckingFollowUp ? t("follow.checking") : t("follow.check")}
          </button>
        </div>
        <div className="rounded-lg bg-sunken p-4">
          <p className="text-sm font-semibold text-ink">{t("follow.result")}</p>
          {!followUpReport ? (
            <p className="mt-3 text-sm leading-7 text-secondary">
              {t("follow.resultPlaceholder")}
            </p>
          ) : (
            <div className="mt-3 space-y-3 text-sm leading-7 text-secondary">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                    followUpReport.appeared
                      ? "bg-supported-soft text-supported"
                      : "bg-line-strong text-secondary"
                  }`}
                >
                  {followUpReport.appeared
                    ? t("follow.appeared")
                    : t("follow.notDetected")}
                </span>
              </div>
              {followUpReport.evidenceQuotes.length > 0 && (
                <ul className="space-y-2">
                  {followUpReport.evidenceQuotes.map((q, idx) => (
                    <li
                      key={idx}
                      className="rounded-md bg-raised p-2 text-xs leading-5 text-secondary shadow-xs"
                    >
                      “{q}”
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-sm italic text-secondary">
                {followUpReport.reflectionPrompt}
              </p>
              <p className="text-xs text-muted">
                {followUpReport.portraitDelta.note}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
