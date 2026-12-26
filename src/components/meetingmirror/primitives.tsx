"use client";

import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { Moment } from "@/lib/meetingmirror";
import type { LikertValue } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  LockIcon,
  UsersIcon,
  XIcon,
} from "./icons";
import { getInitials, TKI_AXES, type WhoTone } from "./lib";

/* ================================================================== */
/* Shared kit                                                          */
/* ================================================================== */

/* ---------------- Button ---------------- */

/** "light" is the one solid action on the dark message card. No variant is red. */
type ButtonVariant = "primary" | "secondary" | "quiet" | "light";
type ButtonSize = "sm" | "md" | "lg";

/**
 * Set orb for the inline arrow or pass a custom trailing glyph.
 */
export function Button({
  variant = "primary",
  size = "md",
  orb,
  leading,
  className = "",
  children,
  type = "button",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  orb?: boolean | ReactNode;
  leading?: ReactNode;
  children: ReactNode;
}) {
  const trailing = orb === true ? <ArrowRightIcon className="h-4 w-4" /> : orb || null;
  return (
    <button
      type={type}
      className={`mm-btn ${className}`}
      data-variant={variant}
      data-size={size}
      {...rest}
    >
      {leading}
      <span>{children}</span>
      {trailing ? (
        <span className="mm-btn-trailing" data-arrow={orb === true ? "true" : undefined} aria-hidden="true">
          {trailing}
        </span>
      ) : null}
    </button>
  );
}

/* ---------------- Switch ---------------- */

/** On/off switch. Name it with `label` or `labelledBy`. */
export function Switch({
  checked,
  onChange,
  label,
  labelledBy,
  describedBy,
  disabled = false,
  className = "",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      className={`mm-switch ${className}`}
      onClick={() => onChange(!checked)}
    />
  );
}

/* ---------------- Chip & eyebrow ---------------- */

/** gap, cut: rose. added: amber, on paper only. ok: emerald, it really happened. */
export type ChipTone = "neutral" | "gap" | "cut" | "added" | "ok" | "accent" | "outline";

export function Chip({
  tone = "neutral",
  dot = false,
  icon,
  className = "",
  children,
  title,
}: {
  tone?: ChipTone;
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`mm-chip ${className}`} data-tone={tone} data-dot={dot ? "true" : undefined} title={title}>
      {icon}
      {children}
    </span>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`mm-eyebrow ${className}`}>{children}</span>;
}

/* ---------------- Avatars ---------------- */

export function Avatar({
  name,
  who = "1",
  size = "md",
  label,
  className = "",
}: {
  name: string;
  who?: WhoTone;
  size?: "sm" | "md" | "lg";
  /** Override the initials (e.g. "A" for anonymised speakers). */
  label?: string;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={`mm-avatar ${className}`} data-who={who} data-size={size}>
      {label ?? getInitials(name)}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = "sm",
  className = "",
}: {
  people: { name: string; who?: WhoTone; label?: string }[];
  max?: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className={`mm-avatar-stack ${className}`}>
      {shown.map((p, i) => (
        <Avatar key={`${p.name}-${i}`} name={p.name} who={p.who ?? "1"} label={p.label} size={size} />
      ))}
      {extra > 0 ? (
        <span className="mm-avatar" data-who="anon" data-size={size} aria-hidden="true">
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

/** Seat initials for one person. "Me" is solid ink. */
export function PersonAvatar({
  name,
  isMe = false,
  size = "md",
  who,
  className = "",
}: {
  name: string;
  isMe?: boolean;
  size?: "sm" | "md";
  who?: WhoTone;
  className?: string;
}) {
  return <Avatar name={name} who={isMe ? "me" : (who ?? "anon")} size={size} className={className} />;
}

/**
 * Public role tag ("PM", "ML engineer"). Public speaker contexts only:
 * seat chips, map tracks, transcript lines. Never inside anonymised team
 * summaries, notes patches, or follow-up messages.
 */
export function RoleTag({ tag, className = "" }: { tag?: string | null; className?: string }) {
  if (!tag || !tag.trim()) return null;
  return <span className={`mm-role-tag ${className}`}>{tag}</span>;
}

/* ---------------- Segmented ---------------- */

/** Segmented control (radio semantics, arrow keys move). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
  className = "",
}: {
  value: T;
  options: { value: T; label: string; title?: string; disabled?: boolean }[];
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    let next = i;
    for (let k = 0; k < options.length; k++) {
      next = (next + step + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    if (next === i || options[next].disabled) return;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div role="radiogroup" aria-label={label} className={`mm-segmented ${className}`} data-size={size}>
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
          disabled={opt.disabled}
          onClick={() => {
            if (!opt.disabled) onChange(opt.value);
          }}
          onKeyDown={(e) => onKey(e, i)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Underlined tabs ---------------- */

/**
 * Quiet underlined tab row (true tab semantics).
 * Panels must carry id `${idBase}-panel-${value}` and aria-labelledby
 * `${idBase}-tab-${value}`; use `tabPanelProps()` for that.
 */
export function Tabs<T extends string>({
  value,
  options,
  onChange,
  label,
  idBase,
  size = "sm",
  className = "",
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  idBase: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (i + 1) % options.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div role="tablist" aria-label={label} className={`mm-segmented mm-tabs ${className}`} data-size={size}>
      {options.map((opt, i) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${idBase}-tab-${opt.value}`}
            aria-selected={on}
            aria-controls={`${idBase}-panel-${opt.value}`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function tabPanelProps(idBase: string, value: string) {
  return {
    role: "tabpanel" as const,
    id: `${idBase}-panel-${value}`,
    "aria-labelledby": `${idBase}-tab-${value}`,
    tabIndex: 0,
  };
}

/* ---------------- The two lenses: Group View and Personal View ---------------- */

export function LensTabs({
  value,
  onChange,
  idBase,
  className = "",
}: {
  value: "group" | "personal";
  onChange: (value: "group" | "personal") => void;
  idBase: string;
  className?: string;
}) {
  const { t } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const options = [
    { value: "group" as const, Icon: UsersIcon, name: t("lens.group"), sub: t("lens.groupSub") },
    { value: "personal" as const, Icon: LockIcon, name: t("lens.personal"), sub: t("lens.personalSub") },
  ];
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const next =
      e.key === "ArrowRight" || e.key === "ArrowLeft" ? 1 - i : e.key === "Home" ? 0 : e.key === "End" ? 1 : null;
    if (next === null) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div role="tablist" aria-label={t("lens.aria")} className={`mm-lens-tabs ${className}`}>
      {options.map(({ value: v, Icon, name, sub }, i) => (
        <button
          key={v}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`${idBase}-tab-${v}`}
          aria-selected={v === value}
          aria-controls={`${idBase}-panel-${v}`}
          tabIndex={v === value ? 0 : -1}
          onClick={() => onChange(v)}
          onKeyDown={(e) => onKey(e, i)}
        >
          <Icon className="h-[18px] w-[18px]" />
          <span className="mm-lens-name">{name}</span>
          <span className="mm-lens-sub">{sub}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Would teammates pick the same? One tap, five points ---------------- */

export type RoomPick = { belief: "same" | "different" | "unsure"; confidence: 50 | 75 | 90 };

const ROOM_STEPS: Array<RoomPick & { key: MessageKey }> = [
  { belief: "same", confidence: 90, key: "room.same90" },
  { belief: "same", confidence: 75, key: "room.same75" },
  { belief: "unsure", confidence: 50, key: "room.unsure50" },
  { belief: "different", confidence: 75, key: "room.different75" },
  { belief: "different", confidence: 90, key: "room.different90" },
];

function roomIndex(pick: RoomPick | null | undefined): number {
  if (!pick) return -1;
  return ROOM_STEPS.findIndex(
    (s) => s.belief === pick.belief && (pick.belief === "unsure" || s.confidence === pick.confidence),
  );
}

/** The wording of a stored pick, e.g. "Surely same". */
export function roomPickKey(pick: RoomPick | null | undefined): MessageKey | null {
  return ROOM_STEPS[roomIndex(pick)]?.key ?? null;
}

/**
 * Arrow keys only move focus here: a pick is final once the results have
 * been seen and can move the page on, so it takes a click, Enter or Space.
 */
export function RoomScale({
  value,
  onChange,
  labelledBy,
  locked = false,
}: {
  value: RoomPick | null;
  onChange: (pick: RoomPick) => void;
  labelledBy: string;
  /** Shows the pick but takes no new one. */
  locked?: boolean;
}) {
  const { t } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const at = roomIndex(value);
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    refs.current[(i + step + ROOM_STEPS.length) % ROOM_STEPS.length]?.focus();
  }
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} aria-disabled={locked || undefined} className="mm-room">
      {ROOM_STEPS.map((s, i) => (
        <button
          key={s.key}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === at}
          tabIndex={i === at || (at < 0 && i === 0) ? 0 : -1}
          aria-disabled={locked || undefined}
          onClick={() => {
            if (!locked) onChange({ belief: s.belief, confidence: s.confidence });
          }}
          onKeyDown={(e) => onKey(e, i)}
        >
          <span className="mm-room-dot" aria-hidden="true">
            {i === at ? <CheckIcon className="h-3 w-3" /> : null}
          </span>
          <span>{t(s.key)}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Option card ---------------- */

/** Tactile choice card. Use inside a `role="radiogroup"` (or alone as a toggle). */
export function OptionCard({
  checked,
  onSelect,
  title,
  desc,
  foot,
  disabled = false,
  mode = "radio",
  className = "",
  ...anchor
}: {
  checked: boolean;
  onSelect: () => void;
  title: ReactNode;
  desc?: ReactNode;
  foot?: ReactNode;
  disabled?: boolean;
  mode?: "radio" | "toggle";
  className?: string;
  "data-anchor"?: string;
  "data-lit"?: "true";
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const a11y =
    mode === "radio" ? { role: "radio" as const, "aria-checked": checked } : { "aria-pressed": checked };
  return (
    <button
      type="button"
      className={`mm-option ${className}`}
      disabled={disabled}
      onClick={onSelect}
      {...a11y}
      {...anchor}
    >
      <span className="mm-option-radio" aria-hidden="true">
        {checked ? <CheckIcon className="h-3 w-3" /> : null}
      </span>
      <span className="mm-option-title">{title}</span>
      {desc ? <span className="mm-option-desc">{desc}</span> : null}
      {foot ? <span className="mm-option-foot">{foot}</span> : null}
    </button>
  );
}

/* ---------------- What was said (no chat chrome) ---------------- */

export type BubbleVariant = "normal" | "cut" | "question" | "me";

export function Bubble({
  name,
  role,
  time,
  onTime,
  timeLabel,
  timePressed,
  variant = "normal",
  tag,
  lit = false,
  as = "div",
  children,
  anchor,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}: {
  name: string;
  role?: string | null;
  time?: string | null;
  onTime?: () => void;
  /** Accessible name for the time button (defaults to the time). */
  timeLabel?: string;
  /** Pressed state for the time button (e.g. "cited"). */
  timePressed?: boolean;
  variant?: BubbleVariant;
  /** Overrides the default tag for cut/question bubbles; pass null to hide it. */
  tag?: ReactNode | null;
  lit?: boolean;
  as?: "div" | "li";
  children: ReactNode;
  anchor?: string;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const { t } = useLang();
  const Tag = as;
  const defaultTag =
    variant === "cut" ? (
      <span className="mm-msg-tag" data-tone="cut">
        {t("bubble.cut")}
      </span>
    ) : variant === "question" ? (
      <span className="mm-msg-tag" data-tone="gap">
        {t("bubble.noAnswer")}
      </span>
    ) : null;
  const tagNode = tag === undefined ? defaultTag : tag;
  return (
    <Tag
      className="mm-msg"
      data-variant={variant}
      data-anchor={anchor}
      data-lit={lit ? "true" : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="min-w-0">
        <div className="mm-msg-meta">
          <span className="mm-msg-name">{name}</span>
          {role ? <RoleTag tag={role} /> : null}
          {time ? (
            onTime ? (
              <button
                type="button"
                className="mm-ts-chip"
                onClick={onTime}
                aria-label={timeLabel}
                aria-pressed={timePressed}
              >
                {time}
              </button>
            ) : (
              <span className="mm-t-ts">{time}</span>
            )
          ) : null}
          {tagNode}
        </div>
        <div className="mm-msg-body">{children}</div>
      </div>
    </Tag>
  );
}

/* ---------------- Doc line (the notes) ---------------- */

export function DocLine({
  children,
  added,
  state,
  className = "",
}: {
  children: ReactNode;
  /** Lines added to this note line. */
  added?: ReactNode[];
  state?: "disputed";
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="mm-docline" data-state={state}>
        {children}
      </div>
      {added?.map((line, i) => (
        <div key={i} className="mm-docline-add">
          {line}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Flow lane (tomorrow morning) ---------------- */

export type FlowTone = "me" | "cut" | "same" | "ghost" | "neutral";
export type FlowStep = { text: string; tone?: FlowTone };

export function FlowLane({
  name,
  role,
  steps,
  className = "",
}: {
  name: string;
  role?: string | null;
  steps: FlowStep[];
  className?: string;
}) {
  const [first, second] = steps;
  return (
    <div className={`mm-flowlane ${className}`}>
      <span className="mm-flowlane-who">
        <span className="min-w-0">
          {name}
          {role ? <small> · {role}</small> : null}
        </span>
      </span>
      <span className="mm-flowlane-track" data-single={second ? undefined : "true"}>
        {first ? (
          <span className="mm-flow-node" data-tone={first.tone ?? "neutral"} data-step="1" title={first.text}>
            <span className="mm-flow-node-num" aria-hidden="true">
              01
            </span>
            <span>{first.text}</span>
          </span>
        ) : null}
        {second ? (
          <>
            <svg className="mm-flow-link" viewBox="0 0 32 12" fill="none" aria-hidden="true">
              <path
                d="M2 6h24"
                pathLength={1}
                stroke="currentColor"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path d="m23 2.5 4 3.5-4 3.5" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="mm-flow-node" data-tone={second.tone ?? "ghost"} data-step="2" title={second.text}>
              <span className="mm-flow-node-num" aria-hidden="true">
                02
              </span>
              <span>{second.text}</span>
            </span>
          </>
        ) : null}
      </span>
    </div>
  );
}

/* ---------------- Bottom bar ---------------- */

export function GlassBar({
  left,
  right,
  top,
  width = "max-w-[760px]",
  sticky = true,
}: {
  left?: ReactNode;
  right?: ReactNode;
  top?: ReactNode;
  width?: string;
  sticky?: boolean;
}) {
  return (
    <div className="mm-glassbar-wrap" data-static={sticky ? undefined : "true"}>
      <div className={`mm-glassbar ${width}`}>
        {top ? <div className="mm-glassbar-top">{top}</div> : null}
        <div className="mm-glassbar-row">
          <div className="flex min-w-0 items-center gap-3">{left}</div>
          <div className="flex shrink-0 items-center gap-2">{right}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Sheet / dialog ---------------- */

/**
 * Slide-over (right on desktop), bottom sheet on phones, or a centred
 * dialog. Escape and scrim close it; focus returns to the opener.
 */
export function Sheet({
  title,
  labelledBy,
  onClose,
  side = "right",
  children,
  footer,
  headerExtra,
}: {
  title: ReactNode;
  labelledBy?: string;
  onClose: () => void;
  side?: "right" | "bottom" | "center";
  children: ReactNode;
  footer?: ReactNode;
  headerExtra?: ReactNode;
}) {
  const { t } = useLang();
  const autoId = useId();
  const titleId = labelledBy ?? `sheet-${autoId}`;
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
    <>
      <div className="mm-scrim" aria-hidden="true" onMouseDown={() => onClose()} />
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="mm-sheet" data-side={side}>
        <div className="mm-sheet-head">
          <h2 id={titleId} className="mm-sheet-title">
            {title}
          </h2>
          <div className="flex shrink-0 items-center gap-1">
            {headerExtra}
            <button ref={closeRef} type="button" onClick={onClose} aria-label={t("common.close")} className="mm-icon-btn">
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mm-sheet-body score-scroll">{children}</div>
        {footer ? <div className="mm-sheet-foot">{footer}</div> : null}
      </div>
    </>
  );
}

/** Back-compat modal dialog (centred sheet). */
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
  return (
    <Sheet title={title} labelledBy={labelledBy} onClose={onClose} side="center" footer={footer}>
      {children}
    </Sheet>
  );
}

/* ---------------- Disclosure, copy, likert ---------------- */

/**
 * Disclosure card. Default: its own quiet surface. `inset`: a divider-
 * topped fold inside another surface (sheets, note footers).
 */
export function Fold({
  title,
  meta,
  defaultOpen = false,
  inset = false,
  id,
  className = "",
  children,
}: {
  title: ReactNode;
  meta?: ReactNode;
  defaultOpen?: boolean;
  inset?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} id={id} className={`mm-fold ${className}`} data-inset={inset ? "true" : undefined}>
      <summary className="mm-fold-sum">
        <span className="mm-fold-title">
          <span className="min-w-0 truncate">{title}</span>
        </span>
        <span className="mm-fold-meta">
          {meta}
          <ChevronDownIcon className="mm-fold-chev h-4 w-4" />
        </span>
      </summary>
      <div className="mm-fold-body">{children}</div>
    </details>
  );
}

/** Choice group (radio semantics). */
export function Pills<T extends string>({
  value,
  options,
  onChange,
  label,
  labelledBy,
  className = "",
}: {
  value: T | null;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = options.findIndex((o) => o.value === value);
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
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className={`mm-pills ${className}`}>
      {options.map((opt, i) => (
        <button
          key={opt.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          tabIndex={i === idx || (idx < 0 && i === 0) ? 0 : -1}
          title={opt.title}
          onClick={() => onChange(opt.value)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {opt.value === value ? <CheckIcon className="h-3.5 w-3.5" /> : null}
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/** Copy button with a "copied" state owned by the caller. */
export function CopyButton({
  label,
  copiedLabel,
  copied,
  onClick,
  disabled = false,
  variant = "primary",
  size = "sm",
  className = "",
}: {
  label: string;
  copiedLabel: string;
  copied: boolean;
  onClick: () => void;
  disabled?: boolean;
  variant?: "primary" | "ghost" | "light";
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`mm-btn ${className}`}
      data-variant={variant === "ghost" ? "secondary" : variant}
      data-size={size}
    >
      {copied ? <CheckIcon className="h-4 w-4" /> : null}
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
    <div className="space-y-2">
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-7 gap-1.5">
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
            className={`h-11 rounded-[10px] text-[15px] font-bold tabular-nums disabled:cursor-not-allowed disabled:opacity-50 ${
              value === v
                ? "bg-ink text-white"
                : "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--hair-3)] hover:bg-accent-tint"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{t("probe.low")}</span>
        <span>{t("probe.high")}</span>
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
    <details className="group border-t border-hair [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[13px] text-muted hover:text-ink">
        {t("dynamics.summary")}
        <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 pb-4 text-[13px] text-ink-2">
        <div className="flex flex-wrap gap-1.5">
          {ipaFunctions.map((fn) => (
            <Chip key={fn}>{fn}</Chip>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-medium text-ink">
            {t("dynamics.conflict")} <span className="text-xs text-muted">({tkiMode})</span>
          </p>
          {(
            [
              [t("dynamics.assertive"), axes.assertive],
              [t("dynamics.cooperative"), axes.cooperative],
            ] as const
          ).map(([label, v]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{label}</span>
                <span className="tabular-nums">{Math.round(v * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-sunken-2">
                <div className="h-full bg-accent" style={{ width: `${Math.round(v * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="leading-6">{tkiDyadPattern}</p>
        <p className="text-muted">
          {t("dynamics.confidence")} · <span>{confidence}</span>
        </p>
      </div>
    </details>
  );
}
