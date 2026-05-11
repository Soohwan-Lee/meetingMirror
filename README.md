# MeetingMirror

MeetingMirror is a research prototype that reframes post-meeting interpersonal feedback as a **scaffolded self-construction task**, not a verdict-delivery task. From a single meeting transcript and one named focus person, the system produces two parallel artifacts the user works with side-by-side: a brutally honest mirror (inspired by David Lee's LinkedIn post asking for direct collaboration feedback), and an evidence-linked collaborator portrait the user actively constructs by accepting, revising, or rejecting each AI reading.

The current implementation is a Vercel-ready Next.js prototype. It calls OpenAI when `OPENAI_API_KEY` is configured and falls back to deterministic mock analysis when no key is available.

## Documents

- [PRD](docs/PRD.md)
- [Rough idea note](roughIdeaNote.md)

## Research Contribution

MeetingMirror's contribution is not a new LLM algorithm. Prior HCI/CSCW work on AI meeting feedback either optimizes for productivity artifacts (summaries, action items — Otter, Fellow, Read.ai), gives feedback from shallow behavioral metrics (speaking time, sentiment — tAIfa [CHIWORK '25], Emily / Observe-Ask-Intervene [CHI '25, '26]), or trains conflict skills through simulated scenarios decoupled from the user's actual meeting (Rehearsal [CHI '24]). Each of these hands the user a settled AI reading. None scaffold the user *constructing* their own interpretation.

MeetingMirror's contribution is threefold: (1) **reframe** post-meeting interpersonal feedback as a self-construction task where the LLM is an interactive scaffold for memory recall and intent disclosure rather than an answer engine; (2) **operationalize** a three-layer social-psychology mechanism inside the scaffold — Interaction Process Analysis (Bales, 1950), Thomas-Kilmann Conflict Modes (Thomas & Kilmann, 1974), Feedback Intervention Theory (Kluger & DeNisi, 1996) — to keep interpretations grounded and delivery safe **without exposing theory labels** to the user; (3) **link every claim** in the constructed portrait back to a specific meeting moment the user confirmed, making the feedback both auditable and individually owned. The pattern mirrors CareerCraft (CHI 2026) in shape — earning a contribution despite being "just an LLM wrapper" by reframing a verdict problem as a self-construction problem — without copying its content.

## Core Concept (6 modules)

1. **M1 · Frame** — name the focus person, paste a speaker-labeled transcript, optionally add meeting context (goal, role, hierarchy).
2. **M2 · Surface moments** — `POST /api/analyze` returns 3–6 interpretation-worthy moments, the David-Lee `personalAdvice` mirror, a seed `collaboratorPortrait`, and 2–4 seed `experiments`. Every portrait bullet links to specific moment ids.
3. **M3 · Interpret** — for each moment, pick a stance (Accept / Revise / Reject) and optionally add intent context. `POST /api/refine` (mode: `refine-moment`) honors the stance.
4. **M4 · Self-portrait** — after touching 2+ moments, "Recompose with my interpretations" calls `POST /api/refine` (mode: `recompose-portrait`) and rebuilds the portrait from confirmed interpretations only.
5. **M5 · Experiment** — pick one literal sentence to try in the next meeting. Each experiment is tied to specific moments + a portrait bullet category.
6. **M6 · Follow up** — paste a later transcript. `POST /api/follow-up` reports whether the committed sentence appeared, supplies evidence quotes, and emits a small portrait delta.

The mirror (`personalAdvice`) and the constructed portrait (`collaboratorPortrait`) sit side-by-side in the sidebar. The mirror is the unfiltered direct answer; the portrait is what the user builds. Theory names (IPA, TKI, FIT) appear only in the labeled `InteractionDynamicsPanel` debug surface — never in user-facing prose.

## Proposed Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- OpenAI Responses API (strict JSON schema)
- Model: `gpt-5.4-mini`
- Vercel deployment

## Local Development

```bash
npm install
cp .env.example .env.local
# add OPENAI_API_KEY to .env.local
npm run dev
```

Open `http://localhost:3000`.

Without `OPENAI_API_KEY`, the app still runs with deterministic mock analysis — every module (analyze, refine-moment, recompose-portrait, follow-up) has a mock path so the full pipeline is testable.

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
