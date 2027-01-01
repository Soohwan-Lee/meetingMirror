"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useMeetingMirror } from "@/context/MeetingMirrorProvider";
import { useLang } from "@/i18n/LanguageProvider";
import type { MessageKey } from "@/i18n/messages";
import { parseActualMinutesLines } from "@/lib/ledger";
import { parseTranscript, TRANSCRIPT_PRESETS } from "@/lib/transcript";
import { CheckIcon, LockIcon, UploadIcon } from "./icons";
import { Button } from "./primitives";
import { useSpeakerMask } from "./SummaryDocument";

/*
 * Home, general mode. One field takes either the notes or the conversation and
 * says which one it read. One button opens the document at /mirror. Everything
 * else is quiet: the other half as an optional second field, four examples,
 * and one honest before and after.
 */

const EXAMPLES: Array<{ id: string; label: MessageKey }> = [
  { id: "pilot-direction", label: "start.exDemo" },
  { id: "design-critique", label: "start.exSpring" },
  { id: "advisor-scope", label: "start.exOffsite" },
  { id: "incident-retro", label: "start.exDelivery" },
];

const FILE_RE = /\.(txt|vtt|srt|md)$/i;

type Pending = { transcript: string; notes: string; focus: string };

export function HomeStart() {
  const { isHydrated } = useMeetingMirror();
  // The field starts from the saved session, which arrives after the first paint.
  return <StartSurface key={isHydrated ? "ready" : "boot"} />;
}

function StartSurface() {
  const router = useRouter();
  const { t } = useLang();
  const {
    transcript,
    setTranscript,
    actualMinutes,
    setActualMinutes,
    focusPerson,
    hasStartedSession,
    isNotesOnlySession,
    meetingBrief,
    startDirectAudit,
    startNotesOnlyAudit,
    clearAllFixes,
    resetSession,
  } = useMeetingMirror();

  const { mask } = useSpeakerMask();
  const isSample = TRANSCRIPT_PRESETS.some((p) => transcript === p.transcriptKo || transcript === p.transcriptEn);
  const [text, setText] = useState(() => (isNotesOnlySession ? actualMinutes : isSample ? "" : transcript));
  const [pair, setPair] = useState(() => (isNotesOnlySession || isSample ? "" : actualMinutes));
  const [pairOpen, setPairOpen] = useState(pair.trim().length > 0);
  const [readAsNotes, setReadAsNotes] = useState(false);
  const [seat, setSeat] = useState("");
  const [seatOpen, setSeatOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const started = useRef<Pending | null>(null);

  const parsed = useMemo(() => parseTranscript(text), [text]);
  const looksLikeTalk = parsed.turns.length >= 2 && parsed.speakers.length >= 2;
  const kind = !text.trim() ? "empty" : looksLikeTalk && !readAsNotes ? "transcript" : "notes";
  const noteLines = useMemo(() => parseActualMinutesLines(text).length, [text]);
  const seats = kind === "transcript" ? parsed.speakers.map((s) => s.name) : [];
  const focus = seats.find((n) => n === seat) ?? seats.find((n) => n === focusPerson) ?? seats[0] ?? "";

  // startDirectAudit reads the transcript of the render it was made in, so it runs
  // once the new transcript and notes are in place.
  useEffect(() => {
    if (!pending || started.current === pending) return;
    if (transcript !== pending.transcript || actualMinutes !== pending.notes) return;
    started.current = pending;
    startDirectAudit(undefined, pending.focus);
    router.push("/mirror");
  }, [pending, transcript, actualMinutes, startDirectAudit, router]);

  function changeText(next: string) {
    setText(next);
    setError(null);
    if (!next.trim()) {
      setReadAsNotes(false);
      setSeat("");
      setSeatOpen(false);
    }
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (!FILE_RE.test(file.name)) {
      setError("start.badFile");
      return;
    }
    changeText(await file.text());
  }

  function onUpload(event: ChangeEvent<HTMLInputElement>) {
    void readFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    // Dropped text goes to the field as usual; only files are read here.
    if (!file) return;
    event.preventDefault();
    void readFile(file);
  }

  function start() {
    if (kind === "empty") return;
    const other = pair.trim();
    if (kind === "notes" && !other) {
      // The same notes again: go back to them instead of clearing what was added.
      if (!(hasStartedSession && isNotesOnlySession && actualMinutes.trim() === text.trim())) {
        startNotesOnlyAudit(text);
      }
      router.push("/mirror");
      return;
    }
    if (kind === "notes" && parseTranscript(pair).turns.length === 0) {
      setError("start.badTranscript");
      return;
    }
    const next: Pending =
      kind === "notes"
        ? { transcript: pair, notes: text, focus: parseTranscript(pair).speakers[0]?.name ?? "" }
        : { transcript: text, notes: other ? pair : "", focus };
    if (hasStartedSession && transcript === next.transcript && actualMinutes === next.notes && focusPerson === next.focus) {
      router.push("/mirror");
      return;
    }
    // Other notes mean other lines, so nothing written for the old ones may carry over.
    clearAllFixes();
    setTranscript(next.transcript);
    setActualMinutes(next.notes);
    setPending(next);
  }

  function startExample(id: string) {
    startDirectAudit(id);
    router.push("/mirror");
  }

  return (
    <div className="mm-v27-home">
      <header className="mm-v27-home-head">
        <h1 className="mm-v27-home-title">{t("start.title")}</h1>
        <p className="mm-v27-home-sub">{t("start.sub")}</p>
      </header>

      {hasStartedSession ? (
        <div className="mm-v27-home-resume" role="status">
          <span className="min-w-0">
            {confirmReset ? t("home.resetConfirm") : t("home.resume", { title: mask(meetingBrief.title) })}
          </span>
          <span className="flex gap-2">
            {confirmReset ? (
              <>
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    resetSession();
                    changeText("");
                    setPair("");
                    setPairOpen(false);
                    setConfirmReset(false);
                  }}
                >
                  {t("home.resetYes")}
                </Button>
              </>
            ) : (
              <>
                <Button variant="quiet" size="sm" onClick={() => setConfirmReset(true)}>
                  {t("home.new")}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => router.push("/mirror")}>
                  {t("home.continue")}
                </Button>
              </>
            )}
          </span>
        </div>
      ) : null}

      <section
        className="mm-v27-home-start"
        aria-labelledby="start-label"
        data-dragging={dragging ? "true" : undefined}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <div className="mm-v27-home-top">
          <label id="start-label" htmlFor="start-text" className="mm-v27-home-label">
            {t("start.label")}
          </label>
          <label className="mm-btn mm-v27-home-upload" data-variant="quiet" data-size="sm">
            <UploadIcon className="h-4 w-4" />
            <span>{t("start.upload")}</span>
            <input
              type="file"
              accept=".txt,.vtt,.srt,.md,text/plain,text/vtt,text/markdown"
              className="sr-only"
              onChange={onUpload}
            />
          </label>
        </div>
        <textarea
          id="start-text"
          rows={6}
          value={text}
          onChange={(e) => changeText(e.target.value)}
          placeholder={t("start.placeholder")}
          spellCheck={false}
          aria-describedby="start-read"
          className="mm-field mm-v27-home-input score-scroll"
        />

        <div className="mm-v27-home-read" data-empty={kind === "empty" ? "true" : undefined}>
          <span id="start-read" aria-live="polite">
            {kind === "empty" ? null : (
              <span className="mm-v27-home-badge">
                <CheckIcon className="h-3.5 w-3.5" />
                {kind === "notes"
                  ? t("start.isNotes", { n: noteLines })
                  : t("start.isTranscript", { n: parsed.speakers.length })}
              </span>
            )}
          </span>
          {looksLikeTalk ? (
            <button type="button" className="mm-textlink" onClick={() => setReadAsNotes((v) => !v)}>
              {readAsNotes ? t("start.asTranscript") : t("start.asNotes")}
            </button>
          ) : null}
          {seats.length > 1 ? (
            seatOpen ? (
              <label className="mm-v27-home-seat">
                <span>{t("start.seat")}</span>
                <select value={focus} onChange={(e) => setSeat(e.target.value)} className="mm-field">
                  {seats.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <button type="button" className="mm-textlink" onClick={() => setSeatOpen(true)}>
                {t("start.seatOpen", { name: focus })}
              </button>
            )
          ) : null}
        </div>

        {kind === "empty" ? null : (
          <div className="mm-v27-home-pair">
            <button
              type="button"
              className="mm-textlink"
              aria-expanded={pairOpen}
              aria-controls="start-pair"
              onClick={() => setPairOpen((v) => !v)}
            >
              <span aria-hidden="true">{pairOpen ? "−" : "+"}</span>
              {t(kind === "notes" ? "start.addTranscript" : "start.addNotes")}
            </button>
            {pairOpen ? (
              <textarea
                id="start-pair"
                rows={4}
                value={pair}
                onChange={(e) => {
                  setPair(e.target.value);
                  setError(null);
                }}
                placeholder={t(kind === "notes" ? "home.pastePlaceholder" : "own.actualPh")}
                aria-label={t(kind === "notes" ? "start.addTranscript" : "start.addNotes")}
                spellCheck={false}
                className="mm-field score-scroll"
              />
            ) : null}
          </div>
        )}

        {error ? (
          <p className="mm-v27-home-error" role="alert">
            {t(error)}
          </p>
        ) : null}

        <div className="mm-v27-home-tools">
          <p className="mm-v27-home-privacy">
            <LockIcon />
            {t("start.privacy")}
          </p>
          <Button disabled={kind === "empty"} onClick={start}>
            {t("start.check")}
          </Button>
        </div>
      </section>

      <div className="mm-v27-home-examples">
        <Button variant="secondary" size="sm" onClick={() => startExample(EXAMPLES[0].id)}>
          {t("start.example")}
        </Button>
        <ul aria-label={t("start.examplesAria")}>
          {EXAMPLES.map(({ id, label }) => (
            <li key={id}>
              <button type="button" className="mm-v27-home-example" onClick={() => startExample(id)}>
                {t(label)}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <section className="mm-v27-home-proof" aria-label={t("start.proofAria")}>
        <div className="mm-v27-home-proof-side">
          <p className="mm-v27-home-proof-k">{t("start.proofLine")}</p>
          <p className="mm-v27-home-proof-line">“{t("start.proofOriginal")}”</p>
          <p className="mm-v27-home-proof-k">{t("doc.readings")}</p>
          <ul className="mm-v27-home-proof-list">
            <li>{t("start.proofA")}</li>
            <li>{t("start.proofB")}</li>
          </ul>
          <p className="mm-v27-home-proof-src">{t("start.proofSource")}</p>
        </div>
        <div className="mm-v27-home-proof-side">
          <p className="mm-v27-home-proof-k">{t("start.proofQuestion")}</p>
          <p className="mm-doc-question" data-solo="true">
            <strong className="mm-doc-question-k">{t("doc.toConfirm")}</strong> “{t("start.proofAsk")}”
          </p>
        </div>
      </section>
    </div>
  );
}
