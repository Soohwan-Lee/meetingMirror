# CLAUDE.md

This file provides guidance to Claude Code (`claude.ai/code`) and other AI coding agents working in this repository. Canonical shared agent rules live in [AGENTS.md](AGENTS.md), and the full engineering handoff lives in [docs/HANDOFF.md](docs/HANDOFF.md).

## Obsidian Vault Location

- The Obsidian vault lives at `<Desktop>/soohwan` on both Windows (`C:\Users\USER\Desktop\soohwan`) and macOS (`~/Desktop/soohwan`) — OS path syntax differs, relative vault location is identical.
- MeetingMirror research notes live at `<Desktop>/soohwan/10 Project/13 RESEARCH-PRIVATE/13.0 Future Preparing Research/2028 IUI - Meeting Mirror` (private unpublished work; never leak vault details or local absolute paths into public repo docs, code, or commits).
- Private research handoff note: `<ObsidianVault>/MM00 - AI Handoff & Status (261217).md`.

## Commands

```bash
npm run dev      # start dev server (Turbopack) at http://localhost:3000
npm run lint     # ESLint (ignores archive/)
npm run build    # production build + strict TypeScript check
npm run verify   # zero-key 21-scenario check against .next production build (requires build first)
```

On Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` rather than `&&`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it, every route and scenario runs deterministically using local mock & Rashomon engines — no API key is required for local development or verification.

## Architecture (Dot Signal & Pre-Execution Stress-Test · Ver.20.0)

MeetingMirror is a **pre-execution decision stress-test workspace** (*"20 things said. 3 written down."* / *"스무 마디 했는데, 세 줄만 남았어요."*) built on Next.js App Router, `sessionStorage` (`meetingmirror:v6`), and deterministic zero-key / OpenAI APIs:

- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Deterministic multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- **`src/lib/ledger.ts`** — Lossy Consensus Dot Map (`buildTurnDotMap()`), 4-stance Conditional Execution Probe (`getTopicConditionalProbe()`), compatibility engine (`evaluateExecutionCompatibility()`), strict 3-state verification (`buildRowVerificationState()`), execution-slot audit, verbatim quote provenance, counterfactual repair, and clause-linked dispatch (`getPresetCardSummary()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `getRowProofQuotes()`, `computeRowCollisions()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- **`src/lib/continuity.ts`** — Tomorrow Morning Simulator & backward→forward `TomorrowTrack` (`buildTomorrowStoryboard()`), Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`), built-in Week-2 follow-up presets (`FOLLOW_UP_SERIES_PRESETS`), deterministic Decision Drift Diff (`analyzeNextMeetingDrift()`), and behavior-level Team Recurring Blind-Spot Map (`buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `computeRecheckSignature()`, `computeRowRecheckSignature()`, `createBlindPinPacket()`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `createSamplePeerPackets()`, timestamp-aware `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`strict: true`, `additionalProperties: false`), and perspective-aware `createMockAnalysis()`.
- **`src/app/api/*`** (`analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks (preserving `en`/`ko` and stripping speaker names & headcounts in `/api/mediate`).
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing `startDirectAudit()`, `topicActionChoices`, `selectedCounterfactuals`, `applyRecommendedFixes()`, `clearAllFixes()`, `customMinutesRewrites`, `conditionalProbes`, `recheckProbes`, `recheckPackets`, `validRecheckPackets`, `importRecheckPacketCode()`, `exportRecheckPacketCode()`, `samplePeerProbesActive`, derived `dotMap`, `rowCompatibilities`, `rowVerificationStates`, `realityChecks`, reactive `nextMeetingDrift`, session-only `sessionHistory`, pure-blind masking, `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted `mm-study-v1` telemetry export (`executionVerification`), and `sessionStorage` persistence (`meetingmirror:v6`; never `localStorage`).
- **Routes & Views (`src/components/meetingmirror/` — "Dot Signal" on Cool Aluminium Plate `#E4E6E5`):**
  - `HeaderNav` — `56px` single-row header with 5-dot dropped-signal logo (`src/app/icon.svg`) + descriptor (`회의록 실행 검증` / `Decision execution check`), 3-step general header (`1 Notes` · `2 Check` · `3 Send`) outside study mode and `/predict`; full 4-step header + blind-recall locks under `?mode=research` / `C1`/`C2` and `/predict`.
  - `/` (`SetupView`, `ShowcaseWindow`, `ScenarioBento`, `demoModel.ts`) — Heavy grotesque headline (*"20 things said. 3 written down."*), live 20-turn dot strip with 5 dropped red dots over bitmap-indexed lines (`01`..`03`), interactive backward→forward `TomorrowTrack` toggle, 4-meeting scenario list with mini dot strips, and ruled-paper custom `.txt/.vtt/.srt` input.
  - `/predict` (`PredictView`) — Zero signal red / zero dot map (`data-ink="plain"`) in all modes; optional 30-second read check in general mode and mandatory Pure Blind Recall under `?mode=research` `C1`/`C2` (skipped in `C0`).
  - `/mirror` (`MirrorView`, `DotMap`, `LineStage`, `TomorrowTrack`, `ExecutionProbe`, `TomorrowWorkbench`, `GapCard`, `MeetingScoreTimeline`, `InspectorSheet`) — Edge-to-edge 2-column workspace fitting `1440×900` without vertical scroll in general mode (`DotMap` left + single-decision `LineStage` right with `TomorrowTrack`, condition switches, live rewrite checks, and 4-stance `ExecutionProbe` + 3-stage `StageMeter` & per-row signed `MM1:` recheck swap); research mode preserves `DivergenceHero`, `roomConsensusIllusion`, expanded timeline, `GapCard` list (with `<ExecutionProbe>` sans sample simulation, anonymized `mediatedSummary`, and inline `C2` `W1–W3` locked to `targetHotspotId`), `C0` plain baseline, and `C2` gate.
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Crisp spec-sheet notes (`●` confirmed / `◉` waiting / dropped dots, zero strike-through) beside matte carbon `#1B1C1E` message slab (face-saving `neutralMirrorFrame` default ON, white `Copy message` button — zero red buttons — and guarded `Copy recheck code`) + 3-tab `ContinuityPanel` + single collapsed reflection fold + `isResearchMode`-only `mm-study-v1` JSON export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- **Anti-self-grading:** Strictly separate `open` → `model-aligned` (hypothetical) → `recheck-verified` (real observed compatible team recheck matching per-row `rowRecheckSignatures` + `modelAligned`, or explicit `resolved`).
- Behavior-level feedback only (FIT); signal red marks **dropped remarks & backward links**, never people; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `isResearchMode`-only `InteractionDynamicsPanel`.
- **Dot Signal** visual system (`#E4E6E5` aluminium plate, `#FBFBFA` working sheet, `#17181A` carbon ink, `#1B1C1E` matte carbon slab, `#E02819` signal red / `#B81D10` small red text, **ZERO red buttons**, `Hanken Grotesk` + `Gothic A1` + Toss `~해요` 체 KO copy + ASCII-index-only `Silkscreen` + timestamp-only `Spline Sans Mono`, 5-dot dropped-signal `icon.svg`, `@layer tokens, base, components`, single-row `56px` header at `1440px`); no serif fonts, no Hangul in mono/bitmap, no red or dots on `/predict` or `C0`, no gradients/glows, no UI emojis, no `useSearchParams()` without `<Suspense>`, and strictly fictional neutral speaker names.
- Keep `mediatedSummary`, `bridgeQuestion`, and protected recheck notices speaker- & headcount-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
