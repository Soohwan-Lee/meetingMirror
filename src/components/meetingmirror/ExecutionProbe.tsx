"use client";

import { useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  inferRequiredStanceForRow,
  type ConditionalActionStance,
  type TopicConditionalProbe,
  type VerificationStage,
} from "@/lib/ledger";
import { CopyButton, Switch } from "./primitives";
import { writeClipboard } from "./lib";

/*
 * Would everyone do the same thing first?
 *
 * A short scene from tomorrow and four first moves. The answer is kept apart
 * from the transcript: it is what a person intends, not what was said. Once
 * the line is filled in, the same scene is asked again of the revised line,
 * and teammates' answers travel as short codes. Sample answers appear only
 * when asked for, and are always labelled as samples. Marking a line done by
 * hand is shown beside the three stages, never as one of them.
 *
 * Embedded (LineStage, general mode) the card around it already carries the
 * heading, and the three stages shrink to the one the line is at.
 */

type MeterStage = Exclude<VerificationStage, "self-marked">;

const STAGES: MeterStage[] = ["open", "model-aligned", "recheck-verified"];
const STAGE_KEY = {
  open: "intent.stage1",
  "model-aligned": "intent.stage2",
  "recheck-verified": "intent.stage3",
} as const satisfies Record<MeterStage, string>;
const STAGE_TONE = {
  open: "open",
  "model-aligned": "filled",
  "recheck-verified": "done",
} as const satisfies Record<MeterStage, string>;

export function StageMeter({ stage }: { stage: MeterStage }) {
  const { t } = useLang();
  const at = STAGES.indexOf(stage);
  return (
    <ol className="mm-stagemeter" aria-label={t("intent.stageAria")}>
      {STAGES.map((s, i) => (
        <li key={s} data-stage={s} aria-current={i === at ? "step" : undefined} data-done={i < at ? "true" : undefined}>
          <span className="mm-stagemeter-num" aria-hidden="true">
            {i + 1}
          </span>
          {t(STAGE_KEY[s])}
        </li>
      ))}
    </ol>
  );
}

export function ExecutionProbe({
  probe,
  embedded = false,
}: {
  probe: TopicConditionalProbe;
  /** Sits under a heading of its own, so it keeps its title for assistive tech only. */
  embedded?: boolean;
}) {
  const { t, lang } = useLang();
  const {
    presetId,
    isResearchMode,
    studyCondition,
    mediationMode,
    mirrorMode,
    facilitatorUnlocked,
    conditionalProbes,
    setConditionalProbe,
    recheckProbes,
    setRecheckProbe,
    recheckPrereqOwners,
    setRecheckPrereqOwner,
    decisionLedger,
    selectedCounterfactuals,
    customMinutesRewrites,
    recheckPackets,
    validRecheckPackets,
    importRecheckPacketCode,
    exportRecheckPacketCode,
    clearRecheckPackets,
    samplePeerProbesActive,
    setSamplePeerProbesActive,
    rowCompatibilities,
    rowVerificationStates,
    recheckStaleByRow,
    validTeamPackets,
    groupFramingMode,
  } = useMeetingMirror();

  const generalMode = !isResearchMode && studyCondition === null;
  const isProtectedView =
    mediationMode === "mediated" ||
    groupFramingMode === "anon" ||
    ((studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked);
  const verification = rowVerificationStates[probe.rowId];
  const stage: VerificationStage = verification?.stage ?? "open";
  const selfMarked = stage === "self-marked";
  const meterStage: MeterStage =
    stage === "self-marked" ? (verification?.modelAligned ? "model-aligned" : "open") : stage;
  const canRecheck =
    verification?.modelAligned === true &&
    (generalMode || (mirrorMode === "rashomon" && studyCondition !== "C1"));
  const [recheckOpen, setRecheckOpen] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Taking the fix back also takes the recheck away.
  const rechecking = recheckOpen && canRecheck;
  const answers = rechecking ? recheckProbes : conditionalProbes;
  // An answer given to an earlier wording of the line no longer counts.
  const stale = rechecking && Boolean(recheckStaleByRow[probe.rowId]);
  const answer = stale ? null : (answers[probe.rowId] ?? null);
  const compat = rechecking
    ? rowCompatibilities[probe.rowId]?.recheck ?? null
    : rowCompatibilities[probe.rowId]?.initial ?? null;
  const sampled = compat?.source === "sample-simulation";
  const split = compat?.status === "incompatible";
  const canSample = generalMode && !rechecking && presetId !== "custom" && validTeamPackets.length === 0;
  // When the revised line waits on a check, everyone waiting is a standstill unless someone starts it.
  const row = decisionLedger.find((r) => r.id === probe.rowId);
  const asksStarter =
    rechecking &&
    answer === "gate" &&
    row !== undefined &&
    inferRequiredStanceForRow({
      row,
      selectedCounterfactuals,
      customMinutesRewrites: generalMode ? customMinutesRewrites : {},
      presetId,
      lang,
    }) === "gate";
  const groupId = `probe-${probe.rowId}`;
  const Heading = embedded ? "h4" : "h3";

  function pick(stance: ConditionalActionStance) {
    const next = answer === stance ? null : stance;
    if (rechecking) {
      setRecheckProbe(probe.rowId, next);
      // Only someone who checks first can be the one who starts the check.
      if (next !== "gate" && recheckPrereqOwners[probe.rowId]) setRecheckPrereqOwner(probe.rowId, false);
    } else setConditionalProbe(probe.rowId, next);
  }

  async function copyCode() {
    const ok = await writeClipboard(exportRecheckPacketCode());
    setCopied(ok);
    setNotice(ok ? null : t("intent.copyFail"));
    if (ok) window.setTimeout(() => setCopied(false), 1800);
  }

  function addCode() {
    if (!code.trim()) return;
    const result = importRecheckPacketCode(code);
    if (result.ok) {
      setCode("");
      setNotice(
        result.hashMismatch
          ? t("intent.codeOther")
          : result.signatureMismatch
            ? t("intent.codeMismatch")
            : isProtectedView
              ? t("packet.loadedNeutral")
              : t("intent.codeAdded", { name: result.speaker }),
      );
    } else {
      setNotice(
        result.selfDuplicate
          ? t("intent.codeSelf")
          : result.emptyRecheck
            ? t("intent.codeEmpty")
            : t("intent.codeBad"),
      );
    }
  }

  return (
    <section className="mm-probe" aria-labelledby={groupId} data-recheck={rechecking ? "true" : undefined}>
      <div className="mm-probe-head">
        <Heading id={groupId} className={embedded ? "sr-only" : "mm-stage-h"}>
          {rechecking ? t("intent.recheckTitle") : t("intent.title")}
        </Heading>
        <div className="mm-probe-marks">
          {!embedded ? (
            <StageMeter stage={meterStage} />
          ) : selfMarked ? null : (
            <span className="mm-pill" data-tone={STAGE_TONE[meterStage]}>
              <span className="sr-only">{t("intent.stageAria")}: </span>
              {t(STAGE_KEY[meterStage])}
            </span>
          )}
          {selfMarked ? (
            <span className="mm-pill" data-tone="self">
              {t("intent.selfMarked")}
            </span>
          ) : null}
        </div>
      </div>
      <p className="mm-probe-scene">{probe.vignette}</p>
      {stale ? (
        <p className="mm-probe-stale" role="status">
          {t("intent.stale")}
        </p>
      ) : null}

      <div className="mm-probe-options" role="group" aria-labelledby={groupId}>
        {probe.options.map((opt) => {
          const on = answer === opt.stance;
          return (
            <button
              key={opt.stance}
              type="button"
              className="mm-probe-option"
              aria-pressed={on}
              data-split={on && split ? "true" : undefined}
              title={opt.description}
              onClick={() => pick(opt.stance)}
            >
              <span className="mm-probe-radio" aria-hidden="true" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {asksStarter ? (
        <label className="mm-check mm-probe-starter">
          <input
            type="checkbox"
            checked={Boolean(recheckPrereqOwners[probe.rowId])}
            onChange={(e) => setRecheckPrereqOwner(probe.rowId, e.target.checked)}
          />
          <span>{t("intent.starter")}</span>
        </label>
      ) : null}

      <div className="mm-probe-foot">
        <p className="mm-probe-result" data-status={compat?.status} aria-live="polite">
          {compat && (answer || sampled || compat.source === "observed-team") ? (
            <>
              {compat.status === "draft-mismatch" || compat.status === "deadlock-risk" ? (
                <span className="mm-pill" data-tone="filled">
                  {compat.status === "draft-mismatch" ? t("intent.stDraft") : t("intent.stDeadlock")}
                </span>
              ) : null}
              <strong>{compat.headline}</strong> <span>{compat.detail}</span>
            </>
          ) : (
            <span>{t("intent.empty")}</span>
          )}
        </p>
        {canSample ? (
          <span className="mm-probe-sample">
            <span id={`${groupId}-sample`}>{t("intent.sample")}</span>
            <Switch
              checked={samplePeerProbesActive}
              onChange={setSamplePeerProbesActive}
              labelledBy={`${groupId}-sample`}
            />
          </span>
        ) : null}
        {canRecheck ? (
          <button
            type="button"
            className="mm-btn mm-probe-recheck"
            data-variant="secondary"
            data-size="sm"
            aria-expanded={rechecking}
            onClick={() => {
              setNotice(null);
              setRecheckOpen((v) => !v);
            }}
          >
            {rechecking ? t("intent.recheckClose") : t("intent.recheckOpen")}
          </button>
        ) : null}
      </div>

      {rechecking ? (
        <div className="mm-probe-codes">
          <CopyButton
            label={t("intent.copyCode")}
            copiedLabel={t("common.copied")}
            copied={copied}
            disabled={!answer}
            onClick={() => void copyCode()}
          />
          <form
            className="mm-probe-paste"
            onSubmit={(e) => {
              e.preventDefault();
              addCode();
            }}
          >
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t("intent.pastePh")}
              aria-label={t("intent.pasteAria")}
              spellCheck={false}
              autoComplete="off"
              className="mm-field"
            />
            <button type="submit" className="mm-btn" data-variant="secondary" data-size="sm" disabled={!code.trim()}>
              {t("intent.addCode")}
            </button>
          </form>
          <p className="mm-help" aria-live="polite">
            {notice ??
              (validRecheckPackets.length > 0
                ? isProtectedView
                  ? t("packet.sealedStatusActive")
                  : t("intent.codeCount", { n: validRecheckPackets.length })
                : t("intent.codeHelp"))}
          </p>
          {recheckPackets.length > 0 ? (
            <button type="button" className="mm-textlink" onClick={clearRecheckPackets}>
              {t("intent.codeClear")}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
