# MeetingMirror design

**Ver.27: Fluent 2 Web · Pre-Send Notes Check.** MeetingMirror is where you check meeting notes before you send them. It should feel like a calm document with one helper beside it, not a dashboard.

The look is Microsoft Fluent 2 Web, using its published token values. The behaviour borrows two ideas from Apple's Human Interface Guidelines: show detail only when it's asked for, and say plainly where data goes.

This file is the visual contract. Tokens live in `@layer tokens` of `src/app/globals.css`. Change them there and here together.

**Status.** Every page is on Ver.27. In general mode, Home is one input card and `/mirror` is one document with a drawer. Study sessions (`C0`, `C1`, `C2`, `?mode=research`) keep their own page structure on the same tokens.

## Rules

1. **Official values only.** Colour, shadow and radius come from `@fluentui/tokens` `1.0.0-alpha.25` (`webLightTheme`, `webDarkTheme`). Hex values appear only in the two theme blocks of `globals.css`, in `icon.svg`, and in the `themeColor` of `layout.tsx`.
2. **Dark mode belongs to the reader.** It follows `prefers-color-scheme`, and no view, lens or privacy state may change it. The one exception is a study condition (`C0`, `C1`, `C2`), which is always light so every participant sees the same screen.
3. **Private means recessed, locked and explained.** A private area is a neutral card (`Background3`, 1px `Stroke2`) with a lock and a sentence saying what it's kept out of.
4. **One brand-filled button per view.** It's the action the page exists for. On `/takeaway` that is the message copy button. Everything else is secondary, quiet or a text link.
5. **Status is never colour alone.** Every state has a word, and a shape or underline as well.
6. **A proposal looks like a proposal.** `Proposal:` and `(to confirm)` are never stripped from a line on screen. `ProposalText` shows them as a tag and a quiet note.
7. **Never used:** red-filled buttons, emojis, `backdrop-filter`, glows, decorative gradients, coloured slabs, left accent bars on cards or notices, kickers above headings, serif or pixel fonts. The selected line in the document does carry a 3px brand edge: that is Fluent's selection mark, not decoration.

## Colour

### Official tokens

| Token | Light | Dark |
|---|---|---|
| `colorNeutralBackground1` | `#ffffff` | `#292929` |
| `colorNeutralBackground1Hover` | `#f5f5f5` | `#3d3d3d` |
| `colorNeutralBackground1Selected` | `#ebebeb` | `#383838` |
| `colorNeutralBackground1Pressed` | `#e0e0e0` | `#1f1f1f` |
| `colorNeutralBackground2` | `#fafafa` | `#1f1f1f` |
| `colorNeutralBackground3` | `#f5f5f5` | `#141414` |
| `colorNeutralBackground4` | `#f0f0f0` | `#0a0a0a` |
| `colorNeutralForeground1` | `#242424` | `#ffffff` |
| `colorNeutralForeground2` | `#424242` | `#d6d6d6` |
| `colorNeutralForeground3` | `#616161` | `#adadad` |
| `colorNeutralForeground4` | `#707070` | `#999999` |
| `colorNeutralForegroundOnBrand` | `#ffffff` | `#ffffff` |
| `colorNeutralForegroundInverted` | `#ffffff` | `#242424` |
| `colorNeutralStroke1` | `#d1d1d1` | `#666666` |
| `colorNeutralStroke2` | `#e0e0e0` | `#525252` |
| `colorNeutralStrokeAccessible` | `#616161` | `#adadad` |
| `colorBackgroundOverlay` | `rgba(0,0,0,.4)` | `rgba(0,0,0,.5)` |
| `colorBrandBackground` | `#0f6cbd` | `#115ea3` |
| `colorBrandBackgroundHover` | `#115ea3` | `#0f6cbd` |
| `colorBrandBackgroundPressed` | `#0c3b5e` | `#0c3b5e` |
| `colorBrandBackground2` | `#ebf3fc` | `#082338` |
| `colorBrandForeground1` | `#0f6cbd` | `#479ef5` |
| `colorBrandForeground2` | `#115ea3` | `#62abf5` |
| `colorBrandStroke1` | `#0f6cbd` | `#479ef5` |
| `colorBrandStroke2` | `#b4d6fa` | `#0e4775` |
| `colorStatusWarningBackground1` | `#fff9f5` | `#4a1e04` |
| `colorStatusWarningForeground1` | `#bc4b09` | `#faa06b` |
| `colorStatusWarningBorder1` | `#fdcfb4` | `#f7630c` |
| `colorStatusSuccessBackground1` | `#f1faf1` | `#052505` |
| `colorStatusSuccessForeground1` | `#0e700e` | `#54b054` |
| `colorStatusSuccessBorder1` | `#9fd89f` | `#107c10` |
| `colorStatusDangerBackground1` | `#fdf3f4` | `#3b0509` |
| `colorStatusDangerForeground1` | `#b10e1c` | `#dc626d` |
| `colorStatusDangerForeground3` | `#c50f1f` | `#eeacb2` |
| `colorStatusDangerBorder1` | `#eeacb2` | `#c50f1f` |

Shadows are `shadow2`, `shadow4`, `shadow8` and `shadow16`, each a pair of layers at 12% and 14% black in light and 24% and 28% in dark. Radii are `2 / 4 / 6 / 8px`.

### Aliases

Components read these, never the long names.

| Alias | Resolves to | Use |
|---|---|---|
| `--canvas` | `Background2` | Page ground |
| `--surface` | `Background1` | Sheets, header, drawer |
| `--well`, `--inset` | `Background3` | Recessed areas |
| `--hover` | `Background1Hover` | Row and button hover |
| `--ink`, `--ink-2`, `--ink-3` | `Foreground1`, `2`, `3` | Text, secondary, muted |
| `--edge` | `Stroke1` | Resting outline of a control or card |
| `--ctl` | `StrokeAccessible` | An outline that carries meaning |
| `--hair` | `Stroke2` | Dividers |
| `--pen` / `--on-pen` | `BrandBackground` / `ForegroundOnBrand` | Brand fill and the text on it |
| `--pen-ink` | `BrandForeground1` | Brand text, underlines, selection, focus |
| `--pen-bg` / `--pen-line` | `BrandBackground2` / `BrandStroke2` | Selected tint and its edge |
| `--elev-1`, `-2`, `-3` | 1px `Stroke2` + `shadow2`, `4`, `16` | Paper, working card, anything floating |
| `--recess` | inset 1px `Stroke2` | Edge of a recessed area |

`--pen` is for fills and `--pen-ink` is for lines and text. They differ in dark mode, where the fill is too dark to read as text.

`data-surface="obsidian"` still marks private areas in the markup, but it's only an old name for the recessed neutral card. `daylight` and `klein` now mean an ordinary surface.

### Where a line stands

The four honest states, as the app's engine reports them:

| State | Mark | Alias | Colour family |
|---|---|---|---|
| `open` | Hollow ring | `--rose-*` | Danger |
| `model-aligned` | Solid dot | `--amber-*` | Warning |
| `self-marked` | Square | `--slate-*` | Neutral |
| `recheck-verified` | Dot with a check | `--emerald-*` | Success |

`self-marked` never looks like a team recheck.

The Ver.27 document names what the reader has to do, so it uses its own aliases:

| `data-state` | Meaning | Line | Alias | Colour family |
|---|---|---|---|---|
| `clear` | Nothing left open | Plain, quiet check | none | none |
| `open` | Still to confirm | Solid underline | `--doc-open-*` | Warning |
| `draft` | A question or my wording goes with it, not confirmed by the team | Dashed underline | `--doc-draft-*` | Brand |
| `conflict` | Two written-in lines ask for two orders | Wavy underline | `--doc-conflict-*` | Danger |
| `self` | Marked done by one person | Thin neutral underline | neutral | Neutral |
| `verified` | The team rechecked this exact wording | Solid underline, check | `--doc-verified-*` | Success |

Study pages use the first table. In general mode the document and `/takeaway` point `--rose-*` at `--doc-open-*` and `--amber-*` at `--doc-draft-*`, so shared marks follow the second. Danger then means one thing only: an order conflict.

### Contrast

Measured from the token values. Text needs `4.5:1`.

| Pair | Light | Dark |
|---|---|---|
| `--ink-3` on surface, canvas, well | `6.19`, `5.93`, `5.68` | `6.48`, `7.34`, `8.21` |
| `--pen-ink` on surface, canvas, well | `5.38`, `5.16`, `4.94` | `5.18`, `5.87`, `6.56` |
| `--on-pen` on `--pen` | `5.38` | `6.66` |
| Warning text on its tint | `4.85` | `6.97` |
| Danger text on its tint | `6.55` | `9.23` |
| Success text on its tint | `5.89` | `6.06` |

Dark danger text uses `DangerForeground3`, because `DangerForeground1` is `4.16:1` on a dark sheet. That value is kept for marks only. `--edge` is below `3:1`, as in Fluent, so a control also needs a visible label, and a selected control uses `--pen-ink` or `--ctl`.

## Type

Latin text uses the Fluent web stack (`Segoe UI Variable`, `Segoe UI`, system). Hangul uses self-hosted `Noto Sans KR`, which leads the stack in `html:lang(ko)`. `Geist Mono` is for ASCII times and indices only, and Hangul never falls into it.

| Role | Size / line | Token |
|---|---|---|
| Page title | `28/36` semibold (`24/32` on phones) | `--t-title` |
| Section subtitle | `20/26` semibold | `--t-line` |
| Body, inputs, meeting lines, quotes | `16/24` | `--t-body` |
| Controls | `14/20` | `--t-ui` |
| Captions, badges | `12/16` | `--t-meta` |

**It must not read like ERP software.** Anything read as a sentence is 16px. Use 12px only for a time, count, name or state, never for an explanation. Separate things with space and one divider, not with nested boxes. Keep one idea per row, and never lay meeting lines out as a table.

## Show detail when it's asked for

1. The first view is the document and a count of lines to check. Nothing is open.
2. Choosing a line opens one drawer: how the line can be read, then the choices.
3. What was said stays folded inside the drawer.
4. Research tools and analysis labels appear only in research mode.
5. A closed private section is not mounted at all.

The drawer is 360px. It sits beside the document from 1100px, slides over it from the right below that, and rises from the bottom on phones. It must return focus to the line that opened it, and close on `Escape`.

## Say where data goes

- Say it next to the action, in one sentence, at the moment it matters.
- After a copy: `복사됨 · 자동 전송 없음` / `Copied · nothing was sent automatically`.
- The header says `아직 공유하지 않음` / `Not shared yet` only until something is copied. After that the app can't know, so it says nothing.
- Personal View: `나만 보기 · 팀 문안과 코드에서 제외`. In a study the answers join the study record, so it drops "only you" and explains the record instead.
- A copy preview shows exactly the text that will be copied.
- Home says both halves: input stays in this tab, and transcript analysis may use a server or AI. Pasted notes alone are checked inside the browser.
- When names are hidden (`?framing=anon`, `C1`, `C2`) every page shows aliases, and so does everything copied. A field shows its writer their own words only while they type.

## Plain ink

`data-ink="plain"` protects the study. It turns brand into ink and every status into neutral, so nothing on screen hints at an answer. It applies to `/predict`, every `C0` page, study entry and private areas, and the header follows.

- No brand or status colour, and no status shape, may appear under it.
- The pre-paint script in `layout.tsx` hides general-mode chrome before a study page first paints. New general-mode roots must be added to the `data-study-pending` rule in `globals.css`.
- Study mode keeps its numbered steps (1 to 4, or 1 to 3 in `C0`), its locks and blind recall. `C1` and `C2` need an answer for every topic before `/mirror` or `/takeaway` opens, unless a facilitator has unlocked the session. General mode has no `/predict`.

`C0`, `C1` and `C2` set `data-theme="light"` on `<html>`, first in the pre-paint script and then in `HeaderNav`. The dark theme is scoped to `:root:not([data-theme="light"])`. `?mode=research` without a condition still follows the system.

## Header

One opaque 52px row.

- **General:** brand, then the share state on `/mirror` and `/takeaway` (with the meeting title on `/takeaway`, since `/mirror` shows it in its toolbar), then language and a short `⋯` menu. No steps.
- **Study:** brand, protocol steps, session chip, language, settings.

The mark is a check on a document, white on `#0f6cbd`, in `icon.svg`. `HeaderNav` draws the same shape with tokens.

## Controls

- A field's whole outline is `colorNeutralStrokeAccessible`, 3:1 or better in both themes. Never paint a paler line over it.
- A disabled button is neutral (`#f0f0f0` / `#bdbdbd` light, `#141414` / `#5c5c5c` dark), never a faded brand colour. Say nearby what is missing when it isn't obvious.
- A line whose wording clashes with itself stays Danger even after someone closes it by hand. It can be reopened, never skipped.

## Motion and touch

Feedback takes `100ms`, and panels take `200ms` on `cubic-bezier(0, 0, 0, 1)`. The action timeline settling into one order takes `640ms` and never plays on load. `prefers-reduced-motion` removes movement. Touch targets are at least `44px` on coarse pointers.

## Where things are

| Page | Component | Styles |
|---|---|---|
| Home, general | `HomeStart` | `.mm-v27-home-*` in `home.css` |
| Home, study | `SetupView`, `ScenarioBento` | `home.css` |
| `/mirror`, general | `NotesWorkspace` (toolbar, document, drawer, preview), `LineReview` (one line in the drawer), `RewriteDraft` | `.mm-doc-*`, `.mm-drawer-*` in `mirror.css` |
| `/mirror`, study | `MirrorView`, `GapCard`, `PersonalMirrorView` | `mirror.css` |
| `/takeaway` | `TakeawayView`, `NoteSheet`, `MessageComposer` | `steps.css` |

- `.mm-doc-line` takes `data-state` from the second status table and `aria-expanded` while its drawer is open.
- `.mm-drawer` must be a direct child of `.mm-doc-layout`. Below 1100px it is modal and the document behind it is `inert`.
- While the copy preview is open its own button is the primary one, and the toolbar's turns secondary.
- `useMinutesPatch` builds the copied text, the preview and the `/takeaway` copy, so all three always match.
