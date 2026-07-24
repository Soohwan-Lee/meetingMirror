<div align="center">

# Meeting Mirror

**One honest thing about how you showed up in a meeting — with the exact quotes that prove it.**

Paste a meeting transcript. Meeting Mirror names the single uncomfortable pattern in how you showed up, shows you the moments it came from, and lets you choose how bluntly it's said. Do it across a few meetings and it starts to show what *keeps* repeating — and whether the thing you set out to change actually changed.

<br />

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-Responses%20API-412991?logo=openai&logoColor=white)
![i18n](https://img.shields.io/badge/i18n-EN%20%2F%20KO-4b5563)

<br />

![Meeting Mirror landing page](docs/screenshots/01-landing.png)

</div>

---

## Table of contents

- [Why it exists](#why-it-exists)
- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [The core loop](#the-core-loop)
- [Design principles](#design-principles)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Privacy](#privacy)
- [Scope & limitations](#scope--limitations)
- [Verification](#verification)
- [Archive](#archive)

---

## Why it exists

Most "communication feedback" tools either flatter you or reduce you to a score. Neither helps: praise doesn't change behavior, and a dashboard turns a person into a metric.

Meeting Mirror is an HCI research prototype that takes a different stance. It reads a real transcript and returns **one** observation — the most identity-threatening true thing about how you showed up — framed as a **trade-off** (what the behavior buys you *and* what it costs), and grounded in **exact quotes** so it can't hand-wave. You decide how directly it's phrased. Then, meeting after meeting, it tracks whether the pattern actually shifts.

No personality types. No scores. No "communication Fitbit." Just a mirror that's honest and points at evidence.

---

## What it does

| Moment | Screen | What happens |
| --- | --- | --- |
| **Before** a meeting | `/prime` | Pick one small, concrete thing to try (e.g. *ask before asserting*) and keep it visible. |
| **After** a meeting | `/inbox` → read card | Paste a transcript, choose which speaker is you, and get one honest read with its evidence. |
| **Over time** | `/mirror` | Once a few reads exist, see what repeats, where it changes by meeting type, and what shifted. |

Three mechanisms make the read trustworthy rather than just blunt:

- **🎚️ Honesty dial** — the *same* observation and the *same* evidence, delivered at three intensities: **Gentle → Honest → Brutal**. Only the directness of the wording changes, never the facts. It opens at *Honest* and is never softened for you by default.
- **🛡️ Flinch guard** — mark a read *"No, this misses"* and the app doesn't cave. It asks you to point at the specific quote that doesn't hold up. Disagreement has to be grounded, same as the read.
- **🔁 Intention loop** — the focus you pick after one meeting is carried into the next, and that next read explicitly checks whether you actually did it — with a supporting or contradicting quote. Diagnosis becomes practice with feedback.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <b>The read</b><br/>
      One claim, its evidence, and the honesty dial.
      <br/><br/>
      <img src="docs/screenshots/02-read-open.png" alt="A post-meeting read with claim, evidence, and honesty dial" />
    </td>
    <td width="50%">
      <b>The intention loop</b><br/>
      "Did you do what you set out to?" — checked against the transcript.
      <br/><br/>
      <img src="docs/screenshots/04-intention-check.png" alt="A read that checks follow-through on a primed intention" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>Your meetings</b><br/>
      A calm timeline; each meeting gets one read.
      <br/><br/>
      <img src="docs/screenshots/03-inbox-timeline.png" alt="The meetings timeline grouped by week" />
    </td>
    <td width="50%">
      <b>What keeps repeating</b><br/>
      Narrative, not a dashboard.
      <br/><br/>
      <img src="docs/screenshots/06-running-mirror.png" alt="The longitudinal 'what keeps repeating' view" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>Onboarding</b><br/>
      Paste a transcript, pick which speaker is you.
      <br/><br/>
      <img src="docs/screenshots/07-onboarding.png" alt="Onboarding: paste a transcript and pick your speaker" />
    </td>
    <td width="50%">
      <b>Before a meeting</b><br/>
      Choose one thing to try and keep it in view.
      <br/><br/>
      <img src="docs/screenshots/05-prime.png" alt="Before-a-meeting priming screen" />
    </td>
  </tr>
</table>

---

## The core loop

```text
   ┌─────────────────────────────────────────────────────────────────┐
   │                                                                   │
   ▼                                                                   │
Before a meeting                After a meeting              Over time │
──────────────                  ─────────────                ──────────│
Pick one thing        ─────▶    Paste transcript    ─────▶   What keeps │
to try (intention)              → one honest read            repeating  │
                                → evidence quotes            across     │
                                → honesty dial               meetings   │
                                → "did you do the                       │
                                   thing you set out?" ──────────────────┘
                                   (checked with a quote)
```

The intention you carry in is stamped onto the meeting, and the next read judges your follow-through against the actual transcript. That single link — **insight → attempt → grounded feedback** — is what turns a one-off observation into something you can practice.

---

## Design principles

- **Behavior, not identity.** Every read is about what you *did* in specific moments, never who you *are*. No trait labels, no scores.
- **Evidence or it didn't happen.** Every claim carries 2–3 verbatim transcript quotes. The flinch guard holds the user to the same standard.
- **Honest by default, blunt on request.** The dial never softens the content — only the delivery — and it opens at *Honest*.
- **Say less.** One observation per meeting. The longitudinal view stays narrative and only speaks when there's signal.
- **Degrade gracefully.** With no API key, the whole app runs on a deterministic mock so the experience is always inspectable.

---

## Getting started

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. No API key is required to try it — the app runs end-to-end on deterministic mock reads out of the box. Click **"See a real read first"** to explore a fully populated demo.

---

## Configuration

Create `.env.local` for model-backed reads:

```text
OPENAI_API_KEY=sk-...
```

`OPENAI_API_KEY` is **optional**. Without it, every screen still works using deterministic mock post-reads and mock longitudinal synthesis (each such read is clearly labeled *"Sample read — not from a live model"*). With it, reads are produced by the OpenAI Responses API using strict JSON-schema structured output.

| Setting | Value |
| --- | --- |
| Model | `gpt-5.4-mini` |
| Output | Responses API, `text.format.type = "json_schema"`, `strict: true` |
| Fallback | `createMockPostRead()` / `createMockRunningMirror()` on missing key or API error |

---

## Architecture

Next.js App Router, one route per moment, all thin `"use client"` pages over a single in-memory store mounted once in the layout.

```
src/
├── app/
│   ├── page.tsx                    # Landing ("See a real read first" / "Start with my own meeting")
│   ├── onboarding/page.tsx         # Paste transcript → pick your speaker → auto-analyze
│   ├── inbox/page.tsx              # Meetings timeline + the expandable read card
│   ├── prime/page.tsx              # Before-a-meeting: pick one intention
│   ├── during/page.tsx             # Keep the intention visible (no fake live coaching)
│   ├── mirror/page.tsx             # "What keeps repeating" longitudinal view
│   └── api/
│       ├── post-read/route.ts      # One transcript → one PostRead (OpenAI or mock)
│       └── running-mirror/route.ts # Many reads → one narrative synthesis
├── context/MeetingStore.tsx        # Shared client store; sessionStorage-only persistence
├── lib/
│   ├── runningmirror.ts            # Domain types, strict JSON schemas, mock generators
│   ├── demoData.ts                 # The seeded demo (a five-meeting arc)
│   └── transcript.ts               # Speaker detection helpers
├── components/                     # PostReadCard, AddMeeting, StageNav, Hint, …
└── i18n/                           # EN / KO messages (kept key-symmetric)
```

**Key domain type** ([`src/lib/runningmirror.ts`](src/lib/runningmirror.ts)):

```ts
type PostRead = {
  meetingType: MeetingType;
  claim: string;                 // level-neutral observation, constant across intensities
  gentle: string;                // same claim + evidence, only the bluntness differs
  honest: string;                //   ↑ the default entry level
  unflinching: string;           //   ↑ names the excuse you'd reach for
  evidence: EvidenceMoment[];    // 2–3 grounded transcript quotes
  oneThing: string;              // one concrete next-meeting action
  confidence: "low" | "medium" | "high";
  intentionCheck: IntentionCheck | null;  // follow-through on a carried intention
  usedMock: boolean;
  modelUsed: string;
};
```

The `analysisJsonSchema` / `postReadJsonSchema` are `strict: true` with `additionalProperties: false`; **any schema change must be mirrored in the TypeScript type**.

---

## Privacy

Transcripts are sensitive, so they are treated that way:

- State is persisted to **`sessionStorage` only** — never `localStorage`, never a database. It's cleared when the tab closes.
- The read is computed from the text you paste and is not retained server-side.
- The UI states this plainly next to every transcript box.

---

## Scope & limitations

Meeting Mirror is a research prototype, not a performance-management product.

- Transcripts must already be **speaker-labeled**, e.g. `[00:31] Ethan: I think we ship it now.`
- No diarization, meeting capture, calendar integration, or live transcript ingestion.
- The `/during` screen deliberately shows a *preview* of a possible in-meeting nudge — it is not listening to anything.
- `internalAnalysis`-style debug fields are for prototyping and are not surfaced in the UI.

---

## Verification

There is no test suite; verification is lint + build, plus i18n key symmetry.

```bash
npm run lint
npm run build
```

The EN and KO message trees must have identical key sets.

---

## Archive

The original single-session prototype (IPA/TKI, `/moments` `/portrait` `/experiment` `/follow-up`) is preserved and excluded from the build:

- [`archive/legacy-v1/`](archive/legacy-v1) — superseded prototype
- [PRD](docs/PRD.md) · [Rough idea note](roughIdeaNote.md) — earlier research notes
