# AGENTS.md

Instructions for AI coding agents working in the `meetingMirror` repository.

## Obsidian Research Vault (Cross-Platform Path)

- The Obsidian vault lives in the Desktop `soohwan` folder on both Windows (`C:\Users\USER\Desktop\soohwan`) and macOS (`~/Desktop/soohwan`) — OS path syntax differs, relative location inside the vault is identical.
- MeetingMirror research notes live at `<Desktop>/soohwan/10 Project/13 RESEARCH-PRIVATE/13.0 Future Preparing Research/2028 IUI - Meeting Mirror`.
- Privacy rule: `13 RESEARCH-PRIVATE/` contains unpublished research notes. Never copy private vault details, participant notes, or local absolute paths into public commits, `README.md`, `docs/PRD.md`, or external outputs.

## Commands

```bash
npm run dev      # start dev server at http://localhost:3000
npm run lint     # ESLint
npm run build    # production build + TypeScript check
npm run verify   # zero-key 20-scenario verification against production build
```

Verification is `npm run lint && npm run build && npm run verify` (in Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` instead of `&&`). Run `npm run build` before `npm run verify`.

## Architecture (The Red Pen · Ver.19.0)

MeetingMirror is a Next.js App Router **meeting-notes proofreader** (*"Your meeting notes are missing a line."* / *"회의록에 한 줄이 빠졌어요."*) — comparing apparent one-line decisions against actual dialogue to mark each missing spot inline with empty red manuscript cells (`원고지` + caret `∧`), show what splits tomorrow morning, write in 1-click or live-edited proposals in red pen, confirm red proposals into black print, dispatch face-saving neutral check-in messages, and track session-scoped Week-2 drift & team recurring blind spots:

- `src/lib/transcript.ts` & `src/lib/cadence.ts` — Deterministic multi-format transcript parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`) extracting `turnIds`, timestamps, gaps, cutoff candidates (`isCutoffCandidate`), minimal responses (`isMinimalResponse`), and four zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction` open demo event, `design-critique` spring sale announcement, `advisor-scope` team offsite, `incident-retro` late-delivery review).
- `src/lib/ledger.ts` — Core execution-audit, verbatim provenance & agreement-repair engine (`getPresetBriefBundle()`, `getPresetCardSummary()`, `getPresetDemoXray()`, `extractNeutralTopics()`, `getTopicExecutionSpec()`, `getSeatDefaultActionChoices()`, `getMyPlanTrack()`, `getRowProofQuotes()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `matchQuestionAnswerInChapter()`, `computeRowCollisions()`, `getRowCounterfactuals()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `buildRoleFollowUpDraft()`, `buildLockedSpeakerAliasMap()`, `maskLockedSpeakerNamesInText()`, `sanitizeContestedReasonForFollowUp()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- `src/lib/continuity.ts` — Tomorrow Morning Simulator (`buildTomorrowStoryboard()`), keystroke-by-keystroke Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`), built-in Week-2 follow-up transcripts (`FOLLOW_UP_SERIES_PRESETS`, `getWeek2DemoPreset()`), deterministic Decision Drift Diff (`analyzeNextMeetingDrift()` classifying `held` / `slipped` / `recurred` with verbatim quotes), and behavior-level Team Recurring Blind-Spot Map (`getSampleTeamSeries()`, `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()`).
- `src/lib/rashomon.ts` — Multi-party divergence engine (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `createBlindPinPacket()` with categorical `topicFeels` / `nextActionPlan` / `topicActions`, UTF-8 safe `encodePacketCode()` / `decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- `src/lib/meetingmirror.ts` — Domain types (`AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`additionalProperties: false`, `strict: true`), and perspective-aware deterministic mock fallback (`createMockAnalysis()`).
- `src/context/MeetingMirrorProvider.tsx` — Shared client state persisted to `sessionStorage` only (`meetingmirror:v5` with fallback hydration from `v4`/`v3`; transcripts, study state, and continuity records are sensitive, never `localStorage`). Manages pure-blind masking, per-topic execution choices (`topicActionChoices`), counterfactual repair selections (`selectedCounterfactuals`, `applyRecommendedFixes()`, `clearAllFixes()`), live custom rewrites (`customMinutesRewrites`), next-day reality checks (`realityChecks`), reactive `nextMeetingDrift`, session-scoped `sessionHistory`, progressive-disclosure `inspectorSelection`, `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted telemetry (`StudyTelemetryExport`), and background `/api/analyze` + `/api/mediate` calls.
- `src/app/api/*` — `POST /api/analyze`, `POST /api/mediate` (speaker- & headcount-anonymized synthesis), `POST /api/refine` (`confirmed` / `intent-gap` / `contested` + `recompose-portrait`), and `POST /api/follow-up`.
- **Routes & Views ("The Red Pen" — Proof on a Process-Blue Desk)**:
  - `HeaderNav` — `56px` single-row desk header with `1px` ink rule, red square caret-line logo + permanent descriptor (`회의록 교정` / `Meeting-notes proofreading`), crisp 3-step general header (`Notes` · `Mark-up` · `Send` / `회의록` · `교정` · `보내기`) outside study mode and `/predict`; full 4-step header with blind-recall locks preserved on `/predict` and `?mode=research` / `?condition=C1|C2`.
  - `/` (`SetupView` + `ShowcaseWindow` + `ScenarioBento`) — Poster-scale grotesque headline finished in red handwriting (`Nanum Pen Script`), instant 1-click interactive proof sheet with inline red empty cells (`marks.tsx`, `caretAnchors.ts`) above a deliberately misaligned `So, tomorrow morning` sheet that slides into register when written in, a full-width white scenario index sheet (`ScenarioBento`), and a ruled blank-page custom `.txt/.vtt/.srt` transcript input.
  - `/predict` (`PredictView`) — Clean blue-desk + white-sheet read check with **zero red cells, zero carets, and zero red accents** in any mode; optional 30-second read check in general mode and mandatory Pure Blind Recall under `?mode=research` / `?condition=C1|C2`.
  - `/mirror` (`MirrorView` + `ProofPage` + `LineStage` + `TomorrowWorkbench` + `GapCard` + `MeetingScoreTimeline` + `InspectorSheet`) — In general mode, edge-to-edge 2-column focused red-pen proofreader fitting `1440×900` without vertical scrolling: full-height white `ProofPage` on the left (`01..03` with thick red active edge bar, inline cells/handwriting, `Fill all` / `Show timeline` / `Combine teammates' answers`) paired with single-decision `LineStage` on the right (35px active sentence with cells + caret, pale-blue `Said, but not written` quotes in deep teal `#17556C`, offset white `TomorrowReplay` sheet + `Who does what first` toggle, bottom white choice tray with `3px` red top edge and in-place `Write my own line` redline editor); manual `Next line` / `Skip` / `Go to send` advance. Research mode preserves `DivergenceHero`, expanded `MeetingScoreTimeline`, `GapCard` list, `C0` plain summary (zero red/cells), and `C2` readiness gate. `InspectorSheet` opens for full dialogue & `>= 8` char counter-reads.
  - `/takeaway` (`TakeawayView` + `NoteSheet` + `MessageComposer` + `ContinuityPanel`) — Pairs a crisp white marked-up proof sheet (`NoteSheet` with `5px` red left edge bars, dark-red `--pen-text` additions, right-margin mono timestamps, quiet status select turning confirmed lines from red to black print with **no strike-through**, `Copy added lines` + format/reset menu, and `"Disputed & set aside"` audit fold) beside a solid dark petrol `#0F3B4C` message slab (`MessageComposer` with numbered hairline clauses, bidirectional sheet↔clause highlight, face-saving `neutralMirrorFrame` default ON in general mode, and single vermilion `Copy message` button), followed by the white-sheet 3-tab `ContinuityPanel` (`Compare with next meeting` default for presets, `How did it go?` for custom uploads, `What we often miss`), one collapsed reflection fold, and `isResearchMode`-only `mm-study-v1` export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Key Design & Technical Invariants

- **Behavior-level only (FIT):** No personality scores, fixed-trait labels, or verdicts. Anchor observations in parsed `turnIds` and verbatim quotes. The red pen marks **sentences**, never people.
- **Keep theory labels hidden:** IPA and TKI belong exclusively inside `internalAnalysis` and the collapsed debug drawer (`InteractionDynamicsPanel`), never in user-facing prose.
- **The Red Pen ("Proof on a Blue Desk") visual system:** Flat pale process-blue desk (`#B5D5DF`) with subtle fixed paper grain overlay, `0px` square-cornered pure white paper sheets (`#FFFFFF`) with tight dark-teal paper shadow, pale blue spoken evidence (`#E4F0F4` + `#17556C` deep teal text), dark petrol outgoing message slab (`#0F3B4C`), near-black print ink (`#15181B`), singular red pen accent (`#D3221A` for graphics/24px+ display/one primary action, `#A8170F` `--pen-text` for all red text `< 24px`), `@layer tokens, base, components` CSS (`globals.css` + `src/app/styles/*.css`), `Hanken Grotesk` + `Gothic A1` + `Nanum Pen Script` (short marks `>= 23px` only) + `Spline Sans Mono` (strictly digits only — never Hangul); red square caret-line logo (`src/app/icon.svg`); zero serif fonts, zero rounded SaaS card soup, zero gradients/glows, zero UI emojis, zero red/cells on `/predict` & `C0`, and single-row `56px` `HeaderNav` at `1440px`.
- **Pure Blind & Anti-Collusion integrity:** Keep Step 2 verbatim words and `+2s` cutoff cues masked by default (`pureBlindMode`) with peek telemetry; require `>= 8` char counter-rationale for `contested` stances and preserve the Step 4 audit trail.
- **Speaker-anonymized mediation:** `POST /api/mediate` and `buildMergedRashomonPack()` must omit all individual speaker names from `mediatedSummary` and `bridgeQuestion`.
- **Next.js 16 & UTF-8 safety:** Never call `useSearchParams()` without `<Suspense>` (read `window.location.search` in client `useEffect`), encode `MM1:` share codes via `TextEncoder` + byte loop + `btoa` (never raw `btoa` on Hangul), and cluster merged hotspots by turn distance (`<= 2`) AND time gap (`<= 120s`).
- **Schema & bilingual parity:** Any change to domain schemas must stay synchronized with `strict: true`, `additionalProperties: false` OpenAI JSON schemas in `src/lib/meetingmirror.ts`, `src/app/api/refine/route.ts`, and `src/app/api/mediate/route.ts`; maintain full `en` / `ko` parity and use strictly fictional neutral speaker names in demos and mocks.

## Agent Handoff Entrypoints

- **Public Engineering Handoff:** Read [docs/HANDOFF.md](docs/HANDOFF.md) (architecture snapshot, file map, data contracts, invariants, prioritized engineering backlog) and [docs/PRD.md](docs/PRD.md).
- **Private Research Handoff (local vault only):** Read `<Desktop>/soohwan/10 Project/13 RESEARCH-PRIVATE/13.0 Future Preparing Research/2028 IUI - Meeting Mirror/MM00 - AI Handoff & Status (261217).md` (never commit vault content).

## Git & Deployment Workflow

- **Production URL (Vercel):** `https://meeting-training.vercel.app` (connected to `origin/main`, auto-deploys on push to `main`).
- **Step-by-step commits, single batch push:** Group changes into logical, layer-by-layer commits (e.g., guidelines, core domain/parser, API routes, UI/routes, public docs) rather than one monolithic commit, and push once together after all commits are ready. Never commit `.env*` or `.omc/`.
- **Mandatory pre-push final review:** Before pushing to `origin`, always verify:
  1. `git status` is clean (only intended tracked changes, no untracked clutter or secret/local artifacts).
  2. `git log origin/main..HEAD --stat` shows cleanly scoped commits with no private `13 RESEARCH-PRIVATE/` vault notes or secrets leaked into `README.md`, `docs/PRD.md`, or `src/`.
  3. `npm run lint` and `npm run build` both pass at `HEAD` with zero errors.
