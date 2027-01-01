<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Mark" width="44" height="44" />

# MeetingMirror

**Catch lines your team could read differently, before you send the notes.**
*회의록을 보내기 전에, 다르게 읽힐 문장을 먼저 찾아요.*

A **Pre-Send Meeting Notes Check** workspace built on the official **Microsoft Fluent 2 Web** design system—paste meeting notes (or a transcript, or both) to surface sentences your team could execute differently, separate what was decided from what still needs a quick `To confirm:` question, copy one unified document, and optionally verify drafts with independent teammate `MM1:` rechecks.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Core Workflow](#core-workflow) · [Team Recheck & Research Mode](#team-recheck--research-mode) · [Architecture](#architecture) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-0F6CBD?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-242424?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-242424?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-424242?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-242424?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Fluent 2 Web](https://img.shields.io/badge/Design%20System-Fluent%202%20Web-0F6CBD?style=flat-square)
![Zero-Key Verify](https://img.shields.io/badge/Zero--Key%20Suite-22%2F22%20PASS-0E700E?style=flat-square)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KO-424242?style=flat-square)

<br />

<img src="docs/screenshots/01-setup.png" alt="MeetingMirror Ver.27.0 — Official Microsoft Fluent 2 Web start page with unified notes/transcript input and honest before/after preview" width="960" />

</div>

---

## Table of Contents

- [The Problem: Clean Notes Still Split Execution](#the-problem-clean-notes-still-split-execution)
- [Core Workflow: Fix or Ask in One Document](#core-workflow-fix-or-ask-in-one-document)
- [Visual Walkthrough](#visual-walkthrough)
- [Team Recheck & Research Mode](#team-recheck--research-mode)
- [Theoretical Grounding](#theoretical-grounding)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Privacy & Design Invariants](#privacy--design-invariants)
- [Verification](#verification)
- [Documentation & Archive](#documentation--archive)

---

## The Problem: Clean Notes Still Split Execution

Most meeting AI tools assume every conversation compresses cleanly into **one consensus summary**. Yet polite nods, deferred proposals, and omitted preconditions routinely turn a crisp note like *"Move ahead with invites"* into conflicting next-day actions—while surfacing raw *"Alice disagreed with Bob"* results directly to a small team triggers defensiveness, blame, and hierarchy-driven conformity.

| Paradigm | Works on Notes Alone or Transcript + Notes | Separates Decided vs. Unadopted / Undecided | Honest 4-State Anti-Self-Grading & Ownership Deadlock Guard | Official Big-Tech Web Design System |
| --- | --- | --- | --- | --- |
| **Summary AI** *(Otter, Read.ai, Granola)* | Transcript-led | No *(smooths hesitation into decided bullets)* | No | Proprietary |
| **Detection-Only Probing** *(EMNLP 2026)* | Transcript only | Raw divergent choices only | No | Research prototype |
| **MeetingMirror (`Ver.27.0`)** | **Yes** *(100% local deterministic notes-only check + combined transcript/notes preserving every pasted line)* | **Yes** *(tags `undecided` vs. `deferred-or-unadopted`; default safe `To confirm:` question attachment + visible `Proposal` markers)* | **Yes** *(`open` warning → `model-aligned` brand draft/question → `self-marked` neutral ≠ `recheck-verified` emerald; blocks unowned prerequisite deadlock)* | **Yes** *(verified Microsoft Fluent 2 Web `@fluentui/tokens` light/dark + Apple HIG Progressive Disclosure & Privacy Transparency)* |

---

## Core Workflow: Fix or Ask in One Document

1. **Paste Meeting Notes or a Transcript (`/`):**
   - Drop or paste plain meeting notes, a multi-speaker transcript (`.txt`/`.vtt`/`.srt`/`.md`/Clova), or both—or open one of 4 built-in everyday meetings in one click.
   - Notes-only sessions run **100% locally in your browser** (zero server calls, zero fabricated timestamps or speakers, zero false alarms on concrete deadlines like *"Mina will send the follow-up email by 3 pm Friday"*).
   - Combined transcript + notes sessions preserve **every pasted note line in its original order**, never silently dropping extra decisions or injecting unpasted lines.
2. **Inspect & Resolve in One Unified Document (`/mirror`):**
   - Flagged lines carry crisp **Fluent 2 Warning** underlines. Selecting a line opens the contextual **360px Inline Drawer** (overlay/bottom sheet `< 1100px` with `Escape` focus restoration) showing:
     - **Honest provenance badge** (`Left undecided`, `Raised, not adopted`, `Two ways to read this line`).
     - **Clock-free two-way reading contrast** showing how teammates can execute the exact same sentence differently (zero invented `09:10`/`09:40` clocks, zero speaker blame).
     - **Fix or Ask:** Default safe **`Attach a question`** (`확인 필요:` / `To confirm:` inline callout that never asserts an unagreed decision), **`Edit the line`** (draft wording with visible `Proposal` / `(to confirm)` markers and live Korean/English temporal-contradiction checking), or **`Skip / mark done`** (honest neutral self-mark blocked by active contradictions).
     - **Progressive disclosures:** Collapsed timestamped transcript quotes (when a transcript is attached) and optional **10-second Team Recheck** (`MM1:` signed draft-bound exchange with explicit prerequisite-starter confirmation blocking unowned-prerequisite deadlocks!).
3. **Preview & Copy Once (`/mirror` Drawer & `/takeaway`):**
   - Toggle **Preview copy** to inspect the exact single clipboard text (zero duplicated questions, zero stacked qualifiers) and copy with **`Copy notes`** or **`Copy questions only`**—with explicit *"Copied · nothing sent automatically"* confirmation.
   - Optional `/takeaway` view pairs neutral Fluent 2 `NoteSheet` + `MessageComposer` + Week-2 drift tracking (`held` / `slipped` / `recurred` / `unobserved`) when a transcript is attached.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Start — Official Microsoft Fluent 2 Web Home (<code>/</code>)</b><br/>
      Single clear headline, unified notes-or-transcript input with <code>6.19:1</code>/<code>6.26:1</code> accessible outline, honest browser-tab &amp; server/AI privacy disclosure, one primary Fluent Brand button (<code>#0F6CBD</code>), 4 one-click examples, and an honest before/after card citing transcript moments <code>05:35 · 28:52</code>. Follows OS light/dark theme automatically.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Home — Fluent 2 Web unified input and honest before/after example" />
    </td>
    <td width="50%">
      <b>2 · Local Notes-Only Inspection (<code>/mirror</code>)</b><br/>
      Paste plain notes with zero transcript: ambiguous lines are underlined cleanly while concrete deadlines pass as <i>Clear</i>—running 100% locally in the browser with zero fabricated timestamps or speakers.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Step 2 Local Notes-Only Inspection — Line 1 flagged, Line 2 clear, zero fake timestamps" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3A · Unified Document &amp; Contextual Inspector (<code>/mirror</code>)</b><br/>
      Clean numbered notes sheet beside a <code>360px</code> Fluent Inline Drawer showing honest origin (<i>Raised, not adopted</i>), clock-free two-way readings, safe default <i>Attach a question</i> vs. <i>Edit the line</i>, and collapsed transcript quotes &amp; optional 10-second recheck.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 3A Unified Document &amp; 360px Inline Inspector Drawer" />
    </td>
    <td width="50%">
      <b>3B · Live Read-Only Copy Preview Drawer (<code>/mirror</code>)</b><br/>
      Attached <code>To confirm:</code> questions appear inline inside the document and exactly once in the read-only Copy Preview drawer, with one primary <i>Copy notes</i> button and a quiet <i>Copy questions only</i> action.
      <br/><br/>
      <img src="docs/screenshots/03b-personal.png" alt="Step 3B Live Copy Preview Drawer with inline To confirm callout" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <b>4 · Optional Team Message &amp; Week-2 Continuity (<code>/takeaway</code>)</b><br/>
      Clean neutral Fluent 2 <code>NoteSheet</code> (visible <code>Proposal</code> / <code>(to confirm)</code> markers and honest 4-state verification badges) beside the neutral <code>MessageComposer</code> with explicit no-auto-send notice and collapsed Week-2 drift tracking.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 4 Optional Team Message &amp; Continuity on clean neutral Fluent 2 cards" width="960" />
    </td>
  </tr>
</table>

---

## Team Recheck & Research Mode

MeetingMirror isolates controlled HCI/CSCW study protocols cleanly from the everyday product while preserving 100% of research integrity invariants:

- **Draft-Bound Anti-Self-Grading & Ownership Deadlock Guard (`mm-packet-v1`):** Teammates swap UTF-8-safe `MM1:` codes carrying an irreversible FNV-1a `transcriptHash`, categorical picks, `recheckProbes`, `recheckPrereqOwners`, and draft-bound `rowRecheckSignatures`. Only genuine observed compatible team responses matching the current draft—and confirming a prerequisite starter on gated lines—reach `recheck-verified` emerald (`gate + gate` or `gate + clarify` with no starter returns `deadlock-risk`). Editing a line immediately invalidates stale rechecks; private `roomExpectations`, `personalHabits`, and `attachedQuestions` never enter team packets.
- **Controlled Study Conditions (`?mode=research`, `?condition=C0|C1|C2&pid=...`, `?framing=raw|anon|artifact`, `?views=group-only|split`):**
  - **Pre-paint study shield & light-theme lock:** Study URLs (`C0`/`C1`/`C2`, `?mode=research`, and persisted `v7`–`v3` study sessions) shield the general Home before hydration; controlled `C0`/`C1`/`C2` arms lock to `webLightTheme` (`data-theme="light"`) so participant luminance never varies by OS dark mode, and enforce `data-ink="plain"` on `/predict`, `C0`, study entry, and Personal View.
  - **Mandatory Pure Blind Recall (`C1`/`C2`):** General-mode visitors never see `/predict` (direct navigation redirects immediately to `/mirror` or `/`). Under `C1`/`C2`, participants must complete all topic recall picks before advancing, and direct `/mirror` or `/takeaway` visits redirect back to `/predict` without prematurely freezing `roomExpectationsFrozenAt` or recording exposure telemetry.
  - **Strict Anonymous Framing (`?framing=anon`):** Honored consistently across rendered text, question editors, preview, clipboard, check-in, follow-up, and `/predict` (with cross-language preset speaker aliases); `?framing=raw` remains strictly gated to authorized research sessions without locked conditions.
  - **Research-Only Personal View (`?mode=research&views=split`):** Renders on a recessed neutral Fluent 2 surface (`colorNeutralBackground3`) with an explicit privacy lock notice—requiring `>= 2` independent pre-edit peers and `> 2` speakers for `observed-team`, quoting only verified `focusPerson` turns, and exporting allowlisted `mm-study-v1` JSON + 59-column CSV via `npm run study:csv`.

---

## Theoretical Grounding

Diagnostic labels remain strictly inside `internalAnalysis` and the collapsed research-only debug drawer—never in user-facing copy.

| Dimension | Reference | Operationalization |
| --- | --- | --- |
| **Hidden Divergence Beyond Detection** | *Illusion of Alignment* (Liu et al., EMNLP 2026); Grounding in Communication (Clark & Brennan, 1991) | Turns ambiguous post-meeting notes into explicit decided vs. `To confirm:` questions and tests whether revised drafts coordinate independent readers without precondition violations or deadlocks. |
| **Face-Saving Alignment** | Face-work (Goffman, 1955); Feedback Intervention Theory (Kluger & DeNisi, 1996) | Marks wording ambiguity, deferred/unadopted proposals, and omitted preconditions rather than blaming people; keeps research Personal View calibration strictly private and separated. |
| **Anti-Self-Grading & Small-Team Safety** | *Motivated Reasoning* (Kunda, 1990); Disclosure Suppression | Distinguishes `open` → `model-aligned` (draft/question) → `self-marked` ≠ `recheck-verified`, blocks contradictory rewrites and unowned-prerequisite deadlocks, and suppresses small-team re-identification (`< 2` peers / `<= 2` speakers). |
| **Tool-Free Behavioral Transfer** | Implementation Intentions (Gollwitzer, 1999) | Tracks Week-2 drift honestly (`held` / `slipped` / `recurred` / denominator-excluded `unobserved`) and separates `savedIntention` from `observedUse` in research exports. |

---

## Architecture

Next.js 16 App Router (`React 19` + `TypeScript 5` + `Tailwind CSS v4`) with `sessionStorage`-only client state (`meetingmirror:v7`), verified official **Microsoft Fluent 2 Web** CSS tokens (`@fluentui/tokens@1.0.0-alpha.25`), and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                       # Fluent 2 brand check-document mark (#0F6CBD)
│   ├── layout.tsx                     # Fluent system stack + Noto Sans KR + ASCII Geist Mono + pre-paint study shield
│   ├── globals.css & styles/*.css     # @layer tokens, base, components (Official Fluent 2 Web light/dark · DESIGN.md)
│   ├── page.tsx                       # HomeStart (general) / SetupView (study)
│   ├── mirror/page.tsx                # NotesWorkspace (general unified document+drawer) / MirrorView (study)
│   ├── predict/page.tsx               # Research-only C1/C2 Pure Blind Recall (general redirects cleanly)
│   ├── takeaway/page.tsx              # Optional Team Message, NoteSheet & Week-2 Continuity
│   └── api/
│       ├── probe/route.ts             # POST — turn-grounded probes (transcript + actualMinutes or notes-only)
│       ├── analyze/route.ts           # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts           # POST — speaker- & headcount-anonymized team mediation
│       ├── refine/route.ts            # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts         # POST — later-transcript cue detection
├── components/meetingmirror/
│   ├── HeaderNav.tsx                  # 52px Fluent 2 command bar (general: brand + status + lang + menu; study: protocol steps + light lock)
│   ├── HomeStart.tsx & SetupView.tsx  # Unified notes/transcript start card + honest 05:35/28:52 preview; study setup
│   ├── NotesWorkspace.tsx & LineReview.tsx # Fluent 2 Document sheet + 360px Inline/Overlay Inspector & Copy Preview Drawer
│   ├── RewriteDraft.tsx, useMinutesPatch.ts & marks.tsx # Live draft editor, masked unified/questions copy, visible Proposal tags
│   ├── ExecutionProbe.tsx             # 4-stance recheck probe with explicit prerequisite-starter confirmation
│   ├── NoteSheet.tsx & MessageComposer.tsx # Clean neutral Fluent 2 notes & team check-in composer (zero Klein slab)
│   ├── ContinuityPanel.tsx            # Week-2 drift (held/slipped/recurred/unobserved) & blind-spot map
│   ├── PredictView.tsx & PersonalMirrorView.tsx # Research-only blind recall & recessed neutral Personal View
│   ├── GapCard.tsx, SummaryDocument.tsx, InspectorSheet.tsx & TeamPacketPanel.tsx # Shared useSpeakerMask, study arms & MM1: merge
│   └── primitives.tsx, icons.tsx & lib.ts # Fluent 2 Button, Tabs, Fold, clipboard helpers
├── context/MeetingMirrorProvider.tsx  # Client state (sessionStorage meetingmirror:v7 only)
├── i18n/messages.ts                   # 1:1 EN / KO parity (613 keys each, Toss ~해요 Korean copy)
└── lib/
    ├── ledger.ts                      # Notes-only & combined ledger, conditionOrigin, twoWayReading, deduplicated unifiedPlainText + questionsOnlyText, deadlock-guarded compatibility & 4-state verification
    ├── continuity.ts                  # Live EN/KO temporal-contradiction redline linter, Week-2 unobserved-aware drift
    ├── personal.ts                    # Local notes-only & transcript probe fallback, Personal calibration, Group framing
    ├── transcript.ts & cadence.ts     # Multi-format parser, cutoff/minimal signals, 4 everyday presets
    ├── rashomon.ts                    # MM1: packet protocol (recheckPrereqOwners + strict privacy allowlist), draft-bound signatures
    └── meetingmirror.ts               # Domain types, strict OpenAI JSON schemas, zero-key mock engine
```

### API Endpoints

| Endpoint | Purpose | Zero-Key Fallback |
| --- | --- | --- |
| `POST /api/probe` | Generates turn-grounded probes from transcript + optional `actualMinutes`, or notes-only `actualMinutes` (400 only when both are empty). | Grounded `buildDynamicProbeFallback()` (also called locally in notes-only sessions with zero network fetch). |
| `POST /api/analyze` | Parses numbered `[turn-N]` transcript lines into turn-anchored `AnalysisResult`. | Deterministic perspective-aware mock engine (`createMockAnalysis`). |
| `POST /api/mediate` | Synthesizes speaker- and headcount-anonymized `mediatedSummary` + `bridgeQuestion`. | Deterministic `createMockMediation()` with name/headcount sanitizer. |
| `POST /api/refine` | Applies `confirmed` / `intent-gap` / `contested` stances and recomposes habits. | Deterministic local refinement & recomposition. |
| `POST /api/follow-up` | Checks a later transcript for whether a committed cue or condition held. | Deterministic lexical & quote matcher. |

---

## Getting Started

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required—every built-in example, local notes-only check, combined transcript + notes check, unified copy preview, signed `MM1:` recheck swap, and Week-2 drift diff runs end-to-end deterministically out of the box.

---

## Configuration

To enable live OpenAI structured output inference for transcript analysis, copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`:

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

- **`sessionStorage`-only persistence & honest processing disclosure:** Notes, transcripts, attached questions, rewrites, packets, expectations, habits, and study telemetry live strictly in `sessionStorage` (`meetingmirror:v7` with fallback hydration from `v6`–`v3`). `localStorage` is strictly limited to the UI locale key (`meetingmirror:lang`, `ko` | `en`). Notes-only inspection runs 100% locally in the browser; transcript analysis discloses server/AI processing up front, and nothing is ever sent to teammates automatically.
- **Official Microsoft Fluent 2 Web + Apple HIG Progressive Disclosure & Privacy Transparency ([DESIGN.md](DESIGN.md)):** Verified `@fluentui/tokens` `webLightTheme` (`#fafafa` / `#ffffff` / `#242424` / `#0f6cbd`) and OS-linked `webDarkTheme` (`#1f1f1f` / `#292929` / `#ffffff` / `#115ea3`), `16px/24px` comfortable document body (`Segoe UI` / system stack + `Noto Sans KR` + ASCII-only `Geist Mono`), `6.19:1` / `6.26:1` accessible input boundaries (`>= 3:1` WCAG 1.4.11), zero red-filled buttons, zero `backdrop-filter`, zero UI emojis, and zero dark-mode privacy hijacks.
- **Zero-contamination study isolation:** Controlled `C0`/`C1`/`C2` arms lock to light theme (`data-theme="light"`), enforce `data-ink="plain"` on `/predict`, `C0`, study entry, and Personal View, shield general Home pre-paint in `layout.tsx`, enforce mandatory blind recall completion before `/mirror` or `/takeaway` exposure, and mask speaker names uniformly across every surface under `?framing=anon` and `C1`/`C2`.

---

## Verification

Run ESLint, strict TypeScript production build, and the 22-scenario cross-platform zero-key verification suite (`S1–S22`, including `S22/l` Ver.27 regressions for notes-only clarity, combined-notes line preservation, preset unadopted-proposal origins, deduplicated unified copy, Korean/English temporal contradictions, and unowned-prerequisite deadlock guards):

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

- [`DESIGN.md`](DESIGN.md) — Official Microsoft Fluent 2 Web design system contract (`webLightTheme` / `webDarkTheme`, `16/24px` document typography, Apple HIG Progressive Disclosure & Privacy Transparency, study light-lock & plain-ink rules)
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Engineering handoff guide, codebase map, data contracts, and invariants
- [`docs/PRD.md`](docs/PRD.md) — Product requirements specification
- [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md) — Contributor & AI coding-agent engineering rules
- [`archive/`](archive/README.md) — Earlier prototypes preserved for reference (excluded from builds)
