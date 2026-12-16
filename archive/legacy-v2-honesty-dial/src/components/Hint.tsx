"use client";

import { useId, useState, type ReactNode } from "react";

type HintProps = {
  label: string;
  children: ReactNode;
  align?: "center" | "right";
};

type InfoNoteProps = {
  children: ReactNode;
  icon?: string;
  tone?: "sunken" | "accent";
};

export function Hint({ label, children, align = "center" }: HintProps) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();

  return (
    <span
      className="group relative inline-flex align-middle"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        aria-expanded={open}
        aria-label={label}
        aria-describedby={popoverId}
        className="inline-flex size-5 items-center justify-center rounded-full border border-line bg-sunken text-[11px] font-semibold leading-none text-muted shadow-xs transition duration-150 ease-rm hover:border-line-strong hover:text-ink focus-visible:text-ink"
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        type="button"
      >
        ?
      </button>
      <span
        className={`pointer-events-none absolute top-7 z-30 w-[min(17rem,calc(100vw-2rem))] rounded-lg border border-line bg-overlay px-3 py-2 text-left text-xs leading-5 font-normal tracking-normal text-secondary opacity-0 shadow-md transition duration-150 ease-rm group-hover:opacity-100 group-focus-within:opacity-100 ${
          open ? "opacity-100" : ""
        } ${
          align === "right"
            ? "right-0"
            : "left-1/2 -translate-x-1/2 sm:left-1/2 sm:right-auto"
        }`}
        id={popoverId}
        role="tooltip"
      >
        {children}
      </span>
    </span>
  );
}

export function InfoNote({ children, icon = "i", tone = "sunken" }: InfoNoteProps) {
  return (
    <p
      className={`flex items-start gap-2 rounded-lg px-4 py-3 text-sm leading-6 ${
        tone === "accent" ? "bg-accent-soft text-accent-ink" : "bg-sunken text-secondary"
      }`}
    >
      <span className="mt-0.5 text-xs font-semibold" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </p>
  );
}
