# PRD: MeetingMirror (Asymmetric Rashomon Mirror · Ver.12.0)

## 1. Product Summary

MeetingMirror is a research prototype that tackles **post-meeting false consensus and silent dissent** (*"Same Transcript, Different Meetings"*).

When rushed meetings close on polite phrases such as `"Okay, sounds good"` or `"네, 알겠습니다"`, every attendee walks away with identical literal words yet conflicting memories of what was agreed, whose concern was brushed aside, and who got cut off. Rather than generating a single consensus-smoothing recap or upfront AI coaching verdict, MeetingMirror orchestrates a four-step workflow across **Multi-Party Rashomon** and **Solo Recall** modes:

1. **Setup (`/`)** — Paste or upload a speaker-labeled transcript or select one of four bilingual presets (*Pilot Direction*, *Design Critique*, *Lab Paper Scope*, *Checkout Incident Postmortem*), select a perspective lens, optionally import peer `BlindPinPacket`s (`mm-packet-v1`) or simulate peer recalls, and optionally select a study condition (`C0` / `C1` / `C2`). Starting moves silently into sealed `/api/analyze` execution.
2. **Pure Blind Recall (`/predict`)** — While AI analysis and peer packets remain sealed, the user records their memory (closed-dissent frequency, quietest/cut-off voice, intended stance) and pins 1–3 beats as `aligned`, `unresolved`, or `cutoff` on a **masked acoustic rhythm timeline** (verbatim transcript words and structural `+2s` cutoff tags stay hidden by default, while `peekedTranscript` tracks any word inspection). Users can export their privacy-preserving `BlindPinPacket` (`MM1:` share code or `.json` containing zero raw transcript text).
3. **Divergence Mirror (`/mirror`)** — Overlays the user's pins against anonymized peer perceptions or transcript evidence on a multi-track **Musical-Score Timeline** (`MeetingScoreTimeline`) with vertical **Divergence Rays**. Supports live merging of 2–4 real team packets (`buildMergedRashomonPack`), inline toggling between **Anonymized Mediation** (identity-protected plausible-deniability summary + next-meeting Bridge Question via `POST /api/mediate`) and **Raw Perspectives**, plus an **Anti-Collusion Evidence Workbench** requiring grounded counter-rationale (`>= 8` characters) before disputing an observed reading.
4. **Carry forward (`/takeaway`)** — Recomposes an evidence-linked `CollaboratorPortrait` alongside a transparent **"Disputed & Set Aside"** counter-read audit trail, provides an editable **If–Then trigger** (`When ... → Then say ...`), captures a 30-second post-meeting check-in (plus optional follow-up transcript drawer), and exports structured study telemetry logs (`mm-study-v1` JSON without raw transcript text).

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

- **Session-only persistence:** Transcripts, blind packets, telemetry, and analyses are stored only in `sessionStorage` (`meetingmirror:v3`), never `localStorage` and never a persistent database.
- **Zero-transcript packet exchange:** `BlindPinPacket` (`mm-packet-v1`) and `StudyTelemetryExport` (`mm-study-v1`) omit raw transcript text.
- **Identity-protected mediation:** `POST /api/mediate` and merged mediation synthesis omit individual speaker names in `mediatedSummary` and `bridgeQuestion`.
- **Behavior-level only (FIT):** No personality scores, fixed traits, or manager surveillance dashboards.
- **Hidden theory labels:** IPA and TKI metadata remain strictly inside `internalAnalysis` and the collapsed `InteractionDynamicsPanel`.
- **Strict schema parity & bilingual parity:** All OpenAI JSON schemas specify `additionalProperties: false` and `strict: true`; full `KOR` / `ENG` support across UI chrome, presets, mock engines, packets, and LLM prompts.
