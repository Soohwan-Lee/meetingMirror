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
npm run verify   # zero-key 20-scenario check against .next production build (requires build first)
```

On Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` rather than `&&`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it, every route and scenario runs deterministically using local mock & Rashomon engines — no API key is required for local development or verification.

## Architecture (The Red Pen · Ver.19.0)

MeetingMirror is a **meeting-notes proofreader** (*"Your meeting notes are missing a line."* / *"회의록에 한 줄이 빠졌어요."*) built on Next.js App Router, `sessionStorage` (`meetingmirror:v5`), and deterministic zero-key / OpenAI APIs:

- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Deterministic multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- **`src/lib/ledger.ts`** — Execution-slot audit, utterance-grounded role readings, verbatim quote provenance, multi-patch counterfactual repair, and clause-linked dispatch (`getPresetCardSummary()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `getRowProofQuotes()`, `matchQuestionAnswerInChapter()`, `computeRowCollisions()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- **`src/lib/continuity.ts`** — Tomorrow Morning Simulator (`buildTomorrowStoryboard()`), Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`), built-in Week-2 follow-up presets (`FOLLOW_UP_SERIES_PRESETS`), deterministic Decision Drift Diff (`analyzeNextMeetingDrift()`), and behavior-level Team Recurring Blind-Spot Map (`buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team merge protocol (`computeTranscriptHash()`, `createBlindPinPacket()`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `createSamplePeerPackets()`, timestamp-aware `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`strict: true`, `additionalProperties: false`), and perspective-aware `createMockAnalysis()`.
- **`src/app/api/*`** (`analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks (preserving `en`/`ko` and stripping speaker names in `/api/mediate`).
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing `startDirectAudit()`, per-topic `topicActionChoices`, `selectedCounterfactuals`, `applyRecommendedFixes()`, `clearAllFixes()`, `customMinutesRewrites`, `realityChecks`, reactive `nextMeetingDrift`, session-only `sessionHistory`, pure-blind masking (`pureBlindMode`, `peekedTranscript`), `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted `mm-study-v1` telemetry export, and `sessionStorage` persistence (`meetingmirror:v5`; never `localStorage`).
- **Routes & Views (`src/components/meetingmirror/` — "The Red Pen" on Process-Blue Desk `#B5D5DF`):**
  - `HeaderNav` — `56px` single-row desk header with red caret-line square logo + descriptor (`회의록 교정` / `Meeting-notes proofreading`), 3-step general header (`Notes` · `Mark-up` · `Send`) outside study mode and `/predict`; full 4-step header + blind-recall locks under `?mode=research` / `C1`/`C2` and `/predict`.
  - `/` (`SetupView`, `ShowcaseWindow`, `ScenarioBento`) — Poster grotesque headline finished in red handwriting (`Nanum Pen Script`), 1-click interactive proof sheet (`marks.tsx`, `caretAnchors.ts`) over an offset `So, tomorrow morning` sheet that slides into register, full-width white scenario index sheet, and ruled-paper custom `.txt/.vtt/.srt` input.
  - `/predict` (`PredictView`) — Zero red / zero cells / zero carets in all modes; optional 30-second read check in general mode and mandatory Pure Blind Recall under `?mode=research` `C1`/`C2` (skipped in `C0`).
  - `/mirror` (`MirrorView`, `ProofPage`, `LineStage`, `TomorrowWorkbench`, `GapCard`, `MeetingScoreTimeline`, `InspectorSheet`) — Edge-to-edge 2-column focused red-pen proofreader fitting `1440×900` without vertical scroll in general mode (`ProofPage` left + single-decision `LineStage` right with inline red cells, deep-teal spoken quotes, offset `TomorrowReplay`, 3px-red-bar choice tray & in-place `Write my own line`), plus slide-over `InspectorSheet` with `>= 8` char Anti-Collusion guard; research mode preserves `DivergenceHero`, expanded timeline, `GapCard` list, `C0` plain baseline, and `C2` gate.
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Square-cornered white edited proof sheet (`5px` red left bars turning black with no strike-through on confirmation, `Copy added lines`) beside dark petrol `#0F3B4C` message slab (face-saving `neutralMirrorFrame` default ON in general mode, single red `Copy message` button) + white-sheet 3-tab `ContinuityPanel` + single collapsed reflection fold + `isResearchMode`-only `mm-study-v1` JSON export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- Behavior-level feedback only (FIT); red pen marks **sentences**, never people; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `isResearchMode`-only `InteractionDynamicsPanel`.
- **The Red Pen** visual system (`#B5D5DF` desk + subtle fixed paper grain, `0px` square white sheets `#FFFFFF`, `#E4F0F4`/`#17556C` spoken blue, `#0F3B4C` dark petrol message slab, `#15181B` print ink, `#D3221A` red pen / `#A8170F` small red text, `Hanken Grotesk` + `Gothic A1` + `Nanum Pen Script` + digits-only `Spline Sans Mono`, red square caret-line `icon.svg`, `@layer tokens, base, components`, single-row `56px` header at `1440px`); no serif fonts, no Hangul in mono, no red/cells on `/predict` or `C0`, no gradients/glows, no UI emojis, no `useSearchParams()` without `<Suspense>`, and strictly fictional neutral speaker names.
- Keep `mediatedSummary` and `bridgeQuestion` speaker-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
