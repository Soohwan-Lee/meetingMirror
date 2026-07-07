"use client";

import { useMemo } from "react";
import { Hint } from "@/components/Hint";
import { useMeetingStore } from "@/context/MeetingStore";
import { useLanguage } from "@/i18n/LanguageProvider";
import { INTENTIONS, type IntentionKey, type MeetingRecord, type TruthCheck } from "@/lib/runningmirror";

type PostReadCardProps = {
  meeting: MeetingRecord;
};

const truthOptions = ["true", "partly", "off"] as const satisfies readonly TruthCheck[];

export function PostReadCard({ meeting }: PostReadCardProps) {
  const { setPrimedIntention, setTruthCheck } = useMeetingStore();
  const { t } = useLanguage();
  const postRead = meeting.postRead;
  const inferredIntention = useMemo(
    () => (postRead ? inferIntention(postRead.oneThing) : undefined),
    [postRead],
  );

  if (!postRead) {
    return null;
  }

  const selectedIntention = meeting.primedIntention || inferredIntention;

  return (
    <article className="animate-rise rounded-lg border border-line bg-raised px-5 py-6 shadow-md sm:px-8 sm:py-8">
      <div className="mx-auto max-w-prose">
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
          <span>{confidenceLabel(postRead.confidence, t)}</span>
          {postRead.usedMock ? (
            <span className="rounded-full bg-sunken px-2.5 py-1 text-muted">{t.common.mockNotice}</span>
          ) : null}
        </div>

        <section>
          <SectionLabel label={t.postRead.thePattern} hint={t.postRead.hints.pattern} hintLabel={t.common.hintLabel} />
          <h2 className="break-words font-serif text-3xl leading-tight font-semibold text-ink sm:text-4xl">
            {postRead.pattern}
          </h2>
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

        <section className="mt-9 border-t border-line pt-7">
          <SectionHeading
            label={t.postRead.theTradeoff}
            hint={t.postRead.hints.tradeoff}
            hintLabel={t.common.hintLabel}
          />
          <TradeoffText tradeoff={postRead.tradeoff} />
        </section>

        <section className="mt-8 rounded-lg bg-accent-soft p-5">
          <SectionLabel label={t.postRead.oneThing} hint={t.postRead.hints.oneThing} hintLabel={t.common.hintLabel} />
          <p className="text-lg leading-8 font-medium break-words text-ink">{postRead.oneThing}</p>
        </section>

        <section className="mt-8 border-t border-line pt-7">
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
                onClick={() => setTruthCheck(meeting.id, option)}
                type="button"
              >
                {truthLabel(option, t)}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8 border-t border-line pt-7">
          <p className="mb-3 text-sm font-semibold text-secondary">
            {t.postRead.nextIntentionTitle}
          </p>
          <div className="flex flex-wrap gap-2">
            {INTENTIONS.map((intention) => (
              <button
                aria-pressed={selectedIntention === intention}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition duration-150 ease-rm ${
                  selectedIntention === intention
                    ? "border-accent bg-accent-soft text-accent-ink"
                    : "border-line bg-base text-secondary hover:border-line-strong hover:text-ink"
                }`}
                key={intention}
                onClick={() => setPrimedIntention(meeting.id, intention)}
                type="button"
              >
                {t.intentions[intention]}
              </button>
            ))}
          </div>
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

function TradeoffText({ tradeoff }: { tradeoff: string }) {
  const split = splitTradeoff(tradeoff);

  if (!split) {
    return <p className="mt-4 text-lg leading-8 break-words text-secondary">{tradeoff}</p>;
  }

  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
      <p className="rounded-lg bg-supported-soft p-4 text-base leading-7 break-words text-secondary">
        {split.helps}
      </p>
      <div className="hidden h-full w-px bg-line sm:block" aria-hidden="true" />
      <p className="rounded-lg bg-tension-soft p-4 text-base leading-7 break-words text-secondary">
        {split.costs}
      </p>
    </div>
  );
}

function splitTradeoff(tradeoff: string): { helps: string; costs: string } | undefined {
  const separators = [" but ", "하지만", " 다만 ", " 그러나 "];

  for (const separator of separators) {
    const index = tradeoff.indexOf(separator);

    if (index > 0) {
      return {
        helps: tradeoff.slice(0, index).trim(),
        costs: tradeoff.slice(index + separator.length).trim(),
      };
    }
  }

  return undefined;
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
