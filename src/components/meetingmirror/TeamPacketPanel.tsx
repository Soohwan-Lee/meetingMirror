"use client";

import type { ChangeEvent } from "react";
import { useMemo, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { decodeBlindPinPacket } from "@/lib/rashomon";
import {
  AlertTriangleIcon,
  CheckIcon,
  LockIcon,
  RefreshIcon,
  SparkIcon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

type BatchImportResult =
  | {
      id: string;
      status: "ok" | "mismatch";
      speaker: string;
      pinCount: number;
      peeked: boolean;
      packetHash: string;
    }
  | {
      id: string;
      status: "self-duplicate";
      speaker: string;
    }
  | {
      id: string;
      status: "error";
      label: string;
      error: string;
    };

type PackOrigin = "real-merged" | "simulated-merged" | "fallback" | "preset";

const MM1_TOKEN_RE = /MM1:[A-Za-z0-9_-]+/g;

export function TeamPacketPanel({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useLang();
  const {
    transcriptHash,
    teamPackets,
    validTeamPackets,
    rashomonPack,
    isMediating,
    mediationMode,
    studyCondition,
    facilitatorUnlocked,
    teamPacketsSimulated,
    importTeamPacket,
    removeTeamPacket,
    clearTeamPackets,
    loadDemoTeamPackets,
    refreshMediation,
  } = useMeetingMirror();

  const [codeInput, setCodeInput] = useState("");
  const [batchResults, setBatchResults] = useState<BatchImportResult[]>([]);

  // F3: Seal participant counts, gauges, pin counts, and Peeked/Pure Blind tags in protected view.
  const isProtectedView =
    mediationMode === "mediated" ||
    ((studyCondition === "C1" || studyCondition === "C2") &&
      !facilitatorUnlocked);

  // F6: Single source of truth from rashomonPack.origin
  const packOrigin: PackOrigin =
    rashomonPack.origin ??
    (validTeamPackets.length > 0
      ? teamPacketsSimulated
        ? "simulated-merged"
        : "real-merged"
      : "preset");

  const validPacketIdSet = useMemo(
    () => new Set(validTeamPackets.map((pkt) => pkt.packetId)),
    [validTeamPackets],
  );

  const excludedPackets = useMemo(
    () =>
      teamPackets.filter(
        (pkt) =>
          pkt.transcriptHash !== transcriptHash ||
          !validPacketIdSet.has(pkt.packetId),
      ),
    [teamPackets, transcriptHash, validPacketIdSet],
  );

  const unannouncedExcludedPackets = useMemo(() => {
    const reportedMismatchSpeakers = new Set<string>();
    for (const r of batchResults) {
      if (r.status === "mismatch") {
        reportedMismatchSpeakers.add(r.speaker.trim().toLowerCase());
      }
    }
    return excludedPackets.filter((pkt) =>
      pkt.transcriptHash !== transcriptHash
        ? !reportedMismatchSpeakers.has(pkt.speaker.trim().toLowerCase())
        : true,
    );
  }, [excludedPackets, batchResults, transcriptHash]);

  const detectedCodes = useMemo(
    () => codeInput.match(MM1_TOKEN_RE) ?? [],
    [codeInput],
  );

  const hasValidSingleJson = useMemo(() => {
    if (detectedCodes.length > 0) return false;
    const trimmed = codeInput.trim();
    if (!trimmed.startsWith("{")) return false;
    try {
      const parsed = JSON.parse(trimmed);
      return Boolean(parsed && typeof parsed === "object");
    } catch {
      return false;
    }
  }, [codeInput, detectedCodes.length]);

  const hasUnrecognizedText = useMemo(() => {
    const trimmed = codeInput.trim();
    if (!trimmed) return false;
    if (detectedCodes.length > 0) {
      return trimmed.replace(MM1_TOKEN_RE, "").trim().length > 0;
    }
    return !hasValidSingleJson;
  }, [codeInput, detectedCodes.length, hasValidSingleJson]);

  function importSinglePacket(
    rawInput: string,
    idPrefix: string,
    errorLabel: string,
  ): { result: BatchImportResult; imported: boolean } {
    const preview = decodeBlindPinPacket(rawInput);
    const res = importTeamPacket(rawInput);
    if (res.ok) {
      return {
        imported: true,
        result: {
          id: `${idPrefix}-${res.speaker}`,
          status: res.hashMismatch ? "mismatch" : "ok",
          speaker: res.speaker,
          pinCount: preview.ok ? preview.packet.markedTurnIds.length : 0,
          peeked: preview.ok ? preview.packet.peekedTranscript : false,
          packetHash: preview.ok ? preview.packet.transcriptHash : "",
        },
      };
    }
    if (res.selfDuplicate) {
      const speaker =
        res.speaker ?? (preview.ok ? preview.packet.speaker : errorLabel);
      return {
        imported: false,
        result: {
          id: `${idPrefix}-dup-${speaker}`,
          status: "self-duplicate",
          speaker,
        },
      };
    }
    return {
      imported: false,
      result: {
        id: `${idPrefix}-err`,
        status: "error",
        label: errorLabel,
        error: res.error,
      },
    };
  }

  async function handleJsonFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    const nextResults: BatchImportResult[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const content = await file.text();
      const { result } = importSinglePacket(
        content,
        `file-${i}`,
        file.name || `file #${i + 1}`,
      );
      nextResults.push(result);
    }
    event.target.value = "";
    setBatchResults(nextResults);
  }

  function handleImportCode() {
    const trimmed = codeInput.trim();
    if (!trimmed) return;

    const nextResults: BatchImportResult[] = [];
    let okCount = 0;

    if (detectedCodes.length > 0) {
      detectedCodes.forEach((code, idx) => {
        const { result, imported } = importSinglePacket(
          code,
          `code-${idx}`,
          `code #${idx + 1}`,
        );
        if (imported) okCount += 1;
        nextResults.push(result);
      });
    } else {
      const { result, imported } = importSinglePacket(
        trimmed,
        "json",
        "code #1",
      );
      if (imported) okCount += 1;
      nextResults.push(result);
    }

    setBatchResults(nextResults);
    if (okCount > 0) {
      setCodeInput("");
    }
  }

  const hasLoadedPackets = teamPackets.length > 0;
  const hasValidPackets = validTeamPackets.length > 0;
  const gaugeFilled = Math.min(4, validTeamPackets.length);

  const statusBadgeClass =
    packOrigin === "real-merged"
      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
      : packOrigin === "simulated-merged"
        ? "border-sky-400/35 bg-sky-500/15 text-sky-200"
        : packOrigin === "fallback"
          ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
          : "border-white/[0.08] bg-white/[0.04] text-zinc-400";

  const statusBadgeLabel =
    packOrigin === "real-merged"
      ? isProtectedView
        ? t("packet.sealedStatusActive")
        : t("packet.liveMergedStatus", { n: rashomonPack.participantCount })
      : packOrigin === "simulated-merged"
        ? t("packet.originSimulatedMerged")
        : packOrigin === "fallback"
          ? t("packet.originFallback")
          : t("packet.originPreset");

  return (
    <div
      className={`space-y-3 rounded-[8px] border border-white/[0.08] bg-[#0C0E14] ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      {/* Top Status & Hash Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <UsersIcon className="h-3.5 w-3.5 text-zinc-400" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
            {t("packet.panelTitle")}
          </span>
          <span className="tabular-nums rounded-[4px] border border-white/[0.08] bg-[#141822] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            {t("packet.hashLabel")} · {transcriptHash}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isProtectedView ? (
            <div className="flex gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((slot) => (
                <span
                  key={slot}
                  className={`h-1.5 w-3.5 rounded-full ${
                    slot < gaugeFilled
                      ? packOrigin === "simulated-merged"
                        ? "bg-sky-400"
                        : "bg-emerald-400"
                      : "bg-white/10"
                  }`}
                />
              ))}
            </div>
          ) : null}
          <span
            className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusBadgeClass}`}
          >
            {statusBadgeLabel}
          </span>
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="mm-focus inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#141822] px-2.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/30 hover:text-white max-md:h-9">
          <UploadIcon className="h-3 w-3 text-zinc-400" />
          <span>{t("packet.uploadJson")}</span>
          <input
            type="file"
            multiple
            accept=".json,application/json,.txt"
            className="hidden"
            onChange={(e) => void handleJsonFiles(e)}
          />
        </label>

        <button
          type="button"
          onClick={() => {
            setBatchResults([]);
            loadDemoTeamPackets();
          }}
          className="mm-focus inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-sky-400/35 bg-sky-500/10 px-2.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400/60 max-md:h-9"
        >
          <SparkIcon className="h-3 w-3" />
          <span>{t("packet.simulateBtn")}</span>
        </button>

        {hasValidPackets ? (
          <button
            type="button"
            disabled={isMediating}
            onClick={() => void refreshMediation()}
            className="mm-focus inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-emerald-400/35 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-200 transition hover:border-emerald-400/60 disabled:opacity-50 max-md:h-9"
          >
            <RefreshIcon
              className={`h-3 w-3 ${isMediating ? "animate-spin" : ""}`}
            />
            <span>
              {isMediating ? t("packet.mediating") : t("packet.resynthBtn")}
            </span>
          </button>
        ) : null}

        {hasLoadedPackets ? (
          <button
            type="button"
            onClick={() => {
              setBatchResults([]);
              clearTeamPackets();
            }}
            className="mm-focus ml-auto inline-flex h-8 items-center gap-1 rounded-[6px] border border-white/[0.08] bg-[#141822] px-2.5 text-[11px] font-medium text-zinc-400 transition hover:border-white/25 hover:text-zinc-200 max-md:h-9"
          >
            <XIcon className="h-3 w-3" />
            <span>{t("packet.clearBtn")}</span>
          </button>
        ) : null}
      </div>

      {/* Multi-line Batch MM1: / JSON Paste Area */}
      <div className="space-y-2">
        <textarea
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder={t("packet.bulkPlaceholder")}
          rows={3}
          className="mm-focus score-scroll h-20 w-full resize-y rounded-[8px] border border-white/[0.08] bg-[#090B0F] p-2.5 font-mono text-[11px] leading-5 text-zinc-200 placeholder:text-zinc-500 focus:border-white/35"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            {codeInput.trim().length > 0 ? (
              <>
                {detectedCodes.length > 0 ? (
                  <span className="rounded-[4px] border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-sky-200">
                    {t("packet.detected", { n: detectedCodes.length })}
                  </span>
                ) : hasValidSingleJson ? (
                  <span className="rounded-[4px] border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-sky-200">
                    JSON
                  </span>
                ) : (
                  <span className="rounded-[4px] border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 text-zinc-400">
                    {t("packet.detected", { n: 0 })}
                  </span>
                )}
                {hasUnrecognizedText ? (
                  <span className="text-amber-300">
                    {t("packet.ignoredText")}
                  </span>
                ) : null}
              </>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!codeInput.trim()}
            onClick={handleImportCode}
            className="mm-focus h-8 shrink-0 rounded-[6px] bg-[#F4F5F7] px-3 text-[11px] font-semibold text-[#0A0B0D] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 max-md:h-9"
          >
            {detectedCodes.length > 0
              ? t("packet.importN", { n: detectedCodes.length })
              : t("packet.importBtn")}
          </button>
        </div>
      </div>

      {/* Latest Batch Import Result List — non-identifying in protected view */}
      {!isProtectedView && batchResults.length > 0 ? (
        <ul className="space-y-1.5 rounded-[8px] border border-white/[0.07] bg-[#090B0F] px-3 py-2">
          {batchResults.map((item) => {
            if (item.status === "error") {
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2 font-mono text-[11px] text-orange-300"
                >
                  <XIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words leading-4">
                    {item.label} · {item.error}
                  </span>
                </li>
              );
            }
            if (item.status === "self-duplicate") {
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2 font-mono text-[11px] text-amber-300"
                >
                  <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words leading-4">
                    {t("packet.rejectedSelfDuplicate", {
                      speaker: item.speaker,
                    })}
                  </span>
                </li>
              );
            }
            if (item.status === "mismatch") {
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2 font-mono text-[11px] text-amber-300"
                >
                  <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words leading-4">
                    {t("packet.excludedMismatch", { speaker: item.speaker })} (
                    {item.packetHash} ≠ {transcriptHash})
                  </span>
                </li>
              );
            }
            return (
              <li
                key={item.id}
                className="flex items-start gap-2 font-mono text-[11px] text-emerald-300"
              >
                <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 break-words leading-4">
                  {item.speaker} · {t("packet.pinsUnit", { n: item.pinCount })} ·{" "}
                  {item.peeked
                    ? t("packet.peekedTag")
                    : t("packet.pureBlindTag")}
                </span>
              </li>
            );
          })}
        </ul>
      ) : isProtectedView && batchResults.length > 0 ? (
        <div className="space-y-1 rounded-[8px] border border-white/[0.07] bg-[#090B0F] px-3 py-2 font-mono text-[11px]">
          {batchResults.some((r) => r.status === "ok") ? (
            <p className="flex items-center gap-2 text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{t("packet.loadedNeutral")}</span>
            </p>
          ) : null}
          {batchResults.some(
            (r) =>
              r.status === "mismatch" ||
              r.status === "self-duplicate" ||
              r.status === "error",
          ) ? (
            <p className="flex items-center gap-2 text-amber-300">
              <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{t("packet.sealedNotice")}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Loaded Peer Chips — completely hidden in protected view */}
      {hasLoadedPackets ? (
        isProtectedView ? (
          <div
            data-mm="protected-packet-summary"
            className="flex items-center gap-2 rounded-[8px] border border-emerald-400/25 bg-emerald-500/[0.06] px-3 py-2.5 text-xs text-emerald-100"
          >
            <LockIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{t("packet.protectedListHidden")}</span>
          </div>
        ) : (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {teamPackets.map((pkt, idx) => {
              const tone = getSpeakerTone(idx, false);
              const hashMismatch = pkt.transcriptHash !== transcriptHash;
              const isSelfDup =
                !hashMismatch && !validPacketIdSet.has(pkt.packetId);
              const isExcluded = hashMismatch || isSelfDup;
              return (
                <div
                  key={pkt.packetId}
                  className={`flex items-center justify-between gap-2 rounded-[8px] border px-2.5 py-2 ${
                    isExcluded
                      ? "border-amber-400/40 bg-amber-500/[0.06]"
                      : "border-white/[0.08] bg-[#121620]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${tone.avatar}`}
                    >
                      {getInitials(pkt.speaker)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F4F5F7]">
                        {pkt.speaker}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-zinc-400">
                        <span className="tabular-nums">
                          {t("packet.pinsUnit", {
                            n: pkt.markedTurnIds.length,
                          })}
                        </span>
                        <span className="text-zinc-500">·</span>
                        <span
                          className={
                            pkt.peekedTranscript
                              ? "text-amber-300"
                              : "text-emerald-300"
                          }
                        >
                          {pkt.peekedTranscript
                            ? t("packet.peekedTag")
                            : t("packet.pureBlindTag")}
                        </span>
                        {hashMismatch ? (
                          <span className="rounded-[4px] bg-amber-500/20 px-1 text-[10px] text-amber-300">
                            {t("packet.hashMismatchTag")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTeamPacket(pkt.packetId)}
                    title={t("packet.removePeer")}
                    aria-label={t("packet.removePeer")}
                    className="mm-focus rounded-[4px] p-1 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {unannouncedExcludedPackets.length > 0 ? (
            <ul className="space-y-1 rounded-[8px] border border-amber-400/25 bg-amber-500/[0.05] px-3 py-2">
              {unannouncedExcludedPackets.map((pkt) => {
                const hashMismatch = pkt.transcriptHash !== transcriptHash;
                return (
                  <li
                    key={`excl-${pkt.packetId}`}
                    className="flex items-start gap-2 font-mono text-[11px] text-amber-300"
                  >
                    <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words leading-4">
                      {hashMismatch
                        ? t("packet.excludedMismatch", { speaker: pkt.speaker })
                        : t("packet.rejectedSelfDuplicate", {
                            speaker: pkt.speaker,
                          })}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
        )
      ) : (
        <p className="text-[11px] leading-5 text-zinc-400">
          {t("packet.emptyState")}
        </p>
      )}

      {isProtectedView ? (
        <div className="flex items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[10px] text-zinc-400">
          <LockIcon className="h-3 w-3 shrink-0 text-emerald-400" />
          <span>{t("packet.sealedNotice")}</span>
        </div>
      ) : null}
    </div>
  );
}
