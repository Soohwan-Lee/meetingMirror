# PRD: MeetingMirror (Split Mirror: Group View + Personal View · Ver.24.0)

## 1. Product Summary

MeetingMirror is a **Split Mirror** workspace for post-meeting alignment and meeting-habit training (*"Fix the notes together. Check your hunch in private."* / *"회의록은 팀과 맞추고, 내 예상은 나만 봐요."*) built in **The Working Timetable** visual system ([DESIGN.md](../DESIGN.md)):

1. **Split Mirror Hero & Optional Actual-Notes Input (`/`)** — Pairs a clear dual-purpose headline beside an interactive preview card with top tabs switching between **Group View** (1-tap condition fix re-ordering tomorrow morning) and **Personal View** (plain-ink private hunch comparison + next-meeting check-in line), followed by 4 everyday zero-jargon meetings and a custom `.txt`/`.vtt`/`.srt`/Clova composer with an optional **"Add your actual meeting notes"** field audited directly against the transcript via `POST /api/probe`.
2. **2-Tap Blind Check / Mandatory Pure Blind Recall (`/predict`)** — Calm monochrome workspace (`data-ink="plain"`, zero conflict tints or evidence ticks) collecting two fast taps per decision before seeing results: (1) your first move (`topicActionChoices`), and (2) a single-tap 5-point room expectation scale (`Surely same` .. `Surely different`). Pre-mirror picks freeze automatically upon first `/mirror` exposure; under `?mode=research` `C1`/`C2`, strict Pure Blind Recall remains enforced.
3. **Dual-Lens Split Mirror Workspace (`/mirror`)** — Switches cleanly between two privacy-separated lenses:
   - **Group View (`그룹뷰 · 팀과 맞추기`):** Face-saving public board focusing strictly on missing meeting-note conditions and tomorrow's action order — Decision Rail with clickable evidence ticks, verbatim quote well, calm forward-looking Tomorrow Morning Cards, selectable condition fixes (with inline reopen on `self-marked` rows), live rewrite, and 4-stance `ExecutionProbe` enforcing honest 4-state anti-self-grading:
     - `open` *(Rose)* — Preconditions omitted.
     - `model-aligned` *(Amber)* — Filled locally (hypothetical; blocked when `hasInternalOrderConflict` holds).
     - `self-marked` *(Neutral Slate)* — Manually marked done by one user; never spoofs team recheck.
     - `recheck-verified` *(Emerald)* — Reached only via independent teammate `MM1:` recheck matching draft-bound row signatures (`recheckProbeDraftSigs`) with compatible, draft-compliant answers (`draft-mismatch`, `deadlock-risk`, and `insufficient-data` block false verification).
   - **Personal View (`개인뷰 · 나만 보기`):** Strictly private monochrome training mirror (`data-ink="plain"`, zero evidence ticks, zero emerald, zero seat switcher). Compares frozen pre-mirror expectation against anonymized `observed-team` answers (requiring `>= 2` independent pre-edit peers and `> 2` speakers; never outing names or headcounts), revisits only verified verbatim turns spoken by `focusPerson`, and drafts one reusable next-meeting phrase (`savedIntention`, tracked separately from follow-up `observedUse`).
4. **Edited Notes, Dark Graphite Message Card, Private Memo Fold & Week-2 Continuity (`/takeaway`)** — Pairs `NoteSheet` (neutral `self-marked` pills vs. emerald `recheck-verified` bars) beside the dark graphite `#18181B` neutral team check-in card (zero red buttons, private habits excluded), followed by `ContinuityPanel` (Week-2 drift classifying `held`, `slipped`, `recurred`, and denominator-excluded `unobserved`) and a collapsed-by-default private next-meeting memo fold.

## 2. Core Problem & Differentiation

Existing meeting AI tools and detection-only probes leave three critical HCI gaps:
- **Single-truth smoothing (`Otter`, `Read.ai`, `Granola`):** Compresses polite compliance into clean notes, dropping operational preconditions.
- **Face-threatening raw divergence surfacing (detection-only probing):** Revealing raw *"who disagreed with whom"* triggers defensiveness, blame, and hierarchy-driven conformity; naive anonymization alone still leaves small-team re-identification anxiety.
- **Self-grading & tool dependency:** Marking local edits as "resolved" conflates text changes with team alignment, and fixing notes alone never trains participants to spot future blind spots without the tool.

MeetingMirror Ver.22.0 routes the same detected post-meeting divergence into **public face-saving note alignment (Group View)** and **private 2nd-order calibration + habit training (Personal View)**, backed by honest 4-state anti-self-grading and actual-notes auditing.

## 3. Core Routes & Study Conditions

| Step | Route | General Mode | Study Mode (`?mode=research` · `C0\|C1\|C2` · `?framing` · `?views`) |
| --- | --- | --- | --- |
| **1 · Notes** | `/` | Split Mirror hero, 2×2 scenarios, custom transcript + optional actual notes | `data-ink="plain"`, Participant Blind Entry Shield under `C1`/`C2` (actual notes cleared under study conditions), 4-step nav |
| **Blind Check** | `/predict` | 2-tap first move + 5-point room expectation (zero conflict colours/ticks) | Mandatory Pure Blind Recall + 5-point room expectation in `C1`/`C2` (skipped in `C0`), `data-ink="plain"` |
| **2 · Split Mirror** | `/mirror` | Dual-lens switcher (`Group View` + `Personal View`), Decision Rail, Tomorrow Cards, 4-state `ExecutionProbe` | `C0` plain summary (no lenses); `C1`/`C2` default `group-only` unless `?views=split`; `?framing=raw\|anon\|artifact` study banner (`anon` locks names across full view; bare `?framing=raw` outside research forced to `artifact`) |
| **3 · Send** | `/takeaway` | `NoteSheet` + Graphite `MessageComposer` + `ContinuityPanel` + collapsed private memo fold | Study folds (`Disputed`, portrait, check-in, `G1–G3`, `mm-study-v1` export with confidence-bucketed `splitMirror` metrics) |

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

- **`src/lib/personal.ts` & `src/app/api/probe/route.ts`:** `POST /api/probe` (strict OpenAI JSON schema + grounded `buildDynamicProbeFallback`), `buildPersonalMirrorReport()` (disclosure suppression, `focusPerson`-only verified quotes, `savedIntention` vs `observedUse`), and `buildGroupFramingView()` (`raw`/`anon`/`artifact`).
- **`src/lib/transcript.ts` & `src/lib/cadence.ts`:** Deterministic multi-format parser (`standard`, `zoom-vtt`, `teams-vtt`, `srt`, `clova`), `isCutoffCandidate` (`<= 5s`), `isMinimalResponse`, and 4 everyday bilingual presets.
- **`src/lib/ledger.ts`:** Actual-notes matching (`parseActualMinutesLines`), `buildTurnDotMap()`, `evaluateExecutionCompatibility()` (`compatible` / `incompatible` / `draft-mismatch` / `deadlock-risk` / `insufficient-data`), `buildRowVerificationState()` (4 honest stages blocking `hasInternalOrderConflict` and isolating `self-marked`), counterfactual repair, and `validateRepairTextSafety()`.
- **`src/lib/continuity.ts`:** Calm forward-looking `TomorrowTrack` storyboard, live keystroke redline linter, Week-2 follow-up presets, `analyzeNextMeetingDrift()` (`held`/`slipped`/`recurred`/`unobserved` with `unobserved` excluded from denominators), and `buildTeamBlindSpotMap()`.
- **`src/lib/rashomon.ts`:** `mm-packet-v1` UTF-8-safe `MM1:` share codes (strictly excluding `roomExpectations` and `personalHabits`), `computeDraftBoundRowSignature()`, timestamp-aware clustering, and anonymized mediation synthesis.

## 5. Privacy & Design Constraints

- **`sessionStorage`-only persistence:** All transcripts, actual notes, packets, expectations, habits, rewrites, study telemetry, and continuity records live strictly in `sessionStorage` (`meetingmirror:v7`), never `localStorage` (except `meetingmirror:lang`) and never a database.
- **Strict Group vs. Personal privacy boundary:** `roomExpectations` and `personalHabits` never enter `MM1:` share codes, copied notes, or team messages; Personal View suppresses team splits under `< 2` independent peers or `<= 2` speakers and quotes only verified `focusPerson` turns; private notes stay collapsed and unmounted by default on `/takeaway`.
- **Behavior-level only (FIT) & hidden theory labels:** Low-threat wording (`다시 짚어볼 내 한마디`, `먼저 확인하면 엇갈림을 줄일 수 있어요`), zero personality scores, IPA/TKI strictly inside `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
- **The Working Timetable discipline ([DESIGN.md](../DESIGN.md)):** Warm archival stock (`#F6F3EC`/`#FFFDF9`/`#EEE9DF`), espresso ink (`#241D18`/`#62564B`, min text `5.26:1`), blue-black pen (`#24476B` for locus/choice only), warm charcoal message slab (`#29211C`/`#F4EDE3`), deuteranopia-safe shape+colour status marks (hollow rose ring, solid ochre dot, neutral square `self`, solid sage dot), SVG **Tomorrow Sequence Rail**, single-elevation law (hairline OR shadow, never both), zero nested boxes/kickers/left accent bars/`backdrop-filter`, zero red buttons, zero pixel/bitmap or serif fonts, zero UI emojis, zero Hangul in mono fonts (`IBM Plex Sans` + `IBM Plex Sans KR` + ASCII-only `IBM Plex Mono`, 6-step type ramp), WCAG AA text (`>= 4.5:1`) & non-text (`>= 3.0:1`), `data-ink="plain"` on `/predict`, Personal View, `C0`, and study entry (header included), consistent 4-step general header (`Pick a meeting → My guess → Check → Send`, study descriptor hidden), zero `"리허설/dry-run/rehearse"`, and full 1:1 `en`/`ko` parity (`650` keys each).
