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
```

No test suite is configured. Verification is `npm run lint && npm run build`.

## Architecture (Calibration Mirror — 4-Step Flow)

MeetingMirror is a Next.js App Router prototype structured around **Predict-then-Reveal + Musical-Score Meeting Timeline + Lean Carry-Forward**:

- `src/lib/transcript.ts` — Deterministic transcript parser (`parseTranscript()`, `getTurnsForMoment()`) extracting `turnIds`, timestamps, gaps, cutoff candidates (`isCutoffCandidate`), minimal responses (`isMinimalResponse`), and two realistic bilingual presets (`TRANSCRIPT_PRESETS`).
- `src/lib/meetingmirror.ts` — Domain types (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`additionalProperties: false`, `strict: true`), and perspective-aware deterministic mock fallback (`createMockAnalysis()`).
- `src/context/MeetingMirrorProvider.tsx` — Shared client state persisted to `sessionStorage` only (`meetingmirror:v2`; transcripts are sensitive, never `localStorage`). Background-fetches `/api/analyze` when moving from Setup to Predict while keeping results sealed until `/mirror`.
- `src/app/api/analyze/route.ts` — `POST /api/analyze` (GPT `gpt-5.4-mini` structured JSON or deterministic mock). Passes numbered `[turn-N]` lines so `Moment.turnIds` match parsed turns.
- `src/app/api/refine/route.ts` — `POST /api/refine` supporting `refine-moment` (`confirmed` / `intent-gap` / `contested`) and `recompose-portrait`.
- `src/app/api/follow-up/route.ts` — `POST /api/follow-up` checking whether a chosen If–Then trigger appeared in a later transcript.
- **Routes**:
  - `/` (`SetupView`) — Paste/upload transcript or pick a preset, pick focus person from parsed speakers, optional context.
  - `/predict` (`PredictView`) — Pre-reveal self-prediction (unresolved dissent count, quiet/cut-off speaker, intended stance) + interactive score timeline pinning before seeing AI output.
  - `/mirror` (`MirrorView`) — Calibration gap strip + musical-score multi-speaker timeline (`MeetingScoreTimeline`) overlaying user pins vs. transcript evidence + split verbatim-thread & self-construction inspector.
  - `/takeaway` (`TakeawayView`) — Gap-informed `CollaboratorPortrait` + editable If–Then next-meeting trigger + 30s post-meeting check-in + optional transcript follow-up drawer.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Key Design Constraints

- **Behavior-level only (FIT):** No personality scores, fixed-trait labels, or verdicts. Anchor observations in parsed `turnIds` and verbatim quotes.
- **Keep theory labels hidden:** IPA and TKI belong exclusively inside `internalAnalysis` and the collapsed debug drawer (`InteractionDynamicsPanel`), never in user-facing prose.
- **Schema parity:** Any change to `AnalysisResult`, `Moment`, `CollaboratorPortrait`, `NextMoveTrigger`, or `FollowUpReport` must stay strictly synchronized with the `strict: true` JSON schemas in `src/lib/meetingmirror.ts` and `src/app/api/refine/route.ts`.
- **Full bilingual parity:** Maintain `en` and `ko` support in `src/i18n/messages.ts`, mock generators, and API language directives.

## Git & Deployment Workflow

- **Production URL (Vercel):** `https://meeting-training.vercel.app` (connected to `origin/main`, auto-deploys on push to `main`).
- **Step-by-step commits, single batch push:** Group changes into logical, layer-by-layer commits (e.g., guidelines, core domain/parser, API routes, UI/routes, public docs) rather than one monolithic commit, and push once together after all commits are ready. Never commit `.env*` or `.omc/`.
- **Mandatory pre-push final review:** Before pushing to `origin`, always verify:
  1. `git status` is clean (only intended tracked changes, no untracked clutter or secret/local artifacts).
  2. `git log origin/main..HEAD --stat` shows cleanly scoped commits with no private `13 RESEARCH-PRIVATE/` vault notes or secrets leaked into `README.md`, `docs/PRD.md`, or `src/`.
  3. `npm run lint` and `npm run build` both pass at `HEAD` with zero errors.
