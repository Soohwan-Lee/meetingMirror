# PRD: MeetingMirror (Dot Signal & Pre-Execution Decision Stress-Test · Ver.20.0)

## 1. Product Summary

MeetingMirror is a pre-execution decision stress-test workspace that exposes **why following accurate meeting minutes still breaks down the next morning** (*"20 things said. 3 written down."* / *"스무 마디 했는데, 세 줄만 남았어요."*) using a **Dot Signal** technical instrument interface:

1. **Lossy Consensus Dot Map & Interactive `TomorrowTrack` Home (`/`)** — Visualizes how 20 spoken turns compress into 3 lines of notes (7 kept `●`, 8 passed `▪`, 5 dropped red `○ ┆ ●`), links dropped remarks to a backward-in-time next-morning dependency rail (`TomorrowTrack`) that flips forward when toggled, lists 4 zero-jargon everyday meetings with live mini dot strips (`ScenarioBento`), and accepts custom `.txt`/`.vtt`/`.srt` transcripts.
2. **Optional 30-Second Read Check / Mandatory Pure Blind Recall (`/predict`)** — Clean monochrome workspace (`data-ink="plain"`, zero signal red, zero dot maps) capturing independent next-morning expectations before seeing the comparison; mandatory with masked transcript and peek telemetry under `?mode=research` `C1`/`C2`.
3. **Single-Viewport Stress-Test Desk, Conditional Execution Probe & 3-Stage Recheck (`/mirror`)** — Fits `1440×900` without vertical scroll in general mode, pairing a full-meeting `DotMap` on the left aluminium rail with a focused `LineStage` on the right: verbatim evidence quote, shared-clock `TomorrowTrack` (`Who does what first` toggle), tactile condition switches + in-place live keystroke rewrite, and a 4-stance **Conditional Execution Probe** (`ExecutionProbe`) enforcing a strict 3-stage anti-self-grading lifecycle:
   - `1 Open` — Preconditions omitted from the notes.
   - `2 Filled in (expected)` (`model-aligned`) — Line updated locally; explicitly marked hypothetical until real team recheck.
   - `3 Team rechecked` (`recheck-verified`) — Independent teammates exchange per-row signed `MM1:` recheck packets confirming compatible first moves on that exact revision (or explicit team confirmation).
4. **Spec-Sheet Notes, Matte Carbon Message Card & Week-2 Continuity (`/takeaway`)** — Pairs a technical spec-sheet (`NoteSheet`, confirmed lines turning solid carbon `●` with zero strike-through) beside a matte carbon (`#1B1C1E`) team message slab defaulting to a face-saving neutral notes-check frame (zero red buttons) and guarded recheck-code sharing, followed by a 3-tab `ContinuityPanel` (Week-2 Drift Diff dot strip, post-meeting reality check, and behavior-level Team Recurring Blind-Spot Map).

## 2. Core Problem & Differentiation

Existing meeting AI tools fail on three fronts:
- **Single-truth smoothing (`Otter`, `Read.ai`, `Granola`):** Compresses polite compliance into clean action items, hiding omitted preconditions.
- **Static provenance without execution testing:** Showing omitted quotes alone does not reveal whether two teammates will take incompatible actions under the same real-world trigger.
- **Self-grading repair loops:** Auto-declaring a meeting "resolved" after inserting an AI-suggested clause conflates text edits with actual team alignment.

MeetingMirror Ver.20.0 separates **transcript provenance** (`DotMap`), **independent execution intent** (`ExecutionProbe`), **hypothetical causal repair** (`TomorrowTrack` Stage 2), and **observed team re-verification** (per-row signed `MM1:` Recheck Stage 3), while protecting small-team safety through speaker- and headcount-anonymized mediation.

## 3. Core Routes & Study Conditions

| Step | Route | General Mode | Study Mode (`?mode=research` / `C0|C1|C2`) |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Live 20-dot showcase, 4 scenarios, custom upload (3-step nav) | Participant Blind Entry Shield under `C1`/`C2`, 4-step nav |
| **Read Check** | `/predict` | Optional 30s read check (zero red, zero dots) | Mandatory Pure Blind Recall in `C1`/`C2` (skipped in `C0`), zero red/dots |
| **2 · Check** | `/mirror` | Zero-scroll `DotMap` + `LineStage` + `TomorrowTrack` + `ExecutionProbe` | `C0` plain summary; `C1`/`C2` `DivergenceHero`, `roomConsensusIllusion`, `GapCard`s + `<ExecutionProbe>` (no sample peers; inline `mediatedSummary` & locked `W1–W3` in `C2`) |
| **3 · Send** | `/takeaway` | `NoteSheet` + Carbon `MessageComposer` + `ContinuityPanel` | 4 study folds (`Disputed`, portrait, check-in, `G1–G3` + `mm-study-v1` export) |

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

- **`src/lib/transcript.ts` & `src/lib/cadence.ts`:** Deterministic multi-format parser (`standard`, `zoom-vtt`, `teams-vtt`, `srt`, `clova`), `isCutoffCandidate` (`<= 5s`), `isMinimalResponse`, and 4 everyday bilingual presets.
- **`src/lib/ledger.ts`:** `buildTurnDotMap()`, `getTopicConditionalProbe()`, `evaluateExecutionCompatibility()` (`out-of-scope` excluded from clashes/agreement; `proceed` vs `gate`/`clarify` = `incompatible`), `buildRowVerificationState()` (strict `modelAligned &&` guard), counterfactual repair, clause-linked dispatch, and `validateRepairTextSafety()`.
- **`src/lib/continuity.ts`:** Shared-clock `TomorrowTrack` (`direction: "backward" | "forward"`, `isHypothetical`), live keystroke redline linter, Week-2 follow-up presets, `analyzeNextMeetingDrift()`, and `buildTeamBlindSpotMap()`.
- **`src/lib/rashomon.ts`:** `mm-packet-v1` UTF-8-safe `MM1:` share codes with FNV-1a `transcriptHash`, `computeRowRecheckSignature()`, `rowRecheckSignatures`, timestamp-aware hotspot clustering (`turnGap <= 2 && secDiff <= 120`), and anonymized mediation synthesis.
- **`src/app/api/*`:** `POST /api/analyze`, `POST /api/mediate`, `POST /api/refine`, `POST /api/follow-up` using `gpt-5.4-mini` (`strict: true`, `additionalProperties: false`) with 100% deterministic zero-key fallbacks.

## 5. Privacy & Design Constraints

- **`sessionStorage`-only persistence:** All transcripts, packets, probes, rewrites, study telemetry, and continuity records live strictly in `sessionStorage` (`meetingmirror:v6`), never `localStorage` (except `meetingmirror:lang`) and never a database.
- **Zero-transcript packet exchange:** `BlindPinPacket` (`mm-packet-v1`) and `StudyTelemetryExport` (`mm-study-v1`) omit raw transcript text and rewritten prose.
- **Speaker- & headcount-anonymized mediation & recheck:** Protected mediation outputs, follow-up drafts, and protected recheck notices omit individual speaker names and exact headcounts.
- **Behavior-level only (FIT) & hidden theory labels:** No personality scores or trait labels; IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
- **Dot Signal discipline:** Zero red buttons, zero serif fonts, zero UI emojis, zero Hangul in mono/bitmap fonts, zero signal red or dot maps on `/predict` & `C0`, and full 1:1 `en`/`ko` parity (`500` keys each).
