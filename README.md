# MeetingMirror

MeetingMirror is a research prototype for AI-mediated meeting reflection. It helps users review concrete interaction episodes from meeting transcripts, add missing context, and choose small behavior goals for future meetings.

The current implementation is a Vercel-ready Next.js prototype with deterministic mock analysis.

## Documents

- [PRD](docs/PRD.md)
- [Rough idea note](roughIdeaNote.md)

## Proposed Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Mock analysis API route, designed to be replaced by an OpenAI API server route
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
npm run dev
```

Open `http://localhost:3000`.

## Verification

```bash
npm run lint
npm run build
```
