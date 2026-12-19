"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { getPresetCardSummary, getPresetDemoXray, type ProofQuoteItem } from "@/lib/ledger";
import { PauseIcon, PlayIcon } from "./icons";
import { isSameName, whoTone } from "./lib";
import { Bubble, DocLine, FlowLane, Segmented, type BubbleVariant } from "./primitives";

/*
 * Home showcase — one sample meeting told in three scenes:
 *   A  the notes (a tidy line everyone works from)
 *   B  what was actually said (a torn remark) and two tomorrows splitting
 *   C  the same line with one added condition — both tomorrows line up
 * Autoplays once (A → B → C, then rests on C); hover / keyboard focus
 * pauses it, and under reduced motion it never moves by itself.
 */

type Scene = "notes" | "said" | "after";
const SCENES: Scene[] = ["notes", "said", "after"];
const SCENE_MS = 4500;

const reducedQuery = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(reducedQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function readReduced() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(reducedQuery).matches);
}

const QUOTE_PRIORITY = ["closure", "concern", "cutoff", "question", "answer"] as const;

function bubbleVariant(q: ProofQuoteItem): BubbleVariant {
  if (q.role === "cutoff") return "cut";
  if (q.role === "question") return "question";
  return "normal";
}

function quoteText(q: ProofQuoteItem): string {
  const text = q.excerpt.trim();
  return q.truncated ? `${text.replace(/(\.\.\.|…)+$/u, "").trimEnd()}…` : text;
}

export function ShowcaseWindow({ presetId, focus }: { presetId: string; focus?: string }) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false);

  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [state, setState] = useState<{ key: string; scene: Scene; playing: boolean }>({
    key: demoKey,
    scene: "notes",
    playing: true,
  });
  const [hold, setHold] = useState(false);
  // A new preset / language restarts the story from the notes.
  const scene = state.key === demoKey ? state.scene : "notes";
  const playing = (state.key === demoKey ? state.playing : true) && !reduced;

  const demo = useMemo(() => getPresetDemoXray(presetId, lang, focus || undefined), [presetId, lang, focus]);
  const card = useMemo(() => getPresetCardSummary(presetId, lang), [presetId, lang]);
  const roster = card.attendees.map((a) => a.name);
  const roleOf = (name: string) => card.attendees.find((a) => isSameName(a.name, name))?.roleTag;

  useEffect(() => {
    if (!playing || hold) return;
    const idx = SCENES.indexOf(scene);
    if (idx >= SCENES.length - 1) return;
    const timer = window.setTimeout(() => {
      setState({ key: demoKey, scene: SCENES[idx + 1], playing: idx + 1 < SCENES.length - 1 });
    }, SCENE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, hold, scene, demoKey]);

  function choose(next: Scene) {
    recordXrayDemoToggled();
    setState({ key: demoKey, scene: next, playing: false });
  }

  function togglePlay() {
    if (playing) {
      setState({ key: demoKey, scene, playing: false });
    } else {
      setState({ key: demoKey, scene: scene === "after" ? "notes" : scene, playing: true });
    }
  }

  const crack = demo.crack;
  const crackRow = demo.rows.find((r) => r.order === crack.rowOrder) ?? demo.rows[0];
  const quotes = [...crack.quotes]
    .sort((x, y) => QUOTE_PRIORITY.indexOf(x.role) - QUOTE_PRIORITY.indexOf(y.role))
    .slice(0, 3)
    .sort((x, y) => x.timestamp.localeCompare(y.timestamp));
  const fix = crack.counterfactuals[0] ?? null;
  const meName = crack.meTrack.label;
  const otherName = crack.otherTrack.label;
  const captionKey =
    scene === "notes" ? "showcase.notesCaption" : scene === "said" ? "showcase.caption" : "showcase.afterCaption";

  return (
    <figure
      className="mm-shell mm-home-showcase"
      aria-label={t("showcase.aria")}
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false);
      }}
    >
      <div className="mm-core overflow-hidden">
        <div className="mm-home-showcase-bar">
          <Segmented<Scene>
            label={t("showcase.aria")}
            value={scene}
            onChange={choose}
            size="sm"
            options={[
              { value: "notes", label: t("showcase.tabNotes") },
              { value: "said", label: t("showcase.tabSaid") },
              { value: "after", label: t("showcase.tabAfter") },
            ]}
          />
          <button
            type="button"
            className="mm-icon-btn !h-8 !w-8"
            onClick={togglePlay}
            aria-label={playing ? t("showcase.pause") : t("showcase.play")}
            title={playing ? t("showcase.pause") : t("showcase.play")}
          >
            {playing ? <PauseIcon className="h-3.5 w-3.5" /> : <PlayIcon className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="mm-home-scene" key={`${demoKey}:${scene}`}>
          <p className="mm-home-scene-caption" aria-live="polite">
            {t(captionKey)}
          </p>

          {scene === "notes" ? (
            <div className="mm-home-notes">
              <p className="mm-t-xs">{t("showcase.notesLabel")}</p>
              {demo.rows.map((row, i) => (
                <div key={row.order} className="mm-rise" style={{ ["--i" as string]: i }}>
                  <DocLine>
                    <span className="text-[15px] leading-6 text-ink">{row.title}</span>
                  </DocLine>
                </div>
              ))}
            </div>
          ) : null}

          {scene === "said" ? (
            <div className="space-y-4">
              <DocLine>
                <span className="text-[14px] leading-6 text-ink-2">{crackRow?.title}</span>
              </DocLine>
              <ol className="mm-thread">
                {quotes.map((q, i) => (
                  <li key={q.turnId} className="mm-rise" style={{ ["--i" as string]: i }}>
                    <Bubble
                      name={q.speaker}
                      who={whoTone(q.speaker, roster, isSameName(q.speaker, meName))}
                      role={q.roleTag}
                      time={q.timestamp}
                      variant={bubbleVariant(q)}
                      tag={
                        q.role === "question" && q.answered === true ? (
                          <span className="mm-msg-tag">{t("quote.question")}</span>
                        ) : undefined
                      }
                    >
                      {quoteText(q)}
                    </Bubble>
                  </li>
                ))}
              </ol>
              <div className="mm-home-lanes">
                <FlowLane
                  name={meName}
                  who={whoTone(meName, roster, true)}
                  role={roleOf(meName)}
                  steps={[
                    { text: crack.meTrack.firstStep, tone: "me" },
                    ...(crack.meTrack.secondStep ? [{ text: crack.meTrack.secondStep, tone: "ghost" as const }] : []),
                  ]}
                />
                <FlowLane
                  name={otherName}
                  who={whoTone(otherName, roster)}
                  role={roleOf(otherName)}
                  steps={[
                    { text: crack.otherTrack.firstStep, tone: "cut" },
                    ...(crack.otherTrack.secondStep ? [{ text: crack.otherTrack.secondStep, tone: "cut" as const }] : []),
                  ]}
                />
              </div>
            </div>
          ) : null}

          {scene === "after" ? (
            <div className="space-y-4">
              <DocLine
                added={
                  fix
                    ? [
                        <span key="fix" className="text-[14px] leading-6">
                          <span className="mr-1.5 text-[12px] font-semibold">{t("showcase.addedLabel")}</span>
                          {fix.patchLine}
                        </span>,
                      ]
                    : undefined
                }
              >
                <span className="text-[15px] leading-6 text-ink">{crackRow?.title}</span>
              </DocLine>
              {fix ? (
                <div className="mm-home-lanes">
                  <FlowLane
                    name={meName}
                    who={whoTone(meName, roster, true)}
                    role={roleOf(meName)}
                    steps={[
                      { text: fix.resolvedTrack.firstStep, tone: "same" },
                      ...(fix.resolvedTrack.secondStep
                        ? [{ text: fix.resolvedTrack.secondStep, tone: "same" as const }]
                        : []),
                    ]}
                  />
                  <FlowLane
                    name={otherName}
                    who={whoTone(otherName, roster)}
                    role={roleOf(otherName)}
                    steps={[
                      { text: fix.resolvedTrack.firstStep, tone: "same" },
                      ...(fix.resolvedTrack.secondStep
                        ? [{ text: fix.resolvedTrack.secondStep, tone: "same" as const }]
                        : []),
                    ]}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mm-home-showcase-foot" aria-hidden="true">
          <span className="truncate">{card.title}</span>
        </div>
      </div>
    </figure>
  );
}
