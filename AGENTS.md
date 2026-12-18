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
npm run verify   # zero-key 18-scenario verification against production build
```

Verification is `npm run lint && npm run build && npm run verify` (in Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` instead of `&&`). Run `npm run build` before `npm run verify`.

## Architecture (Grounded Verbatim Provenance & Counterfactual Agreement Repair · Ver.15.0 — 4-Step Single-Document Flow)

MeetingMirror is a Next.js App Router workspace addressing **Post-Meeting Execution-Assumption Collisions** (*"One Summary, Incompatible Next-Day Plans"*) around a single living **Meeting Note (`SummaryDocument`)** — linking **Independent Per-Topic Execution Recall**, **Verbatim Quote Provenance & Collision Flow**, **Multi-Patch Counterfactual Repair**, and **Clause-Linked Confirmation Messages** via bidirectional `[MM:SS]` anchors:

- `src/lib/transcript.ts` & `src/lib/cadence.ts` — Deterministic multi-format transcript parser (`parseTranscript()`, `matchExactPresetId()`, `getTurnsForMoment()`, `computeCadencePhases()`) extracting `turnIds`, timestamps, gaps, cutoff candidates (`isCutoffCandidate`), minimal responses (`isMinimalResponse`), and four realistic bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- `src/lib/ledger.ts` — Core agreement-repair & verbatim provenance engine (`getPresetBriefBundle()`, `getPresetHook()`, `getPresetDemoXray()`, `extractNeutralTopics()`, `getTopicExecutionSpec()`, `getMyPlanTrack()`, `getRowProofQuotes()`, `matchQuestionAnswerInChapter()`, `computeRowCollisions()`, `getRowCounterfactuals()`, `evaluateRowRepairState()`, `buildDecisionLedger()`, `buildMinutesPatch()`, `buildRoleFollowUpClauses()`, `buildRoleFollowUpDraft()`, `validateRepairTextSafety()`, `sanitizeStudyExportFields()`).
- `src/lib/rashomon.ts` — Multi-party divergence engine (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `createBlindPinPacket()` with categorical `topicFeels` / `nextActionPlan` / `topicActions`, UTF-8 safe `encodePacketCode()` / `decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- `src/lib/meetingmirror.ts` — Domain types (`AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`additionalProperties: false`, `strict: true`), and perspective-aware deterministic mock fallback (`createMockAnalysis()`).
- `src/context/MeetingMirrorProvider.tsx` — Shared client state persisted to `sessionStorage` only (`meetingmirror:v5` with fallback hydration from `v4`/`v3`; transcripts and study state are sensitive, never `localStorage`). Manages pure-blind masking, per-topic execution choices (`topicActionChoices`), counterfactual repair selections (`selectedCounterfactuals`), progressive-disclosure `inspectorSelection`, `?mode=research` / `?condition=C0|C1|C2&pid=...` study mode, allowlisted telemetry (`StudyTelemetryExport`), and background `/api/analyze` + `/api/mediate` calls.
- `src/app/api/*` — `POST /api/analyze`, `POST /api/mediate` (speaker- & headcount-anonymized synthesis), `POST /api/refine` (`confirmed` / `intent-gap` / `contested` + `recompose-portrait`), and `POST /api/follow-up`.
- **Routes & Views**:
  - `/` (`SetupView` + `XrayDemo`) — First-time friendly entry with a clear 2-sentence introduction, 3-step journey guide, scenario- & seat-reactive interactive **Hidden-Gap Preview (`XrayDemo`)** with verbatim quote & clickable `+` repair proposals, visible seat/role selector, optional 30-second example scene skim, and custom `.txt/.vtt/.srt` import.
  - `/predict` (`PredictView`) — Compact single-sheet Note (`<= 6` taps) capturing 1-tap per-topic execution plans (`getTopicExecutionSpec`) with live strict-blind execution order preview (`getMyPlanTrack`), optional masked rhythm bar pinning (`pureBlindMode`), and `MM1:` memory code export.
  - `/mirror` (`MirrorView` + `SummaryDocument` + `InspectorSheet` + labeled `MeetingScoreTimeline`) — Ranks rows by collision strength (`hidden-gap`, `plan-split`, `buried-concern`, `confirmed-gap`, `memory-fill`, `aligned`), surfaces inline **Verbatim Quote Pairs (`getRowProofQuotes`)** alongside **2-track execution diagrams** with step-order arrows, composes multiple **Counterfactual Repair chips (`evaluateRowRepairState`)** with bidirectional `hoverAnchor` highlighting across timeline ↔ quotes ↔ patches, and opens `InspectorSheet` on demand for full dialogue & `>= 8` char counter-reads.
  - `/takeaway` (`TakeawayView` + `SummaryDocument` + `MessageComposer`) — Clean 2-column finish pairing the **Updated Meeting Note** (with per-row status tracking `needs-check` → `sent` → `resolved`) and a **Clause-Linked Follow-up Message Composer (`buildRoleFollowUpClauses`)** with visible recipient/tone/channel pills and bidirectional hover highlighting to source Note rows, plus 4 collapsed `More` accordions and `isResearchMode`-only `mm-study-v1` export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Key Design & Technical Invariants

- **Behavior-level only (FIT):** No personality scores, fixed-trait labels, or verdicts. Anchor observations in parsed `turnIds` and verbatim quotes.
- **Keep theory labels hidden:** IPA and TKI belong exclusively inside `internalAnalysis` and the collapsed debug drawer (`InteractionDynamicsPanel`), never in user-facing prose.
- **Paper & Ink utilitarian editorial visual discipline:** Warm paper canvas (`#F7F6F3`), crisp document sheet (`#FFFFFF`), deep charcoal ink (`#141413`), `1px solid #E5E3DC` hairlines, four scarce proofreader inks (brick `#B43B24`, forest `#1F633A`, ochre `#855800`, slate `#2B4C7E`), Split-Bubble `BrandMark`, `Geist` + `IBM Plex Sans KR` + `Geist Mono`; zero neon glows/gradients, zero nested card clutter, zero UI emojis, and single-row `56px` `HeaderNav` at `1440px`.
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
