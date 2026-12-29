# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.26.0` (**"Direct Order Patching & Text Diet" on Split Mirror Studio — 3-Field Daylight / Obsidian / Klein Visual World governed by [DESIGN.md](../DESIGN.md), Interactive Two-Lane Tomorrow Collision Timeline, Evidence-Bound Inline `[○]` Cloze & Auto-Collapse, `/predict` 2-Node Order Cards & Single-Question Swap, Monochrome Obsidian Fork & 1-Tap Habit, Mobile Takeaway Tabs, Cross-Language `useSpeakerMask`, Language-Independent Verification & Honest 4-State Anti-Self-Grading**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.26.0` Split Mirror (*Direct Order Patching on Split Mirror Studio*) — Public Daylight Group Alignment + Private Obsidian Calibration Training + Klein Blue Team Dispatch (*"Fix the notes together. Check your hunch in private."* / *"회의록은 팀과 맞추고, 내 예상은 나만 봐요."*) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) across `/api/probe`, `/api/analyze`, `/api/mediate`, `/api/refine`, `/api/follow-up` |
| **Zero-Key Mode** | Runs 100% end-to-end when `OPENAI_API_KEY` is omitted via deterministic local engines |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v7` with automatic fallback read from `v6`/`v5`/`v4`/`v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research`, `?condition=C0\|C1\|C2&pid=...`, `?framing=raw\|anon\|artifact`, `?views=group-only\|split` |
| **Language Parity** | Full bilingual support (`en` / `ko`, 677 keys each, Toss `~해요` 체 Korean UX writing; only `meetingmirror:lang` persists in `localStorage`) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Multi-Format Transcript Parser, Actual-Notes Matching & Dynamic Probe (`src/lib/transcript.ts`, `src/lib/cadence.ts`, `src/lib/ledger.ts`, `src/app/api/probe/route.ts`):**
   - Auto-detects `standard`, `zoom-vtt`, `teams-vtt`, `srt`, and `clova` formats and ships four zero-jargon everyday bilingual presets (`pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
   - Supports optional real user-supplied meeting notes (`actualMinutes`), matching each actual-note line to grounded `turnIds` (`recordedSource: "actual-minutes"`, `actualMinutesGrounded`) while leaving unmatched topics honestly labeled `"draft-extracted"`.
   - `POST /api/probe` dynamically generates turn-verified diagnostic probes, missing conditions, and personal micro-habits for custom transcripts + optional actual notes (`gpt-5.4-mini` strict JSON schema or grounded `buildDynamicProbeFallback`), stamped with `probeVersion` and `inputHash` with stale-request cancellation in `MeetingMirrorProvider`.

2. **Split Mirror Studio Home & Daylight Focus Studio (`/`, `/predict`, `SetupView.tsx`, `ShowcaseWindow.tsx`, `HowItWorks.tsx`, `ScenarioBento.tsx`, `PredictView.tsx`):**
   - Home (`/`) opens on a full-bleed 50/50 **Daylight | Obsidian** split stage with mirrored display type, a live dual-material Split Object straddling the seam (**Group View** Two-Lane Collision Timeline on Daylight + local-state hunch preview on Obsidian that never touches `sessionStorage`), an Electric Cobalt seam CTA, a 3-station `HowItWorks` sheet with an Obsidian middle tile, an asymmetric `7+5 / 5+7` `ScenarioBento` gallery with meeting fingerprints, a recessed own-notes studio band, and a Klein Blue closing band. Study links (`?condition=C0|C1|C2`, `?mode=research`, or stored `v7`–`v3` study sessions) trigger a synchronous pre-paint shield in `layout.tsx` so the general demo never flashes before hydration.
   - `/predict` renders with `data-ink="plain"` (Daylight Focus Studio, zero cobalt or status cues) and collects two fast taps per decision: (1) your first move (`topicActionChoices`), and (2) a 5-key recessed `RoomScale` (`same/90`..`different/90` in `roomExpectations`). Both `preMirrorTopicActions` and `roomExpectations` freeze automatically on first `/mirror` exposure; under `?mode=research` `C1`/`C2`, strict Pure Blind Recall remains enforced.

3. **Dual-Lens Split Mirror Workspace, Seam Wipe, 4-State Anti-Self-Grading & Research Framing (`/mirror`, `MirrorView.tsx`, `PersonalMirrorView.tsx`, `DotMap.tsx`, `LineStage.tsx`, `TomorrowTrack.tsx`, `ExecutionProbe.tsx`, `GapCard.tsx`, `InspectorSheet.tsx`):**
   - **Group View (`그룹뷰 · 팀과 맞추기` — Daylight):** Split Daylight/Obsidian `LensTabs` with `switchLens` View-Transition seam wipe, sticky Decision Rail, sculpted `--elev-2` `LineStage`, recessed Two-Lane **Tomorrow Collision Timeline** (dropped lane B stop + rose return connector; stays `split`/`open` when `hasInternalOrderConflict` holds), cobalt option cards (plus inline reopen on `self-marked` rows), live rewrite, and optional collapsed 4-stance `ExecutionProbe`.
   - **Honest 4-State Anti-Self-Grading (`buildRowVerificationState`, `evaluateExecutionCompatibility`):**
     - `open` *(Hollow Rose Ring)* — Omitted preconditions or conflicting selections (`hasInternalOrderConflict === true`).
     - `model-aligned` *(Solid Amber Dot / Dashed Amber Rail)* — Filled locally without conflict (hypothetical).
     - `self-marked` *(Neutral Slate Square / Dashed Slate Rail, `data-tone="self"`)* — Manual `resolution.status === "resolved"` in `NoteSheet`; **never spoofs `recheck-verified`** across `buildRowVerificationState`, `buildTurnDotMap`, `buildTomorrowStoryboard`, `NoteSheet`, `MirrorView`, `ExecutionProbe`, or `mm-study-v1`.
     - `recheck-verified` *(Solid Emerald Dot with White Check / Solid Emerald Rail)* — Reached **only** via real observed independent teammate `MM1:` recheck matching draft-bound `recheckProbeDraftSigs[rowId]` (`txHash + minutesHash + rowId + edits`) with `status === "compatible"`. `draft-mismatch`, `deadlock-risk`, and `"insufficient-data"` prevent false agreement; stale answers are dropped in both evaluation and `exportRecheckPacketCode`.
   - **Personal View (`개인뷰 · 나만 보기` — Full-Page Obsidian, `PersonalMirrorView.tsx`):** Flips `<html data-surface="obsidian">` (header included, `data-ink="plain"`, zero cobalt/status hues or shapes, zero seat switcher). Requires `>= 2` independent pre-edit teammate responses (reading `pkt.conditionalProbes` with fallback to Step-2 `pkt.topicActions`, never `recheck` packets) and `> 2` speakers for `basis: "observed-team"` (otherwise falls back to `"transcript"` / `"sample-simulation"` / `"none"` with `outcome: "unobservable"`). Quotes ONLY verified verbatim turns by `focusPerson` with teammate names masked (`scrubNonFocusSpeakers`), and stores editable next-meeting `savedIntention` separately from follow-up `observedUse`.
   - **Research Framing & View Guards:** `?framing=raw|anon|artifact` is honored only under `?mode=research` (bare `?framing=raw` forces `artifact`; `C1`/`C2` downgrade `raw` to `anon`; `?framing=anon` locks speaker names consistently across `/mirror` and `/takeaway`—including Hero, Timeline, GapCards, InspectorSheet, TeamPacketPanel, ExecutionProbe, NoteSheet, MessageComposer, bridges, triggers, portrait, private notes, and follow-up). `studyViewMode` defaults to `"split"` in general mode and `"group-only"` under `C1`/`C2` unless `?views=split` (`C0` never shows lenses).

4. **Daylight Edited Notes, Klein Blue Message Slab, Obsidian Private Island & Continuity (`/takeaway`, `TakeawayView.tsx`, `NoteSheet.tsx`, `MessageComposer.tsx`, `ContinuityPanel.tsx`):**
   - `NoteSheet` renders stage-driven honest 4-state status controls (open research and `"sent"` rows retain hollow rose `open`, neutral slate square `self-marked`, emerald checked `recheck-verified`, zero strike-through) and full-tint `+` lines.
   - `MessageComposer` renders the vibrant **Klein Blue (`#0A2BB8`, `data-surface="klein"`)** neutral check-in slab—collapsing to graphite `#0C111D` under `C0` (zero red buttons, strictly excluding private expectations and habits).
   - Private next-meeting habits sit inside a collapsed-by-default `<Fold>` (`<WhileFoldOpen>` unmounted until opened), mounting as an **Obsidian (`data-surface="obsidian"`)** island when opened with explicit privacy lock notice and separate `observedUse` tracking (`unset` / `used` / `skipped`).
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
| `src/i18n/messages.ts` | Complete 1:1 `en` and `ko` dictionaries (`MessageKey`, 677 keys each, Toss `~해요` 체 KO prose, zero `"리허설/dry-run/rehearse"`) |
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

1. **Split Mirror Studio Visual System ([DESIGN.md](../DESIGN.md)):**
   - Three semantic material fields — **Daylight** (`#F4F6FA` canvas, `#FFFFFF` sheets, `#ECEFF5` well, `#0C111D` ink, `#566074` muted text), **Obsidian** (`#0B0E14` page, `#131823` folio/header, `#070A0F` inset tray, `#EEF1F6` silver ink — plain ink by construction), and **Cobalt / Klein** (`#2850F7` choice/locus with `#385FFF` seam-CTA hover & perimeter ring, `#0A2BB8` message slab & Home closing band collapsing to `#0C111D` graphite under `data-ink="plain"`) — plus deuteranopia-safe shape+colour status marks (hollow rose ring `#E0354F`/`#B4233C`, solid amber dot `#B56B00`/`#8A4B00`, neutral slate square `#64748B`, solid emerald dot with white check `#0A8C5F`/`#0B6B4A`). Composite elevation (`--elev-1/2/3`, `--recess`, one `--elev-2` surface per area), zero eyebrow kickers, zero one-sided left bars, zero `backdrop-filter`, **ZERO red-filled buttons**, **ZERO beige paper**, **ZERO pixel/bitmap or serif fonts**, `@layer tokens, base, components` CSS, `Schibsted Grotesk` + `Noto Sans KR` (leading in `html:lang(ko)`) + ASCII-only `Geist Mono`, WCAG AA text (`>= 4.5:1`) & non-text (`>= 3.0:1`), zero glows or decorative gradients, zero UI emojis, zero Hangul in mono, single-row `56px` opaque `HeaderNav`, and synchronous pre-paint study shield in `layout.tsx`.
2. **Honest 4-State Anti-Self-Grading:**
   - `open` (rose) → `model-aligned` (amber, hypothetical, blocked on `hasInternalOrderConflict` across ledger, `TomorrowTrack` storyboard, `MirrorView` rail/next, and `NoteSheet`) · `self-marked` (neutral slate square, manual mark — NEVER spoofs `recheck-verified`) · `recheck-verified` (emerald dot with check, ONLY via real observed compatible team recheck matching draft-bound `recheckProbeDraftSigs`). Never mix `sample-simulation` with `observed-team`.
3. **Strict Group vs. Personal Privacy Boundary:**
   - Never serialize `roomExpectations` or `personalHabits` into `MM1:` codes or team messages; Home Personal demo stays strictly local `useState`; require `>= 2` independent pre-edit peers & `> 2` speakers for `observed-team` in Personal View; quote only verified `focusPerson` turns with teammate names masked; keep Takeaway private memo collapsed/unmounted by default; enforce full speaker anonymization in `?framing=anon` across both `/mirror` and `/takeaway`, and gate `?framing=raw` strictly to authorized research sessions.
4. **Behavior-Level Feedback & Hidden Theory Labels (FIT):**
   - Low-threat forward-looking wording; no personality scores, traits, or verdicts; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
5. **Next.js 16, UTF-8 `MM1:`, & `sessionStorage`-Only Safety:**
   - Never call `useSearchParams()` without `<Suspense>`, always encode `MM1:` via `TextEncoder` + byte loop + `btoa`, persist all meeting/personal/study state strictly in `sessionStorage` (`meetingmirror:v7` with `v6`–`v3` fallback + general-only `meetingmirror:guide`; `localStorage` is strictly limited to `LanguageProvider`'s `meetingmirror:lang` UI locale preference), keep OpenAI JSON schemas synchronized (`strict: true`, `additionalProperties: false`), maintain 1:1 EN/KO parity (`677` keys), and use strictly fictional neutral speaker names.
