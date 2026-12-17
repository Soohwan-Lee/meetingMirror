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

## Architecture (Asymmetric Rashomon Mirror · Ver.12.0 — 4-Step Flow)

MeetingMirror is a Next.js App Router prototype addressing **Post-Meeting False Consensus & Silent Dissent** (*"Same Transcript, Different Meetings"*) through **Pure Blind Recall + Multi-Party Rashomon Divergence Timeline + Protective Mediation + Anti-Collusion Evidence Confrontation**:

- `src/lib/transcript.ts` — Deterministic transcript parser (`parseTranscript()`, `getTurnsForMoment()`) extracting `turnIds`, timestamps, gaps, cutoff candidates (`isCutoffCandidate`), minimal responses (`isMinimalResponse`), and four realistic bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- `src/lib/rashomon.ts` — Multi-party divergence engine (`getRashomonPack()`, `computeRashomonSummary()`) and real `mm-packet-v1` team protocol (`computeTranscriptHash()`, `createBlindPinPacket()`, UTF-8 safe `encodePacketCode()` / `decodeBlindPinPacket()`, `createSamplePeerPackets()`, `buildMergedRashomonPack()`).
- `src/lib/meetingmirror.ts` — Domain types (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`additionalProperties: false`, `strict: true`), and perspective-aware deterministic mock fallback (`createMockAnalysis()`).
- `src/context/MeetingMirrorProvider.tsx` — Shared client state persisted to `sessionStorage` only (`meetingmirror:v3`; transcripts and study state are sensitive, never `localStorage`). Manages pure-blind masking (`pureBlindMode`, `peekedTranscript`), multi-party team packet merging (`teamPackets`), `?condition=C0|C1|C2&pid=...` study mode, study telemetry (`StudyTelemetryExport`), and background `/api/analyze` + `/api/mediate` calls.
- `src/app/api/analyze/route.ts` — `POST /api/analyze` (GPT `gpt-5.4-mini` structured JSON or deterministic mock). Passes numbered `[turn-N]` lines so `Moment.turnIds` match parsed turns.
- `src/app/api/mediate/route.ts` — `POST /api/mediate` generating identity-protected `mediatedSummary` and `bridgeQuestion` across merged team hotspots (`strict: true` JSON schema + name-sanitized deterministic mock).
- `src/app/api/refine/route.ts` — `POST /api/refine` supporting `refine-moment` (`confirmed` / `intent-gap` / `contested` with counter-read preservation) and `recompose-portrait`.
- `src/app/api/follow-up/route.ts` — `POST /api/follow-up` checking whether a chosen If–Then trigger appeared in a later transcript.
- **Routes & Views**:
  - `/` (`SetupView` + `TeamPacketPanel`) — Paste/upload transcript or pick from 4 scenarios, pick focus speaker, inspect/import/simulate multi-party `BlindPinPacket`s, or activate `C0`/`C1`/`C2` study condition.
  - `/predict` (`PredictView`) — Pre-reveal self-prediction + Pure Blind Rhythm Score timeline (words and cutoff tags masked by default) + privacy-preserving `BlindPinPacket` (`MM1:` / `.json`) export (skipped automatically in `C0` baseline).
  - `/mirror` (`MirrorView`) — Calibration & Rashomon telemetry strip + musical-score multi-speaker timeline (`MeetingScoreTimeline`) with vertical Divergence Rays + `Anonymized Mediation` vs `Raw Perspectives` switch + `TeamPacketPanel` toggle + Anti-Collusion counter-read gate (or Single AI Summary baseline view under `C0`).
  - `/takeaway` (`TakeawayView`) — Gap-informed `CollaboratorPortrait` + `"Disputed & Set Aside"` audit trail + editable If–Then trigger + 30s post-meeting check-in + study log (`mm-study-v1`) JSON export.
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
