"use client";

import { useMemo, useRef, useState } from "react";
import { useMeetingMirror, type RealityCheckOutcome } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  buildCurrentContinuityRecord,
  buildTeamBlindSpotMap,
  evaluateLiveMinutesRewrite,
} from "@/lib/continuity";
import { resolveEffectivePresetId } from "@/lib/ledger";
import { OutcomeIcon } from "./DotMap";
import { MaskedTextArea, useSpeakerMask } from "./SummaryDocument";
import { CheckIcon } from "./icons";
import { Button, Fold, Segmented, Tabs, tabPanelProps } from "./primitives";

/*
 * Next week, checked against this week (general mode only). Optional, so it
 * stays folded until there is something in it.
 *   check  a day later, mark how each open item actually went
 *   diff   bring in the next meeting and see which lines held
 *   map    team-level patterns that keep coming back (no names, no scores)
 * Three outcomes, each with its own icon and colour: held, left out again,
 * became a problem. Lines the next meeting never settled are counted apart, in
 * neutral.
 */

type ContTab = "check" | "diff" | "map";
type Outcome = Exclude<RealityCheckOutcome, "unset">;

const MAX_ROWS = 6;
const TAB_BASE = "cont";

export function ContinuityPanel() {
  const { t } = useLang();
  const { presetId, parsedTranscript, nextMeetingDrift, realityChecks } = useMeetingMirror();
  const isCustom = resolveEffectivePresetId(presetId, parsedTranscript) === "custom";
  // Decided once: clearing a result must not shut the fold on the reader.
  const [startOpen] = useState(
    () => Boolean(nextMeetingDrift) || Object.values(realityChecks).some((v) => v && v !== "unset"),
  );
  // Built-in examples open on the Week-2 comparison so the sample next meeting is one click away.
  const [tab, setTab] = useState<ContTab>(() => (isCustom ? "check" : "diff"));

  return (
    <Fold className="mm-cont" title={t("cont.title")} meta={t("cont.optional")} defaultOpen={startOpen}>
      <div className="mm-cont-core">
        <p className="mm-prose mm-cont-lead">{t("cont.sub")}</p>
        <div className="mm-cont-tabs">
          <Tabs<ContTab>
            idBase={TAB_BASE}
            label={t("cont.tabsAria")}
            value={tab}
            onChange={setTab}
            size="md"
            options={
              isCustom
                ? [
                    { value: "check", label: t("cont.tabCheck") },
                    { value: "diff", label: t("cont.tabDiff") },
                    { value: "map", label: t("cont.tabMap") },
                  ]
                : [
                    { value: "diff", label: t("cont.tabDiff") },
                    { value: "check", label: t("cont.tabCheck") },
                    { value: "map", label: t("cont.tabMap") },
                  ]
            }
          />
        </div>
        <div {...tabPanelProps(TAB_BASE, tab)} className="mm-cont-panel">
          {tab === "check" ? <CheckTab /> : tab === "diff" ? <DiffTab /> : <MapTab />}
        </div>
      </div>
    </Fold>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 1: next-day check                                                */
/* ------------------------------------------------------------------ */

function useConditionRows() {
  const { lang } = useLang();
  const { decisionLedger, selectedCounterfactuals, customMinutesRewrites, presetId } = useMeetingMirror();
  return useMemo(() => {
    const out: { id: string; order: number; label: string; repaired: boolean }[] = [];
    for (const row of decisionLedger) {
      const draft = customMinutesRewrites[row.id];
      const redline = draft?.trim() ? evaluateLiveMinutesRewrite({ presetId, row, draftText: draft, lang }) : null;
      for (const cond of row.openConditions) {
        const byRewrite = Boolean(redline?.checks.some((ck) => ck.conditionId === cond.id && ck.satisfied));
        out.push({
          id: cond.id,
          order: row.order,
          label: cond.label,
          repaired: Boolean(selectedCounterfactuals[cond.id]) || byRewrite,
        });
      }
    }
    return out;
  }, [decisionLedger, selectedCounterfactuals, customMinutesRewrites, presetId, lang]);
}

function CheckTab() {
  const { t } = useLang();
  const { realityChecks, setRealityCheck, saveCurrentMeetingToSessionHistory } = useMeetingMirror();
  const { mask } = useSpeakerMask();
  const rows = useConditionRows();
  const shown = rows.slice(0, MAX_ROWS);
  const checked = shown.filter((r) => realityChecks[r.id] && realityChecks[r.id] !== "unset").length;
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const outcomes: { value: Outcome; label: string }[] = [
    { value: "prevented", label: t("check.prevented") },
    { value: "split-happened", label: t("check.split") },
    { value: "pending", label: t("check.pending") },
  ];

  function save() {
    saveCurrentMeetingToSessionHistory();
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="mm-cont-stack">
      <div className="mm-cont-bar">
        <p className="mm-help">{t("check.help")}</p>
        <div className="mm-cont-bar-right">
          {shown.length > 0 ? (
            <span className="mm-cont-count">{t("check.count", { n: checked, total: shown.length })}</span>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={save}
            leading={saved ? <CheckIcon className="h-3.5 w-3.5" /> : undefined}
          >
            {saved ? t("check.saved") : t("check.save")}
          </Button>
        </div>
      </div>

      {shown.length > 0 ? (
        <ul className="mm-cont-rows">
          {shown.map((r) => {
            const current = realityChecks[r.id];
            const labelId = `reality-${r.id}`;
            return (
              <li key={r.id} className="mm-cont-row">
                <span className="mm-cont-num">{String(r.order).padStart(2, "0")}</span>
                <span className="mm-cont-row-main">
                  <span id={labelId} className="mm-cont-row-label">
                    {mask(r.label)}
                  </span>
                  <span className="mm-cont-tag" data-tone={r.repaired ? "added" : undefined}>
                    {r.repaired ? t("check.repaired") : t("check.unrepaired")}
                  </span>
                </span>
                <OutcomeToggle
                  labelledBy={labelId}
                  value={current && current !== "unset" ? current : null}
                  options={outcomes}
                  onChange={(v) => setRealityCheck(r.id, v === current ? "unset" : v)}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mm-cont-empty">{t("check.empty")}</p>
      )}
      {rows.length > MAX_ROWS ? (
        <p className="mm-help">{t("check.more", { n: rows.length - MAX_ROWS })}</p>
      ) : null}
      <p className="mm-cont-privacy">{t("check.privacy")}</p>
    </div>
  );
}

function OutcomeToggle({
  value,
  options,
  onChange,
  labelledBy,
}: {
  value: Outcome | null;
  options: { value: Outcome; label: string }[];
  onChange: (v: Outcome) => void;
  labelledBy: string;
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="mm-outcome">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          data-value={o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 2: next-meeting diff                                             */
/* ------------------------------------------------------------------ */

function DiffTab() {
  const { t } = useLang();
  const {
    nextMeetingDraft,
    setNextMeetingDraft,
    nextMeetingIsDemo,
    nextMeetingDrift,
    loadWeek2Demo,
    runNextMeetingDrift,
    clearNextMeetingDrift,
    presetId,
    parsedTranscript,
  } = useMeetingMirror();
  const { mask } = useSpeakerMask();
  // The Week-2 demo only continues the built-in sample meetings; custom uploads paste their own follow-up.
  const isCustom = useMemo(
    () => resolveEffectivePresetId(presetId, parsedTranscript) === "custom",
    [presetId, parsedTranscript],
  );
  const [pasteOpen, setPasteOpen] = useState(
    isCustom || (Boolean(nextMeetingDraft.trim()) && !nextMeetingIsDemo),
  );
  const active = Boolean(nextMeetingDrift) || Boolean(nextMeetingDraft.trim());

  return (
    <div className="mm-cont-stack">
      <div className="mm-cont-bar">
        <p className="mm-help">{t("diff.help")}</p>
        <div className="mm-cont-bar-right">
          {!isCustom ? (
            <Button variant="secondary" size="sm" onClick={loadWeek2Demo}>
              {t("diff.demo")}
            </Button>
          ) : null}
          <button
            type="button"
            className="mm-textlink text-[0.9375rem]"
            aria-expanded={pasteOpen}
            aria-controls="next-meeting-paste"
            onClick={() => setPasteOpen((v) => !v)}
          >
            {t("diff.paste")}
          </button>
        </div>
      </div>

      {pasteOpen ? (
        <div id="next-meeting-paste" className="mm-cont-paste">
          <label htmlFor="next-meeting-field" className="sr-only">
            {t("diff.paste")}
          </label>
          <MaskedTextArea
            mask={mask}
            id="next-meeting-field"
            rows={5}
            value={nextMeetingDraft}
            onChange={(e) => setNextMeetingDraft(e.target.value)}
            placeholder={t("diff.ph")}
            className="mm-field resize-y"
          />
          <div className="mm-cont-paste-actions">
            <Button
              variant="secondary"
              size="sm"
              disabled={!nextMeetingDraft.trim()}
              onClick={() => runNextMeetingDrift()}
            >
              {t("diff.run")}
            </Button>
            {active ? (
              <Button
                variant="quiet"
                size="sm"
                onClick={clearNextMeetingDrift}
              >
                {t("diff.clear")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {nextMeetingDrift ? (
        <div className="mm-drift" aria-live="polite">
          <div className="mm-drift-title">
            <span className="mm-t-xs">{mask(nextMeetingDrift.week2Title)}</span>
            {nextMeetingIsDemo ? <span className="mm-cont-tag">{t("diff.demoTag")}</span> : null}
            {!pasteOpen ? (
              <button type="button" className="mm-textlink text-[0.9375rem]" onClick={clearNextMeetingDrift}>
                {t("diff.clear")}
              </button>
            ) : null}
          </div>
          <dl className="mm-drift-sum">
            {(
              [
                ["held", t("diff.held"), nextMeetingDrift.heldCount],
                ["slipped", t("diff.slipped"), nextMeetingDrift.slippedCount],
                ["recurred", t("diff.recurred"), nextMeetingDrift.recurredCount],
                ["unobserved", t("diff.unobserved"), nextMeetingDrift.unobservedCount],
              ] as const
            ).map(([status, label, n]) => (
              <div key={status} className="mm-drift-cell" data-status={status}>
                <dt>
                  <OutcomeIcon status={status} />
                  {label}
                </dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <p className="mm-drift-line">{mask(nextMeetingDrift.summaryLine)}</p>
          <ul className="mm-drift-items">
            {nextMeetingDrift.items.map((it) => (
              <li key={it.id} className="mm-drift-item" data-status={it.status}>
                <OutcomeIcon status={it.status} />
                <div className="min-w-0">
                  <p className="mm-drift-item-head">
                    <span className="mm-cont-num">{String(it.rowOrder).padStart(2, "0")}</span>
                    <span className="mm-drift-item-label">{mask(it.conditionLabel)}</span>
                    <span className="sr-only">· {it.statusLabel}</span>
                    <span className="mm-cont-tag" data-tone={it.wasRepairedInWeek1 ? "added" : undefined}>
                      {it.wasRepairedInWeek1 ? t("diff.wk1Fixed") : t("diff.wk1Open")}
                    </span>
                  </p>
                  <p className="mm-drift-expl">{mask(it.explanation)}</p>
                  {it.evidenceQuote ? (
                    <p className="mm-drift-quote">
                      <span className="mm-num">{it.evidenceQuote.timestamp}</span>
                      <span className="font-bold text-ink">{mask(it.evidenceQuote.speaker)}</span>
                      <span className="min-w-0">&ldquo;{mask(it.evidenceQuote.excerpt)}&rdquo;</span>
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mm-cont-empty">{t("diff.empty")}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 3: recurring blind spots                                         */
/* ------------------------------------------------------------------ */

function MapTab() {
  const { t, lang } = useLang();
  const {
    sessionHistory,
    clearSessionHistory,
    showSampleTeamHistory,
    setShowSampleTeamHistory,
    decisionLedger,
    parsedTranscript,
    selectedCounterfactuals,
    customMinutesRewrites,
    realityChecks,
    nextMeetingDrift,
    presetId,
    meetingBrief,
    transcriptHash,
  } = useMeetingMirror();
  const { mask } = useSpeakerMask();
  const n = sessionHistory.length;
  const useSample = showSampleTeamHistory || n < 2;

  const currentSummary = useMemo(
    () =>
      decisionLedger.length > 0
        ? buildCurrentContinuityRecord({
            id: `${presetId}:${transcriptHash}`,
            presetId,
            title: meetingBrief.title,
            rows: decisionLedger,
            turns: parsedTranscript.turns,
            selectedCounterfactuals,
            customMinutesRewrites,
            realityChecks,
            nextMeetingDrift,
            lang,
          })
        : null,
    [
      presetId,
      transcriptHash,
      meetingBrief.title,
      decisionLedger,
      parsedTranscript.turns,
      selectedCounterfactuals,
      customMinutesRewrites,
      realityChecks,
      nextMeetingDrift,
      lang,
    ],
  );

  // Only refresh the current meeting's live numbers once it has been saved, so counts never disagree.
  const savedCurrent =
    currentSummary && sessionHistory.some((r) => r.id === currentSummary.id) ? currentSummary : null;
  const map = useMemo(
    () =>
      buildTeamBlindSpotMap({
        sessionRecords: sessionHistory,
        currentSummary: savedCurrent,
        useSampleSeries: useSample,
        lang,
      }),
    [sessionHistory, savedCurrent, useSample, lang],
  );
  const ci = map.causalImpact;

  return (
    <div className="mm-cont-stack">
      <div className="mm-cont-bar">
        <Segmented<"sample" | "session">
          size="sm"
          label={t("cont.tabMap")}
          value={useSample ? "sample" : "session"}
          onChange={(v) => setShowSampleTeamHistory(v === "sample")}
          options={[
            { value: "sample", label: t("map.sample") },
            { value: "session", label: t("map.session", { n }), disabled: n < 2 },
          ]}
        />
        {n > 0 ? (
          <Button
            variant="quiet"
            size="sm"
            onClick={clearSessionHistory}
          >
            {t("map.reset")}
          </Button>
        ) : null}
      </div>
      {n < 2 ? <p className="mm-help">{t("map.needMore")}</p> : null}

      <div className="mm-impact">
        <div className="mm-impact-cells">
          <div className="mm-impact-cell" data-status="held">
            <p className="mm-impact-label">{t("map.repairedLabel")}</p>
            <p className="mm-impact-num">
              {ci.repairedHeldOrPrevented}
              <span>/{ci.repairedTracked}</span>
            </p>
            <p className="mm-impact-note">{t("map.repairedNote")}</p>
          </div>
          <div className="mm-impact-cell" data-status="recurred">
            <p className="mm-impact-label">{t("map.unrepairedLabel")}</p>
            <p className="mm-impact-num">
              {ci.unrepairedSplitOrRecurred}
              <span>/{ci.unrepairedTracked}</span>
            </p>
            <p className="mm-impact-note">{t("map.unrepairedNote")}</p>
          </div>
        </div>
        <p className="mm-impact-head">{mask(ci.headline)}</p>
        <p className="mm-help">{mask(ci.detail)}</p>
      </div>

      <div>
        <h3 className="mm-cont-subh">{t("map.patternsTitle")}</h3>
        <ol className="mm-patterns">
          {map.patterns.map((p) => (
            <li key={p.id} className="mm-pattern">
              <div className="mm-pattern-head">
                <span className="mm-pattern-title">{mask(p.label)}</span>
                <span className="mm-pattern-freq">{p.frequencyLabel}</span>
              </div>
              <span
                className="mm-pattern-bar"
                data-high={p.ratio >= 0.67 ? "true" : undefined}
                style={{ ["--r" as string]: Math.max(0, Math.min(1, p.ratio)) }}
                aria-hidden="true"
              />
              <p className="mm-pattern-detail">{mask(p.detail)}</p>
              <p className="mm-pattern-tip">
                <span className="mm-pattern-tip-label">{t("map.habit")}</span>
                {p.actionTip}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <p className="mm-cont-privacy">
        {map.meetingTitles.length > 0 ? `${t("map.meetings", { titles: mask(map.meetingTitles.join(", ")) })}. ` : ""}
        {t("map.note")}
      </p>
    </div>
  );
}
