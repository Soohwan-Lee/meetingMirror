<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Red-Pen Caret Mark" width="44" height="44" />

# MeetingMirror

**Your meeting notes are missing a line.**
*회의록에 한 줄이 빠졌어요.*

A meeting-notes proofreader that compares one-line decisions against what was actually said—marking each omitted execution condition inline with red manuscript cells, showing how tomorrow morning splits if left blank, writing the missing line in one click, and drafting a face-saving neutral check-in for the team.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [How It Works](#how-it-works) · [Research & Study Mode](#team-merge--research-mode) · [Architecture](#architecture) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-D3221A?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-15181B?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-0F3B4C?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-17556C?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-15181B?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Zero-Key Verify](https://img.shields.io/badge/Zero--Key%20Suite-20%2F20%20PASS-0A6446?style=flat-square)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KO-0F3B4C?style=flat-square)

<br />

<img src="docs/screenshots/01-setup.png" alt="MeetingMirror — The Red Pen homepage showing inline manuscript cells and offset tomorrow-morning consequence sheet" width="960" />

</div>

---

## Table of Contents

- [The Problem: Underspecified Minutes & False Consensus](#the-problem-underspecified-minutes--false-consensus)
- [The Three-Ink Proofreading Model](#the-three-ink-proofreading-model)
- [Visual Walkthrough](#visual-walkthrough)
- [How It Works](#how-it-works)
- [Team Merge & Research Mode](#team-merge--research-mode)
- [Theoretical Grounding](#theoretical-grounding)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Privacy & Design Invariants](#privacy--design-invariants)
- [Verification](#verification)
- [Documentation & Archive](#documentation--archive)

---

## The Problem: Underspecified Minutes & False Consensus

Most meeting AI tools assume every meeting reduces to **one clean summary**. When a rushed closing (`"Let's lock the lounge and send invites"`) cuts off a prerequisite (`"Last time we sent invites before checking chairs and mics..."`), automated notes keep the *what* and silently drop the *what first*.

Everyone reads the same neat minutes, follows them in good faith, and still collides the next morning.

| Paradigm | Assumes Single Ground-Truth Summary | Surfaces Omitted Preconditions Inline | Previews Next-Day Split & Live Rewrite | Protects Small Teams & Guards Collusion |
| --- | --- | --- | --- | --- |
| **Summary AI** *(Otter, Read.ai, Granola)* | Yes | No *(smooths over hesitation)* | No | No |
| **Single-User Coach** *(MeetingCoach, tAIfa)* | Yes | No *(upfront verdict)* | No | No |
| **Synthetic Rehearsal** *(Rehearsal)* | Synthetic NPC | No | No | No |
| **MeetingMirror (`Ver.19.0`)** | **No** *(transcript vs. notes proofread)* | **Yes** *(inline red cells + verbatim quotes)* | **Yes** *(Tomorrow Replay + live redline)* | **Yes** *(anonymized mediation + counter-read)* |

---

## The Three-Ink Proofreading Model

MeetingMirror uses a print-shop proofreading desk metaphor (**"The Red Pen"**) where every ink carries exactly one meaning—and marks **sentences**, never people:

| Ink | Hex | Meaning | Where It Appears |
| --- | --- | --- | --- |
| **Black print** | `#15181B` | In the notes and confirmed by the team | Printed decisions, UI headings, confirmed additions |
| **Blue / petrol** | `#17556C` · `#0F3B4C` | Spoken aloud but left off the page; outgoing team check-in | Transcript evidence quotes, dark outgoing message slab |
| **Red pen** | `#D3221A` · `#A8170F` | Missing spot or unconfirmed proposal | Inline manuscript cells (`원고지` + caret `∧`), red handwritten proposals, single primary pen action |

Every gap follows one lifecycle: **empty red cells** *(missing)* → **red pen proposal** *(written in)* → **black print** *(confirmed by the team, with zero strike-through)*.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Notes (<code>/</code>)</b><br/>
      Poster headline finished by hand above a live 1-click proof sheet and a misaligned <i>So, tomorrow morning</i> sheet that slides into register when written in.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Notes — Homepage with inline red manuscript cells and misaligned tomorrow-morning sheet" />
    </td>
    <td width="50%">
      <b>2 · Mark-up (<code>/mirror</code>)</b><br/>
      Edge-to-edge two-column proofreader fitting 1440×900 without vertical scrolling: full proof page on the left, one active line with quotes, tomorrow replay, and bottom choice tray on the right.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 2 Mark-up — Two-column ProofPage and LineStage with handwritten red insertion and bottom choice tray" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3 · Send (<code>/takeaway</code>)</b><br/>
      Marked-up proof sheet (red proposals turning black when confirmed) beside a dark petrol message slab defaulting to a face-saving neutral notes-check frame.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 3 Send — Edited proof sheet beside dark petrol team message slab and Copy message CTA" />
    </td>
    <td width="50%">
      <b>Research Pure Blind Recall (<code>/predict</code>)</b><br/>
      Under <code>?mode=research&amp;condition=C1|C2</code>, verbatim words, cutoff cues, and all red accents/cells are sealed until participants record independent recall.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Research Step 2 — Pure Blind Recall with masked transcript and zero red cues" />
    </td>
  </tr>
</table>

---

## How It Works

```mermaid
flowchart LR
    N["1 · Notes (/)\nPick 1 of 4 everyday examples\nor paste .txt / .vtt / .srt"] --> M["2 · Mark-up (/mirror)\nProofPage + single-line LineStage\n1-click choices or live rewrite"]
    N -. "Optional 30s read\nor C1/C2 blind study" .-> P["Pure Blind Recall (/predict)\nZero red marks · words masked"]
    P -.-> M
    M --> S["3 · Send (/takeaway)\nEdited proof sheet + neutral check-in\nWeek-2 drift diff & team blind spots"]
```

| Step | Route | What You Do | Underlying Engine |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Try the live 1-click proof demo, pick from 4 zero-jargon bilingual meetings (*Open Demo Event*, *Spring Sale Pop-Up*, *Team Offsite*, *Late-Delivery Review*), or drop a `.txt`, Zoom/Teams `.vtt`, `.srt`, or Clova transcript. | Deterministic multi-format parser (`transcript.ts`, `cadence.ts`) detects timestamps, inter-turn gaps, cutoffs (`<= 5s` speaker switch), and minimal concessions while running `/api/analyze`. |
| **2 · Mark-up** | `/mirror` | Walk through each line `01 → 02 → 03` on a single-screen split desk: inspect deep-teal spoken quotes, compare `Tomorrow preview` vs. `Who does what first`, pick a 1-click proposal, or click **Write my own line** for live keystroke slot checking. | Execution-slot auditor (`ledger.ts`) + Tomorrow Morning Simulator & Live Redline evaluator (`continuity.ts`) + `InspectorSheet` with full transcript and `>= 8` char counter-read guard. |
| **3 · Send** | `/takeaway` | Copy added lines, mark confirmed rows from red back to black print, copy a ready-to-send Slack/Email/In-person message with the **neutral notes-check** toggle, and test **Check it again next week** (Week-2 Drift Diff & Team Recurring Blind-Spot Map). | Clause-linked message composer (`buildRoleFollowUpClauses`, `validateRepairTextSafety`) + deterministic Week-2 drift analyzer (`held` / `slipped` / `recurred`) + behavior-level recurring pattern map. |

---

## Team Merge & Research Mode

MeetingMirror supports both empirical multi-party alignment and zero-setup HCI study instrumentation with no backend database:

- **Transcript-Free Team Packet Protocol (`mm-packet-v1`):** Teammates export UTF-8-safe `MM1:` share codes (or `.json`) carrying only an irreversible FNV-1a `transcriptHash`, categorical recall picks, and beat pins—never raw transcript utterances. Combining 2–4 packets clusters divergence hotspots by turn distance (`<= 2`) and time gap (`<= 120s`) and runs `POST /api/mediate` for **speaker- and headcount-anonymized** synthesis.
- **Controlled Study Instrumentation (`?mode=research` · `?condition=C0|C1|C2&pid=P01`):**
  - `C0` *(Plain Summary Baseline)* — Neutral summary only; zero red cells, carets, or divergence overlays.
  - `C1` *(Solo Pure-Blind)* — Enforces masked `/predict` recall before `/mirror` + Anti-Collusion counter-read (`>= 8` chars) + audit trail.
  - `C2` *(Multi-Party Protective Mediation)* — Enforces masked `/predict` + peer packet readiness gate + speaker-anonymized mediation (`namesLocked`).
  - Exports allowlisted `mm-study-v1` JSON telemetry (zero raw transcript or private jot text) and aggregates study batches into a **59-column** CSV via `npm run study:csv`.

---

## Theoretical Grounding

Diagnostic labels stay strictly inside `internalAnalysis` and the collapsed research-only debug drawer—never in user-facing copy.

| Dimension | Reference | Operationalization |
| --- | --- | --- |
| **False Consensus & Divergent Memory** | Pluralistic Ignorance; *Illusion of Transparency* (Gilovich, 1998); *Signal Amplification Bias* (Vorauer, 1998) | Contrasts apparent one-line minutes against cut-off objections, unanswered questions, and minimal concessions. |
| **Non-Defensive Calibration** | Feedback Intervention Theory (Kluger & DeNisi, 1996); SOKA (Vazire, 2010) | Red pen marks **sentences**, never people; zero personality scores or fixed-trait labels. |
| **Anti-Collusion & Small-Team Safety** | *Motivated Reasoning* (Kunda, 1990); Protective Abstraction | Disputing requires an `>= 8` char grounded rationale preserved in `"Disputed & set aside"`; mediation omits speaker names and headcounts. |
| **Transfer to Next Meeting** | Implementation Intentions (Gollwitzer, 1999) | Turns resolved gaps into face-saving follow-up messages, `When → Then` cues, Week-2 drift tracking, and recurring team habit prompts. |

---

## Architecture

Next.js 16 App Router (`React 19` + `TypeScript 5` + `Tailwind CSS v4`) with `sessionStorage`-only client state and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                      # Red square caret-line brand mark
│   ├── layout.tsx                    # Hanken Grotesk, Gothic A1, Nanum Pen Script, Spline Sans Mono
│   ├── globals.css & styles/*.css    # @layer tokens, base, components ("The Red Pen" blue-desk system)
│   ├── page.tsx                      # Step 1 · SetupView (Notes)
│   ├── predict/page.tsx              # Optional Read Check / Research Pure Blind Recall (zero red)
│   ├── mirror/page.tsx               # Step 2 · MirrorView (ProofPage + LineStage / Study GapCard)
│   ├── takeaway/page.tsx             # Step 3 · TakeawayView (NoteSheet + Dark Slab + ContinuityPanel)
│   └── api/
│       ├── analyze/route.ts          # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts          # POST — speaker- & headcount-anonymized team mediation
│       ├── refine/route.ts           # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts        # POST — later-transcript cue detection
├── components/meetingmirror/
│   ├── HeaderNav.tsx                 # 56px single-row desk header (3-step general / 4-step study)
│   ├── SetupView.tsx                 # Poster H1, ShowcaseWindow, ScenarioBento, ruled Own Notes page
│   ├── ShowcaseWindow.tsx            # Instant 1-click proof demo + offset tomorrow sheet
│   ├── ProofPage.tsx & LineStage.tsx # General-mode single-viewport 2-column red-pen workspace
│   ├── marks.tsx & caretAnchors.ts   # Inline manuscript cells (원고지), caret, red handwriting
│   ├── TomorrowWorkbench.tsx         # TomorrowReplay & live keystroke Redline checks
│   ├── NoteSheet.tsx                 # Marked-up proof sheet (red proposals → black confirmed print)
│   ├── MessageComposer.tsx           # Dark petrol slab (#0F3B4C) with neutral notes-check framing
│   ├── ContinuityPanel.tsx           # Next-meeting drift diff, reality check, recurring blind spots
│   ├── GapCard.tsx & MeetingScoreTimeline.tsx # Research views & on-demand conversation strip
│   ├── InspectorSheet.tsx & TeamPacketPanel.tsx # Full transcript drawer & MM1: packet merge
│   └── PredictView.tsx               # Clean zero-red recall sheet
├── context/MeetingMirrorProvider.tsx # Client state (sessionStorage meetingmirror:v5 only)
├── i18n/messages.ts                  # 1:1 EN / KO parity (461 keys each)
└── lib/
    ├── transcript.ts & cadence.ts    # Multi-format parser, cutoff/minimal signals, 4 everyday presets
    ├── ledger.ts                     # Execution audit, proof quotes, counterfactuals, safety validator
    ├── continuity.ts                 # Tomorrow simulator, live redline linter, Week-2 drift & blind spots
    ├── rashomon.ts                   # MM1: blind packet protocol & protective merge engine
    └── meetingmirror.ts              # Domain types, strict OpenAI JSON schemas, zero-key mock engine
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

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required—every built-in scenario, custom transcript upload, interactive tomorrow replay, live minutes rewrite, Week-2 drift diff, and team packet merge runs end-to-end deterministically out of the box.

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

- **`sessionStorage`-only persistence:** Transcripts, blind packets, rewrites, study state, and session continuity records live strictly in `sessionStorage` (`meetingmirror:v5`)—never `localStorage` (which stores only the UI language key `meetingmirror:lang`) and never a persistent database.
- **Speaker- & headcount-anonymized mediation:** Protected mediation outputs and repair texts are validated against speaker names, participant ratios/headcounts, hidden theory tags (IPA/TKI), and UI emojis.
- **Zero-contamination recall:** `/predict` and `C0` omit all red accents, empty cells, and carets so participants are never cued before independent recall.

---

## Verification

Run lint, strict TypeScript production build, and the 20-scenario cross-platform zero-key verification suite (`S1–S20` covering APIs, multi-format parsing, `MM1:` packet protocol, P0 sealing, causal counterfactuals, verbatim provenance, execution audit, Tomorrow Simulator, live redline linter, neutral message framing, and Week-2 drift):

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
