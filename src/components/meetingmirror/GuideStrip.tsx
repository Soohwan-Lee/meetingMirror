"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import { CheckIcon, XIcon } from "./icons";

/*
 * Three short steps beside the tabs, for a first visit. Only the current one is
 * shown, and pressing it takes the reader there; nothing points, covers or blocks. General mode only: study
 * sessions never mount it, so they never touch its storage key either.
 */

const STORAGE_KEY = "meetingmirror:guide";

type GuideState = { dismissed: boolean; personalSeen: boolean };

const FRESH: GuideState = { dismissed: false, personalSeen: false };
const listeners = new Set<() => void>();
let cached: GuideState | null = null;

function readGuide(): GuideState {
  if (cached) return cached;
  let state = FRESH;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null") as Partial<GuideState> | null;
    if (saved) state = { dismissed: saved.dismissed === true, personalSeen: saved.personalSeen === true };
  } catch {
    // Blocked or damaged storage: the guide simply starts over.
  }
  cached = state;
  return state;
}

function writeGuide(patch: Partial<GuideState>) {
  cached = { ...readGuide(), ...patch };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Kept in memory for this page only.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

type StepId = "fix" | "personal" | "send";

const STEP_KEY: Record<StepId, MessageKey> = {
  fix: "guide.fix",
  personal: "guide.personal",
  send: "guide.send",
};

export function GuideStrip({
  guessedFirst,
  fixed,
  inPersonal,
  onFix,
  onPersonal,
  onSend,
}: {
  /** At least one guess was made before the results, so the reader lands in Personal View. */
  guessedFirst: boolean;
  /** At least one missing condition has been filled in. */
  fixed: boolean;
  /** Personal View is on screen right now. */
  inPersonal: boolean;
  onFix: () => void;
  onPersonal: () => void;
  onSend: () => void;
}) {
  const { t } = useLang();
  const state = useSyncExternalStore<GuideState | null>(subscribe, readGuide, () => null);
  const seen = state?.personalSeen ?? false;

  useEffect(() => {
    if (inPersonal && !seen) writeGuide({ personalSeen: true });
  }, [inPersonal, seen]);

  if (!state || state.dismissed) return null;

  const order: StepId[] = guessedFirst ? ["personal", "fix", "send"] : ["fix", "personal", "send"];
  const done: Record<StepId, boolean> = { fix: fixed, personal: seen, send: false };
  const go: Record<StepId, () => void> = { fix: onFix, personal: onPersonal, send: onSend };
  const current = order.find((id) => !done[id]);

  return (
    <nav className="mm-guide" aria-label={t("guide.aria")}>
      <ol className="mm-guide-steps">
        {order.map((id, i) => (
          <li key={id} data-done={done[id] ? "true" : undefined} data-current={id === current ? "true" : undefined}>
            <button type="button" aria-current={id === current ? "step" : undefined} onClick={go[id]}>
              <span className="mm-guide-num" aria-hidden="true">
                {done[id] ? <CheckIcon className="h-3 w-3" /> : i + 1}
              </span>
              <span className="mm-guide-count" aria-hidden="true">
                {i + 1}/{order.length}
              </span>
              <span>{t(STEP_KEY[id])}</span>
              {done[id] ? <span className="sr-only">({t("guide.done")})</span> : null}
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="mm-icon-btn mm-guide-close"
        aria-label={t("guide.close")}
        onClick={() => {
          writeGuide({ dismissed: true });
          requestAnimationFrame(() =>
            document.getElementById(inPersonal ? "lens-tab-personal" : "lens-tab-group")?.focus(),
          );
        }}
      >
        <XIcon className="h-4 w-4" />
      </button>
    </nav>
  );
}
