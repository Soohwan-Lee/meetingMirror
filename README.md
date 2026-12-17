<div align="center">

<img src="src/app/icon.svg" alt="MeetingMirror Split-Prism Mark" width="44" height="44" />

# MeetingMirror

**Same transcript. Different meetings.**

Everyone walks out with the exact same verbatim transcript—yet conflicting memories of what was settled, whose reservation was brushed aside, and where the room actually stood. MeetingMirror exposes **post-meeting false consensus and silent dissent** by overlaying blind recall onto a multi-party conversation score, with privacy-preserving divergence mediation and anti-collusion evidence negotiation.

[Live Demo](https://meeting-training.vercel.app) · [Visual Walkthrough](#visual-walkthrough) · [Architecture](#architecture) · [PRD](docs/PRD.md) · [Handoff](docs/HANDOFF.md) · [Quick Start](#getting-started)

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-meeting--training.vercel.app-0a0b0d?style=flat-square&logo=vercel&logoColor=white)](https://meeting-training.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-0a0b0d?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-11141b?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-0f172a?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![OpenAI](https://img.shields.io/badge/OpenAI-Responses%20API-412991?style=flat-square&logo=openai&logoColor=white)
![i18n](https://img.shields.io/badge/Bilingual-EN%20%2F%20KOR-059669?style=flat-square)

<br />

<img src="docs/screenshots/03-mirror.png" alt="MeetingMirror Step 3 — Asymmetric Rashomon Divergence Mirror" width="960" />

</div>

---

## Table of contents

- [The Problem: Post-Meeting False Consensus & Silent Dissent](#the-problem-post-meeting-false-consensus--silent-dissent)
- [How It Works](#how-it-works)
- [Multi-Party Team Merge & Study Mode](#multi-party-team-merge--study-mode)
- [Visual Walkthrough](#visual-walkthrough)
- [Theoretical Grounding](#theoretical-grounding)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Privacy & Scope](#privacy--scope)
- [Verification](#verification)
- [Archive](#archive)

---

## The Problem: Post-Meeting False Consensus & Silent Dissent

Most meeting AI tools (summaries, action-item extractors, and post-meeting coaching dashboards) assume **one meeting has one ground-truth summary**. When brief compliance (`"Okay, sounds good"` / `"네, 알겠습니다"`) closes a rushed exchange, automated recaps smooth it over into *"Team aligned on Option A"*—locking **false consensus** into the written record.

In reality, the literal transcript stays identical while **experiential reality splits** across participants:
- **Leads** remember fast alignment (`[05:35] Let's lock Option A`).
- **Quiet or interrupted teammates** remember deferred doubts (`[04:32]`), one-turn concessions (`[15:09]`), or a `+2s` cut-off that never found a safe opening (`[22:19]`).

| System Paradigm | Assumes One Truth | Measures True Blind Recall | Surfaces Multi-Party Divergence | Protects Small Teams & Guards Collusion |
| --- | --- | --- | --- | --- |
| **Summary AI** (Otter, Read.ai, MeetMap) | Yes | No | No (smooths over dissent) | No |
| **Single-User Coach** (MeetingCoach, tAIfa) | Yes | No (verdict upfront) | No | No |
| **Simulated Rehearsal** (Rehearsal) | Synthetic NPC | No | No (roleplay, not real call) | No |
| **MeetingMirror (Ver.12.0)** | **No (Rashomon Mirror)** | **Yes (words masked)** | **Yes (Divergence Rays)** | **Yes (Mediation + Counter-Read)** |

---

## How It Works

```mermaid
flowchart LR
    S["1 · Setup (/)\nSelect Rashomon or Solo mode · 4 bilingual scenarios"] --> P["2 · Pure Blind Recall (/predict)\nWords hidden · pin rhythmic beats by feel"]
    P --> M["3 · Divergence Mirror (/mirror)\nRashomon rays · Anonymized Mediation · Anti-Collusion"]
    M --> T["4 · Carry Forward (/takeaway)\nRecompose dossier · Audit trail · If-Then & 30s check-in"]
```

| Step | Route | What You Do | Core Mechanism |
| --- | --- | --- | --- |
| **1 · Setup** | `/` | Switch between **Multi-Party Rashomon** and **Solo Recall**, pick a speaker lens, and choose from 4 built-in bilingual presets (*Pilot Direction*, *Design Critique*, *Lab Paper Scope*, *Checkout Incident Postmortem*) or upload `.txt`. | Deterministic parser extracts turns, gaps, cutoffs (`+2s`), and brief concessions while starting `/api/analyze` silently in the background. |
| **2 · Pure Blind Recall** | `/predict` | Answer three recall prompts and tag 1–3 tense, cut-off, or aligned moments on a **masked rhythm timeline** (verbatim words & cutoff markers hidden by default). | Prevents manual transcript annotation from contaminating self-recall; tracks optional `peekedTranscript` usage. |
| **3 · Divergence Mirror** | `/mirror` | Reveal vertical **Divergence Rays** across speaker lanes showing where participants left with opposite memories, switch between **Anonymized Mediation** and **Raw Perspectives**, and negotiate intent vs. impact. | Privacy-preserving synthesis (protects small-team psychological safety + offers a Bridge Question) + **Anti-Collusion** counter-rationale gate (`>= 8` chars) when disputing. |
| **4 · Carry Forward** | `/takeaway` | Review your reconstructed dossier alongside a transparent **"Disputed & Set Aside"** counter-read audit trail, customize a `When → Then say` cue, and log a 30-second post-meeting check-in. | Implementation Intentions (`When–Then`) + non-erasure audit log + optional later-transcript verification drawer. |

---

## Multi-Party Team Merge & Study Mode

Beyond the 4 built-in scenario packs, real teams and researchers can run empirical multi-party sessions without any backend database:

- **Blind Pin Packet (`mm-packet-v1`) Export & Merge:** After pinning beats on `/predict`, each teammate exports an encrypted-free yet **transcript-free** packet (`MM1:...` share code or `.json` containing only `transcriptHash`, turn IDs, pin feels, and recall responses). Dropping 2–4 peer packets into `TeamPacketPanel` (`/` or `/mirror`) runs deterministic clustering to compute real empirical **Divergence Rays**, then calls `POST /api/mediate` for identity-protected synthesis.
- **Zero-Setup Study Instrumentation (`?condition=C0|C1|C2&pid=P01`):**
  - `C0` *(Baseline)* — Single AI Summary baseline directly after Setup (skips Blind Recall and Rashomon overlay).
  - `C1` *(Solo Pure-Blind)* — Enforces `Solo Recall` + masked rhythm score + Anti-Collusion counter-read guard.
  - `C2` *(Multi-Party Rashomon)* — Enforces `Multi-Party Rashomon` + masked rhythm score + Anonymized Protective Mediation.
  - Step 4 provides one-click `mm-study-v1` telemetry export (`peekedTranscriptCount`, `mediationToggleCount`, `visitedRawPerspectives`, `contestedAttemptsBlocked`, step timestamps) with zero raw transcript text.

---

## Visual Walkthrough

<table>
  <tr>
    <td width="50%">
      <b>1 · Setup Studio (<code>/</code>)</b><br/>
      Compare Rashomon vs. Solo mode across 4 realistic scenarios with speaker share telemetry.
      <br/><br/>
      <img src="docs/screenshots/01-setup.png" alt="Step 1 Setup Studio — Scenarios, transcript console, and Perspective and Mode dock" />
    </td>
    <td width="50%">
      <b>2 · Pure Blind Recall (<code>/predict</code>)</b><br/>
      Words stay masked in acoustic rhythm bars while you pin tense, cut-off, or aligned beats strictly from memory.
      <br/><br/>
      <img src="docs/screenshots/02-predict.png" alt="Step 2 Pure Blind Recall — Masked rhythm score and perception pinning" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>3 · Divergence Mirror (<code>/mirror</code>)</b><br/>
      Luminous vertical divergence rays overlay recall vs. room perception, backed by Anonymized Mediation and the verbatim thread.
      <br/><br/>
      <img src="docs/screenshots/03-mirror.png" alt="Step 3 Divergence Mirror — Multi-party conversation score, protective mediation, and anti-collusion workbench" />
    </td>
    <td width="50%">
      <b>4 · Carry Forward (<code>/takeaway</code>)</b><br/>
      Evidence-linked collaborator dossier, transparent counter-read audit trail, editable If–Then cue, and 30s check-in.
      <br/><br/>
      <img src="docs/screenshots/04-takeaway.png" alt="Step 4 Carry Forward — Constructed dossier, If-Then trigger studio, and 30s check-in" />
    </td>
  </tr>
</table>

---

## Theoretical Grounding

MeetingMirror operationalizes four behavioral frameworks while keeping diagnostic jargon tucked out of user-facing copy:

| Layer | Reference | Role in MeetingMirror |
| --- | --- | --- |
| **Divergent Reality & Illusions** | Pluralistic Ignorance; *Illusion of Transparency* (Gilovich, 1998); *Signal Amplification Bias* (Vorauer, 1998); *Naive Realism* | Explains why identical verbatim transcripts leave leads and quieter teammates with conflicting memories. |
| **Non-Defensive Calibration** | Feedback Intervention Theory (Kluger & DeNisi, 1996); SOKA (Vazire, 2010); *Cognitive Forcing Functions* | Pure blind recall + turn-anchored evidence surfaces blind spots without triggering upfront self-threat. |
| **Anti-Collusion & Mediation** | *Motivated Reasoning* (Kunda, 1990); *Social Sycophancy* (Cheng et al., 2025); Protective Abstraction | Disputing evidence requires a grounded counter-read preserved in an audit trail; small-team mediation avoids singling out junior speakers. |
| **Action Transfer** | Implementation Intentions (Gollwitzer, 1999) | Converts reflection into an editable `When [cue] → Then say [move]` trigger + Bridge Question + 30s check-in. |

---

## Architecture

Next.js App Router (`TypeScript` + `Tailwind CSS v4`) with session-scoped client state and strict-schema OpenAI endpoints:

```text
src/
├── app/
│   ├── icon.svg                  # Split-refraction prism brand mark
│   ├── page.tsx                  # Step 1 · SetupView
│   ├── predict/page.tsx          # Step 2 · PredictView (Pure Blind Rhythm Recall)
│   ├── mirror/page.tsx           # Step 3 · MirrorView (Divergence Rays + Mediation)
│   ├── takeaway/page.tsx         # Step 4 · TakeawayView (Dossier + Audit + If-Then)
│   └── api/
│       ├── analyze/route.ts      # POST — numbered [turn-N] transcript → AnalysisResult
│       ├── mediate/route.ts      # POST — identity-protected mediation across merged team hotspots
│       ├── refine/route.ts       # POST — refine-moment & recompose-portrait
│       └── follow-up/route.ts    # POST — optional later-transcript trigger check
├── components/meetingmirror/
│   ├── HeaderNav.tsx             # Single-row Obsidian nav + Study badge / mode & language switches
│   ├── MeetingScoreTimeline.tsx  # Minimap + Blind Rhythm Bars + Vertical Divergence Rays
│   ├── TeamPacketPanel.tsx       # BlindPinPacket (.json / MM1:) import, simulation & live merge
│   ├── icons.tsx                 # Split-prism BrandMark & crisp 1.5px geometric SVG icons
│   ├── SetupView.tsx             # 4 bilingual scenarios, monospaced editor, Perspective & Study dock
│   ├── PredictView.tsx           # Sealed pure blind recall, acoustic score & Blind Packet export
│   ├── MirrorView.tsx            # Telemetry strip, Anonymized/Raw Mediation, C0 baseline & Anti-Collusion
│   ├── TakeawayView.tsx          # Dossier, Contested Audit Trail, If-Then, 30s check-in & study log
│   ├── primitives.tsx            # StanceDot & collapsed InteractionDynamicsPanel
│   └── lib.ts                    # Step definitions, speaker dark-surface palettes, initials
├── context/MeetingMirrorProvider.tsx  # Shared state (sessionStorage only, meetingmirror:v3)
├── i18n/                         # Full EN / KOR parity
└── lib/
    ├── transcript.ts             # Deterministic parser, cutoff/minimal detection, 4 presets
    ├── rashomon.ts               # BlindPinPacket protocol, team merge, & Protective Mediation packs
    └── meetingmirror.ts          # Domain model, computeCalibrationGap(), strict JSON schemas, mocks
```

### API Endpoints

| Endpoint | Modes | Behavior |
| --- | --- | --- |
| `POST /api/analyze` | — | Sends numbered `[turn-N]` lines to `gpt-5.4-mini` (or deterministic mock) so every `Moment.turnIds` maps cleanly to parsed turns. |
| `POST /api/mediate` | — | Transforms merged team divergence hotspots into speaker-anonymized `mediatedSummary` + next-meeting `bridgeQuestion`. |
| `POST /api/refine` | `refine-moment`, `recompose-portrait` | Applies `confirmed` / `intent-gap` / `contested` stances (with transparent counter-read preservation) and rebuilds `collaboratorPortrait` + `triggers`. |
| `POST /api/follow-up` | — | Optional check against a later transcript returning `appeared`, `evidenceQuotes`, and `portraitDelta`. |

---

## Getting Started

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. No API key is required — all 4 built-in bilingual scenarios (*Pilot Direction*, *Design Critique*, *Lab Paper Scope*, *Checkout Incident Postmortem*) plus custom transcripts work end-to-end across both **Multi-Party Rashomon** and **Solo Recall** modes using deterministic local synthesis.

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
| Fallback | Deterministic perspective-aware mock & Rashomon pack engines in `src/lib/` |

---

## Privacy & Scope

- **Session-only persistence:** Transcripts, blind recall pins, and analyses stay in `sessionStorage` (`meetingmirror:v3`) — never `localStorage` and never a persistent server database.
- **Speaker-labeled input:** Expects speaker-labeled transcripts (`[MM:SS] Speaker: text` or `Speaker: text`); no live audio capture or diarization is included.
- **Protective mediation:** Designed to surface unvoiced convergence gaps without singling out junior speakers or creating manager surveillance dashboards.

---

## Verification

Verification covers ESLint, TypeScript checking, Next.js production compilation, and the cross-platform 13-scenario zero-key integration script (`scripts/verify-zero-key.mjs`):

```bash
npm run lint
npm run build
npm run verify
```

---

## Archive

Prior design iterations are preserved under [`archive/`](archive/README.md) (excluded from TypeScript/ESLint builds) alongside the product specification:

- [`archive/legacy-v1/`](archive/legacy-v1) — Initial 6-step prototype (`/moments`, `/portrait`, `/experiment`, `/follow-up`)
- [`archive/legacy-v2-honesty-dial/`](archive/legacy-v2-honesty-dial) — Running Mirror & Honesty Dial prototype (also preserved on git branch `archive/honesty-dial-2607`)
- [`archive/roughIdeaNote.md`](archive/roughIdeaNote.md) — Early research ideation note
- [`docs/PRD.md`](docs/PRD.md) — Core product requirements specification
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Engineering handoff, codebase map, invariants, and backlog
