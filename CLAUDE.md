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
npm run verify   # zero-key 22-scenario check against .next production build (requires build first)
```

On Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` rather than `&&`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it, every route and scenario runs deterministically using local mock & Rashomon engines — no API key is required for local development or verification.

## Architecture (Split Mirror: Group View + Personal View · Ver.22.0)

MeetingMirror is a **Split Mirror workspace for post-meeting alignment and meeting-habit training** (*"Fix the notes together. Check your hunch in private."* / *"회의록은 팀과 맞추고, 내 예상은 나만 봐요."*) built on Next.js App Router, `sessionStorage` (`meetingmirror:v7`), and deterministic zero-key / OpenAI APIs:

- **`src/lib/personal.ts` & `src/app/api/probe/route.ts`** — Dynamic turn-grounded `POST /api/probe` endpoint (strict OpenAI JSON schema + grounded `buildDynamicProbeFallback` for custom transcripts & `actualMinutes`), `buildPersonalMirrorReport()` (disclosure suppression for `<= 2` speakers / `< 2` peers, `focusPerson`-only verified quotes, `savedIntention` separated from `observedUse`), and `buildGroupFramingView()` (`raw` / `anon` / `artifact`).
- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Deterministic multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`).
- **`src/lib/ledger.ts`** — Actual-notes matching (`parseActualMinutesLines()`), evidence-turn map (`buildTurnDotMap()`), 4-stance Conditional Execution Probe, compatibility engine (`evaluateExecutionCompatibility()` with `draft-mismatch`, `deadlock-risk`, and `insufficient-data`), honest 4-state verification (`buildRowVerificationState()` isolating `self-marked` and blocking `hasInternalOrderConflict`), counterfactual repair, and clause-linked dispatch (`validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- **`src/lib/continuity.ts`** — Calm forward-looking `TomorrowTrack` (`buildTomorrowStoryboard()`, honest `self-marked` isolation), Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`), Week-2 follow-up presets, deterministic Decision Drift Diff (`analyzeNextMeetingDrift()` with denominator-excluded `unobserved`), and behavior-level Team Recurring Blind-Spot Map (`buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `computeRowRecheckSignature()`, `computeDraftBoundRowSignature()`, `createBlindPinPacket()` strictly excluding `roomExpectations` & `personalHabits`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas, and `createMockAnalysis()`.
- **`src/app/api/*`** (`probe`, `analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks.
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing `actualMinutes`, `roomExpectations`, `preMirrorTopicActions` + `roomExpectationsFrozenAt` freeze, `personalHabits`, `activeMirrorLens`, `groupFramingMode` (`?framing=raw|anon|artifact`), `studyViewMode` (`?views=group-only|split`), `recheckProbeDraftSigs` & `recheckStaleByRow`, `probesByRow`, `personalCards`, `groupFramingByRow`, `dotMap`, `rowCompatibilities`, `rowVerificationStates`, reactive `nextMeetingDrift`, pure-blind masking, `?mode=research` / `C0|C1|C2`, allowlisted `mm-study-v1` export (`executionVerification` + `splitMirror`), and `sessionStorage` persistence (`meetingmirror:v7`; never `localStorage`).
- **Routes & Views (`src/components/meetingmirror/` — "Warm Paper & Calm Ink" Split Mirror):**
  - `HeaderNav` — `56px` frosted alabaster single-row header with geometric split-to-aligned `BrandMark` (`src/app/icon.svg`), 3-step general header outside study mode and `/predict`; full 4-step header under `?mode=research` / `C1|C2` and `/predict`.
  - `/` (`SetupView`, `ShowcaseWindow`, `ScenarioBento`, `demoModel.ts`) — Split Mirror hero pairing the headline beside a live dual-tab Group/Personal preview card, 2×2 everyday scenario cards, and a custom transcript + collapsed optional actual-notes composer (`data-ink="plain"` in study mode).
  - `/predict` (`PredictView`) — Pure monochrome (`data-ink="plain"`, zero conflict tints or ticks) 2-tap blind check (first move + 5-point room expectation) and mandatory Pure Blind Recall under `C1|C2` (skipped in `C0`).
  - `/mirror` (`MirrorView`, `PersonalMirrorView`, `DotMap`, `LineStage`, `TomorrowTrack`, `ExecutionProbe`, `TomorrowWorkbench`, `GapCard`, `MeetingScoreTimeline`, `InspectorSheet`) — Dual-lens switcher separating public **Group View** (Decision Rail, Tomorrow Morning Cards, selectable fixes + inline `self-marked` reopen, live rewrite, 4-state `ExecutionProbe`) from strictly private monochrome **Personal View** (lock banner, frozen expectation vs. anonymized `observed-team`, own-turn revisit, editable next-meeting habit). Study mode supports `?framing=raw|anon|artifact` (full speaker masking in `anon`) and `?views=group-only|split` (`C1`/`C2` default `group-only`, `C0` hides lenses).
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Edited Notes card (neutral `self-marked` vs. emerald `recheck-verified`, zero strike-through) beside dark graphite `#18181B` neutral message card (zero red buttons, private habits excluded) + 4-state `ContinuityPanel` (including `unobserved`) + collapsed-by-default unmounted private memo fold + `isResearchMode`-only `mm-study-v1` JSON export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- **Honest 4-state anti-self-grading:** Strictly separate `open` (rose) → `model-aligned` (amber, hypothetical, blocked on `hasInternalOrderConflict`) · `self-marked` (neutral slate, manual mark — never spoofs team recheck) · `recheck-verified` (emerald, real observed compatible team recheck matching draft-bound `recheckProbeDraftSigs`).
- **Group vs. Personal privacy boundary:** `roomExpectations` and `personalHabits` never enter `MM1:` packets, copied notes, or team messages; Personal View suppresses team splits under `< 2` independent pre-edit peers or `<= 2` speakers and quotes only verified `focusPerson` turns; Takeaway private memo stays collapsed/unmounted by default; `?framing=anon` masks speakers consistently across the entire view and `?framing=raw` is strictly research-only.
- Behavior-level feedback only (FIT) with low-threat forward-looking wording; conflict cues mark **order mismatches & missing conditions**, never people; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `isResearchMode`-only `InteractionDynamicsPanel`.
- **Warm Paper & Calm Ink** visual system (`#F7F7F5` alabaster canvas, `#FFFFFF` cards, `#F3F3F0` recessed well, `#111827` ink, `#5B6270` muted text, `#18181B` dark graphite card, soft Rose/Amber/Emerald + Slate `self` tints, **ZERO red buttons**, **ZERO pixel/bitmap or serif fonts**, `Plus Jakarta Sans` + `Noto Sans KR` + Toss `~해요` 체 KO copy + ASCII-timestamp-only `JetBrains Mono`, WCAG AA text `>= 4.5:1` & non-text `>= 3.0:1`, `@layer tokens, base, components`, single-row `56px` header at `1440px`, 583/583 EN/KO parity); no Hangul in mono, no conflict cues or ticks on `/predict`, Personal View, `C0`, or study entry (`data-ink="plain"`), no gradients/glows, no UI emojis, no `useSearchParams()` without `<Suspense>`, and strictly fictional neutral speaker names.
- Keep `mediatedSummary`, `bridgeQuestion`, and protected recheck notices speaker- & headcount-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
