# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.24.0` (**"The Working Timetable" — Split Mirror Design Craft Overhaul governed by [DESIGN.md](../DESIGN.md), IBM Plex Sans/KR/Mono, Tomorrow Sequence Rail, Single-Elevation Sheets & Honest 4-State Anti-Self-Grading**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.24.0` Split Mirror (*The Working Timetable*) — Public Face-Saving Group Alignment + Private Calibration Training (*"Fix the notes together. Check your hunch in private."* / *"회의록은 팀과 맞추고, 내 예상은 나만 봐요."*) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) across `/api/probe`, `/api/analyze`, `/api/mediate`, `/api/refine`, `/api/follow-up` |
| **Zero-Key Mode** | Runs 100% end-to-end when `OPENAI_API_KEY` is omitted via deterministic local engines |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v7` with automatic fallback read from `v6`/`v5`/`v4`/`v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research`, `?condition=C0\|C1\|C2&pid=...`, `?framing=raw\|anon\|artifact`, `?views=group-only\|split` |
| **Language Parity** | Full bilingual support (`en` / `ko`, 650 keys each, Toss `~해요` 체 Korean UX writing; only `meetingmirror:lang` persists in `localStorage`) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Multi-Format Transcript Parser, Actual-Notes Matching & Dynamic Probe (`src/lib/transcript.ts`, `src/lib/cadence.ts`, `src/lib/ledger.ts`, `src/app/api/probe/route.ts`):**
   - Auto-detects `standard`, `zoom-vtt`, `teams-vtt`, `srt`, and `clova` formats and ships four zero-jargon everyday bilingual presets (`pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
   - Supports optional real user-supplied meeting notes (`actualMinutes`), matching each actual-note line to grounded `turnIds` (`recordedSource: "actual-minutes"`, `actualMinutesGrounded`) while leaving unmatched topics honestly labeled `"draft-extracted"`.
   - `POST /api/probe` dynamically generates turn-verified diagnostic probes, missing conditions, and personal micro-habits for custom transcripts + optional actual notes (`gpt-5.4-mini` strict JSON schema or grounded `buildDynamicProbeFallback`), stamped with `probeVersion` and `inputHash` with stale-request cancellation in `MeetingMirrorProvider`.

2. **Split Mirror Home & 2-Tap Blind Check (`/`, `/predict`, `SetupView.tsx`, `ShowcaseWindow.tsx`, `ScenarioBento.tsx`, `PredictView.tsx`):**
   - Home (`/`) pairs the Split Mirror headline beside a live dual-tab hero preview (**Group View**: 1-tap condition fix re-ordering tomorrow; **Personal View**: plain-ink private expectation calibration + next-meeting line), followed by the 2×2 `ScenarioBento` and custom transcript + collapsed optional actual-notes composer.
   - `/predict` renders with `data-ink="plain"` (zero conflict tints or ticks) and collects two fast taps per decision: (1) your first move (`topicActionChoices`), and (2) a single-tap 5-point room expectation scale (`same/90`, `same/75`, `unsure/50`, `different/75`, `different/90` in `roomExpectations`). Both `preMirrorTopicActions` and `roomExpectations` freeze automatically on first `/mirror` exposure; under `?mode=research` `C1`/`C2`, strict Pure Blind Recall remains enforced.

3. **Dual-Lens Split Mirror Workspace, 4-State Anti-Self-Grading & Research Framing (`/mirror`, `MirrorView.tsx`, `PersonalMirrorView.tsx`, `DotMap.tsx`, `LineStage.tsx`, `TomorrowTrack.tsx`, `ExecutionProbe.tsx`, `GapCard.tsx`, `InspectorSheet.tsx`):**
   - **Group View (`그룹뷰 · 팀과 맞추기`):** Sticky left Decision Rail with clickable evidence ticks paired with verbatim quotes, calm forward-looking Tomorrow Morning Cards, selectable condition fixes (plus inline reopen on `self-marked` rows), live rewrite, and 4-stance `ExecutionProbe`.
   - **Honest 4-State Anti-Self-Grading (`buildRowVerificationState`, `evaluateExecutionCompatibility`):**
     - `open` *(Rose)* — Omitted preconditions remain unfilled.
     - `model-aligned` *(Amber)* — Filled locally (hypothetical; blocked if `evaluation.hasInternalOrderConflict === true`).
     - `self-marked` *(Neutral Slate, `data-tone="self"`)* — Manual `resolution.status === "resolved"` in `NoteSheet`; **never spoofs `recheck-verified`** across `buildRowVerificationState`, `buildTurnDotMap`, `buildTomorrowStoryboard`, `NoteSheet`, `MirrorView`, `ExecutionProbe`, or `mm-study-v1`.
     - `recheck-verified` *(Emerald)* — Reached **only** via real observed independent teammate `MM1:` recheck matching draft-bound `recheckProbeDraftSigs[rowId]` (`txHash + minutesHash + rowId + edits`) with `status === "compatible"`. `draft-mismatch`, `deadlock-risk` (all active stances `"clarify"`), and `"insufficient-data"` prevent false agreement; stale answers are dropped in both evaluation and `exportRecheckPacketCode`.
   - **Personal View (`개인뷰 · 나만 보기`, `PersonalMirrorView.tsx`):** Strictly private monochrome mirror (`data-ink="plain"`, zero evidence ticks, zero emerald, zero seat switcher). Requires `>= 2` independent pre-edit teammate responses (reading `pkt.conditionalProbes` with fallback to Step-2 `pkt.topicActions`, never `recheck` packets) and `> 2` speakers for `basis: "observed-team"` (otherwise falls back to `"transcript"` / `"sample-simulation"` / `"none"` with `outcome: "unobservable"`). Quotes ONLY verified verbatim turns by `focusPerson` with teammate names masked (`scrubNonFocusSpeakers`), and stores editable next-meeting `savedIntention` separately from follow-up `observedUse`.
   - **Research Framing & View Guards:** `?framing=raw|anon|artifact` is honored only under `?mode=research` (bare `?framing=raw` forces `artifact`; `C1`/`C2` downgrade `raw` to `anon`; `?framing=anon` locks speaker names consistently across Hero, Timeline, GapCards, InspectorSheet, TeamPacketPanel, and ExecutionProbe). `studyViewMode` defaults to `"split"` in general mode and `"group-only"` under `C1`/`C2` unless `?views=split` (`C0` never shows lenses).

4. **Edited Notes, Dark Graphite Message Card, Collapsed Private Memo & Unobserved-Aware Continuity (`/takeaway`, `TakeawayView.tsx`, `NoteSheet.tsx`, `MessageComposer.tsx`, `ContinuityPanel.tsx`):**
   - `NoteSheet` renders honest neutral `self-marked` pills vs. emerald `recheck-verified` bars (zero strike-through).
   - `MessageComposer` renders the dark graphite `#18181B` neutral check-in card (zero red buttons, strictly excluding private expectations and habits).
   - Private next-meeting habits sit inside a collapsed-by-default `<Fold>` (`<WhileFoldOpen>` unmounted until opened) with explicit privacy lock notice and separate `observedUse` tracking (`unset` / `used` / `skipped`).
   - `ContinuityPanel` supports 4 deterministic Week-2 drift states (`held`, `slipped`, `recurred`, `unobserved`), excluding `unobserved` items from resolved-rate denominators.
   - Under `isResearchMode`, exports allowlisted `mm-study-v1` JSON (with `splitMirror` confidence-bucketed calibration stats, `savedIntentionCount`, `observedHabitUsedCount`, `selfMarkedRowCount`, `teamRecheckedRowCount`) and 59-column CSV via `npm run study:csv`.

---

## 3. Codebase Map & Data Contracts

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/personal.ts` | `RoomExpectation`, `ComparisonBasis`, `CalibrationOutcome`, `PersonalHabitDraft`, `PersonalCalibrationCard`, `GroupFramingMode`, `GroupFramingView`, `DynamicProbeRow`, `PROBE_VERSION`, `computeProbeInputHash()`, `buildPersonalMirrorReport()`, `buildGroupFramingView()`, `buildDynamicProbeFallback()`, `scrubNonFocusSpeakers()` |
| `src/app/api/probe/route.ts` | `POST /api/probe` — strict OpenAI schema + grounded zero-key fallback for custom transcripts & `actualMinutes` |
| `src/lib/transcript.ts` & `cadence.ts` | `parseTranscript()`, `matchExactPresetId()`, `TRANSCRIPT_PRESETS`, `detectTranscriptFormat()`, `normalizeTranscript()`, `computeCadencePhases()` |
| `src/lib/rashomon.ts` | `BlindPinPacket`, `computeTranscriptHash()`, `computeRowRecheckSignature()`, `computeDraftBoundRowSignature()`, `createBlindPinPacket()` (strict allowlist excluding personal expectations/habits), UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `buildMergedRashomonPack()` |
| `src/lib/ledger.ts` | `VerificationStage` (4 states), `ExecutionCompatibilityStatus` (`compatible` / `incompatible` / `draft-mismatch` / `deadlock-risk` / `insufficient-data`), `parseActualMinutesLines()`, `buildDecisionLedger(actualMinutes)`, `buildTurnDotMap()`, `evaluateExecutionCompatibility()`, `buildRowVerificationState()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `validateRepairTextSafety()` |
| `src/lib/continuity.ts` | `DriftItemStatus` (`held` / `slipped` / `recurred` / `unobserved`), `TomorrowTrack`, `buildTomorrowStoryboard()`, `evaluateLiveMinutesRewrite()`, `analyzeNextMeetingDrift()`, `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()` |
| `src/lib/meetingmirror.ts` | `AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`, `createMockAnalysis()`, strict JSON schemas |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v7"`, `v6`..`v3` fallback, `sessionStorage` only), `actualMinutes`, `roomExpectations`, `preMirrorTopicActions`, `personalHabits`, `activeMirrorLens`, `groupFramingMode`, `studyViewMode`, `personalCards`, `probesByRow`, `groupFramingByRow`, `recheckProbeDraftSigs`, `recheckStaleByRow`, `StudyTelemetryExport` |
| `src/components/meetingmirror/` | `HeaderNav`, `SetupView`, `ShowcaseWindow`, `HowItWorks`, `ScenarioBento`, `demoModel`, `PredictView`, `MirrorView`, `PersonalMirrorView`, `GuideStrip`, `DotMap`, `LineStage`, `TomorrowTrack`, `ExecutionProbe`, `TomorrowWorkbench`, `marks`, `GapCard`, `SummaryDocument`, `InspectorSheet`, `TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`, `MeetingScoreTimeline`, `TeamPacketPanel`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete 1:1 `en` and `ko` dictionaries (`MessageKey`, 650 keys each, Toss `~해요` 체 KO prose, zero `"리허설/dry-run/rehearse"`) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key 22-scenario verification suite (`npm run verify`, `S1–S22`) |
| `scripts/aggregate-study-logs.mjs` | Zero-dependency CLI aggregator converting `mm-study-v1` JSON logs to a 59-column flat CSV (`npm run study:csv`) |

### Key Serialization Formats

- **`BlindPinPacket` (`version: "mm-packet-v1"`):**
  `{ version, packetId, transcriptHash, turnCount, speaker, exportedAt, predictedDissentClosed, predictedQuietSpeaker, intendedStance, intendedNote, markedTurnIds, pinFeels, peekedTranscript, topicFeels?, topicActions?, nextActionPlan?, packetPhase?, conditionalProbes?, recheckProbes?, recheckSignature?, rowRecheckSignatures? }`
  Encoded as base64url UTF-8 prefixed with `MM1:`. **Strictly excludes** `roomExpectations`, `personalHabits`, raw transcript utterances, and rewritten prose.
- **`StudyTelemetryExport` (`version: "mm-study-v1"`):**
  `{ exportedAt, version, studyCondition, participantId, lang, presetId, transcriptHash, turnCount, focusPerson, mirrorMode, mediationMode, packOrigin, mergedTeamPacketCount, prediction, calibration, rashomonSummary, reflections, contestedAuditTrail, chosenTrigger, checkIn, postProbe, withinModeProbe, telemetry, executionVerification?, splitMirror? }`
  Contains zero raw transcript text, zero private jot prose, and zero personal habit prose (counts & confidence-bucketed calibration metrics only).

---

## 4. Non-Negotiable Design & Technical Invariants

1. **The Working Timetable Visual System ([DESIGN.md](../DESIGN.md)):**
   - Warm timetable stock (`#F6F3EC` canvas, `#FFFDF9` sheets, `#EEE9DF` well, `#E4DDD0` well-2), espresso ink (`#241D18` / `#4A4038` / `#62564B`, min text contrast `5.26:1`), blue-black pen accent (`#24476B` strictly for locus & choice, remapping to ink under `data-ink="plain"`), warm espresso-charcoal message slab (`#29211C` / `#F4EDE3` with dark-surface leading `1.72` & tracking compensation), and deuteranopia-safe shape+colour status inks (hollow rose ring `#BE5038`/`#943823`, solid ochre dot `#A26A14`/`#744A0B`, neutral square `self`, solid sage dot `#47795C`/`#2C5A42`) — **single elevation law** (1px hairline OR shadow, never both), zero nested passive boxes, zero eyebrow kickers, zero one-sided left bars on rounded boxes, zero `backdrop-filter`, **ZERO red-filled buttons**, **ZERO pixel/bitmap or serif fonts**, `@layer tokens, base, components` CSS, `IBM Plex Sans` + `IBM Plex Sans KR` (6-step type scale) + ASCII-timestamp-only `IBM Plex Mono`, WCAG AA text (`>= 4.5:1`) & non-text (`>= 3.0:1`), zero gradients/glows, zero UI emojis, zero Hangul in mono, single-row `56px` opaque `HeaderNav`. (`home.eyebrow` remains in `messages.ts` unused to preserve 650/650 key stability.)
2. **Honest 4-State Anti-Self-Grading:**
   - `open` (rose) → `model-aligned` (amber, hypothetical, blocked on `hasInternalOrderConflict`) · `self-marked` (neutral slate, manual mark — NEVER spoofs `recheck-verified`) · `recheck-verified` (emerald, ONLY via real observed compatible team recheck matching draft-bound `recheckProbeDraftSigs`). Never mix `sample-simulation` with `observed-team`.
3. **Strict Group vs. Personal Privacy Boundary:**
   - Never serialize `roomExpectations` or `personalHabits` into `MM1:` codes or team messages; require `>= 2` independent pre-edit peers & `> 2` speakers for `observed-team` in Personal View; quote only verified `focusPerson` turns with teammate names masked; keep Takeaway private memo collapsed/unmounted by default; enforce full speaker anonymization in `?framing=anon` and gate `?framing=raw` strictly to authorized research sessions.
4. **Behavior-Level Feedback & Hidden Theory Labels (FIT):**
   - Low-threat forward-looking wording; no personality scores, traits, or verdicts; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
5. **Next.js 16, UTF-8 `MM1:`, & `sessionStorage`-Only Safety:**
   - Never call `useSearchParams()` without `<Suspense>`, always encode `MM1:` via `TextEncoder` + byte loop + `btoa`, persist sensitive state strictly in `sessionStorage` (`meetingmirror:v7` + general-only `meetingmirror:guide`), keep OpenAI JSON schemas synchronized (`strict: true`, `additionalProperties: false`), maintain 1:1 EN/KO parity (`650` keys), and use strictly fictional neutral speaker names.
