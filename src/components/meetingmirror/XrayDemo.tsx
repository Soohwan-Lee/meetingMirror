"use client";

import { useEffect, useRef, useState } from "react";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { CollisionGlyph, XraySwitchIcon } from "./icons";
import { TrackPair } from "./primitives";

/*
 * Home demo: an ordinary 3-line meeting summary. One switch X-rays it —
 * row 1 cracks open to show the two conditions nobody wrote down and the
 * two plans people walked out with. Opens once by itself after 1.2s
 * (immediately under reduced motion); every manual toggle is recorded.
 */
export function XrayDemo() {
  const { t } = useLang();
  const { recordXrayDemoToggled } = useMeetingMirror();
  const [open, setOpen] = useState(false);
  const touched = useRef(false);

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

  const lines = [t("xray.line1"), t("xray.line2"), t("xray.line3")];

  return (
    <figure className="mm-note-sheet" aria-label={t("xray.aria")}>
      <div className="mm-note-head">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-stone-2" />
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

      {lines.map((line, idx) => {
        const cracked = open && idx === 0;
        return (
          <div key={idx}>
            <div className="mm-note-row" data-selected={cracked ? "true" : undefined}>
              <span className="mm-note-num">{idx + 1}</span>
              <span className="mm-note-text text-[15px] text-ink">{line}</span>
              <span className="mm-note-badge">
                {cracked ? (
                  <span className="mm-collision-badge" data-kind="plan-split">
                    <CollisionGlyph kind="plan-split" className="h-3.5 w-3.5" />
                    {t("xray.badge")}
                  </span>
                ) : null}
              </span>
            </div>
            {cracked ? (
              <div className="mm-xray-crack mm-note-detail pt-2">
                <div>
                  <div className="mm-gap-line">
                    <span className="mm-ts-chip !cursor-default">04:32</span>
                    <span>{t("xray.gap1")}</span>
                  </div>
                  <div className="mm-gap-line">
                    <span className="mm-ts-chip !cursor-default">05:22</span>
                    <span>{t("xray.gap2")}</span>
                  </div>
                </div>
                <TrackPair
                  className="mt-2"
                  meLabel={t("track.me")}
                  me={{ firstStep: t("xray.me1"), secondStep: t("xray.me2") }}
                  otherLabel={t("track.other")}
                  other={{ firstStep: t("xray.other1"), secondStep: t("xray.other2") }}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </figure>
  );
}
