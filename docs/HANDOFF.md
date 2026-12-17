# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.12.0` (**Asymmetric Rashomon Mirror**) + `Ver.12.1` (**Multi-Party Packet Merge & Study Instrumentation**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.12.0` Asymmetric Rashomon Mirror (*"Same Transcript, Different Meetings"*) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) |
| **Zero-Key Mode** | Runs 100% end-to-end when `OPENAI_API_KEY` is omitted via deterministic local engines |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research` / `?condition=C0\|C1\|C2&pid=...` (`isResearchMode`) |
| **Language Parity** | Full bilingual support (`en` / `ko`, persisted in `localStorage` under `meetingmirror:lang` only) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Multi-Format Transcript Parser & Cadence Engine (`src/lib/transcript.ts`, `src/lib/cadence.ts`):**
   - Auto-detects `standard`, `zoom-vtt`, `teams-vtt` (`<v Speaker>text</v>`), `srt`, and `clova` (`Speaker MM:SS\nline`) formats via `detectTranscriptFormat()`. Standard transcripts run the untouched baseline parser path for 100% hash stability; external formats normalize deterministically via `normalizeTranscript()` without overwriting the raw editor textarea.
   - Extracts `turn-1..N`, timestamps, inter-turn gaps (`gapFromPrevSec`), `isCutoffCandidate` (trailing ellipsis/dash + speaker switch + gap `<= 5s`), and `isMinimalResponse` (`<= 24` chars & `<= 5` words matching concessive replies).
   - Computes non-lexical structural cadence (`computeCadencePhases()` with neutral `P01..P05` spans, `computeCadenceBeats()`, `computeSpeakerShares()`).
   - Ships four bilingual presets (`TRANSCRIPT_PRESETS`): `pilot-direction` (4P), `design-critique` (3P), `advisor-scope` (3P hierarchy), and `incident-retro` (4P blame loop).

2. **One-Click Example Entry, Plain-Language Pure Blind Recall & Research Mode Separation (`/`, `/predict`, `SetupView.tsx`, `PredictView.tsx`, `MeetingScoreTimeline.tsx`):**
   - General entry (`/`) opens into a plain-language hero, 3-step overview, and default **Example Meetings** tab where every preset card launches in one click (`startExample(presetId, focus?)`, pre-selecting the recommended speaker and `"rashomon"` mode) alongside a **"Use my transcript"** tab (`/?start=mine`) and a session-resume banner (`hasResumableSession`, `resumeRoute`).
   - Research UI (Condition selector, Participant Blind Entry Shield under `C1`/`C2` until `!facilitatorUnlocked`, `W1–W3` / `G1–G3` Likert probes, `mm-study-v1` telemetry export) is isolated behind `?mode=research` or `?condition=C0|C1|C2` (`isResearchMode`) so everyday users never encounter study chrome.
   - On `/predict`, masks verbatim transcript lines, structural `+2s` cutoff tags, and minimal-response column widths by default (`pureBlindMode === true`, sizing columns strictly by `charCount`), rendering proportional acoustic rhythm blocks with quick-select popovers, keyboard scrubbing, session-once inline Peek confirmation, and device-local private notes (`pinJots`, never exported in `MM1:` codes or study logs).
   - Tracks optional peeking via `prediction.peekedTranscript` and `telemetry.peekedTranscriptCount`, plus `firstPinAt` and `blindRecallCompletedAt` timing markers.
   - Exports transcript-free `BlindPinPacket`s (`mm-packet-v1`) as `MM1:` share codes or `.json` files (hidden for solo/example runs), with batch multi-line `MM1:` import in `TeamPacketPanel`.

3. **Multi-Party Divergence Merge & Strict Small-Team Protective Mediation (`src/lib/rashomon.ts`, `TeamPacketPanel.tsx`, `/api/mediate`):**
   - Computes deterministic 8-char FNV-1a `transcriptHash` (`computeTranscriptHash`) over turn metadata (`id|speaker|timestamp|charCount`) with zero transcript leakage.
   - Preserves unmarked-pin fidelity (`ReactionFeel = PinFeel | "unmarked"`, `explicit: false`) so non-responses in Pure Blind Recall are never misclassified as `aligned`, and tracks `ScenarioRashomonPack.origin` (`preset` | `real-merged` | `simulated-merged` | `fallback`).
   - Enforces strict small-team sealing when `mediationMode === "mediated"`: zero individual speaker names, zero exact headcounts or participant ratios in `buildMergedRashomonPack` and `POST /api/mediate`, zero `[data-mm="lane-reaction"]` DOM nodes/tooltips/per-speaker colors on `MeetingScoreTimeline`, neutral Prism Capsules (`Revisit point` / `Shared anchor`), hidden `constrainedVoice.speaker` under `HIDDEN DISSENT`, hidden per-peer pin counts in `TeamPacketPanel`, and a session-once inline Raw Reveal Consent Gate (`rawRevealConsented`) before switching to `Raw Perspectives`.

4. **Plain-Language Comparison Workbench, Chat-Style Transcript & Expandable Flow Score (`/mirror`, `MirrorView.tsx`):**
   - Uses a focused single-column flow (`max-w-[880px]`): moment selector chips, a compact position strip with an expandable **`View full conversation flow` / `[전체 대화 흐름 크게 보기]`** toggle revealing the streamlined `MeetingScoreTimeline` (respecting `mediationMode` sealing), the Split-Bubble Comparison Card (`What was said` vs `How it felt` with name-hiding consent toggle and `Carry question` to Step 4), a **chat-style actual conversation view** (with `"Cite as evidence"` buttons during disagreement), and the 3-option reflection card.
   - **Anti-Collusion Guard:** Supports `[MM:SS]` turn citation chips; hard-blocks `contested` submissions with `< 8` substantive characters (excluding citation tokens, incrementing `telemetry.contestedAttemptsBlocked`) while surfacing a non-blocking amber filler warning (`isLowEffortRationale()`) and preserving disputed items under `"Where I disagreed"` / `"내가 다르게 본 부분"`.
   - Under `isResearchMode` + `C2`, surfaces the inline `W1–W3` Mode Probe and peer-packet readiness gate.

5. **Carry Forward, Pocket Agenda & Study Telemetry Pipeline (`/takeaway`, `TakeawayView.tsx`, `MeetingMirrorProvider.tsx`, `scripts/aggregate-study-logs.mjs`):**
   - Opens with a collapsible `Calibration Journey Strip` above the Action Blueprint and sticky `Next-Meeting Pocket Agenda Card` (Markdown / Slack mrkdwn copy with anonymous carried `Bridge Question`s + `When → Then` cue by default; opt-in contested titles/reasons default OFF and reset after copy).
   - Recomposes `CollaboratorPortrait` (`recompose-portrait`), preserves `"Disputed & Set Aside"` audit items with `[MM:SS]` citation chips, captures a 30s post-meeting check-in plus `G1–G3` Post-Session General Probe (visible in study conditions, collapsible in free mode), and optionally verifies follow-up transcripts (`/api/follow-up`).
   - Exports `mm-study-v1` JSON logs (`sessionId`, `teamId`, counts-only for `pinJotCount` and `bridgeCarriedCount`; zero raw transcript, jot text, or carried bridge prose leaked) and converts batches of logs into a 52-column flat analysis CSV via `npm run study:csv -- <dir-or-files> [--out out.csv]`.

---

## 3. Codebase Map & Data Contracts

### Key Directories & Files

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/transcript.ts` | `parseTranscript()`, `getTurnsForMoment()`, `TRANSCRIPT_PRESETS`, `TranscriptTurn` (re-exports `detectTranscriptFormat`, `normalizeTranscript`, `TranscriptFormat`) |
| `src/lib/cadence.ts` | `detectTranscriptFormat()`, `normalizeTranscript()`, `computeCadencePhases()`, `computeCadenceBeats()`, `computeSpeakerShares()`, `CadencePhase`, `CadenceBeat`, `SpeakerShare` |
| `src/lib/rashomon.ts` | `BlindPinPacket`, `ReactionFeel`, `MediatedOverride`, `DivergenceHotspot`, `ScenarioRashomonPack`, `getHotspotCounts()`, `isHotspotSplit()`, `isHotspotRevisit()`, `computeTranscriptHash()`, `createBlindPinPacket()`, `encodePacketCode()`, `decodeBlindPinPacket()`, `createSamplePeerPackets()`, `buildMergedRashomonPack()`, `getRashomonPack()`, `computeRashomonSummary()` |
| `src/lib/meetingmirror.ts` | `AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`, `computeCalibrationGap()`, `createMockAnalysis()`, `extractCitationTimestamps()`, `stripCitationTokens()`, `isLowEffortRationale()`, strict JSON schemas |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v3"`), `isHydrated`, `isResearchMode`, `hasResumableSession`, `resumeRoute`, `startExample`, `UiFlags` (`coachTimelineSeen`, `coachCompareSeen`, `keyHelpSeen`), `StudyCondition`, `StudyTelemetry`, `StudyTelemetryExport`, `PostProbeState`, `WithinModeProbeState`, `CarriedBridge`, `pinJots`, `rawRevealConsented`, `facilitatorUnlocked`, `teamPacketsSimulated`, `importTeamPacket`, `loadDemoTeamPackets`, `refreshMediation`, `recordContestedBlocked`, `recordBlindRecallCompleted`, `recordKeyboardScrubUsed`, `buildStudyTelemetryExport` |
| `src/app/api/analyze/route.ts` | `POST /api/analyze` — numbered `[turn-N]` analysis via `gpt-5.4-mini` or deterministic mock |
| `src/app/api/mediate/route.ts` | `POST /api/mediate` — speaker- and headcount-anonymized mediation + `bridgeQuestion` (`createMockMediation()`) |
| `src/app/api/refine/route.ts` | `POST /api/refine` — `refine-moment` (`confirmed` / `intent-gap` / `contested`) & `recompose-portrait` |
| `src/app/api/follow-up/route.ts` | `POST /api/follow-up` — later-transcript cue detection |
| `src/components/meetingmirror/` | `HeaderNav`, `SetupView`, `PredictView`, `MirrorView`, `TakeawayView`, `MeetingScoreTimeline`, `TeamPacketPanel`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete `en` and `ko` message dictionaries (`MessageKey`) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key API + packet protocol + format normalization + P0 sealing + CSV aggregator verification (`npm run verify`, S1–S15) |
| `scripts/aggregate-study-logs.mjs` | Zero-dependency CLI aggregator converting `mm-study-v1` JSON logs to a 52-column flat CSV (`npm run study:csv`) |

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

1. **Obsidian Studio Visual System & Split-Bubble Mark:**
   - Canvas `#0A0B0D`, recessed `#0E1015`, elevated panels `#12151C`, `1px` hairline borders, **Split-Bubble** vector mark (`src/app/icon.svg` and `BrandMark` in `icons.tsx` — two offset speech-bubble halves in `#F4F5F7` + `#F97316`), `Space Grotesk` + `Geist` + `IBM Plex Sans KR` + `Geist Mono`, and plain everyday Korean (해요체) / English copy.
   - **Zero serif fonts** (`Newsreader` was deliberately retired), **zero emojis** in UI/code, single-row `HeaderNav` at `1440px` across all EN/KO views.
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
   - Keep sensitive state strictly in `sessionStorage` (`meetingmirror:v3`), never `localStorage`.
   - Keep TypeScript domain types strictly aligned with `strict: true`, `additionalProperties: false` schemas in `src/lib/meetingmirror.ts`, `src/app/api/refine/route.ts`, and `src/app/api/mediate/route.ts`.
   - Maintain complete `en` and `ko` parity in `src/i18n/messages.ts`, presets, and API mock/prompt branches.
   - Use strictly fictional, neutral speaker names in scenarios, mocks, and tests.

---

## 5. Verification & Release Workflow

Run all checks after edits (note: in Windows PowerShell 5.1, chain with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` instead of `&&`):

```bash
npm run lint      # ESLint (React 19 + Next.js rules; excludes archive/)
npm run build     # Production build + TypeScript strict check (16 routes)
npm run verify    # Starts production Next server with OPENAI_API_KEY="" and runs S1–S15
npm run study:csv # Converts exported mm-study-v1 JSON logs to flat analysis CSV
```

Always check `git status` and ensure no `.env*`, `.omc/`, temporary scratch files, local paths, or unpublished private notes are staged before committing layer-by-layer and pushing to `origin/main`.

---

## 6. Prioritized Engineering Backlog

1. **Live OpenAI Calibration Run (`OPENAI_API_KEY` set):** Validate `/api/analyze` and `/api/mediate` `strict: true` structured outputs across multi-participant Korean & English transcripts, especially tuning prompt adherence so `gpt-5.4-mini` never leaks speaker names in mediation prose before `sanitizeSpeakerNames` catches them.
2. **Mobile & Tablet Audit (`375px` / `768px`):** Verify `MeetingScoreTimeline` sticky rail scrolling, `TeamPacketPanel` grid stacking, and single-line overflow handling on narrow viewports.
3. **Ephemeral Packet Collection Relay (Optional):** Add optional one-time room link / QR handoff for collecting 3–4 teammates' `MM1:` codes in a single browser session without persisting raw transcripts to a database.
4. **Automated Playwright Browser Suite:** Formalize the headless Chromium walkthrough (`Setup → Predict → Mirror → Team Merge → Takeaway`, `?condition=C0|C1|C2`, mediated DOM sealing, and `HeaderNav` 56px single-row checks) as a runnable CI check.
