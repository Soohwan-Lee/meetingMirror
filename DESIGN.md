# MeetingMirror design

**World: Split Mirror Studio (Ver.26.0 — Direct Order Patching & Text Diet).** Three distinct material fields, each with one meaning, anchored by one unmistakable signature: **the seam** — a hard vertical line with Daylight on its left and Obsidian on its right.

| Field | Meaning | Where it owns the page |
|---|---|---|
| **Daylight** (`#F4F6FA` / `#FFFFFF`) | What the team shares | Home left half, `/predict`, `/mirror` Group View, `/takeaway` |
| **Obsidian** (`#0B0E14` / `#131823`) | What only I see | Home right half, `/mirror` Personal View (whole page, header included), opened private memo island |
| **Cobalt / Klein** (`#2850F7` / `#0A2BB8`) | What I choose, and what goes out to the team | Primary actions, selection, focus, Home seam CTA, `/takeaway` message slab, Home closing band |

Dark is not a user preference here — it is the **privacy state**. Switching lenses turns the entire workspace over along the seam.

This file is the visual contract. Tokens live in `@layer tokens` of `src/app/globals.css`; change them there and here together.

## Rules

1. **Elevation is one composite token.** A component takes `--elev-1`, `--elev-2`, `--elev-3`, or `--recess` as its `box-shadow` and sets no separate outer `border`.
2. **One `--elev-2` work surface per area.** Inside it, divide with `--hair` and generous space — never nest an elevated card inside an elevated card (only a recessed tray `--recess` may sit inside).
3. **Pressable vs. structural edges.** A line you can press uses `--ctl` (`>= 3.0:1` on every ground) or a filled shape with `>= 3.0:1` contrast. A line you read past uses `--hair` or `--hair-2`.
4. **Cobalt means choice and locus, never status.** Primary buttons, active selections, focus rings, and current-step nodes use `--pen` (`#2850F7`). Klein blue (`#0A2BB8`) marks outgoing team messages and the Home close — collapsing to graphite (`#0C111D`) under `data-ink="plain"` / `C0`.
5. **Obsidian implies plain ink by construction.** `[data-surface="obsidian"]` maps `--pen` and all status tokens to cool monochrome silver/slate and suppresses status shapes automatically.
6. **Four honest status states (hue + shape + word).** Status hues stay at mark scale and describe a decision line or action order, never a person. `self-marked` (slate square) never spoofs `recheck-verified` (emerald dot with white check).
7. **Two authored motions only.** The **seam wipe** (`520ms`, `--ease-seam`, Obsidian from right / Daylight from left) and the **snap to alignment** (`640ms`, Collision Timeline settling into one order, never on load). Everything else is feedback `<= 220ms`; `prefers-reduced-motion: reduce` turns authored motions into a `160ms` crossfade.
8. **Typography & scripts.** `Schibsted Grotesk` (Latin), `Noto Sans KR` (Hangul, leading in `html:lang(ko)` for native punctuation kerning), and `Geist Mono` strictly for ASCII clock times and indices. Hangul never enters monospace, and `font-variant-numeric: tabular-nums` is scoped to numeric badges rather than `body`.
9. **Zero AI-slop tropes.** No warm beige/cream paper, no eyebrow kickers above headings, no one-sided left accent bars on rounded containers, no `backdrop-filter` glass blur, no glows or decorative gradients, no red-filled buttons, no serif or pixel fonts, and no UI emojis.
10. **Header & study integrity.** Single-row opaque `56px` `HeaderNav` inheriting `<html data-surface>` before paint via `useLayoutEffect`. Study links (`?condition=C0|C1|C2`, `?mode=research`, and legacy `v7`–`v3` study sessions) activate a synchronous pre-paint shield in `layout.tsx` so general-mode chrome never flashes before hydration.

## Colour

### Daylight (`:root, [data-surface="daylight"]`)

| Token | Hex | Use |
|---|---|---|
| `--canvas` | `#F4F6FA` | Page ground |
| `--surface` | `#FFFFFF` | Sheets, cards, fields, header |
| `--well` / `--well-2` | `#ECEFF5` / `#E1E6EF` | Recessed beds, row hover, own-notes studio band, initials |
| `--ink` / `--ink-hover` | `#0C111D` / `#1B2333` | Primary text, plain-ink primary button |
| `--ink-2` / `--ink-3` | `#3A4354` / `#566074` | Secondary & muted text, placeholders |
| `--ctl` | `#768196` | Control outlines, radios, switch off, timeline rail |
| `--hair` / `--hair-2` | `#E6EAF1` / `#D5DBE6` | Decorative rules only |
| `--pen` / `-hover` / `-press` | `#2850F7` / `#1E40D8` / `#1B3BCC` | Primary action, selection, focus, active step (`#385FFF` hover on seam CTA) |
| `--pen-bg` / `--pen-line` | `#EAF0FF` / `#B9C8FF` | Selected option tint & edge |
| `--rose-bg` / `-line` / `-ink` / `-dot` | `#FFEEF0` / `#F7B9C3` / `#B4233C` / `#E0354F` | `open` |
| `--amber-bg` / `-line` / `-ink` / `-dot` | `#FFF4DB` / `#F2CE85` / `#8A4B00` / `#B56B00` | `model-aligned` (hypothetical) |
| `--slate-dot` | `#64748B` | `self-marked` neutral square (`--well` tint, `--ink-2` text) |
| `--emerald-bg` / `-line` / `-ink` / `-dot` | `#E6F7EF` / `#A6E0C5` / `#0B6B4A` / `#0A8C5F` | `recheck-verified` |

### Obsidian (`[data-surface="obsidian"]`)

| Token | Hex | Use |
|---|---|---|
| `--canvas` | `#0B0E14` | Private page ground (and Home right half) |
| `--surface` | `#131823` | Private folio, header in Personal View, private memo island |
| `--well` / `--well-2` | `#1A2130` / `#232C3D` | Hover, chips, active rail row, initials |
| `--inset` | `#070A0F` | Recessed facing comparison tray, scale track, textarea |
| `--ink` / `--ink-2` / `--ink-3` | `#EEF1F6` / `#C3CAD6` / `#9AA4B5` | Silver-white text & silver primary button (`--on-ink: #0B0E14`) |
| `--ctl` | `#7C879A` | Control outlines (`>= 3.86:1` on all dark surfaces) |
| `--hair` / `--hair-2` | `#1F2634` / `#2A3345` | Decorative rules & tray seam |

### Klein (`[data-surface="klein"]`)

| Token | Hex | Use |
|---|---|---|
| `--canvas` / `--surface` | `#0A2BB8` / `#0823A0` | `/takeaway` outgoing message slab & Home closing band (collapses to `#0C111D` / `#1B2333` under `data-ink="plain"`) |
| `--ink` / `--ink-2` | `#FFFFFF` / `#C9D4FF` | Text & muted metadata on Klein |
| `--ctl` / `--hair` | `#93A6FF` / `#3350DB` | Control edges & dividers |
| `--light-bg` / `--light-ink` | `#FFFFFF` / `#2850F7` | Solid white copy/start button on Klein (`#0C111D` text under plain) |

### Contrast (WCAG 2.1 AA, verified floor)

- **Daylight text (`>= 4.5:1`):** `ink` `15.05–18.85`, `ink-2` `7.94–9.94`, `ink-3` `5.04–6.32`, `pen` `4.68–5.86`, `rose-ink` `5.16–6.46`, `amber-ink` `5.43–6.80`, `emerald-ink` `5.21–6.52`.
- **Daylight controls & marks (`>= 3.0:1`):** `ctl` `3.13–3.92`, `rose-dot` `3.49–4.38`, `amber-dot` `3.30–4.14`, `emerald-dot` `3.40–4.26`, `slate-dot` `3.79–4.75`.
- **Obsidian (`>= 4.5:1` text, `>= 3.0:1` controls):** `ink` `12.37–17.50`, `ink-2` `8.49–11.71`, `ink-3` `5.57–7.88`, `ctl` `3.86–5.46`, silver primary button `17.06`.
- **Klein & Seam CTA:** white on Klein `10.24`, `#C9D4FF` on Klein `6.99`, `#93A6FF` edge `4.45`, seam CTA rest `#2850F7` (`3.29` vs Obsidian / `5.86` white text) & hover `#385FFF` (`3.83+` vs Obsidian / `4.94` white text) with crisp white perimeter ring.

## Where a line stands

| State | Mark | Collision Timeline rail |
|---|---|---|
| `open` | Hollow rose ring (`2px` stroke) | Solid `--ctl` lane A; dropped lane B stop with `2px` rose return connector |
| `model-aligned` | Solid amber dot | Dashed amber `5 4`, single lane A |
| `self-marked` | Neutral slate square (`9px`, `radius 2px`) | Dashed slate, square stops, single lane A |
| `recheck-verified` | Solid emerald dot with white check | Solid emerald `2px`, checked stops, single lane A |

## Type & Elevation

- **Type scale:** `--t-micro` `12px`, `--t-meta` `13px`, `--t-ui` `15px`, `--t-field` `16px`, `--t-lead` `17px`, `--t-line` `22px`, `--t-title` `30px`, `--t-h2` `40px` (`30px` mobile), `--t-hero` `clamp(2.5rem, 4.6vw, 4.5rem)` (`clamp(2.35rem, 4.1vw, 4rem)` EN). Dark surfaces (`obsidian`, `klein`) bump leading and `+0.005em` tracking.
- **Shape & spacing:** Stage/split object `24px`, cards `16px`, controls `12px`, chips `8px`, hero CTAs & lens switch `999px`. Coarse-pointer touch targets `>= 44×44px`.

## Signature moves

1. **The Split Seam & Lens Flip (`HeaderNav`, `SetupView`, `ShowcaseWindow`, `MirrorView`):** Home opens on a full-bleed 50/50 Daylight | Obsidian stage with mirrored typography and one live dual-material Split Object straddling the seam. On `/mirror`, `switchLens` uses `flushSync` + `document.startViewTransition` to wipe Obsidian in from the right and Daylight in from the left (`520ms --ease-seam`, instant fallback & reduced-motion safe).
2. **The Interactive Two-Lane Tomorrow Collision Timeline (`TomorrowTrack`) & Inline Cloze (`LineStage`):** Inside a recessed `--inset` tray, stops run along lane A by their Geist Mono clock times with concise verb chips. When a later stop holds a precondition an earlier one needed, that stop drops to lane B as a pressable/draggable control with a hollow rose ring and a `2px` rose return connector. Pressing or dragging the dropped stop opens action-first placement slots right inside the tray (`before`, `just-before`, `split-later`, `after-start`, `alongside`); partial (`1/2`) and conflicting selections stay honestly `split`/`open`, while conflict-free completion snaps the timeline to a single aligned rail in `640ms` and auto-collapses the option tray into inline `+` diff chips below the decision headline.
3. **Monochrome Visual Focus on `/predict` & Obsidian Personal View (`PredictView`, `PersonalMirrorView`):** `/predict` pairs 2-node monochrome order cards (`●───▶○`) with a Single-Question Swap (Q1 folds into a 1-line summary chip as Q2 slides into the same sheet) and a static non-overlapping dock. Obsidian Personal View uses pure monochrome geometric fork glyphs (`●═══●` vs. `●──<`), a dashed border with `[Sample · not your team]` for sample comparisons vs. solid border for anonymized observed team replies, trigger-underlined own-turn quotes, and a 1-tap speech bubble with on-demand editing.
