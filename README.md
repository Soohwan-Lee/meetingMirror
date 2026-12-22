<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Dot Signal Mark" width="44" height="44" />

# MeetingMirror

**20 things said. 3 written down.**
*스무 마디 했는데, 세 줄만 남았어요.*

A pre-execution decision stress-test workspace that maps how spoken remarks compress into meeting notes, surfaces omitted preconditions as dropped signal dots and backward next-morning dependencies, compares what teammates would actually do first under the same trigger, and verifies whether a revised line resolves the clash through independent team recheck.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Pre-Execution Stress-Test](#the-pre-execution-stress-test-model) · [Dot Signal Grammar](#dot-signal-grammar) · [Research Mode](#team-recheck--research-mode) · [Architecture](#architecture) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-17181A?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-17181A?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-1B1C1E?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-595C5F?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-17181A?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Zero-Key Verify](https://img.shields.io/badge/Zero--Key%20Suite-21%2F21%20PASS-17181A?style=flat-square)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KO-595C5F?style=flat-square)

<br />

<img src="docs/screenshots/01-setup.png" alt="MeetingMirror Ver.20.0 — Dot Signal homepage showing 20 remarks compressed into 3 notes lines, 5 dropped red signal dots, and a backward tomorrow-morning dependency rail" width="960" />

</div>

---

## Table of Contents

- [The Problem: Lossy Consensus & Unverified Minutes](#the-problem-lossy-consensus--unverified-minutes)
- [The Pre-Execution Stress-Test Model](#the-pre-execution-stress-test-model)
- [Dot Signal Grammar](#dot-signal-grammar)
- [Visual Walkthrough](#visual-walkthrough)
- [How It Works](#how-it-works)
- [Team Recheck & Research Mode](#team-recheck--research-mode)
- [Theoretical Grounding](#theoretical-grounding)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Privacy & Design Invariants](#privacy--design-invariants)
- [Verification](#verification)
- [Documentation & Archive](#documentation--archive)

---

## The Problem: Lossy Consensus & Unverified Minutes

Most meeting AI tools assume every conversation compresses cleanly into **one consensus summary**. When a fast closing (*"Let's lock the lounge and send invites"*) cuts off a precondition (*"Last time we sent invites before checking chairs and mics..."*), standard notes preserve the *what* and silently drop the *what first*.

Even worse, AI tools that merely highlight omissions and auto-declare a fix "resolved" grade their own homework—never checking whether real teammates would still take conflicting first steps tomorrow morning.

| Paradigm | Compresses to Single Summary | Traces Dropped Turns to Order Clashes | Tests Independent Execution Choices | Separates Draft Fix from Team Recheck |
| --- | --- | --- | --- | --- |
| **Summary AI** *(Otter, Read.ai, Granola)* | Yes | No *(smooths over hesitation)* | No | No |
| **Summary Provenance Audits** | Links quotes | Static omission highlight only | No | No |
| **Single-User Coach** *(MeetingCoach, tAIfa)* | Yes | No *(upfront verdict)* | No | No |
| **MeetingMirror (`Ver.20.0`)** | **No** *(lossy consensus dot map)* | **Yes** *(backward → forward `TomorrowTrack`)* | **Yes** *(4-stance Conditional Probe)* | **Yes** *(`open` → `model-aligned` → `recheck-verified`)* |

---

## The Pre-Execution Stress-Test Model

MeetingMirror treats every meeting-notes line as a **testable execution contract**, enforcing three strict epistemic boundaries:

1. **Utterance Provenance ≠ Participant Intent:** Spoken turns from the transcript populate the **Lossy Consensus Dot Map** (`buildTurnDotMap`), while each person's next-morning action under an ambiguous trigger is collected separately via the **Conditional Execution Probe** (`getTopicConditionalProbe`).
2. **Role Division ≠ Execution Clash:** Choosing *"Not my call"* (`out-of-scope`) never counts as a conflict or false consensus; only incompatible actions under the same trigger (*proceed immediately* vs. *wait for a prerequisite / clarify*) trigger an incompatibility flag (`evaluateExecutionCompatibility`).
3. **Draft Alignment ≠ Team Verification (Anti-Self-Grading):** Flipping a condition switch or editing a line moves a decision from **`1 Open`** to **`2 Filled in (expected)`** (`model-aligned`, clearly labeled hypothetical). A row reaches **`3 Team rechecked`** (`recheck-verified`) **only** when teammates exchange matching per-row signed `MM1:` recheck packets confirming compatible actions on that exact revision—or when the team explicitly marks the row confirmed. Editing or removing a fix immediately invalidates stale recheck signatures.

---

## Dot Signal Grammar

Inspired by precision audio instruments and Swiss technical spec sheets (**"Dot Signal"** on cool aluminium `#E4E6E5` and off-white working sheets `#FBFBFA`), **signal vermilion (`#E02819` / `#B81D10`) is never used on buttons**. Red means strictly one thing—*"still open / dropped / running backward in time"*—so the interface drains of red as gaps close:

| Signal | Visual | Meaning |
| --- | --- | --- |
| **Written down (`kept`)** | Solid carbon pixel dot (`●`) | Captured in the notes, or verified after independent team recheck |
| **Fine to leave out (`passed`)** | Small grey square (`▪`) | Routine acknowledgement or filler safely omitted (hedged/minimal nods are never marked dropped) |
| **Dropped (`dropped`)** | Empty carbon socket + red dot fallen below (`○ ┆ ●`) | Unresolved precondition or cut-off concern left off the notes (avoids red `○` which means "correct" in Korea) |
| **Waiting for team (`waiting`)** | Concentric carbon dot (`◉`) | Missing condition written in (`model-aligned`), waiting for teammate recheck |
| **Execution split (`split`)** | Half-red / half-carbon intent dot | Observed incompatible first steps under the same tomorrow trigger |
| **Backward → Forward link** | Red arrow pointing left → Carbon handoff pointing right | A prerequisite scheduled *after* the step that depends on it (marks the link, never a person) |

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Notes (<code>/</code>)</b><br/>
      Live 20-turn Lossy Consensus Dot Map with 5 dropped red remarks over bitmap-indexed lines (<code>01</code>–<code>03</code>) and an interactive backward-to-forward <i>TomorrowTrack</i> toggle.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Notes — Dot Signal homepage with 20-turn dot strip and backward TomorrowTrack" />
    </td>
    <td width="50%">
      <b>2 · Check (<code>/mirror</code>)</b><br/>
      Single-viewport (1440×900, zero scroll) split desk: full-meeting <code>DotMap</code> on the aluminium left beside <code>LineStage</code>, <code>TomorrowTrack</code>, condition switches, and <code>ExecutionProbe</code> with the 3-stage verification meter.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 2 Check — DotMap, TomorrowTrack, condition switches, and Conditional Execution Probe" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3 · Send (<code>/takeaway</code>)</b><br/>
      Technical spec-sheet notes (confirmed lines turn solid carbon <code>●</code>; waiting lines stay concentric <code>◉</code>) beside a matte carbon (<code>#1B1C1E</code>) team message slab with neutral notes-check framing and Week-2 drift tracking.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 3 Send — Spec-sheet notes beside matte carbon message card" />
    </td>
    <td width="50%">
      <b>Research Pure Blind Recall (<code>/predict</code>)</b><br/>
      Under <code>?mode=research&amp;condition=C1|C2</code>, verbatim dialogue, dot maps, and all signal red are sealed until participants record independent recall.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Research Step 2 — Pure Blind Recall with masked transcript and zero signal red" />
    </td>
  </tr>
</table>

---

## How It Works

```mermaid
flowchart LR
    N["1 · Notes (/)\nLive 20-dot showcase, 4 everyday examples,\nor paste .txt / .vtt / .srt"] --> M["2 · Check (/mirror)\nDotMap + LineStage + TomorrowTrack\nCondition switches · Live rewrite · ExecutionProbe"]
    N -. "Optional 30s read\nor C1/C2 blind study" .-> P["Pure Blind Recall (/predict)\nZero signal red · Zero dot map"]
    P -.-> M
    M -. "Per-row signed MM1:\nRecheck exchange" .-> M
    M --> S["3 · Send (/takeaway)\nSpec-sheet notes + Neutral check-in\nWeek-2 Drift Diff & Team Blind-Spot Map"]
```

| Step | Route | What You Do | Underlying Engine |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Flip the live *"Check first, then send"* switch to watch dropped red dots rise and the backward rail flip forward, open 1 of 4 zero-jargon bilingual meetings (*Open Demo Event*, *Spring Sale*, *Team Offsite*, *Late-Delivery Review*), or drop a `.txt`, Zoom/Teams `.vtt`, `.srt`, or Clova log. | Deterministic multi-format parser (`transcript.ts`, `cadence.ts`) + real-data `buildTurnDotMap()` + `buildTomorrowStoryboard()` while running `/api/analyze`. |
| **2 · Check** | `/mirror` | Inspect each line `01 → 02 → 03` on a zero-scroll split desk: trace dropped dots to verbatim quotes, flip tactile condition switches or click **Write my own line** for live keystroke slot checking, answer the 4-stance **Conditional Execution Probe**, and swap per-row signed `MM1:` recheck codes with teammates to advance from Stage `2` *(expected)* to Stage `3` *(team rechecked)*. | `ledger.ts` (`buildTurnDotMap`, `getTopicConditionalProbe`, `evaluateExecutionCompatibility`, `buildRowVerificationState`) + `continuity.ts` (`TomorrowTrack`, live redline linter) + `InspectorSheet` with `>= 8` char counter-read guard. |
| **3 · Send** | `/takeaway` | Copy added lines, confirm rows from concentric waiting dots (`◉`) to solid kept dots (`●`, zero strike-through), copy a Slack/Email/In-person message defaulting to a face-saving **neutral notes-check** frame, share your recheck code, and compare against next week's transcript in **Check it again next week**. | Clause-linked composer (`buildRoleFollowUpClauses`, `validateRepairTextSafety`) + deterministic Week-2 drift diff (`held` / `slipped` / `recurred`) + behavior-level recurring blind-spot map. |

---

## Team Recheck & Research Mode

MeetingMirror supports both zero-backend multi-party verification and controlled HCI studies:

- **Per-Row Signed Recheck Protocol (`mm-packet-v1`):** Teammates swap UTF-8-safe `MM1:` codes (or `.json`) carrying an irreversible FNV-1a `transcriptHash`, categorical recall picks, `conditionalProbes`, `recheckProbes`, and per-row `rowRecheckSignatures`—never raw transcript utterances or rewritten prose. Changing a fix on Row 1 invalidates only Row 1's recheck signature while preserving Row 2's verification; toggling a fix off immediately reverts the row to `open`.
- **Controlled Study Instrumentation (`?mode=research` · `?condition=C0|C1|C2&pid=P01`):**
  - `C0` *(Plain Summary Baseline)* — Neutral summary only; zero signal red, dot maps, or divergence overlays.
  - `C1` *(Solo Pure-Blind)* — Enforces masked `/predict` recall before `/mirror`, mounts `<ExecutionProbe>` without sample simulation or team-code exchange, and enforces `>= 8` char Anti-Collusion counter-reads.
  - `C2` *(Multi-Party Protective Mediation)* — Enforces masked `/predict` + peer packet readiness gate + speaker- & headcount-anonymized mediation (`roomConsensusIllusion`, `mediatedSummary`, `namesLocked`, inline `W1–W3` probes locked to `targetHotspotId`).
  - Exports allowlisted `mm-study-v1` JSON telemetry (including `executionVerification` conflict & recheck metrics; zero raw transcript or private jot text) and aggregates batches into a **59-column** CSV via `npm run study:csv`.

---

## Theoretical Grounding

Diagnostic labels remain strictly inside `internalAnalysis` and the collapsed research-only debug drawer—never in user-facing copy.

| Dimension | Reference | Operationalization |
| --- | --- | --- |
| **False Consensus & Divergent Action** | Pluralistic Ignorance; *Illusion of Transparency* (Gilovich, 1998); *Signal Amplification Bias* (Vorauer, 1998) | Maps dropped transcript preconditions directly to next-morning order clashes and independent conditional action choices. |
| **Non-Defensive Calibration** | Feedback Intervention Theory (Kluger & DeNisi, 1996); SOKA (Vazire, 2010) | Signal red marks **dropped remarks and backward links**, never people; zero personality scores or fixed-trait labels. |
| **Anti-Collusion & Small-Team Safety** | *Motivated Reasoning* (Kunda, 1990); Protective Abstraction | Disputing requires an `>= 8` char grounded rationale preserved in `"Disputed & set aside"`; protected mediation & recheck omit speaker names and exact headcounts. |
| **Transfer to Next Meeting** | Implementation Intentions (Gollwitzer, 1999) | Converts open gaps into face-saving check-in messages, `When → Then` cues, Week-2 drift tracking, and behavior-level team blind-spot maps. |

---

## Architecture

Next.js 16 App Router (`React 19` + `TypeScript 5` + `Tailwind CSS v4`) with `sessionStorage`-only client state (`meetingmirror:v6`) and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                       # 5-dot dropped-signal instrument mark
│   ├── layout.tsx                     # Hanken Grotesk, Gothic A1, Silkscreen (indices), Spline Sans Mono (times)
│   ├── globals.css & styles/*.css     # @layer tokens, base, components ("Dot Signal" aluminium instrument system)
│   ├── page.tsx                       # Step 1 · SetupView (Notes)
│   ├── predict/page.tsx               # Optional Read Check / Research Pure Blind Recall (zero red, zero dots)
│   ├── mirror/page.tsx                # Step 2 · MirrorView (DotMap + LineStage / Study GapCard)
│   ├── takeaway/page.tsx              # Step 3 · TakeawayView (NoteSheet + Carbon Slab + ContinuityPanel)
│   └── api/
│       ├── analyze/route.ts           # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts           # POST — speaker- & headcount-anonymized team mediation
│       ├── refine/route.ts            # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts         # POST — later-transcript cue detection
├── components/meetingmirror/
│   ├── HeaderNav.tsx                  # 56px single-row header (3-step general / 4-step study)
│   ├── SetupView.tsx & ShowcaseWindow.tsx # 20-turn Dot Map showcase + interactive TomorrowTrack
│   ├── ScenarioBento.tsx & demoModel.ts   # 4 everyday meetings with live mini dot strips
│   ├── DotMap.tsx & LineStage.tsx     # Single-viewport 2-column Dot Signal workspace (1440×900)
│   ├── TomorrowTrack.tsx              # Shared-clock SVG rails (backward red → forward carbon handoff)
│   ├── ExecutionProbe.tsx             # 4-stance Conditional Probe, 3-stage meter & signed MM1: recheck
│   ├── TomorrowWorkbench.tsx & marks.tsx # Per-person order view, live keystroke checks, proposal helpers
│   ├── NoteSheet.tsx                  # Spec-sheet minutes (● confirmed / ◉ waiting / dropped dots)
│   ├── MessageComposer.tsx            # Matte carbon slab (#1B1C1E) with neutral check-in & recheck code
│   ├── ContinuityPanel.tsx            # Week-2 drift dot strip, reality check, recurring blind spots
│   ├── GapCard.tsx & MeetingScoreTimeline.tsx # Research views, inline C2 mediation & W1–W3 probes
│   ├── InspectorSheet.tsx & TeamPacketPanel.tsx # Full transcript drawer & MM1: team merge
│   └── PredictView.tsx                # Clean monochrome recall sheet
├── context/MeetingMirrorProvider.tsx  # Client state (sessionStorage meetingmirror:v6 only)
├── i18n/messages.ts                   # 1:1 EN / KO parity (500 keys each, Toss ~해요 Korean copy)
└── lib/
    ├── transcript.ts & cadence.ts     # Multi-format parser, cutoff/minimal signals, 4 everyday presets
    ├── ledger.ts                      # Dot map, conditional probe, compatibility, 3-state verification, safety
    ├── continuity.ts                  # TomorrowTrack storyboard, live redline linter, Week-2 drift & blind spots
    ├── rashomon.ts                    # MM1: packet protocol, per-row recheck signatures & protective merge
    └── meetingmirror.ts               # Domain types, strict OpenAI JSON schemas, zero-key mock engine
```

### API Endpoints

| Endpoint | Purpose | Zero-Key Fallback |
| --- | --- | --- |
| `POST /api/analyze` | Parses numbered `[turn-N]` transcript lines into turn-anchored `AnalysisResult` (`gpt-5.4-mini`, `strict: true`). | Deterministic perspective-aware mock engine (`createMockAnalysis`). |
| `POST /api/mediate` | Synthesizes speaker- and headcount-anonymized `mediatedSummary` + `bridgeQuestion` for merged team hotspots. | Deterministic `createMockMediation()` with name/headcount sanitizer. |
| `POST /api/refine` | Applies `confirmed` / `intent-gap` / `contested` stances (preserving counter-reads) and recomposes behavior-level habits. | Deterministic local refinement & recomposition. |
| `POST /api/follow-up` | Checks a later transcript for whether a committed cue or condition held. | Deterministic lexical & quote matcher. |

---

## Getting Started

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required—every built-in scenario, custom transcript upload, interactive `TomorrowTrack`, live minutes rewrite, conditional execution probe, signed `MM1:` recheck swap, and Week-2 drift diff runs end-to-end deterministically out of the box.

---

## Configuration

To enable live OpenAI structured output inference, copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`:

```bash
cp .env.example .env.local
# OPENAI_API_KEY=sk-...
```

| Setting | Value |
| --- | --- |
| Model | `gpt-5.4-mini` |
| Format | OpenAI Responses API (`text.format.type = "json_schema"`, `strict: true`, `additionalProperties: false`) |
| Fallback | Full deterministic zero-key engines in `src/lib/` when `OPENAI_API_KEY` is unset |

---

## Privacy & Design Invariants

- **`sessionStorage`-only persistence:** Transcripts, blind/recheck packets, conditional probes, rewrites, study state, and continuity records live strictly in `sessionStorage` (`meetingmirror:v6` with automatic migration from `v5`/`v4`/`v3`)—never `localStorage` (which stores only the UI language key `meetingmirror:lang`) and never a persistent database.
- **Speaker- & headcount-anonymized mediation and recheck:** Protected mediation outputs, repair drafts, and protected recheck code notices omit individual speaker names, exact headcounts/ratios, hidden theory tags (IPA/TKI), and UI emojis.
- **Zero-contamination recall:** `/predict` and `C0` omit all signal red and dot maps so participants are never cued before independent recall.

---

## Verification

Run lint, strict TypeScript production build, and the 21-scenario cross-platform zero-key verification suite (`S1–S21` covering APIs, multi-format parsing, `MM1:` packet protocol, P0 sealing, causal counterfactuals, verbatim provenance, execution audit, Tomorrow Simulator, live redline linter, neutral message framing, Week-2 drift, Lossy Consensus Dot Map, Conditional Execution Probe, `TomorrowTrack`, and per-row signed Recheck verification):

```bash
npm run lint
npm run build
npm run verify
```

To aggregate exported `mm-study-v1` JSON files into a flat 59-column CSV:

```bash
npm run study:csv -- <dir-or-files> --out study-export.csv
```

---

## Documentation & Archive

- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Engineering handoff guide, codebase map, data contracts, and invariants
- [`docs/PRD.md`](docs/PRD.md) — Product requirements specification
- [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md) — Contributor & AI coding-agent engineering rules
- [`archive/`](archive/README.md) — Earlier prototypes preserved for reference (excluded from builds)
