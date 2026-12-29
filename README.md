<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Split Mirror Mark" width="44" height="44" />

# MeetingMirror

**Fix the notes together. Check your hunch in private.**
*회의록은 팀과 맞추고, 내 예상은 나만 봐요.*

A **Split Mirror** workspace for post-meeting alignment and meeting-habit training—routing hidden post-meeting divergences into two privacy-separated lenses: a face-saving **Group View** that externalizes missing conditions onto shared meeting notes and next-morning action order, and a strictly private **Personal View** that calibrates your own blind spots against anonymized team reality and builds a reusable one-line habit for your next meeting.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Split Mirror Model](#the-split-mirror-model) · [How It Works](#how-it-works) · [Team Recheck & Research Mode](#team-recheck--research-mode) · [Architecture](#architecture) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-111827?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-111827?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-18181B?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-374151?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-111827?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Zero-Key Verify](https://img.shields.io/badge/Zero--Key%20Suite-22%2F22%20PASS-047857?style=flat-square)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KO-374151?style=flat-square)

<br />

<img src="docs/screenshots/01-setup.png" alt="MeetingMirror Ver.26.0 — Split Mirror Studio homepage with Daylight | Obsidian seam and interactive Tomorrow Collision Timeline" width="960" />

</div>

---

## Table of Contents

- [The Problem: Detection Alone Is Not Enough](#the-problem-detection-alone-is-not-enough)
- [The Split Mirror Model](#the-split-mirror-model)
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

## The Problem: Detection Alone Is Not Enough

Most meeting AI tools assume every conversation reduces cleanly to **one consensus summary**. Even when post-meeting diagnostic probes detect hidden disagreements (e.g., *Illusion of Alignment*, EMNLP 2026), surfacing raw *"Alice disagreed with Bob"* results directly to a small team triggers **defensiveness, blame, and hierarchy-driven conformity**—while fixing notes alone creates tool dependency without helping collaborators notice future blind spots on their own.

| Paradigm | Audits Actual Written Notes | Face-Saving Group Framing | Private 2nd-Order Calibration & Habit Training | Honest 4-State Anti-Self-Grading |
| --- | --- | --- | --- | --- |
| **Summary AI** *(Otter, Read.ai, Granola)* | No | No *(smooths over hesitation)* | No | No |
| **Detection-Only Probing** *(EMNLP 2026)* | Transcript only | Raw divergent choices only | No *(no post-detection framing or training)* | No |
| **Single-User Coach** *(MeetingCoach, tAIfa)* | No | No *(public/upfront scorecards)* | Passive AI verdicts only | No |
| **MeetingMirror (`Ver.26.0`)** | **Yes** *(actual notes + dynamic `/api/probe`)* | **Yes** *(Daylight Group View: direct-manipulation Collision Timeline + inline `[○]` cloze + auto-collapsing cards)* | **Yes** *(Obsidian Personal View: monochrome geometric fork + verified own-turn highlight + 1-tap next-meeting bubble)* | **Yes** *(`open` ○ → `model-aligned` ● dashed → `self-marked` ■ ≠ `recheck-verified` ●✓ solid; language-independent stance checks)* |

---

## The Split Mirror Model

MeetingMirror separates **public face-saving team alignment** from **private individual calibration training** across two dedicated lenses built on the same meeting transcript and optional actual written notes:

1. **Group View (`그룹뷰 · 팀과 맞추기` — Public, Face-Saving Alignment):**
   - Reframes hidden divergences away from people and onto **missing meeting-note conditions and tomorrow's action order**.
   - Supports auditing **real actual meeting notes** (`actualMinutes`) alongside transcripts via `POST /api/probe` (with grounded zero-key fallback), 1-tap condition cards, live keystroke rewrites, and a 4-stance **Conditional Execution Probe**.
   - **Honest 4-State Anti-Self-Grading (`buildRowVerificationState`):**
     - `open` *(Rose)* — Preconditions omitted from the notes.
     - `model-aligned` *(Amber)* — Filled locally (explicitly hypothetical; blocks promotion if conflicting switches create `hasInternalOrderConflict`).
     - `self-marked` *(Neutral Slate)* — Manually marked done by one user; **never spoofs team recheck** and provides an inline reopen action.
     - `recheck-verified` *(Emerald)* — Reached **only** via real observed independent teammate `MM1:` recheck matching draft-bound signatures (`recheckProbeDraftSigs`) with compatible, draft-compliant first moves (`draft-mismatch` and `deadlock-risk` block false agreement).
2. **Personal View (`개인뷰 · 나만 보기` — Strictly Private Obsidian Calibration):**
   - Flips the entire page—header included—to strictly monochrome **Obsidian (`#0B0E14` / `#131823`, silver `#EEF1F6`)** via a directional View Transitions seam wipe (`data-surface="obsidian"` + `data-ink="plain"`, zero cobalt, zero status hues or shapes, zero seat switching) with an explicit lock chip and privacy notice (*"Only you see this · Never included in team messages or codes"*).
   - **2nd-Order Calibration:** Compares your pre-mirror 2-tap prediction & confidence (`Surely same` .. `Surely different`, frozen on `/mirror` exposure) against **anonymized team reality** (`observed-team` requires `>= 2` independent pre-edit teammate responses to prevent small-team re-identification; never names teammates or headcounts).
   - **Self-Anchored Moment & Micro-Habit:** Quotes **only your own verified verbatim turn** (with teammate names scrubbed) and helps you draft & save an intention (`savedIntention`) for one reusable question to ask in your next meeting—tracked separately from actual follow-up `observedUse` (`used` / `skipped`) and kept collapsed by default on `/takeaway`.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Home — 50/50 Daylight | Obsidian Split Mirror Studio (<code>/</code>)</b><br/>
      Page-wide Daylight | Obsidian split stage with 1-line mirrored typography, a live dual-material Split Object straddling the seam (tappable dropped <code>09:40</code> stop on the Daylight <b>Tomorrow Collision Timeline</b> + monochrome fork preview on Obsidian, with a mobile <code>[Group | Personal]</code> switcher), an Electric Cobalt seam CTA, a visual 3-station <i>How it works</i> sheet, a swipeable gallery with meeting fingerprints, and a Klein blue closing band.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Home — 50/50 Daylight | Obsidian Split Mirror Studio with live dual-material Split Object" />
    </td>
    <td width="50%">
      <b>2 · My Guess — Daylight Plain-Ink Focus Studio &amp; Single-Question Swap (<code>/predict</code>)</b><br/>
      Pure monochrome Daylight focus studio (<code>data-ink="plain"</code>, header included): 2-node visual order cards (<code>●───▶○</code>) that fold into a 1-line chip as Question 2 (5-key recessed room scale) slides into the same card—zero bottom-bar occlusion on mobile and frozen automatically once results open.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Step 2 My Guess — Daylight monochrome focus studio and 5-key room expectation selector" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3A · Group View — Direct-Manipulation Collision Timeline &amp; Inline Cloze (<code>/mirror</code>)</b><br/>
      Click or drag the dropped lane B stop directly on the recessed <b>Tomorrow Collision Timeline</b> to open action-first placement slots, watch partial (<code>1/2</code>) and conflicting selections stay honestly open while complete fixes auto-collapse into inline <code>+</code> diff chips, and verify with an optional collapsed team recheck.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 3A Group View — Daylight studio, split lens switch, and Two-Lane Tomorrow Collision Timeline" />
    </td>
    <td width="50%">
      <b>3B · Personal View — Full-Page Obsidian Monochrome Fork &amp; 1-Tap Habit (<code>/mirror</code>)</b><br/>
      Switching lenses wipes the entire workspace—header included—into strictly monochrome Obsidian (<code>#0B0E14</code> / <code>#131823</code>, zero cobalt or status hues), featuring a geometric fork comparison (dashed border for labelled sample team vs. solid border for anonymized real team), trigger-underlined own-turn quote, and a 1-tap speech bubble with inline edit.
      <br/><br/>
      <img src="docs/screenshots/03b-personal.png" alt="Step 3B Personal View — Full-page Obsidian monochrome private mirror with facing comparison tray" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <b>4 · Send &amp; Carryover — Daylight Notes, Klein Blue Slab &amp; Mobile Tabs (<code>/takeaway</code>)</b><br/>
      Compact Daylight Edited Notes sheet with honest 4-state badges and inline quick-add chips beside the compressed <b>Klein Blue (<code>#0A2BB8</code>)</b> outgoing message slab (graphite in <code>C0</code>, WAI-ARIA <code>[Message | Notes]</code> tabs under 1100px with zero dock occlusion), paired with an unmounted-until-opened <b>Obsidian</b> private memo island.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 4 Send — Daylight Notes sheet, Klein blue outgoing message slab, and Obsidian private memo island" width="960" />
    </td>
  </tr>
</table>

---

## How It Works

```mermaid
flowchart LR
    N["1 · Notes (/)\nSplit Mirror hero preview,\n4 everyday meetings, or\ntranscript + optional actual notes"] --> P["2 · Blind Check (/predict)\n2-tap first move + 5-point\nroom expectation (frozen pre-mirror)"]
    N -. "Skip straight to notes" .-> M
    P --> M["3 · Split Mirror (/mirror)\nGroup View: missing conditions & 4-state recheck\nPersonal View: private calibration & 1-line habit"]
    M -. "Draft-bound signed MM1:\nRecheck exchange" .-> M
    M --> S["4 · Send (/takeaway)\nEdited Notes + Face-Saving Message\nWeek-2 Drift (incl. unobserved) + Collapsed Private Memo"]
```

| Step | Route | What You Do | Underlying Engine |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Toggle **Group View** and **Personal View** on the live hero card, pick from 4 everyday meetings (*Open Demo Event*, *Spring Sale*, *Team Offsite*, *Late-Delivery Review*), or paste/drop a `.txt`/`.vtt`/`.srt`/Clova log with optional **actual meeting notes**. | `transcript.ts`, `cadence.ts`, `buildDecisionLedger(actualMinutes)`, `POST /api/probe`, `POST /api/analyze`. |
| **2 · Blind Check** | `/predict` | Answer 2 quick taps per decision (your first move + 5-point room expectation) in calm plain ink (`data-ink="plain"`). Frozen automatically on first `/mirror` exposure; mandatory Pure Blind Recall in `C1`/`C2`. | `MeetingMirrorProvider` (`topicActionChoices`, `roomExpectations`, `preMirrorTopicActions`, `roomExpectationsFrozenAt`). |
| **3 · Split Mirror** | `/mirror` | Switch cleanly between **Group View** (condition fixes, live rewrite, 4-state `ExecutionProbe` with `draft-mismatch`/`deadlock-risk`/`self-marked` separation, and draft-bound `MM1:` recheck) and **Personal View** (private calibration, verified own-turn revisit, and next-meeting habit). | `personal.ts` (`buildPersonalMirrorReport`, `buildGroupFramingView`), `ledger.ts` (`buildTurnDotMap`, `evaluateExecutionCompatibility`, `buildRowVerificationState`), `continuity.ts` (`TomorrowTrack`, live redline). |
| **4 · Send** | `/takeaway` | Copy added lines, copy a neutral check-in message (zero red buttons, private habits strictly excluded), track Week-2 drift (`held` / `slipped` / `recurred` / `unobserved`), and review saved habits inside a collapsed-by-default private fold. | `buildRoleFollowUpClauses`, `validateRepairTextSafety`, `analyzeNextMeetingDrift`, `buildTeamBlindSpotMap`. |

---

## Team Recheck & Research Mode

MeetingMirror supports zero-backend multi-party verification and controlled HCI/CSCW studies:

- **Privacy-Strict Packet Protocol (`mm-packet-v1`):** Teammates swap UTF-8-safe `MM1:` codes (or `.json`) carrying an irreversible FNV-1a `transcriptHash`, categorical recall picks (`topicActions`), `conditionalProbes`, `recheckProbes`, and draft-bound per-row `rowRecheckSignatures`. **Private `roomExpectations` and `personalHabits` are strictly excluded from team packets**, and editing a row immediately invalidates stale recheck answers in both evaluation and export.
- **Controlled Study Framing & View Arms:**
  - **Framing comparison (`?mode=research&framing=raw|anon|artifact`):** Compares speaker-attributed `raw` baseline (strictly gated to authorized research sessions without locked conditions), fully speaker-anonymized `anon` across Hero/Timeline/GapCards/Quotes, and default condition-centered `artifact` framing. Bare `?framing=raw` outside research mode is forced back to `artifact`.
  - **View comparison (`?views=group-only|split`):** Defaults to `split` in general mode and `group-only` under `C1`/`C2` unless `?views=split` is passed (`C0` never shows lenses).
  - **Legacy `C0`/`C1`/`C2` & `mm-study-v1` Export:** Preserves full backward compatibility for `C0` (plain monochrome summary), `C1` (solo pure-blind), and `C2` (multi-party protective mediation with readiness gate & `W1–W3`), exporting allowlisted `mm-study-v1` JSON (with confidence-bucketed `splitMirror` calibration stats separating `savedIntentionCount` from `observedHabitUsedCount`) and 59-column CSV aggregation via `npm run study:csv`.

---

## Theoretical Grounding

Diagnostic labels remain strictly inside `internalAnalysis` and the collapsed research-only debug drawer—never in user-facing copy.

| Dimension | Reference | Operationalization |
| --- | --- | --- |
| **Hidden Divergence Beyond Detection** | *Illusion of Alignment* (Liu et al., EMNLP 2026); Grounding in Communication (Clark & Brennan, 1991) | Extends post-meeting diagnostic probing into how teams safely frame, negotiate, and re-verify divergent next-morning actions. |
| **Public Face-Saving, Private Calibration** | Face-work (Goffman, 1955); Feedback Intervention Theory (Kluger & DeNisi, 1996) | Group View focuses strictly on missing note conditions and sequence (low face threat); Personal View privately calibrates 2nd-order room expectations on verified own turns. |
| **Anti-Self-Grading & Small-Team Safety** | *Motivated Reasoning* (Kunda, 1990); Disclosure Suppression | Separates `self-marked` from `recheck-verified`, blocks conflicting fixes/stale signatures, requires `>= 2` independent peers for `observed-team`, and preserves `>= 8` char `"Disputed & set aside"`. |
| **Tool-Free Behavioral Transfer** | Implementation Intentions (Gollwitzer, 1999) | Separates next-meeting phrasing `savedIntention` from actual follow-up `observedUse` and Week-2 `unobserved`-aware drift tracking. |

---

## Architecture

Next.js 16 App Router (`React 19` + `TypeScript 5` + `Tailwind CSS v4`) with `sessionStorage`-only client state (`meetingmirror:v7`) and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                       # Counterchange split-circle monochrome seam brand mark
│   ├── layout.tsx                     # Schibsted Grotesk, Noto Sans KR, Geist Mono (ASCII times) + pre-paint study shield
│   ├── globals.css & styles/*.css     # @layer tokens, base, components ("Split Mirror Studio" 3-field system · DESIGN.md)
│   ├── page.tsx                       # Step 1 · SetupView (50/50 Split Mirror Home + actual notes studio)
│   ├── predict/page.tsx               # Step 2 · PredictView (Daylight Focus Studio / Pure Blind Recall)
│   ├── mirror/page.tsx                # Step 3 · MirrorView (Daylight Group View <-> Obsidian Personal View seam wipe)
│   ├── takeaway/page.tsx              # Step 4 · TakeawayView (NoteSheet + Klein Blue Slab + Obsidian Private Island)
│   └── api/
│       ├── probe/route.ts             # POST — dynamic LLM/fallback probes grounded in transcript & actual notes
│       ├── analyze/route.ts           # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts           # POST — speaker- & headcount-anonymized team mediation
│       ├── refine/route.ts            # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts         # POST — later-transcript cue detection
├── components/meetingmirror/
│   ├── HeaderNav.tsx                  # 56px opaque surface header (inherits Daylight/Obsidian + private lock chip + 4-step rail)
│   ├── SetupView.tsx, ShowcaseWindow.tsx & HowItWorks.tsx # 50/50 split stage, dual-material Split Object, 3-station sheet, Klein close
│   ├── ScenarioBento.tsx & demoModel.ts   # Asymmetric 7+5 / 5+7 gallery with live meeting fingerprints
│   ├── PredictView.tsx                # Sculpted Daylight plain-ink Focus Studio + 5-key recessed RoomScale
│   ├── MirrorView.tsx, PersonalMirrorView.tsx & GuideStrip.tsx # View-Transition seam flip, Daylight Group & full-page Obsidian Personal folio
│   ├── DotMap.tsx & LineStage.tsx     # Decision rail & sculpted --elev-2 Group worksheet
│   ├── TomorrowTrack.tsx              # Two-Lane Tomorrow Collision Timeline (dropped lane B + rose return / dashed amber / square self / checked emerald)
│   ├── ExecutionProbe.tsx             # 4-stance probe (embedded single-pill mode in general / full stepper in study)
│   ├── TomorrowWorkbench.tsx & marks.tsx # Per-person order view, live keystroke checks, proposal helpers
│   ├── NoteSheet.tsx                  # Daylight Edited Notes sheet (+ full-tint lines, honest 4-state badges, full anon masking)
│   ├── MessageComposer.tsx            # Klein Blue slab (#0A2BB8; graphite in C0) with neutral check-in & no-auto-send notice
│   ├── ContinuityPanel.tsx            # Collapsed optional Week-2 drift (held/slipped/recurred/unobserved), reality check, blind spots
│   ├── GapCard.tsx & MeetingScoreTimeline.tsx # Research views, framing arms, inline C2 mediation & W1–W3
│   └── InspectorSheet.tsx & TeamPacketPanel.tsx # Full transcript drawer & MM1: team merge
├── context/MeetingMirrorProvider.tsx  # Client state (sessionStorage meetingmirror:v7 only)
├── i18n/messages.ts                   # 1:1 EN / KO parity (677 keys each, Toss ~해요 Korean copy)
└── lib/
    ├── personal.ts                    # Personal calibration, disclosure suppression, Group framing & /api/probe fallback
    ├── transcript.ts & cadence.ts     # Multi-format parser, cutoff/minimal signals, 4 everyday presets
    ├── ledger.ts                      # Actual-notes audit, dot map, probe compatibility, 4-state verification
    ├── continuity.ts                  # TomorrowTrack storyboard, live redline linter, unobserved-aware Week-2 drift
    ├── rashomon.ts                    # MM1: packet protocol (strict privacy allowlist), draft-bound signatures
    └── meetingmirror.ts               # Domain types, strict OpenAI JSON schemas, zero-key mock engine
```

### API Endpoints

| Endpoint | Purpose | Zero-Key Fallback |
| --- | --- | --- |
| `POST /api/probe` | Generates turn-grounded diagnostic probes, missing conditions, and personal micro-habits from any transcript + optional `actualMinutes` (`gpt-5.4-mini`, `strict: true`). | Grounded `buildDynamicProbeFallback()` verifying turns/timestamps and `sourceKind`. |
| `POST /api/analyze` | Parses numbered `[turn-N]` transcript lines into turn-anchored `AnalysisResult`. | Deterministic perspective-aware mock engine (`createMockAnalysis`). |
| `POST /api/mediate` | Synthesizes speaker- and headcount-anonymized `mediatedSummary` + `bridgeQuestion`. | Deterministic `createMockMediation()` with name/headcount sanitizer. |
| `POST /api/refine` | Applies `confirmed` / `intent-gap` / `contested` stances (preserving counter-reads) and recomposes habits. | Deterministic local refinement & recomposition. |
| `POST /api/follow-up` | Checks a later transcript for whether a committed cue or condition held. | Deterministic lexical & quote matcher. |

---

## Getting Started

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required—every built-in scenario, custom transcript + actual meeting notes upload, Group View alignment, Personal View calibration & micro-habit practice, signed `MM1:` recheck swap, and Week-2 drift diff runs end-to-end deterministically out of the box.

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

- **`sessionStorage`-only persistence:** Transcripts, actual meeting notes, blind/recheck packets, room expectations, personal habits, rewrites, study state, and continuity records live strictly in `sessionStorage` (`meetingmirror:v7` with automatic migration from `v6`/`v5`/`v4`/`v3`) and never a persistent database. `localStorage` is strictly limited to the UI locale preference key (`meetingmirror:lang`, `ko` | `en`) and never stores meeting content or personal data.
- **Strict Group vs. Personal privacy boundary:** `roomExpectations` and `personalHabits` never enter `MM1:` share codes, copied notes, or team messages; Personal View flips to monochrome Obsidian, suppresses team splits under `< 2` independent peers or `<= 2` speakers, and quotes only verified turns by `focusPerson`; private training memos stay collapsed and unmounted by default on `/takeaway` (mounting inside an Obsidian island when opened).
- **Zero-contamination recall & pre-hydration study shield:** `/predict`, Personal View, `C0`, and study entry (`/?mode=research`) render with `data-ink="plain"`—omitting all cobalt/status cues and shapes. Study URLs (`?condition=C0|C1|C2`, `?mode=research`) and stored `v7`–`v3` study sessions also trigger a synchronous pre-paint shield in `layout.tsx` (independent of storage availability) so the general Split Mirror demo never flashes before hydration, and `?framing=anon` masks speaker names consistently across both `/mirror` and `/takeaway`.

---

## Verification

Run lint, strict TypeScript production build, and the 22-scenario cross-platform zero-key verification suite (`S1–S22` covering APIs, multi-format parsing, `MM1:` packet protocol, P0 sealing, causal counterfactuals, verbatim provenance, execution audit, Tomorrow Simulator, live redline linter, neutral message framing, Week-2 `unobserved`-aware drift, evidence map, Conditional Execution Probe, `TomorrowTrack`, and Ver.22 Split Mirror privacy, actual-notes audit, `/api/probe`, 4-state anti-self-grading, and calibration regressions):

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

- [`DESIGN.md`](DESIGN.md) — Visual design system contract (*Split Mirror Studio*, 3-field Daylight/Obsidian/Klein palette, Schibsted Grotesk + Noto Sans KR + Geist Mono, composite elevation, seam wipe & Two-Lane Collision Timeline)
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Engineering handoff guide, codebase map, data contracts, and invariants
- [`docs/PRD.md`](docs/PRD.md) — Product requirements specification
- [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md) — Contributor & AI coding-agent engineering rules
- [`archive/`](archive/README.md) — Earlier prototypes preserved for reference (excluded from builds)
