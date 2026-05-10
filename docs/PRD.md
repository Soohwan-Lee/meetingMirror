# PRD: MeetingMirror

## 1. Product Summary

MeetingMirror is a lightweight web prototype that helps users reflect on their meeting and collaboration style from meeting transcripts. It does not score users or label personality traits. Instead, it identifies concrete interaction episodes, asks users to confirm or correct the AI interpretation, and helps them choose one micro-behavior goal for the next meeting.

The initial version should be simple enough to deploy on Vercel and use with pasted or uploaded text transcripts.

## 2. Problem

Most AI meeting tools focus on productivity outputs: summaries, action items, task assignment, speaking time, or participation balance. These are useful, but they do not help a person understand how they showed up as a collaborator in a meeting.

Users often want to know:

- Did I listen well?
- Did my way of proposing ideas help the team or pressure the team?
- Did I avoid conflict too quickly?
- Did I create space for quieter team members?
- What is one concrete behavior I can try in the next meeting?

Direct AI feedback can easily become threatening or reductive. A system that says "you are dominant" or "you avoid conflict" is likely to trigger defensiveness. The product should instead focus on situated, behavior-level reflection.

## 3. Target Users

- Researchers and students running collaborative project meetings.
- Startup or product teams that want better collaboration habits.
- Managers or facilitators who want private reflection without turning meetings into performance surveillance.
- Individuals preparing for leadership, facilitation, or team collaboration roles.

The MVP should optimize for individual post-meeting reflection, not manager evaluation.

## 4. MVP Goals

The MVP should allow a user to:

1. Paste or upload a speaker-labeled meeting transcript.
2. Run AI analysis to detect important interaction episodes.
3. Review feedback cards for selected episodes.
4. Confirm, correct, or add missing context to the AI interpretation.
5. Select a next-meeting micro-behavior goal.
6. View a follow-up page that can compare a later transcript against the selected goal.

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
2. User pastes a transcript or uploads a `.txt` file.
3. User optionally enters meeting context:
   - meeting goal
   - participant names
   - user's own name
   - known role or hierarchy notes
4. User starts analysis.
5. System returns 3-6 feedback-worthy episodes.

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

> You dominated the conversation.

Good:

> In this episode, a concern was raised and the discussion returned to the original proposal within about one minute. This may have helped the team move quickly, but the concern may not have been fully explored.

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

The MVP should use an API route that sends transcript text to an LLM and receives structured JSON.

Pipeline:

1. Normalize transcript into speaker turns.
2. Detect interaction episodes.
3. Annotate each episode with interaction functions inspired by Interaction Process Analysis.
4. Detect latent conflict moments inspired by Thomas-Kilmann Conflict Mode Instrument.
5. Generate behavior-level feedback guided by Feedback Intervention Theory.
6. Ask for user confirmation or correction before finalizing feedback.
7. Generate next-meeting micro-behavior goals.

The system should not expose raw theory labels to the user by default.

## 8. Suggested JSON Shape

```json
{
  "meetingTitle": "Pilot Study Direction Meeting",
  "episodes": [
    {
      "id": "episode_1",
      "timestampStart": "18:02",
      "timestampEnd": "19:12",
      "participants": ["Suhwan", "Jisu", "Minjun", "Hyunah"],
      "excerpt": "...",
      "observation": "A concern was raised and the conversation returned to the original proposal quickly.",
      "possibleImpact": "The team moved quickly, but the concern may not have been fully explored.",
      "reflectionQuestion": "What was your intention in this moment?",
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
        "interactionFunctions": ["proposal", "concern", "question", "direction-setting"],
        "latentConflictPattern": "fast convergence after concern",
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
- AI: OpenAI API from server route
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
- Clearly state that transcript-only analysis can miss context.
- Allow users to correct AI interpretations.
- Avoid definitive claims when confidence is low.
- Do not store transcripts by default unless the user explicitly saves them.
- `.env` and API keys must never be committed.

## 12. Acceptance Criteria

MVP acceptance criteria:

- User can paste a transcript and run analysis.
- App returns multiple structured episode cards.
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

- Add server route for AI analysis.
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
