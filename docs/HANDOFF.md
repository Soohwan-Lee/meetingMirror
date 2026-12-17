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
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v3`), plus optional URL study params `?condition=C0\|C1\|C2&pid=...` |
| **Language Parity** | Full bilingual support (`en` / `ko`, persisted in `localStorage` under `meetingmirror:lang` only) |

---

## 2. Implemented Capability Inventory

1. **Deterministic Transcript Parser (`src/lib/transcript.ts`):**
   - Parses `[MM:SS] Speaker: text`, `[HH:MM:SS] Speaker: text`, `MM:SS Speaker: text`, and `Speaker: text` with multi-line continuation support.
   - Extracts `turn-1..N`, timestamps, inter-turn gaps (`gapFromPrevSec`), `isCutoffCandidate` (trailing ellipsis/dash + speaker switch + gap `<= 5s`), and `isMinimalResponse` (`<= 24` chars & `<= 5` words matching concessive replies).
   - Ships four bilingual presets (`TRANSCRIPT_PRESETS`): `pilot-direction` (4P), `design-critique` (3P), `advisor-scope` (3P hierarchy), and `incident-retro` (4P blame loop).

2. **Pure Blind Recall (`/predict`, `PredictView.tsx` + `MeetingScoreTimeline.tsx`):**
   - Masks verbatim transcript lines and structural `+2s` cutoff tags by default (`pureBlindMode === true`), rendering proportional acoustic rhythm blocks instead.
   - Captures Q1 (`predictedDissentClosed`), Q2 (`predictedQuietSpeaker`), Q3 (`intendedStance` / `intendedNote`), and beat-level `PinFeel` tags (`aligned` | `unresolved` | `cutoff`).
   - Tracks optional peeking via `prediction.peekedTranscript` and `telemetry.peekedTranscriptCount`.
   - Exports transcript-free `BlindPinPacket`s (`mm-packet-v1`) as `MM1:` share codes or `.json` files.

3. **Multi-Party Divergence Merge & Protective Mediation (`src/lib/rashomon.ts`, `TeamPacketPanel.tsx`, `/api/mediate`):**
   - Computes deterministic 8-char FNV-1a `transcriptHash` (`computeTranscriptHash`) over turn metadata (`id|speaker|timestamp|charCount`) with zero transcript leakage.
   - Decodes UTF-8-safe `MM1:` codes (`encodePacketCode` / `decodeBlindPinPacket`), merges 2–4 teammate packets + self recall (`buildMergedRashomonPack`), groups pins by turn distance (`<= 2`) AND timestamp gap (`<= 120s`), and generates simulated peer packets (`createSamplePeerPackets`).
   - Calls `POST /api/mediate` to synthesize identity-protected `roomConsensusIllusion`, `mediatedSummary`, and a next-meeting `bridgeQuestion` (sanitizing all speaker names from output), toggled cleanly against `Raw Perspectives` in `MirrorView`.

4. **Calibration Mirror & Anti-Collusion Workbench (`/mirror`, `MirrorView.tsx`):**
   - Displays 4-column telemetry strip, collapsible 1-line trade-off banner, musical-score multi-speaker timeline (`MeetingScoreTimeline`) with vertical luminous Divergence Rays, and 60/40 verbatim workbench.
   - **Anti-Collusion Guard:** Selecting `Dispute Reading` (`stance === "contested"`) requires `>= 8` characters of grounded counter-rationale before `Confirm Calibration` submits to `/api/refine`; premature clicks increment `telemetry.contestedAttemptsBlocked` and focus the counter-rationale textarea.

5. **Carry Forward, Study Conditions & Telemetry (`/takeaway`, `TakeawayView.tsx`, `MeetingMirrorProvider.tsx`):**
   - Recomposes `CollaboratorPortrait` (`recompose-portrait`), preserves contested items in a `"Disputed & Set Aside"` audit trail, edits `When → Then say` Implementation Intentions, captures a 30s post-meeting check-in, and optionally verifies follow-up transcripts (`/api/follow-up`).
   - Supports `?condition=C0|C1|C2&pid=P01` study instrumentation (`C0` renders a Single AI Summary Baseline directly on `/mirror` and omits `/predict`, Rays, and Anti-Collusion; `C1` enforces `Solo Recall` + Pure Blind; `C2` enforces `Multi-Party Rashomon` + Pure Blind + Mediated default) and downloads `mm-study-v1` JSON logs (without raw transcript text).

---

## 3. Codebase Map & Data Contracts

### Key Directories & Files

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/transcript.ts` | `parseTranscript()`, `getTurnsForMoment()`, `TRANSCRIPT_PRESETS`, `TranscriptTurn` |
| `src/lib/rashomon.ts` | `BlindPinPacket`, `MediatedOverride`, `DivergenceHotspot`, `ScenarioRashomonPack`, `computeTranscriptHash()`, `createBlindPinPacket()`, `encodePacketCode()`, `decodeBlindPinPacket()`, `createSamplePeerPackets()`, `buildMergedRashomonPack()`, `getRashomonPack()`, `computeRashomonSummary()` |
| `src/lib/meetingmirror.ts` | `AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`, `computeCalibrationGap()`, `createMockAnalysis()`, strict JSON schemas |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v3"`), `StudyCondition`, `StudyTelemetry`, `StudyTelemetryExport`, `importTeamPacket`, `loadDemoTeamPackets`, `refreshMediation`, `recordContestedBlocked`, `buildStudyTelemetryExport` |
| `src/app/api/analyze/route.ts` | `POST /api/analyze` — numbered `[turn-N]` analysis via `gpt-5.4-mini` or deterministic mock |
| `src/app/api/mediate/route.ts` | `POST /api/mediate` — speaker-anonymized mediation + `bridgeQuestion` (`createMockMediation()`) |
| `src/app/api/refine/route.ts` | `POST /api/refine` — `refine-moment` (`confirmed` / `intent-gap` / `contested`) & `recompose-portrait` |
| `src/app/api/follow-up/route.ts` | `POST /api/follow-up` — later-transcript cue detection |
| `src/components/meetingmirror/` | `HeaderNav`, `SetupView`, `PredictView`, `MirrorView`, `TakeawayView`, `MeetingScoreTimeline`, `TeamPacketPanel`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete `en` and `ko` message dictionaries (`MessageKey`) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key API + packet protocol + mediation verification (`npm run verify`) |

### Key Serialization Formats

- **`BlindPinPacket` (`version: "mm-packet-v1"`):**
  `{ version, packetId, transcriptHash, turnCount, speaker, exportedAt, predictedDissentClosed, predictedQuietSpeaker, intendedStance, intendedNote, markedTurnIds, pinFeels, peekedTranscript }`
  Encoded as base64url UTF-8 prefixed with `MM1:` (or exported verbatim as `.json`). Contains zero transcript utterances.
- **`StudyTelemetryExport` (`version: "mm-study-v1"`):**
  `{ exportedAt, version, studyCondition, participantId, lang, presetId, transcriptHash, turnCount, focusPerson, mirrorMode, mediationMode, mergedTeamPacketCount, prediction, calibration, rashomonSummary, reflections, contestedAuditTrail, chosenTrigger, checkIn, telemetry }`
  Contains zero raw transcript text.

---

## 4. Non-Negotiable Design & Technical Invariants

Preserving these rules prevents regressions across research assumptions, SSR builds, and UI polish:

1. **Obsidian Studio Visual System:**
   - Canvas `#0A0B0D`, recessed `#0E1015`, elevated panels `#11141B`, `1px` `rgba(255,255,255,0.08)` hairlines, Two-Tone Split-Prism `BrandMark` (`#F4F5F7` + `#F97316`), `Space Grotesk` + `Geist` + `IBM Plex Sans KR` + `Geist Mono`.
   - **Zero serif fonts** (`Newsreader` was deliberately retired), **zero emojis** in UI/code, single-row `HeaderNav` at `1440px` across all EN/KO views.
2. **Behavior-Level Feedback & Hidden Theory Labels (FIT):**
   - Never output personality scores, traits, or fixed labels in user-facing text. Anchor claims in `turnIds` and verbatim quotes.
   - Keep IPA and TKI tags strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
3. **Pure Blind Masking Integrity:**
   - Keep verbatim dialogue and structural cutoff indicators (`+2s`) hidden on `/predict` while `pureBlindMode === true`. Never disable `peekedTranscript` tracking.
4. **Speaker-Anonymized Mediation:**
   - `mediatedSummary` and `bridgeQuestion` from `buildMergedRashomonPack` and `POST /api/mediate` must never expose individual speaker names or identifying pointers (enforced via `sanitizeSpeakerNames` in both server API and client merge).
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
npm run lint    # ESLint (React 19 + Next.js rules; excludes archive/)
npm run build   # Production build + TypeScript strict check (16 routes)
npm run verify  # Starts production Next server with OPENAI_API_KEY="" and runs S1–S13
```

Always check `git status` and ensure no `.env*`, `.omc/`, temporary scratch files, local paths, or unpublished private notes are staged before committing layer-by-layer and pushing to `origin/main`.

---

## 6. Prioritized Engineering Backlog

1. **Live OpenAI Calibration Run (`OPENAI_API_KEY` set):** Validate `/api/analyze` and `/api/mediate` `strict: true` structured outputs across multi-participant Korean & English transcripts, especially tuning prompt adherence so `gpt-5.4-mini` never leaks speaker names in mediation prose before `sanitizeSpeakerNames` catches them.
2. **Mobile & Tablet Audit (`375px` / `768px`):** Verify `MeetingScoreTimeline` sticky rail scrolling, `TeamPacketPanel` grid stacking, and single-line overflow handling on narrow viewports.
3. **Ephemeral Packet Collection Relay (Optional):** Add optional one-time room link / QR handoff for collecting 3–4 teammates' `MM1:` codes in a single browser session without persisting raw transcripts to a database.
4. **Study Telemetry Aggregator Script (`scripts/`):** Add a lightweight CLI helper that converts batches of exported `mm-study-v1` `.json` files into a flat summary CSV (`condition`, `pid`, `dissentDelta`, `alignedHotspots`, `peekedTranscriptCount`, `mediationToggleCount`, `contestedAttemptsBlocked`, `checkInOutcome`).
5. **Automated Playwright Browser Suite:** Formalize the headless Chromium walkthrough (`Setup → Predict → Mirror → Team Merge → Takeaway` and `?condition=C0|C1|C2`) as a runnable CI check.
