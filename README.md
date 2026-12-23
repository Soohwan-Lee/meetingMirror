<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Tomorrow Dry-Run Mark" width="44" height="44" />

# MeetingMirror

**One line in the notes. Two different tomorrows.**
*회의록은 한 줄인데, 내일 아침은 두 갈래예요.*

A 1-minute pre-execution dry-run for meeting notes—showing how tomorrow morning splits when a conversation precondition is left off the notes, letting you add the missing condition in one tap, testing what teammates would actually do first under the same trigger, and verifying alignment through independent per-row signed team recheck.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Tomorrow Dry-Run Model](#the-tomorrow-dry-run-model) · [How It Works](#how-it-works) · [Team Recheck & Research Mode](#team-recheck--research-mode) · [Architecture](#architecture) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-111827?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-111827?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-18181B?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-374151?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-111827?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Zero-Key Verify](https://img.shields.io/badge/Zero--Key%20Suite-21%2F21%20PASS-047857?style=flat-square)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KO-374151?style=flat-square)

<br />

<img src="docs/screenshots/01-setup.png" alt="MeetingMirror Ver.21.0 — Tomorrow Dry-Run homepage showing a one-line meeting note beside two conflicting next-morning action cards" width="960" />

</div>

---

## Table of Contents

- [The Problem: One-Line Notes, Two Different Tomorrows](#the-problem-one-line-notes-two-different-tomorrows)
- [The Tomorrow Dry-Run Model](#the-tomorrow-dry-run-model)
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

## The Problem: One-Line Notes, Two Different Tomorrows

Most meeting AI tools assume every conversation reduces cleanly to **one consensus summary**. When a fast closing (*"Let's lock the lounge and send invites"*) cuts off a precondition (*"Last time we sent invites before checking chairs and mics..."*), standard notes preserve the *what* and silently drop the *what first*.

Even worse, tools that merely flag omissions and auto-mark a local edit as "resolved" grade their own homework—never checking whether teammates would actually start in compatible order tomorrow morning.

| Paradigm | Compresses to Single Summary | Dry-Runs Tomorrow's Action Order | Tests Independent Execution Choices | Separates Draft Fix from Team Recheck |
| --- | --- | --- | --- | --- |
| **Summary AI** *(Otter, Read.ai, Granola)* | Yes | No *(smooths over hesitation)* | No | No |
| **Summary Provenance Audits** | Links quotes | Static omission highlight only | No | No |
| **Single-User Coach** *(MeetingCoach, tAIfa)* | Yes | No *(upfront verdict)* | No | No |
| **MeetingMirror (`Ver.21.0`)** | **No** *(decision vs. transcript check)* | **Yes** *(side-by-side Tomorrow Morning Cards)* | **Yes** *(4-stance Conditional Probe)* | **Yes** *(`open` rose → `model-aligned` amber → `recheck-verified` emerald)* |

---

## The Tomorrow Dry-Run Model

MeetingMirror treats every meeting-notes line as a **testable pre-execution contract** across three clear visual states—using calm, high-contrast semantic tones (**Rose** = open split · **Amber** = filled locally, awaiting team recheck · **Emerald** = verified by team):

1. **Transcript Provenance ≠ Participant Intent:** Spoken turns from the meeting power each decision's verbatim quote and clickable evidence bar (`buildTurnDotMap`), while each person's next-morning action under an ambiguous trigger is collected separately via the **Conditional Execution Probe** (`getTopicConditionalProbe`).
2. **Role Division ≠ Execution Clash:** Picking *"Not my call"* (`out-of-scope`) never counts as a conflict or false consensus; only incompatible actions under the same trigger (*proceed immediately* vs. *wait for a prerequisite / clarify*) flag an execution clash (`evaluateExecutionCompatibility`).
3. **Draft Alignment ≠ Team Verification (Anti-Self-Grading):** Selecting a missing condition or rewriting a line moves a decision from **`1 Open`** *(rose)* to **`2 Filled in (expected)`** *(amber, explicitly marked hypothetical)*. A decision reaches **`3 Team rechecked`** *(emerald)* **only** when teammates swap matching per-row signed `MM1:` recheck codes confirming compatible first steps on that exact revision—or when the team explicitly confirms it. Changing or removing a fix immediately invalidates stale signatures.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Notes (<code>/</code>)</b><br/>
      Asymmetric Warm Paper hero pairing a live one-line note with side-by-side <i>Tomorrow Morning Cards</i> (<code>09:10 Taeyun</code> vs. <code>09:40 Jisu</code>) and a 1-tap toggle that re-orders tomorrow in real time.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Notes — Tomorrow Dry-Run homepage with live interactive morning split preview" />
    </td>
    <td width="50%">
      <b>2 · Dry-Run (<code>/mirror</code>)</b><br/>
      Calm 2-column workspace: sticky decision rail with clickable evidence ticks on the left, paired with spacious cards for verbatim evidence, Tomorrow Morning Cards, 1-tap condition options, and the 3-stage Conditional Execution Probe on the right.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 2 Dry-Run — Decision rail, Tomorrow Morning Cards, selectable condition fixes, and Execution Probe" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3 · Send (<code>/takeaway</code>)</b><br/>
      Clean white Edited Notes card (emerald confirmed bars, amber awaiting-recheck bars, zero strike-through) beside a dark graphite (<code>#18181B</code>) team message card with neutral check-in framing and Week-2 drift tracking.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 3 Send — Edited Notes card beside dark graphite Team Message card" />
    </td>
    <td width="50%">
      <b>Research Pure Blind Recall (<code>/predict</code>)</b><br/>
      Under <code>?mode=research&amp;condition=C1|C2</code>, verbatim dialogue, evidence ticks, and all rose/amber/emerald cues stay sealed until participants record independent recall.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Research Step 2 — Pure Blind Recall with calm monochrome neutrality" />
    </td>
  </tr>
</table>

---

## How It Works

```mermaid
flowchart LR
    N["1 · Notes (/)\nInteractive Tomorrow Dry-Run preview,\n4 everyday meetings, or .txt / .vtt / .srt"] --> M["2 · Dry-Run (/mirror)\nDecision Rail + Tomorrow Morning Cards\nSelectable fixes · Live rewrite · ExecutionProbe"]
    N -. "Optional 30s read\nor C1/C2 blind study" .-> P["Pure Blind Recall (/predict)\nZero conflict colours · Zero evidence ticks"]
    P -.-> M
    M -. "Per-row signed MM1:\nRecheck exchange" .-> M
    M --> S["3 · Send (/takeaway)\nEdited Notes + Neutral Team Message\nWeek-2 Drift Diff & Team Blind-Spot Map"]
```

| Step | Route | What You Do | Underlying Engine |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Toggle *"Check first, then send"* on the live Dry-Run card to see tomorrow re-order in real time, pick from 4 zero-jargon everyday meetings (*Open Demo Event*, *Spring Sale*, *Team Offsite*, *Late-Delivery Review*), or drop a `.txt`, Zoom/Teams `.vtt`, `.srt`, or Clova log. | Deterministic multi-format parser (`transcript.ts`, `cadence.ts`) + `buildTurnDotMap()` + `buildTomorrowStoryboard()` while running `/api/analyze`. |
| **2 · Dry-Run** | `/mirror` | Walk through each decision `01 → 02 → 03`: inspect the verbatim quote and clickable evidence ticks, preview how tomorrow's 3 morning steps clash or align, pick a missing condition card (or click **Write it myself** for live keystroke slot checking), answer the 4-stance **Conditional Execution Probe**, and swap per-row signed `MM1:` recheck codes to upgrade from amber Stage `2` *(expected)* to emerald Stage `3` *(team rechecked)*. | `ledger.ts` (`buildTurnDotMap`, `getTopicConditionalProbe`, `evaluateExecutionCompatibility`, `buildRowVerificationState`) + `continuity.ts` (`TomorrowTrack`, live redline linter) + `InspectorSheet` with `>= 8` char counter-read guard. |
| **3 · Send** | `/takeaway` | Copy added lines, track confirmed rows (emerald, zero strike-through) vs. waiting rows (amber), copy a Slack/Email/In-person message defaulting to a face-saving **neutral notes-check** frame, share your recheck code, and compare against next week's transcript in **Check it again next week**. | Clause-linked composer (`buildRoleFollowUpClauses`, `validateRepairTextSafety`) + deterministic Week-2 drift diff (`held` / `slipped` / `recurred`) + behavior-level recurring blind-spot map. |

---

## Team Recheck & Research Mode

MeetingMirror supports zero-backend multi-party verification and controlled HCI studies:

- **Per-Row Signed Recheck Protocol (`mm-packet-v1`):** Teammates swap UTF-8-safe `MM1:` codes (or `.json`) carrying an irreversible FNV-1a `transcriptHash`, categorical recall picks, `conditionalProbes`, `recheckProbes`, and per-row `rowRecheckSignatures`—never raw transcript utterances or rewritten prose. Changing a fix on Row 1 invalidates only Row 1's signature while preserving Row 2's verification; removing a fix immediately reverts the row to `open`.
- **Controlled Study Instrumentation (`?mode=research` · `?condition=C0|C1|C2&pid=P01`):**
  - `C0` *(Plain Summary Baseline)* — Neutral monochrome summary only (`data-ink="plain"`); zero rose/amber/emerald cues or evidence ticks.
  - `C1` *(Solo Pure-Blind)* — Enforces masked `/predict` recall before `/mirror`, mounts `<ExecutionProbe>` without sample simulation or team-code exchange, and enforces `>= 8` char Anti-Collusion counter-reads.
  - `C2` *(Multi-Party Protective Mediation)* — Enforces masked `/predict` + peer packet readiness gate + speaker- & headcount-anonymized mediation (`roomConsensusIllusion`, `mediatedSummary`, `namesLocked`, inline `W1–W3` probes locked to `targetHotspotId`).
  - Exports allowlisted `mm-study-v1` JSON telemetry (including `executionVerification` conflict & recheck metrics; zero raw transcript or private jot text) and aggregates batches into a **59-column** CSV via `npm run study:csv`.

---

## Theoretical Grounding

Diagnostic labels remain strictly inside `internalAnalysis` and the collapsed research-only debug drawer—never in user-facing copy.

| Dimension | Reference | Operationalization |
| --- | --- | --- |
| **False Consensus & Divergent Action** | Pluralistic Ignorance; *Illusion of Transparency* (Gilovich, 1998); *Signal Amplification Bias* (Vorauer, 1998) | Maps omitted preconditions directly to next-morning order clashes and independent conditional action choices. |
| **Non-Defensive Calibration** | Feedback Intervention Theory (Kluger & DeNisi, 1996); SOKA (Vazire, 2010) | Highlights **order mismatches and missing conditions**, never people; zero personality scores or fixed-trait labels. |
| **Anti-Collusion & Small-Team Safety** | *Motivated Reasoning* (Kunda, 1990); Protective Abstraction | Disputing requires an `>= 8` char grounded rationale preserved in `"Disputed & set aside"`; protected mediation & recheck omit speaker names and exact headcounts. |
| **Transfer to Next Meeting** | Implementation Intentions (Gollwitzer, 1999) | Converts open gaps into face-saving check-in messages, `When → Then` cues, Week-2 drift tracking, and behavior-level team blind-spot maps. |

---

## Architecture

Next.js 16 App Router (`React 19` + `TypeScript 5` + `Tailwind CSS v4`) with `sessionStorage`-only client state (`meetingmirror:v6`) and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                       # Split-to-aligned geometric mirror brand mark
│   ├── layout.tsx                     # Plus Jakarta Sans, Noto Sans KR, JetBrains Mono (timestamps only)
│   ├── globals.css & styles/*.css     # @layer tokens, base, components ("Warm Paper & Calm Ink" system)
│   ├── page.tsx                       # Step 1 · SetupView (Notes)
│   ├── predict/page.tsx               # Optional Read Check / Research Pure Blind Recall (plain monochrome)
│   ├── mirror/page.tsx                # Step 2 · MirrorView (Decision Rail + LineStage / Study GapCard)
│   ├── takeaway/page.tsx              # Step 3 · TakeawayView (NoteSheet + Graphite Card + ContinuityPanel)
│   └── api/
│       ├── analyze/route.ts           # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts           # POST — speaker- & headcount-anonymized team mediation
│       ├── refine/route.ts            # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts         # POST — later-transcript cue detection
├── components/meetingmirror/
│   ├── HeaderNav.tsx                  # 56px frosted alabaster header (3-step general / 4-step study)
│   ├── SetupView.tsx & ShowcaseWindow.tsx # Asymmetric Dry-Run hero + interactive Tomorrow preview card
│   ├── ScenarioBento.tsx & demoModel.ts   # 2×2 everyday meetings grid with missing-condition badges
│   ├── DotMap.tsx & LineStage.tsx     # Sticky Decision Rail (clickable evidence ticks) + spacious Dry-Run cards
│   ├── TomorrowTrack.tsx              # Side-by-side Tomorrow Morning Cards + rose/amber/emerald order banner
│   ├── ExecutionProbe.tsx             # 4-stance Conditional Probe, 3-stage pill stepper & signed MM1: recheck
│   ├── TomorrowWorkbench.tsx & marks.tsx # Per-person order view, live keystroke checks, proposal helpers
│   ├── NoteSheet.tsx                  # Edited Notes card (emerald confirmed / amber waiting / rose open)
│   ├── MessageComposer.tsx            # Dark graphite card (#18181B) with neutral check-in & recheck code
│   ├── ContinuityPanel.tsx            # Week-2 drift summary (held/slipped/recurred), reality check, blind spots
│   ├── GapCard.tsx & MeetingScoreTimeline.tsx # Research views, inline C2 mediation & W1–W3 probes
│   ├── InspectorSheet.tsx & TeamPacketPanel.tsx # Full transcript drawer & MM1: team merge
│   └── PredictView.tsx                # Clean monochrome recall sheet
├── context/MeetingMirrorProvider.tsx  # Client state (sessionStorage meetingmirror:v6 only)
├── i18n/messages.ts                   # 1:1 EN / KO parity (506 keys each, Toss ~해요 Korean copy)
└── lib/
    ├── transcript.ts & cadence.ts     # Multi-format parser, cutoff/minimal signals, 4 everyday presets
    ├── ledger.ts                      # Evidence map, conditional probe, compatibility, 3-state verification, safety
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

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required—every built-in scenario, custom transcript upload, interactive Tomorrow Dry-Run, live minutes rewrite, conditional execution probe, signed `MM1:` recheck swap, and Week-2 drift diff runs end-to-end deterministically out of the box.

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
- **Zero-contamination recall:** `/predict`, `C0`, and study entry (`/?mode=research`) render with `data-ink="plain"`—omitting all rose/amber/emerald cues and evidence ticks so participants are never primed before independent recall.

---

## Verification

Run lint, strict TypeScript production build, and the 21-scenario cross-platform zero-key verification suite (`S1–S21` covering APIs, multi-format parsing, `MM1:` packet protocol, P0 sealing, causal counterfactuals, verbatim provenance, execution audit, Tomorrow Simulator, live redline linter, neutral message framing, Week-2 drift, evidence map, Conditional Execution Probe, `TomorrowTrack`, and per-row signed Recheck verification):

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
