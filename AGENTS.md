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

## Architecture (Minutes Execution Audit, Tomorrow Simulator & Continuity Map · Ver.18.0)

MeetingMirror is a Next.js App Router workspace addressing **Underspecified Meeting Minutes & Next-Day Execution Splits** (*"The notes look clear. Tomorrow still splits."*) — auditing apparent one-line decisions against actual dialogue to expose missing execution slots, utterance-grounded role readings, interactive tomorrow-morning consequence replays, live keystroke minutes rewriting, 1-click auto-fill & repair clauses, face-saving neutral notes-check confirmation messages, and session-scoped multi-meeting drift & blind-spot tracking:

- `src/lib/transcript.ts` & `src/lib/cadence.ts` — Deterministic multi-format transcript parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`) extracting `turnIds`, timestamps, gaps, cutoff candidates (`isCutoffCandidate`), minimal responses (`isMinimalResponse`), and four zero-jargon everyday bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction` open demo event, `design-critique` spring sale announcement, `advisor-scope` team offsite, `incident-retro` late-delivery review).
- `src/lib/ledger.ts` — Core execution-audit, verbatim provenance & agreement-repair engine (`getPresetBriefBundle()`, `getPresetCardSummary()`, `getPresetDemoXray()`, `extractNeutralTopics()`, `getTopicExecutionSpec()`, `getSeatDefaultActionChoices()`, `getMyPlanTrack()`, `getRowProofQuotes()`, `getRowExecutionAudit()`, `getDivergenceHero()`, `matchQuestionAnswerInChapter()`, `computeRowCollisions()`, `getRowCounterfactuals()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `buildRoleFollowUpDraft()`, `buildLockedSpeakerAliasMap()`, `maskLockedSpeakerNamesInText()`, `sanitizeContestedReasonForFollowUp()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- `src/lib/continuity.ts` — Tomorrow Morning Simulator (`buildTomorrowStoryboard()`), keystroke-by-keystroke Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()`, `getSuggestedQuickRewrite()`), built-in Week-2 follow-up transcripts (`FOLLOW_UP_SERIES_PRESETS`, `getWeek2DemoPreset()`), deterministic Decision Drift Diff (`analyzeNextMeetingDrift()` classifying `held` / `slipped` / `recurred` with verbatim quotes), and behavior-level Team Recurring Blind-Spot Map (`getSampleTeamSeries()`, `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()`).
- `src/lib/rashomon.ts` — Multi-party divergence engine (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `createBlindPinPacket()` with categorical `topicFeels` / `nextActionPlan` / `topicActions`, UTF-8 safe `encodePacketCode()` / `decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- `src/lib/meetingmirror.ts` — Domain types (`AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`additionalProperties: false`, `strict: true`), and perspective-aware deterministic mock fallback (`createMockAnalysis()`).
- `src/context/MeetingMirrorProvider.tsx` — Shared client state persisted to `sessionStorage` only (`meetingmirror:v5` with fallback hydration from `v4`/`v3`; transcripts, study state, and continuity records are sensitive, never `localStorage`). Manages pure-blind masking, per-topic execution choices (`topicActionChoices`), counterfactual repair selections (`selectedCounterfactuals`, `applyRecommendedFixes()`, `clearAllFixes()`), live custom rewrites (`customMinutesRewrites`), next-day reality checks (`realityChecks`), reactive `nextMeetingDrift`, session-scoped `sessionHistory`, progressive-disclosure `inspectorSelection`, `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted telemetry (`StudyTelemetryExport`), and background `/api/analyze` + `/api/mediate` calls.
- `src/app/api/*` — `POST /api/analyze`, `POST /api/mediate` (speaker- & headcount-anonymized synthesis), `POST /api/refine` (`confirmed` / `intent-gap` / `contested` + `recompose-portrait`), and `POST /api/follow-up`.
- **Routes & Views (Editorial Clear Glass Design System)**:
  - `HeaderNav` — Crisp 3-step general header (`Pick meeting` · `Fix gaps` · `Copy & send`) outside study mode and `/predict`; full 4-step header with blind-recall locks preserved on `/predict` and `?mode=research` / `?condition=C1|C2`.
  - `/` (`SetupView` + `ShowcaseWindow` + `ScenarioBento`) — Editorial Split hero with an instant **1-click interactive live demo** (`ShowcaseWindow` rendering Topic 1 minutes + on-demand verbatim dialogue + coral→emerald `TomorrowReplay` flip with 1 rewrite line), 2×2 scenario bento cards (`recordedLine` vs `missingLine`) launching 1-click direct audits (`startDirectAudit` → `/mirror`), and custom `.txt/.vtt/.srt` upload offering both a 30-second read check (`/predict`) and direct gap view (`/mirror`).
  - `/predict` (`PredictView`) — Optional 30-second first-step interpretation check (`DocLine` + tactile `OptionCard`s + mini `FlowLane` + skip link) in general mode; strict Pure Blind Recall (`recallDecisionLedger` neutral titles, masked words & cutoff cues, mandatory before `/mirror`) under `?mode=research` / `?condition=C1|C2`.
  - `/mirror` (`MirrorView` + `GapCard` + `TomorrowWorkbench` + `MeetingScoreTimeline` + `InspectorSheet`) — In general mode, opens directly onto a compact progress band (`Fill all recommended` / `Reset`, `SeatSwitcher`, and on-demand `Show timeline` toggle) and Card `01` streamlined into **3 linear blocks**: ① verbatim chat `Bubble` quotes, ② `Tomorrow preview` (live `TomorrowReplay` default + `Who does what first` lane switch), and ③ unified `Add one line to prevent it` fix zone (compact 1-click `OptionCard`s + inline `Write my own line` `RewriteDesk` toggle), with exact `n open` → `✓ Filled` chips and condition-slot checkmarks; research mode preserves `DivergenceHero`, expanded `MeetingScoreTimeline`, and full slot strips. `InspectorSheet` opens as a slide-over `Sheet` for full dialogue & `>= 8` char counter-reads.
  - `/takeaway` (`TakeawayView` + `NoteSheet` + `MessageComposer` + `ContinuityPanel`) — Honest empty-state header when no fixes are added yet, pairing a `7/12` Notion-style Official Minutes Sheet (`NoteSheet` with toolbar 1-click `Fill recommended` / `Reset`, counterfactual `+` lines, direct `"Edited line"` rewrites, per-row status `needs-check` → `sent` → `resolved`, and `"Disputed & set aside"` audit history) with a `5/12` sticky Slack-style Messenger Card (`MessageComposer` with face-saving **`neutralMirrorFrame`** notes-check toggle defaulting ON in general mode and bidirectional clause↔note hover highlighting), followed in general mode by the 3-tab **`ContinuityPanel`** (defaulting to `Compare with next meeting` for preset demos and `How did it go?` for custom uploads, plus `What we often miss`), one collapsed reflection fold, and `isResearchMode`-only `mm-study-v1` export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Key Design & Technical Invariants

- **Behavior-level only (FIT):** No personality scores, fixed-trait labels, or verdicts. Anchor observations in parsed `turnIds` and verbatim quotes.
- **Keep theory labels hidden:** IPA and TKI belong exclusively inside `internalAnalysis` and the collapsed debug drawer (`InteractionDynamicsPanel`), never in user-facing prose.
- **Clear Glass visual & information-typed architecture:** Cool slate multi-surface canvas (`#F5F7FA` / `#FFFFFF` / `#F1F4F8`), slate-tinted multi-level ambient shadows, selective Double-Bezel enclosures (`.mm-shell` / `.mm-core`), single cobalt primary accent (`#2B5BD7`) + soft amber/coral/emerald semantic pastels, Gap Mark vector logo, `@layer tokens, base, components` CSS structure (`globals.css` + `src/app/styles/*.css`), `Geist` + `IBM Plex Sans KR` + `Geist Mono`; zero neon glows/purple gradients, zero UI emojis, and single-row `56px` `HeaderNav` at `1440px`.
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
