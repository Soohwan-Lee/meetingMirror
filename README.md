<div align="center">

# MeetingMirror

**Compare what you remember from a meeting with what actually unfolded on the conversation score.**

Rather than handing you a multi-card AI report right away, MeetingMirror seals its analysis while you mark what you remember first — then overlays your memory against a multi-track musical score of verbatim turns, interruptions, and quick concessions so you spot intent–impact blind spots yourself.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Architecture](#architecture) · [PRD](docs/PRD.md) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-1c1917?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-0f172a?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![OpenAI](https://img.shields.io/badge/OpenAI-Responses%20API-412991?style=flat-square&logo=openai&logoColor=white)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KOR-2b5c35?style=flat-square)

<br />

<img src="docs/screenshots/03-mirror.png" alt="MeetingMirror Step 3 — Dual-Layer Musical-Score Calibration Mirror" width="960" />

</div>

---

## Table of contents

- [Why Calibration Mirror?](#why-calibration-mirror)
- [How It Works](#how-it-works)
- [Visual Walkthrough](#visual-walkthrough)
- [Theoretical Grounding](#theoretical-grounding)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Privacy & Scope](#privacy--scope)
- [Verification](#verification)
- [Archive](#archive)

---

## Why Calibration Mirror?

Most meeting AI tools hand you a summary or a verdict upfront. When AI tells you *"you talked too fast and shut down dissent,"* two things break: you have already been anchored by the AI's framing, and defensive rationalization kicks in (*"no, we were just short on time"*).

MeetingMirror reframes post-meeting reflection as **self-calibration** rather than report reading:

| System Paradigm | Primary Output | Grounded in Own Meeting | Reveals Recall–Reality Gap | Avoids Trait Verdicts |
| --- | --- | --- | --- | --- |
| **Productivity AI** (Otter, Fellow, Read.ai) | Summaries & action items | Yes | No | Yes |
| **Shallow-Metric Feedback** (tAIfa, Emily) | Speaking time & sentiment bars | Yes | No | Partial |
| **Simulated Rehearsal** (Rehearsal) | Branching conflict roleplay | No (synthetic scenarios) | No | Yes |
| **Verdict-First LLM Prompts** | Upfront personality/coaching read | Yes | No (anchors user first) | No |
| **MeetingMirror (Ver.11.0)** | **Recall pins overlaid on score timeline** | **Yes (turn-anchored)** | **Yes (Predict → Reveal)** | **Yes (FIT-framed)** |

---

## How It Works

```mermaid
flowchart LR
    S["1 · Setup (/)\nPaste transcript · pick focus lens"] --> P["2 · Predict (/predict)\nAI sealed · recall cues & pin blind score"]
    P --> M["3 · Mirror (/mirror)\nOverlay recall vs. transcript score & negotiate intent"]
    M --> T["4 · Carry Forward (/takeaway)\nRecompose portrait · edit If-Then trigger · 30s check-in"]
```

| Step | Route | What You Do | Core Mechanism |
| --- | --- | --- | --- |
| **1 · Setup** | `/` | Paste or `.txt`-upload a speaker-labeled transcript (or pick from 4 built-in bilingual presets: *Pilot Direction*, *Design Critique*, *Lab Paper Scope*, *Checkout Incident Postmortem*) and select whose lens to inspect. | Deterministic parser extracts turns, gaps, cutoffs (`+2s`), and minimal replies; silently starts `/api/analyze` in the background. |
| **2 · Predict** | `/predict` | Answer three recall prompts and pin 1–3 tense or uneasy turns directly on a **blind conversation score**. | AI output stays sealed to prevent premature anchoring before self-recall. |
| **3 · Mirror** | `/mirror` | Compare your predictions against transcript signals across the dual-layer **musical-score timeline** and verbatim thread. | Dual-ink overlay (`My pin` · `Transcript signal` · `Aligned`) + 3-way negotiation (`Recognized` / `Intent differed` / `Reading is off`). |
| **4 · Carry forward** | `/takeaway` | Recompose an evidence-linked portrait, edit a `When → Then say` trigger, and log a 30-second post-meeting check-in. | Implementation Intentions (`When–Then`) + optional later-transcript verification drawer. |

### Three Core Shifts

1. **Predict-then-Reveal Calibration** — Instead of reacting to an AI lecture, the mirror is the **difference** between what you marked from memory and what unfolded in the turns (*aligned points*, *missed blind spots*, and *self-flagged turns*).
2. **Musical-Score Timeline over Summary Cards** — Every speaker has a horizontal lane on a turn-by-turn score anchored by a clickable **Full-Meeting Overview Minimap** with smooth horizontal auto-scroll. Cut-off entries (`+2s`), minimal concessions (`"Okay"` / `"네"`), and rapid thread closures become visible without personality labels or trait scores.
3. **Accountable Evidence Negotiation** — When your intent differed from how a turn landed, MeetingMirror preserves **both** side-by-side (`intent-gap`) instead of erasing transcript evidence or forcing a defensive binary yes/no.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Setup (<code>/</code>)</b><br/>
      Load a realistic bilingual preset or paste your own transcript; speakers and turn counts parse live.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Setup — Transcript and focus speaker picker" />
    </td>
    <td width="50%">
      <b>2 · Predict (<code>/predict</code>)</b><br/>
      Lock your recall across three interpersonal cues and pin tense moments on a blind score before AI output opens.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Step 2 Predict — Pre-reveal recall and blind score pinning" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3 · Timeline Mirror (<code>/mirror</code>)</b><br/>
      Overlay your pins against transcript signals, read verbatim turn threads, and negotiate intent vs. impact.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 3 Mirror — Calibration gap strip and dual-layer musical score" />
    </td>
    <td width="50%">
      <b>4 · Carry Forward (<code>/takeaway</code>)</b><br/>
      Recompose your evidence-linked portrait, tailor an If–Then trigger, and close the loop with a 30s check-in.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 4 Carry Forward — Constructed portrait, If-Then trigger, and 30s check-in" />
    </td>
  </tr>
</table>

---

## Theoretical Grounding

MeetingMirror operationalizes four behavioral frameworks internally while keeping diagnostic jargon hidden from user-facing copy:

| Layer | Reference | Role in MeetingMirror |
| --- | --- | --- |
| **Expectation–Reality Gap** | Johari Window (Luft & Ingham, 1955); SOKA (Vazire, 2010) | Self-recall followed by turn-anchored evidence lets users spot blind spots directly rather than dismissing external claims. |
| **Feedback Framing** | Feedback Intervention Theory (Kluger & DeNisi, 1996) | Eliminates multi-field trait verdicts; anchors every observation to specific turns and trade-offs. |
| **Hidden Interaction Coding** | IPA (Bales, 1950); Thomas-Kilmann Modes (1974) | Guides internal move/dyad analysis inside `internalAnalysis`; tucked inside a collapsed `Behind the scenes` trace. |
| **Action Transfer** | Implementation Intentions (Gollwitzer, 1999) | Converts vague reflections into concrete, user-editable `When [cue] → Then say [move]` triggers + 30s check-in. |

---

## Architecture

Next.js App Router (`TypeScript` + `Tailwind CSS v4`) with session-scoped client state and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── page.tsx                  # Step 1 · SetupView
│   ├── predict/page.tsx          # Step 2 · PredictView (pre-reveal calibration)
│   ├── mirror/page.tsx           # Step 3 · MirrorView (timeline overlay + inspector)
│   ├── takeaway/page.tsx         # Step 4 · TakeawayView (portrait + If-Then + check-in)
│   └── api/
│       ├── analyze/route.ts      # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── refine/route.ts       # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts    # POST — optional later-transcript trigger check
├── components/meetingmirror/
│   ├── HeaderNav.tsx             # Frosted single-row top bar + 4-step nav + KOR/ENG toggle
│   ├── MeetingScoreTimeline.tsx  # Overview minimap + multi-speaker musical-score CSS Grid timeline
│   ├── icons.tsx                 # Crisp 1.5px geometric SVG icons (zero emoji dependency)
│   ├── SetupView.tsx             # Transcript input, 4 presets, speaker share & lens picker
│   ├── PredictView.tsx           # Pre-reveal prompts + blind score pinning
│   ├── MirrorView.tsx            # Gap strip + score overlay + verbatim split inspector
│   ├── TakeawayView.tsx          # Portrait, If-Then editor, 30s check-in, follow-up drawer
│   ├── primitives.tsx            # StanceDot & collapsed InteractionDynamicsPanel
│   └── lib.ts                    # Step definitions, TKI axis metadata, i18n key maps
├── context/MeetingMirrorProvider.tsx  # Shared state (sessionStorage only)
├── i18n/                         # Full EN / KOR parity
└── lib/
    ├── transcript.ts             # Deterministic parser, cutoff/minimal detection, presets
    └── meetingmirror.ts          # Domain model, computeCalibrationGap(), strict JSON schemas, mocks
```

### API Endpoints

| Endpoint | Modes | Behavior |
| --- | --- | --- |
| `POST /api/analyze` | — | Sends numbered `[turn-N]` lines to `gpt-5.4-mini` (or deterministic mock) so every `Moment.turnIds` maps cleanly to parsed turns. |
| `POST /api/refine` | `refine-moment`, `recompose-portrait` | Applies `confirmed` / `intent-gap` / `contested` stances and rebuilds `collaboratorPortrait` + `triggers` without contested evidence. |
| `POST /api/follow-up` | — | Optional check against a later transcript returning `appeared`, `evidenceQuotes`, and `portraitDelta`. |

---

## Getting Started

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. No API key is needed to explore the entire 4-step pipeline — 4 built-in bilingual scenarios (*Pilot Direction*, *Design Critique*, *Lab Paper Scope*, *Checkout Incident Postmortem*) plus any pasted transcript run on deterministic, perspective-aware local analysis across multiple speakers and both `KOR` and `ENG`.

---

## Configuration

To run live model inference with OpenAI, create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
# Add OPENAI_API_KEY=sk-...
```

| Setting | Value |
| --- | --- |
| Model | `gpt-5.4-mini` |
| Structured Output | OpenAI Responses API (`text.format.type = "json_schema"`, `strict: true`) |
| Fallback | Perspective-aware deterministic mock engine in `src/lib/meetingmirror.ts` |

---

## Privacy & Scope

- **Session-only persistence:** Transcripts, recall predictions, and analyses are stored only in `sessionStorage` (`meetingmirror:v2`) — never `localStorage` and never a persistent server database.
- **Speaker-labeled input:** Expects speaker-labeled transcripts (`[MM:SS] Speaker: text` or `Speaker: text`); no live audio capture or speaker diarization is included.
- **Individual reflection only:** No manager evaluation dashboards, collaboration scores, or fixed personality labels.

---

## Verification

No test suite is configured; verification covers ESLint, TypeScript checking, and Next.js production compilation:

```bash
npm run lint
npm run build
```

---

## Archive

Prior design iterations are preserved under [`archive/`](archive/README.md) (excluded from TypeScript/ESLint builds) alongside the updated product specification:

- [`archive/legacy-v1/`](archive/legacy-v1) — Initial 6-step prototype (`/moments`, `/portrait`, `/experiment`, `/follow-up`)
- [`archive/legacy-v2-honesty-dial/`](archive/legacy-v2-honesty-dial) — Running Mirror & Honesty Dial prototype (also preserved on git branch `archive/honesty-dial-2607`)
- [`archive/roughIdeaNote.md`](archive/roughIdeaNote.md) — Early research ideation note
- [`docs/PRD.md`](docs/PRD.md) — Current Ver.11.0 product requirements document
