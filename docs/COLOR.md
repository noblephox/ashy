# Ashy Color Guide

The rules for every colour in Ashy: what is fixed, what can be tuned, and what is never done.
The palette is **generated**: decisions go into one spec, a script turns it into CSS, and the
same script refuses to write anything that breaks a rule.

| File | Role |
|---|---|
| `scripts/palette/spec.mjs` | **The only place colour decisions are made**: the offsets, levels, bases, accents, statuses, charts. |
| `scripts/palette/engine.mjs` | Turns the offsets into every neutral and highlight, for any hue. |
| `scripts/palette/rules.mjs` | The strict rules below (R1–R23), as code. |
| `scripts/palette/build.mjs`, `color.mjs` | Accents, charts and statuses, and the token names; OKLCH, gamut, and contrast math. |
| `app/themes.css`, `lib/palette.generated.ts` | **Generated.** Never edit by hand. |
| `app/kit.css` | Builds the fill tokens from the generated strengths, and holds the few hand-set ones: fixed neutral fills, code colours, shadows. |

```sh
npm run palette          # regenerate after changing the spec (refuses on any rule break)
npm run palette:check    # rules + generated files up to date (CI, Definition of Done)
npm run palette:report   # every colour as hex, for review
```

The designer skill [`.agents/skills/ashy-color/SKILL.md`](../.agents/skills/ashy-color/SKILL.md)
walks an agent through any colour change using this guide. Looking for how one specific colour is
made? Every token is in §1, "How every colour is made".

---

## 1. The model

Four independent axes on `<html>`:

| Axis | Attribute | Values | What it controls |
|---|---|---|---|
| **Mode** | `data-mode` + `.light` / `.dark` | light, **dual** (default), dark | light or dark surfaces, how coloured the page is, the sidebar |
| **Level** | `data-contrast` | crisp, **balanced** (default), soft | contrast of texts and outlines, and how much tint |
| **Base** | `data-gray` | **graphite** (default), clay, sand, moss, mist, steel, dusk, heather | the hue of the neutral tint |
| **Accent** | `data-theme` | **ash** (default), flamingo, coral, papaya, marigold, citron, kiwi, mint, lagoon, glacier, sky, cornflower, periwinkle, lavender (degrees on one curve) | buttons, focus, ticks. Never a highlight, never a chart |

### Three modes

| Mode | Page | Sidebar |
|---|---|---|
| **Light** | pale, a hint of the base | white |
| **Dual** (default), the colourful one | coloured: the deepest light surface, most of the base's colour | night: the base's deep colour |
| **Dark** | dark | a step off the page |

**One set of highlights, always in the base's colour.** A hovered row, a menu item, a pressed toggle or a calendar
range looks the same whatever the accent. The accent is for buttons, ticks, switches and focus.
Accent-coloured highlights were tried and dropped: most accents fought the base, rows needed lines of
their own, and coral and flamingo read as errors. Selected rows and checked choice cards have no fill; their tick
or outline says it.

### Three levels

Crisp → balanced → soft: **contrast falls and tint rises**, the same in every mode.

| | Crisp | Balanced | Soft |
|---|---|---|---|
| Tint (`TINT`) | 0.18 | 0.53 | 0.89 |
| Text on a card | 16.5 | 13.5 | 11 |
| Muted text | 10.5 | 8 | 6.4 |
| Placeholder | 6 | 4.6 | 3.6 |
| Control outline | 3 | 2.1 | 1.6 |
| Separator | 1.65 | 1.42 | 1.26 |

A level really moves contrast (R11): that is what it is for. It moves **texts and outlines**, and the fills
only a little (`spread`), because a fill that just gets darker looks dirty.

### The engine: offsets, never colours

Every neutral is **a role, a level and a hue** (`scripts/palette/engine.mjs`):

- **role**: how far it stands off the card, as a contrast ratio, and how much of the tint it carries. One
  table for every hue.
- **level**: one of the three above, in a mode.
- **hue**: any degree, or none. The engine never looks at which one it got.

No number is tuned for a colour, and there are no exceptions for yellows or warm bases. R12 checks it: every
role stands as far off the card for any hue as it does with none, for the bases and for 24 degrees nobody
picked. So a new base or a brand colour is one number, and works.

**The one thing a hue changes** is how much colour it can hold. A base has one tint in every mode: the full one,
or less where its hue holds little near white (`HOLD`; Dusk and Clay, for instance).

Crisp is close to neutral on purpose, so bases look alike there; they part from Balanced on.

**What keeps it clean:**

1. **A fill that gets darker gets more colourful.** Darkness without colour is what reads as mud, so a
   stronger highlight also takes more of the tint.
2. **An outline belongs to its surface.** Outlines carry the base at `WEIGHT.line` times the tint: a soft
   colour beside a dark grey line was the worst of the old palette.
3. **Text is nearly neutral**, with a trace of the base.
4. **Shadows of what floats take the base** in Light and Dual (`--shadow-ink`). Black on a tinted page is a smudge.

### Fills

Contrast off the card × weight of the tint (`FILLS`), before the level's `spread` (the page has none):

| Role | For | Light, Dual | Dark |
|---|---|---|---|
| card | cards, fields | white | L 0.21 / 0.225 / 0.252 (`DARK_CARD`) |
| row | a hovered table row | 1.06 × 1.1 | 1.09 × 1.2 |
| page | the page, top bar, popup footers | Light 1.12 × 0.85; **Dual 1.34 / 1.31 / 1.285 by level × 2.44** | 1.12 × 1, below the card |
| lifted | Dual: what is lit on the page | 1.12 × 0.85 | as on a card |
| hover | a menu item, button or sidebar item you point at | 1.17 × 1.7 | 1.2 × 1.5 |
| selected | pressed toggles, calendar ranges | 1.24 × 2 | 1.29 × 1.8 |
| quiet | muted blocks, the secondary button | 1.085 × 1.25 | 1.13 × 1.35 |
| track | the tab track, disabled fills | 1.19 × 1.5 | 1.22 × 1.6 |

**Light's page is pale, Dual's is coloured.** In Light the page is a step off white and a highlight goes past it, darker.
In Dual the page is the deepest surface and carries most of the base's colour, so white cards stand out on it, and what
you point at goes **toward white on the page and away from white on a card**. Cards and everything on them are the same
in both. In Dark everything goes up, on the page and on cards alike; menus float one step above the card
(`OUTLINE.popover`, 1.1).

**A wide fill is paler than a small one** (R19): a hovered row runs across the whole table.

### A fill is laid on what it sits on

These steps are measured on the card, and then **laid on whatever the fill really sits on**. There is one ink
(`--wash`) and one share of it per role; a fill is its surface with that share of ink over it. So it stands as far
off the page, a popover or a red box as off a card. Fills measured against the card alone and used elsewhere were
the source of half the bugs in the old palette: an open filter vanished into the page, a hovered notification did
nothing in Dark.

- **A surface says what it is.** `--surface` holds the colour of what things stand on. Each container hands it
  down to what is directly inside it: `bg-background` and the bars, `bg-card` and `.surface`, `bg-popover`, a quiet
  block (`bg-muted`, `bg-subtle`, `bg-control-readonly`), a status box (`bg-danger-bg`, ...), the sidebar. **A new opaque
  container needs one line in `SURFACES`** (`spec.mjs`), nothing else.
- **Whatever hands down a surface or an ink lays every fill again, in the same step** (`place` in `palette.mjs`). A fill
  finished for the page and inherited by something on a white control was the second half of those bugs.
- **In a control the surface is see-through**: the control changes colour under its parts. A part laid over a field as its
  sibling (a clear button) says so itself with `on-control`; CSS cannot see it.
- **One table says which role a token takes**: `ON_SURFACE` in `spec.mjs`. The CSS and the rules both read it.
  `app/kit.css` may not set a fill that is in it (R22).
- **See-through** is what appears under the pointer: it may lie on a lit row or an open control. **Solid** is what
  must not change as its row lights up (labels, badges), and whole rows (a see-through row shows seams).
- **In a status box the ink is the status's own**, so a hovered button on red lights up in red. Grey on red is mud.
- **On Dual's page the ink is white** (`PAGE_LIT`): a ghost button, a label, a tab track all land on the `lifted` step.
  A field is white wherever it stands, so what is in it uses the cards' ink.
- **A control has four looks, apart on every surface** (R23): at rest its own white, lit one hover step on that white,
  pressed pushed into what it stands on, disabled no fill at all with line and text at half strength. One disabled look for
  every button and field.
- On Light's page it is the cards' ink, and what only sits there (labels, tab tracks) takes 65% of its
  share (`STILL_ON_PAGE`): the full one looks dirty beside the status badges.
- The generator writes both sets, `--on-card-*` and `--on-page-*`, and each surface picks one.

### Sidebars

The sidebar is the frame, so it **always takes the base**, whatever the accent:

| Mode | Sidebar |
|---|---|
| **Light** | white like the cards |
| **Dual** | night: the base at L 0.2 / 0.235 / 0.265 by level, with a tint of its own, far above the page's (`NIGHT`) |
| **Dark** | halfway between the page and the card |

A hovered item and the current page share one fill on purpose.

**Dual's sidebar is a Dark surface whose card is the night colour.** Everything inside `[data-slot="sidebar-inner"]`
gets a whole set of neutrals of its own, from the same offsets: texts, lines, controls, labels, statuses, Ash's
button. So a component in the sidebar uses `text-muted-foreground`, `bg-hover` or `bg-primary` as anywhere else and is
right in every mode (R20, R21). A sidebar drawn elsewhere (a docs sketch) sets `data-sidebar-surface` to get the same.

### Weight in Dark

Light text on dark renders thinner under grayscale antialiasing and reads less crisp than the same text in
Light. In Dark, every weight is drawn a notch heavier at every level: 400 / 500 / 600 / 700 become
450 / 540 / 630 / 720 (`app/kit.css`, `--font-weight-*`). The steps stay, so the hierarchy is unchanged.

---

### Interaction states

A top-bar button, card button, menu item and outlined control all take the **same** hover. **There are only
two highlight shades**: hover (open looks like hover) and the deeper selected (pressed toggles, calendar
ranges). Selected rows and checked choice cards wear **no fill**: the checkbox or `border-primary-edge`
carries it, so a checked row hovers like any other. More steps stacked on each other is what turns muddy.

| Off the card, with any hue | Crisp | Balanced | Soft |
|---|---|---|---|
| hovered row: Light, Dark | 1.08, 1.11 | 1.06, 1.10 | 1.06, 1.09 |
| hover: Light, Dark | 1.21, 1.25 | 1.18, 1.22 | 1.16, 1.19 |
| selected: Light, Dark | 1.30, 1.36 | 1.26, 1.31 | 1.23, 1.28 |

**See-through highlights are mixed from the highlight ink, `--wash`, never from `--foreground`**: ghost
buttons, which can sit on any surface. The ink is the way from the card to the hover step, carried on
as far as sRGB goes, so a fill gains tint as it gets stronger. On the card its share lands exactly on the step (R13).

The generator gives how much of `--wash` to lay over a surface
(`--hover-a`, `--selected-a`), and the resting wash of a Dark control with each stacked on it
(`CONTROL_REST`: `--control-a`, `--control-hover-a`, `--control-selected-a`). These are the **only**
neutral state fills in the kit:

| Family | Rest | Hover, open | Selected, pressed (hovered or not) | Used by |
|---|---|---|---|---|
| Ghost | nothing | `bg-hover` | `bg-selected` | ghost and icon buttons, sort heads, steppers, calendar days and presets, pager, reset pill |
| Menu | popover | `bg-accent` | **no fill: the tick or checkbox says it** | select, combobox, dropdown, context menu, option list |
| Control | `bg-control` | `bg-control-hover` | `bg-control-on` (a pressed outline toggle) | inputs, selects, outlined buttons, unset filter pills |
| Control with a value | `bg-control-set` with `border-control-set-line` (Light: white, the edge says "set"; Dark: the same fill as its neighbours, the edge says "set") | `bg-control-set-hover` | | set filter pills, SelectField off its default, columns menu with hidden columns |
| Secondary | `bg-secondary` | `bg-secondary-hover` | | secondary buttons |
| Label | `bg-label`: a flat, opaque fill (the track step) and **no outline**, the same on a lit row | `bg-label-hover` (one hover step more), only where it can be pressed; that one wears `border-action-line` | | tags, the neutral badge, the bulk chip, "+N" |
| Outlined in content | `bg-chip` (the card; Dark: none) | `bg-hover`, or the in-row step | | entity chips, fold buttons |
| Table row | card | `bg-table-hover` (paler than a button's hover) | **no fill: the checkbox says it** (still hovers to `bg-table-hover`) | desktop and phone rows (opaque, so rows never show compositing seams); a button in a row adds one hover step to its hovered row (`--color-press`), a lit fill on a lit fill, as with the × of a pill |
| Sidebar | sidebar | `bg-sidebar-accent` | `bg-sidebar-accent` | hover and the current page share one fill on purpose |
| Mark inside a control | nothing | `bg-mark-hover`: one hover step more than the lit control | | the clear (×) button of a pill or date field. Over the ×, the control stays lit and the × is heavier, like a button in a lit row |
| Disabled / read-only | `bg-control-disabled`, `bg-control-readonly` | | | disabled, filled buttons included: no fill, the control's line and the text at `opacity-50`. Read-only: the quiet fill (Dark: none) with the separator's line, for fields, code and text to copy alike |

Surfaces worth knowing: the selected tab / segmented pill is the card fill on its track (white on the
track in Light): a place you are, not a thing you picked, so it has no accent; a popup's head is the popup's own colour with a
line under it, its foot and side rail are `bg-overlay-band`, the read-only fill (quiet in Light, only the line in Dark); an
editable code editor is a control (`bg-control`), never the muted fill, which reads as disabled.
Neutral mixes are done in sRGB (highlights, as the browser composites them) or OKLab, never in
OKLCH: there an almost-grey loses its hue to `none` and comes out pinkish on tinted bases.

Fixed-purpose fills have one token each: `bg-subtle` (card footers, muted blocks), `bg-loading`,
`bg-skeleton`, `bg-kbd` / `bg-kbd-hover` / `bg-kbd-inverse`, `bg-switch-track(-hover)`,
`bg-scrollbar(-hover)`, `bg-code-highlight`, `bg-heat-empty`, `bg-handle(-hover|-active)`,
`bg-tooltip` (and `fill-tooltip` for its arrow), `bg-floating-bar`. Chart hover cursors use `--state-hover`, radial chart backgrounds `fill-track`. The command palette marks checked rows with a tick, not a fill.

**States never compete.** Every family above defines what happens when two states meet:
open and hover are one fill, and selected wins over hover. A component never overrides another component's state fill from `className`: a
hover written on a different variant chain (`not-aria-disabled:hover:` against
`not-disabled:not-aria-disabled:hover:`) does not replace the original and wins or loses on CSS
order. Pick or add a variant instead (Button has `label`, `set`, `ghost-danger`,
`outline-danger`). The lint rejects a Button `className` that sets a hover / open / pressed
fill, and `e2e/hover-direction.spec.ts` hovers every neutral pressable on the dense demo screens
in every mode and level, and fails if any one moves the wrong way (up in Dark, down in Light; in Dual down
on a card and up on the page).

**Hard-coding a neutral fill is a lint error, in any string.** The check reads every string in
`.tsx` files (class constants, variant maps, template strings), not only `className`, and covers
`fill-*` as well as `bg-*`. No opacity on a neutral fill (`bg-foreground/10`,
`bg-muted/50`, `bg-input/45`), no arbitrary colour (`bg-[color-mix(...)]`), and no raw surface
swapped in on a state (`hover:bg-muted`, `aria-expanded:bg-card`). A new need gets a row
in `ON_SURFACE` and in this table.

### Outlines

**An outline is for what does something when clicked**, never for what only shows more on hover (a folded stack of tags is
a tag), and for cards and what floats. **A line is see-through, so a box's edge is laid on the box's own fill**: white boxes
look alike on Dual's page, and a frame around the page's colour shows. Read-only tokens, status
badges, tags and neutral badges, are flat fills with no outline, so they are never mistaken for the buttons
beside them.

Every outline is one of these. A share of the text colour chosen in a component is a lint error.

| Token | For | Light | Dark |
|---|---|---|---|
| `border-border` (`--border`), `--shell-line`, `--surface-line` | separators, table lines, card sections | 1.65 / 1.42 / 1.26 off the card by level | 1.65 / 1.42 / 1.26 |
| `ring-card-edge` | the edge of a card | `--border` | none: the fill separates |
| `border-input` | inputs, selects, outlined buttons | 3 / 2.1 / 1.6 | 3 / 2.1 / 1.6 |
| `border-control-set-line` | a control holding a value, a pressed toggle | 1.25 × the control outline | same |
| `border-action-line` | outlined things inside content: entity chips, fold buttons, a label that can be pressed ("+N", the bulk chip) | control outline 65% | same |
| `border-box-line`, `-hover` | an unticked checkbox or radio, also in menus | the set outline, at least 2.4 at every level; hovered 1.35 × it | same |
| `ring-swatch-line` | colour swatches, chart dots, heat cells, the slider thumb | text 12% | same |
| `border-popup-line` | everything that floats: menus, dialogs, toasts, the bulk bar | text 8% | text 12% |
| `border-kbd-line`, `-inverse` (in a tooltip) | key hints | `--border`; page 25% | `--border`; text 18% |
| `border-{status}-edge`, `border-danger-line` | status boxes, the destructive button; invalid fields | see Statuses | |
| `border-ring` + `ring-halo` (`--halo`) | focus: the line clears 3:1, the 3px halo around it is the accent itself (Ash and the sidebar: the ring at 50%). An invalid field is a red line at rest; focus adds a whole red ring | accent 45% | same |
| `border-primary-edge` | a line that carries the accent alone | see Accents | |

### Accents: thirteen degrees on one curve, plus Ash

**An accent is one number: a degree.** Every chromatic accent sits on the **accent curve**:
Tailwind v4's 17 hand-tuned hues (`scripts/palette/tailwind.mjs`, MIT) at one step,
`ACCENT_STEP` = **370** (between Tailwind's 300 and 400), interpolated between the two Tailwind
hues either side of the degree (`onCurve` in `build.mjs`). The curve carries Tailwind's by-eye
lightness and chroma for each hue, so any degree looks like part of the family. Earlier attempts
(equal OKLCH numbers, neon cusps, tuned tones, Radix scales picked one by one) either measured equal
and looked hand-picked, or left near-twins and gaps; one curve plus evenly spread degrees does
neither.

From the degree, every accent gets the same treatment:

| Token | From | Notes |
|---|---|---|
| `--primary` (button, checkbox, switch, slider, dot) and `--accent-mark` | the curve at step 370 | The same colour in Light and Dark. |
| `--primary-hover` | the curve `ACCENT_HOVER_STEP` (50) darker (Light) / lighter (Dark) | Half of Tailwind's own `bg-N hover:bg-N+100` step: a full step jumped too far (up to 0.10 lightness on the blues). Unless the text drops under 4.5:1 on it; then the fill moved 0.04 away from the text. |
| `--primary-foreground` | — | Near-white where it clears 4.5:1, else near-black (L 0.15). At step 370 every accent takes black. |
| `--primary-knob` (switch thumb, radio dot) | solved | The accent's own hue made deep (L ≤ 0.42, chroma ≤ 0.10), 3:1 off the fill and its hover: a mark, so it is tinted, not text-black. Ash: the inverse text colour. |
| `--ring`, `--primary-edge`, `--primary-knob` | solved | From the fill's hue against **our** surfaces: ring and line-only markers stand 3:1 off every surface (R7, R15); the knob 3:1 off the fill. |

| Accent | ° | Fill | Hover Light | Hover Dark | Text |
|---|---|---|---|---|---|
| Ash | — | the base's text colour | | | inverse |
| Flamingo | 0 | `#ff7aa8` | `#ff599a` | `#ff99b9` | black 8.1:1 |
| Coral | 20 | `#ff7a7e` | `#ff5b67` | `#ff9999` | black 7.9:1 |
| Papaya | 34 | `#ff866a` | `#ff6c4b` | `#ffa18a` | black 8.3:1 |
| Marigold | 72 | `#ffad2e` | `#f6a200` | `#ffbd67` | black 10.5:1 |
| Citron | 108 | `#dfda00` | `#d5d000` | `#e8e300` | black 13.2:1 |
| Kiwi | 122 | `#bbe500` | `#b2da00` | `#c4ed34` | black 13.3:1 |
| Mint | 160 | `#20de95` | `#00d18a` | `#5ce8a7` | black 11.2:1 |
| Lagoon | 180 | `#00dbc1` | `#00cdb5` | `#37e8cd` | black 11.1:1 |
| Glacier | 200 | `#00dae3` | `#00cdd5` | `#33e7ef` | black 11.3:1 |
| Sky | 228 | `#26c8ff` | `#00bcf2` | `#67d2ff` | black 10.1:1 |
| Cornflower | 252 | `#66afff` | `#439fff` | `#86bfff` | black 8.6:1 |
| Periwinkle | 274 | `#8598ff` | `#7284ff` | `#9badff` | black 7.4:1 |
| Lavender | 290 | `#a795ff` | `#987eff` | `#b7abff` | black 7.9:1 |

- **Spacing.** The thirteen sit 14–38° apart, closer where Tailwind's hues change fastest
  (reds, yellow-greens) and wider through the blues. R16 fails two accents under 12° apart.
- **Names** are things with that colour, one word each; ids are the lowercase name. Ash is the
  default.
- **Tuning the whole set** is one knob, `ACCENT_STEP`: lower is lighter and softer, higher is
  deeper. Tuning one accent means moving its degree, never its lightness or chroma.
- **Filled controls have no outline of their own**: buttons, badges, checked checkboxes and
  radios, the switch track, calendar days, dots. Their border is transparent so the fill runs under
  it; a border or ring in the fill colour drifts from the fill on hover and leaves a seam on rounded
  edges (lint bans `border-primary`, `ring-primary`, `inset-ring-primary`; the slider thumb, a white
  disc with an accent rim, is the one exemption). `--primary-edge` is
  only for a line that carries the state on its own (the active-row bar, a checked choice card's
  border, the calendar preset's tick).
- One solid accent area per screen: the primary action. Everything else accent-coloured is a small
  mark: a tick, a switch, a dot.
- Accents are the same at every contrast level: a level changes surfaces and text, not the brand.
  Only what is solved against the level's surfaces moves with it: ring and edge.
- **They may sit on status hues** (Coral and Papaya by danger, Marigold by warn, Mint by ok,
  Cornflower by info). That is a decision: a red button can read as a state, so use Ash,
  Periwinkle or Lavender where that matters.
- R15 fails a fill under 0.085 chroma, a line-only marker under 3:1 on any surface it sits on, or a
  knob under 3:1 on the fill or its hover;
  R16 fails an accent that is not its curve point, a hover that leaves the curve's next step
  without need, white text under 4.5:1, or two accents under 12° apart.

### Bases × accents: what goes with what

Every base can't match every accent: a tinted surface and an accent whose hues sit at an awkward
angle make each other look muddy. The pairing is **computed from the angle between the base's and
the accent's hues** (`pairingOf` in `build.mjs`, thresholds in `PAIRING_ANGLES`), never set by hand;
the switcher marks an "avoid" accent for the current base with a dashed outline and says so, but
leaves it selectable.

- ✓ **recommended**: within 55°, one family (Mist + Glacier, Clay + Coral), or either is neutral.
- **avoid**: 95–130° apart, a right-ish angle where both look dirty (Dusk + Mint).
- **ok**: everything else, including across the circle, which reads as deliberate contrast
  (Sand + Cornflower).

| Base ↓ / Accent → | Ash | Flamingo | Coral | Papaya | Marigold | Citron | Kiwi | Mint | Lagoon | Glacier | Sky | Cornflower | Periwinkle | Lavender |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Graphite** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Clay** (56) | ✓ | ok | ✓ | ✓ | ✓ | ✓ | ok | avoid | avoid | ok | ok | ok | ok | avoid |
| **Sand** (82) | ✓ | ok | ok | ✓ | ✓ | ✓ | ✓ | ok | avoid | avoid | ok | ok | ok | ok |
| **Moss** (139) | ✓ | ok | avoid | avoid | ok | ✓ | ✓ | ✓ | ✓ | ok | ok | avoid | ok | ok |
| **Mist** (185) | ✓ | ok | ok | ok | avoid | ok | ok | ✓ | ✓ | ✓ | ✓ | ok | ok | avoid |
| **Steel** (228) | ✓ | ok | ok | ok | ok | avoid | avoid | ok | ✓ | ✓ | ✓ | ✓ | ✓ | ok |
| **Dusk** (277) | ✓ | ok | avoid | avoid | ok | ok | ok | avoid | avoid | ok | ✓ | ✓ | ✓ | ✓ |
| **Heather** (326) | ✓ | ✓ | ✓ | ok | avoid | ok | ok | ok | ok | avoid | avoid | ok | ✓ | ✓ |

R14 checks the result: Graphite and Ash go with everything, every base has at least two
recommended accents besides Ash, and every accent is recommended on at least one tinted base. A new
base or accent is rated automatically.

**The bases.** Graphite (no hue) plus seven degrees: two warm (Clay 56, Sand 82; under about 50 a tint this
light reads as pink) and five cool (Moss 139, Mist 185, Steel 228, Dusk 277, Heather 326). They are spaced by
how different their pages look, not by equal degrees: at a tint this light, 30° in the blues and violets is
nearly invisible, so the cool bases sit 43–49° apart. A base is only its hue; how much of it shows is the
level's business.

### The hue map: statuses and accents

Statuses own four fixed degrees (`STATUS_HUES`: danger 25, warn 62, ok 154, info 258) and never
move. Accents sit anywhere on the curve and may sit on a status hue (R8). Charts are
neutral or show a status (see Charts).

### Statuses: generated, the same for every base, level and accent

| Token | From | Light | Dark |
|---|---|---|---|
| `--ok`, `--warn`, `--info`, `--destructive` (solid: dots, icons, borders) | the curve at `STATUS_STEP` | step 550, deeper where needed so it clears **3:1** on every card | step 350 |
| `--*-fg` (text) | the curve's chroma at the lightness that reads `STATUS_TEXT` on every card | **5.6:1** | **9:1** |
| `--*-label` (a word or figure without a pill: stats, deltas, field errors) | `STATUS_LABEL`. Light: as full as the hue goes at 4.5:1, warning nearer red so it stays orange; a deeper one on the page. Dark: the text with 1.3 × the chroma at 8.2:1 | **4.5:1** | **8.2:1** |
| `--*-icon` (a status icon beside a plain word: `StatusText`, filter options, a copy's tick) | Light: the label's hue at the solid's lightness, since an icon is seen, not read; deeper only where it needs. Dark: the label | **3:1** | the label |
| `--*-bg` (wash) | Light: the line colour, Dark: the solid, laid over the card until it stands `STATUS_WASH` off it. Light's is mixed once and opaque, so a lit row cannot dirty a badge; its solid is too deep for a fill and made dull washes | 1.18 | 1.26 |
| `--chart-*` (a line that is a state) | the curve at `STATUS_LINE_STEP`: bright and saturated, one step from the solid | step 480 | step 400 |

- **Dark sits a little brighter on purpose**: coloured text and fills read dimmer on dark at the
  same ratio, so Dark statuses take 9:1 text, a lighter solid and a stronger wash. Not
  mirrored, like Light's fills.
- **Critical is always darker than Warning**: Critical steps deeper on the curve until it sits
  0.08 lightness below Warning and 0.15 apart in OKLab, so the two part for colour-blind readers too.
- **Danger has one name and no hand-picked strengths.** `--destructive` *is* the danger solid
  (`--danger`), and every other strength is a generated token:

  | Token | Use | Light | Dark |
  |---|---|---|---|
  | `--{status}-edge` | soft border of an alert or an error block; badges have none | 25% of the line colour | 35% of the solid |
  | `--danger-line` | invalid field border | 100% | 50% |
  | `--danger-ring` | focus ring of a destructive button | 20% | 40% |
  | `--danger-bg-hover` | hovered danger wash (destructive button, badge link) | 1.5 × the wash | same |

  ESLint bans an opacity on any status token (`border-destructive/25`, `bg-ok/10`) and the
  `*-destructive` utilities: there were nine different danger strengths before.
- **Statuses are only statuses.** Code highlighting has its own tokens (`--syntax-keyword`,
  `--syntax-string`, `--syntax-number`, search `--search-match*`, in `app/kit.css`), so a keyword
  never reads as info or a number as a warning.
- Today: Light danger `#ed0027` (text `#d10021`), warn `#da7e00` (text `#9a5700`), ok `#00a95d`
  (text `#007740`), info `#0076fc` (text `#0063d6`). Dark danger `#ff5f5b` (text `#f8b2ac`), warn
  `#ffa54c` (text `#f1b887`), ok `#50e890` (text `#7ed69c`), info `#7ab0ff` (text `#a5c6f8`).

### Charts: neutral, or a status

**A chart is neutral, or it shows a status.** The accent never draws data: it means "press this", and a chart in
the brand's colour says nothing about the figures.

| Palette | Tokens | How it's made |
|---|---|---|
| **Neutral** (anything without a status: donuts, bars, lines) | `--chart-1..6` | greys of the base, as contrast off the card (`CHART_INK`: 7 / 4 / 2.6 / 1.95 / 1.55 / 1.3 in Light, 9 / 5 / 3.2 / 2.2 / 1.7 / 1.4 in Dark), strongest first |
| **One measure** | `--chart-value` | `--chart-1` |
| **Status** (a series or part that *is* a state) | `--chart-ok/warn/info/danger` | the status hues at `STATUS_LINE_STEP` |
| **Heat** (calendars, density grids) | `--heat-1..4` | four greys of the base (`HEAT_INK`), tinted more, with the page's text on top at 4.5:1 or more |
| **Context** | `--chart-cursor`, `--chart-area` | neutral, in `app/kit.css` |

- **One main ink.** Progress bars, bar lists, ranked lists, meters and sparklines draw in `--chart-value`. A hot
  meter turns `--chart-warn`; a sparkline turns ok or danger only where the change is good or bad.
- **A colour in a chart always means a state**, the same one as on the badge beside it.
- **Shades part by strength**: the first four clearly, so fold past four parts into "Other". Two lines on one chart
  also differ in kind (solid and dashed, line and bars).
- **Always with a legend, label or value**, so a shade is never the only carrier.

### How every colour is made

The whole pipeline, in the order the generator runs it. Everything is OKLCH; "off the card" means
WCAG contrast against the card; `fit` lowers chroma until a colour is inside sRGB and never moves
its lightness or hue.

**1. Tint** (`tinted`). A colour asked for `amount` of tint gets chroma `FULL_TINT` (0.018) × amount × what its hue
holds (its room at L 0.95 ÷ 0.0328, at most 1), at any lightness, and at most 95% of the room it has there. Room is
the most chroma sRGB holds. No hue, no chroma.

**2. Off the card** (`off`). The colour of a hue and an amount of tint whose contrast against an anchor is a
given ratio, darker in Light and Dual, lighter in Dark.

**3. The card** is white in Light and Dual, `DARK_CARD` in Dark at 1.15 × the level's tint.

**4. Fills** start as `FILLS` off the card: ratio 1 + (ratio − 1) × the level's `spread`, amount = `TINT` × weight. The ink `--wash` is the way from the card to the hover step, carried on as far as
sRGB goes; each role's share of it (`--row-a`, `--quiet-a`, `--still-a`, `--hover-a`, `--selected-a`) is what lands on its
step on the card (`--on-card-*`); on Dual's page the ink is white and the shares its own (`--on-page-*`). Then every fill is laid on `--surface` (`ON_SURFACE`):

| Token | What |
|---|---|
| `--background`, `--card`, `--popover` | page; card; the card, in Dark 1.1 above it |
| `--surface`, `--within`, `--within-2` | what things here stand on (in a control: see-through); a fill that holds things itself, handed to them; the same for one straight inside another |
| `--state-hover`, `--state-selected`, `bg-mark-hover` | ink at `--hover-a`, the press ink (`--press-ink`) at `--selected-a`, ink at `--hover-a`, see-through |
| `--control` (rest), `--control-hover`, `--control-on` | Light: the card. Dark: ink at `--control-a` (`CONTROL_REST`). Lit: the hover share on its own rest (`--control-ground`: the card; Dark: none, the shares stack). On: the selected share on what it stands on |
| `--accent` (menu highlight), `--table-hover`, `--press` (a button in a lit row) | the surface with `--hover-a`; with `--row-a`; the lit row with `--again-a` |
| `--muted` (also `bg-subtle`, `bg-loading`), `--secondary`; `--secondary-hover` | the surface with `--quiet-a`; and `--again-a` more |
| `--skeleton`, `--heat-empty`, `--code-highlight` | `--quiet-a`, see-through |
| `--segment-track`, `--label`; `--label-hover` | the surface with `--still-a`; and `--again-a` more |
| `--segment-pill`, `--pill-ink`, `--pill-a` (the lit tab) | Light: the card. Dark: the track with one hover step |
| `--control-readonly` (also `bg-overlay-band`), `--readonly-a` | the surface with the quiet share; Dark: the surface, only its line shows |
| `--chip` | Light: the card. Dark: none |

**5. Texts and outlines** are `CONTRAST` off the card, tint × `WEIGHT` (ink 0.35; outlines 1.6).

| Token | What |
|---|---|
| `--foreground`, `--muted-foreground`, `--placeholder` | text, muted, placeholder; `--*-foreground` repeat the text |
| `--border` (also `border-shell-line`, `border-kbd-line`), `--surface-line` | the line ink (`--line-ink`) at `--line-a`, see-through; laid on the card |
| `--input` | control |
| `--control-set-line`, `--box-line`, `--box-line-hover` | see "Outlines" |
| `--track` (empty part of meters, bars, sliders, rings) | the surface with `--track-a`: 1.3 off the card (`OUTLINE.empty`); on Dual's page the `lifted` step |
| `--switch-track`, `--switch-track-hover` | 2 and 2.5 off the card |
| `--shadow-ink` | L 0.3 at 2.5 × the tint: the colour of popup and toast shadows |

**6. Status washes** (`--*-bg`) are laid the same way: `--{status}-ink` at `--{status}-a` over `--status-ground`. In Dark that
is the surface. In a status box `--{status}-lit-a` lights a control. In Light it is white wherever the badge stands (`--clean-a`): over a tinted page red turns brown.

**The sidebar**, always in the base's hue:

| Token | Light | Dual | Dark |
|---|---|---|---|
| `--sidebar` | the card | `NIGHT.l` at `NIGHT.tint` | halfway between page and card |
| `--sidebar-foreground`, `--sidebar-muted` | text, muted | L 0.95, L 0.78, lightly tinted | text, muted |
| `--sidebar-accent` (hovered and current) | hover | 0.105 L lighter, 1.5 × the chroma | hover |
| `--sidebar-accent-foreground` | text | white | text |
| `--sidebar-border`, `--sidebar-ring` | `--border`, `--ring` | the night's own line; `--ring-night` (Dark's ring; Ash: L 0.76 neutral) | `--border`, `--ring` |
| `--sidebar-edge` (its line to the page) | `--border` | none | `--border` |

**7. Fixed neutral fills** (`app/kit.css`):

| Token | Light and Dual | Dark |
|---|---|---|
| `--kbd`, `--kbd-hover`, `--kbd-inverse` | the card; the card; page 20% | text 9%; ink at `--selected-a`; text 12% |
| `--scrollbar`, `--handle` (hover; handle active) | text 20% (35%; 50%) | same |
| `--code-selection` | wash at 1.5 × `--selected-a` | same |
| `--shell-bar`, `--table-head` | the page; none | same |
| `--card-edge` | `--surface-line` | none |
| `--tooltip`, `--floating-bar` | text; popover 95% | 14% of text in the popover; popover 95% |
| `--popup-edge` (hairline of what floats), `--kbd-line-inverse` | see "Outlines" | |
| `--backdrop` | the shadow ink (the base's) 27% | black 58% |
| `--popup-shadow`, `--toast-shadow` | `--shadow-ink` at 14% + 8%; 16% + 8% | black 50% + 35%; 55% + 35% |
| `--surface-shadow`, `--control-shadow` | none (flat) | none |

**8. Accents** (`accentTokens`), from the fill, the accent curve at the degree:

| Token | How |
|---|---|
| `--primary`, `--accent-mark` | curve at `ACCENT_STEP` (370), both modes |
| `--primary-hover` | curve 50 steps darker (Light) / lighter (Dark), or the fill moved 0.04 L away from its text where the text would drop under 4.5:1 |
| `--primary-foreground` | L 0.99 where it clears 4.5:1 on the fill, else L 0.15 |
| `--ring` | the hue from L 0.605 down (Light, at its full colour: chroma ≥ 0.17 where it fits) / 0.74 up (Dark, chroma ≤ 0.2) to the first that clears 3:1 on every surface |
| `--primary-edge` | the fill; where it is under 3:1 on a surface, darkened (Light) / lightened (Dark) until it clears |
| `--primary-knob` | the hue from L 0.42 down to the first that clears 3:1 on the fill and its hover; chroma ≤ 0.1 |
| `--sidebar-primary`, `--sidebar-ring` | `--primary`, `--ring` |

**Ash** has no hue: fill = the text colour, text and knob = the card, ring = muted text, hover = 86% (Light) /
88% (Dark) of the text mixed into the card. So Ash follows the base and the level; every other accent
ignores both, except that its ring and edge are solved against the level's surfaces.

**9. Statuses** depend only on the mode; chart greys and heat on mode and base: see their sections above.
`--chart-cursor` is 22% of the text; `--chart-area` (the fill under a line) is 4% in Light and 8% in Dark.

**10. Code colours** (`app/kit.css`) are hand-set per mode, the same in every theme: `--syntax-keyword`
(hue 258), `--syntax-string` (154), `--syntax-number` (62), `--syntax-fn` (295), and search matches
`--search-match`, `--search-match-edge`, `--search-match-active` (hue 62 at 14 / 45 / 32%).

**What depends on what:**

| Colour | Mode | Level | Base | Accent |
|---|---|---|---|---|
| surfaces, outlines, texts, highlights, sidebar | ✓ | ✓ | ✓ | |
| accent fill, text, mark | | | | ✓ |
| accent hover, knob | ✓ | | | ✓ |
| ring, edge | ✓ | ✓ | | ✓ |
| statuses, code colours | ✓ | | | |
| chart greys, heat | ✓ | | ✓ | |

**Worked example**: Dusk, Balanced, Periwinkle.

| | Light | Dual | Dark |
|---|---|---|---|
| page / sidebar / card | `#f1f2f6` / `#ffffff` / `#ffffff` | `#dee0ed` / `#1c1d27` / `#ffffff` | `#0e0f12` / `#141519` / `#1b1b20` |
| muted / border / control outline | `#f3f5fb` / `#d7d8e0` / `#b1b3ba` | `#f3f5fb` / `#d7d8e0` / `#b1b3ba` | `#25262b` / `#35363c` / `#4e4f56` |
| set outline / unticked box | `#9e9fa7` / `#9e9fa7` | `#9e9fa7` / `#9e9fa7` | `#5c5d64` / `#5c5d64` |
| text / muted text / placeholder | `#2e2e30` / `#505052` / `#757577` | `#2e2e30` / `#505052` / `#757577` | `#e4e4e6` / `#b1b1b3` / `#848486` |
| on a card: row / hover / selected | `#f6f8fd` / `#eaecf4` / `#e3e5ef` | `#f6f8fd` / `#eaecf4` / `#e3e5ef` | `#232328` / `#2a2b31` / `#2f3138` |
| on the page: hover / label / pressed | `#dee0ed` / `#e3e5ef` / `#d7daea` | `#f1f2f7` / `#f1f2f7` / `#d3d6e7` | `#202126` / `#212227` / `#2f3037` |
| the cards' ink | `#7a85bc` | `#7a85bc` | `#7b7e8c` |
| sidebar item | `#eaecf4` | `#343747` | `#2a2b31` |
| button / hover / text | `#8598ff` / `#7284ff` / near-black | same | `#8598ff` / `#9badff` / near-black |
| ring / edge / knob | `#5f6fdf` / `#6878dc` / `#353f7a` | `#5f6fdf` / `#6878dc` / `#353f7a` | `#93a5f7` / `#8598ff` / `#3d4783` |

---

## 2. Strict rules (never broken)

These are checked by `scripts/palette/rules.mjs` for every mode × level × base × accent, and
for 24 trial hues no base or accent uses, and by `tests/theme-colours.test.ts`. A failure names the rule id.

| Id | Rule | Why |
|---|---|---|
| **R1** | Body text ≥ **7:1** and secondary (muted) text ≥ **4.5:1** on every fill, highlights included. | WCAG AAA body, AA secondary. Tables and menus put text on hover fills; that is where palettes usually fail. |
| **R2** | Body text on a card ≤ **17:1**. | Glare. Pure white on pure black looks sharp at first, but after an hour text bleeds. |
| **R3** | Placeholder ≥ 2.8:1 on page and card; control outlines ≥ 1.45:1, an unticked box ≥ 2.3:1 on the card; a set control's outline stronger than an unset one's. | Empty fields must be findable without reading them. |
| **R4** | Separators (`--border`) between **1.2:1 and 1.75:1** on every surface. | Below that, borders vanish; above it, the page turns into a grid of boxes. Structure should be felt, not seen. |
| **R5** | Surfaces part by **lightness**: page ≥ 1.09 off the card, a hovered row never blends into the page, a menu's highlight ≥ 1.06 off the menu. | Lightness steps look like depth. |
| **R6** | Text is tinted ink, chroma ≤ 0.04; without a base hue nothing has a tint. | Above that, text reads as coloured. |
| **R7** | Accent ink ≥ **4.5:1** on the fill and on its hover; focus ring ≥ **3:1** on every surface and every highlight on it, in every mode. | The button label is text. The ring is a WCAG 1.4.11 indicator. |
| **R8** | *(Relaxed by decision.)* Accents may sit on status hues. | The accent curve covers red, orange, green and blue too. Use Ash, Periwinkle or Lavender where a button must not read as a state. |
| **R9** | Every colour inside **sRGB**. The generator lowers chroma to fit and never moves hue or lightness. | Out-of-gamut OKLCH is clipped per channel by the browser, and the hue shifts. |
| **R10** | Charts are neutral: `--chart-1..6` are greys of the base (chroma ≤ 0.03), the same for every accent; the first two ≥ 3:1 on a card, the first four clearly apart, all ≥ 0.08 from every status line; text ≥ 4.5:1 on every heat step. | A colour in a chart must mean a state. |
| **R11** | Crisp → balanced → soft, text, muted text, placeholder, control outline and separator each lose at least 6% contrast, in every mode, for any hue; the tint of the page and the lines rises. | A level that barely changes contrast is not worth choosing. |
| **R12** | **Colour agnostic**: every role stands as far off the card for any hue as with none, within 2%. | The offsets are the design. A hue that needs its own number means an offset is wrong. |
| **R13** | Selected ≥ 1.05 stronger than hover; a see-through highlight on the card lands on its opaque step (within 0.02). | A ghost button and a menu item under the pointer must match. |
| **R14** | Every base × accent pair has a rating (recommended / ok / avoid); Graphite and Ash pair with everything; every base has ≥ 2 recommended accents besides Ash; every accent is recommended on ≥ 1 tinted base. | A tint and an accent can fight. The table says which pairs to steer away from instead of pretending all 112 (8 × 14) are rated. |
| **R15** | Every accent button fill is ≥ 0.085 chroma, its line-only marker (`--primary-edge`) stands ≥ 3:1 off every surface it sits on, and its knob ≥ 3:1 off the fill and its hover. | An accent is the brand colour: never greyish, and its button never vanishes on white. |
| **R16** | An accent is its degree on the accent curve: the fill is the curve at `ACCENT_STEP` for that degree; the text is near-white exactly where white clears 4.5:1; the hover is the curve's next step wherever the text still clears 4.5:1 on it; no two accents are under 12° apart. | One curve keeps every accent in one family; the degree is the only thing an accent chooses. |
| **R17** | Statuses are generated per mode: text ≥ `STATUS_TEXT` (5.6 Light / 9 Dark) on every card and ≥ 4.5:1 on its own wash; the wash stands `STATUS_WASH` off the card; every solid ≥ 3:1 on every card; Critical ≥ 0.08 darker than Warning and > 0.15 apart; the four status lines distinct. | A status must read alone, the same everywhere, and never be mistaken for another. |
| **R18** | Every highlight wears the base's hue, in every mode; without a base hue it is plain grey. | Another hue reads as another palette. Accent highlights fought most bases. |
| **R19** | From the card down. **Light**: hovered row (≥ 1.05), page (≥ 1.04 more), hover (≥ 1.035 more), selected (≥ 1.05 more). **Dual**: hovered row, hover (≥ 1.08 more), selected (≥ 1.05 more), and the page the deepest; what is lit on it goes up, and a lit control is ≥ 1.12 off a resting white one. | A highlight never has the page's colour. |
| **R20** | A sidebar's own text ≥ 7:1 and muted text ≥ 4.5:1 on it and on its lit item, both in the base's hue; the item ≥ 1.12 off the sidebar; its focus ring ≥ 3:1. | The night sidebar cannot use the page's text colours. |
| **R21** | **Every fill stands off everything it can sit on**: page, card, popover, quiet block and the night sidebar. Hover ≥ 1.13, selected ≥ 1.19 (pressed on Dual's page ≥ 1.09), labels, tab tracks and meters' empty parts ≥ 1.1, a lit row ≥ 1.045, quiet blocks ≥ 1.06; a status wash parts by colour (OKLab ≥ 0.022); a label shows in a lit control (≥ 1.12). | A fill measured only on the card vanishes elsewhere. |
| **R22** | `app/kit.css` sets no fill, surface or ink that the generator lays (`ON_SURFACE`), reads none at a theme root, and never uses a `--color-*` name. | A hand-mixed copy, or one finished at the root, is laid for the page and worn everywhere. |
| **R23** | A control at rest, lit, pressed and disabled are ≥ 1.035 apart on every surface (white and no fill on a white card excepted: half strength tells them), and a lit control in a status box ≥ 1.1 off the box. | On Dual's page hovered and disabled were one colour. |

Also tested (`tests/theme-colours.test.ts`): status colours are generated once per mode and never
hand-set in `app/kit.css`; no accent block sets a status colour; Warning sits a clear lightness step
from Critical.

### Structural rules (not numeric, still strict)

1. **Semantic tokens only.** Components use `bg-card`, `text-muted-foreground`, `bg-primary`, never
   raw palette classes or hex. A new need gets a new semantic token.
2. **One accent per screen.** The accent marks the primary action, the focus and the selected state,
   never what you point at and never data. Nothing decorative is accent-coloured: no tinted headings, icons or
   borders "for life".
3. **Status colours carry state only.** Red means a failure, never "important". Green means
   healthy, never "brand".
4. **Charts never fake a status.** See "Charts: neutral, or a status" above.
5. **Dark is not inverted light.** Dark cards sit *lighter* than the background and have no outline.
   Light cards are white on a tinted page, with a hairline. Shadows only lift things that float.
6. **No pure black page, no pure white text**: R2 and `CONTRAST` keep clear of both.

---

## 3. Where you can play

These are free to tune in `spec.mjs` as long as the rules still pass. This is the design space.

| Knob | Range | Effect |
|---|---|---|
| `TINT` | 0.15–1.1, rising | How coloured each level is, in every mode. |
| `CONTRAST` | falling by level (R11) | How sharp texts and outlines are. `spread` near 1: crispness is not darker fills. |
| `FILLS` | keep R19's order | How far each fill stands off the card, and how much tint it takes. Raise the weight with the ratio. |
| `FULL_TINT`, `HOLD` | 0.014–0.022 | All of the bases' tint at once; which hues take less. |
| `WEIGHT`, `OUTLINE` | outlines 1.4–2.6 | How much of the base outlines, text and shadows carry; the fixed outlines. |
| `DARK_CARD`, `NIGHT` | L 0.2–0.28; 0.18–0.26 | How deep Dark and Dual's sidebar are. |
| `ON_SURFACE`, `SURFACES`, `FILL_SURFACES`, `CONTROLS` | R21, R23 | Which role a fill takes, and what counts as a surface. |
| `PAGE_LIT`, `STILL_ON_PAGE` | R19, R21 | How far quiet blocks lift off Dual's page and pressed ones sink; how strong labels are on Light's. |
| `CONTROL_REST` | 0.08–0.14 | How far a Dark control's resting fill lifts off its surface. |
| A base's `hue` | any | Its character. The only per-base knob. |
| An accent's degree | 0–359, ≥ 12° from every other accent | Identity. The only per-accent knob. |
| `ACCENT_STEP` | 300–500 | The whole set at once: lower is lighter and softer, higher deeper. |
| `ACCENT_HOVER_STEP` | 40–100 | How far an accent's hover moves along the curve. |
| `PAIRING_ANGLES` | recommended 45–60°; avoid inside 90–135° | Which accents the switcher recommends or warns about for a base. |
| `CHART_INK`, `HEAT_INK` | R10 | How strong each chart grey and heat step is. |
| `STATUS_LINE_STEP` | 350–500 | How bright a status is in a chart, and in Light its wash. |
| `STATUS_STEP`, `STATUS_TEXT`, `STATUS_LABEL`, `STATUS_WASH` | per mode | How strong the status solids, texts and washes are. |

**What you do not choose by hand:** accent fills (the curve at the degree), rings,
edges, knobs and highlight strengths (solved against the rules), or anything for one hue. If one base looks
wrong, change its degree or an offset for all of them. If an accent looks wrong, the fix is its degree, or the
whole set's `ACCENT_STEP`, never a hard-coded colour or a nudged lightness.

---

## 4. Any hue

The engine takes any degree, not just the spec's:

```js
import { scheme } from "./scripts/palette/engine.mjs"
scheme("dual", "balanced", 12) // mode, level, hue (null: none)
```

That is how R12 tests it, and how to try a new base in `/studio` before adding it.

---

## 5. Long-session comfort (the reasoning behind the rules)

- **Contrast has a ceiling as well as a floor.** Readability rises up to about 12–15:1. Beyond that,
  dark mode gets glare and halation. Hence R2 and the balanced default.
- **Darkness is not crispness.** Sharpness comes from bright text, bright secondary text and clear surface steps. A darker background adds only glare (§1).
- **Dark pages stay above black** (Crisp, the deepest, is about `#0a0a0a`). Pure black makes every lighter
  element glow and smears on OLED when scrolling.
- **Desaturate as the area grows.** A colour's saturation should shrink with its area: big surfaces
  ≤ 0.045 chroma, buttons ~0.15–0.2, small marks can go higher. Large saturated areas fatigue the
  eye and tint everything around them.
- **Saturated colours on dark backgrounds get lighter, not more saturated.** In Dark, rings
  and statuses move up in lightness and hold less chroma, so they don't vibrate.
- **Two text greys.** `foreground` and `muted-foreground`, never an opacity of them; `placeholder` is
  for hints, line numbers and empty marks, not text.
- **Separation by lightness, not lines.** Each extra border is something to read. Prefer a surface
  step (R5) to a border; keep borders quiet (R4).
- **Text: weight over colour.** For hierarchy use size and weight (`docs/DESIGN_GUIDELINES.md`) and
  two text colours only: `foreground` and `muted-foreground`. A third grey for text is never added.
  Placeholder is not text.
- **Fonts on dark.** Under grayscale antialiasing, light text on dark renders thinner than the same
  text in Light, so Dark draws every weight a notch heavier (§1). Never use 300 or thinner for UI text.

---

## 6. Never

- Edit `app/themes.css` or `lib/palette.generated.ts` by hand.
- Set a colour in a component (hex, `oklch()`, Tailwind palette classes like `bg-blue-500`).
- Use the accent for decoration, or a status colour for emphasis.
- Add a third text grey (an opacity of one counts), an outline strength outside "Outlines", or text
  on a fill that has no R1 check.
- Use a pure `#000` background.
- Tune a number for one hue, or name a hue in the engine.
- Give a selected row or choice card a fill, or a hovered sidebar item its own shade.
- Tune one accent's lightness or chroma by hand. An accent is a degree; a colour that looks off
  means another degree.
- Add a fourth level, a fifteenth accent or a ninth base without removing one. Every option has to be
  worth the choice it adds. Fewer, better options beat a wide menu.
- Turn off a rule to make a colour pass. If the spec can't satisfy the rules, the design is wrong.

---

## 7. Procedures

**Change a value:** edit `spec.mjs` → `npm run palette` (it refuses and lists the broken rules) →
`npm run palette:report` → look at it in the browser at every level, in both modes, on `/demo` and
`/foundations/themes` → `npm test`.

**Add an accent:** pick its degree (≥ 12° from every other accent) and name it, add an `ACCENTS`
entry with that `hue` (its pairing is computed from `PAIRING_ANGLES`), and remove another (§6). Its fill, hover and
text all follow. Then regenerate and check.

**Add a base:** a `BASES` entry with a name, a one-line description and a `hue` whose Light page looks
different from its neighbours'. Everything else follows. Remove one to stay at eight (Graphite + seven).

**Downstream projects** change `defaultMode` / `defaultTheme` / `defaultGray` / `defaultContrast` in
`lib/ashy-meta.ts`, and don't fork the palette. A brand colour goes through the "add an accent"
procedure.
