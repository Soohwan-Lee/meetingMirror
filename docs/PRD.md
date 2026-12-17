# PRD: MeetingMirror (Decision Ledger & Agreement Repair · Ver.13.0)

## 1. Product Summary

MeetingMirror is a post-meeting alignment repair workspace that addresses **incompatible execution assumptions behind apparently shared decisions** (*"Same Decision Label, Different Next-Day Plans"*).

When rushed meetings close on polite phrases such as `"Okay, sounds good"` or `"네, 알겠습니다"`, standard meeting summaries record *"Agreed on Plan A"*—yet attendees often walk away with conflicting assumptions about validation criteria, schedule buffers, or ownership. Rather than producing another single-truth recap or upfront personality verdict, MeetingMirror centers a four-step workflow around a cumulative **Decision Ledger (`회의 합의 대조표`)**:

1. **Load & Meeting Brief (`/`)** — Side-by-side Before/After contrast (*Standard Summary* vs. *MeetingMirror Decision Ledger*), four rich bilingual **Meeting Brief & Stakeholder Role Cards** (`goal`, `decisionNeeded`, attendee roles/stakes, optional 30-second scene skim for first-time example runs), or custom `.txt`/`.vtt`/`.srt` import with optional role/goal context.
2. **Independent Memory Check (`/predict`)** — Before transcript conclusions and AI summaries are revealed, captures the user's intended next-day action (`nextActionPlan`), 4-way agreement recall across 3–4 outcome-neutral **Topic Chapters** (`settled` | `conditional` | `unspoken` | `unsure`), and optional turn-level rhythm pins while populating the `"What I remembered"` column of the live **Decision Ledger** (`revealComparison: false`). Supports transcript-free `BlindPinPacket` (`MM1:` / `.json`) export.
3. **3-Pane Comparison Workspace (`/mirror`)** — Combines an always-visible **Top Conversation Map** (neutral Topic Bands, role-tagged speaker tracks, cut-off cues, numbered split markers), a **Role-Tagged Dialogue Thread** with 1-tap `[MM:SS]` citation, a stacked **"Standard summary view" vs. "Open execution conditions"** comparison card (with scale-neutral small-team protective mediation and zero role-tag leakage), and the live **Decision Ledger** updating as stances (`confirmed` | `intent-gap` | `contested` with `>= 8` char Anti-Collusion gate) are saved.
4. **Post-Meeting Repair Kit (`/takeaway`)** — Delivers three one-click outputs tied directly to open decisions: (1) the completed **Decision Ledger** with per-row resolution tracking (`needs-check` → `sent` → `resolved`), (2) a non-blaming **`+` Minutes/Record Patch**, and (3) a **Role-Aware Follow-up Message Builder** tailored to Lead vs. Practitioner role, audience, tone, and channel in 1st-person voice—alongside next-meeting cues, 30s check-in, and (`isResearchMode`-only) `mm-study-v1` telemetry export.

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

- **Session-only persistence:** Transcripts, blind packets, ledger states, telemetry, and analyses are stored only in `sessionStorage` (`meetingmirror:v4`), never `localStorage` and never a persistent database.
- **Zero-transcript packet exchange:** `BlindPinPacket` (`mm-packet-v1`) and `StudyTelemetryExport` (`mm-study-v1`) omit raw transcript text.
- **Identity- & role-protected mediation:** `POST /api/mediate`, merged mediation synthesis, record patches, and follow-up message drafts omit individual speaker names, headcounts, and identifying role tags.
- **Behavior-level only (FIT):** No personality scores, fixed traits, or manager surveillance dashboards.
- **Hidden theory labels:** IPA and TKI metadata remain strictly inside `internalAnalysis` and the collapsed `InteractionDynamicsPanel`.
- **Strict schema parity & bilingual parity:** All OpenAI JSON schemas specify `additionalProperties: false` and `strict: true`; full `KOR` / `ENG` support across UI chrome, presets, mock engines, packets, and LLM prompts.
