"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror, type CheckInState, type PostProbeState } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { stripCitationTokens, type EvidenceBullet } from "@/lib/meetingmirror";
import { buildMinutesPatch } from "@/lib/ledger";
import { PatchedNote } from "./SummaryDocument";
import { MessageComposer } from "./MessageComposer";
import type { ProvAnchor } from "./lib";
import { DownloadIcon, RefreshIcon, RotateCcwIcon, XIcon } from "./icons";
import { BottomBar, CopyButton, Dialog, LikertScale, MoreRow, Segmented } from "./primitives";
import { markdownToPlain, MIN_REASON, writeClipboard } from "./lib";

/*
 * Step 4 — Repair. Left: the patched minutes. Right: the message that
 * carries the patch. Everything else sits in four quiet rows below.
 */

const PROBE_KEYS: Array<keyof PostProbeState> = ["G1", "G2", "G3"];

function BulletList({ title, bullets }: { title: string; bullets: EvidenceBullet[] }) {
  if (bullets.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="mm-label">{title}</p>
      <ul className="space-y-1">
        {bullets.map((b, i) => (
          <li key={i} className="text-[14px] leading-6 text-ink-2">
            {b.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TakeawayView() {
  const router = useRouter();
  const { lang, t } = useLang();
  const {
    isHydrated,
    analysis,
    meetingBrief,
    decisionLedger,
    orderedRowCollisions,
    selectedCounterfactuals,
    recordRepairCopy,
    carriedBridges,
    removeCarriedBridge,
    reflections,
    chosenTriggerId,
    chosenTrigger,
    selectTrigger,
    customWhenCue,
    setCustomWhenCue,
    customThenMove,
    setCustomThenMove,
    touchedSinceCompose,
    isRecomposing,
    recomposePortrait,
    checkIn,
    setCheckIn,
    followUpTranscript,
    setFollowUpTranscript,
    followUpReport,
    isCheckingFollowUp,
    checkFollowUp,
    isResearchMode,
    studyCondition,
    participantId,
    postProbe,
    setPostProbeItem,
    buildStudyTelemetryExport,
    resetSession,
  } = useMeetingMirror();

  const [format, setFormat] = useState<"md" | "text">("md");
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isHydrated && !analysis) router.replace("/");
  }, [isHydrated, analysis, router]);

  const [anchor, setAnchor] = useState<ProvAnchor>(null);
  const rowsById = useMemo(() => new Map(decisionLedger.map((r) => [r.id, r])), [decisionLedger]);

  const patch = useMemo(
    () => buildMinutesPatch({ rows: decisionLedger, brief: meetingBrief, selectedCounterfactuals, lang }),
    [decisionLedger, meetingBrief, selectedCounterfactuals, lang],
  );

  const contestedItems = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(reflections)
      .filter(([, r]) => r.stance === "contested" && r.refined && stripCitationTokens(r.context).trim().length >= MIN_REASON)
      .map(([momentId, r]) => ({ moment: analysis.moments.find((m) => m.id === momentId) ?? null, reason: r.context.trim() }))
      .filter((it) => it.moment !== null);
  }, [analysis, reflections]);

  if (!isHydrated || !analysis) return null;

  const portrait = analysis.collaboratorPortrait;
  const whenCue = customWhenCue || chosenTrigger?.whenCue || "";
  const thenMove = customThenMove || chosenTrigger?.thenMove || "";

  async function copyPatch() {
    const body = format === "md" ? patch.markdownText : markdownToPlain(patch.markdownText);
    if (!(await writeClipboard(body))) return;
    recordRepairCopy("patch", format);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  function exportLog() {
    const payload = buildStudyTelemetryExport();
    const cond = studyCondition ?? "free";
    const id =
      (participantId.trim() || "anon")
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "anon";
    const date = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meetingmirror-study-${cond}-${id}-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 1800);
  }

  const outcomes: { value: Exclude<CheckInState["outcome"], "unset">; label: string }[] = [
    { value: "tried", label: t("checkin.tried") },
    { value: "missed", label: t("checkin.missed") },
    { value: "no-chance", label: t("checkin.noChance") },
  ];

  return (
    <div className="mx-auto max-w-[1200px] pb-8">
      <div className="mm-page-lead mb-6">
        <h1>{t("takeaway.lead")}</h1>
        <p>{t("takeaway.leadHelp")}</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <PatchedNote
          collisions={orderedRowCollisions}
          rowsById={rowsById}
          anchor={anchor}
          onAnchor={setAnchor}
          headerRight={
            <span className="flex flex-wrap items-center gap-2">
              <Segmented<"md" | "text">
                size="sm"
                label={t("takeaway.format")}
                value={format}
                onChange={setFormat}
                options={[
                  { value: "md", label: "Markdown" },
                  { value: "text", label: t("takeaway.text") },
                ]}
              />
              <CopyButton
                variant="ghost"
                label={t("takeaway.copyNote")}
                copiedLabel={t("common.copied")}
                copied={copied}
                onClick={() => void copyPatch()}
              />
            </span>
          }
        />
        <div className="lg:sticky lg:top-[72px]">
          <MessageComposer anchor={anchor} onAnchor={setAnchor} />
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-[760px]">
        <MoreRow
          title={t("more.bridges")}
          meta={carriedBridges.length > 0 ? <span className="tabular-nums">{carriedBridges.length}</span> : null}
        >
          <div className="space-y-5">
            {carriedBridges.length > 0 ? (
              <ol className="space-y-1.5">
                {carriedBridges.map((b, i) => (
                  <li key={b.hotspotId} className="flex items-start gap-3 text-[15px] leading-6 text-ink">
                    <span className="w-4 shrink-0 tabular-nums text-stone">{i + 1}</span>
                    <span className="flex-1">{b.text}</span>
                    <button
                      type="button"
                      onClick={() => removeCarriedBridge(b.hotspotId)}
                      aria-label={t("common.remove")}
                      className="rounded-[4px] p-1 text-stone hover:text-ink"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mm-help">{t("more.bridgesEmpty")}</p>
            )}
            {analysis.triggers.length > 0 ? (
              <div className="space-y-2">
                <p className="mm-label">{t("more.cue")}</p>
                <div role="radiogroup" aria-label={t("more.cue")} className="space-y-1">
                  {analysis.triggers.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      role="radio"
                      aria-checked={chosenTriggerId === tr.id}
                      onClick={() => selectTrigger(chosenTriggerId === tr.id ? null : tr.id)}
                      className={`block w-full rounded-[6px] border px-3 py-2 text-left text-[14px] leading-6 ${
                        chosenTriggerId === tr.id ? "border-ink text-ink" : "border-line text-ink-2 hover:border-line-strong"
                      }`}
                    >
                      {tr.whenCue} → {tr.thenMove}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="mm-label">{t("more.when")}</span>
                <input value={whenCue} onChange={(e) => setCustomWhenCue(e.target.value)} className="mm-field !text-[14px]" />
              </label>
              <label className="block space-y-1.5">
                <span className="mm-label">{t("more.then")}</span>
                <input value={thenMove} onChange={(e) => setCustomThenMove(e.target.value)} className="mm-field !text-[14px]" />
              </label>
            </div>
          </div>
        </MoreRow>

        <MoreRow
          title={t("more.audit")}
          meta={contestedItems.length > 0 ? <span className="tabular-nums">{contestedItems.length}</span> : null}
          id="audit"
        >
          {contestedItems.length > 0 ? (
            <ul className="space-y-3">
              {contestedItems.map((it) => (
                <li key={it.moment!.id} className="space-y-1">
                  <p className="flex items-baseline gap-2 text-[14px] font-medium text-ink">
                    <span className="mm-t-ts">{it.moment!.timestampStart}</span>
                    {it.moment!.title}
                  </p>
                  <p className="mm-note-margin !ml-0">{it.reason}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mm-help">{t("more.auditEmpty")}</p>
          )}
        </MoreRow>

        <MoreRow title={t("more.habits")}>
          <div className="space-y-4">
            <p className="text-[15px] leading-7 text-ink">{portrait.headline}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <BulletList title={t("more.strengths")} bullets={portrait.strengths} />
              <BulletList title={t("more.pressures")} bullets={portrait.pressures} />
              <BulletList title={t("more.blindSpots")} bullets={portrait.blindSpots} />
            </div>
            {touchedSinceCompose.size >= 1 ? (
              <button
                type="button"
                disabled={isRecomposing}
                onClick={() => void recomposePortrait()}
                className="mm-cta-ghost !min-h-9 !text-[13px]"
              >
                <RotateCcwIcon className={`h-3.5 w-3.5 ${isRecomposing ? "animate-spin" : ""}`} />
                {t("more.recompose")}
              </button>
            ) : null}
          </div>
        </MoreRow>

        <MoreRow title={t("more.checkin")}>
          <div className="space-y-6">
            <div className="space-y-2">
              <p id="checkin-label" className="mm-label">
                {t("checkin.q")}
              </p>
              <div role="radiogroup" aria-labelledby="checkin-label" className="mm-choice-seg">
                {outcomes.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={checkIn.outcome === o.value}
                    onClick={() => setCheckIn({ outcome: o.value, saved: false })}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={checkIn.note}
                  onChange={(e) => setCheckIn({ note: e.target.value, saved: false })}
                  placeholder={t("checkin.notePh")}
                  aria-label={t("checkin.notePh")}
                  className="mm-field !text-[14px]"
                />
                <button
                  type="button"
                  disabled={checkIn.outcome === "unset"}
                  onClick={() => setCheckIn({ saved: true })}
                  className="mm-cta !min-h-10 !text-[14px]"
                >
                  {checkIn.saved ? t("common.saved") : t("common.save")}
                </button>
              </div>
            </div>
            <div className="space-y-2 border-t border-line pt-5">
              <label htmlFor="followup-transcript" className="mm-label">
                {t("followup.label")}
              </label>
              <textarea
                id="followup-transcript"
                rows={4}
                value={followUpTranscript}
                onChange={(e) => setFollowUpTranscript(e.target.value)}
                placeholder={t("followup.ph")}
                className="mm-field resize-y font-mono !text-[13px]"
              />
              <button
                type="button"
                disabled={!followUpTranscript.trim() || isCheckingFollowUp}
                onClick={() => void checkFollowUp()}
                className="mm-cta-ghost !min-h-9 !text-[13px]"
              >
                {isCheckingFollowUp ? <RefreshIcon className="h-3.5 w-3.5 animate-spin" /> : null}
                {t("followup.check")}
              </button>
              {followUpReport ? (
                <div className="space-y-2 pt-2">
                  <span className="mm-mark" data-tone={followUpReport.appeared ? "forest" : "ochre"}>
                    {followUpReport.appeared ? t("followup.appeared") : t("followup.notYet")}
                  </span>
                  {followUpReport.evidenceQuotes.map((q, i) => (
                    <p key={i} className="border-l-2 border-line-strong pl-3 text-[14px] leading-6 text-ink-2">
                      {q}
                    </p>
                  ))}
                  <p className="text-[14px] leading-6 text-ink">{followUpReport.reflectionPrompt}</p>
                </div>
              ) : null}
            </div>
          </div>
        </MoreRow>

        {isResearchMode ? (
          <MoreRow title={t("research.after")} defaultOpen={studyCondition !== null}>
            <div className="space-y-5">
              {PROBE_KEYS.map((k) => (
                <div key={k} className="space-y-2">
                  <p id={`probe-${k}`} className="text-[14px] leading-6 text-ink">
                    {t(`probe.${k}`)}
                  </p>
                  <LikertScale labelId={`probe-${k}`} value={postProbe[k]} onChange={(v) => setPostProbeItem(k, v)} />
                </div>
              ))}
              <button type="button" onClick={exportLog} className="mm-cta-ghost !min-h-9 !text-[13px]">
                <DownloadIcon className="h-3.5 w-3.5" />
                {exported ? t("common.saved") : t("research.export")}
              </button>
            </div>
          </MoreRow>
        ) : null}
      </div>

      <BottomBar
        width="max-w-[1200px]"
        back={{ label: t("common.back"), onClick: () => router.push("/mirror") }}
        action={
          <button type="button" onClick={() => setConfirmNew(true)} className="mm-cta-ghost">
            {t("takeaway.new")}
          </button>
        }
      />

      {confirmNew ? (
        <Dialog
          title={t("takeaway.newTitle")}
          labelledBy="new-title"
          onClose={() => setConfirmNew(false)}
          footer={
            <>
              <button type="button" onClick={() => setConfirmNew(false)} className="mm-cta-ghost">
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSession();
                  router.push("/");
                }}
                className="mm-cta"
              >
                {t("takeaway.newYes")}
              </button>
            </>
          }
        >
          <p className="mm-t-body">{t("takeaway.newBody")}</p>
        </Dialog>
      ) : null}
    </div>
  );
}
