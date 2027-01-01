"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { extractQuoteTriggerPhrase, getRowProofQuotes, getTopicConditionalProbe } from "@/lib/ledger";
import { ChevronDownIcon } from "./icons";
import { ExecutionProbe } from "./ExecutionProbe";
import { LiveChecks, useRewriteDraft } from "./RewriteDraft";
import { chipText } from "./marks";
import type { NoteLine } from "./NotesWorkspace";
import { Button, Tabs, tabPanelProps } from "./primitives";
import { conditionViews, maskProbe, quoteText, useSpeakerMask } from "./SummaryDocument";

/*
 * One line under review, top to bottom:
 *   1. The two ways it can be read, alike, with no names and no clock times.
 *   2. Ask about it (the line stays as it is) or reword it (marked as a draft).
 *   3. What was said, and the optional team recheck, both folded.
 */

function markPhrase(text: string, phrase: string | null): ReactNode {
  const at = phrase ? text.indexOf(phrase) : -1;
  if (!phrase || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="mm-drawer-mark">{phrase}</mark>
      {text.slice(at + phrase.length)}
    </>
  );
}

export function LineReview({
  line,
  point,
  onPoint,
}: {
  line: NoteLine;
  /** Which open point is shown. Held by the drawer, whose badge names the same one. */
  point: number;
  onPoint: (index: number) => void;
}) {
  const { t, lang } = useLang();
  const {
    presetId,
    parsedTranscript,
    topics,
    attendeeProfiles,
    probesByRow,
    selectedCounterfactuals,
    attachedQuestions,
    setAttachedQuestion,
    customMinutesRewrites,
    setCustomMinutesRewrite,
    selectCounterfactual,
    setDecisionResolution,
    isNotesOnlySession,
  } = useMeetingMirror();
  const { mask, namesLocked } = useSpeakerMask();
  const { row, collision, state, rewrite, live, reviewable } = line;
  const closed = row.resolution.status === "resolved";
  const picked = (line.evaluation?.activePatches.length ?? 0) > 0;

  // A line can leave more than one thing open. One is shown at a time.
  const cond = row.openConditions[point] ?? row.openConditions[0];
  const reading = cond?.twoWayReading ?? row.twoWayReading;
  const askFor = (i: number) => mask(row.openConditions[i]?.defaultCheckQuestion ?? row.defaultCheckQuestion ?? "");

  const attached = attachedQuestions[row.id]?.trim() ?? "";
  const [ask, setAsk] = useState(() => mask(attached) || askFor(point));
  const [editingAsk, setEditingAsk] = useState(false);
  const [tab, setTab] = useState<"ask" | "edit">(rewrite || picked ? "edit" : "ask");
  const visibleAsk = editingAsk ? ask : mask(ask);
  const sameAsAttached = attached !== "" && mask(ask).trim() === mask(attached);

  const { text, push } = useRewriteDraft({
    rewrite: customMinutesRewrites[row.id] ? mask(customMinutesRewrites[row.id]) : null,
    original: mask(row.recordedAs || row.topicTitle),
    onRewrite: (next) => setCustomMinutesRewrite(row.id, next),
  });

  const suggestions = collision
    ? conditionViews(row, collision, rewrite ? {} : selectedCounterfactuals).flatMap((v) =>
        v.options.map((opt) => ({ condId: v.cond.id, opt, on: v.selected?.id === opt.id })),
      )
    : [];

  const quotes = useMemo(
    () =>
      isNotesOnlySession || !collision
        ? []
        : getRowProofQuotes({
            row,
            collision,
            turns: parsedTranscript.turns,
            topics,
            attendeeProfiles,
            protectSpeakerNames: namesLocked,
            lang,
          })
            .items.filter((q) => q.timestamp)
            .sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    [isNotesOnlySession, collision, row, parsedTranscript.turns, topics, attendeeProfiles, namesLocked, lang],
  );
  const times = [...new Set(quotes.map((q) => q.timestamp))].join(", ");
  const hints = row.openConditions.map((c) => c.label).join(" ");

  const [probeOpen, setProbeOpen] = useState(false);
  const probe = useMemo(
    () => maskProbe(probesByRow[row.id] ?? getTopicConditionalProbe({ presetId, row, lang }), mask),
    [probesByRow, presetId, row, lang, mask],
  );

  function showCondition(i: number) {
    // A question the reader has typed over is theirs; only an untouched one follows the switch.
    if (!attached && ask.trim() === askFor(point).trim()) setAsk(askFor(i));
    onPoint(i);
  }

  return (
    <div className="mm-drawer-body">
      {reading ? (
        <section className="mm-drawer-sec">
          <h3 className="mm-drawer-h">{t("doc.readings")}</h3>
          <ul className="mm-drawer-readings">
            <li className="mm-drawer-reading">{mask(reading.readingA)}</li>
            <li className="mm-drawer-reading">{mask(reading.readingB)}</li>
          </ul>
          {row.openConditions.length > 1 ? (
            <button
              type="button"
              className="mm-textlink mm-drawer-more"
              onClick={() => showCondition((point + 1) % row.openConditions.length)}
            >
              {t("doc.otherPoint", { n: point + 1, total: row.openConditions.length })}
            </button>
          ) : null}
        </section>
      ) : (
        <p className="mm-drawer-sec mm-doc-empty">{t("gap.lineFine")}</p>
      )}

      <section className="mm-drawer-sec">
        <Tabs<"ask" | "edit">
          label={t("doc.waysAria")}
          idBase="line-way"
          value={tab}
          onChange={setTab}
          options={[
            { value: "ask", label: t("doc.tabAsk") },
            { value: "edit", label: t("doc.tabEdit") },
          ]}
        />
        {tab === "ask" ? (
          <div {...tabPanelProps("line-way", "ask")} className="mm-drawer-way">
            <textarea
              rows={3}
              value={visibleAsk}
              onFocus={() => setEditingAsk(true)}
              onBlur={() => {
                setEditingAsk(false);
                if (namesLocked) setAsk((cur) => mask(cur));
              }}
              onChange={(e) => setAsk(e.target.value)}
              aria-label={t("doc.askLabel")}
              className="mm-field"
            />
            {rewrite || picked ? <p className="mm-drawer-note">{t("doc.askReplaces")}</p> : null}
            {sameAsAttached ? (
              <Button variant="secondary" size="sm" onClick={() => setAttachedQuestion(row.id, null)}>
                {t("doc.detach")}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={!ask.trim()}
                onClick={() => {
                  const next = namesLocked ? mask(ask) : ask;
                  if (namesLocked) setAsk(next);
                  setEditingAsk(false);
                  setAttachedQuestion(row.id, next);
                }}
              >
                {t(attached ? "doc.reattach" : "doc.attach")}
              </Button>
            )}
          </div>
        ) : (
          <div {...tabPanelProps("line-way", "edit")} className="mm-drawer-way">
            {suggestions.length > 0 ? (
              <div className="mm-drawer-choices" role="group" aria-label={t("doc.suggestionsAria")}>
                {suggestions.map(({ condId, opt, on }) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="mm-drawer-choice"
                    aria-pressed={on}
                    onClick={() => selectCounterfactual(condId, on ? null : opt.id)}
                  >
                    <span className="mm-proposal-tag">{t("doc.suggestion")}</span>
                    {mask(chipText(opt.chipLabel))}
                  </button>
                ))}
              </div>
            ) : null}
            <textarea
              rows={3}
              value={text}
              onChange={(e) => push(e.target.value)}
              aria-label={t("edit.label")}
              className="mm-field"
            />
            {rewrite ? (
              <>
                <p className="mm-drawer-draft">
                  <span className="mm-doc-tag">{t("doc.draftTag")}</span>
                  <button type="button" className="mm-textlink" onClick={() => setCustomMinutesRewrite(row.id, null)}>
                    {t("edit.reset")}
                  </button>
                </p>
                {live ? <LiveChecks liveEval={live} /> : null}
              </>
            ) : attached ? (
              <p className="mm-drawer-note">{t("doc.editReplaces")}</p>
            ) : null}
          </div>
        )}
        {/* A clashing line can be reopened but never skipped. */}
        {reviewable && state !== "verified" && (state !== "conflict" || closed) ? (
          <button
            type="button"
            className="mm-textlink mm-drawer-skip"
            onClick={() => setDecisionResolution(row.id, { status: closed ? "needs-check" : "resolved" })}
          >
            {t(closed ? "doc.reopen" : "doc.skip")}
          </button>
        ) : null}
      </section>

      <section className="mm-drawer-sec mm-drawer-folds">
        {isNotesOnlySession ? (
          <p className="mm-drawer-note">{t("doc.notesOnlyWhy")}</p>
        ) : quotes.length > 0 ? (
          <details className="mm-drawer-evidence">
            <summary>
              {t("doc.evidence", { times })}
              <ChevronDownIcon className="h-4 w-4" />
            </summary>
            {quotes.map((q) => {
              const said = mask(quoteText(q));
              return (
                <p key={`${q.turnId}-${q.role}`} className="mm-drawer-quote">
                  <span className="mm-t-ts">{q.timestamp}</span> {q.speaker ? <strong>{mask(q.speaker)}</strong> : null}
                  <br />“{markPhrase(said, extractQuoteTriggerPhrase(said, hints, lang))}”
                </p>
              );
            })}
          </details>
        ) : null}
        {/* A recheck compares answers about the same meeting, so pasted notes alone have none to offer. */}
        {reviewable && !isNotesOnlySession ? (
          <details className="mm-drawer-evidence" onToggle={(e) => setProbeOpen(e.currentTarget.open)}>
            <summary>
              {t("doc.recheck")}
              <ChevronDownIcon className="h-4 w-4" />
            </summary>
            {probeOpen ? <ExecutionProbe probe={probe} embedded /> : null}
          </details>
        ) : null}
      </section>
    </div>
  );
}
