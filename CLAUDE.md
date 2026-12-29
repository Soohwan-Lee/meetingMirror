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

## Architecture (Split Mirror: Group View + Personal View · Ver.26.0 "Direct Order Patching on Split Mirror Studio")

MeetingMirror is a **Split Mirror workspace for post-meeting alignment and meeting-habit training** (*"Fix the notes together. Check your hunch in private."* / *"회의록은 팀과 맞추고, 내 예상은 나만 봐요."*) built on Next.js App Router, `sessionStorage` (`meetingmirror:v7`), and deterministic zero-key / OpenAI APIs:

- **`src/lib/personal.ts` & `src/app/api/probe/route.ts`** — Dynamic turn-grounded `POST /api/probe` endpoint (strict OpenAI JSON schema + grounded `buildDynamicProbeFallback` for custom transcripts & `actualMinutes`), `buildPersonalMirrorReport()` (disclosure suppression for `<= 2` speakers / `< 2` peers, `focusPerson`-only verified quotes, `savedIntention` separated from `observedUse`), and `buildGroupFramingView()` (`raw` / `anon` / `artifact`).
- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Deterministic multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`).
- **`src/lib/ledger.ts`** — Actual-notes matching (`parseActualMinutesLines()`), evidence-turn map (`buildTurnDotMap()`), 4-stance Conditional Execution Probe, compatibility engine (`evaluateExecutionCompatibility()` with `draft-mismatch`, `deadlock-risk`, and `insufficient-data`), honest 4-state verification (`buildRowVerificationState()` isolating `self-marked` and blocking `hasInternalOrderConflict`), counterfactual repair, and clause-linked dispatch (`validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- **`src/lib/continuity.ts`** — Calm forward-looking `TomorrowTrack` (`buildTomorrowStoryboard()`, honest `self-marked` isolation and conflict-blocking so `hasInternalOrderConflict` keeps timelines `split`/`open`), Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`), Week-2 follow-up presets, deterministic Decision Drift Diff (`analyzeNextMeetingDrift()` with denominator-excluded `unobserved`), and behavior-level Team Recurring Blind-Spot Map (`buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `computeRowRecheckSignature()`, `computeDraftBoundRowSignature()`, `createBlindPinPacket()` strictly excluding `roomExpectations` & `personalHabits`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas, and `createMockAnalysis()`.
- **`src/app/api/*`** (`probe`, `analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks.
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing `actualMinutes`, `roomExpectations`, `preMirrorTopicActions` + `roomExpectationsFrozenAt` freeze, `personalHabits`, `activeMirrorLens`, `groupFramingMode` (`?framing=raw|anon|artifact`), `studyViewMode` (`?views=group-only|split`), `recheckProbeDraftSigs` & `recheckStaleByRow`, `probesByRow`, `personalCards`, `groupFramingByRow`, `dotMap`, `rowCompatibilities`, `rowVerificationStates`, reactive `nextMeetingDrift`, pure-blind masking, `?mode=research` / `C0|C1|C2`, allowlisted `mm-study-v1` export (`executionVerification` + `splitMirror`), and `sessionStorage` persistence (`meetingmirror:v7`; `localStorage` is strictly limited to `LanguageProvider`'s `meetingmirror:lang` UI locale preference).
- **Routes & Views (`src/components/meetingmirror/` — "Split Mirror Studio" · Ver.26.0, governed by [DESIGN.md](DESIGN.md)):**
  - `layout.tsx` & `HeaderNav` — Self-hosted `Schibsted Grotesk` + `Noto Sans KR` + ASCII-only `Geist Mono`, synchronous pre-paint study shield (`data-study-pending="true"` for `?condition=C0|C1|C2`, `?mode=research`, and `v7`–`v3` study sessions), and a `56px` opaque single-row header inheriting `<html data-surface="daylight|obsidian">` via `useLayoutEffect`, counterchange split-circle `BrandMark` (`src/app/icon.svg`), 4-step rail stepper, general-mode Obsidian lock chip, and `data-ink="plain"` on `/predict`, Personal View, `C0`, and study Home (descriptor hidden in study mode).
  - `/` (`SetupView`, `ShowcaseWindow`, `HowItWorks`, `ScenarioBento`, `demoModel.ts`) — Full-bleed 50/50 Daylight | Obsidian split stage with mirrored display typography, live dual-material Split Object straddling the seam (Two-Lane **Tomorrow Collision Timeline** + local-state Obsidian hunch preview), Electric Cobalt seam CTA, 3-station `HowItWorks` sheet with Obsidian middle tile, asymmetric `7+5 / 5+7` `ScenarioBento` gallery with real-data meeting fingerprints, recessed own-notes studio band, and Klein Blue closing band (general mode only).
  - `/predict` (`PredictView`, `src/app/styles/read.css`) — Daylight plain-ink (`data-ink="plain"`) Focus Studio with one `--elev-2` active sheet, circular ink step nodes, full-width option rows, 5-key recessed `RoomScale`, floating `--elev-3` `GlassBar`, 450ms focus-preserving auto-advance, and mandatory Pure Blind Recall under `C1|C2` (skipped in `C0`).
  - `/mirror` (`MirrorView`, `PersonalMirrorView`, `GuideStrip`, `DotMap`, `LineStage`, `TomorrowTrack`, `ExecutionProbe`, `TomorrowWorkbench`, `GapCard`, `MeetingScoreTimeline`, `InspectorSheet`) — Split Daylight/Obsidian `LensTabs` + dismissible `GuideStrip` + `switchLens` (`flushSync` + `document.startViewTransition` directional seam wipe), separating Daylight **Group View** (flat rail + single `--elev-2` `LineStage` with Two-Lane **Tomorrow Collision Timeline** + conflict-honest stage/rail/navigation + optional collapsed `ExecutionProbe`) from full-page monochrome **Obsidian Personal View** (`html[data-surface="obsidian"]`, recessed `#070A0F` facing tray, verified own-turn revisit, editable next-meeting phrase). Study mode supports `?framing=raw|anon|artifact` and `?views=group-only|split` (`C1`/`C2` default `group-only`, `C0` hides lenses).
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Daylight `--elev-2` `NoteSheet` (stage-driven 4-state status badges & `+` lines, full `namesLocked` masking across notes, composer, bridges, triggers, portrait, private notes, and follow-up under `anon`/`C1`/`C2`) beside **Klein Blue (`#0A2BB8`)** outgoing message slab (graphite `#0C111D` in `C0`, zero red buttons, explicit no-auto-send notice, private habits excluded) + flat hairline `.mm-folds` (`ContinuityPanel` incl. `unobserved`, unmounted-until-opened **Obsidian** private memo island, `isResearchMode`-only `mm-study-v1` JSON export).
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- **Honest 4-state anti-self-grading:** Strictly separate `open` (rose) → `model-aligned` (amber, hypothetical, blocked on `hasInternalOrderConflict`) · `self-marked` (neutral slate, manual mark — never spoofs team recheck) · `recheck-verified` (emerald, real observed compatible team recheck matching draft-bound `recheckProbeDraftSigs`).
- **Group vs. Personal privacy boundary:** `roomExpectations` and `personalHabits` never enter `MM1:` packets, copied notes, or team messages; Personal View suppresses team splits under `< 2` independent pre-edit peers or `<= 2` speakers and quotes only verified `focusPerson` turns; Takeaway private memo stays collapsed/unmounted by default; `?framing=anon` masks speakers consistently across the entire view and `?framing=raw` is strictly research-only.
- Behavior-level feedback only (FIT) with low-threat forward-looking wording; conflict cues mark **order mismatches & missing conditions**, never people; keep IPA/TKI strictly inside `internalAnalysis` and collapsed `isResearchMode`-only `InteractionDynamicsPanel`.
- **Split Mirror Studio** visual system ([DESIGN.md](DESIGN.md): 3 material fields — Daylight `#F4F6FA`/`#FFFFFF` ink `#0C111D`, Obsidian `#0B0E14`/`#131823`/`#070A0F` silver `#EEF1F6`, Cobalt/Klein `#2850F7`/`#0A2BB8` collapsing to graphite `#0C111D` under plain ink — plus deuteranopia-safe shape+colour Rose/Amber/Slate-square/Emerald-checked status marks, composite elevation `--elev-1/2/3` & `--recess`, zero eyebrow kickers/left bars/`backdrop-filter`, **ZERO red buttons**, **ZERO beige paper**, **ZERO pixel/bitmap or serif fonts**, `Schibsted Grotesk` + `Noto Sans KR` + Toss `~해요` 체 KO copy + ASCII-only `Geist Mono`, WCAG AA text `>= 4.5:1` & non-text `>= 3.0:1`, `@layer tokens, base, components`, single-row `56px` header, pre-hydration study shield, 677/677 EN/KO parity); no Hangul in mono, no cobalt/status hues or shapes on `/predict`, Personal View, `C0`, or study entry (`data-ink="plain"` / `data-surface="obsidian"`, header included), no glows/decorative gradients, no UI emojis, no `useSearchParams()` without `<Suspense>`, and strictly fictional neutral speaker names.
- Keep `mediatedSummary`, `bridgeQuestion`, and protected recheck notices speaker- & headcount-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
