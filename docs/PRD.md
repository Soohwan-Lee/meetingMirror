# PRD: MeetingMirror (Pre-Send Meeting Notes Check · Ver.27.0)

## 1. Product Summary

MeetingMirror (`Ver.27.0`) is a **Pre-Send Meeting Notes Check** workspace (*"Catch lines your team could read differently, before you send the notes."* / *"회의록을 보내기 전에, 다르게 읽힐 문장을 먼저 찾아요."*) designed on the official **Microsoft Fluent 2 Web** design system (`@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` + OS-linked `webDarkTheme`) and Apple HIG Progressive Disclosure & Privacy Transparency ([DESIGN.md](../DESIGN.md)):

1. **Unified Notes-or-Transcript Start Page (`/`)** — Single calm Fluent 2 entry card accepting plain meeting notes, a multi-speaker transcript (`.txt`/`.vtt`/`.srt`/`.md`/Clova), or both, with automatic format recognition, transparent browser-tab & server/AI disclosure, 1 primary CTA (`Check notes`), 4 one-click built-in meetings, and 1 honest before/after example card (`05:35 · 28:52`, zero fake clocks). Notes-only sessions execute 100% locally in the browser with zero network calls; combined transcript + notes preserve every pasted decision line in its original order.
2. **Unified Document + `360px` Inspector & Live Copy Preview Workspace (`/mirror`)** — Clean numbered meeting-notes sheet paired with a `360px` Fluent Inline Drawer (overlay/bottom sheet `< 1100px` with `Escape` focus restoration). Flagged lines carry Fluent Warning underlines and open a clock-free **two-way reading contrast** + honest provenance tag (`Left undecided`, `Raised, not adopted`, `Two ways to read this line`). Users choose between:
   - **`Attach a question` (Safe default):** Keeps the recorded decision intact and appends an inline blame-free `To confirm:` question without asserting an unagreed rule.
   - **`Edit the line`:** Applies draft wording with visible `Proposal` / `(to confirm)` markers (`marks.tsx`) and live EN/KO temporal-contradiction checking (`continuity.ts`), explicitly labeled `Draft · unconfirmed`.
   - **`Skip / mark done`:** Neutral self-mark blocked whenever an active contradiction exists.
   - **Collapsed evidence & optional `10-second Team Recheck`:** Timestamped transcript quotes (or local notes-only honesty note) and optional draft-bound `MM1:` recheck (`ExecutionProbe`, hidden in notes-only mode) with explicit prerequisite-starter confirmation blocking unowned-prerequisite deadlocks (`deadlock-risk`).
   - **Live Read-Only Copy Preview:** Displays exact deduplicated clipboard text (`unifiedPlainText`) + `Copy questions only` (`questionsOnlyText`) with explicit *"Copied · nothing sent automatically"* confirmation.
3. **Optional Team Message & Week-2 Continuity (`/takeaway`)** — Neutral Fluent 2 `NoteSheet` + `MessageComposer` (zero Klein Blue slab) + Week-2 drift tracking (`held`, `slipped`, `recurred`, denominator-excluded `unobserved`) when a transcript is attached.
4. **Isolated Controlled Research Mode (`?mode=research`, `C0|C1|C2`, `?framing=raw|anon|artifact`, `?views=group-only|split`)** — Keeps `/predict` Pure Blind Recall, `PersonalMirrorView` recessed-neutral calibration (`>= 2` pre-edit peers & `> 2` speakers), `C0`/`C1`/`C2` light-theme locking (`data-theme="light"`), pre-paint study shielding, anonymous cross-language masking, and `mm-study-v1` export strictly separated from the general experience.

## 2. Core Problem & Differentiation

Existing meeting AI tools and detection-only probes leave three critical HCI gaps:
- **Single-truth smoothing (`Otter`, `Read.ai`, `Granola`):** Compresses polite compliance, deferred proposals, and omitted preconditions into clean bullets that split next-day execution.
- **Overstepping note edits & false agreement:** Rewriting unagreed or deferred proposals into decided bullets creates false consensus, while marking local edits "resolved" self-grades alignment without independent teammate verification.
- **Face-threatening attribution & research clutter:** Exposing raw *"who disagreed with whom"* triggers defensiveness, and leaking experimental blind quizzes or dark-mode privacy codes into the front door obscures the product for first-time users.

MeetingMirror Ver.27.0 makes the everyday experience immediately clear—one document separating **what was decided** from **what still needs a quick check**—backed by exact-order note preservation, local notes-only honesty, visible provisional tags, contradiction-precedence 4-state anti-self-grading, and unowned-prerequisite deadlock detection.

## 3. Core Routes & Study Conditions

| Route | General Mode | Study Mode (`?mode=research` · `C0\|C1\|C2` · `?framing` · `?views`) |
| --- | --- | --- |
| `/` | Unified Fluent 2 start card (notes, transcript, or both), honest `05:35 · 28:52` example, 1 CTA straight to `/mirror`, OS light/dark theme | `data-ink="plain"`, `data-theme="light"` lock on `C0`/`C1`/`C2`, synchronous pre-paint study shield, `ResearcherSettings` & `SeatPicker` |
| `/predict` | Redirects immediately to `/mirror` (if active) or `/` before rendering | Mandatory Pure Blind Recall in `C1`/`C2` requiring all topic answers before completing (`C0` skips), `data-ink="plain"`, full `anon`/`C1`/`C2` masking |
| `/mirror` | Unified Fluent 2 Document + `360px` Inspector & Live Copy Preview Drawer (Fix or Ask, collapsed quotes & optional recheck, zero Personal View tab or fake clocks) | Enforces `C1`/`C2` blind-recall prerequisite (redirecting without premature freeze), `C0` plain summary, `?framing=raw\|anon\|artifact` (`raw` strictly research-only), `?views=split` recessed-neutral `PersonalMirrorView` |
| `/takeaway` | Optional neutral Fluent 2 `NoteSheet` + `MessageComposer` + `ContinuityPanel` (transcript sessions) | Enforces `C1`/`C2` blind-recall prerequisite, full `useSpeakerMask` masking under `anon`/`C1`/`C2`, unmounted private memo fold, `mm-study-v1` export |

Legacy routes (`/moments`, `/portrait`, `/experiment`, `/follow-up`) redirect cleanly to `/mirror` or `/takeaway`.

## 4. Technical Architecture

- **`src/lib/ledger.ts`:** `buildNotesOnlyDecisionLedger()`, exact-order combined `buildDecisionLedger(actualMinutes)`, `ConditionOrigin` & clock-free `TwoWayReading`, deduplicated `buildMinutesPatch()` (`unifiedPlainText` + `questionsOnlyText`), `evaluateExecutionCompatibility()` (`prerequisiteOwned` deadlock guard), and contradiction-precedence 4-state `buildRowVerificationState()`.
- **`src/lib/continuity.ts`:** Live EN/KO temporal-contradiction redline linter (`evaluateLiveMinutesRewrite()`), Week-2 follow-up presets, `analyzeNextMeetingDrift()` (`held`/`slipped`/`recurred`/`unobserved`), and `buildTeamBlindSpotMap()`.
- **`src/lib/personal.ts` & `src/app/api/probe/route.ts`:** Turn-grounded & notes-only `POST /api/probe` + local deterministic `buildDynamicProbeFallback()`, `buildPersonalMirrorReport()` (disclosure suppression), and `buildGroupFramingView()`.
- **`src/lib/transcript.ts` & `src/lib/cadence.ts`:** Multi-format parser (`standard`, `zoom-vtt`, `teams-vtt`, `srt`, `clova`), cutoff (`<= 5s`) & minimal-response signals, and 4 byte-preserved everyday bilingual presets.
- **`src/lib/rashomon.ts`:** `mm-packet-v1` UTF-8-safe `MM1:` share codes (`recheckPrereqOwners` on recheck packets, strict exclusion of `attachedQuestions`/`roomExpectations`/`personalHabits`), `computeDraftBoundRowSignature()`, and anonymized mediation synthesis.

## 5. Privacy & Design Constraints

- **`sessionStorage`-only persistence & honest disclosure:** All notes, transcripts, attached questions, rewrites, packets, expectations, habits, and study telemetry live strictly in `sessionStorage` (`meetingmirror:v7`), never `localStorage` (except `meetingmirror:lang`) and never a database. Notes-only runs 100% locally in the browser; transcript analysis discloses server/AI processing up front, and nothing is auto-sent to teammates.
- **Official Microsoft Fluent 2 Web ([DESIGN.md](../DESIGN.md)):** Verified `@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` + OS-linked `webDarkTheme`, `data-theme="light"` lock on `C0`/`C1`/`C2`, Apple HIG Progressive Disclosure & Privacy Transparency, `16/24px` comfortable document body (`Segoe UI` system stack + `Noto Sans KR` + ASCII-only `Geist Mono`), `6.19:1`/`6.26:1` accessible input boundaries (`WCAG 1.4.11 >= 3:1`), `WCAG AA >= 4.5:1` text, max 1 primary brand button per viewport, zero red-filled buttons, zero `backdrop-filter`, zero Klein Blue slabs or Obsidian dark-mode privacy hijacks, zero UI emojis, zero fake `09:10`/`09:40` clocks, zero `"리허설/dry-run/rehearse"`, hidden IPA/TKI, and exact 1:1 `en`/`ko` parity (`613` keys each).
