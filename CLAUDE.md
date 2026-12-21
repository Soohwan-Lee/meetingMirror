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

## Architecture (Minutes Execution Audit, Tomorrow Simulator & Continuity Map · Ver.18.0)

MeetingMirror addresses **Underspecified Meeting Minutes & Next-Day Execution Splits** (*"The notes look clear. Tomorrow still splits."*) using a Next.js App Router workflow backed by `sessionStorage` (`meetingmirror:v5`) and deterministic zero-key / OpenAI APIs:

- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Deterministic multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- **`src/lib/ledger.ts`** — Execution-slot audit, utterance-grounded role readings, verbatim quote provenance, multi-patch counterfactual repair, and clause-linked dispatch (`getPresetCardSummary()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `getRowProofQuotes()`, `matchQuestionAnswerInChapter()`, `computeRowCollisions()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- **`src/lib/continuity.ts`** — Tomorrow Morning Simulator (`buildTomorrowStoryboard()`), Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`), built-in Week-2 follow-up presets (`FOLLOW_UP_SERIES_PRESETS`), deterministic Decision Drift Diff (`analyzeNextMeetingDrift()`), and behavior-level Team Recurring Blind-Spot Map (`buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team merge protocol (`computeTranscriptHash()`, `createBlindPinPacket()`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `createSamplePeerPackets()`, timestamp-aware `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`strict: true`, `additionalProperties: false`), and perspective-aware `createMockAnalysis()`.
- **`src/app/api/*`** (`analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks (preserving `en`/`ko` and stripping speaker names in `/api/mediate`).
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing `startDirectAudit()`, per-topic `topicActionChoices`, `selectedCounterfactuals`, `applyRecommendedFixes()`, `clearAllFixes()`, `customMinutesRewrites`, `realityChecks`, reactive `nextMeetingDrift`, session-only `sessionHistory`, pure-blind masking (`pureBlindMode`, `peekedTranscript`), `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted `mm-study-v1` telemetry export, and `sessionStorage` persistence (`meetingmirror:v5`; never `localStorage`).
- **Routes & Views (`src/components/meetingmirror/`):**
  - `HeaderNav` — 3-step general header (`Pick meeting` · `Fix gaps` · `Copy & send`) outside study mode and `/predict`; full 4-step header + blind-recall locks under `?mode=research` / `C1`/`C2` and `/predict`.
  - `/` (`SetupView`, `ShowcaseWindow`, `ScenarioBento`) — Editorial Split hero with 1-click interactive `TomorrowReplay` live demo (`ShowcaseWindow`), 2×2 everyday scenario bento cards (`startDirectAudit` → `/mirror`), and custom `.txt/.vtt/.srt` upload.
  - `/predict` (`PredictView`) — Optional 30-second first-step read check in general mode; mandatory Pure Blind Recall under `?mode=research` `C1`/`C2` (skipped in `C0`).
  - `/mirror` (`MirrorView`, `GapCard`, `TomorrowWorkbench`, `MeetingScoreTimeline`, `InspectorSheet`) — Compact progress band (`Fill all recommended` / `Reset`, `SeatSwitcher`, on-demand `Show timeline`) and 3-block `GapCard`s in general mode (verbatim quotes → `Tomorrow preview` default + `Who does what first` → unified fix zone with inline `Write my own line` `RewriteDesk`), plus slide-over `InspectorSheet` with `>= 8` char Anti-Collusion guard; research mode preserves `DivergenceHero`, expanded timeline, and full slot strips.
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Honest empty-state header + Notion-style Official Minutes Sheet (`Fill recommended` / `Reset`) + sticky Slack-style Clause-Linked Messenger Card (face-saving **`neutralMirrorFrame`** notes-check toggle defaulting ON in general mode) + general-mode 3-tab `ContinuityPanel` (defaulting to `Compare with next meeting` for presets and `How did it go?` for custom uploads) + single collapsed reflection fold + `isResearchMode`-only `mm-study-v1` JSON export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- Behavior-level feedback only (FIT); keep IPA/TKI strictly inside `internalAnalysis` and collapsed `isResearchMode`-only `InteractionDynamicsPanel`.
- Clear Glass light system (`#F5F7FA` / `#FFFFFF` / `#F1F4F8`, `#2B5BD7` cobalt accent, Gap Mark logo, `@layer tokens, base, components`, single-row `56px` header at `1440px`); no serif fonts, no neon/purple gradients, no UI emojis, no `useSearchParams()` without `<Suspense>`, and strictly fictional neutral speaker names.
- Keep `mediatedSummary` and `bridgeQuestion` speaker-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
