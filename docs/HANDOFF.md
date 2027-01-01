# MeetingMirror — Engineering Handoff Guide

Use this document to orient any coding agent or contributor before changing code in `meetingMirror`. Every symbol, route, constraint, and verification command below reflects the current production `Ver.27.0` (**"Pre-Send Meeting Notes Check" on Official Microsoft Fluent 2 Web — verified `@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` + OS-linked `webDarkTheme` governed by [DESIGN.md](../DESIGN.md), Apple HIG Progressive Disclosure & Privacy Transparency, 100% Local Notes-Only & Exact-Order Combined-Input Engine, Unified Document + `360px` Inline/Overlay Inspector & Live Copy Preview Drawer, Visible Proposal Markers, Unowned-Prerequisite Deadlock Guard, Contradiction-Precedence 4-State Verification, and Isolated Research `C0`/`C1`/`C2` Protocols**) baseline.

---

## 1. Current State Snapshot

| Property | Value |
| --- | --- |
| **Canonical Concept** | `Ver.27.0` Pre-Send Meeting Notes Check — *"Catch lines your team could read differently, before you send the notes."* / *"회의록을 보내기 전에, 다르게 읽힐 문장을 먼저 찾아요."* |
| **Design System** | Official **Microsoft Fluent 2 Web** (`@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` + OS `webDarkTheme`) + Apple HIG Progressive Disclosure & Privacy Transparency ([DESIGN.md](../DESIGN.md)) |
| **Production URL** | `https://meeting-training.vercel.app` (Vercel, auto-deploys on push to `main`) |
| **Framework Stack** | Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4` |
| **LLM Integration** | OpenAI Responses API (`gpt-5.4-mini`, `text.format.type = "json_schema"`, `strict: true`) across `/api/probe`, `/api/analyze`, `/api/mediate`, `/api/refine`, `/api/follow-up` |
| **Zero-Key & Local Mode** | Notes-only inspection runs 100% locally in the browser with zero network calls; transcript analysis runs 100% deterministically when `OPENAI_API_KEY` is omitted |
| **Client Persistence** | `sessionStorage` only (`meetingmirror:v7` with automatic fallback read from `v6`/`v5`/`v4`/`v3`, refresh-safe via `isHydrated`), plus optional URL study params `?mode=research`, `?condition=C0\|C1\|C2&pid=...`, `?framing=raw\|anon\|artifact`, `?views=group-only\|split` |
| **Language Parity** | Full bilingual support (`en` / `ko`, 613 keys each, Toss `~해요` 체 Korean UX writing; `localStorage` is strictly limited to `meetingmirror:lang`) |

---

## 2. Implemented Capability Inventory

1. **Notes-Only Local Engine, Exact-Order Combined Input & Provenance Honesty (`src/lib/ledger.ts`, `src/lib/personal.ts`, `src/app/api/probe/route.ts`):**
   - `buildNotesOnlyDecisionLedger({ actualMinutes, lang })` parses user notes via `parseActualMinutesLines()`, inspects text-level execution ambiguity strictly without hallucinating timestamps/speakers/unmentioned topics, and avoids false positives on concrete deadlines (e.g., `"Mina will send the follow-up email by 3 pm Friday"`, `"Alex will send the report no later than Friday at 2 pm"`, `"민수가 다음 주 월요일 오전 9시에 보고서를 보낸다."`).
   - Combined transcript + `actualMinutes` in `buildDecisionLedger()` preserves **every pasted line in its original order** (1 pasted line → 1 row; 4 pasted lines against 3 topics → 4 rows with unmatched extra lines evaluated via honest notes-only inspection).
   - Every preset and custom condition carries honest `ConditionOrigin` (`undecided`, `deferred-or-unadopted` for `pilot-cond-1`/`pilot-cond-2`/`incident-cond-2`, `omitted-detail`, `wording-ambiguity`), clock-free/speaker-name-free `TwoWayReading`, and blame-free `defaultCheckQuestion`.
   - `POST /api/probe` accepts `actualMinutes` even when `transcript` is empty (returning `400` only when both are empty), while `MeetingMirrorProvider` executes notes-only probes 100% locally via `buildDynamicProbeFallback()` with zero `fetch("/api/probe")` calls.

2. **Fluent 2 Web Start Surface (`/`, `HomeStart.tsx`, `SetupView.tsx`):**
   - General mode opens on a single-column Fluent 2 start surface (`max-width: 780px`, `.mm-v27-home`) with a unified notes-or-transcript textarea (live format badge + optional pairing field), `6.19:1`/`6.26:1` WCAG 1.4.11 accessible outline, transparent browser-tab & server/AI disclosure, 1 primary `#0f6cbd` CTA (`Check notes`), 4 one-click example pills (wrapping cleanly on `390px`), and 1 honest before/after example card (`05:35 · 28:52`, zero fake `09:10`/`09:40` clocks).
   - Study URLs (`?condition=C0|C1|C2`, `?mode=research`, or persisted `v7`–`v3` study sessions) trigger a synchronous pre-paint shield in `layout.tsx` covering `.mm-v27-home` so general UI never flashes; controlled `C0`/`C1`/`C2` arms lock `data-theme="light"` so participant luminance stays constant regardless of OS dark mode.

3. **Unified Document + `360px` Inspector & Live Copy Preview Workspace (`/mirror`, `NotesWorkspace.tsx`, `LineReview.tsx`, `RewriteDraft.tsx`, `useMinutesPatch.ts`, `marks.tsx`, `ExecutionProbe.tsx`):**
   - General mode eliminates the 4-step header wizard, Personal View tab, `GuideStrip`, `TomorrowTrack` fake clocks, and 4-way redundant controls, presenting one crisp numbered document beside a `360px` Inline Drawer (`< 1100px` overlay/bottom sheet with `Escape` focus restoration and modal Tab trap).
   - **Fix or Ask:** Default safe **`Attach a question`** (`attachedQuestions[rowId]`, mutually exclusive with row rewrites/counterfactuals) inserts an inline `To confirm:` callout without asserting an unagreed decision; **`Edit the line`** preserves visible `Proposal` / `(to confirm)` tags (`marks.tsx`) and checks live EN/KO temporal contradictions (`continuity.ts`, including `점검하기 전에 / 확인하기 전에 ... 먼저 보낸다`).
   - **Deduplicated Unified Copy (`buildMinutesPatch`):** `unifiedPlainText` lists each attached question once inline with zero duplicate trailing footer and zero stacked draft qualifiers; `questionsOnlyText` powers `Copy questions only`; read-only **Copy Preview** shows exact clipboard text with explicit `"Copied · nothing sent automatically"` feedback.
   - **Honest 4-State Anti-Self-Grading & Unowned-Prerequisite Deadlock Guard:**
     - `open` *(Fluent Warning)* — Omitted/undecided conditions or active contradictions (`live.hasContradiction` / `hasInternalOrderConflict` ALWAYS take precedence over manual `resolved` across `NotesWorkspace`, `NoteSheet`, and `TakeawayView`).
     - `model-aligned` *(Fluent Brand / Amber)* — Attached question or local draft edit (explicitly unconfirmed).
     - `self-marked` *(Neutral)* — Manual `resolved` mark (never spoofs team recheck; reversible).
     - `recheck-verified` *(Fluent Success Emerald)* — Reached **only** via real observed draft-bound `MM1:` teammate recheck matching `recheckProbeDraftSigs` with compatible answers AND explicit prerequisite ownership (`recheckPrereqOwners` checkbox in `ExecutionProbe`, hidden in notes-only sessions). Both `gate+gate` and `gate+clarify` with `prerequisiteOwned: false` return `deadlock-risk`.

4. **Isolated Research Protocols & Optional `/takeaway` (`/predict`, `/mirror`, `/takeaway`):**
   - `/predict` is strictly research-only (general sessions redirect immediately before rendering; `C1`/`C2` require all topic recall picks before completing, and direct `/mirror` or `/takeaway` visits redirect back to `/predict` without stamping `stepEnteredAt`, `roomExpectationsFrozenAt`, or `withinModeProbe.exposureOrder`).
   - `?framing=anon` is preserved across both general and research modes (`?framing=raw` stays strictly research-gated), and shared `useSpeakerMask` masks names across rendered text, question editors (on blur/attach), preview, clipboard, check-in, follow-up, and `/predict`.
   - `/takeaway` uses clean neutral Fluent 2 cards (zero Klein Blue slab), keeping `ContinuityPanel` (`held` / `slipped` / `recurred` / `unobserved`), collapsed unmounted private memos, and `isResearchMode`-only `mm-study-v1` export intact.
   - Research Personal View (`?mode=research&views=split`) renders on a recessed neutral Fluent 2 card (`colorNeutralBackground3`, zero dark-mode hijack) with disclosure suppression (`>= 2` pre-edit peers & `> 2` speakers).

---

## 3. Codebase Map & Data Contracts

| Path | Responsibility & Key Symbols |
| --- | --- |
| `src/lib/ledger.ts` | `ConditionOrigin`, `TwoWayReading`, `buildNotesOnlyDecisionLedger()`, `parseActualMinutesLines()`, `buildDecisionLedger(actualMinutes)`, `buildMinutesPatch()` (`unifiedPlainText`, `questionsOnlyText`), `buildTurnDotMap()`, `evaluateExecutionCompatibility()` (`prerequisiteOwned`), `buildRowVerificationState()`, `buildRoleFollowUpClauses()`, `validateRepairTextSafety()` |
| `src/lib/continuity.ts` | `evaluateLiveMinutesRewrite()` (EN/KO execution-before-check contradiction guards), `analyzeNextMeetingDrift()` (`held`/`slipped`/`recurred`/`unobserved`), `buildCurrentContinuityRecord()`, `buildTeamBlindSpotMap()` |
| `src/lib/personal.ts` & `src/app/api/probe/route.ts` | `POST /api/probe`, `buildDynamicProbeFallback()` (transcript + notes-only), `buildPersonalMirrorReport()`, `buildGroupFramingView()`, `scrubNonFocusSpeakers()` |
| `src/lib/transcript.ts` & `cadence.ts` | `parseTranscript()`, `matchExactPresetId()`, `TRANSCRIPT_PRESETS` (byte-preserved), `detectTranscriptFormat()`, `normalizeTranscript()`, `computeCadencePhases()` |
| `src/lib/rashomon.ts` | `BlindPinPacket` (`mm-packet-v1`, optional `recheckPrereqOwners`, strict allowlist excluding `attachedQuestions`/`roomExpectations`/`personalHabits`), `computeTranscriptHash()`, `computeDraftBoundRowSignature()`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `buildMergedRashomonPack()` |
| `src/context/MeetingMirrorProvider.tsx` | Client provider (`STORAGE_KEY = "meetingmirror:v7"`, `sessionStorage` only), `isNotesOnlySession`, `startNotesOnlyAudit()`, `attachedQuestions`, `setAttachedQuestion()`, `recheckPrereqOwners`, `setRecheckPrereqOwner()`, pre-mirror freeze with `C1`/`C2` incomplete-recall guard, `groupFramingMode`, `studyViewMode`, `StudyTelemetryExport` |
| `src/components/meetingmirror/` | `HeaderNav`, `HomeStart`, `SetupView`, `NotesWorkspace`, `LineReview`, `RewriteDraft`, `useMinutesPatch`, `marks`, `ExecutionProbe`, `MirrorView`, `PersonalMirrorView`, `PredictView`, `TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`, `GapCard`, `SummaryDocument`, `InspectorSheet`, `TeamPacketPanel`, `MeetingScoreTimeline`, `DotMap`, `ScenarioBento`, `primitives`, `icons`, `lib` |
| `src/i18n/messages.ts` | Complete 1:1 `en` and `ko` dictionaries (`MessageKey`, 613 keys each, Toss `~해요` 체 KO prose, zero `"리허설/dry-run/rehearse"`, zero emojis) |
| `scripts/verify-zero-key.mjs` | Cross-platform zero-key 22-scenario verification suite (`npm run verify`, `S1–S22` incl. `S22/l` Ver.27 regressions) |
| `scripts/aggregate-study-logs.mjs` | Zero-dependency CLI aggregator converting `mm-study-v1` JSON logs to a 59-column flat CSV (`npm run study:csv`) |

### Key Serialization Formats

- **`BlindPinPacket` (`version: "mm-packet-v1"`):**
  `{ version, packetId, transcriptHash, turnCount, speaker, exportedAt, predictedDissentClosed, predictedQuietSpeaker, intendedStance, intendedNote, markedTurnIds, pinFeels, peekedTranscript, topicFeels?, topicActions?, nextActionPlan?, packetPhase?, conditionalProbes?, recheckProbes?, recheckPrereqOwners?, recheckSignature?, rowRecheckSignatures? }`
  Encoded as base64url UTF-8 prefixed with `MM1:`. **Strictly excludes** `attachedQuestions`, `roomExpectations`, `personalHabits`, raw transcript utterances, and rewritten prose.
- **`StudyTelemetryExport` (`version: "mm-study-v1"`):**
  `{ exportedAt, version, studyCondition, participantId, lang, presetId, transcriptHash, turnCount, focusPerson, mirrorMode, mediationMode, packOrigin, mergedTeamPacketCount, prediction, calibration, rashomonSummary, reflections, contestedAuditTrail, chosenTrigger, checkIn, postProbe, withinModeProbe, telemetry, executionVerification?, splitMirror? }`
  Contains zero raw transcript text, zero private jot prose, and zero personal habit prose.

---

## 4. Non-Negotiable Design & Technical Invariants

1. **Official Microsoft Fluent 2 Web Design System ([DESIGN.md](../DESIGN.md)):**
   - Exact verified `@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` and OS-linked `webDarkTheme`, `16/24px` comfortable document body (`Segoe UI` system stack + `Noto Sans KR` leading in `html:lang(ko)` + ASCII-only `Geist Mono`), `6.19:1`/`6.26:1` accessible input boundaries (`WCAG 2.1 SC 1.4.11`), `>= 4.5:1` text contrast, max 1 primary brand button per viewport, zero red-filled buttons, zero `backdrop-filter`, zero Klein Blue slabs or Obsidian dark-mode privacy hijacks, zero UI emojis, zero fake `09:10`/`09:40` clocks, `data-theme="light"` lock on `C0`/`C1`/`C2`, `data-ink="plain"` on `/predict`, `C0`, study entry, and Personal View, synchronous pre-paint study shield in `layout.tsx`, and `52px` single-row `HeaderNav`.
2. **Honest 4-State Verification, Contradiction Precedence & Deadlock Guard:**
   - Active contradictions (`live.hasContradiction` / `hasInternalOrderConflict`) override manual `resolved` everywhere; `recheck-verified` emerald requires real observed compatible, draft-compliant, prerequisite-owned `MM1:` recheck (`gate+gate` and `gate+clarify` with `prerequisiteOwned: false` return `deadlock-risk`).
3. **Notes-Only, Combined-Input & Proposal Honesty:**
   - Keep `Proposal` / `(to confirm)` visible (`marks.tsx`), preserve every pasted minutes line in original order, run notes-only 100% locally with zero fabricated timestamps/speakers or concrete-deadline false positives, and keep `unifiedPlainText` deduplicated with separate `questionsOnlyText`.
4. **Privacy, Research Isolation & Schema Parity:**
   - `sessionStorage`-only persistence (`meetingmirror:v7`; `localStorage` limited to `meetingmirror:lang`), strict `MM1:` exclusion of `attachedQuestions`/`roomExpectations`/`personalHabits`, full `?framing=anon` masking across all rendered & editable surfaces, strict `?framing=raw` research gating, research-only `/predict` with enforced `C1`/`C2` completion & non-freezing bypass redirects, hidden IPA/TKI, no `useSearchParams()` without `<Suspense>`, synchronized strict OpenAI schemas, 613/613 EN/KO parity, and strictly fictional neutral speaker names.
