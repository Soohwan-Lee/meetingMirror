"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { getPresetDemoXray } from "@/lib/ledger";
import { CheckIcon, CollisionGlyph, XraySwitchIcon } from "./icons";
import { TrackPair } from "./primitives";
import { QuoteList } from "./SummaryDocument";

/*
 * Home demo — the selected sample meeting's AI summary. One switch
 * X-rays it: the strongest row cracks open to show what was actually
 * said, the two plans people walked out with, and two "+" fixes. Tap a
 * fix and the plans snap together while a green patch line is written
 * into the summary — the whole product in one gesture.
 *
 * Opens once by itself after 1.2s (immediately under reduced motion);
 * every manual toggle is recorded.
 */
export function XrayDemo({ presetId, focus }: { presetId: string; focus?: string }) {
  const { t, lang } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const [open, setOpen] = useState(false);
  const touched = useRef(false);
  const demoKey = `${presetId}:${focus ?? ""}:${lang}`;
  const [pick, setPick] = useState<{ key: string; id: string | null }>({ key: demoKey, id: null });

  const demo = useMemo(() => getPresetDemoXray(presetId, lang, focus || undefined), [presetId, lang, focus]);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        if (!touched.current) setOpen(true);
      },
      reduce ? 0 : 1200,
    );
    return () => window.clearTimeout(timer);
  }, []);

  function toggle() {
    touched.current = true;
    setOpen((v) => !v);
    recordXrayDemoToggled();
  }

  const crack = demo.crack;
  const pickedId = pick.key === demoKey ? pick.id : null;
  const selected = crack.counterfactuals.find((cf) => cf.id === pickedId) ?? null;
  // One verbatim remark keeps the hero small: the one the summary left out.
  const QUOTE_PRIORITY = ["cutoff", "concern", "question", "answer", "closure"] as const;
  const quote =
    [...crack.quotes].sort((x, y) => QUOTE_PRIORITY.indexOf(x.role) - QUOTE_PRIORITY.indexOf(y.role))[0] ?? null;

  return (
    <figure className="mm-note-sheet" aria-label={t("xray.aria")}>
      <div className="mm-note-head">
        <span className="min-w-0 truncate text-[13px] font-medium text-graphite">{t("xray.title")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={open}
          onClick={toggle}
          className={`inline-flex h-8 items-center gap-2 rounded-[6px] border px-2.5 text-[13px] font-medium transition-colors ${
            open ? "border-brick bg-brick-tint text-brick" : "border-line-strong bg-sheet text-ink hover:bg-wash"
          }`}
        >
          <XraySwitchIcon className="h-4 w-4" />
          {t("xray.toggle")}
          <span
            aria-hidden="true"
            className={`relative ml-0.5 inline-block h-3.5 w-6 rounded-full transition-colors ${
              open ? "bg-brick" : "bg-line-strong"
            }`}
          >
            <span
              className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-sheet transition-[left] ${
                open ? "left-3" : "left-0.5"
              }`}
            />
          </span>
        </button>
      </div>

      {demo.rows.map((row) => {
        const cracked = open && row.order === crack.rowOrder;
        return (
          <div key={`${demo.presetId}-${row.order}`}>
            <div className="mm-note-row" data-selected={cracked ? "true" : undefined}>
              <span className="mm-note-num">{row.order}</span>
              <span className={`mm-note-text text-[15px] leading-6 text-ink ${cracked ? "" : "truncate"}`}>{row.title}</span>
              <span className="mm-note-badge">
                {cracked ? (
                  <span className="mm-collision-badge" data-kind={selected ? "aligned" : "plan-split"}>
                    {selected ? (
                      <CheckIcon className="h-3.5 w-3.5" />
                    ) : (
                      <CollisionGlyph kind="plan-split" className="h-3.5 w-3.5" />
                    )}
                    {selected ? t("collision.aligned") : t("collision.plan-split")}
                  </span>
                ) : null}
              </span>
            </div>
            {cracked && selected ? (
              <div className="pb-2">
                <p className="mm-note-patch-line !text-[14px]" data-added="true" key={selected.id}>
                  <span className="min-w-0 flex-1">
                    <span className="mm-added-tag">
                      <CheckIcon className="h-3.5 w-3.5" />
                      {t("xray.added")}
                    </span>{" "}
                    {selected.patchLine}
                  </span>
                </p>
              </div>
            ) : null}
            {cracked ? (
              <div className="mm-xray-crack mm-note-detail space-y-2.5 pt-2" key={demo.presetId}>
                {quote ? <QuoteList items={[quote]} compact /> : null}
                <p className="mm-step-label" style={{ paddingTop: 4 }}>
                  {t("xray.caption")}
                </p>
                <TrackPair
                  meLabel={crack.meTrack.label || t("track.me")}
                  me={crack.meTrack}
                  otherLabel={selected ? t("track.aligned") : crack.otherTrack.label || t("track.other")}
                  other={selected ? selected.resolvedTrack : crack.otherTrack}
                  snapped={Boolean(selected)}
                  stepsLabel={t("track.steps")}
                />
                {selected?.sideCheckBadge ? <p className="mm-side-check">{selected.sideCheckBadge}</p> : null}
                {!selected ? <p className="mm-try-hint">{t("xray.tryHint")}</p> : null}
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("xray.tryHint")}>
                  {crack.counterfactuals.slice(0, 2).map((cf) => {
                    const on = cf.id === pickedId;
                    return (
                      <button
                        key={cf.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          touched.current = true;
                          setPick({ key: demoKey, id: on ? null : cf.id });
                        }}
                        className="mm-cf-chip"
                      >
                        {on ? <CheckIcon className="h-3.5 w-3.5" /> : <span aria-hidden="true">+</span>}
                        {cf.chipLabel.replace(/^\+\s*/, "")}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </figure>
  );
}
