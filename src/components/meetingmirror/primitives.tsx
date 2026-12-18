"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { Moment } from "@/lib/meetingmirror";
import type { LikertValue } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon, CopyIcon, XIcon } from "./icons";
import { getInitials, TKI_AXES } from "./lib";

/* ------------------------------------------------------------------ */
/* Paper & Ink primitives. One sheet surface, hairlines, ink controls. */
/* ------------------------------------------------------------------ */

/** Round initials avatar. "Me" is the blue pencil; everyone else is ink on wash. */
export function PersonAvatar({
  name,
  isMe = false,
  size = "md",
  className = "",
}: {
  name: string;
  isMe?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const dims = size === "sm" ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-xs";
  const tone = isMe
    ? "bg-pencil text-white"
    : "bg-wash text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims} ${tone} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

/**
 * Public role tag ("PM", "ML engineer"). Public speaker contexts only:
 * seat chips, map tracks, transcript lines. Never inside anonymized team
 * summaries, notes patches, or follow-up messages.
 */
export function RoleTag({ tag, className = "" }: { tag?: string | null; className?: string }) {
  if (!tag || !tag.trim()) return null;
  return <span className={`mm-role-tag ${className}`}>{tag}</span>;
}

/** Segmented control (radio semantics). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
  className = "",
}: {
  value: T;
  options: { value: T; label: string; title?: string }[];
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + options.length) % options.length;
    if (next === null) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div role="radiogroup" aria-label={label} className={`mm-seg ${className}`}>
      {options.map((opt, i) => (
        <button
          key={opt.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          tabIndex={i === idx ? 0 : -1}
          title={opt.title}
          onClick={() => onChange(opt.value)}
          onKeyDown={(e) => onKey(e, i)}
          className={size === "sm" ? "!min-h-7 !px-2 !text-xs" : ""}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/** Quiet one-line disclosure row (Step 4 "more", Step 2 optional extras). */
export function MoreRow({
  title,
  meta,
  defaultOpen = false,
  children,
  id,
}: {
  title: string;
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  id?: string;
}) {
  return (
    <details open={defaultOpen} className="group [&_summary::-webkit-details-marker]:hidden" id={id}>
      <summary className="mm-more-row cursor-pointer list-none select-none hover:text-ink">
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-3 text-[13px] text-graphite">
          {meta}
          <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="pb-6 pt-2">{children}</div>
    </details>
  );
}

/** Sticky action bar — the screen's single primary action lives here. */
export function BottomBar({
  back,
  middle,
  action,
  top,
  width = "max-w-[760px]",
}: {
  back?: { label: string; onClick: () => void };
  middle?: ReactNode;
  action?: ReactNode;
  /** Optional line above the bar (e.g. the Step 2 plan strip). */
  top?: ReactNode;
  width?: string;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-12 border-t border-line-strong bg-paper/95 px-4 py-3 shadow-[0_-4px_16px_rgba(20,20,19,0.04)] backdrop-blur-sm sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
      {top ? <div className={`mx-auto mb-2.5 ${width}`}>{top}</div> : null}
      <div className={`mx-auto flex items-center justify-between gap-3 ${width}`}>
        {back ? (
          <button type="button" onClick={back.onClick} className="mm-cta-ghost !min-h-10 !px-3 !text-sm">
            <ArrowLeftIcon className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">{back.label}</span>
          </button>
        ) : (
          <span />
        )}
        <div className="flex min-w-0 items-center gap-3">
          {middle ? <span className="truncate text-[13px] tabular-nums text-graphite">{middle}</span> : null}
          {action}
        </div>
      </div>
    </div>
  );
}

/** Copy button with a two-second "copied" state, owned by the caller. */
export function CopyButton({
  label,
  copiedLabel,
  copied,
  onClick,
  disabled = false,
  variant = "primary",
}: {
  label: string;
  copiedLabel: string;
  copied: boolean;
  onClick: () => void;
  disabled?: boolean;
  variant?: "primary" | "ghost";
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`${variant === "primary" ? "mm-cta" : "mm-cta-ghost"} !min-h-10 !text-sm`}
    >
      {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

/** 1–7 scale used only by research probes. */
export function LikertScale({
  labelId,
  value,
  onChange,
  disabled = false,
}: {
  labelId: string;
  value: LikertValue | null;
  onChange: (v: LikertValue) => void;
  disabled?: boolean;
}) {
  const { t } = useLang();
  const values: LikertValue[] = [1, 2, 3, 4, 5, 6, 7];
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div className="space-y-1.5">
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-7 gap-1">
        {values.map((v, i) => (
          <button
            key={v}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === v}
            tabIndex={value === v || (value === null && i === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(v)}
            onKeyDown={(e) => {
              let next = -1;
              if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(6, i + 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, i - 1);
              if (next < 0) return;
              e.preventDefault();
              onChange(values[next]);
              refs.current[next]?.focus();
            }}
            className={`h-9 rounded-[6px] border text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              value === v
                ? "border-ink bg-ink font-semibold text-white"
                : "border-line-strong bg-sheet text-ink-2 hover:border-ink"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-stone">
        <span>{t("probe.low")}</span>
        <span>{t("probe.high")}</span>
      </div>
    </div>
  );
}

/** Modal dialog on a light scrim; Escape closes and focus returns. */
export function Dialog({
  title,
  labelledBy,
  onClose,
  children,
  footer,
}: {
  title: string;
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useLang();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/30 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="mm-popover flex max-h-[88dvh] w-full max-w-[560px] flex-col overflow-hidden !rounded-b-none sm:!rounded-[10px]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 id={labelledBy} className="text-[15px] font-semibold text-ink">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-[6px] p-1.5 text-graphite hover:bg-wash hover:text-ink"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="score-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>
  );
}

/**
 * Research-only analysis details. Theory labels (IPA / TKI) live only here,
 * collapsed by default, and only when research mode is on (FIT invariant).
 */
export function InteractionDynamicsPanel({ moment }: { moment: Moment }) {
  const { ipaFunctions, tkiMode, tkiDyadPattern, confidence } = moment.internalAnalysis;
  const { t } = useLang();
  const axes = TKI_AXES[tkiMode] ?? TKI_AXES.mixed;
  return (
    <details className="group border-t border-line [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[13px] text-graphite hover:text-ink">
        {t("dynamics.summary")}
        <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 pb-4 text-[13px] text-ink-2">
        <div className="flex flex-wrap gap-1.5">
          {ipaFunctions.map((fn) => (
            <span key={fn} className="mm-mark">
              {fn}
            </span>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-medium text-ink">
            {t("dynamics.conflict")} <span className="font-mono text-xs text-stone">({tkiMode})</span>
          </p>
          {(
            [
              [t("dynamics.assertive"), axes.assertive],
              [t("dynamics.cooperative"), axes.cooperative],
            ] as const
          ).map(([label, v]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-xs text-graphite">
                <span>{label}</span>
                <span className="font-mono tabular-nums">{Math.round(v * 100)}%</span>
              </div>
              <div className="h-1 w-full rounded-[2px] bg-wash-2">
                <div className="h-full rounded-[2px] bg-ink" style={{ width: `${Math.round(v * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="leading-6">{tkiDyadPattern}</p>
        <p className="text-graphite">
          {t("dynamics.confidence")} · <span className="font-mono">{confidence}</span>
        </p>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* 2-track strip — "my plan" vs "the other premise", one pin where     */
/* they collide. When a counterfactual is chosen the other lane snaps   */
/* to forest and the pin disappears.                                    */
/* ------------------------------------------------------------------ */

export type TrackSteps = { firstStep: string; secondStep?: string };

function TrackLane({ steps, tone, pin }: { steps: TrackSteps; tone: string; pin: boolean }) {
  return (
    <div className="mm-track-lane">
      <span className="mm-track-bar" data-tone={tone} style={{ flex: "1 1 50%" }} title={steps.firstStep}>
        {steps.firstStep}
      </span>
      {steps.secondStep ? <span className="mm-track-arrow" aria-hidden="true">→</span> : null}
      {steps.secondStep ? (
        <span
          className="mm-track-bar"
          data-tone={tone === "me" ? "ghost" : tone}
          style={{ flex: "1 1 50%" }}
          title={steps.secondStep}
        >
          {steps.secondStep}
        </span>
      ) : null}
      {pin ? <span aria-hidden="true" className="mm-track-pin" style={{ left: "50%" }} /> : null}
    </div>
  );
}

export function TrackPair({
  meLabel,
  me,
  otherLabel,
  other,
  snapped = false,
  stepsLabel,
  className = "",
}: {
  meLabel: string;
  me: TrackSteps;
  otherLabel: string;
  other: TrackSteps;
  snapped?: boolean;
  /** Optional "Step 1 → Step 2" column hint shown above the lanes. */
  stepsLabel?: string;
  className?: string;
}) {
  return (
    <div className={`mm-track-pair ${className}`} data-snapped={snapped ? "true" : "false"}>
      {stepsLabel ? (
        <>
          <span aria-hidden="true" />
          <span className="mm-track-steps" aria-hidden="true">
            {stepsLabel}
          </span>
        </>
      ) : null}
      <span className="mm-track-label" data-track="me">
        {meLabel}
      </span>
      <TrackLane steps={me} tone="me" pin />
      <span className="mm-track-label">{otherLabel}</span>
      <TrackLane steps={other} tone={snapped ? "aligned" : "other"} pin />
    </div>
  );
}
