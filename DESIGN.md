# MeetingMirror design

**World: The Working Timetable (운행 시각표).** The paper staff use to run tomorrow's trains: warm stock, one hard-working grotesque, times in a strict column, thin rules, corrections in blue-black pen. MeetingMirror does the same job for tomorrow morning.

The world lends type, palette, density and one signature move. It never supplies layout, navigation or controls. No tickets, perforations, station signs, split-flap digits or paper texture.

**Modes.** The Home lead (headline, demo, three steps) persuades. Everything else is a workspace: fixed type scale, one sheet per work area, no entrance animation.

This file is the visual contract. Where another document still lists Ver.23 colours, fonts or card layouts, this file wins. Tokens live in the `:root` block of `src/app/globals.css`; change them there and here together.

## Rules

1. Declare elevation once. A sheet has a hairline. A floating thing has a shadow. Nothing has both.
2. One sheet per work area. Inside it, separate with rules and space, never another box.
3. A line you can press is `--ctl` (at least 3:1). A line you read past is `--hair` or `--hair-2`.
4. Solid ink belongs to the primary button. One per view.
5. Pen means "you are here" or "you chose this". It is never a status and never decoration.
6. Rose, ochre and sage describe a line of the notes, never a person. Each comes with a word and a shape.
7. A dashed rail is expected on paper. A solid sage rail means the team rechecked it.
8. Six text sizes: 13, 15, 17, 22, 30 and display. Fields are 16. Home section headings may use 26. Weights are 400, 500 and 600.
9. Mono is for ASCII times and indices. Hangul never enters it.
10. No label above a heading. No bar down one side of a rounded box. No icon tiles. No frosted glass, gradients or glows.
11. Nothing moves itself on hover. One authored motion: the rail putting itself in order. Everything else is feedback at 380ms or less.
12. `data-ink="plain"` is pure warm monochrome, with no status colour and no status shape.
13. No red-filled button, serif, pixel font or emoji.

## Colour

| Token | Hex | Use |
|---|---|---|
| `--canvas` | `#F6F3EC` | Page |
| `--surface` | `#FFFDF9` | Sheets, fields |
| `--well` | `#EEE9DF` | Header, recessed ground, row hover |
| `--well-2` | `#E4DDD0` | Deeper recess, initials |
| `--ink` / `--ink-hover` | `#241D18` / `#3A3029` | Text, primary button |
| `--ink-2` | `#4A4038` | Secondary text |
| `--ink-3` | `#62564B` | Muted text, placeholder |
| `--ctl` | `#83766A` | Control outlines, radios, switch off, the rail |
| `--hair` / `--hair-2` | `#E5E2DE` / `#D8D5D1` | Decorative rules |
| `--pen` / `--pen-hover` / `--pen-bg` | `#24476B` / `#1B3753` / `#E6EAEC` | Where you are, what you chose |
| `--rose-bg` / `-line` / `-ink` / `-dot` | `#F9EAE4` / `#E2B5A6` / `#943823` / `#BE5038` | Open |
| `--amber-bg` / `-line` / `-ink` / `-dot` | `#F7EDD3` / `#DCC084` / `#744A0B` / `#A26A14` | Filled in or expected |
| `--emerald-bg` / `-line` / `-ink` / `-dot` | `#E7EFE4` / `#AFC8AE` / `#2C5A42` / `#47795C` | Rechecked by the team |
| `--night` / `--night-2` | `#29211C` / `#382E27` | Message slab, its fields |
| `--night-ink` / `-muted` / `-ctl` / `-line` | `#F4EDE3` / `#BFB2A4` / `#8F8174` / `#4B423B` | On the slab |

`--accent` stays ink on purpose: it draws data (timeline legend, trait bars), and pen must not land on data.

### Contrast (WCAG 2.1 AA, rounded down)

| Text, at least 4.5 | surface | canvas | well | well-2 | own tint |
|---|---|---|---|---|---|
| ink | 16.35 | 14.99 | 13.73 | 12.30 | |
| ink-2 | 9.92 | 9.10 | 8.33 | 7.47 | |
| ink-3 | 7.00 | 6.41 | 5.87 | 5.26 | |
| pen | 9.44 | 8.65 | 7.93 | 7.10 | 7.92 |
| rose-ink | 7.25 | 6.65 | 6.09 | 5.45 | 6.28 |
| amber-ink | 7.57 | 6.94 | 6.36 | 5.70 | 6.60 |
| emerald-ink | 7.80 | 7.15 | 6.55 | 5.87 | 6.74 |

| Marks, at least 3.0 | surface | canvas | well | well-2 |
|---|---|---|---|---|
| ctl | 4.33 | 3.97 | 3.64 | 3.26 |
| rose-dot | 4.70 | 4.31 | 3.95 | 3.53 |
| amber-dot | 4.48 | 4.11 | 3.76 | 3.37 |
| emerald-dot | 4.97 | 4.55 | 4.17 | 3.74 |

On the slab: night-ink 13.60, night-muted 7.61, night-ctl 4.18. Surface on ink 16.35, surface on pen 9.44.

Hairlines and `*-line` borders are decorative and fall below 3:1. None may be the only edge of a control.

## Where a line stands

Rose and ochre are nearly identical with simulated deuteranopia, so shape carries the state too.

| State | Mark | Rail |
|---|---|---|
| Open | Hollow rose ring | Solid `--ctl`, with a rose return |
| Expected, filled in (`model-aligned`) | Solid ochre dot | Dashed ochre |
| Self-marked | Small neutral square | Dashed `--ctl`, square stops |
| Rechecked by the team | Solid sage dot | Solid sage |

## Type

IBM Plex Sans with IBM Plex Sans KR, one family in two scripts. IBM Plex Mono for ASCII times and indices.

| Role | Size | Line height | Weight | Tracking |
|---|---|---|---|---|
| display | `clamp(36px, 4.4vw, 64px)` | 1.06, KO 1.2 | 600 | -0.03em, KO -0.025em |
| title | 30 (26 on phones) | 1.28 | 600 | -0.022em |
| line | 22 (20 on phones) | 1.42 | 600 | -0.016em |
| lead | 17 | 1.55 | 400 or 600 | -0.005em |
| ui | 15 | 1.6 | 400, 500, 600 | 0 |
| meta | 13 | 1.54 | 500 | 0 |

Text on the slab: line height 1.72, tracking +0.01em, weight 500.

## Shape and space

Sheets 14px, controls 8px, chips 5px. Tight inside a group (4 to 12px), generous between groups (28 to 48px). Touch targets are at least 44×44px under a coarse pointer.

## Signature move: the Tomorrow Sequence Rail

`TomorrowTrack`, on the Home demo and `/mirror` only. One rule runs through the morning and each stop hangs on it by its clock. When a later stop holds something an earlier one needed, a return runs back over the rail to the earlier clock. It joins two times, never two people. Stops are evenly spaced; it is not a time scale.

- Runs across from a 480px container, down the page below that.
- When a condition goes in, the return folds away and the rail redraws in order, within 680ms. It never plays on load.
- With reduced motion it is a 160ms crossfade.
