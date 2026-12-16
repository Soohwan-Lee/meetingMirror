# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working in this repository. Shared agent rules live in [AGENTS.md](AGENTS.md).

## Obsidian Vault Location

- The Obsidian vault is at `<Desktop>/soohwan` on both Windows (`C:\Users\USER\Desktop\soohwan`) and macOS (`~/Desktop/soohwan`) — OS path syntax differs, relative vault location is identical.
- MeetingMirror research notes live at `<Desktop>/soohwan/10 Project/13 RESEARCH-PRIVATE/13.0 Future Preparing Research/2028 IUI - Meeting Mirror` (private unpublished work; never leak into public repo docs or commits).

## Commands

```bash
npm run dev      # start dev server (Turbopack) at http://localhost:3000
npm run build    # production build
npm run lint     # ESLint
```

No test suite is configured. Verification is `npm run lint && npm run build`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it the app runs on deterministic mock analysis — no key is required for local development.

## Architecture (Calibration Mirror — 4-Step Flow)

Next.js App Router app split into four step routes (`/` → `/predict` → `/mirror` → `/takeaway`), backed by a structural transcript parser and shared client context:

**`src/lib/transcript.ts`** — Deterministic speaker/timestamp parser and presets:
- `parseTranscript()` — parses turns, timestamps, inter-turn gaps, `isCutoffCandidate`, and `isMinimalResponse`
- `getTurnsForMoment()` — resolves `turnIds` with timestamp-range fallback so verbatim dialogue always renders
- `TRANSCRIPT_PRESETS` — two realistic bilingual meeting presets

**`src/lib/meetingmirror.ts`** — Shared domain layer:
- `AnalysisResult`, `Moment`, `OneLineMirror`, `CollaboratorPortrait`, `NextMoveTrigger`, `UserPrediction`, `FollowUpReport`
- `computeCalibrationGap()` — aligns user pins/predictions against transcript evidence moments
- Strict JSON schemas (`analysisJsonSchema`, `collaboratorPortraitSchema`, `triggerSchema`, `followUpReportSchema`)
- `createMockAnalysis()` — perspective-aware, bilingual deterministic fallback

**`src/app/api/analyze/route.ts`**, **`src/app/api/refine/route.ts`**, **`src/app/api/follow-up/route.ts`**:
- Call OpenAI Responses API (`gpt-5.4-mini`) with `text.format.type = "json_schema"` (`strict: true`)
- Fall back gracefully to deterministic mocks when `OPENAI_API_KEY` is absent or on API errors (preserving `lang`)

**`src/context/MeetingMirrorProvider.tsx`** — Client context holding input, `UserPrediction`, `AnalysisResult`, moment reflections (`confirmed` / `intent-gap` / `contested`), If–Then triggers, and 30s check-in state. Persists to `sessionStorage` only (`meetingmirror:v2`; transcripts are sensitive — never `localStorage`).

**Routes (`src/app/*/page.tsx`) & Components (`src/components/meetingmirror/`):**
- `/` — `SetupView` (transcript, presets, speaker picker, optional context; starts background analysis when moving to Predict)
- `/predict` — `PredictView` (pre-reveal perception check + blind `MeetingScoreTimeline` turn pinning)
- `/mirror` — `MirrorView` (calibration gap strip + dual-layer `MeetingScoreTimeline` + split verbatim dialogue & self-construction inspector)
- `/takeaway` — `TakeawayView` (constructed portrait + editable If–Then trigger + 30s post-meeting check-in + optional follow-up transcript check)
- Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## Key Design Constraints

- No personality scores or fixed-trait labels. Behavior-level, evidence-anchored feedback only.
- `internalAnalysis` fields on `Moment` are for debug inspection only (`InteractionDynamicsPanel` collapsed by default) — never expose IPA/TKI theory names in user-facing prose.
- Every OpenAI `json_schema` uses `additionalProperties: false` and `strict: true`; keep schemas synchronized with TypeScript types.

## Deployment & Git

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Follow the staged-commit and mandatory pre-push final-review workflow in [AGENTS.md](AGENTS.md).
