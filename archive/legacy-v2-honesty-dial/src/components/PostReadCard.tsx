"use client";

import { useEffect, useMemo, useState } from "react";
import { Hint } from "@/components/Hint";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  HONESTY_LEVELS,
  INTENTIONS,
  type EntryLevel,
  type HonestyLevel,
  type IntentionKey,
  type MeetingRecord,
  type TruthCheck,
} from "@/lib/runningmirror";

type PostReadCardProps = {
  meeting: MeetingRecord;
};

const truthOptions = ["true", "partly", "off"] as const satisfies readonly TruthCheck[];

// The read opens at honest — NEVER gentle. Gentle is only reachable by dialing DOWN.
const DEFAULT_ENTRY_LEVEL: EntryLevel = "honest";

export function PostReadCard({ meeting }: PostReadCardProps) {
  const {
    setPrimedIntention,
    setActiveIntention,
    setTruthCheck,
    logDialEntry,
    logDialAdjustment,
    setFlinchResponse,
  } = useMeetingStore();
  const { t } = useLanguage();
  const postRead = meeting.postRead;
  const inferredIntention = useMemo(
    () => (postRead ? inferIntention(postRead.oneThing) : undefined),
    [postRead],
  );

  // Open at the level this read was recorded as opening at, so a reload does not silently
  // re-open at a different intensity than the one logged.
  const entryLevel = meeting.dialLog?.initialShown ?? DEFAULT_ENTRY_LEVEL;
  const [level, setLevel] = useState<HonestyLevel>(entryLevel);
  const [flinchText, setFlinchText] = useState(meeting.flinchResponse ?? "");

  // Record the opening intensity once per meeting (research). The store ignores repeat calls,
  // so a StrictMode double-invoke cannot log a duplicate entry.
  useEffect(() => {
    if (postRead) {
      logDialEntry(meeting.id, DEFAULT_ENTRY_LEVEL);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting.id, postRead]);

  if (!postRead) {
    return null;
  }

  const selectedIntention = meeting.primedIntention || inferredIntention;
  const selectedBody = postRead[level];
  const showFlinch = meeting.truthCheck === "off";
  const intentionCheck = postRead.intentionCheck ?? null;

  const handleDial = (next: HonestyLevel) => {
    if (next === level) {
      return;
    }
    setLevel(next);
    logDialAdjustment(meeting.id, next);
  };

  const handleTruthCheck = (option: TruthCheck) => {
    setTruthCheck(meeting.id, option);
  };

  // Picking a next-time intention tags THIS meeting (for display) AND arms it as the active
  // intention, so the next meeting the user adds carries it and its read can check follow-through.
  const handlePickIntention = (intention: IntentionKey) => {
    setPrimedIntention(meeting.id, intention);
    setActiveIntention(intention);
  };

  return (
    <article className="animate-rise rounded-lg border border-line bg-raised px-5 py-6 shadow-md sm:px-8 sm:py-8">
      <div className="mx-auto max-w-prose">
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
          <span>{confidenceLabel(postRead.confidence, t)}</span>
          {postRead.usedMock ? (
            <span className="rounded-full bg-sunken px-2.5 py-1 text-muted">{t.common.mockNotice}</span>
          ) : null}
        </div>

        {intentionCheck ? (
          <section className="mb-9 rounded-lg border border-line bg-sunken/70 p-5">
            <div className="mb-2 flex items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
                {t.postRead.intentionCheck.title}
              </p>
              <Hint label={t.common.hintLabel}>{t.postRead.intentionCheck.hint}</Hint>
            </div>
            <p className="text-sm leading-6 text-muted">
              {t.postRead.intentionCheck.youTried}{" "}
              <span className="font-semibold text-secondary">
                {intentionCheckLabel(intentionCheck.intention, t)}
              </span>
            </p>
            <div className="mt-3 flex flex-wrap items-start gap-3">
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${didItBadgeClass(intentionCheck.didIt)}`}
              >
                {didItMark(intentionCheck.didIt)} {t.postRead.intentionCheck.didIt[intentionCheck.didIt]}
              </span>
              <p className="min-w-0 flex-1 text-base leading-7 break-words text-secondary">
                {intentionCheck.note}
              </p>
            </div>
          </section>
        ) : null}

        <section>
          <SectionLabel label={t.postRead.thePattern} hint={t.postRead.hints.pattern} hintLabel={t.common.hintLabel} />
          <h2 className="break-words font-serif text-3xl leading-tight font-semibold text-ink sm:text-4xl">
            {postRead.claim}
          </h2>

          <p className="mt-6 text-lg leading-8 break-words text-secondary">{selectedBody}</p>

          <div className="mt-7 rounded-lg border border-line bg-sunken/60 p-4">
            <div className="mb-1 flex items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
                {t.postRead.dial.label}
              </p>
              <Hint label={t.common.hintLabel}>{t.postRead.dial.hint}</Hint>
            </div>
            <p className="mb-3 text-sm leading-6 text-muted">{t.postRead.dial.caption}</p>
            <div
              className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-base p-1"
              role="group"
              aria-label={t.postRead.dial.label}
            >
              {HONESTY_LEVELS.map((option) => (
                <button
                  aria-label={dialAria(option, t)}
                  aria-pressed={level === option}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition duration-150 ease-rm ${
                    level === option
                      ? "bg-accent text-on-accent shadow-xs"
                      : "text-secondary hover:text-ink"
                  }`}
                  key={option}
                  onClick={() => handleDial(option)}
                  type="button"
                >
                  {dialLabel(option, t)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-9 border-t border-line pt-7">
          <SectionHeading
            label={t.postRead.theEvidence}
            hint={t.postRead.hints.evidence}
            hintLabel={t.common.hintLabel}
          />
          <div className="mt-5 space-y-4">
            {postRead.evidence.map((moment, index) => (
              <figure
                className="overflow-x-auto border-l-2 border-line-strong pl-4"
                key={`${moment.timestamp}-${index}`}
              >
                {moment.timestamp ? (
                  <figcaption className="mb-2 inline-flex rounded-md bg-sunken px-2 py-1 font-mono text-xs text-muted">
                    {moment.timestamp}
                  </figcaption>
                ) : null}
                <blockquote className="whitespace-pre-wrap text-base leading-7 break-words text-secondary">
                  {moment.quote}
                </blockquote>
              </figure>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-lg bg-accent-soft p-5">
          <SectionLabel label={t.postRead.oneThing} hint={t.postRead.hints.oneThing} hintLabel={t.common.hintLabel} />
          <p className="text-lg leading-8 font-medium break-words text-ink">{postRead.oneThing}</p>
        </section>

        <details className="group mt-8 border-t border-line pt-6" open={showFlinch}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-secondary transition-colors duration-150 ease-rm hover:text-ink [&::-webkit-details-marker]:hidden">
            <span className="flex flex-col gap-0.5">
              <span>{t.postRead.rateThisRead}</span>
              <span className="text-xs font-normal text-muted">{t.postRead.rateThisReadHint}</span>
            </span>
            <span
              className="shrink-0 text-muted transition-transform duration-150 ease-rm group-open:rotate-180"
              aria-hidden="true"
            >
              ⌄
            </span>
          </summary>

          <div className="mt-5">
          <div className="mb-3 flex items-center gap-2">
            <p className="text-sm font-semibold text-secondary">{t.postRead.truthCheck}</p>
            <Hint label={t.common.hintLabel}>{t.postRead.hints.truthCheck}</Hint>
          </div>
          <div className="flex flex-wrap gap-2">
            {truthOptions.map((option) => (
              <button
                aria-pressed={meeting.truthCheck === option}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition duration-150 ease-rm ${
                  meeting.truthCheck === option
                    ? "border-accent bg-accent text-on-accent shadow-xs"
                    : "border-line bg-base text-secondary hover:border-line-strong hover:text-ink"
                }`}
                key={option}
                onClick={() => handleTruthCheck(option)}
                type="button"
              >
                {truthLabel(option, t)}
              </button>
            ))}
          </div>

          {showFlinch ? (
            <div className="mt-5 rounded-lg border border-line bg-sunken p-4">
              <p className="text-sm font-semibold text-ink">{t.postRead.flinch.prompt}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{t.postRead.flinch.note}</p>
              <textarea
                className="mt-3 w-full resize-y rounded-lg border border-line bg-base px-3 py-2 text-sm leading-6 text-ink placeholder:text-muted focus:border-line-strong focus:outline-none"
                onBlur={() => setFlinchResponse(meeting.id, flinchText.trim())}
                onChange={(event) => setFlinchText(event.target.value)}
                placeholder={t.postRead.flinch.placeholder}
                rows={3}
                value={flinchText}
              />
              <div className="mt-2 flex items-center gap-3">
                <button
                  className="rounded-lg border border-line bg-base px-3 py-1.5 text-sm font-medium text-secondary transition duration-150 ease-rm hover:border-line-strong hover:text-ink"
                  onClick={() => setFlinchResponse(meeting.id, flinchText.trim())}
                  type="button"
                >
                  {t.postRead.flinch.save}
                </button>
                {meeting.flinchResponse ? (
                  <span className="text-xs text-muted">{t.postRead.flinch.saved}</span>
                ) : null}
              </div>
            </div>
          ) : null}
          </div>
        </details>

        <section className="mt-8 border-t border-line pt-7">
          <p className="mb-3 text-sm font-semibold text-secondary">
            {t.postRead.nextIntentionTitle}
          </p>
          {/* The tailored "Try this next time" above is the default commitment. Show the focus
              that will be carried forward, and tuck the full chip list under an optional override
              so there aren't two competing next-steps. When nothing can be inferred, prompt the
              user to pick rather than rendering a dangling label. */}
          {selectedIntention ? (
            <p className="text-sm leading-6 text-secondary">
              {t.postRead.nextIntentionLead}{" "}
              <span className="font-semibold text-accent-ink">
                {intentionCheckLabel(selectedIntention, t)}
              </span>
            </p>
          ) : (
            <p className="text-sm leading-6 text-secondary">{t.postRead.nextIntentionPrompt}</p>
          )}
          {meeting.primedIntention ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-accent-ink">
              <span aria-hidden="true">✓</span>
              {t.postRead.intentionPicked}
            </p>
          ) : null}

          <details className="group mt-4">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-secondary transition-colors duration-150 ease-rm hover:text-ink [&::-webkit-details-marker]:hidden">
              <span
                className="text-muted transition-transform duration-150 ease-rm group-open:rotate-180"
                aria-hidden="true"
              >
                ⌄
              </span>
              {t.postRead.overrideIntention}
            </summary>
            <div className="mt-4 flex flex-wrap gap-2">
              {INTENTIONS.map((intention) => (
                <button
                  aria-pressed={selectedIntention === intention}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition duration-150 ease-rm ${
                    selectedIntention === intention
                      ? "border-accent bg-accent-soft text-accent-ink"
                      : "border-line bg-base text-secondary hover:border-line-strong hover:text-ink"
                  }`}
                  key={intention}
                  onClick={() => handlePickIntention(intention)}
                  type="button"
                >
                  {t.intentions[intention]}
                </button>
              ))}
            </div>
          </details>
        </section>
      </div>
    </article>
  );
}

function SectionLabel({ label, hint, hintLabel }: { label: string; hint: string; hintLabel: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <p className="text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">{label}</p>
      <Hint label={hintLabel}>{hint}</Hint>
    </div>
  );
}

function SectionHeading({ label, hint, hintLabel }: { label: string; hint: string; hintLabel: string }) {
  return (
    <div className="flex items-center gap-2">
      <h3 className="font-serif text-2xl font-semibold text-ink">{label}</h3>
      <Hint label={hintLabel}>{hint}</Hint>
    </div>
  );
}

function dialLabel(level: HonestyLevel, t: ReturnType<typeof useLanguage>["t"]): string {
  return t.postRead.dial[level];
}

function dialAria(level: HonestyLevel, t: ReturnType<typeof useLanguage>["t"]): string {
  if (level === "gentle") {
    return t.postRead.dial.gentleAria;
  }

  if (level === "unflinching") {
    return t.postRead.dial.unflinchingAria;
  }

  return t.postRead.dial.honestAria;
}

function truthLabel(value: TruthCheck, t: ReturnType<typeof useLanguage>["t"]): string {
  if (value === "true") {
    return t.postRead.feltTrue;
  }

  if (value === "partly") {
    return t.postRead.partlyTrue;
  }

  return t.postRead.off;
}

function confidenceLabel(confidence: "low" | "medium" | "high", t: ReturnType<typeof useLanguage>["t"]) {
  return t.postRead.confidence[confidence];
}

function intentionCheckLabel(intention: string, t: ReturnType<typeof useLanguage>["t"]): string {
  if (intention in t.intentions) {
    return t.intentions[intention as keyof typeof t.intentions];
  }

  return intention;
}

function didItMark(didIt: "yes" | "partly" | "no"): string {
  if (didIt === "yes") {
    return "✓";
  }

  if (didIt === "partly") {
    return "～";
  }

  return "·";
}

function didItBadgeClass(didIt: "yes" | "partly" | "no"): string {
  if (didIt === "yes") {
    return "bg-supported-soft text-supported";
  }

  if (didIt === "partly") {
    return "bg-accent-soft text-accent-ink";
  }

  return "bg-sunken text-secondary";
}

function inferIntention(oneThing: string): IntentionKey | undefined {
  const normalized = oneThing.toLowerCase();

  if (normalized.includes("ask") || normalized.includes("묻")) {
    return "ask_before_asserting";
  }

  if (normalized.includes("wait") || normalized.includes("space") || normalized.includes("기다")) {
    return "leave_space_after_i_speak";
  }

  if (normalized.includes("trade-off") || normalized.includes("tradeoff") || normalized.includes("트레이드오프")) {
    return "name_the_tradeoff";
  }

  if (normalized.includes("quiet") || normalized.includes("조용")) {
    return "invite_one_quieter_person";
  }

  if (normalized.includes("short") || normalized.includes("짧")) {
    return "make_my_point_shorter";
  }

  if (normalized.includes("decision") || normalized.includes("결정")) {
    return "clarify_the_decision";
  }

  return undefined;
}
