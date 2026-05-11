# PRD: MeetingMirror

## 1. Product Summary

MeetingMirror is a research prototype that reframes post-meeting interpersonal feedback as a **scaffolded self-construction task**, not a verdict-delivery task. From a single meeting transcript and one named focus person, the system produces two parallel artifacts the user works with side-by-side:

1. **The mirror** — a brutally honest direct answer in the spirit of David Lee's LinkedIn post: am I easy to work with, do I listen, what is my communication style, what impact do I have, do I show leadership, what is my strongest asset, biggest risk, and one thing to try (stored as `personalAdvice`).
2. **The constructed self-portrait** — evidence-anchored behavior moments where the user actively edits, confirms, or rejects the system's reading. From those user-confirmed readings, the system composes an evidence-linked collaborator portrait and proposes literal next-meeting sentences tied back to the specific moments that motivated them (stored as `collaboratorPortrait` + `experiments`).

The mirror is what the user came for. The portrait is what gets built together. The portrait depends on the user's interpretation moves, not just the LLM's; nothing is settled until the user touches it.

The system runs as a single-page Next.js prototype, deployable to Vercel. With an `OPENAI_API_KEY` it calls `gpt-5.4-mini` through the Responses API with strict JSON-schema output; without a key it falls back to deterministic mock analysis so the full flow remains testable.

## 1.5 Contribution

MeetingMirror's contribution is not a new LLM algorithm. Prior HCI/CSCW work on AI meeting feedback either (a) optimizes for *productivity artifacts* — summaries, action items, task assignment (Otter, Fellow, Read.ai); (b) gives feedback from *shallow behavioral metrics* — speaking time, sentiment, linguistic-style matching (tAIfa [CHIWORK '25], Emily / Observe-Ask-Intervene [CHI '25, '26]); or (c) trains conflict skills through *simulated* scenarios decoupled from a user's actual meeting (Rehearsal [CHI '24]). MeetingMirror's contribution is threefold:

1. **Reframe**: post-meeting interpersonal feedback is recast as a self-construction task. The LLM is positioned as an interactive scaffold for memory recall and intent disclosure, not an answer engine that hands the user a verdict.
2. **Mechanism**: a three-layer social-psychology mechanism is operationalized inside the scaffold and **never named to the user**: Interaction Process Analysis (Bales, 1950) classifies move types per moment, Thomas-Kilmann Conflict Modes (Thomas & Kilmann, 1974) characterize the dyad-level response in latent-conflict moments, and Feedback Intervention Theory (Kluger & DeNisi, 1996) governs the rhetorical form of every user-visible string so feedback stays at the behavior/task level and away from self-trait labels that trigger defensiveness.
3. **Evidence linking**: every claim in the constructed portrait carries an `evidenceMomentIds` link back to a specific moment the user confirmed, making the feedback both auditable and individually owned.

The pattern mirrors CareerCraft (CHI 2026) in shape — an LLM-wrapper system that earned a contribution by reframing a verdict problem (job matching) as a self-construction problem (career profile assembly) — without copying its content or modules. MeetingMirror imports the pattern, not the product.

## 2. Problem

Most AI meeting tools focus on **productivity outputs**: summaries, action items, task assignment, speaking time, or participation balance. These are useful, but they do not help one person understand how they showed up as a collaborator.

Recent HCI/CSCW work has moved closer to interpersonal feedback, but four gaps remain:

- **Productivity-AI gap**: Otter, Fellow, Read.ai and similar systems optimize for meeting artifacts (summaries, action items), not collaborator self-understanding.
- **Shallow-metric gap**: tAIfa [CHIWORK '25] and Emily / Observe-Ask-Intervene [CHI '25, '26] surface speaking-time balance, sentiment, and linguistic-style matching — none of which answer "what is my impact on others, and why."
- **Simulation gap**: Rehearsal [CHI '24] teaches conflict skills in simulated scenarios, not against the user's own meeting history.
- **Verdict-not-scaffold gap**: every system above (and most generic LLM "give me feedback on this transcript" prompts) hands the user a settled reading. None scaffold the user *constructing* their own interpretation. Settled AI readings are easy to rationalize away when they sting; constructed interpretations are harder to dismiss because the user co-built them.

Users typically want to know: Am I easy to work with? Do I listen? What is my communication style? What effect do I have on others? Do I show leadership? What is my biggest strength and risk as a collaborator? What is one concrete thing to try next meeting?

Direct AI feedback can easily become threatening or reductive. A system that says "you are dominant" or "you avoid conflict" is likely to trigger defensiveness (Feedback Intervention Theory; Kluger & DeNisi, 1996). MeetingMirror keeps the directness of David Lee's original prompt — preserved as the `personalAdvice` mirror — and surrounds it with an interpretation scaffold so the user does not have to accept any single AI reading as settled truth.

## 3. Target Users

- Researchers and students running collaborative project meetings.
- Startup or product teams that want better collaboration habits.
- Managers or facilitators who want private reflection without turning meetings into performance surveillance.
- Individuals preparing for leadership, facilitation, or team collaboration roles.

The MVP should optimize for private, individual post-meeting coaching for one named focus person, not manager evaluation.

## 4. MVP Goals

The MVP should allow a user to:

1. Enter the focus person's name.
2. Paste or upload a speaker-labeled meeting transcript.
3. Run AI analysis to generate direct personal collaboration advice for that focus person.
4. Review evidence-backed feedback cards for selected episodes involving or affecting the focus person.
5. Confirm, correct, or add missing context to the AI interpretation.
6. Select a next-meeting micro-behavior goal.
7. View a follow-up page that can compare a later transcript against the selected goal.

## 5. Non-Goals

The MVP will not include:

- Real-time meeting intervention.
- Video, gaze, facial expression, or body posture analysis.
- Employee performance scoring.
- Manager-facing dashboards.
- Personality diagnosis.
- Automatic labeling such as "Shaper", "Competing style", or "poor listener".
- Multi-tenant enterprise authentication.
- **A settled AI verdict the user must accept.** The constructed portrait depends on the user's interpretation moves; only moments the user accepted or revised contribute to the recomposed portrait. Rejected readings are dropped from the evidence pool, not argued with.

## 6. Core User Flow

The flow is six named modules, each a step in the horizontal stepper. The first three replace the previous "Transcript / Episode detection / Reflection" steps; M4 is new (the constructed portrait); M5–M6 replace "Micro-goal / Follow-up."

### M1 — Frame (set the lens)

The user names the focus person, pastes (or uploads) a speaker-labeled transcript, and optionally adds meeting context (meeting goal, focus person's role / hierarchy). Context fields flow into the analysis prompt to inform the FIT-style framing (a junior in a senior-led meeting receives a differently-toned set of bullets than the meeting lead).

### M2 — Surface moments

POST `/api/analyze` returns: 3–6 interpretation-worthy moments (Episodes), a `personalAdvice` mirror (the David-Lee-style direct answer), a seed `collaboratorPortrait` (evidence-linked bullets), and 2–4 seed `experiments` (literal next-meeting sentences). Every portrait bullet must include `evidenceMomentIds` pointing at episode ids in the same response.

Each moment card carries: timestamp range, transcript excerpt, system observation, possible team impact, confidence note, reflection question, selectable response options, free-text context box. The tone is behavior-level and meeting-specific.

Bad:
> You are hard to work with because you dominate the conversation.

Good:
> In this moment, you moved the discussion back to your original proposal within about one minute after a concern was raised. That likely helped the team decide faster, but it may also have made the concern feel less worth exploring.

### M3 — Interpret (the construction step)

For each moment the user picks a **stance** — Accept / Revise / Reject — and may add free-text intent context the transcript cannot show. POST `/api/refine` with `mode: "refine-moment"` returns refined observation, impact, micro-behavior suggestions, dyad pattern, and confidence — honoring the stance:
- Accepted → narrow to confirm.
- Revised → integrate intent without erasing transcript evidence.
- Rejected → soften and acknowledge the original reading was off.

### M4 — Self-portrait (compose)

When the user has touched 2+ moments, a "Recompose with my interpretations" button appears on the portrait panel. POST `/api/refine` with `mode: "recompose-portrait"` returns a new `collaboratorPortrait` + `experiments` array built only from accepted/revised interpretations; bullets whose only evidence is a rejected moment are dropped.

The portrait sits in the sidebar alongside `personalAdvice`. The mirror does not change with recompose — it is the unfiltered direct answer. The portrait is the constructed artifact and recomposes as the user works.

### M5 — Experiment (pick one sentence)

Experiments are top-level objects, each carrying a literal sentence to say next meeting, `motivatedByMomentIds`, a `motivatedByPortraitBullet` category, and an `expectedDyadicShift` in plain prose. The user picks one (or clears the choice). The chosen experiment id becomes the target for M6.

### M6 — Follow up

POST `/api/follow-up` takes the chosen experiment + a later transcript and returns: `appeared` (boolean), 0–3 `evidenceQuotes`, a `reflectionPrompt`, and a `portraitDelta` (additions to strengths/blindSpots + a one-sentence note).

## 7. AI Analysis Pipeline

The pipeline is implemented as three API routes plus a single-page UI. Each route uses the OpenAI Responses API with `text.format.type = "json_schema"` and `strict: true`. Mock fallback runs deterministically when `OPENAI_API_KEY` is absent.

### Endpoints

| Endpoint | Mode | In | Out |
|---|---|---|---|
| `POST /api/analyze` | (single) | transcript, focus person, optional context | full `AnalysisResult`: personalAdvice + collaboratorPortrait + experiments + episodes + teamPattern |
| `POST /api/refine` | `refine-moment` | one episode + stance + chosen response + intent | refined observation, impact, micro-behavior suggestions, dyad pattern, confidence |
| `POST /api/refine` | `recompose-portrait` | all episodes + user interpretations + current portrait + current experiments | new collaboratorPortrait + new experiments |
| `POST /api/follow-up` | (single) | chosen experiment + later transcript | appeared, evidenceQuotes, reflectionPrompt, portraitDelta |

### Theory operationalization (internal only)

Three social-psychology layers are wired into the prompts and `internalAnalysis` fields. **None of these names appear in any user-visible string.**

1. **IPA — Interaction Process Analysis** (Bales, 1950): classify the focus person's turn types in each episode. 8-value enum (`ipaFunctions`): `agreement | tension-relief | proposal | opinion | information | objection | question | silence`.
2. **TKI — Thomas-Kilmann Conflict Modes** (Thomas & Kilmann, 1974): classify the focus person's response mode in each latent-conflict moment. 6-value enum (`tkiMode`): `competing | collaborating | compromising | avoiding | accommodating | mixed`. The dyad-level pattern is described in `tkiDyadPattern` as plain prose.
3. **FIT — Feedback Intervention Theory** (Kluger & DeNisi, 1996): governs every user-visible string. Behavior-level, meeting-specific, second-person, no fixed traits.

**Belbin role taxonomy** is intentionally dropped from the prototype. The role-signature intuition lives inside `collaboratorPortrait.signature` as prose ("you operated as the team's pace-setter") without role labels.

### Configuration

- Model: `gpt-5.4-mini`
- Environment variable: `OPENAI_API_KEY`
- Deployment: Vercel serverless route
- Fallback: no API key → `createMockAnalysis()` for `/api/analyze`, `mockRefineMoment` / `mockRecomposePortrait` for `/api/refine`, `mockFollowUp` for `/api/follow-up`. All mocks are deterministic and exercise the same schema.

## 8. Suggested JSON Shape

`internalAnalysis` uses strict enums derived from IPA and TKI theory. These values are used internally by the analysis pipeline and the Interaction Dynamics debug panel — they are never surfaced as theory labels in user-facing prose.

**IPA functions** (`ipaFunctions`): `agreement` | `tension-relief` | `proposal` | `opinion` | `information` | `objection` | `question` | `silence`

**TKI modes** (`tkiMode`): `competing` | `collaborating` | `compromising` | `avoiding` | `accommodating` | `mixed`

**Portrait bullet categories** (`motivatedByPortraitBullet`): `signature` | `strengths` | `pressures` | `blindSpots`

```json
{
  "meetingTitle": "Pilot Study Direction Meeting",
  "focusPerson": "Soohwan",
  "inspiredBy": "David Lee LinkedIn post on brutally realistic interpersonal feedback",
  "summary": "Suhwan converged the room toward option A; alternatives and concerns softened within one turn of his timeline framing.",
  "personalAdvice": {
    "headline": "You create momentum, but may compress dissent too quickly.",
    "easyToWorkWith": "Generally yes when the team needs direction, but less so when others need space to develop concerns.",
    "listening": "You acknowledge concerns, but the transcript shows limited exploration before returning to your preferred path.",
    "communicationStyle": "Fast, directive, and decision-oriented.",
    "impactOnOthers": "Others tend to align quickly after you restate timeline or direction constraints.",
    "leadershipSignal": "Strong ownership and momentum; needs more deliberate dissent-checking.",
    "strongestAsset": "You help the team converge and avoid drift.",
    "biggestRisk": "You may make unresolved concerns disappear by moving quickly.",
    "oneThingToTry": "Before closing a decision, ask whether the concern is a blocker or a manageable risk."
  },
  "collaboratorPortrait": {
    "headline": "In this meeting you operated as the team's pace-setter — fast on convergence, light on dissent exploration.",
    "signature": "You drove proposals and reframed concerns into next-step problems, keeping the meeting on a single decision track from minute one to close.",
    "strengths": [
      { "text": "Converts ambiguity into a concrete direction within minutes.", "evidenceMomentIds": ["episode-1"] }
    ],
    "pressures": [
      { "text": "Alternative proposals soften within one turn after your timeline framing.", "evidenceMomentIds": ["episode-2"] }
    ],
    "blindSpots": [
      { "text": "Quieter participants entering the conversation may not land their thought before the floor shifts.", "evidenceMomentIds": ["episode-3"] }
    ],
    "openQuestions": [
      "Of the three moments where a concern softened, which one would you re-do if you could?"
    ]
  },
  "experiments": [
    {
      "id": "experiment-1",
      "sentence": "Before we close, I want to spend 30 seconds on whether that concern is a blocker or a manageable risk.",
      "motivatedByMomentIds": ["episode-1"],
      "motivatedByPortraitBullet": "pressures",
      "expectedDyadicShift": "Holds the room open long enough for the analytical voice to land, without giving up your convergence speed."
    }
  ],
  "episodes": [
    {
      "id": "episode-1",
      "timestampStart": "18:02",
      "timestampEnd": "19:12",
      "title": "Fast convergence after a risk concern",
      "participants": ["Suhwan", "Jisu", "Minjun", "Hyunah"],
      "excerpt": "...",
      "observation": "A concern was raised and the conversation returned to the original proposal quickly.",
      "possibleImpact": "The team moved quickly, but the concern may not have been fully explored.",
      "reflectionQuestion": "Soohwan, what was your intention in this moment?",
      "responseOptions": [
        "I felt the issue had already been discussed.",
        "I wanted to keep the meeting moving because of time pressure.",
        "I did not think the concern was important.",
        "Looking back, I could have explored it more."
      ],
      "microBehaviorSuggestions": [
        "Can we do a 30-second blocker check before deciding?",
        "Let's capture this as a risk before moving on."
      ],
      "internalAnalysis": {
        "ipaFunctions": ["proposal", "opinion", "question"],
        "tkiMode": "competing",
        "tkiDyadPattern": "Competing → Avoiding: focus person restated direction after concern; other did not push further.",
        "confidence": "medium"
      }
    }
  ],
  "teamPattern": {
    "strength": "...",
    "risk": "...",
    "experiment": "..."
  },
  "modelUsed": "gpt-5.4-mini",
  "usedMock": false
}
```

## 9. Technical Stack

Use a Vercel-friendly stack:

- Framework: Next.js App Router
- Language: TypeScript
- Styling: Tailwind CSS
- UI: shadcn/ui or simple accessible custom components
- AI: OpenAI Responses API from a Next.js server route
- Model: `gpt-5.4-mini`
- State: React state for MVP
- Persistence: optional localStorage for saved goals
- Deployment: Vercel

Future extension:

- Supabase for accounts and saved analyses
- Postgres for longitudinal meeting history
- File storage for transcript uploads
- Background jobs for long transcript analysis

## 10. Pages and Components

The app is **single-page** (no routing layer). The six modules render in two regions of the same page:

- Sidebar: M1 (frame input) → `PersonalAdvicePanel` (mirror) → `CollaboratorPortraitPanel` (constructed portrait + recompose) → `TeamPattern` (lightweight team signal).
- Workspace: M2 moment strip nav → `MomentCard` (with Accept / Revise / Reject stance buttons) → `ReflectionPanel` (M3 — interpret) and `ExperimentPanel` (M5 — pick one sentence), side-by-side at `lg` breakpoint → `FollowUpPanel` (M6).

Component map:

- `Home` (page.tsx) — orchestrates state and pipeline calls.
- `PersonalAdvicePanel` — David-Lee-style mirror; reads `analysis.personalAdvice`.
- `CollaboratorPortraitPanel` — reads `analysis.collaboratorPortrait`; renders Signature / Strengths / Pressures / Blind spots / Open questions with evidence chips; exposes "Recompose with my interpretations" button when ≥2 moments are touched.
- `AnalysisWorkspace` — wraps M2 nav + M3 + M5 + M6.
- `MomentCard` — title, timestamp, transcript excerpt, observation, possible impact + Accept / Revise / Reject stance buttons + `InteractionDynamicsPanel` (internal debug).
- `ReflectionPanel` (M3) — reflection question, response options, free-text context, "Save my interpretation."
- `ExperimentPanel` (M5) — experiments tied to the active moment + commit-to-one.
- `FollowUpPanel` (M6) — chosen experiment + later transcript + `/api/follow-up` result.
- `InteractionDynamicsPanel` — labeled "internal · debug"; the only surface where IPA/TKI names appear, intended for prototype demos.

## 11. Privacy and Safety Requirements

- Default to private individual reflection.
- Do not create team or manager dashboards in MVP.
- Do not produce personality labels or collaboration scores.
- Make advice direct, but require concrete evidence from transcript episodes.
- Focus on the named person only; do not generate unsolicited advice for all participants.
- Clearly state that transcript-only analysis can miss context.
- Allow users to correct AI interpretations.
- Avoid definitive claims when confidence is low.
- Do not store transcripts by default unless the user explicitly saves them.
- `.env` and API keys must never be committed.

## 12. Acceptance Criteria

MVP acceptance criteria:

- User can paste a transcript, name a focus person, and run analysis.
- App calls `gpt-5.4-mini` through a server route when `OPENAI_API_KEY` is configured; falls back to deterministic mock analysis otherwise.
- `/api/analyze` returns the David-Lee mirror (`personalAdvice`), a seed `collaboratorPortrait` with `evidenceMomentIds` on every bullet, and at least 2 `experiments` each linking to a moment and a portrait bullet category.
- Every bullet in `collaboratorPortrait.strengths`, `pressures`, and `blindSpots` carries at least one `evidenceMomentIds` entry pointing at an episode id in the same response.
- Each moment exposes Accept / Revise / Reject stance buttons; the stance gates the "Save my interpretation" button.
- `/api/refine` with `mode: "refine-moment"` honors stance — accepted narrows, revised integrates intent, rejected softens.
- `/api/refine` with `mode: "recompose-portrait"` drops bullets whose only evidence is a rejected moment and returns a new `experiments` array.
- User can commit one `chosenExperimentId`; `/api/follow-up` returns `appeared`, `evidenceQuotes`, `reflectionPrompt`, and `portraitDelta`.
- No theory labels (IPA, TKI, FIT, Belbin, "Shaper", "Competing", etc.) appear in any user-visible string outside the labeled `InteractionDynamicsPanel` debug surface.
- App deploys to Vercel using `OPENAI_API_KEY` as the only required environment variable.

## 13. Milestones

### Milestone 1: Static Prototype

- Build transcript input UI.
- Use mock analysis data.
- Render feedback cards and goal picker.

### Milestone 2: LLM Analysis

- Add server route for OpenAI analysis with `gpt-5.4-mini`.
- Return structured JSON.
- Add error handling and loading states.

### Milestone 3: Reflection Loop

- Add user confirmation/correction.
- Regenerate or revise feedback after user context.
- Save micro-behavior goal.

### Milestone 4: Follow-Up

- Add follow-up transcript input.
- Check whether selected goal appeared.
- Generate short reflection summary.

## 14. Research Alignment

This product implements a focused subset of the four-layer framework in `roughIdeaNote.md`. The current revision intentionally drops Belbin (Layer 2 in the rough note) and folds the role-signature intuition into `collaboratorPortrait.signature` prose — no role labels surface in user-visible text. The remaining three layers (IPA / TKI / FIT) drive the analysis pipeline as described in §7.

The research claim has three parts:

1. **Reframing.** Post-meeting interpersonal feedback is recast as a self-construction task. The LLM is positioned as a scaffold for memory recall, intent disclosure, and self-interpretation rather than an answer engine. The mirror (`personalAdvice`) preserves the directness of David Lee's original LinkedIn prompt; the portrait (`collaboratorPortrait`) is what the user actively constructs.
2. **Theory operationalization.** Three social-psychology layers are operationalized inside the scaffold and **never named to the user**: IPA classifies move types (8-value enum on every episode), TKI characterizes dyad-level conflict response (6-value enum + prose dyad pattern), FIT governs the rhetorical form of every user-visible string.
3. **Evidence linking.** Every claim in the constructed portrait carries `evidenceMomentIds` linking back to a specific moment the user confirmed, making the feedback both auditable and individually owned. Rejected moments are dropped from the evidence pool on recompose; settled AI readings are not.

The system positions itself against four prior gaps in HCI/CSCW AI-meeting work — productivity-AI (Otter, Fellow, Read.ai), shallow-metric (tAIfa [CHIWORK '25], Emily / Observe-Ask-Intervene [CHI '25, '26]), simulation (Rehearsal [CHI '24]), and verdict-not-scaffold (all of the above). The contribution pattern follows CareerCraft (CHI 2026) in shape — reframing a verdict problem as a self-construction problem — without copying its modules.
