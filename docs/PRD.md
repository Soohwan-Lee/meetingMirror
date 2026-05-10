# PRD: MeetingMirror

## 1. Product Summary

MeetingMirror is a lightweight web prototype that gives one focus person direct but behavior-grounded advice about their meeting and collaboration style from meeting transcripts. If the focus person is Soohwan, the system should answer questions like: Is Soohwan easy to work with? Does he listen? What is his communication style? What impact does he have on others? What is his biggest strength, biggest risk, and one concrete way to become a better collaborator?

The product is inspired by a LinkedIn post by David Lee that asked for brutally realistic interpersonal feedback based on meeting evidence. MeetingMirror should preserve that directness while avoiding reductive personality labels or collaboration scores. It identifies concrete interaction episodes, asks the focus person to confirm or correct the AI interpretation, and helps them choose one micro-behavior goal for the next meeting.

The initial version should be simple enough to deploy on Vercel and use with pasted or uploaded text transcripts.

## 2. Problem

Most AI meeting tools focus on productivity outputs: summaries, action items, task assignment, speaking time, or participation balance. These are useful, but they do not help one person understand how they showed up as a collaborator in a meeting.

Users often want to know:

- Am I easy to work with?
- Do I listen well?
- What is my communication style in this meeting?
- What effect do I seem to have on other people?
- Do I show leadership potential, and where does it break down?
- What is my biggest strength and biggest weakness as a collaborator?
- What is one concrete behavior I can try in the next meeting?

Direct AI feedback can easily become threatening or reductive. A system that says "you are dominant" or "you avoid conflict" is likely to trigger defensiveness. The product should instead give clear personal advice while grounding every claim in meeting-specific behavior.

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

## 6. Core User Flow

### 6.1 Create Analysis

1. User opens the app.
2. User enters the focus person's name, such as "Soohwan".
3. User pastes a transcript or uploads a `.txt` file.
4. User optionally enters meeting context:
   - meeting goal
   - participant names
   - known role or hierarchy notes
5. User starts analysis.
6. System returns a personal advice summary and 3-6 feedback-worthy episodes.

### 6.2 Review Feedback Card

Each feedback card includes:

- timestamp range
- transcript excerpt
- system observation
- possible team impact
- confidence or uncertainty note
- reflection question
- selectable user response options
- free-text context box

The tone must be behavior-level and meeting-specific.

Bad:

> You are hard to work with because you dominate the conversation.

Good:

> In this episode, you moved the discussion back to your original proposal within about one minute after a concern was raised. That likely helped the team decide faster, but it may also have made the concern feel less worth exploring.

### 6.3 Choose Micro-Behavior Goal

After the user responds to a card, the system suggests 2-3 small behavior experiments for the next meeting.

Examples:

- "That concern might be important. Can we do a 30-second blocker check?"
- "I still see value in B. Besides timeline, what is the biggest concern?"
- "Before we move on, can I add one perspective?"

The user selects one goal and can edit the wording.

### 6.4 Follow-Up

In the follow-up flow, the user can paste a later transcript. The system checks whether the selected behavior goal appears and generates a short reflection.

## 7. AI Analysis Pipeline

The MVP should use a Next.js API route that sends transcript text and focus person name to OpenAI and receives structured JSON.

Pipeline:

1. Normalize transcript into speaker turns.
2. Detect interaction episodes (3–6 per transcript).
3. Annotate each episode with IPA interaction functions (`ipaFunctions` enum, 8 categories) — classifies the focus person's turn types in the episode.
4. Detect the TKI conflict mode (`tkiMode` enum, 5 modes + mixed) and describe the dyad-level interaction pattern (`tkiDyadPattern`) — identifies the focus person's response mode in each latent conflict moment.
5. Generate direct but behavior-level advice guided by Feedback Intervention Theory — no theory labels, no personality scores, behavior-specific and meeting-specific.
6. Ask for user confirmation or correction before the observation is treated as settled ("Was the AI reading right?" step).
7. Generate next-meeting micro-behavior goals (2–3 options per episode).

Theory labels (IPA, TKI, Belbin, FIT) must not appear in any user-facing field. They are used only in `internalAnalysis` and to inform the advice and dynamics panel.

Initial model:

- `gpt-5.4-mini`
- Environment variable: `OPENAI_API_KEY`
- Deployment target: Vercel serverless route
- Fallback behavior: if no API key is configured in local development, return deterministic mock analysis.

## 8. Suggested JSON Shape

`internalAnalysis` uses strict enums derived from IPA and TKI theory. These values are used internally by the analysis pipeline and for the Interaction Dynamics UI panel — they are never surfaced as theory labels in user-facing advice text.

**IPA functions** (`ipaFunctions`): `agreement` | `tension-relief` | `proposal` | `opinion` | `information` | `objection` | `question` | `silence`

**TKI modes** (`tkiMode`): `competing` | `collaborating` | `compromising` | `avoiding` | `accommodating` | `mixed`

```json
{
  "meetingTitle": "Pilot Study Direction Meeting",
  "focusPerson": "Soohwan",
  "inspiredBy": "David Lee LinkedIn post on brutally realistic interpersonal feedback",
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
  "episodes": [
    {
      "id": "episode_1",
      "timestampStart": "18:02",
      "timestampEnd": "19:12",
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
  ]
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

Suggested pages:

- `/`: transcript input and project overview
- `/analysis`: feedback cards and reflection flow
- `/goals`: selected next-meeting behavior goal
- `/follow-up`: later transcript comparison

Suggested components:

- `TranscriptInput`
- `FocusPersonInput`
- `PersonalAdviceSummary`
- `MeetingContextForm`
- `AnalysisProgress`
- `FeedbackCard`
- `ReflectionResponse`
- `MicroBehaviorGoalPicker`
- `FollowUpResult`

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

- User can paste a transcript and run analysis.
- User can enter a focus person name.
- App uses `gpt-5.4-mini` through a server route when `OPENAI_API_KEY` is configured.
- App returns multiple structured episode cards.
- App returns a direct personal advice summary for the focus person.
- User can select or write context for each card.
- App generates at least two micro-behavior goal options.
- User can save one selected goal locally.
- Follow-up view can compare a later transcript with the selected goal.
- App can be deployed to Vercel with environment variables.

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

The product should align with the proposal in `roughIdeaNote.md`:

- Use Interaction Process Analysis as internal turn/function annotation.
- Use TKI-inspired latent conflict moment analysis for interaction dynamics.
- Use Feedback Intervention Theory to avoid self-level feedback.
- Use Observe, Ask, Intervene as the interaction pattern:
  - Observe: detect episodes
  - Ask: confirm or correct interpretation
  - Intervene: suggest micro-behavior goals

The research claim is not that AI can perfectly evaluate meeting style. The claim is that AI can help users reflect on concrete interaction episodes and translate those reflections into small, testable behavior changes.
