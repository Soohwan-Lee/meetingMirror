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
npm run verify   # zero-key 13-scenario check against .next production build (requires build first)
```

On Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` rather than `&&`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it, every route and scenario runs deterministically using local mock & Rashomon engines — no API key is required for local development or verification.

## Architecture (Asymmetric Rashomon Mirror · Ver.12.0 — 4-Step Flow)

MeetingMirror addresses **Post-Meeting False Consensus & Silent Dissent** (*"Same Transcript, Different Meetings"*) using a four-step Next.js App Router workflow backed by `sessionStorage` state and deterministic/OpenAI APIs:

- **`src/lib/transcript.ts`** — Deterministic speaker/timestamp parser (`parseTranscript()`, `getTurnsForMoment()`), `isCutoffCandidate` (`<= 5s` turn interruption), `isMinimalResponse`, and 4 bilingual presets (`TRANSCRIPT_PRESETS`: `pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team merge protocol (`computeTranscriptHash()`, `createBlindPinPacket()`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `createSamplePeerPackets()`, timestamp-aware `buildMergedRashomonPack()`).
- **`src/lib/meetingmirror.ts`** — Domain layer (`AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`), `computeCalibrationGap()`, strict OpenAI JSON schemas (`strict: true`, `additionalProperties: false`), and perspective-aware `createMockAnalysis()`.
- **`src/app/api/*`** (`analyze`, `mediate`, `refine`, `follow-up`) — Call OpenAI Responses API (`gpt-5.4-mini`) with `strict: true` JSON schemas and graceful zero-key deterministic fallbacks (preserving `en`/`ko` and stripping speaker names in `/api/mediate`).
- **`src/context/MeetingMirrorProvider.tsx`** — Client context managing pure-blind masking (`pureBlindMode`, `peekedTranscript`), merged `teamPackets`, `?condition=C0|C1|C2&pid=...` URL study mode, `mm-study-v1` telemetry export, and `sessionStorage` persistence (`meetingmirror:v3`; never `localStorage`).
- **Routes & Views (`src/components/meetingmirror/`):**
  - `/` (`SetupView` + `TeamPacketPanel`) — Scenarios/upload, focus speaker picker, team packet import/simulation, study condition selector.
  - `/predict` (`PredictView`) — Pre-reveal self-recall + masked **Pure Blind Rhythm Score** + transcript-free `MM1:`/`.json` packet export (skipped automatically in `C0` baseline).
  - `/mirror` (`MirrorView`) — Telemetry strip, **Divergence Rays** timeline (`MeetingScoreTimeline`), `Anonymized Mediation` vs `Raw Perspectives` switch, `TeamPacketPanel` toggle, **Anti-Collusion** counter-read guard (or `C0` Single AI Summary Baseline).
  - `/takeaway` (`TakeawayView`) — Reconstructed dossier, `"Disputed & Set Aside"` audit trail, editable If–Then cue, 30s check-in, follow-up transcript drawer, and `mm-study-v1` telemetry JSON export.
  - Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Critical Invariants

- Behavior-level feedback only (FIT); keep IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
- Obsidian Studio dark system (`#0A0B0D` / `#11141B`, Split-Prism mark, single-row header at `1440px`); no serif fonts, no UI emojis, no `useSearchParams()` without `<Suspense>`, and use strictly fictional neutral speaker names.
- Keep `mediatedSummary` and `bridgeQuestion` speaker-anonymous, keep `MM1:` encoding UTF-8 safe (`TextEncoder`), keep schemas synchronized, and follow staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
