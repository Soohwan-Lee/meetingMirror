"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import {
  evaluateRowRepairState,
  type DecisionLedgerRow,
  type RowCollisionResult,
  type RowRepairEvaluation,
} from "@/lib/ledger";
import { evaluateLiveMinutesRewrite, type LiveRedlineEvaluation } from "@/lib/continuity";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, LockIcon, XIcon } from "./icons";
import { LineReview } from "./LineReview";
import { writeClipboard } from "./lib";
import { ProposalText } from "./marks";
import { Button } from "./primitives";
import { useSpeakerMask } from "./SummaryDocument";
import { useMinutesPatch } from "./useMinutesPatch";

/*
 * Step 2, general mode: the notes as one document.
 *   Toolbar   title, how many lines are still to check, previous/next, the
 *             preview toggle and the one primary button (copy the notes).
 *   Document  every decision line in order. Underneath a line sits whatever
 *             will be copied with it: a question, or a draft marked as a draft.
 *   Drawer    one line under review (LineReview), or the exact copied text.
 * A line's state comes from the ledger's own verification, never from a click
 * alone: only a real team recheck is shown as rechecked.
 */

export type LineState = "clear" | "open" | "draft" | "conflict" | "self" | "verified";

export type NoteLine = {
  row: DecisionLedgerRow;
  collision: RowCollisionResult | null;
  evaluation: RowRepairEvaluation | null;
  state: LineState;
  /** The reader's own wording, when it really differs from the notes. */
  rewrite: string | null;
  live: LiveRedlineEvaluation | null;
  question: string | null;
  /** Why the wording works against itself, when it does. It outranks a mark made by hand. */
  clash: string | null;
  /** Something in this line can be read two ways, whether or not it is handled yet. */
  reviewable: boolean;
};

type View = { mode: "closed" | "review" | "preview"; rowId: string | null };

const WIDE = "(min-width: 1100px)";
const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const readWide = () => window.matchMedia(WIDE).matches;

export function NotesWorkspace() {
  const router = useRouter();
  const { t, lang } = useLang();
  const {
    presetId,
    decisionLedger,
    orderedRowCollisions,
    selectedCounterfactuals,
    customMinutesRewrites,
    attachedQuestions,
    rowVerificationStates,
    meetingBrief,
    isNotesOnlySession,
    setDecisionResolution,
    recordRepairCopy,
  } = useMeetingMirror();
  const { mask } = useSpeakerMask();
  const { unifiedText, questionsOnlyText } = useMinutesPatch();
  const wide = useSyncExternalStore(subscribeWide, readWide, () => true);

  const lines = useMemo<NoteLine[]>(() => {
    const byRow = new Map(orderedRowCollisions.map((c) => [c.rowId, c]));
    return decisionLedger.map((row) => {
      const collision = byRow.get(row.id) ?? null;
      const draft = customMinutesRewrites[row.id];
      const live = draft?.trim()
        ? evaluateLiveMinutesRewrite({ presetId, row, draftText: draft, lang })
        : null;
      const rewrite = live?.isEdited ? draft.trim() : null;
      // The reader's own wording outranks sentences picked earlier.
      const evaluation = collision
        ? evaluateRowRepairState({
            row,
            collision,
            selectedCounterfactuals: rewrite ? {} : selectedCounterfactuals,
            lang,
          })
        : null;
      const picked = (evaluation?.activePatches.length ?? 0) > 0;
      const question = !rewrite && !picked ? attachedQuestions[row.id]?.trim() || null : null;
      const stage = rowVerificationStates[row.id]?.stage ?? "open";
      const reviewable = row.openConditions.length > 0;
      // Checked before any mark made by hand: closing a line never hides a wording that skips its own check.
      // The ledger keeps a closed line at "open" only when something in it still blocks.
      const contradicted = Boolean(rewrite && live?.hasContradiction);
      const clashing =
        contradicted ||
        Boolean(evaluation?.hasInternalOrderConflict) ||
        (row.resolution.status === "resolved" && stage === "open");
      const clash = !clashing
        ? null
        : contradicted && live
          ? live.statusLabel
          : evaluation?.conflictNotice || t("mirror.conflictNote");
      const state: LineState = clashing
        ? "conflict"
        : stage === "recheck-verified"
          ? "verified"
          : stage === "self-marked"
            ? "self"
            : question || ((rewrite || picked) && stage === "model-aligned")
              ? "draft"
              : reviewable || rewrite
                ? "open"
                : "clear";
      return { row, collision, evaluation, state, rewrite, live, question, clash, reviewable };
    });
  }, [
    decisionLedger,
    orderedRowCollisions,
    customMinutesRewrites,
    selectedCounterfactuals,
    attachedQuestions,
    rowVerificationStates,
    presetId,
    lang,
    t,
  ]);

  const toReview = lines.filter((l) => l.reviewable || l.state === "conflict");
  const left = lines.filter((l) => l.state === "open" || l.state === "conflict").length;

  // Wide screens open on the first line to check and stay there until the reader moves.
  const [firstId] = useState(() => (lines.find((l) => l.state === "open" || l.state === "conflict") ?? toReview[0])?.row.id ?? null);
  const [chosen, setChosen] = useState<View | null>(null);
  const view: View =
    chosen ?? (wide && firstId ? { mode: "review", rowId: firstId } : { mode: "closed", rowId: null });
  const active = view.mode === "review" ? lines.find((l) => l.row.id === view.rowId) ?? null : null;
  // Which open point of the line is on screen. The badge above it names the same one.
  const [point, setPoint] = useState<{ rowId: string; index: number } | null>(null);
  const pointIndex = active && point?.rowId === active.row.id ? point.index : 0;
  const previewing = view.mode === "preview";
  const open = previewing || active !== null;

  const drawerRef = useRef<HTMLElement>(null);
  const drawerTitleRef = useRef<HTMLHeadingElement>(null);
  const previewBtnRef = useRef<HTMLButtonElement>(null);

  const [copied, setCopied] = useState<{ what: "notes" | "questions"; text: string } | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const shownCopied = copied?.text === unifiedText ? copied.what : null;

  function focusDrawer() {
    requestAnimationFrame(() => drawerTitleRef.current?.focus({ preventScroll: wide }));
  }

  function openLine(rowId: string) {
    setChosen({ mode: "review", rowId });
    focusDrawer();
  }

  function close() {
    const back = view;
    setChosen({ mode: "closed", rowId: null });
    requestAnimationFrame(() => {
      const to =
        back.mode === "preview"
          ? previewBtnRef.current
          : document.querySelector<HTMLElement>(`[data-line="${back.rowId}"]`);
      to?.focus();
    });
  }

  function togglePreview() {
    if (previewing) {
      close();
      return;
    }
    setChosen({ mode: "preview", rowId: view.rowId });
    focusDrawer();
  }

  /** Previous or next line that can be read two ways, from wherever the reader is. */
  function step(by: 1 | -1, keepFocus: boolean) {
    if (toReview.length === 0) return;
    const at = toReview.findIndex((l) => l.row.id === view.rowId);
    const to = at < 0 ? (by === 1 ? 0 : toReview.length - 1) : (at + by + toReview.length) % toReview.length;
    const rowId = toReview[to].row.id;
    setChosen({ mode: "review", rowId });
    if (!keepFocus || !wide) focusDrawer();
    requestAnimationFrame(() =>
      document.querySelector(`[data-line="${rowId}"]`)?.scrollIntoView({ block: "nearest" }),
    );
  }

  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        // A menu in the header closes itself first.
        if (e.target instanceof Element && e.target.closest("header.mm-header")) return;
        closeRef.current();
        return;
      }
      // Over the document the drawer is modal, so Tab stays inside it.
      if (e.key !== "Tab" || wide || !drawerRef.current) return;
      const stops = [
        ...drawerRef.current.querySelectorAll<HTMLElement>("button, textarea, input, select, summary, a[href]"),
      ].filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.offsetParent !== null);
      if (stops.length === 0) return;
      const at = stops.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        stops[stops.length - 1].focus();
      } else if (!e.shiftKey && (at === stops.length - 1 || !drawerRef.current.contains(document.activeElement))) {
        e.preventDefault();
        stops[0].focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, wide]);

  async function copy(what: "notes" | "questions") {
    const body = what === "notes" ? unifiedText : questionsOnlyText;
    const ok = await writeClipboard(body);
    setCopyFailed(!ok);
    if (!ok) return;
    recordRepairCopy("patch", what === "notes" ? "text" : "questions");
    setCopied({ what, text: unifiedText });
  }

  const copyStatus = copyFailed ? t("intent.copyFail") : shownCopied ? t("doc.copied") : null;

  return (
    <div className="mm-doc">
      <header className="mm-doc-bar">
        <div className="mm-doc-lead">
          <h1 className="mm-doc-name">{mask(meetingBrief.title)}</h1>
          {isNotesOnlySession ? <span className="mm-doc-src">{t("doc.notesOnly")}</span> : null}
          <span className="mm-doc-count" role="status">
            {left > 0 ? t("doc.left", { n: left }) : t("doc.allHandled")}
          </span>
        </div>
        <div className="mm-doc-actions">
          {toReview.length > 1 ? (
            <div className="mm-doc-nav" role="group" aria-label={t("doc.navAria")}>
              <button type="button" className="mm-btn" data-variant="quiet" data-size="sm" onClick={() => step(-1, true)}>
                {t("doc.prev")}
              </button>
              <button type="button" className="mm-btn" data-variant="quiet" data-size="sm" onClick={() => step(1, true)}>
                {t("doc.next")}
              </button>
            </div>
          ) : null}
          <button
            ref={previewBtnRef}
            type="button"
            className="mm-btn"
            data-variant="quiet"
            data-size="sm"
            aria-expanded={previewing}
            aria-controls={previewing ? "notes-drawer" : undefined}
            onClick={togglePreview}
          >
            {t("doc.preview")}
          </button>
          {/* While the preview is open its own button is the primary one. */}
          <Button variant={previewing ? "secondary" : "primary"} size="sm" onClick={() => void copy("notes")}>
            {t("doc.copyNotes")}
          </Button>
        </div>
        <p className="mm-doc-copied" role="status" data-failed={copyFailed ? "true" : undefined}>
          {copyStatus}
        </p>
      </header>

      <div className="mm-doc-layout" data-drawer={open ? "open" : undefined}>
        <div className="mm-doc-main" inert={open && !wide}>
          <section className="mm-doc-sheet" aria-labelledby="doc-decisions">
            <h2 id="doc-decisions" className="mm-doc-h">
              {t("doc.decisions")}
            </h2>
            <ol className="mm-doc-lines">
              {lines.map((line) => (
                <DocumentLine
                  key={line.row.id}
                  line={line}
                  active={active?.row.id === line.row.id}
                  onToggle={() => (active?.row.id === line.row.id ? close() : openLine(line.row.id))}
                  onReopen={() => setDecisionResolution(line.row.id, { status: "needs-check" })}
                  mask={mask}
                />
              ))}
            </ol>
            {/* The message and the next-week check need a conversation to work from. */}
            {isNotesOnlySession ? null : (
              <p className="mm-doc-foot">
                <button type="button" className="mm-textlink" onClick={() => router.push("/takeaway")}>
                  {t("doc.toMessage")}
                </button>
              </p>
            )}
          </section>
        </div>

        {open ? (
          <>
            <div className="mm-drawer-scrim" aria-hidden="true" onMouseDown={close} />
            <aside
              ref={drawerRef}
              id="notes-drawer"
              className="mm-drawer"
              role={wide ? undefined : "dialog"}
              aria-modal={wide ? undefined : true}
              aria-labelledby="notes-drawer-title"
            >
              <div className="mm-drawer-head">
                <h2 id="notes-drawer-title" ref={drawerTitleRef} tabIndex={-1} className="mm-drawer-title">
                  {previewing
                    ? t("doc.preview")
                    : active && toReview.includes(active)
                      ? t("doc.lineOf", {
                          n: toReview.findIndex((l) => l.row.id === active.row.id) + 1,
                          total: toReview.length,
                        })
                      : t("doc.lineN", { n: active?.row.order ?? 1 })}
                </h2>
                {active ? <StateBadge line={active} origin point={pointIndex} /> : null}
                <div className="mm-drawer-tools">
                  {active && toReview.length > 1 ? (
                    <>
                      <button type="button" className="mm-icon-btn" aria-label={t("doc.prev")} onClick={() => step(-1, false)}>
                        <ArrowLeftIcon className="h-4 w-4" />
                      </button>
                      <button type="button" className="mm-icon-btn" aria-label={t("doc.next")} onClick={() => step(1, false)}>
                        <ArrowRightIcon className="h-4 w-4" />
                      </button>
                    </>
                  ) : null}
                  <button type="button" className="mm-icon-btn" aria-label={t("common.close")} onClick={close}>
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {previewing ? (
                <>
                  <div className="mm-drawer-body">
                    <p className="mm-drawer-privacy">
                      <LockIcon />
                      {t("doc.previewNotice")}
                    </p>
                    {/* Exactly what the button puts on the clipboard. */}
                    <pre className="mm-drawer-preview" tabIndex={0} aria-label={t("doc.preview")}>
                      {unifiedText}
                    </pre>
                  </div>
                  <div className="mm-drawer-foot">
                    <Button size="sm" onClick={() => void copy("notes")}>
                      {t("doc.copyNotes")}
                    </Button>
                    {questionsOnlyText ? (
                      <Button variant="quiet" size="sm" onClick={() => void copy("questions")}>
                        {t("doc.copyQuestions")}
                      </Button>
                    ) : null}
                    {/* The toolbar's own status already speaks for both. */}
                    {copyStatus ? (
                      <p className="mm-drawer-copied" aria-hidden="true" data-failed={copyFailed ? "true" : undefined}>
                        {copyStatus}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : active ? (
                <LineReview
                  key={`${active.row.id}:${lang}`}
                  line={active}
                  point={pointIndex}
                  onPoint={(index) => setPoint({ rowId: active.row.id, index })}
                />
              ) : null}
            </aside>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Where a line stands, in words. With `origin`, an open line says why it is open instead. */
function StateBadge({ line, origin = false, point = 0 }: { line: NoteLine; origin?: boolean; point?: number }) {
  const { t } = useLang();
  const { state } = line;
  const why =
    origin && state === "open"
      ? (line.row.openConditions[point]?.twoWayReading ?? line.row.twoWayReading)?.originLabel
      : null;
  const text =
    state === "clear"
      ? t("doc.clear")
      : state === "open"
        ? why ?? t(line.rewrite ? "doc.draftTag" : "doc.open")
        : state === "draft"
          ? t(line.question ? (origin ? "doc.unconfirmed" : "doc.asked") : "doc.draftTag")
          : state === "conflict"
            ? t("doc.conflict")
            : state === "self"
              ? t("doc.self")
              : t("doc.verified");
  return (
    <span className="mm-doc-state" data-state={state}>
      {state === "clear" || state === "verified" ? <CheckIcon className="h-3.5 w-3.5" /> : null}
      {text}
    </span>
  );
}

function DocumentLine({
  line,
  active,
  onToggle,
  onReopen,
  mask,
}: {
  line: NoteLine;
  active: boolean;
  onToggle: () => void;
  onReopen: () => void;
  mask: (text: string) => string;
}) {
  const { t } = useLang();
  const { row, evaluation, state, rewrite, question, clash } = line;
  const patches = evaluation?.activePatches ?? [];
  return (
    <li className="mm-doc-item" data-active={active ? "true" : undefined}>
      <button
        type="button"
        className="mm-doc-line"
        data-line={row.id}
        data-state={state}
        aria-expanded={active}
        aria-controls={active ? "notes-drawer" : undefined}
        onClick={onToggle}
      >
        <span className="mm-doc-n">{row.order}.</span>
        <span className="mm-doc-line-text">{mask(rewrite ?? (row.recordedAs || row.topicTitle))}</span>
        <StateBadge line={line} />
      </button>

      {question ? (
        <p className="mm-doc-question">
          <strong className="mm-doc-question-k">{t("doc.toConfirm")}</strong> {mask(question)}
        </p>
      ) : null}
      {patches.length > 0 ? (
        <ul className="mm-doc-patches">
          {patches.map((p) => (
            <li key={p.conditionId}>
              <ProposalText line={mask(p.selectedOption.patchLine)} />
            </li>
          ))}
        </ul>
      ) : null}
      {clash ? (
        <p className="mm-doc-clash" role="note">
          {mask(clash)}
        </p>
      ) : null}
      {state === "self" || (state === "conflict" && row.resolution.status === "resolved") ? (
        <p className="mm-doc-self">
          <button type="button" className="mm-textlink" onClick={onReopen}>
            {t("doc.reopen")}
          </button>
        </p>
      ) : null}
    </li>
  );
}
