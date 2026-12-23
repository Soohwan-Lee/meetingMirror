# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.21.0` (**Tomorrow Dry-Run & Pre-Execution Stress-Test — Warm Paper & Calm Ink, Side-by-Side Tomorrow Morning Cards, Conditional Execution Probe, Per-Row Signed Recheck & Continuity Map**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.21.0` Tomorrow Dry-Run — Pre-Execution Decision Stress-Test (*"One line in the notes. Two different tomorrows."* / *"회의록은 한 줄인데, 내일 아침은 두 갈래예요."*) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) |
| **Zero-Key Mode** | Runs 100% end-to-end when `OPENAI_API_KEY` is omitted via deterministic local engines |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v6` with automatic fallback read from `v5`/`v4`/`v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research` / `?condition=C0\|C1\|C2&pid=...` (`isResearchMode`) |
| **Language Parity** | Full bilingual support (`en` / `ko`, 506 keys each, Toss `~해요` 체 Korean UX writing; only `meetingmirror:lang` persists in `localStorage`) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Multi-Format Transcript Parser & Cadence Engine (`src/lib/transcript.ts`, `src/lib/cadence.ts`):**
   - Auto-detects `standard`, `zoom-vtt`, `teams-vtt` (`<v Speaker>text</v>`), `srt`, and `clova` (`Speaker MM:SS\nline`) formats via `detectTranscriptFormat()`. Standard transcripts run the untouched baseline parser path for 100% hash stability; external formats normalize deterministically via `normalizeTranscript()`.
   - Extracts `turn-1..N`, timestamps, inter-turn gaps (`gapFromPrevSec`), `isCutoffCandidate` (trailing ellipsis/dash + speaker switch + gap `<= 5s`), and `isMinimalResponse` (`<= 24` chars & `<= 5` words matching concessive replies).
   - Ships four zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`): `pilot-direction` (open demo event, 20 turns), `design-critique` (spring sale announcement, 14 turns), `advisor-scope` (team offsite, 17 turns), and `incident-retro` (late-delivery review, 17 turns).

2. **Interactive Tomorrow Dry-Run Hero, Scenario Bento & Pure Blind Recall (`/`, `/predict`, `SetupView.tsx`, `ShowcaseWindow.tsx`, `ScenarioBento.tsx`, `PredictView.tsx`, `demoModel.ts`):**
   - Home (`/`) pairs a calm left editorial hero with a live white **Tomorrow Dry-Run** card showing today's one-line note, compression summary pill (`20 remarks → 3 lines · 5 missing conditions`), side-by-side Tomorrow Morning Cards (`09:10 Taeyun` vs. `09:40 Jisu` + soft-rose order banner), and a 1-tap toggle (`"Check first, then send"`) that appends the missing condition in soft amber and re-orders tomorrow into a clean `09:10 Jisu → 11:00 Taeyun` sequence (explicitly labeled awaiting team recheck).
   - `ScenarioBento` displays a clean 2×2 grid of white cards for all 4 everyday meetings (neutralized to `data-plain="true"` / `data-ink="plain"` on study entry), followed by a white custom `.txt`/`.vtt`/`.srt` transcript upload composer.
   - `/predict` renders with `data-ink="plain"` (zero rose/amber/emerald cues, zero evidence ticks) as an optional 30-second read check in general mode and mandatory **Pure Blind Recall** under `?mode=research` `C1`/`C2` (sealing verbatim text and cutoff cues, tracking `peekedTranscript`).

3. **Breathable Dry-Run Workspace, Tomorrow Morning Cards, Conditional Probe & 3-Stage Recheck (`/mirror`, `MirrorView.tsx`, `DotMap.tsx`, `LineStage.tsx`, `TomorrowTrack.tsx`, `ExecutionProbe.tsx`, `InspectorSheet.tsx`):**
   - General mode renders a calm 2-column workspace: sticky left Decision Rail (`01`..`03` cards with semantic status pills and sleek clickable `5px` rounded evidence ticks powered by `buildTurnDotMap`) paired with spacious right-hand white cards: (1) decision + recessed verbatim quote well, (2) side-by-side **Tomorrow Morning Cards** (`TomorrowTrack` + `Who does what first` toggle), (3) 2-column selectable condition option cards + live keystroke redline rewrite, (4) 4-stance **Conditional Execution Probe** (`ExecutionProbe`), and (5) clean bottom navigation bar (static on desktop so cards are never occluded).
   - **Strict Anti-Self-Grading 3-Stage Lifecycle (`buildRowVerificationState`):**
     - `1 open` *(Rose)* — Omitted preconditions remain unfilled.
     - `2 model-aligned` *(Amber — "Filled in (expected)")* — All open conditions covered by counterfactual switches or live rewrite; explicitly labeled hypothetical (`isHypothetical: true`), never verified by a local edit alone.
     - `3 recheck-verified` *(Emerald — "Team rechecked")* — Reached ONLY when `modelAligned === true` AND real observed teammates exchange compatible `MM1:` recheck packets matching that row's exact per-row signature (`rowRecheckSignatures[rowId]`), OR when the user explicitly confirms the row (`resolution.status === "resolved"`). Switching a counterfactual option invalidates the previous row signature without breaking other rows; toggling a fix off reverts immediately to `open`.
   - **Study Mode (`?mode=research`, `C0`/`C1`/`C2`):** `C0` renders the plain monochrome summary baseline (`data-ink="plain"`); `C1`/`C2` render `DivergenceHero`, `roomConsensusIllusion` (when `showTeam`), `MeetingScoreTimeline`, and `GapCard`s mounting `<ExecutionProbe>` (with `canSample` disabled, `canRecheck` disabled in solo `C1`, emerald `recheck-verified` header chip sync, and speaker/headcount-sealed recheck notices in protected mode), anonymized `hotspot.mediatedSummary`, and inline `W1–W3` probes locked to `withinModeProbe.targetHotspotId`. `InspectorSheet` enforces the `>= 8` char Anti-Collusion counter-read guard.

4. **Edited Notes Card, Dark Graphite Message Card & Continuity Map (`/takeaway`, `TakeawayView.tsx`, `NoteSheet.tsx`, `MessageComposer.tsx`, `ContinuityPanel.tsx`):**
   - `NoteSheet` displays every line in a crisp white card with semantic status selectors & matching left accent bars (emerald when confirmed or `recheck-verified` with zero strike-through, amber when waiting, rose when open), capitalized proposals (`bareProposal()`), right-aligned timestamps, right-anchored `...` format menu, and `"Disputed & set aside"`.
   - `MessageComposer` sits in a refined dark graphite `#18181B` card (sticky with bounded viewport height & scroll on desktop) with bidirectional clause↔note highlight, face-saving `neutralMirrorFrame` toggle (ON by default in general mode), crisp white `Copy message` button (**zero red buttons**), and guarded `Copy recheck code` (enabled only once `recheckProbes` has answers).
   - `ContinuityPanel` provides 3 tabs (`Compare with next meeting` default for presets with distinct emerald/amber/rose icons and deterministic Week-2 `held`/`slipped`/`recurred` drift rows, `How did it go?` default for custom uploads, and `What we often miss` behavior-level recurring blind-spot map; tabs wrap cleanly on 390px mobile).
   - Under `isResearchMode`, exports allowlisted `mm-study-v1` JSON (including `executionVerification`) and converts study batches into a **59-column** flat CSV via `npm run study:csv`.

---

## 3. Codebase Map & Data Contracts

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/transcript.ts` | `parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `TRANSCRIPT_PRESETS`, `TranscriptTurn` |
| `src/lib/cadence.ts` | `detectTranscriptFormat()`, `normalizeTranscript()`, `computeCadencePhases()`, `computeCadenceBeats()`, `computeSpeakerShares()` |
| `src/lib/rashomon.ts` | `BlindPinPacket`, `PacketPhase`, `ConditionalActionStance`, `computeTranscriptHash()`, `computeRecheckSignature()`, `computeRowRecheckSignature()`, `createBlindPinPacket()`, `encodePacketCode()`, `decodeBlindPinPacket()`, `createSamplePeerPackets()`, `buildMergedRashomonPack()`, `getRashomonPack()`, `computeRashomonSummary()` |
| `src/lib/ledger.ts` | `TurnDotState`, `MeetingDotMap`, `TopicConditionalProbe`, `ExecutionCompatibilityResult`, `VerificationStage`, `RowVerificationState`, `buildTurnDotMap()`, `getTopicConditionalProbe()`, `evaluateExecutionCompatibility()`, `buildRowVerificationState()`, `getSamplePeerProbeStances()`, `getPresetCardSummary()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `getRowProofQuotes()`, `getRowCounterfactuals()`, `evaluateRowRepairState()`, `computeRowCollisions()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `buildRoleFollowUpDraft()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()` |
| `src/lib/continuity.ts` | `TomorrowTrackStep`, `TomorrowTrackRail`, `TomorrowDependencyLink`, `TomorrowTrack`, `TomorrowStoryboard`, `LiveRedlineEvaluation`, `NextMeetingDriftReport`, `TeamBlindSpotMap`, `buildTomorrowStoryboard()`, `evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`, `FOLLOW_UP_SERIES_PRESETS`, `analyzeNextMeetingDrift()`, `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()` |
| `src/lib/meetingmirror.ts` | `AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`, `computeCalibrationGap()`, `createMockAnalysis()`, strict JSON schemas |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v6"`, `v5`/`v4`/`v3` fallback, `sessionStorage` only), `conditionalProbes`, `recheckProbes`, `recheckPackets`, `validRecheckPackets`, `importRecheckPacketCode`, `exportRecheckPacketCode`, `samplePeerProbesActive`, `dotMap`, `rowCompatibilities`, `rowVerificationStates`, `StudyTelemetryExport` |
| `src/app/api/*` | `POST /api/analyze`, `POST /api/mediate` (speaker- & headcount-anonymized), `POST /api/refine`, `POST /api/follow-up` |
| `src/components/meetingmirror/` | `HeaderNav`, `SetupView`, `ShowcaseWindow`, `ScenarioBento`, `demoModel`, `PredictView`, `MirrorView`, `DotMap`, `LineStage`, `TomorrowTrack`, `ExecutionProbe`, `TomorrowWorkbench`, `marks`, `GapCard`, `SummaryDocument`, `InspectorSheet`, `TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`, `MeetingScoreTimeline`, `TeamPacketPanel`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete 1:1 `en` and `ko` dictionaries (`MessageKey`, 506 keys each, 0 unused, Toss `~해요` 체 KO prose) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key 21-scenario verification suite (`npm run verify`, `S1–S21`) |
| `scripts/aggregate-study-logs.mjs` | Zero-dependency CLI aggregator converting `mm-study-v1` JSON logs to a 59-column flat CSV (`npm run study:csv`) |

### Key Serialization Formats

- **`BlindPinPacket` (`version: "mm-packet-v1"`):**
  `{ version, packetId, transcriptHash, turnCount, speaker, exportedAt, predictedDissentClosed, predictedQuietSpeaker, intendedStance, intendedNote, markedTurnIds, pinFeels, peekedTranscript, topicFeels?, topicActions?, nextActionPlan?, packetPhase?, conditionalProbes?, recheckProbes?, recheckSignature?, rowRecheckSignatures? }`
  Encoded as base64url UTF-8 prefixed with `MM1:` (or `.json`). Legacy v1 packets omit all optional v20 fields. Contains zero raw transcript utterances or rewritten prose.
- **`StudyTelemetryExport` (`version: "mm-study-v1"`):**
  `{ exportedAt, version, studyCondition, participantId, lang, presetId, transcriptHash, turnCount, focusPerson, mirrorMode, mediationMode, packOrigin, mergedTeamPacketCount, prediction, calibration, rashomonSummary, reflections, contestedAuditTrail, chosenTrigger, checkIn, postProbe, withinModeProbe, telemetry, executionVerification? }`
  Contains zero raw transcript text, zero private jot text, and zero carried bridge text.

---

## 4. Non-Negotiable Design & Technical Invariants

1. **Warm Paper & Calm Ink Visual System:**
   - Warm alabaster canvas (`#F7F7F5`), crisp pure white cards (`#FFFFFF`) with soft `rgba(15,23,42,0.08)` hairlines and ambient shadows, recessed well (`#F3F3F0`), deep ink (`#111827`), muted slate (`#5B6270` WCAG AA `>= 5.08:1`), dark graphite card (`#18181B`), soft Rose/Amber/Emerald semantic tints — **ZERO red-filled buttons**, **ZERO pixel/bitmap fonts**, split-to-aligned geometric `icon.svg`, `@layer tokens, base, components` CSS, `Plus Jakarta Sans` + `Noto Sans KR` + timestamp-only `JetBrains Mono`.
   - WCAG 2.1 AA text (`>= 4.5:1`) & non-text (`>= 3.0:1`), zero serif fonts, zero gradients/glows, zero UI emojis, zero Hangul in mono, zero conflict colours or evidence ticks on `/predict`, `C0`, and study entry (`data-ink="plain"`), and single-row `56px` `HeaderNav` at `1440px`.
2. **Anti-Self-Grading 3-Stage Separation:**
   - `model-aligned` (amber) is ALWAYS hypothetical until real observed compatible team recheck matches per-row `rowRecheckSignatures` (with `modelAligned === true`) or explicit `resolved` (emerald). Never mix `sample-simulation` with `observed-team`.
3. **Behavior-Level Feedback & Hidden Theory Labels (FIT):**
   - Never output personality scores, traits, or verdicts. Conflict cues mark order mismatches and missing conditions, never people. Keep IPA/TKI inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
4. **Pure Blind Masking & Anti-Collusion Integrity:**
   - Keep Step 2 verbatim dialogue and cutoff cues sealed while `pureBlindMode === true` with peek telemetry. Require `>= 8` char counter-rationale for `contested` stances and preserve `"Disputed & set aside"`.
5. **Speaker- & Headcount-Anonymized Mediation & Recheck:**
   - Protected `buildMergedRashomonPack`, `POST /api/mediate`, `TeamPacketPanel`, and `ExecutionProbe` recheck notices omit individual speaker names and exact headcounts, and `C1` solo mode hides team recheck code exchange.
6. **Next.js 16, UTF-8 `MM1:`, & `sessionStorage`-Only Safety:**
   - Never call `useSearchParams()` without `<Suspense>`, always encode `MM1:` via `TextEncoder` + byte loop + `btoa`, keep timestamp-aware clustering (`turnGap <= 2 && secDiff <= 120`), persist sensitive state strictly in `sessionStorage` (`meetingmirror:v6`), keep OpenAI JSON schemas synchronized (`strict: true`, `additionalProperties: false`), maintain 1:1 EN/KO parity (`506` keys), and use strictly fictional neutral speaker names.
