# PRD: MeetingMirror (Minutes Execution Audit & Clear Glass Agreement Repair · Ver.16.0)

## 1. Product Summary

MeetingMirror is a consumer-grade post-meeting alignment workspace that solves **why "just following the meeting minutes" still fails the next morning** (*"The notes are right. Tomorrow can still go two ways."*) in a **Clear Glass** multi-surface interface with information-typed visual components:

1. **Editorial Split Hero, 3-Scene Showcase & 2×2 Scenario Bento (`/`)** — Explains in plain language how a valid one-line summary drops the *"what first"*, pairs an auto-advancing Double-Bezel 3-scene showcase (`Notes` / `What was said` / `After`) with 2×2 scenario bento cards (`Notes said` vs `Missing` execution slot) that jump directly into `/mirror` in one click (`startDirectAudit`), and offers custom `.txt`/`.vtt`/`.srt` import with either a 30-second read check or direct gap audit.
2. **Optional 30-Second First-Step Read Check (`/predict`)** — For real attendees (or multi-party `MM1:` team sync), presents each apparent minutes line (`DocLine`) and asks what they would do first tomorrow (`OptionCard`s + mini `FlowLane`, skippable anytime in general mode; enforces strict Pure Blind Recall with neutral titles and masked dialogue under `?mode=research` `C1`/`C2`).
3. **Minutes Execution Audit, Verbatim Chat Bubbles & 2-Lane Tomorrow Flow (`/mirror`)** — Even with zero prior quiz input, opens with the `"Same line, different tomorrows"` Divergence Hero (`getDivergenceHero`) and speaker-colored Conversation Strip (`MeetingScoreTimeline`), followed by per-topic `GapCard`s uniting **(1) Concrete Execution Slots (`stated` vs `raised-unsettled`)**, **(2) verbatim chat `Bubble` threads** (torn right edge on cut-off remarks), **(3) utterance-grounded `FlowLane` node chains (`getRowExecutionAudit`)** with optional inline self-plan override, and **(4) tactile `OptionCard`s** that add emerald-wiped clauses directly to the minutes.
4. **Official Minutes Sheet & Messenger Dispatch Card (`/takeaway`)** — Pairs a `7/12` Notion-style Official Minutes Sheet (`NoteSheet` with emerald `+` added lines, per-row status tracking `needs-check` → `sent` → `resolved`, and `"Disputed & set aside"` history) with a `5/12` sticky Slack-style Messenger Card (`MessageComposer` with bidirectional clause↔note hover highlighting).

## 2. Core Problem & Differentiation

Existing meeting tools fail on three fronts:
- **Single-truth smoothing (`Otter`, `Read.ai`, `MeetMap`):** Treats polite compliance as agreement, reinforcing false consensus in the shared record.
- **Verdict-first single coaching (`MeetingCoach`, `tAIfa`):** Shows AI diagnoses upfront, triggering upfront rationalization (`rationalizing away`) or motivated collusion.
- **Text-assisted self-rating:** Showing verbatim transcript text during "blind" self-check turns memory recall into manual text annotation.

MeetingMirror's `Ver.12.0` architecture separates recall from reading (**Pure Blind Rhythm Score**), exposes divergence directly across human memories (**Asymmetric Rashomon Rays + Team Packet Merge**), protects small-team psychological safety (**Anonymized Protective Mediation**), and preserves contested transcripts cleanly (**Anti-Collusion Guard + Audit Trail**).

## 3. Core Routes & Study Conditions

| Step | Route | Role | Key Artifacts |
|---|---|---|---|
| 1. Setup | `/` | Parse transcript, pick lens, merge team packets (`MM1:` / `.json`), optional study mode | `ParsedTranscript`, `transcriptHash`, `teamPackets`, `StudyCondition` |
| 2. Pure Blind Recall | `/predict` | Seal AI/peer signals; capture memory + masked beat pins; export `BlindPinPacket` | `UserPrediction` (`markedTurnIds`, `pinFeels`, `peekedTranscript`), `mm-packet-v1` |
| 3. Divergence Mirror | `/mirror` | Overlay recall vs. peer Divergence Rays; switch Anonymized Mediation vs. Raw; Anti-Collusion workbench | `DivergenceHotspot[]`, `POST /api/mediate`, `refine-moment`, `recordedContestedBlocked` |
| 4. Carry forward | `/takeaway` | Rebuild dossier + Disputed audit trail + If–Then cue + 30s check-in + telemetry export | `CollaboratorPortrait`, `NextMoveTrigger`, `FollowUpReport`, `mm-study-v1` |

URL query parameters `?condition=C0|C1|C2&pid=P01` configure researcher study conditions automatically:
- **`C0` (Baseline):** Single AI Summary directly after Setup (skips `/predict`, omits Divergence Rays and Anti-Collusion gates).
- **`C1` (Solo Pure-Blind):** Enforces `Solo Recall` + Pure Blind masking + Calibration Mirror + Anti-Collusion counter-read.
- **`C2` (Multi-Party Rashomon):** Enforces `Multi-Party Rashomon` + Pure Blind masking + Anonymized Protective Mediation + Anti-Collusion counter-read.

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

### 4.1 Deterministic Transcript Parser (`src/lib/transcript.ts`)
- Parses `[MM:SS] Speaker: text`, `[HH:MM:SS] Speaker: text`, `MM:SS Speaker: text`, and `Speaker: text`.
- Extracts `TranscriptTurn` entries (`id: "turn-N"`, `timestamp`, `seconds`, `gapFromPrevSec`, `wordCount`, `charCount`).
- Detects structural cues:
  - `isCutoffCandidate`: previous turn ended with `...`, `…`, `—`, `--`, or `-`, speaker switched, and gap `<= 5` seconds.
  - `isMinimalResponse`: short acknowledgement/concession (`charCount <= 24 && wordCount <= 5` matching minimal replies such as `Okay`, `Sure`, `네`, `알겠습니다`).
- Provides `getTurnsForMoment()` with `turnIds` → timestamp range → nearest-turn fallbacks.
- Includes four realistic bilingual presets (`pilot-direction`, `design-critique`, `advisor-scope`, `incident-retro`).

### 4.2 Multi-Party Rashomon & Packet Protocol (`src/lib/rashomon.ts`)
- Computes deterministic FNV-1a `transcriptHash` over structural metadata (zero transcript leakage inside packets).
- Encodes/decodes UTF-8-safe `mm-packet-v1` packets (`encodePacketCode` / `decodeBlindPinPacket`, `MM1:` base64url strings or `.json`).
- Merges multiple peer packets + self recall (`buildMergedRashomonPack()`): clusters pinned indices (`<= 2` turns gap), ranks divergence hotspots by aligned vs. unresolved/cut-off disagreement, computes salience asymmetry for unflagged peers, links 1-to-1 to `analysis.moments`, and generates identity-protected default mediation summaries.
- Computes `computeRashomonSummary()` (`hotspotCount`, `hiddenDissentCount`, `alignedHotspotCount`, `splitHotspotCount`, `unseenByFocusCount`).

### 4.3 Domain & Calibration Model (`src/lib/meetingmirror.ts`)
- `AnalysisResult`, `OneLineMirror` (`tradeoffSummary`, `strengthSide`, `costSide`), `dissentClosedCount`, `constrainedVoice`, `moments`, `collaboratorPortrait`, `triggers` (`NextMoveTrigger[]`).
- `computeCalibrationGap(prediction, analysis, turns)` aligns user-marked turn IDs against AI moment windows (`±1` turn tolerance).
- `createMockAnalysis(transcript, focusPerson, lang)` provides deterministic, perspective-aware local analysis across all four presets and custom transcripts.

### 4.4 API Endpoints

| Endpoint | Mode | Purpose |
|---|---|---|
| `POST /api/analyze` | — | Accepts transcript (`[turn-N]` numbered lines sent to `gpt-5.4-mini`) + context + `lang`; returns `AnalysisResult`. |
| `POST /api/mediate` | — | Synthesizes identity-protected `mediatedSummary` and `bridgeQuestion` across merged team hotspots (`gpt-5.4-mini` `strict: true` schema or zero-key `createMockMediation()`, stripping speaker names). |
| `POST /api/refine` | `refine-moment` | Honors `confirmed` / `intent-gap` / `contested` stances (Anti-Collusion counter-rationale preservation) and refines `observation`, `otherSpeakerShift`, and dyad trace. |
| `POST /api/refine` | `recompose-portrait` | Rebuilds `collaboratorPortrait` and `triggers` from non-contested moments while preserving a transparent audit trail for disputed moments. |
| `POST /api/follow-up` | — | Checks whether a committed `whenCue → thenMove` trigger appeared in a later transcript. |

## 5. Privacy & Design Constraints

- **Session-only persistence:** Transcripts, blind packets, counterfactual patches, telemetry, and analyses are stored only in `sessionStorage` (`meetingmirror:v5`), never `localStorage` and never a persistent database.
- **Zero-transcript packet exchange:** `BlindPinPacket` (`mm-packet-v1`) and `StudyTelemetryExport` (`mm-study-v1`) omit raw transcript text.
- **Identity- & role-protected mediation:** `POST /api/mediate`, merged mediation synthesis, record patches, and follow-up message drafts omit individual speaker names, headcounts, and identifying role tags.
- **Behavior-level only (FIT):** No personality scores, fixed traits, or manager surveillance dashboards.
- **Hidden theory labels:** IPA and TKI metadata remain strictly inside `internalAnalysis` and the collapsed `InteractionDynamicsPanel`.
- **Strict schema parity & bilingual parity:** All OpenAI JSON schemas specify `additionalProperties: false` and `strict: true`; full `KOR` / `ENG` support across UI chrome, presets, mock engines, packets, and LLM prompts.
