# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # start dev server (Turbopack) at http://localhost:3000
npm run build    # production build
npm run lint     # ESLint
```

No test suite is configured. Verification is `npm run lint && npm run build`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it the app runs on deterministic mock analysis — no key is required for local development.

## Architecture

Next.js App Router app split into one route per module. Shared client state lives in a context provider; presentational components live in a dedicated folder.

**`src/lib/meetingmirror.ts`** — shared domain layer (imported by both the pages and the API routes):
- `AnalysisResult` / `Episode` / `PersonalAdvice` types
- `analysisJsonSchema` — strict JSON Schema passed to OpenAI Responses API for structured output
- `createMockAnalysis()` — deterministic fallback used when no API key is set or OpenAI fails
- `normalizeAnalysis()` — stamps `modelUsed` and `usedMock` onto any result
- `sampleTranscript` — pre-loaded demo transcript

**`src/app/api/analyze/route.ts`** — POST handler:
- Calls OpenAI Responses API (`gpt-5.4-mini`) with `text.format.type = "json_schema"` for structured output
- Falls back to `createMockAnalysis()` when `OPENAI_API_KEY` is absent or the request fails
- Returns a 502 with a `fallback` field on OpenAI errors so the client can degrade gracefully

**`src/context/MeetingMirrorProvider.tsx`** — client context holding all UI state and the `analyzeTranscript` / `refineEpisode` / `recomposePortrait` / `checkFollowUp` actions. Persists to `sessionStorage` only (transcripts are sensitive — never `localStorage`). Mounted once in `src/app/layout.tsx` so every route shares one instance.

**`src/app/layout.tsx`** — wraps all routes in the provider plus a persistent `AppHeader` and `Stepper`.

**Routes (one per module, all `"use client"` thin pages):**
- `/` — M1 Frame (transcript + focus person input); navigates to `/mirror` on a successful analyze
- `/mirror` — the `personalAdvice` payoff (the "mirror")
- `/moments` — M2 Surface + M3 Interpret (one moment at a time, with `MomentProgress`)
- `/portrait` — M4 constructed self-portrait + recompose
- `/experiment` — M5 pick one sentence
- `/follow-up` — M6 later-transcript check

Steps after Frame are gated by `useRequireAnalysis()` (redirects to `/` when there is no analysis); the `Stepper` locks them until an analysis exists.

**`src/components/meetingmirror/`** — presentational components, each consuming the context: `lib.ts` (STEPS, IPA/TKI helpers), `primitives.tsx`, `Stepper.tsx`, `StepNav.tsx`, `sections.tsx` (`FrameForm`, `MirrorPanel`, `MomentStrip`, `MomentCard`, `ReflectionPanel`, `PortraitPanel`, `ExperimentPanel`, `FollowUpPanel`, …).

## Key Design Constraints

- No personality scores or fixed-trait labels. Feedback must be behavior-level and grounded in transcript evidence.
- `internalAnalysis` fields on `Episode` are for prototype debugging only — they should not surface in a production UI.
- The `analysisJsonSchema` uses `additionalProperties: false` and `strict: true`; any schema change must be mirrored in the `AnalysisResult` TypeScript type.
