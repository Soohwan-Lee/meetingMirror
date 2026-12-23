# PRD: MeetingMirror (Tomorrow Dry-Run & Pre-Execution Decision Stress-Test · Ver.21.0)

## 1. Product Summary

MeetingMirror is a 1-minute pre-execution dry-run workspace for meeting notes that exposes **why following accurate meeting minutes still breaks down the next morning** (*"One line in the notes. Two different tomorrows."* / *"회의록은 한 줄인데, 내일 아침은 두 갈래예요."*) in a calm, modern **Warm Paper & Calm Ink** interface:

1. **Interactive Tomorrow Dry-Run Hero & Scenario Bento (`/`)** — Pairs a clean editorial headline beside a live white Dry-Run preview card showing today's one-line note, conversation compression badge (`20 remarks → 3 lines · 5 missing conditions`), side-by-side Tomorrow Morning Cards (`09:10 Taeyun` vs. `09:40 Jisu` + rose order mismatch pill), and a 1-tap toggle that inserts the missing condition and re-orders tomorrow into an amber awaiting-recheck sequence; followed by a 2×2 everyday scenario bento and white custom `.txt`/`.vtt`/`.srt` transcript upload card.
2. **Optional 30-Second Read Check / Mandatory Pure Blind Recall (`/predict`)** — Calm monochrome workspace (`data-ink="plain"`, zero rose/amber/emerald cues, zero evidence ticks) capturing independent next-morning expectations before seeing the comparison; mandatory with masked transcript and peek telemetry under `?mode=research` `C1`/`C2`.
3. **Breathable Dry-Run Workspace, Tomorrow Morning Cards & 3-Stage Recheck (`/mirror`)** — Pairs a sticky left Decision Rail (`01`..`03` cards with semantic status pills and clickable rounded evidence ticks) with spacious right-hand white cards: verbatim quote well, side-by-side **Tomorrow Morning Cards** (`TomorrowTrack` + `Who does what first` toggle), 2-column selectable condition cards + in-place live keystroke rewrite, and a 4-stance **Conditional Execution Probe** (`ExecutionProbe`) enforcing a strict 3-stage anti-self-grading lifecycle:
   - `1 Open` *(Rose)* — Preconditions omitted from the notes.
   - `2 Filled in (expected)` *(Amber · `model-aligned`)* — Line updated locally; explicitly marked hypothetical until real team recheck.
   - `3 Team rechecked` *(Emerald · `recheck-verified`)* — Independent teammates exchange per-row signed `MM1:` recheck packets confirming compatible first moves on that exact revision (or explicit team confirmation).
4. **Edited Notes Card, Dark Graphite Message Card & Week-2 Continuity (`/takeaway`)** — Pairs a clean white Edited Notes card (`NoteSheet`, emerald confirmed/rechecked bars with zero strike-through, amber waiting bars) beside a dark graphite (`#18181B`) team message card defaulting to a face-saving neutral notes-check frame (zero red buttons) and guarded recheck-code sharing, followed by a 3-tab `ContinuityPanel` (Week-2 Drift Diff with distinct emerald/amber/rose states, post-meeting reality check, and behavior-level Team Recurring Blind-Spot Map).

## 2. Core Problem & Differentiation

Existing meeting AI tools fail on three fronts:
- **Single-truth smoothing (`Otter`, `Read.ai`, `Granola`):** Compresses polite compliance into clean action items, hiding omitted preconditions.
- **Static provenance without execution testing:** Showing omitted quotes alone does not reveal whether two teammates will take incompatible actions under the same real-world trigger.
- **Self-grading repair loops:** Auto-declaring a meeting "resolved" after inserting an AI-suggested clause conflates text edits with actual team alignment.

MeetingMirror Ver.21.0 separates **transcript provenance** (decision rail evidence ticks & quote well), **independent execution intent** (`ExecutionProbe`), **hypothetical causal repair** (`TomorrowTrack` amber Stage 2), and **observed team re-verification** (per-row signed `MM1:` Recheck emerald Stage 3), while protecting small-team safety through speaker- and headcount-anonymized mediation.

## 3. Core Routes & Study Conditions

| Step | Route | General Mode | Study Mode (`?mode=research` / `C0|C1|C2`) |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Interactive Tomorrow Dry-Run hero, 2×2 scenarios, custom upload (3-step nav) | `data-ink="plain"`, Participant Blind Entry Shield under `C1`/`C2`, 4-step nav |
| **Read Check** | `/predict` | Optional 30s read check (zero conflict colours, zero ticks) | Mandatory Pure Blind Recall in `C1`/`C2` (skipped in `C0`), `data-ink="plain"` |
| **2 · Dry-Run** | `/mirror` | Decision Rail + Tomorrow Morning Cards + selectable fixes + `ExecutionProbe` | `C0` plain monochrome summary; `C1`/`C2` `DivergenceHero`, `roomConsensusIllusion`, `GapCard`s + `<ExecutionProbe>` (no sample peers; inline `mediatedSummary` & locked `W1–W3` in `C2`) |
| **3 · Send** | `/takeaway` | `NoteSheet` + Graphite `MessageComposer` + `ContinuityPanel` | 4 study folds (`Disputed`, portrait, check-in, `G1–G3` + `mm-study-v1` export) |

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

- **`src/lib/transcript.ts` & `src/lib/cadence.ts`:** Deterministic multi-format parser (`standard`, `zoom-vtt`, `teams-vtt`, `srt`, `clova`), `isCutoffCandidate` (`<= 5s`), `isMinimalResponse`, and 4 everyday bilingual presets.
- **`src/lib/ledger.ts`:** `buildTurnDotMap()`, `getTopicConditionalProbe()`, `evaluateExecutionCompatibility()` (`out-of-scope` excluded from clashes/agreement; `proceed` vs `gate`/`clarify` = `incompatible`), `buildRowVerificationState()` (strict `modelAligned &&` guard), counterfactual repair, clause-linked dispatch, and `validateRepairTextSafety()`.
- **`src/lib/continuity.ts`:** `TomorrowTrack` (`direction: "backward" | "forward"`, `isHypothetical`), live keystroke redline linter, Week-2 follow-up presets, `analyzeNextMeetingDrift()`, and `buildTeamBlindSpotMap()`.
- **`src/lib/rashomon.ts`:** `mm-packet-v1` UTF-8-safe `MM1:` share codes with FNV-1a `transcriptHash`, `computeRowRecheckSignature()`, `rowRecheckSignatures`, timestamp-aware hotspot clustering (`turnGap <= 2 && secDiff <= 120`), and anonymized mediation synthesis.
- **`src/app/api/*`:** `POST /api/analyze`, `POST /api/mediate`, `POST /api/refine`, `POST /api/follow-up` using `gpt-5.4-mini` (`strict: true`, `additionalProperties: false`) with 100% deterministic zero-key fallbacks.

## 5. Privacy & Design Constraints

- **`sessionStorage`-only persistence:** All transcripts, packets, probes, rewrites, study telemetry, and continuity records live strictly in `sessionStorage` (`meetingmirror:v6`), never `localStorage` (except `meetingmirror:lang`) and never a database.
- **Zero-transcript packet exchange:** `BlindPinPacket` (`mm-packet-v1`) and `StudyTelemetryExport` (`mm-study-v1`) omit raw transcript text and rewritten prose.
- **Speaker- & headcount-anonymized mediation & recheck:** Protected mediation outputs, follow-up drafts, and protected recheck notices omit individual speaker names and exact headcounts, and `C1` solo sessions omit team recheck code exchange.
- **Behavior-level only (FIT) & hidden theory labels:** No personality scores or trait labels; IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
- **Warm Paper & Calm Ink discipline:** Zero red buttons, zero pixel/bitmap fonts, zero serif fonts, zero UI emojis, zero Hangul in mono fonts, WCAG AA text (`>= 4.5:1`) & non-text (`>= 3.0:1`), zero conflict colours or evidence ticks on `/predict`, `C0`, and study entry (`data-ink="plain"`), and full 1:1 `en`/`ko` parity (`506` keys each).
