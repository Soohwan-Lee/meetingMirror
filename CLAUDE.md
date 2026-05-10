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

Single-page Next.js App Router app. All logic lives in two files:

**`src/lib/meetingmirror.ts`** — shared domain layer (imported by both the page and the API route):
- `AnalysisResult` / `Episode` / `PersonalAdvice` types
- `analysisJsonSchema` — strict JSON Schema passed to OpenAI Responses API for structured output
- `createMockAnalysis()` — deterministic fallback used when no API key is set or OpenAI fails
- `normalizeAnalysis()` — stamps `modelUsed` and `usedMock` onto any result
- `sampleTranscript` — pre-loaded demo transcript

**`src/app/api/analyze/route.ts`** — POST handler:
- Calls OpenAI Responses API (`gpt-5.4-mini`) with `text.format.type = "json_schema"` for structured output
- Falls back to `createMockAnalysis()` when `OPENAI_API_KEY` is absent or the request fails
- Returns a 502 with a `fallback` field on OpenAI errors so the client can degrade gracefully

**`src/app/page.tsx`** — entire client UI (`"use client"`):
- Five-step flow: Transcript → Episode detection → Reflection → Micro-goal → Follow-up
- `ReflectionState` keyed by episode ID tracks `response`, `context`, and `goal` per episode
- Components: `PersonalAdvicePanel`, `TeamPattern`, `AnalysisWorkspace`, `FeedbackCard`, `ReflectionPanel`, `GoalPanel`, `FollowUpPanel`
- No routing — the whole app is one page

## Key Design Constraints

- No personality scores or fixed-trait labels. Feedback must be behavior-level and grounded in transcript evidence.
- `internalAnalysis` fields on `Episode` are for prototype debugging only — they should not surface in a production UI.
- The `analysisJsonSchema` uses `additionalProperties: false` and `strict: true`; any schema change must be mirrored in the `AnalysisResult` TypeScript type.
