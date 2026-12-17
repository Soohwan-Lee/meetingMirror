"use client";

import type { ChangeEvent } from "react";
import { useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { RefreshIcon, SparkIcon, UploadIcon, UsersIcon, XIcon } from "./icons";
import { getInitials, getSpeakerTone } from "./lib";

export function TeamPacketPanel({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useLang();
  const {
    transcriptHash,
    teamPackets,
    rashomonPack,
    isMediating,
    importTeamPacket,
    removeTeamPacket,
    clearTeamPackets,
    loadDemoTeamPackets,
    refreshMediation,
  } = useMeetingMirror();

  const [codeInput, setCodeInput] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  async function handleJsonFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    let importedCount = 0;
    let mismatchCount = 0;
    let lastSpeaker = "";
    let lastError = "";

    for (const file of files) {
      const content = await file.text();
      const res = importTeamPacket(content);
      if (res.ok) {
        importedCount += 1;
        lastSpeaker = res.speaker;
        if (res.hashMismatch) mismatchCount += 1;
      } else {
        lastError = res.error;
      }
    }
    event.target.value = "";

    if (importedCount > 0) {
      setFeedback({
        tone: mismatchCount > 0 ? "warn" : "ok",
        text:
          mismatchCount > 0
            ? t("packet.importedMismatch", { speaker: lastSpeaker })
            : importedCount === 1
              ? t("packet.importedOk", { speaker: lastSpeaker })
              : `${importedCount} packets imported`,
      });
    } else if (lastError) {
      setFeedback({ tone: "err", text: lastError });
    }
  }

  function handleImportCode() {
    if (!codeInput.trim()) return;
    const res = importTeamPacket(codeInput);
    if (res.ok) {
      setCodeInput("");
      setFeedback({
        tone: res.hashMismatch ? "warn" : "ok",
        text: res.hashMismatch
          ? t("packet.importedMismatch", { speaker: res.speaker })
          : t("packet.importedOk", { speaker: res.speaker }),
      });
    } else {
      setFeedback({ tone: "err", text: res.error });
    }
  }

  const isMerged = teamPackets.length > 0;

  return (
    <div
      className={`space-y-3 rounded-[9px] border border-white/[0.08] bg-[#0C0E14] ${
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

        <span
          className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            isMerged
              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
              : "border-white/[0.08] bg-white/[0.04] text-zinc-400"
          }`}
        >
          {isMerged
            ? t("packet.liveMergedStatus", { n: rashomonPack.participantCount })
            : rashomonPack.source === "preset"
              ? t("packet.presetStatus")
              : t("packet.noPeersStatus")}
        </span>
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#141822] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/30 hover:text-white">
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
            setFeedback(null);
            loadDemoTeamPackets();
          }}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-sky-400/35 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400/60"
        >
          <SparkIcon className="h-3 w-3" />
          <span>{t("packet.simulateBtn")}</span>
        </button>

        {isMerged ? (
          <>
            <button
              type="button"
              disabled={isMediating}
              onClick={() => void refreshMediation()}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:border-emerald-400/60 disabled:opacity-50"
            >
              <RefreshIcon
                className={`h-3 w-3 ${isMediating ? "animate-spin" : ""}`}
              />
              <span>
                {isMediating ? t("packet.mediating") : t("packet.resynthBtn")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                clearTeamPackets();
              }}
              className="ml-auto inline-flex items-center gap-1 rounded-[6px] border border-white/[0.08] bg-[#141822] px-2.5 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:border-white/25 hover:text-zinc-200"
            >
              <XIcon className="h-3 w-3" />
              <span>{t("packet.clearBtn")}</span>
            </button>
          </>
        ) : null}
      </div>

      {/* Paste MM1 Code or JSON Row */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleImportCode();
            }
          }}
          placeholder={t("packet.codePlaceholder")}
          className="h-8 flex-1 rounded-[6px] border border-white/[0.08] bg-[#090B0F] px-2.5 font-mono text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-white/35"
        />
        <button
          type="button"
          disabled={!codeInput.trim()}
          onClick={handleImportCode}
          className="h-8 shrink-0 rounded-[6px] bg-[#F4F5F7] px-3 text-[11px] font-semibold text-[#0A0B0D] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          {t("packet.importBtn")}
        </button>
      </div>

      {feedback ? (
        <p
          className={`font-mono text-[11px] ${
            feedback.tone === "ok"
              ? "text-emerald-300"
              : feedback.tone === "warn"
                ? "text-amber-300"
                : "text-orange-300"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      {/* Loaded Peer Chips */}
      {isMerged ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {teamPackets.map((pkt, idx) => {
            const tone = getSpeakerTone(idx, false);
            const hashMismatch = pkt.transcriptHash !== transcriptHash;
            return (
              <div
                key={pkt.packetId}
                className={`flex items-center justify-between gap-2 rounded-[7px] border px-2.5 py-2 ${
                  hashMismatch
                    ? "border-amber-400/40 bg-amber-500/[0.06]"
                    : "border-white/[0.08] bg-[#121620]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-bold ${tone.avatar}`}
                  >
                    {getInitials(pkt.speaker)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#F4F5F7]">
                      {pkt.speaker}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 font-mono text-[9px] text-zinc-400">
                      <span className="tabular-nums">
                        {t("packet.pinsUnit", { n: pkt.markedTurnIds.length })}
                      </span>
                      <span>·</span>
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
                        <span className="rounded-[3px] bg-amber-500/20 px-1 text-amber-300">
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
                  className="rounded-[4px] p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] leading-5 text-zinc-500">
          {t("packet.emptyState")}
        </p>
      )}
    </div>
  );
}
