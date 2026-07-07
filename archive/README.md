# archive/

Superseded implementations, kept for reference. Not compiled or linted (excluded in `tsconfig.json` and `eslint.config.mjs`).

## legacy-v1/
The original **MeetingMirror** prototype: a single-session, multi-step flow (IPA/TKI-based) that analyzed one transcript across `/mirror`, `/moments`, `/portrait`, `/experiment`, `/follow-up`.

Superseded 2026-07-07 by **Running Mirror** — a longitudinal, honest-mirror self-reflection tool (pre/during/post loop, cross-meeting-type patterns, accumulation over time). See the Obsidian proposal `MM - Proposal (Ver.7.0 · Running Mirror · 260707)`.

Reusable bits pulled forward: OpenAI Responses API call pattern (`/v1/responses`, `gpt-5.4-mini`, `text.format.type: "json_schema"`), sample transcripts, EN/KO i18n toggle.
