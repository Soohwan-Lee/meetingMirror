# Meeting Mirror

Meeting Mirror is an HCI research prototype for reflecting on how a person shows up across meetings. It takes already-speaker-labeled transcripts, produces a grounded post-meeting read, and accumulates those reads into a calm longitudinal mirror: what repeats, where it changes, and one small thing worth testing next.

## Model

The prototype is organized around three moments:

- **Before**: choose a lightweight intention for the next meeting based on recent reads.
- **During**: keep that intention visible without pretending to provide live coaching.
- **After**: paste a speaker-labeled transcript and receive a post-read card with the pattern, evidence, trade-off, and one thing to watch.

Over time, post-read cards feed the Meeting Mirror view. The accumulated view is narrative rather than a dashboard: it names the recurring pattern, contrasts it across meeting types, notes whether intentions appear to shift anything, and suggests the next thing to test.

## Tech

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- OpenAI Responses API with strict JSON schema
- Model: `gpt-5.4-mini`
- Deterministic mock fallback when `OPENAI_API_KEY` is not configured

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment

Create `.env.local` when you want model-backed reads:

```text
OPENAI_API_KEY=...
```

`OPENAI_API_KEY` is optional. Without it, the app still runs end to end with deterministic mock post-reads and Meeting Mirror synthesis.

## V1 Scope

Meeting Mirror v1 assumes transcripts are already speaker-labeled, for example:

```text
[00:31] Ethan: I think we ship it now.
[00:52] Clara: I'd feel better after one more usability test.
```

The prototype does not do diarization, meeting capture, calendar integration, or live transcript ingestion. It is intended for HCI study use, not production performance management.

## First-time guidance

The UI stays deliberately light but self-explanatory: a "How it works" strip on the landing page, one-line notes under each screen, and small `?` hints (`src/components/Hint.tsx`) that explain why each step and each part of the post-read card exists. Everything is available in English and Korean via the header toggle.

## Archive

The original single-session MeetingMirror prototype (IPA/TKI, `/mirror` `/moments` `/portrait` `/experiment` `/follow-up`) is preserved and excluded from the build:

- [`archive/legacy-v1/`](archive/legacy-v1) — superseded prototype
- [PRD](docs/PRD.md) · [Rough idea note](roughIdeaNote.md) — earlier research notes

## Verification

```bash
npm run lint
npm run build
```
