"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type {
  AttendeeProfile,
  MeetingBrief,
  PresetBriefBundle,
} from "@/lib/ledger";
import { ArrowRightIcon, BriefIcon, ClockIcon, EyeIcon, XIcon } from "./icons";
import { PersonAvatar, RoleTag } from "./primitives";

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function BriefFacts({ brief, compact = false }: { brief: MeetingBrief; compact?: boolean }) {
  const { t } = useLang();
  const facts: [string, string][] = [
    [t("brief.goal"), brief.goal],
    [t("brief.decisionNeeded"), brief.decisionNeeded],
  ];
  return (
    <dl className={compact ? "space-y-3" : "grid gap-3"}>
      {facts
        .filter(([, v]) => v && v.trim())
        .map(([label, value]) => (
          <div key={label} className="space-y-0.5">
            <dt className="text-xs font-medium text-zinc-500">{label}</dt>
            <dd className={`leading-6 text-zinc-200 ${compact ? "text-[13px]" : "text-sm"}`}>
              {value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Home variant — one example meeting card                              */
/* ------------------------------------------------------------------ */

export function MeetingBriefHomeCard({
  bundle,
  selected,
  onSelect,
  onStart,
  allowSkim,
  onSkimOpened,
  footnote,
}: {
  bundle: PresetBriefBundle;
  selected: string;
  onSelect: (name: string) => void;
  onStart: (name: string) => void;
  allowSkim: boolean;
  onSkimOpened?: () => void;
  footnote?: ReactNode;
}) {
  const { t } = useLang();
  const { brief, attendees } = bundle;
  const [skimOpen, setSkimOpen] = useState(false);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedProfile =
    attendees.find((a) => isSameName(a.name, selected)) ?? attendees[0];
  const groupId = `brief-attendees-${bundle.presetId}`;

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let next: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (idx + 1) % attendees.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (idx - 1 + attendees.length) % attendees.length;
    }
    if (next !== null) {
      event.preventDefault();
      onSelect(attendees[next].name);
      refs.current[next]?.focus();
    }
  }

  return (
    <article className="mm-card flex flex-col gap-5 p-5 sm:p-6">
      <header className="space-y-2">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5">
            {brief.categoryLabel}
          </span>
          <span className="inline-flex items-center gap-1 text-zinc-500">
            <ClockIcon className="h-3 w-3" />
            {brief.durationLabel}
          </span>
        </p>
        <h3 className="text-lg font-semibold leading-snug text-[#F4F5F7]">{brief.title}</h3>
        <p className="text-sm leading-6 text-zinc-400">{brief.contextLine}</p>
      </header>

      <BriefFacts brief={brief} />

      {brief.sceneSynopsis.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-500">{t("brief.situation")}</p>
          <ul className="space-y-1 text-[13px] leading-6 text-zinc-300">
            {brief.sceneSynopsis.slice(0, 3).map((line) => (
              <li key={line} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-zinc-500"
                />
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-2">
        <p id={groupId} className="text-xs font-medium text-zinc-500">
          {t("brief.attendeesPick")}
        </p>
        <div role="radiogroup" aria-labelledby={groupId} className="space-y-1.5">
          {attendees.map((person, idx) => {
            const active = isSameName(person.name, selectedProfile?.name ?? "");
            const suggested = isSameName(person.name, bundle.defaultFocus);
            return (
              <button
                key={person.name}
                ref={(el) => {
                  refs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => onSelect(person.name)}
                onKeyDown={(e) => handleKey(e, idx)}
                className={`mm-focus flex w-full items-center gap-3 rounded-[12px] border px-3 py-2 text-left transition-colors ${
                  active
                    ? "border-[#F4F5F7]/60 bg-white/[0.06]"
                    : "border-white/[0.06] hover:border-white/20 hover:bg-white/[0.02]"
                }`}
              >
                <PersonAvatar name={person.name} index={idx} isMe={active} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-medium text-[#F4F5F7]">{person.name}</span>
                    <RoleTag tag={person.roleTag} />
                    {suggested ? (
                      <span className="text-xs text-orange-300/90">{t("brief.recommended")}</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-zinc-500">
                    {person.stake}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {selectedProfile?.seatHint ? (
          <p className="rounded-[10px] bg-white/[0.03] px-3 py-2 text-xs leading-5 text-zinc-400">
            <span className="font-medium text-zinc-300">{t("brief.seatLabel")} · </span>
            {selectedProfile.seatHint}
          </p>
        ) : null}
      </div>

      <div className="mt-auto space-y-2">
        <button
          type="button"
          onClick={() => onStart(selectedProfile?.name ?? selected)}
          className="mm-cta mm-focus w-full !rounded-full"
        >
          {t("brief.startAs", { name: selectedProfile?.name ?? selected })}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
        {allowSkim ? (
          <button
            type="button"
            onClick={() => {
              setSkimOpen(true);
              onSkimOpened?.();
            }}
            className="mm-cta-ghost mm-focus w-full !rounded-full !text-sm"
          >
            <EyeIcon className="h-3.5 w-3.5" />
            {t("brief.sceneOpen")}
          </button>
        ) : null}
        {footnote ? <p className="text-center text-xs text-zinc-500">{footnote}</p> : null}
      </div>

      {skimOpen ? (
        <SceneSkimDialog
          bundle={bundle}
          focusName={selectedProfile?.name ?? selected}
          onClose={() => setSkimOpen(false)}
          onStart={() => {
            setSkimOpen(false);
            onStart(selectedProfile?.name ?? selected);
          }}
        />
      ) : null}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 30-second scene skim (example only; never in C1/C2 participant runs) */
/* ------------------------------------------------------------------ */

function SceneSkimDialog({
  bundle,
  focusName,
  onClose,
  onStart,
}: {
  bundle: PresetBriefBundle;
  focusName: string;
  onClose: () => void;
  onStart: () => void;
}) {
  const { t } = useLang();
  const closeRef = useRef<HTMLButtonElement>(null);
  const roleOf = new Map(bundle.attendees.map((a) => [a.name.toLowerCase(), a.roleTag]));
  const turns = bundle.sampleTurns
    .filter((turn) => !turn.isMinimalResponse)
    .slice(0, 8);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`skim-title-${bundle.presetId}`}
        className="mm-popover flex max-h-[88dvh] w-full max-w-[600px] flex-col overflow-hidden !rounded-b-none sm:!rounded-[16px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="space-y-1">
            <h2
              id={`skim-title-${bundle.presetId}`}
              className="text-base font-semibold text-[#F4F5F7]"
            >
              {t("brief.sceneTitle")}
            </h2>
            <p className="text-[13px] text-zinc-400">{bundle.brief.title}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("kbd.close")}
            className="mm-focus rounded-[8px] p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <ol className="score-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {turns.map((turn) => (
            <li key={turn.id} className="space-y-1">
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                <span className="font-mono tabular-nums text-zinc-500">{turn.timestamp}</span>
                <span className="font-medium text-zinc-200">{turn.speaker}</span>
                <RoleTag tag={roleOf.get(turn.speaker.toLowerCase())} />
              </p>
              <p className="mm-bubble mm-bubble-other !max-w-none text-[13px] leading-6">
                {turn.text}
              </p>
            </li>
          ))}
        </ol>

        <div className="space-y-3 border-t border-white/[0.06] px-5 py-4">
          <p className="text-xs leading-5 text-zinc-400">{t("brief.sceneNote")}</p>
          <button type="button" onClick={onStart} className="mm-cta mm-focus w-full">
            {t("brief.sceneStartAs", { name: focusName })}
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rail variant — compact sticky brief for Step 2 / Step 3              */
/* ------------------------------------------------------------------ */

export function MeetingBriefRail({
  brief,
  attendees,
  focusName,
  footer,
  className = "",
}: {
  brief: MeetingBrief;
  attendees: AttendeeProfile[];
  focusName: string;
  footer?: ReactNode;
  className?: string;
}) {
  const { t } = useLang();
  const me = attendees.find((a) => isSameName(a.name, focusName));

  return (
    <aside aria-labelledby="brief-rail-title" className={`mm-brief-rail flex flex-col gap-4 ${className}`}>
      <header className="space-y-1">
        <h2 id="brief-rail-title" className="mm-rail-title inline-flex items-center gap-2">
          <BriefIcon className="h-3.5 w-3.5 text-zinc-400" />
          {t("brief.paneTitle")}
        </h2>
        <p className="mm-rail-purpose">{t("brief.panePurpose")}</p>
      </header>

      <div className="space-y-1">
        <p className="text-[13px] font-semibold leading-5 text-[#F4F5F7]">{brief.title}</p>
        <p className="text-xs text-zinc-500">
          {brief.categoryLabel} · {brief.durationLabel}
        </p>
      </div>

      <BriefFacts brief={brief} compact />

      <div className="rounded-[10px] border border-sky-400/25 bg-sky-500/[0.07] px-3 py-2">
        <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-sky-100">
          {t("brief.youAre", { name: focusName, role: me?.roleTag || t("brief.roleUnset") })}
        </p>
        {me?.stake ? <p className="mt-0.5 text-xs leading-5 text-sky-200/70">{me.stake}</p> : null}
      </div>

      {attendees.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-500">{t("brief.attendeesShort")}</p>
          <ul className="space-y-1.5">
            {attendees.map((person, idx) => {
              const isMe = isSameName(person.name, focusName);
              return (
                <li key={person.name} className="flex items-start gap-2">
                  <PersonAvatar name={person.name} index={idx} isMe={isMe} size="sm" />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-zinc-200">
                      {person.name}
                      <RoleTag tag={person.roleTag} />
                    </p>
                    {person.stake ? (
                      <p className="text-xs leading-5 text-zinc-500">{person.stake}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {footer}
    </aside>
  );
}
