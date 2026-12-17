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

  const statusTone =
    packOrigin === "real-merged"
      ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
      : packOrigin === "simulated-merged"
        ? "border-sky-400/35 bg-sky-500/10 text-sky-200"
        : packOrigin === "fallback"
          ? "border-amber-400/35 bg-amber-500/10 text-amber-200"
          : "border-white/[0.10] bg-white/[0.04] text-zinc-300";

  const statusLabel =
    packOrigin === "real-merged"
      ? isProtectedView
        ? t("packet.sealedStatusActive")
        : t("packet.liveMergedStatus", { n: rashomonPack.participantCount })
      : packOrigin === "simulated-merged"
        ? t("packet.originSimulatedMerged")
        : packOrigin === "fallback"
          ? t("packet.originFallback")
          : hasLoadedPackets
            ? t("packet.originPreset")
            : t("packet.noPeersStatus");

  const smallBtn =
    "mm-focus inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {/* Title + status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-[#F4F5F7]">
          <UsersIcon className="h-4 w-4 text-zinc-400" />
          {t("packet.panelTitle")}
        </p>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusTone}`}>
          {statusLabel}
        </span>
      </div>

      {/* Paste area */}
      <div className="space-y-2">
        <textarea
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder={t("packet.bulkPlaceholder")}
          aria-label={t("packet.panelTitle")}
          rows={compact ? 2 : 3}
          className="mm-focus w-full resize-y rounded-[12px] border border-white/[0.08] bg-[#0D1016] p-3 text-sm leading-6 text-zinc-200 placeholder:text-zinc-500 focus:border-white/35"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex flex-wrap items-center gap-2 text-[13px]" aria-live="polite">
            {codeInput.trim().length > 0 ? (
              <>
                <span className={detectedCodes.length > 0 || hasValidSingleJson ? "text-sky-200" : "text-zinc-500"}>
                  {t("packet.detected", { n: detectedCodes.length > 0 ? detectedCodes.length : hasValidSingleJson ? 1 : 0 })}
                </span>
                {hasUnrecognizedText ? <span className="text-amber-300">{t("packet.ignoredText")}</span> : null}
              </>
            ) : null}
          </p>
          <button
            type="button"
            disabled={!codeInput.trim()}
            onClick={handleImportCode}
            className="mm-cta mm-focus !min-h-9 !px-4 !text-[13px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {detectedCodes.length > 1 ? t("packet.importN", { n: detectedCodes.length }) : t("packet.importBtn")}
          </button>
        </div>
      </div>

      {/* Secondary actions */}
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${smallBtn} cursor-pointer border-white/[0.10] text-zinc-200 hover:border-white/30`}>
          <UploadIcon className="h-3.5 w-3.5 text-zinc-400" />
          {t("packet.uploadJson")}
          <input
            type="file"
            multiple
            accept=".json,application/json,.txt"
            className="sr-only"
            onChange={(e) => void handleJsonFiles(e)}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setBatchResults([]);
            loadDemoTeamPackets();
          }}
          className={`${smallBtn} border-sky-400/30 text-sky-200 hover:border-sky-400/60`}
        >
          <SparkIcon className="h-3.5 w-3.5" />
          {t("packet.simulateBtn")}
        </button>
        {hasValidPackets ? (
          <button
            type="button"
            disabled={isMediating}
            onClick={() => void refreshMediation()}
            className={`${smallBtn} border-emerald-400/30 text-emerald-200 hover:border-emerald-400/60`}
          >
            <RefreshIcon className={`h-3.5 w-3.5 ${isMediating ? "animate-spin" : ""}`} />
            {isMediating ? t("packet.mediating") : t("packet.resynthBtn")}
          </button>
        ) : null}
        {hasLoadedPackets ? (
          <button
            type="button"
            onClick={() => {
              setBatchResults([]);
              clearTeamPackets();
            }}
            className={`${smallBtn} ml-auto border-transparent text-zinc-400 hover:text-zinc-200`}
          >
            <XIcon className="h-3.5 w-3.5" />
            {t("packet.clearBtn")}
          </button>
        ) : null}
      </div>

      {/* Latest import results */}
      {!isProtectedView && batchResults.length > 0 ? (
        <ul className="space-y-1.5 rounded-[12px] bg-[#0D1016] px-3.5 py-3 text-[13px]" aria-live="polite">
          {batchResults.map((item) => {
            if (item.status === "error") {
              return (
                <li key={item.id} className="flex items-start gap-2 text-orange-300">
                  <XIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{t("packet.importFailed")}</span>
                </li>
              );
            }
            if (item.status === "self-duplicate") {
              return (
                <li key={item.id} className="flex items-start gap-2 text-amber-300">
                  <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">
                    {t("packet.rejectedSelfDuplicate", { speaker: item.speaker })}
                  </span>
                </li>
              );
            }
            if (item.status === "mismatch") {
              return (
                <li key={item.id} className="flex items-start gap-2 text-amber-300">
                  <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">
                    {t("packet.excludedMismatch", { speaker: item.speaker })}
                  </span>
                </li>
              );
            }
            return (
              <li key={item.id} className="flex items-start gap-2 text-emerald-300">
                <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 break-words">
                  {t("packet.importedOk", { speaker: item.speaker })}
                  <span className="text-zinc-500">
                    {" "}· {t("packet.pinsUnit", { n: item.pinCount })} ·{" "}
                    {item.peeked ? t("packet.peekedTag") : t("packet.pureBlindTag")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : isProtectedView && batchResults.length > 0 ? (
        <div className="space-y-1 rounded-[12px] bg-[#0D1016] px-3.5 py-3 text-[13px]" aria-live="polite">
          {batchResults.some((r) => r.status === "ok") ? (
            <p className="flex items-center gap-2 text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              {t("packet.loadedNeutral")}
            </p>
          ) : null}
          {batchResults.some((r) => r.status !== "ok") ? (
            <p className="flex items-center gap-2 text-amber-300">
              <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
              {t("packet.sealedNotice")}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Who has been added — never listed while names are hidden */}
      {hasLoadedPackets ? (
        isProtectedView ? (
          <div
            data-mm="protected-packet-summary"
            className="flex items-start gap-2 rounded-[12px] border border-emerald-400/20 bg-emerald-500/[0.06] px-3.5 py-3 text-[13px] leading-5 text-emerald-100"
          >
            <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            {t("packet.protectedListHidden")}
          </div>
        ) : (
          <div className="space-y-2">
            <ul className="grid gap-2 sm:grid-cols-2">
              {teamPackets.map((pkt, idx) => {
                const tone = getSpeakerTone(idx + 1, false);
                const hashMismatch = pkt.transcriptHash !== transcriptHash;
                const isSelfDup = !hashMismatch && !validPacketIdSet.has(pkt.packetId);
                const isExcluded = hashMismatch || isSelfDup;
                return (
                  <li
                    key={pkt.packetId}
                    className={`flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 ${
                      isExcluded ? "border-amber-400/35 bg-amber-500/[0.06]" : "border-white/[0.06] bg-[#0D1016]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${tone.avatar}`}
                      >
                        {getInitials(pkt.speaker)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F4F5F7]">{pkt.speaker}</p>
                        <p className="flex flex-wrap items-center gap-1 text-xs text-zinc-500">
                          {t("packet.pinsUnit", { n: pkt.markedTurnIds.length })}
                          <span>·</span>
                          <span className={pkt.peekedTranscript ? "text-amber-300" : "text-emerald-300"}>
                            {pkt.peekedTranscript ? t("packet.peekedTag") : t("packet.pureBlindTag")}
                          </span>
                          {hashMismatch ? <span className="text-amber-300">· {t("packet.hashMismatchTag")}</span> : null}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTeamPacket(pkt.packetId)}
                      aria-label={`${t("packet.removePeer")} · ${pkt.speaker}`}
                      title={t("packet.removePeer")}
                      className="mm-focus rounded-[8px] p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {unannouncedExcludedPackets.length > 0 ? (
              <ul className="space-y-1 text-[13px] text-amber-300">
                {unannouncedExcludedPackets.map((pkt) => (
                  <li key={`excl-${pkt.packetId}`} className="flex items-start gap-2">
                    <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words">
                      {pkt.transcriptHash !== transcriptHash
                        ? t("packet.excludedMismatch", { speaker: pkt.speaker })
                        : t("packet.rejectedSelfDuplicate", { speaker: pkt.speaker })}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )
      ) : (
        <p className="mm-help">{t("packet.emptyState")}</p>
      )}

      {isProtectedView ? (
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <LockIcon className="h-3 w-3 shrink-0 text-emerald-400" />
          {t("packet.sealedNotice")}
        </p>
      ) : null}
    </div>
  );
}
