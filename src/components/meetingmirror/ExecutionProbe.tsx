"use client";

import { useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { ConditionalActionStance, TopicConditionalProbe, VerificationStage } from "@/lib/ledger";
import { IntentDot } from "./DotMap";
import { CopyButton, Switch } from "./primitives";
import { writeClipboard } from "./lib";

/*
 * Would everyone do the same thing first?
 *
 * A short scene from tomorrow and four first moves. The answer is kept apart
 * from the transcript: it is what a person intends, not what was said. Once
 * the line is filled in, the same scene is asked again of the revised line,
 * and teammates' answers travel as short codes. Sample answers appear only
 * when asked for, and are always labelled as samples.
 */

const STAGES: VerificationStage[] = ["open", "model-aligned", "recheck-verified"];
const STAGE_KEY = {
  open: "intent.stage1",
  "model-aligned": "intent.stage2",
  "recheck-verified": "intent.stage3",
} as const;

export function StageMeter({ stage }: { stage: VerificationStage }) {
  const { t } = useLang();
  const at = STAGES.indexOf(stage);
  return (
    <ol className="mm-stagemeter" aria-label={t("intent.stageAria")}>
      {STAGES.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} data-done={i <= at ? "true" : undefined}>
          <span className="mm-bit" aria-hidden="true">
            {i + 1}
          </span>
          {t(STAGE_KEY[s])}
        </li>
      ))}
    </ol>
  );
}

export function ExecutionProbe({ probe }: { probe: TopicConditionalProbe }) {
  const { t } = useLang();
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
    recheckPackets,
    validRecheckPackets,
    importRecheckPacketCode,
    exportRecheckPacketCode,
    clearRecheckPackets,
    samplePeerProbesActive,
    setSamplePeerProbesActive,
    rowCompatibilities,
    rowVerificationStates,
    validTeamPackets,
  } = useMeetingMirror();

  const generalMode = !isResearchMode && studyCondition === null;
  const isProtectedView =
    mediationMode === "mediated" ||
    ((studyCondition === "C1" || studyCondition === "C2") && !facilitatorUnlocked);
  const verification = rowVerificationStates[probe.rowId];
  const stage: VerificationStage = verification?.stage ?? "open";
  const canRecheck =
    stage !== "open" &&
    (generalMode || (mirrorMode === "rashomon" && studyCondition !== "C1"));
  const [recheckOpen, setRecheckOpen] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Taking the fix back also takes the recheck away.
  const rechecking = recheckOpen && canRecheck;
  const answers = rechecking ? recheckProbes : conditionalProbes;
  const answer = answers[probe.rowId] ?? null;
  const compat = rechecking
    ? rowCompatibilities[probe.rowId]?.recheck ?? null
    : rowCompatibilities[probe.rowId]?.initial ?? null;
  const sampled = compat?.source === "sample-simulation";
  const split = compat?.status === "incompatible";
  const canSample = generalMode && !rechecking && presetId !== "custom" && validTeamPackets.length === 0;
  const groupId = `probe-${probe.rowId}`;

  function pick(stance: ConditionalActionStance) {
    const next = answer === stance ? null : stance;
    if (rechecking) setRecheckProbe(probe.rowId, next);
    else setConditionalProbe(probe.rowId, next);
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
        <h3 id={groupId} className="mm-stage-h">
          {rechecking ? t("intent.recheckTitle") : t("intent.title")}
        </h3>
        <StageMeter stage={stage} />
      </div>
      <div className="mm-probe-scene-row">
        <p className="mm-probe-scene">{probe.vignette}</p>
        {canSample ? (
          <span className="mm-probe-sample">
            <Switch
              checked={samplePeerProbesActive}
              onChange={setSamplePeerProbesActive}
              labelledBy={`${groupId}-sample`}
            />
            <span id={`${groupId}-sample`}>{t("intent.sample")}</span>
          </span>
        ) : null}
      </div>

      <div className="mm-probe-options" role="group" aria-labelledby={groupId}>
        {probe.options.map((opt) => {
          const on = answer === opt.stance;
          return (
            <button
              key={opt.stance}
              type="button"
              className="mm-probe-option"
              aria-pressed={on}
              title={opt.description}
              onClick={() => pick(opt.stance)}
            >
              <IntentDot state={on ? (split ? "split" : "set") : "empty"} />
              <span className="mm-probe-option-long">{opt.label}</span>
              <span className="mm-probe-option-short">{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="mm-probe-foot">
        <p className="mm-probe-result" data-status={compat?.status} aria-live="polite">
          {compat && (answer || sampled || compat.source === "observed-team") ? (
            <>
              <strong>{compat.headline}</strong> <span>{compat.detail}</span>
            </>
          ) : (
            <span>{t("intent.empty")}</span>
          )}
        </p>
        {canRecheck ? (
          <button
            type="button"
            className="mm-textlink mm-probe-recheck"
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
