# PRD: MeetingMirror (Calibration Mirror · Ver.11.0)

## 1. Product Summary

MeetingMirror is a research prototype that reframes post-meeting interpersonal reflection from **reading an AI report** into **predict-then-reveal self-calibration on top of a conversation score**.

Rather than presenting a multi-field personality verdict right after transcript upload, MeetingMirror leads the user through four focused steps:

1. **Setup (`/`)** — Paste a speaker-labeled transcript (or load a bilingual preset), pick who to inspect from live parsed speaker lanes, and optionally add goal/role/hierarchy context.
2. **Predict (`/predict`)** — While AI analysis runs sealed in the background, the user records how the meeting felt (how many times concerns closed quickly, who sounded quietest or cut off, their intended stance) and pins 1–3 tense or uneasy turns on a **blind conversation score**.
3. **Mirror (`/mirror`)** — MeetingMirror overlays the user's pins against structural transcript evidence on a multi-track **musical-score timeline**, highlights aligned points vs. blind spots vs. self-flagged turns, and displays verbatim turn threads alongside a lightweight stance & intent editor.
4. **Carry forward (`/takeaway`)** — The user recomposes an evidence-linked collaborator portrait from their annotations, edits a concrete **If–Then trigger** (`When ... → Then say ...`) for their next meeting, and closes with a 30-second post-meeting check-in (with optional follow-up transcript detection).

## 2. Why This Redesign Exists

Earlier iterations exposed three weaknesses that made the experience feel like a generic ChatGPT wrapper wrapped in a survey:

- **Premature anchoring**: Rendering a 9-field `personalAdvice` mirror immediately anchored the user to an AI verdict before they recalled their own perspective.
- **Hidden dialogue**: Converting turns into abstract third-person episode cards stripped away timing, interruptions, and minimal agreements (`"Okay"`, `"Sure"`).
- **Heavy form friction**: Six steps ending in a mandatory second-transcript upload created high effort with brittle closure.

Replacing the 9-field verdict with **Predict-then-Reveal + Score Timeline + If–Then + 30s Check-in** shifts the mirror from *"AI judging you"* to *"your own memory vs. the conversation record."*

## 3. Core User Flow & Routes

| Step | Route | Role | Key Artifacts |
|---|---|---|---|
| 1. Setup | `/` | Parse transcript & pick focus lens | `ParsedTranscript`, focus speaker, optional context; silently triggers `POST /api/analyze` |
| 2. Predict | `/predict` | Seal AI output; capture recall & blind pins | `UserPrediction` (`predictedDissentClosed`, `predictedQuietSpeaker`, `intendedStance`, `markedTurnIds`) |
| 3. Mirror | `/mirror` | Overlay recall vs. score & interpret moments | Calibration Gap Strip, `MeetingScoreTimeline` (both / predict / evidence), verbatim dialogue thread, `refine-moment` |
| 4. Carry forward | `/takeaway` | Compose portrait & commit If–Then trigger | `CollaboratorPortrait` (`recompose-portrait`), editable `NextMoveTrigger`, 30s check-in, optional `/api/follow-up` drawer |

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

### 4.1 Deterministic Transcript Parser (`src/lib/transcript.ts`)
- Parses `[MM:SS] Speaker: text`, `[HH:MM:SS] Speaker: text`, `MM:SS Speaker: text`, and `Speaker: text`.
- Extracts `TranscriptTurn` entries (`id: "turn-N"`, `timestamp`, `seconds`, `gapFromPrevSec`, `wordCount`, `charCount`).
- Detects structural cues:
  - `isCutoffCandidate`: previous turn ended with `...`, `…`, `—`, `--`, or `-`, speaker switched, and gap `<= 5` seconds.
  - `isMinimalResponse`: short acknowledgement/concession (`charCount <= 22 && wordCount <= 5` matching minimal replies such as `Okay`, `Sure`, `네`, `알겠습니다`).
- Provides `getTurnsForMoment()` with `turnIds` → timestamp range → nearest-turn fallbacks so verbatim dialogue always renders cleanly.
- Includes two realistic bilingual presets (`pilot-direction`, `design-critique`).

### 4.2 Domain & Calibration Model (`src/lib/meetingmirror.ts`)
- `AnalysisResult`: `meetingTitle`, `focusPerson`, `oneLineMirror` (`tradeoffSummary`, `strengthSide`, `costSide`), `dissentClosedCount`, `constrainedVoice` (`speaker`, `evidence`), `moments` (`turnIds`, `signalType`, `observation`, `otherSpeakerShift`, `reflectionPrompt`, `starterIntents`, `internalAnalysis`), `collaboratorPortrait`, `triggers` (`NextMoveTrigger[]`).
- `computeCalibrationGap(prediction, analysis, turns)` aligns user-marked turn IDs against AI moment windows (±1 turn tolerance) into `alignedMomentIds`, `blindSpotMomentIds`, `selfFlaggedTurnIds`, `dissentDelta`, and `quietSpeakerMatched`.
- `createMockAnalysis(transcript, focusPerson, lang)` generates deterministic, perspective-aware mock analyses grounded directly in parsed turn IDs.

### 4.3 API Endpoints

| Endpoint | Mode | Purpose |
|---|---|---|
| `POST /api/analyze` | — | Accepts transcript (numbered `[turn-N]` lines sent to `gpt-5.4-mini`) + context + `lang`; returns `AnalysisResult`. |
| `POST /api/refine` | `refine-moment` | Honors `confirmed` / `intent-gap` / `contested` stances (Accountable Evidence Negotiation) and refines `observation`, `otherSpeakerShift`, and dyad trace. |
| `POST /api/refine` | `recompose-portrait` | Rebuilds `collaboratorPortrait` and `triggers` from non-contested interpretations while weaving disclosed intents into `pressures`. |
| `POST /api/follow-up` | — | Checks whether a committed `whenCue → thenMove` trigger appeared in a later transcript and returns `appeared`, `evidenceQuotes`, `reflectionPrompt`, and `portraitDelta`. |

## 5. Privacy & Design Constraints

- **Session-only persistence**: Transcripts and analyses are stored only in `sessionStorage` (`meetingmirror:v2`), never `localStorage`.
- **Behavior-level only (FIT)**: No personality scores, fixed traits, or manager surveillance dashboards.
- **Hidden theory labels**: IPA and TKI metadata remain strictly inside `internalAnalysis` and the collapsed `InteractionDynamicsPanel`.
- **Strict schema parity**: All OpenAI JSON schemas specify `additionalProperties: false` and `strict: true`.
- **Bilingual parity**: Full `KOR` / `ENG` support across UI chrome, presets, mock engine, and LLM prompts.
