# CLAUDE.md

This file provides guidance to Claude Code (`claude.ai/code`) and other AI coding agents working in this repository. Canonical shared agent rules live in [AGENTS.md](AGENTS.md), and the full engineering handoff lives in [docs/HANDOFF.md](docs/HANDOFF.md).

## Obsidian Vault Location

- The Obsidian vault lives at `<Desktop>/soohwan` on both Windows (`C:\Users\USER\Desktop\soohwan`) and macOS (`~/Desktop/soohwan`) — OS path syntax differs, relative vault location is identical.
- MeetingMirror research notes live at `<Desktop>/soohwan/10 Project/13 RESEARCH-PRIVATE/13.0 Future Preparing Research/2028 IUI - Meeting Mirror` (private unpublished work; never leak vault details or local absolute paths into public repo docs, code, or commits).
- Private research handoff note: `<ObsidianVault>/MM00 - AI Handoff & Status (261217).md`.

## Commands

```bash
npm run dev      # start dev server (Turbopack) at http://localhost:3000
npm run lint     # ESLint (ignores archive/)
npm run build    # production build + strict TypeScript check
npm run verify   # zero-key 22-scenario check against .next production build (requires build first)
```

On Windows PowerShell 5.1, chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` rather than `&&`.

## Environment

Copy `.env.example` to `.env.local` and add `OPENAI_API_KEY`. Without it, every route and scenario runs deterministically using local mock & Rashomon engines — no API key is required for local development or verification. Notes-only inspection always runs 100% locally in the browser with zero network calls.

## Architecture (Pre-Send Meeting Notes Check · Ver.27.0 — Official Microsoft Fluent 2 Web)

MeetingMirror is a **Pre-Send Meeting Notes Check** workspace (*"Catch lines your team could read differently, before you send the notes."* / *"회의록을 보내기 전에, 다르게 읽힐 문장을 먼저 찾아요."*) built on Next.js App Router, `sessionStorage` (`meetingmirror:v7`), verified official **Microsoft Fluent 2 Web** tokens (`@fluentui/tokens@1.0.0-alpha.25` `webLightTheme` + OS-linked `webDarkTheme`), and deterministic zero-key / OpenAI APIs:

- **`src/lib/ledger.ts`** — Notes-only & combined transcript+notes ledger (`buildNotesOnlyDecisionLedger()`, `parseActualMinutesLines()`, `buildDecisionLedger(actualMinutes)` preserving every pasted line in original order), honest condition provenance (`ConditionOrigin`, clock-free `TwoWayReading`, blame-free `defaultCheckQuestion`), deduplicated `buildMinutesPatch()` (`unifiedPlainText` + `questionsOnlyText` + consolidated draft qualifiers), `buildTurnDotMap()`, `evaluateExecutionCompatibility()` (with `prerequisiteOwned: false` unowned-prerequisite `deadlock-risk` guard across `gate+gate` and `gate+clarify`), and 4-state `buildRowVerificationState()` (contradictions beat manual `resolved`; `attachedQuestion` stays amber `model-aligned`).
- **`src/lib/personal.ts` & `src/app/api/probe/route.ts`** — Turn-grounded `POST /api/probe` endpoint (strict OpenAI JSON schema + deterministic `buildDynamicProbeFallback` supporting transcript + `actualMinutes` or notes-only `actualMinutes`; returns `400` only when both are empty), `buildPersonalMirrorReport()` (disclosure suppression, `focusPerson`-only quotes, `savedIntention` vs `observedUse`), and `buildGroupFramingView()` (`raw` / `anon` / `artifact`).
- **`src/lib/transcript.ts` & `src/lib/cadence.ts`** — Multi-format parser (`parseTranscript()`, `matchExactPresetId()`, `computeCadencePhases()`), cutoff (`<= 5s`) & minimal-response signals, and 4 byte-preserved everyday bilingual presets (`TRANSCRIPT_PRESETS`).
- **`src/lib/continuity.ts`** — Live Minutes Redline evaluator (`evaluateLiveMinutesRewrite()` with EN/KO execution-before-check contradiction guards including `점검하기 전에 / 확인하기 전에 ... 먼저 보낸다`), Week-2 follow-up presets, deterministic Decision Drift Diff (`analyzeNextMeetingDrift()` with denominator-excluded `unobserved`), and behavior-level Team Recurring Blind-Spot Map (`buildTeamBlindSpotMap()`).
- **`src/lib/rashomon.ts`** — Multi-party divergence model (`getRashomonPack()`, `computeRashomonSummary()`) and `mm-packet-v1` team protocol (`computeTranscriptHash()`, `computeDraftBoundRowSignature()`, `createBlindPinPacket()` carrying optional `recheckPrereqOwners` while strictly excluding `attachedQuestions`, `roomExpectations`, and `personalHabits`, UTF-8-safe `encodePacketCode()`/`decodeBlindPinPacket()`, `buildMergedRashomonPack()`).
- **`src/context/MeetingMirrorProvider.tsx`** — `sessionStorage`-only state (`meetingmirror:v7`; `localStorage` limited strictly to `meetingmirror:lang`), `isNotesOnlySession`, `startNotesOnlyAudit()` (100% local probes, zero `/api/probe` fetch), `attachedQuestions` & `setAttachedQuestion()`, `recheckPrereqOwners` & `setRecheckPrereqOwner()`, pre-mirror freeze guarded against incomplete `C1`/`C2` recall, preserved `?framing=anon` (`?framing=raw` strictly research-gated), `?mode=research` / `C0|C1|C2`, and allowlisted `mm-study-v1` export.
- **Routes & Views (`src/components/meetingmirror/` — Official Microsoft Fluent 2 Web · Ver.27.0, governed by [DESIGN.md](DESIGN.md)):**
  - `layout.tsx` & `HeaderNav` — Fluent 2 system stack + `Noto Sans KR` + ASCII-only `Geist Mono`, synchronous pre-paint study shield covering `.mm-v27-home`, `52px` single-row Fluent command bar (general mode: brand + document status + lang + menu, zero 4-step rail; study mode: protocol steps + `data-theme="light"` lock on `C0`/`C1`/`C2` + `data-ink="plain"` on `/predict`, `C0`, study entry, and Personal View).
  - `/` (`HomeStart`, `SetupView`) — General mode: single-column Fluent 2 start page with unified notes/transcript input, `6.19:1`/`6.26:1` accessible outline, honest privacy/AI disclosure, 1 primary CTA, 4 one-click examples, and 1 honest `05:35 · 28:52` before/after card. Study mode: plain-ink `SetupView` & `ResearcherSettings`.
  - `/mirror` (`NotesWorkspace`, `LineReview`, `RewriteDraft`, `useMinutesPatch`, `MirrorView`, `PersonalMirrorView`, `ExecutionProbe`, `GapCard`) — General mode: unified Fluent 2 Document + `360px` Inline/Overlay Inspector & Live Copy Preview Drawer (Escape focus restoration, clock-free 2-way readings, safe default `Attach a question` vs `Edit the line` with visible `Proposal` markers via `marks.tsx`, collapsed quotes & optional prerequisite-owned `ExecutionProbe` hidden in notes-only mode, zero Personal View tab or fake clocks). Study mode preserves `C0`, `C1`/`C2` blind-recall redirect, `?framing=raw|anon|artifact` masking, and `?views=split` recessed-neutral `PersonalMirrorView`.
  - `/predict` (`PredictView`) — Strictly research-only (`C1`/`C2` mandatory blind recall requiring all topic answers; general sessions redirect immediately before rendering).
  - `/takeaway` (`TakeawayView`, `NoteSheet`, `MessageComposer`, `ContinuityPanel`) — Neutral Fluent 2 cards (zero Klein Blue slab), contradiction-honest 4-state badges, explicit no-auto-send notice, full `useSpeakerMask` anonymization under `anon`/`C1`/`C2`, collapsed private memo fold, and `isResearchMode`-only `mm-study-v1` export.

## Critical Invariants

- **Honest 4-state anti-self-grading, contradiction precedence & deadlock guard:** Never conceal active contradictions (`live.hasContradiction` / `hasInternalOrderConflict`) behind manual `resolved`; never spoof `recheck-verified` emerald without real observed compatible, draft-compliant, prerequisite-owned `MM1:` teammate recheck (`gate+gate` and `gate+clarify` with `prerequisiteOwned: false` return `deadlock-risk`).
- **Proposal & notes-only honesty:** Keep `Proposal` / `(to confirm)` markers visible (`marks.tsx`), distinguish `undecided` vs. `deferred-or-unadopted`, preserve every pasted minutes line in combined inputs, and run notes-only 100% locally with zero fabricated timestamps/speakers or concrete-deadline false positives.
- **Privacy & research isolation:** Exclude `attachedQuestions`, `roomExpectations`, and `personalHabits` from `MM1:` packets; honor `?framing=anon` uniformly (including question editors on blur/attach, preview, clipboard, check-in, follow-up, and `/predict`) while gating `?framing=raw` to research mode; enforce mandatory `C1`/`C2` blind recall without premature exposure freezing; keep IPA/TKI hidden in `internalAnalysis` and collapsed `InteractionDynamicsPanel`.
- **Official Microsoft Fluent 2 Web ([DESIGN.md](DESIGN.md)):** Verified `@fluentui/tokens` light/dark tokens respecting OS theme in general mode, locked light theme (`data-theme="light"`) on `C0`/`C1`/`C2`, `16/24px` comfortable document body, `>= 3:1` accessible input outlines, `>= 4.5:1` text contrast, zero red-filled buttons, zero `backdrop-filter`, zero Klein Blue or Obsidian dark-mode privacy hijacks, zero UI emojis, zero `"리허설/dry-run/rehearse"`, exact 613/613 EN/KO parity, no `useSearchParams()` without `<Suspense>`, UTF-8-safe `MM1:` encoding, synchronized strict OpenAI schemas, and staged commits + mandatory pre-push checks in [AGENTS.md](AGENTS.md).

## Deployment & Handoff

- Production URL: `https://meeting-training.vercel.app` (auto-deploys on push to `origin/main`).
- Before starting non-trivial changes, read [docs/HANDOFF.md](docs/HANDOFF.md) and (if authorized on the local workspace) the private vault handoff note `MM00 - AI Handoff & Status (261217).md`.
