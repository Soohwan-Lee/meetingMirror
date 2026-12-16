# MeetingMirror

MeetingMirror is a research prototype that reframes post-meeting interpersonal reflection as **self-calibration rather than AI verdict-reading**. Instead of handing you a multi-card AI report right away, MeetingMirror asks what you remember first, then overlays your memory against a multi-track **musical-score timeline** of the actual meeting transcript (verbatim turns, interruptions, and quick concessions) so you discover intent–impact blind spots yourself.

The current implementation is a Vercel-ready Next.js App Router prototype. It calls OpenAI (`gpt-5.4-mini` via the Responses API with strict JSON schema) when `OPENAI_API_KEY` is configured and falls back to a deterministic, perspective-aware mock engine when no key is set.

## Documents

- [PRD](docs/PRD.md)
- [Rough idea note (archive)](roughIdeaNote.md)

## Research Positioning

Prior AI meeting feedback systems typically optimize for productivity artifacts (Otter, Fellow, Read.ai), surface shallow speaking-time/sentiment metrics (tAIfa [CHIWORK '25], Emily / Observe-Ask-Intervene [CHI '25, '26]), simulate conflict decoupled from the user's real history (Rehearsal [CHI '24]), or deliver settled LLM verdicts upfront.

MeetingMirror's **Calibration Mirror** architecture makes three core shifts:

1. **Predict-then-Reveal Calibration**: Before seeing any AI interpretation, the user records how they experienced the meeting (how often concerns closed quickly, who sounded constrained, intended stance, and pinned tense moments on a blind timeline). The mirror then surfaces the **expectation–evidence gap** rather than an uncontextualized AI lecture.
2. **Musical-Score Meeting Timeline + Verbatim Evidence**: Instead of hiding dialogue behind third-person summary cards, MeetingMirror parses turns (`src/lib/transcript.ts`), renders a multi-speaker score with interruption (`+2s`) and brief-concession visual cues, and overlays the user's pins against transcript evidence.
3. **Accountable Evidence Negotiation & Lean Carry-Forward**: On each moment, the user pairs verbatim turns with their own stance (`confirmed` / `intent-gap` / `contested`) without erasing transcript evidence, recomposes an evidence-linked collaborator portrait, edits a concrete **If–Then trigger** (`When ... → Then say ...`), and closes the loop with a lightweight 30-second post-meeting check-in (plus optional follow-up transcript check).

Theory layers (Interaction Process Analysis [Bales, 1950], Thomas-Kilmann Conflict Modes [Thomas & Kilmann, 1974], Feedback Intervention Theory [Kluger & DeNisi, 1996]) operate internally and remain collapsed inside `InteractionDynamicsPanel` — never exposed as trait verdicts in user-facing copy.

## Core Flow (4 Steps)

1. **1 · Setup (`/`)** — Paste or `.txt`-upload a speaker-labeled transcript (or choose one of two bilingual presets), pick the focus person from live parsed speakers, and optionally add meeting goal / role / hierarchy. Moving to Predict launches `/api/analyze` silently in the background while keeping results sealed.
2. **2 · Predict (`/predict`)** — Record pre-reveal recall across three lightweight questions and pin 1–3 tense or uneasy turns directly on a blind conversation score.
3. **3 · Mirror (`/mirror`)** — View the calibration gap strip (recall vs. transcript signals), inspect the dual-layer musical-score timeline (`Overlay both` / `My pins only` / `Transcript signals only`), read verbatim dialogue threads, and annotate moments (`POST /api/refine`, `mode: "refine-moment"`).
4. **4 · Carry forward (`/takeaway`)** — Recompose the evidence-linked collaborator portrait (`POST /api/refine`, `mode: "recompose-portrait"`), customize and copy an **If–Then next-meeting trigger**, log a 30-second post-meeting check-in, or optionally verify against a later transcript (`POST /api/follow-up`).

## Stack

- Next.js App Router (TypeScript)
- Tailwind CSS v4
- OpenAI Responses API (`gpt-5.4-mini`, strict JSON schema)
- Deterministic local fallback (`src/lib/meetingmirror.ts` + `src/lib/transcript.ts`)
- Bilingual UI & analysis (`KOR` / `ENG`)

## Local Development

```bash
npm install
cp .env.example .env.local
# optionally add OPENAI_API_KEY to .env.local
npm run dev
```

Open `http://localhost:3000`. Without `OPENAI_API_KEY`, every route and endpoint (`analyze`, `refine`, `follow-up`) runs deterministically on local transcript parsing.

## Verification

```bash
npm run lint
npm run build
```
