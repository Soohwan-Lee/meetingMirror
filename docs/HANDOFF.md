# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.19.0` (**The Red Pen — Meeting-Notes Proofreading, Inline Manuscript Cells, Single-Viewport Proofreader Stage, Tomorrow Simulator & Continuity Map**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.19.0` The Red Pen — Meeting-Notes Proofreader (*"Your meeting notes are missing a line."* / *"회의록에 한 줄이 빠졌어요."*) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) |
| **Zero-Key Mode** | Runs 100% end-to-end when `OPENAI_API_KEY` is omitted via deterministic local engines |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v5` with automatic fallback read from `v4`/`v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research` / `?condition=C0\|C1\|C2&pid=...` (`isResearchMode`) |
| **Language Parity** | Full bilingual support (`en` / `ko`, persisted in `localStorage` under `meetingmirror:lang` only) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Multi-Format Transcript Parser & Cadence Engine (`src/lib/transcript.ts`, `src/lib/cadence.ts`):**
   - Auto-detects `standard`, `zoom-vtt`, `teams-vtt` (`<v Speaker>text</v>`), `srt`, and `clova` (`Speaker MM:SS\nline`) formats via `detectTranscriptFormat()`. Standard transcripts run the untouched baseline parser path for 100% hash stability; external formats normalize deterministically via `normalizeTranscript()` without overwriting the raw editor textarea.
   - Extracts `turn-1..N`, timestamps, inter-turn gaps (`gapFromPrevSec`), `isCutoffCandidate` (trailing ellipsis/dash + speaker switch + gap `<= 5s`), and `isMinimalResponse` (`<= 24` chars & `<= 5` words matching concessive replies).
   - Computes non-lexical structural cadence (`computeCadencePhases()` with neutral `P01..P05` spans, `computeCadenceBeats()`, `computeSpeakerShares()`).
   - Ships four bilingual presets (`TRANSCRIPT_PRESETS`): `pilot-direction` (4P), `design-critique` (3P), `advisor-scope` (3P hierarchy), and `incident-retro` (4P blame loop).

2. **Before/After Showcase, Meeting Brief & Stakeholder Role Cards, and Independent Action-Assumption Recall (`/`, `/predict`, `SetupView.tsx`, `MeetingBriefCard.tsx`, `PredictView.tsx`, `DecisionLedgerRail.tsx`, `src/lib/ledger.ts`):**
   - General entry (`/`) opens with a side-by-side **Before/After comparison card** (*standard meeting summary* vs. *MeetingMirror Decision Ledger*), a 3-step cumulative ledger overview, and a 2×2 grid of rich **`MeetingBriefCard`s** (`goal`, `decisionNeeded`, 3-bullet `sceneSynopsis`, interactive `AttendeeProfile` role/stake selector, perspective preview, and an optional **`30-second Meeting Scene Skim`** drawer for first-time example runs that auto-closes before recall and hides automatically under `C1`/`C2` study links). The **"Use my transcript"** tab accepts `.txt`/`.vtt`/`.srt` plus optional goal, decision needed, and per-speaker role/stake inputs (`customAttendeeRoles`).
   - Research UI (Condition selector, Participant Blind Entry Shield under `C1`/`C2` until `!facilitatorUnlocked`, `W1–W3` / `G1–G3` Likert probes, `InteractionDynamicsPanel`, `mm-study-v1` telemetry export) is isolated behind `?mode=research` or `?condition=C0|C1|C2` (`isResearchMode`) so everyday users never encounter study chrome.
   - On `/predict`, a **3-pane workspace** pairs a sticky left Meeting Brief & Role rail, a center memory canvas (**intended post-meeting next action** `nextActionPlan` + **3–4 outcome-neutral Topic Chapters** `extractNeutralTopics()` with 4-way feel `[settled / conditional / unspoken / unsure]`, expandable masked turn-bar detail pinning, and compact Q1–Q3 prompts), and a sticky right **`DecisionLedgerRail`** (`stage="recall"`, backed by `recallDecisionLedger` with `revealComparison: false` so Step 3 conclusions never leak before recall).
   - Masks verbatim transcript lines, structural cutoff cues, and minimal-response column widths while `pureBlindMode === true`, tracking `prediction.peekedTranscript`, `telemetry.peekedTranscriptCount`, `firstPinAt`, `blindRecallCompletedAt`, `topicRecallCount`, `unsureTopicCount`, and `exampleSkimOpenedCount`.
   - Exports transcript-free `BlindPinPacket`s (`mm-packet-v1`) as `MM1:` share codes or `.json` files, with batch multi-line `MM1:` import in `TeamPacketPanel`.

3. **Multi-Party Divergence Merge & Strict Small-Team Protective Mediation (`src/lib/rashomon.ts`, `TeamPacketPanel.tsx`, `/api/mediate`):**
   - Computes deterministic 8-char FNV-1a `transcriptHash` (`computeTranscriptHash`) over normalized turn metadata and content (`id|speaker|timestamp|charCount|normalizedText`, outputting an irreversible 8-char hex checksum with zero transcript text inside packets), while `matchExactPresetId()` enforces exact content matching before enabling preset mocks.
   - Preserves unmarked-pin fidelity (`ReactionFeel = PinFeel | "unmarked"`, `explicit: false`) so non-responses in Pure Blind Recall are never misclassified as `aligned`, and tracks `ScenarioRashomonPack.origin` (`preset` | `real-merged` | `simulated-merged` | `fallback`).
   - Enforces strict small-team sealing when `mediationMode === "mediated"`: zero individual speaker names, zero exact headcounts or participant ratios in `buildMergedRashomonPack` and `POST /api/mediate`, zero `[data-mm="lane-reaction"]` DOM nodes/tooltips/per-speaker colors on `MeetingScoreTimeline`, neutral Prism Capsules (`Revisit point` / `Shared anchor`), hidden `constrainedVoice.speaker` under `HIDDEN DISSENT`, hidden per-peer pin counts in `TeamPacketPanel`, and a session-once inline Raw Reveal Consent Gate (`rawRevealConsented`) before switching to `Raw Perspectives`.

4. **3-Pane Comparison Workspace, Always-Visible Conversation Map & Live Decision Ledger (`/mirror`, `MirrorView.tsx`, `MeetingScoreTimeline.tsx`, `DecisionLedgerRail.tsx`):**
   - Displays an **always-visible Top Conversation Map** with neutral Topic Bands, role-tagged speaker tracks, cut-off scissors indicators (`!hideWords && turn.isCutoffCandidate`), and numbered orange split markers (`1..N`), above a **3-pane workspace** (`max-w-[1360px]`):
     - **Left pane:** Role-tagged chat-style verbatim dialogue with active-moment highlighting, cut-off fade, and 1-tap `[MM:SS]` evidence citation.
     - **Center pane:** Deliberately smooth grey **"Standard summary view (apparent decision)"** card (`recordedAs` + surface closing quote) stacked directly above the orange-accented **"Open execution conditions"** card (`openConditions` + clickable `[MM:SS]` timestamp chips + scale-neutral protected team comparison with zero role tags + inline name-reveal consent + `Carry question` to Step 4) and 3-option stance selector.
     - **Right pane:** Sticky live **`DecisionLedgerRail`** (`stage="compare"`) updating row statuses (`settled` / `needs-check` / `contested`) immediately as stances are saved.
   - **Anti-Collusion Guard:** Hard-blocks `contested` submissions with `< 8` substantive characters (excluding citation tokens, incrementing `telemetry.contestedAttemptsBlocked`) while surfacing a non-blocking amber filler warning (`isLowEffortRationale()`) and requiring `refined && >= 8 chars` across the ledger, Step 4 banner, and `"Where I disagreed"` record.
   - Under `C0`, shows only the baseline grey summary view; under `isResearchMode` + `C2`, surfaces the inline `W1–W3` Mode Probe and peer-packet readiness gate.

5. **Post-Meeting Repair Kit, Resolution Tracker & Study Telemetry Pipeline (`/takeaway`, `TakeawayView.tsx`, `RepairKitPanel.tsx`, `src/lib/ledger.ts`, `scripts/aggregate-study-logs.mjs`):**
   - Opens with an outcome banner (`topics` / `settled` / `open` / `contested` + resolved count) above the 3-tab **`RepairKitPanel`**:
     1. **Completed Decision Ledger:** Full table with interactive per-row **Resolution Status** tracking (`needs-check` → `sent` → `resolved` + 1-line resolution note) and 1-click Notion/Markdown table copy (`formatDecisionLedgerMarkdown()`).
     2. **Minutes / Record Patch (`+` added lines):** Visual green `+` diff blocks (`buildMinutesPatch()`) appending open execution conditions under the apparent decision line without naming or blaming any attendee.
     3. **Role-Aware Follow-up Message Builder:** Generates editable 1st-person messages (`buildRoleFollowUpDraft()`, validated via `validateRepairTextSafety()`) tailored to Lead vs. Practitioner role × audience (`team-channel` | `lead-1on1` | `owner-peer`) × tone (`gentle` | `clear`) × channel (`slack` | `email` | `spoken`), excluding peer memories/names and defaulting contested rationale OFF unless explicitly checked.
   - Below the Repair Kit, preserves next-meeting opening questions & editable `When → Then` cues, `"Where I disagreed"`, collapsible behavior-level habits (`CollaboratorPortrait`), 30s check-in + later-transcript check (`/api/follow-up`), and (`isResearchMode`-only) `G1–G3` probe + `mm-study-v1` JSON export.
   - Converts batches of `mm-study-v1` logs into a **59-column** flat analysis CSV via `npm run study:csv -- <dir-or-files> [--out out.csv]`.

---

## 3. Codebase Map & Data Contracts

### Key Directories & Files

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/transcript.ts` | `parseTranscript()`, `getTurnsForMoment()`, `TRANSCRIPT_PRESETS`, `TranscriptTurn` (re-exports `detectTranscriptFormat`, `normalizeTranscript`, `TranscriptFormat`) |
| `src/lib/cadence.ts` | `detectTranscriptFormat()`, `normalizeTranscript()`, `computeCadencePhases()`, `computeCadenceBeats()`, `computeSpeakerShares()`, `CadencePhase`, `CadenceBeat`, `SpeakerShare` |
| `src/lib/rashomon.ts` | `BlindPinPacket`, `ReactionFeel`, `MediatedOverride`, `DivergenceHotspot`, `ScenarioRashomonPack`, `getHotspotCounts()`, `isHotspotSplit()`, `isHotspotRevisit()`, `computeTranscriptHash()`, `createBlindPinPacket()`, `encodePacketCode()`, `decodeBlindPinPacket()`, `createSamplePeerPackets()`, `buildMergedRashomonPack()`, `getRashomonPack()`, `computeRashomonSummary()` |
| `src/lib/ledger.ts` | `MeetingBrief`, `AttendeeProfile`, `TopicChapter`, `TopicActionOption`, `CounterfactualOption`, `ProofQuoteItem`, `ExecutionSlot`, `RoleReading`, `MinutesExecutionAudit`, `PresetCardSummary`, `DivergenceHeroSpec`, `RowRepairEvaluation`, `FollowUpClauseSpec`, `RowCollisionResult`, `DecisionLedgerRow`, `MinutesPatchOutput`, `getPresetCardSummary()`, `getPresetDemoXray()`, `getTopicExecutionSpec()`, `getSeatDefaultActionChoices()`, `getMyPlanTrack()`, `getRowProofQuotes()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `matchQuestionAnswerInChapter()`, `getRowCounterfactuals()`, `evaluateRowRepairState()`, `computeRowCollisions()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `buildRoleFollowUpDraft()`, `buildLockedSpeakerAliasMap()`, `maskLockedSpeakerNamesInText()`, `sanitizeContestedReasonForFollowUp()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()` |
| `src/lib/continuity.ts` | `TomorrowBeat`, `TomorrowStoryboard`, `LiveSlotCheck`, `LiveRedlineEvaluation`, `RealityCheckOutcome`, `DriftItemStatus`, `DecisionDriftItem`, `NextMeetingDriftReport`, `SessionContinuityRecord`, `RecurringPatternItem`, `TeamBlindSpotMap`, `buildTomorrowStoryboard()`, `evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`, `FOLLOW_UP_SERIES_PRESETS`, `getWeek2DemoPreset()`, `analyzeNextMeetingDrift()`, `getSampleTeamSeries()`, `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()` |
| `src/lib/meetingmirror.ts` | `AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`, `computeCalibrationGap()`, `createMockAnalysis()`, `extractCitationTimestamps()`, `stripCitationTokens()`, `isLowEffortRationale()`, strict JSON schemas |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v5"`, `v4`/`v3` fallback, `sessionStorage` only — never `localStorage`), `isHydrated`, `isResearchMode`, `topicActionChoices`, `setTopicActionChoice`, `rowCollisions`, `orderedRowCollisions`, `selectedCounterfactuals`, `selectCounterfactual`, `toggleCounterfactual`, `applyRecommendedFixes`, `clearAllFixes`, `customMinutesRewrites`, `setCustomMinutesRewrite`, `realityChecks`, `setRealityCheck`, `nextMeetingDrift`, `loadWeek2Demo`, `runNextMeetingDrift`, `sessionHistory`, `saveCurrentMeetingToSessionHistory`, `activePatchCount`, `inspectorSelection`, `decisionResolutions`, `followUpDraftOverrides`, `StudyTelemetryExport` |
| `src/app/api/analyze/route.ts` | `POST /api/analyze` — numbered `[turn-N]` analysis via `gpt-5.4-mini` or deterministic mock |
| `src/app/api/mediate/route.ts` | `POST /api/mediate` — speaker- and headcount-anonymized mediation + `bridgeQuestion` (`createMockMediation()`) |
| `src/app/api/refine/route.ts` | `POST /api/refine` — `refine-moment` (`confirmed` / `intent-gap` / `contested`) & `recompose-portrait` |
| `src/app/api/follow-up/route.ts` | `POST /api/follow-up` — later-transcript cue detection |
| `src/components/meetingmirror/` | `HeaderNav`, `SetupView`, `ShowcaseWindow`, `ScenarioBento`, `PredictView`, `MirrorView`, `ProofPage`, `LineStage`, `marks`, `caretAnchors`, `GapCard`, `TomorrowWorkbench`, `SummaryDocument`, `InspectorSheet`, `TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`, `MeetingScoreTimeline`, `TeamPacketPanel`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete `en` and `ko` message dictionaries (`MessageKey`, 1:1 placeholder and key parity, 0 unused keys) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key API + packet protocol + format normalization + P0 sealing + Decision Ledger + Counterfactual causal sensitivity + Verbatim Provenance + Minutes Execution Audit + Ver.17.0 Tomorrow Simulator / Live Redline / Continuity suite (`npm run verify`, S1–S20) |
| `scripts/aggregate-study-logs.mjs` | Zero-dependency CLI aggregator converting `mm-study-v1` JSON logs to a 59-column flat CSV (`npm run study:csv`) |

### Key Serialization Formats

- **`BlindPinPacket` (`version: "mm-packet-v1"`):**
  `{ version, packetId, transcriptHash, turnCount, speaker, exportedAt, predictedDissentClosed, predictedQuietSpeaker, intendedStance, intendedNote, markedTurnIds, pinFeels, peekedTranscript }`
  Encoded as base64url UTF-8 prefixed with `MM1:` (or exported verbatim as `.json`). Contains zero transcript utterances.
- **`StudyTelemetryExport` (`version: "mm-study-v1"`):**
  `{ exportedAt, version, studyCondition, participantId, lang, presetId, transcriptHash, turnCount, focusPerson, mirrorMode, mediationMode, packOrigin, mergedTeamPacketCount, prediction, calibration, rashomonSummary, reflections, contestedAuditTrail, chosenTrigger, checkIn, postProbe, withinModeProbe, telemetry }`
  Contains zero raw transcript text, zero private jot text, and zero carried bridge text (`telemetry` exports `pinJotCount` and `bridgeCarriedCount` counts only).

---

## 4. Non-Negotiable Design & Technical Invariants

Preserving these rules prevents regressions across research assumptions, SSR builds, and UI polish:

1. **The Red Pen ("Proof on a Blue Desk") Visual System:**
   - Flat pale process-blue desk (`#B5D5DF`) with whisper-subtle fixed paper grain overlay, `0px` square-cornered white paper sheets (`#FFFFFF`) with tight dark-teal paper shadow, pale-blue spoken evidence (`#E4F0F4` + `#17556C`), dark petrol outgoing message slab (`#0F3B4C`), near-black print ink (`#15181B`), singular vermilion pen accent (`#D3221A` for graphics/24px+ display/primary action, `#A8170F` `--pen-text` for red copy `< 24px`), **caret-line red square logo** (`src/app/icon.svg` and `BrandMark` in `icons.tsx`), `@layer tokens, base, components` CSS (`src/app/globals.css` + `src/app/styles/*.css`), `Hanken Grotesk` + `Gothic A1` + `Nanum Pen Script` (short marks `>= 23px`) + digits-only `Spline Sans Mono` (never Hangul), and inline manuscript cells (`marks.tsx`, `caretAnchors.ts`).
   - **Zero serif fonts**, **zero neon glows/gradients**, **zero rounded SaaS card soup**, **zero emojis** in UI/code, **zero red/cells on `/predict` and `C0`**, and single-row `56px` `HeaderNav` at `1440px` across all EN/KO views.
2. **Behavior-Level Feedback & Hidden Theory Labels (FIT):**
   - Never output personality scores, traits, or fixed labels in user-facing text. Anchor claims in `turnIds` and verbatim quotes.
   - Keep IPA and TKI tags strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
3. **Pure Blind Masking Integrity:**
   - Keep verbatim dialogue, structural cutoff indicators (`+2s`), and `isMinimalResponse`-based column width differences hidden on `/predict` while `pureBlindMode === true`. Under `C1`/`C2`, keep Setup gated behind the Participant Blind Entry Shield until facilitator unlock. Never disable `peekedTranscript` tracking.
4. **Speaker- & Headcount-Anonymized Mediation:**
   - `mediatedSummary`, `bridgeQuestion`, and default titles/illusions from `buildMergedRashomonPack` and `POST /api/mediate` must never expose individual speaker names, identifying pointers, or exact participant headcounts/ratios. In `mediated` mode, `MeetingScoreTimeline` must omit all `[data-mm="lane-reaction"]` DOM nodes, privateRead tooltips, and per-speaker reaction colors, and switching to `raw` requires session-once explicit consent (`rawRevealConsented`).
5. **Anti-Collusion Audit Preservation:**
   - Do not weaken the `>= 8` char requirement for `contested` stances or remove `"Disputed & Set Aside"` audit items from Step 4.
6. **Next.js 16 Static Prerender Safety:**
   - Never call `useSearchParams()` inside root layout or `MeetingMirrorProvider` without a `<Suspense>` boundary; read `window.location.search` inside client `useEffect` (already implemented cleanly).
   - Never initialize `setState` inconsistently across SSR/hydration; respect ESLint React 19 hook rules (`react-hooks/set-state-in-effect`).
7. **UTF-8 Safe `MM1:` Share Codes:**
   - Always use `TextEncoder` → byte loop → `btoa` → base64url (never call raw `btoa(json)` directly because Korean text throws `InvalidCharacterError`).
8. **Episode Clustering Tolerance:**
   - In `buildMergedRashomonPack`, keep timestamp-aware clustering (`turnGap <= 2 && secDiff <= 120`) so discussions minutes apart never merge into a single artificial hotspot, and keep 0-pin fallback intact.
9. **Session Storage & Strict OpenAI Schemas:**
   - Keep sensitive state strictly in `sessionStorage` (`meetingmirror:v5`), never `localStorage`.
   - Keep TypeScript domain types strictly aligned with `strict: true`, `additionalProperties: false` schemas in `src/lib/meetingmirror.ts`, `src/app/api/refine/route.ts`, and `src/app/api/mediate/route.ts`.
   - Maintain complete `en` and `ko` parity in `src/i18n/messages.ts`, presets, and API mock/prompt branches.
   - Use strictly fictional, neutral speaker names in scenarios, mocks, and tests.

---

## 5. Verification & Release Workflow

Run all checks after edits (note: in Windows PowerShell 5.1, chain with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` instead of `&&`):

```bash
npm run lint      # ESLint (React 19 + Next.js rules; excludes archive/)
npm run build     # Production build + TypeScript strict check (16 routes)
npm run verify    # Starts production Next server with OPENAI_API_KEY="" and runs S1–S20
npm run study:csv # Converts exported mm-study-v1 JSON logs to flat analysis CSV
```

Always check `git status` and ensure no `.env*`, `.omc/`, temporary scratch files, local paths, or unpublished private notes are staged before committing layer-by-layer and pushing to `origin/main`.

---

## 6. Prioritized Engineering Backlog

1. **Live OpenAI Calibration Run (`OPENAI_API_KEY` set):** Validate `/api/analyze` and `/api/mediate` `strict: true` structured outputs across multi-participant Korean & English transcripts, especially tuning prompt adherence so `gpt-5.4-mini` never leaks speaker names in mediation prose before `sanitizeSpeakerNames` catches them.
2. **Mobile & Tablet Audit (`375px` / `768px`):** Verify `MeetingScoreTimeline` sticky rail scrolling, `TeamPacketPanel` grid stacking, and single-line overflow handling on narrow viewports.
3. **Ephemeral Packet Collection Relay (Optional):** Add optional one-time room link / QR handoff for collecting 3–4 teammates' `MM1:` codes in a single browser session without persisting raw transcripts to a database.
4. **Automated Playwright Browser Suite:** Formalize the headless Chromium walkthrough (`Setup → Predict → Mirror → Team Merge → Takeaway`, `?condition=C0|C1|C2`, mediated DOM sealing, and `HeaderNav` 56px single-row checks) as a runnable CI check.
