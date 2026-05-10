# MeetingMirror

MeetingMirror is a research prototype for AI-mediated meeting reflection. It helps users review concrete interaction episodes from meeting transcripts, add missing context, and choose small behavior goals for future meetings.

The current implementation is a Vercel-ready Next.js prototype. It calls OpenAI when `OPENAI_API_KEY` is configured and falls back to deterministic mock analysis when no key is available.

## Documents

- [PRD](docs/PRD.md)
- [Rough idea note](roughIdeaNote.md)

## Proposed Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- OpenAI Responses API server route
- Model: `gpt-5.4-mini`
- Vercel deployment

## Core Concept

MeetingMirror should avoid scoring or personality labeling. The intended flow is:

1. Paste or upload a meeting transcript.
2. Detect important interaction episodes.
3. Show behavior-level feedback cards.
4. Ask the user to confirm, correct, or add context.
5. Suggest a next-meeting micro-behavior goal.
6. Follow up after a later meeting.

## Local Development

```bash
npm install
cp .env.example .env.local
# add OPENAI_API_KEY to .env.local
npm run dev
```

Open `http://localhost:3000`.

Without `OPENAI_API_KEY`, the app still runs with mock analysis.

## Vercel Environment Variables

Set this in Vercel project settings:

```text
OPENAI_API_KEY=...
```

## Verification

```bash
npm run lint
npm run build
```
