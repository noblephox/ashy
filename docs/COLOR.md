# Ashy Color Guide

The rules for every colour in Ashy: what is fixed, what can be tuned, and what is never done.
The palette is **generated**: decisions go into one spec, a script turns it into CSS, and the
same script refuses to write anything that breaks a rule.

| File | Role |
|---|---|
| `scripts/palette/spec.mjs` | **The only place colour decisions are made**: the offsets, levels, bases, accents, statuses, charts. |
| `scripts/palette/engine.mjs` | Turns the offsets into every neutral and highlight, for any hue. |
| `scripts/palette/rules.mjs` | The strict rules below (R1–R24), as code. |
| `scripts/palette/build.mjs`, `color.mjs` | Accents, charts and statuses, and the token names; OKLCH, gamut, and contrast math. |
| `app/themes.css`, `lib/palette.generated.ts` | **Generated.** Never edit by hand. Holds every neutral, accent, status, chart, and surface-aware state fill (`ON_SURFACE`). |
| `app/kit.css` | Maps Tailwind `@theme inline` tokens and holds the few hand-set ones: fixed neutral fills, code colours, focus halos, shadows. |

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
| **Mode** | `data-mode` + `.light` / `.dark` | **light** (default), dark | light or dark surfaces, and the sidebar |
| **Level** | `data-contrast` | crisp, **balanced** (default), soft | contrast of texts and outlines, and how much tint |
| **Base** | `data-gray` | **graphite** (default), clay, sand, moss, mist, steel, dusk, heather | the hue of the neutral tint |
| **Accent** | `data-theme` | **ash** (default), flamingo, coral, papaya, marigold, citron, kiwi, mint, lagoon, glacier, sky, cornflower, periwinkle, lavender (degrees on one curve) | buttons, ticks, switches (focus rings are neutral). Never a highlight, never a chart |

### Two modes

| Mode | Page | Sidebar |
|---|---|---|
| **Light** (default) | airy tinted canvas, white cards on top | night: the base's dark tinted sidebar (collapsible) |
| **Dark** | dark | a step off the page |

**One set of highlights, always in the base's colour.** A hovered row, a menu item, a pressed toggle or a calendar
range looks the same whatever the accent. The accent is for buttons, ticks and switches (focus rings stay neutral `--muted-foreground`).
Accent-coloured highlights were tried and dropped: most accents fought the base, rows needed lines of
their own, and coral and flamingo read as errors. Selected rows have no fill, their tick says it; a ticked option
has the quiet one.

### Three levels

Crisp → balanced → soft: **contrast falls and tint rises**, the same in every mode.

| | Crisp | Balanced | Soft |
|---|---|---|---|
| Tint (`TINT`) | 0.2 | 0.55 | 0.9 |
| Text on a card (Light / Dark) | 16 / 14.76 | 14 / 14.2 | 12.2 / 12.8 |
| Muted text (Light / Dark) | 8.6 / 9.03 | 7.1 / 8.16 | 6.2 / 7.38 |
| Resting sidebar item | 11.2 | 10.1 | 9.05 |
| Placeholder (Light / Dark) | 6 / 6.4 | 4.6 / 5.2 | 3.6 / 4.2 |
| Control outline | 3 | 2.25 | 2.02 |
| Separator | 1.62 | 1.42 | 1.28 |

A level really moves contrast (R11): that is what it is for. It moves **texts and outlines**, and `STEPS` moves the fills only gently, because a fill that just gets darker looks dirty.

### The engine: offsets, never colours

Every neutral is **a role, a level and a hue** (`scripts/palette/engine.mjs`):

- **role**: how far it stands off the card, as a contrast ratio, and how much of the tint it carries. One
  table for every hue.
- **level**: one of the three above, in a mode.
- **hue**: any degree, or none. The engine never looks at which one it got.

No number is tuned for a colour, and there are no exceptions for yellows or warm bases. R12 checks it: every
role stands as far off the card for any hue as it does with none, for the bases and for 24 degrees nobody
picked. So a new base or a brand colour is one number, and works.

**The one thing a hue changes** is how much colour it can hold. Below `L = 0.65` (Dark cards, Dark pages, Light's night sidebar) every base keeps full chroma; across `L ∈ [0.65, 0.92]` it blends smoothly (`smoothstep`) into `HOLD` so near-white Light surfaces stay clean without a step cliff on Dusk, Clay, or Steel.

Crisp is close to neutral on purpose, so bases look alike there; they part from Balanced on.

**What keeps it clean:**

1. **A fill that gets darker gets more colourful.** Darkness without colour is what reads as mud, so a
   stronger highlight also takes more of the tint.
2. **An outline belongs to its surface.** Outlines carry the base at `WEIGHT.line` times the tint: a soft
   colour beside a dark grey line was the worst of the old palette.
3. **Text is nearly neutral**, with a trace of the base.
4. **Shadows of what floats take the base** in Light (`--shadow-ink`). Black on a tinted page is a smudge.

### Three grounds, three steps

**Three things hold others: the page, a card (a table is one) and what floats** (a popup, a dialog). A status box holds
things too, in its own colour. Everything else lies on one of these and has one of **three fills** (`STEPS` in
`spec.mjs`), always measured from what it lies on:

| Step | For | Light, off the card | Dark, off the card |
|---|---|---|---|
| **quiet** | what is wide or only holds: a ticked option, a read-only field, code | 1.105 / 1.1 / 1.085 | 1.2 / 1.18 / 1.165 |
| **clear** | what is small: a menu item or a button you point at, the open page in the side menu, the empty part of a meter | 1.275 / 1.255 / 1.225 | 1.44 / 1.4 / 1.36 |
| **strong** | the one that is on among its neighbours: a pressed toggle, a calendar range, the chosen part of a switch (Light's is white) | 1.46 / 1.42 / 1.36 | 1.71 / 1.65 / 1.58 |

- **The larger the area, the softer the step.** A ticked option is as wide as its card, so it is quiet, and its checkbox
  does the talking. A badge is a word long, but there can be a dozen in a row, so it
  stands halfway between quiet and clear (`badgeStep`). The other exception is an option that is off (`CHOICE_OFF`): a
  share of quiet, so that ticking it changes its strength and nothing appears or goes.
- **Each step stands clearly off the one before it** (R24). There were nine fills, most of them 1.02 to 1.07 from the next.
  No eye tells those apart, so outlines had to do their work, and a chosen option was weaker than a label.
- **A role has a step, never a number of its own** (`FILLS`). What fits none of the three is a sign that the thing should not
  have a fill.
- Light's quiet stays between the card and the page: any stronger, and a lit row would be a hole in its card.

**A line says "you can use this", a fill says how much it matters:**

| Thing | Line | Fill |
|---|---|---|
| Field: type, pick (`FIELDS`: `--field`; a filter pill too) | yes | none on a card, a table or a popup; a button's on the page |
| Button | yes | between quiet and clear (Light: white) |
| Option that is off / on | none | a faint box, 45% of quiet (`CHOICE_OFF`) / quiet |
| Chosen part of a switch or tabs | none | a clear step (`CHOSEN`) over its rail; the rail is as strong as a button (Light: clear on a card, quiet on the page) |
| Badge, tag | a soft one, 6% of its ink: it finishes the shape | halfway between quiet and clear |
| Status | its own colour: soft in Dark (10%), clearer in Light (46%) | its colour, at the badge's step |
| Value in a field | none | none: it is the field's text |
| Lit row, table head | none | a softer step under quiet (rung `1.2`): the widest of all, and it moves with the pointer *(picked)* |
| Read-only, code | none | quiet |
| Foot of a card or a dialog | the one that parts it | quiet |

**What lies on what.** A fill does not lie on a fill, but for what stands in a lit row and the chosen part of a switch.

| On | Card | Read-only block | Field, button | Badge | Text, icon |
|---|---|---|---|---|---|
| Page | yes | yes | yes | yes | yes |
| Card, popup, status box | no | yes | yes | yes | yes |
| Lit row | no | no | yes | yes | yes |
| Ticked option, field | no | no | no | no | yes |

**The grounds** stand on the ladder (`LADDER`: one contrast step *r* per mode and level; Light: 1.07 / 1.06 / 1.053,
Dark: 1.102 / 1.094 / 1.084): Light's page at rung `2.2`; Dark's page at rung `-1.44 / -1.735 / -1.89`, its tables at `-0.335 / -0.42 / -0.54`, its sidebar at `-0.83`, its popover at `0.35`
and its tooltip at `2.5`. In Light every fill steps down from the card, in Dark up.

### A fill is laid on what it sits on

These steps are measured on the card, and then **laid on whatever the fill really sits on**. There is one ink
(`--wash`) and one share of it per role; a fill is its surface with that share of ink over it. So it stands as far
off the page, a popover or a red box as off a card. Fills measured against the card alone and used elsewhere were
the source of half the bugs in the old palette: an open filter vanished into the page, a hovered notification did
nothing in Dark.

- **A surface says what it is.** `--surface` holds the colour of what things stand on. Each container hands it
  down to what is directly inside it: `bg-background` and the bars, `bg-card` and `.surface`, `bg-popover`, `bg-sidebar`,
  a quiet block (`bg-muted`, `bg-subtle`, `bg-control-readonly`, `bg-overlay-band`, `bg-table-hover`, `bg-secondary`, `bg-label`),
  a status box (`bg-danger-bg`, ...), the sidebar. **A new opaque container needs one line in `SURFACES` or `FILL_SURFACES`**
  (`spec.mjs`), nothing else. Direct nesting of `FILL_SURFACES` is supported to depth 2 (`--within` / `--within-2`);
  tab/segmented tracks propagate `--seg-within` and capture the parent track fill in `--seg-track-bg` for trigger content. Never place `.row-host` directly on `.surface`/`.bg-card`
  in screens (or nest grounded panels inside cards/popovers without intent).
- **Whatever hands down a surface or an ink lays every fill again, in the same step** (`place` in `palette.mjs`). A fill
  finished for the page and inherited by something on a white control was the second half of those bugs.
  All the fills are laid in **one rule**, inside its own `@supports (color: color-mix(...))`. Without that Tailwind splits
  it into a fallback and a copy per fill (64 rules), and a browser tries each of them on every element at every restyle.
  `tests/surface-cost.test.ts` counts the rules in the built CSS.
- **In a control the surface is see-through**: the control changes colour under its parts. A part laid over a field as its
  sibling (a clear button) says so itself with `on-control`; CSS cannot see it.
- **One table says which role a token takes**: `ON_SURFACE` in `spec.mjs`. The CSS and the rules both read it.
  `app/kit.css` may not set a fill that is in it (R22).
- **See-through** is what appears under the pointer: it may lie on a lit row or an open control. **Solid** is what
  must not change as its row lights up (labels, badges), and whole rows (a see-through row shows seams).
- **In a status box the ink is the status's own**, so a hovered button on red lights up in red. Grey on red is mud.
- **A control has four looks, apart on every surface** (R23): at rest its own white (in Dark a wash between quiet and clear, `CONTROL_REST`), lit the clear step,
  pressed the strong one, disabled no fill at all with line and text at `--disabled-opacity` (`0.60` Light / `0.45` Dark & Night). One disabled look for
  every button and field.
- On Light's page it is the cards' ink, and what only sits there (labels) takes 65% of its
  share (`STILL_ON_PAGE`): the full one looks dirty beside the status badges.
- The generator writes both sets, `--on-card-*` and `--on-page-*`, and each surface picks one.

### Sidebars

The sidebar is the frame, so it **always takes the base**, whatever the accent:

| Mode | Sidebar |
|---|---|
| **Light** | night: the base at L 0.215 / 0.235 / 0.265 by level, with a tint capped ≤ 0.032 chroma (`NIGHT`, keeping every sub-surface ≤ 0.045 chroma), inherited via `--night-*` tokens for safe nested previews |
| **Dark** | halfway between the page and the card |

A hovered item and the current page share one fill on purpose. **The bar at the menu's edge and the icon tell the open
page**: under the pointer the bar is short and half of `--sidebar-foreground` (`--menu-bar`), on the open page it is 60%
of the item and `--primary`, as is the icon (`--menu-open`, 0 to 100%, is how far it is there; `app/kit.css`, "The side menu's bar"). Both stand 3:1 off the sidebar and
the lit item with every accent, and Ash's bar 3:1 off the pointer's (R20).

**Light's sidebar is a Dark surface whose card is the night colour.** Everything inside `[data-slot="sidebar-inner"]`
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
two highlight shades**: hover (open looks like hover) and the deeper selected (latched `aria-pressed` toggles,
calendar ranges). In a table a row that was clicked, or whose details are open, has no fill of its own.
A ticked row wears **no fill**: the checkbox carries it, so it hovers like any other. A ticked option
is quiet, one that is off a faint box (45% of quiet), and neither has a line. Under the pointer the one that is on goes one step up, quiet to clear; the one that is off goes to 72% of quiet, never all the way, or it would look ticked. More steps stacked on each other is what turns muddy.

**No momentary `:active` press state on buttons or controls.** Buttons do nothing visually on mouse-down (`:active`),
enforced across the codebase by ESLint (`ACTIVE_PRESSED_RE`). Documented exceptions:
- **Drag handles only:** `components/ui/slider.tsx` (thumb grab cursor & halo) and `components/ui/drawer.tsx` (swipe handle grab cursor & `--handle-active`).
- **Latched toggle states (`aria-pressed="true"`):** distinct from momentary `:active` — standalone on/off toggles (`Toggle`, active calendar presets) use `bg-selected` / `bg-control-on` only while enabled. A button whose icon and name change with its state (the eye of `SecretField` and the sign-in page, "Show" / "Hide") is not one: no fill, no `aria-pressed`. Active table-toolbar states (`FilterField`, `Columns`, Select Mode) belong to the calmer border-led `bg-control-set` + `border-control-set-line` family so the toolbar stays visually unified.

| Off the card, with any hue | Crisp | Balanced | Soft |
|---|---|---|---|
| hovered row: Light, Dark | 1.08, 1.12 | 1.07, 1.11 | 1.06, 1.10 |
| hover: Light, Dark | 1.27, 1.44 | 1.26, 1.40 | 1.22, 1.36 |
| selected: Light, Dark | 1.46, 1.71 | 1.42, 1.65 | 1.36, 1.58 |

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
| Control with a value | `bg-control-set` with `border-control-set-line` (Light: white, the edge says "set"; Dark: the same fill as its neighbours, the edge says "set") | `bg-control-set-hover` | | set filter pills, SelectField off its default, columns menu with hidden columns, Select Mode on |
| Secondary | `bg-secondary` | `bg-secondary-hover` | | secondary buttons |
| Label / passive pill | `bg-pill` (`--pill-bg`: halfway between quiet and clear (`badgeStep`) in the text's ink, see-through in both modes, so it stands by the same step off a resting and a lit row, a popup and the chosen tab; the status ink in a status box, by the same step), a soft line (`border-pill-line`), `rounded-full`, `text-foreground` | `bg-label-hover` (one hover step more), only where it can be pressed; that one wears `border-action-line` | | `Tag`, neutral `StatusBadge`, `Badge variant="secondary"`, `ComboboxChip`, folded `OverflowList` labels, flat `Delta`, `NotificationsBell` count/tile, `ActivityFeed` neutral tile, unlinked `EntityChip`, pressable `Button variant="label"` |
| Outlined in content | `bg-chip` (`var(--card)` in Light, surface-relative `var(--control)` in Dark) | `bg-control-hover`, or the in-row `--press` step | | `EntityChip` links, clickable fold buttons |
| Table row & clickable card | card | `bg-table-hover` (a step under quiet, for abutting rows, `LinkCard`, and standalone `.surface > .row-host:only-child`) | clicked, open or ticked: **no fill** (still hovers to `bg-table-hover`); the checkbox says what is ticked | desktop and phone rows, `LinkCard`, clickable cards (opaque, so rows never show compositing seams); a button in a row adds `--press` (`--press-a` over `--table-hover`), a lit fill on a lit fill |
| Popover row | popover | `bg-table-hover` (a step under quiet: two or three lines high, it is a row and no menu item) | **no fill** | `NotificationsBell` popover rows |
| Sidebar | sidebar | `bg-sidebar-accent` (the clear step); inline `SidebarMenuAction` uses calm two-step hover (`bg-sidebar-accent` on inactive rows, `bg-sidebar-action-hover` on active rows) | `bg-sidebar-accent` | hover and the current page share one fill on purpose; the bar at the menu's edge and the icon in `--primary` tell the current page; expanded disclosure toggles do not stay filled |
| Mark inside a control | nothing | `bg-hover` on resting inputs and fields; `bg-press` over lit pills (`ClearButton`) | | clear (×) buttons (`SearchInput`, `FilterField`, `DateField`, `DateRangeField`, `ComboboxInput`, `ComboboxChip`) |
| Disabled / read-only | `bg-control-disabled`, `bg-control-readonly` | | | disabled, filled buttons included: no fill, the control's line and the text at `--disabled-opacity` (`0.60` Light / `0.45` Dark & Night). Read-only: the full quiet fill (`w.quiet`, ≥ 1.06:1 on every surface) with no line, for fields, code and text to copy alike |

Surfaces worth knowing: tabs and segmented switches are a rail (`bg-segment-track`), and
on it the chosen part, a stronger fill without a line (`bg-segment-pill`): a place you are, not a thing you picked, so it has no accent; a popup's head is the popup's own colour with a
line under it, its foot has a line and the quiet fill (`bg-subtle`), as a card's, its side rail (the presets of a calendar) is `bg-overlay-band` (quiet fill in Light; a subtle `34%` recessed wash toward `--background` (`--overlay-band-ink`) over `--surface` in Dark, ~1.1:1 off `--popover`, so the rail frames cleanly while preserving button/text contrast); an
editable code editor is a control (`bg-control`), never the muted fill, which reads as disabled.
Neutral mixes are done in sRGB (highlights, as the browser composites them) or OKLab, never in
OKLCH: there an almost-grey loses its hue to `none` and comes out pinkish on tinted bases.

Fixed-purpose fills have one token each: `bg-subtle` (ticked options, muted blocks),
`bg-skeleton`, `bg-kbd` / `bg-kbd-hover` / `bg-kbd-inverse`, `bg-switch-track(-hover)`,
`bg-scrollbar(-hover)`, `bg-code-highlight`, `bg-heat-empty`, `bg-handle(-hover|-active)`,
`bg-tooltip`, `bg-floating-bar`. Chart hover cursors use `--state-hover`, radial chart backgrounds `fill-track`. The command palette marks checked rows with a tick, not a fill.

**States never compete.** Every family above defines what happens when two states meet:
open and hover are one fill, and selected wins over hover. A component never overrides another component's state fill from `className`: a
hover written on a different variant chain (`not-aria-disabled:hover:` against
`not-disabled:not-aria-disabled:hover:`) does not replace the original and wins or loses on CSS
order. Pick or add a variant instead (Button has `label`, `set`, `ghost-danger`,
`outline-danger`). The lint rejects a Button `className` that sets a hover / open / pressed
fill, and `e2e/hover-direction.spec.ts` hovers every neutral pressable on the dense demo screens
in every mode and level, and fails if any one moves the wrong way (up in Dark, down in Light).

**Hard-coding a neutral fill is a lint error, in any string.** The check reads every string in
`.tsx` files (class constants, variant maps, template strings), not only `className`, and covers
`fill-*` as well as `bg-*`. No opacity on a neutral fill (`bg-foreground/10`,
`bg-muted/50`, `bg-input/45`), no arbitrary colour (`bg-[color-mix(...)]`), and no raw surface
swapped in on a state (`hover:bg-muted`, `aria-expanded:bg-card`). A new need gets a row
in `ON_SURFACE` and in this table.

### Outlines

**An interactive outline (`border-input`, `border-action-line`) is for what does something when clicked**, and for cards and what floats. **A line is see-through, so a box's edge is laid on the box's own fill** (only the line between rows is solid, `--row-divider`: it belongs to one of the two, and must not light up with it): white boxes
look alike on the page, and a frame around the page's colour shows. Neutral passive pills (`Tag`, neutral `StatusBadge`, `Badge variant="secondary"`, folded `OverflowList` labels, flat `Delta`, `ActivityFeed` neutral tile) wear a rounded pill (`rounded-full bg-pill`) with a soft line (`border-pill-line`, distinct from `border-input` / `border-action-line` on pressables and transparent `Badge variant="outline"` with `border-input text-foreground`), with arrow cursor (`cursor: default`) and click-through inside `.row-host`. Badges, pills and icon tiles (`StatusBadge`, `Badge variant="destructive"`, `Delta`, `NotificationsBell`, `ActivityFeed`; one map, `TONE_CLASS`) wear a tinted wash with a matching hairline (`border-{status}-pill-line bg-{status}-pill bg-clip-border`) only when the state asks for a look: warning, danger, info. **What is well is quiet**: `ok` wears the neutral pill, and only its icon is green (`text-ok-pill-icon`), so a column of healthy rows does not hide the broken one. The answer to an action (`Alert`, a success toast) keeps its green.

Every outline is one of these. A share of the text colour chosen in a component is a lint error.

| Token | For | Light | Dark |
|---|---|---|---|
| `border-border` (`--border`), `border-shell-line`, `--surface-line` | separators, the line under a table head, an option that is off | 1.62 / 1.42 / 1.28 off the card by level | 1.62 / 1.42 / 1.28 |
| `ring-card-edge` | the edge of a card | `--border` | none at top level (`--border` when nested inside cards, overlays, muted blocks, or Light's night sidebar) |
| `border-input` | inputs, selects, outlined buttons, `Badge variant="outline"` | 3 / 2.25 / 2.02 | 3 / 2.25 / 2.02 |
| `border-control-set-line` | a control holding a value, a latched toggle, calendar today | uniform 1.3 × the control outline (`OUTLINE.set`) | same |
| `border-action-line` | outlined things inside content: entity chips, fold buttons, a label that can be pressed ("+N") | control outline 86% | same |
| `border-box-line`, `-hover` | an unticked checkbox or radio, also in menus | 4.2 / 3.3 / 2.85 by level (`OUTLINE.box`, clearly above `OUTLINE.set` at every level); hovered 1.35 × it | same |
| `ring-swatch-line` | colour swatches, the chart samples in the docs | text 14% / 12% / 10% by level (`--swatch-edge`) | same |
| `border-popup-line` (`--popup-line`) | everything that floats: menus, dialogs, toasts, the bulk bar (`--sidebar-float-edge` for Light's floating night sidebar over pale canvas) | solved to control outline contrast off `--popover` (3 / 2.25 / 2.02, base-tinted) | solved to control outline contrast off `--popover` (3 / 2.25 / 2.02, base-tinted) |
| `border-kbd-line`, `-inverse` (in a tooltip) | key hints | `--border`; card 25% | `--border`; text 18% |
| `border-{status}-pill-line`, `border-{status}-edge`, `border-danger-button-edge`, `border-danger-line` | status badges/pills/tiles (`StatusBadge`, `Badge destructive`, `Delta`, `NotificationsBell`, `ActivityFeed`, `ToastIcon`); status boxes (`Alert`/`ErrorState`); destructive / `outline-danger` buttons & error toasts; invalid fields | see Statuses | |
| `border-ring` + `ring-halo` (`--halo` / `--halo-field`) | focus: `--ring` is neutral `var(--muted-foreground)` across every accent (clears 3:1 on every surface); `--halo` is `50% --ring` everywhere, while bordered Light fields attenuate to `16% --ring` via `--halo-field` across all Light accents (`var(--halo)` in Dark & Light's night sidebar). Filled accent controls (primary buttons, checked checkboxes/radios/switches, selected calendar days) use an offset 2px `outline-foreground` instead, and coloured chart cells (hours, days) the same 1px off; beside `outline-none` it needs `focus-visible:outline-solid`, or nothing is drawn (lint). A latched or open control in focus gives its state's edge up for the focus edge. An invalid field is a red line at rest; focus adds a whole 2px `--danger` ring (checked boxes/switches shift their offset outline to `--danger`) | ring 16% (field) / 50% (halo) | ring 50% |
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
| `--primary-hover` | Light: the curve `ACCENT_HOVER_STEP` (65) darker. Dark: the fill's own hue, `ACCENT_DARK_LIFT` (0.04) lighter | In Dark it keeps as much colour as a screen can show at that lightness: the curve's own lighter step went paler *(the owner's pick, 2026-12-25)*. Where the text would drop under 4.5:1 on it, the fill moves 0.04 away from the text instead. |
| `--primary-foreground` | — | Near-white where it clears 4.5:1, else near-black (L 0.15). At step 370 every accent takes black. |
| `--primary-knob` (switch thumb, radio dot) | `--primary-foreground` | Matches the accent's button ink (`≥ 4.5:1` on both fill and hover, consistent with Checkbox's checkmark). Ash: `--card`. |
| `--primary-edge` (line-only accent marker) | `--primary` | Matches the accent's vivid fill directly in both modes (never darkened into muddy brown/olive on bright hues; 3:1 checked against every Dark surface in R15). Ash: `--foreground`. |
| `--ring` (keyboard focus) | `var(--muted-foreground)` | Neutral across every accent (depends on Mode, Level, and Base, never Accent), clearing 3:1 on every surface and highlight (R7). |

| Accent | ° | Fill | Hover Light | Hover Dark | Text |
|---|---|---|---|---|---|
| Ash | — | the base's text colour; in Dark a step darker (`#d6d6d6` on Graphite) | 86% of the text | `#e8e8e8` | inverse |
| Flamingo | 0 | `#ff7aa8` | `#fe5297` | `#ff93b6` | black 8.1:1 |
| Coral | 20 | `#ff7a7e` | `#ff5361` | `#ff9293` | black 7.9:1 |
| Papaya | 34 | `#ff866a` | `#ff6543` | `#ff9c85` | black 8.3:1 |
| Marigold | 72 | `#ffad2e` | `#f39f00` | `#ffbf6d` | black 10.5:1 |
| Citron | 108 | `#dfda00` | `#d2cd00` | `#ece72a` | black 13.2:1 |
| Kiwi | 122 | `#bbe500` | `#afd600` | `#c8f22b` | black 13.3:1 |
| Mint | 160 | `#20de95` | `#00ce88` | `#3aeca2` | black 11.2:1 |
| Lagoon | 180 | `#00dbc1` | `#00cab1` | `#2de9ce` | black 11.1:1 |
| Glacier | 200 | `#00dae3` | `#00c9d1` | `#2de7f0` | black 11.3:1 |
| Sky | 228 | `#26c8ff` | `#00b8ee` | `#67d2ff` | black 10.1:1 |
| Cornflower | 252 | `#66afff` | `#379bff` | `#80bcff` | black 8.6:1 |
| Periwinkle | 274 | `#8598ff` | `#6d7eff` | `#95a7ff` | black 7.4:1 |
| Lavender | 290 | `#a795ff` | `#9578ff` | `#b3a5ff` | black 7.9:1 |

- **Spacing.** The thirteen sit 14–38° apart, closer where Tailwind's hues change fastest
  (reds, yellow-greens) and wider through the blues. R16 fails two accents under 12° apart.
- **Names** are things with that colour, one word each; ids are the lowercase name. Ash is the
  default.
- **Tuning the whole set** is one knob, `ACCENT_STEP`: lower is lighter and softer, higher is
  deeper. Tuning one accent means moving its degree, never its lightness or chroma.
- **A filled button is painted 1px smaller than its box** (`bg-clip-padding` over a clear border): a fill looks larger than an
  outlined button of its size. It needs no edge colour. Other filled marks (badges, ticked
  boxes and radios, the switch track, calendar days, dots) have a transparent border and the fill runs under it. Never a line in the full fill colour (lint bans `border-primary`, `ring-primary`,
  `inset-ring-primary`). `--primary-edge` is
  for any line that carries the accent on its own (the slider thumb rim; `UnifiedDateCalendar` active preset ticks use `text-foreground`).
- One solid accent area per screen: the primary action. Everything else accent-coloured is a small
  mark: a tick, a switch, a dot.
- Accents are the same at every contrast level: a level changes surfaces and text, not the brand.
  `--ring` is neutral `var(--muted-foreground)` and moves with the base and level.
- **They may sit on status hues** (Coral and Papaya by danger, Marigold by warn, Mint by ok,
  Cornflower by info). That is a decision: a red button can read as a state, so use Ash,
  Periwinkle or Lavender where that matters.
- R15 fails a fill under 0.085 chroma, a `--primary-edge` that diverges from `--primary` (or drops under 3:1 on any Dark surface it sits on), or a
  knob under 4.5:1 on the fill or its hover;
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
| `--ok`, `--warn`, `--info`, `--destructive` (solid: invalid borders, and what Dark's washes and edges are mixed from; never a fill) | curve at `STATUS_STEP`; in Light stepped deeper until it clears **3:1** on every card (and Critical stays ≥ 0.08 darker than Warning and > 0.15 apart in OKLab); Dark solids ≥ **3:1** | `550` (`STATUS_STEP.light`) | `350` (`STATUS_STEP.dark`) |
| `--*-fg` (text) | curve chroma at `STATUS_TEXT_STEP` (`650` Light / `250` Dark) at the lightness that reads `STATUS_TEXT` on every card (≥ 4.5:1 on its wash, status-box hovers, and hovered danger wash; also used by 12px `FieldError` copy and 12px prose on quiet surfaces like `DemoStatusChip`) | **5.6:1** | **9:1** |
| `--*-label` (bare KPI/delta/meter/phone-row values without a pill; `--on-card-*-label`, `--on-page-*-label`, `--on-quiet-*-label`) | `STATUS_LABEL` — Light: **4.5:1** AA at `0.24` chroma with shifted clean hues (`danger 22°`, `warn 48°`, `ok 152°`, `info 256°`), solved separately for card/row, page, and quiet blocks (`--on-quiet-*-label`); Dark: **8.2:1** at `1.3×` the text-step chroma | **4.5:1** | **8.2:1** |
| `--*-icon` (a status icon beside a plain word: `StatusText`, filter options, a copy's tick; `--on-card-*-icon`, `--on-page-*-icon`, `--on-quiet-*-icon`) | Light: `STATUS_LABEL.light`'s clean hues & `0.24` chroma at the solid's lightness, deeper where 3:1 asks (solved per card/row, page, and quiet grounds `--on-quiet-*-icon`). Dark: the label. **Copy ticks (`CopyButton` / `CodeBlockCopyButton`) use green `text-ok-icon` ONLY on neutral buttons over neutral surfaces; on colored/status buttons (`default`, `destructive`, `outline-danger`, `ghost-danger`) and inside status frames (`bg-*-bg`) the tick inherits `text-current` (matching button ink — near-black/white on primary, `--danger-fg` on danger buttons and frames) so green never clashes on colored backgrounds.** | **3:1** | the label |
| `--*-bg` (wash) | Light: the curve at `480` (`STATUS_WASH_STEP`), Dark: the solid (`STATUS_STEP`), laid over `--status-ground` until it stands `STATUS_WASH` off the card. Light's is mixed over white card (`--clean-a: 100%`) so a lit row or tinted page cannot dirty a badge; Dark's wash is laid in place | 1.18 | 1.26 |
| `--chart-*` (**the one set for everything filled with a status**: donuts, bars, meters, day cells, chart lines, legend squares and status dots, `TONE_DOT`) | `STATUS_FILL`: one family per mode, set by lightness, chroma and hue: Dark glows (green, amber, a pinkish red, sky), Light is a bright pastel; the four part for colour-blind readers. Always paired with legends, labels or values | on a card: danger ≥ 2.2:1, the others ≥ 1.5:1, so never alone: a word or a figure beside each | ≥ 3:1 (today 4.8 to 10.7) |

- **Curve-derived per mode**: Light and Dark share the same four degrees (`STATUS_HUES`) on the Tailwind curve; Dark sits brighter (`STATUS_TEXT` 9:1, `STATUS_STEP` 350, `STATUS_WASH` 1.26) because coloured text and fills read dimmer on dark at the same ratio.
- **Critical is always darker than Warning**: Critical sits ≥ 0.08 lightness below Warning and > 0.15 apart in OKLab in both modes, so the two part for colour-blind readers too.
- **Danger has one name and no hand-picked strengths.** `--destructive` *is* the danger solid
  (`--danger`), and every other strength is a generated token:

  | Token | Use | Light | Dark |
  |---|---|---|---|
  | `--{status}-pill-line`, `--{status}-pill-line-a` | border of status badges/pills/tiles (`StatusBadge`, `Badge destructive`, `Delta`, `NotificationsBell`, `ActivityFeed`), so that a badge in a box of its own colour is seen | 46% (`STATUS_PILL_LINE.light`) | 10% (`STATUS_PILL_LINE.dark`); its fill is `badgeStep` (`--{status}-pill-a`) |
| `--ok-pill-icon` | the green icon of `ok` on its neutral badge | deeper than `--ok-icon`: ≥ 3:1 on every badge | `--ok-icon` |
| `--{status}-edge` | soft border of status boxes (`Alert`/`ErrorState`), paired with `bg-clip-border` | `oklch(from pigment l c h / 25%)` (`STATUS_EDGE.light`) | `oklch(from pigment l c h / 35%)` (`STATUS_EDGE.dark`) |
  | `--danger-button-edge` | crisp opaque red border for `destructive` / hovered `outline-danger` buttons & error toasts (matching `border-input` weight, paired with `bg-clip-border`) | solved to ≥ 2.5:1 off card (`DANGER_BUTTON_EDGE`) | solved to ≥ 2.65:1 off every Dark & Night card, popover & quiet surface |
  | `--danger-line` | invalid field border | 100% | 100% |
  | `--danger-ring` | focus ring of a destructive button | 20% | 40% |
  | `--danger-bg-hover` | hovered danger wash (destructive button, badge link) | 2.0 × the wash (`DANGER_HOVER.light`) | 1.65 × the wash (`DANGER_HOVER.dark`) |

  ESLint bans an opacity on any status token (`border-destructive/25`, `bg-ok/10`), bare solid status text (`text-ok`/`text-warn`/`text-info`/`text-danger`), and the `*-destructive` utilities. **Never place a `destructive` button inside a `danger-bg` status frame** (`Alert`/`ErrorState`): the frame already carries the danger tone, so actions inside a status frame use `outline`, `ghost`, or `default`.
- **Statuses are only statuses.** Code highlighting has its own tokens (`--syntax-keyword`,
  `--syntax-string`, `--syntax-number`, `--syntax-fn`, search `--search-match*`, in `app/kit.css`), so a keyword
  never reads as info or a number as a warning.
- Today: Light danger `#ed0027` (text `#b9001c`, label `#e20033`, chart `#ff879c`, button edge `#ff7c74`), warn `#da7e00` (text `#884c00`, label `#ba5200`, chart `#ffc663`), ok `#00a95d`
  (text `#006938`, label `#008241`, chart `#7ce799`), info `#0076fc` (text `#0056bd`, label `#006edd`, chart `#afcbff`). Dark danger `#ff5f5b` (text `#fcb6b0`, label `#ffb3ac`, chart `#ff4f73`, button edge `#c54442`), warn
  `#ffa54c` (text `#fcc391`, label `#ffb777`, chart `#ffb008`), ok `#50e890` (text `#8ee6ab`, label `#62dd91`, chart `#69e291`), info `#7ab0ff` (text `#adceff`, label `#a3c8ff`, chart `#33b6ff`).

### Charts: neutral, or a status

**A chart is neutral, or it shows a status.** The accent never draws data: it means "press this", and a chart in
the brand's colour says nothing about the figures. **Data-viz marks (`--chart-1..6`, `--heat-1..4`) are calibrated
for a `--card` surface** (put charts and heatmaps inside a `Card` / `.surface`, not bare on the tinted page);
Cartesian gridlines use surface-aware `--border`.

| Palette | Tokens | How it's made |
|---|---|---|
| **Neutral** (anything without a status: donuts, bars, lines) | `--chart-1..6` | greys of the base, as contrast off the card (`CHART_INK`: 7.5 / 4.5 / 3 / 2.2 / 1.75 / 1.45 in Light, 9.5 / 5.6 / 3.6 / 2.5 / 1.9 / 1.55 in Dark), strongest first |
| **One measure** | `--chart-value` | `--chart-1` |
| **Status** (a series or part that *is* a state) | `--chart-ok/warn/info/danger` | `STATUS_FILL`, see Statuses |
| **Heat** (calendars, density grids) | `--heat-1..4` | four greys of the base (`HEAT_INK`: 1.34 / 1.65 / 2.02 / 2.45 in Light, 1.43 / 1.77 / 2.18 / 2.68 in Dark), even steps from the empty cell up, tinted more, with the page's text on top at 4.5:1 or more |
| **Sign** | `--chart-mark` | the icon on a day cell: one near-black (`CHART_MARK`), 4.5:1 or more on every status in both modes (R17) |
| **Context** | `--chart-cursor`, `--chart-area` | neutral, in `app/kit.css` |

- **One main ink.** Progress bars, bar lists, ranked lists, meters and sparklines draw in `--chart-value`. A hot
  meter turns `--chart-warn`; a sparkline turns ok or danger only where the change is good or bad.
- **A colour in a chart always means a state**, the same one as on the badge beside it.
- **What is filled is bright**, never as deep as a badge's text or a red button *(the owner's pick, 2026-12-25)*. In Dark what is well and
  info have less colour than a warning or an error (R17), so the wrong part still shows first.
- **Light is a bright pastel**: on white that cannot be 3:1. Critical is the darkest, at 2.2:1 or more, the others at 1.5:1 or more, and
  each has a word or a figure beside it. Never let such a fill say something alone.
- **Shades part by strength**: up to five active parts stay unfolded, and past five they fold into the top four plus "Other (n)". Two lines on one chart
  also differ in kind (solid and dashed, line and bars).
- **Always with a legend, label or value**, so a shade is never the only carrier. A mark that is a state and has neither
  word nor figure beside it (a day cell) wears the badge's icon (`ChartMarkIcon`) in `--chart-mark`, and so does its
  key; what is well has none.
- **In Windows high contrast** (`forced-colors`, one block in `app/kit.css`) backgrounds are gone. A mark whose colour is the
  message (a day, a heat cell, a status bar, a legend or theme swatch) keeps it, with a line in the system's text colour round it;
  a bar in the one main ink takes that colour. What is chosen has a `Highlight` outline, today a dashed one.

### How every colour is made

The whole pipeline, in the order the generator runs it. Everything is OKLCH; "off the card" means
WCAG contrast against the card; `fit` lowers chroma until a colour is inside sRGB and never moves
its lightness or hue.

**1. Tint** (`tinted`). A colour asked for `amount` of tint gets chroma `FULL_TINT` (0.018) × amount at `L ≤ 0.65`, smoothly blended (`smoothstep`) across `L ∈ [0.65, 0.92]` into what its hue holds near white (`HOLD`: room at L 0.95 ÷ 0.0328, at most 1), and capped at 95% of sRGB's room at its lightness. No hue, no chroma.

**2. Off the card** (`off`). The colour of a hue and an amount of tint whose contrast against an anchor is a
given ratio, darker in Light, lighter in Dark.

**3. The card** is white in Light, `DARK_CARD` in Dark at 1.15 × the level's tint.

**4. Fills** are a step of `STEPS` off the card, grounds a rung on `LADDER` (`r ** rung`); amount = `TINT` × weight. The ink `--wash` is the way from the card to the hover step, carried on as far as
sRGB goes; each role's share of it (`--row-a`, `--quiet-a`, `--hover-a`, `--selected-a`) is what lands on its
step on the card (`--on-card-*`); on Light's page static labels take 65% (`STILL_ON_PAGE`) and lit white controls go one hover step past the page (`--on-page-*`). Then every fill is laid on `--surface` (`ON_SURFACE`):

| Token | What |
|---|---|
| `--table` | what a full-width table paints: the card in Light, just below it in Dark (`FILLS.dark.table`), under a lit head |
| `--field`, `--field-a`; `--field-hover`, `--field-hover-a` | what one types or picks in (`FIELDS`) wears these under the names `--control` and `--control-hover`: nothing at rest on a card, a table and a popup, lit the quiet step (Light: the clear one, or a field in a lit row had its colour); on the page a fill of its own, darker than a button's (`PAGE_FIELD`), in Light the button's white |
| `--background`, `--card`, `--popover`, `--tooltip` | page (`LADDER` rung `2.2` Light / `-1.735` Dark balanced); card (`0`); the card in Light, rung `0.35` above it in Dark (its line and shadow set it off); `--foreground` in Light, rung `2.5` above the card in Dark |
| `--surface`, `--within`, `--within-2`, `--within-quiet-hover`, `--seg-within`, `--seg-track-bg` | what things here stand on (in a control: see-through); a fill that holds things itself, handed to them (depth 1 & 2); the page-vs-card `--quiet-control-hover-a` passed into quiet blocks; the tab/segmented surface handed to trigger children (`--seg-track-bg` captures the parent track fill before `ON_SURFACE` re-lays `--segment-track` on children) |
| `--state-hover`, `--state-selected` | `--wash` at `--hover-a`; `--press-ink` at `--selected-a` |
| `--control` (rest), `--control-hover`, `--control-on` | Laid in `ON_SURFACE` (`--wash` at `--control-a` over `--control-ground`: Light `0%` over `--card`; Dark `CONTROL_REST` 12% over transparent, so Dark status boxes tint controls in status ink). Lit: `--press-ink` at `--control-hover-a` over `--control-ground` (stepping past card-laid & page-laid quiet blocks via `--quiet-control-hover-a` / `--within-quiet-hover`, and `.bg-label` via `--on-label-control-hover-a`). On: `--press-ink` at `--control-selected-a`, see-through |
| `--accent` (menu highlight), `--table-hover`, `--press` (`--press-a`) | the surface with `--hover-a`; with `--row-a`; the lit row (`--table-hover`) with `--press-a`: one step more, so it lands on the clear one |
| `--pill-bg`, `--pill-bg-a` (`bg-pill`); `--pill-line`, `--pill-line-a` (`border-pill-line`); `--pill-ink`; `--pill-ground` | `--pill-ink` (the text colour) at the share that lands on `badgeStep`, see-through, and its line at `PILL_LINE` (6%). In a status box the ink is the status's, the share `--{status}-box-pill-a`: the clear step. `--pill-ground` is what a *status* badge lies on: `--card` in Light, nothing in Dark |
| `--warn-pill`, `--info-pill`, `--danger-pill`; `--warn-pill-a`, `--info-pill-a`, `--danger-pill-a` | `--{status}-ink` over `--pill-ground`: Light the wash, Dark `badgeStep`. `StatusBadge`, `Badge destructive`, `Delta` and the icon tiles. `--{status}-bg`, solid, is for boxes that hold things |
| `--muted` (also `bg-subtle`), `--secondary`; `--secondary-hover` | the surface with `--quiet-a`; and `--again-a` more |
| `--skeleton`, `--code-highlight`; `--heat-empty` | `--quiet-a`, see-through; `--heat-empty` anchors `--quiet-a` over `--card` so empty heat cells stay calibrated to the card |
| `--segment-track`, `--rail-a`; `--label`, `--label-ink`, `--label-a`; `--label-hover` | a button's share in Dark, in Light the clear step on a card and the quiet one on the page; `--label-ink` at `--label-a`, the clear step (active Dark/Night tab triggers recess `--label` and `--table-hover` to `--seg-track-bg`, R1); and `--again-a` more |
| `--segment-pill` (the chosen tab), `--segment-a` | `--press-ink` at `--segment-a` (`CHOSEN`: 13% Light, 22% Dark) on the rail |
| `--control-readonly`, `--readonly-a` | the surface with the full quiet share (`w.quiet`) in every mode |
| `--overlay-band`, `--overlay-band-ink`, `--overlay-band-a` | Light: `--on-card-wash` at the quiet share (`w.quiet`); Dark: `--background` at `34%` over `--surface` (recessed band ~1.06–1.08:1 off `--popover`) |
| `--chip` | Laid in `ON_SURFACE` alongside `--control`: `--card` in Light; surface-relative `--wash` at `--control-a` in Dark & Night (status-aware inside status boxes) |

**5. Texts and outlines** are `CONTRAST` off the card, tint × `WEIGHT` (ink 0.35; outlines 1.6).

| Token | What |
|---|---|
| `--foreground`, `--muted-foreground`, `--placeholder` | text, muted, placeholder; `--*-foreground` repeat the text |
| `--border` (also `border-shell-line`, `border-kbd-line`), `--surface-line` | the line ink (`--line-ink`) at `--line-a`, see-through; laid on the card |
| `--divider` | the quiet hairline inside a card and between loading rows: `--line-ink` at `--divider-a` (`DIVIDER`, 66% of `--line-a`), see-through. A table head keeps the full `--border` under it |
| `--row-divider` | the same hairline between rows that light up (tables, lists, trees), laid solid on `--surface`: the lines above and below a lit row look the same, and as they did at rest |
| `--inner-line` | the line across something that lights up as a whole (`LinkCard`): `--line-ink` at `--inner-line-a` (`INNER_LINE`, 85% of `--line-a`), see-through, so it rises with the fill and is as clear lit as at rest |
| `--input`, `--surface-input` | control (`--surface-input` stores the neutral control outline so neutral containers inside status boxes reset `--input` cleanly) |
| `--control-set-line`, `--box-line`, `--box-line-hover` | see "Outlines" |
| `--track` (empty part of meters, bars, sliders, rings) | `--track-a` of `--wash`, see-through: the clear step (`FILLS.*.empty`) |
| `--switch-track`, `--switch-track-hover` | Light: 2.6 / 2.35 / 2.1 and 3.1 / 2.8 / 2.5 off the card; Dark: 2.25 / 2 / 1.82 and 2.75 / 2.5 / 2.25 (`OUTLINE.off`, `OUTLINE.offHover`) |
| `--shadow-ink` | L 0.3 at 2.5 × the tint: the colour of popup and toast shadows |

**6. Status washes** (`--*-bg`) are laid the same way: `--{status}-ink` at `--{status}-a` over `--status-ground`. In Dark that
is the surface. Inside a status box, interactive highlights and neutral pills use calibrated per-role shares (`STATUS_BOX_STEPS`: `--{status}-box-hover-a`, `--{status}-box-ctrl-hover-a`, `--{status}-lit-a`, `--{status}-on-a`) so controls clear ≥ 4.5:1 AA and Dark hover stays calm, and `--{status}-box-input` keeps nested `outline` buttons crisp (≥ 2.05:1 in Dark). In Light the ground of a status is white wherever it stands (`--clean-a`): over a tinted page red turns brown.

**The sidebar**, always in the base's hue:

| Token | Light | Dark |
|---|---|---|
| `--sidebar` | `NIGHT.l` at `NIGHT.tint` (`0.25 / 0.72 / 0.92`, chroma ≤ 0.032; handed down via `--night-*`) | `LADDER` rung `-0.83` (between page and card) |
| `--sidebar-foreground`, `--sidebar-muted` | `s.night.text`, `s.night.muted` (level-scaled, base-tinted) | text, muted |
| `--sidebar-accent` (hovered and current) | the clear step off the night sidebar (`s.night.hover`) | the clear step off the sidebar |
| `--sidebar-action-hover` (`SidebarMenuAction` hover) | one quiet step above `--sidebar-accent` (chroma ≤ 0.045) | one quiet step above `--sidebar-accent` |
| `--sidebar-accent-foreground` | `s.night.text` (base-tinted, never pure `#ffffff`) | text |
| `--sidebar-border`, `--sidebar-ring` | the night's own line; `--ring-night` (Dark's ring; Ash: `--sidebar-muted`) | `--border`, `--ring` |
| `--sidebar-edge` (its line to the page) | none | `--border` |
| `--sidebar-float-edge` (floating sidebar & mobile Sheet) | `--shadow-ink` at 34% / 28% / 22% by level (Crisp → Soft) | `--popup-line` |

**7. Fixed neutral fills** (`app/kit.css`; Dark values also apply inside Light's night sidebar):

| Token | Light | Dark (and Light night sidebar) |
|---|---|---|
| `--kbd`, `--kbd-hover`, `--kbd-inverse` | the card; 6% `--foreground` in `--card`; card 20% | text 9%; text 16% (see-through); text 12% |
| `--scrollbar`, `--handle` (hover; handle active) | text 20% (35%; 50%) | same |
| `--switch-thumb`, `--avatar-blend` | `--card`; `darken` | `--foreground`; `lighten` |
| `--code-selection` | wash at `--hover-a`, the clear step | same |
| `--shell-bar`, `--table-head` | the page; the lit row (`--table-hover`) | same |
| `--card-edge` | `--border` | none (`--border` when nested inside a card, overlay, quiet block, sidebar, or Light's night sidebar) |
| `--segment-fg` (text on the chosen part of a switch) | `--foreground` | 10% `--foreground` / 90% white: that part is the brightest fill text lies on, and so it keeps 6.5:1 everywhere (R1) |
| `--label-fg` (flat-label ink exception) | 76% `--foreground` / 24% `--muted-foreground` | 90% `--foreground` / 10% `--muted-foreground` (R1-checked ≥ 7:1 AAA on page/card/quiet/sidebar, ≥ 6.5:1 on elevated Soft popovers) |
| `--disabled-opacity` | `0.6` | `0.45` |
| `--tooltip-fg`, `--tooltip-edge`, `--floating-bar` | `--card`; card 22% (composited via `bg-clip-border` over dark `--tooltip`); popover 95% (`--tooltip` is generated) | `--foreground`; solved off Dark `--tooltip` in `app/themes.css`; popover 95% (`--tooltip` is generated at rung `2.5`) |
| `--popup-line`, `--swatch-edge`, `--kbd-line-inverse`, `--kbd-shadow` | solved off `--popover` in `app/themes.css` (see "Outlines"); `0 1px 0 var(--border)` | solved off `--popover` in `app/themes.css` (see "Outlines"); `0 1px 0 oklch(0 0 0 / 0.35)` |
| `--backdrop`, `--nested-modal-brightness` | the shadow ink (the base's) 27%; nested modal `0.92` | black 64% / 58% / 52% by level (Crisp → Soft; scoped to `.dark`); nested modal `0.82` |
| `--tooltip-shadow` | `--shadow-ink` at 10%, one small layer | black 24% |
| `--popup-shadow`, `--toast-shadow`, `--toast-shadow-behind` | `--shadow-ink` at 12%+14%+9% (three layers, near to wide); 10%+14%; 8% | black 48%+55%+36%; 42%+52%; 35% (also applies to Light night-sidebar portaled popups) |
| `--surface-shadow`, `--control-shadow` | none (flat) | none |

**8. Accents** (`accentTokens`), from the fill, the accent curve at the degree:

| Token | How |
|---|---|
| `--primary`, `--accent-mark` | curve at `ACCENT_STEP` (370), both modes |
| `--primary-hover`, `--primary-hover-night` | curve 65 steps darker (Light) / the fill 0.04 L lighter in its own hue (Dark, also emitted as `--primary-hover-night` for Light's night sidebar), or the fill moved 0.04 L away from its text where the text would drop under 4.5:1 |
| `--primary-foreground` | L 0.99 where it clears 4.5:1 on the fill, else L 0.15 |
| `--ring` | neutral `var(--muted-foreground)` across every accent (`--ring-night`: `var(--sidebar-muted)` in Light's night sidebar); clears 3:1 on every surface and highlight |
| `--primary-edge` | `--primary` directly in both modes (vivid; 3:1 checked against every Dark surface in R15) |
| `--primary-knob` | `--primary-foreground` (matches the accent's button ink, ≥ 4.5:1 on the fill and its hover) |
| `--sidebar-primary`, `--sidebar-ring` | `--primary`, `--ring` |

**Ash** has no hue of its own: `--primary-edge` = the text colour, text and knob = the card, ring = muted text. In Light the
fill is the text colour, hover 86% of it mixed into the card. In Dark, and in Light's night sidebar, the fill is the text
colour at lightness 0.875 (`ASH_FILL`), hover 0.93, at every level: a step
softer than the text, with room to get brighter under the pointer. So Ash follows the base, and in Light the level; every other accent
ignores both (only `--ring`, which is neutral `var(--muted-foreground)` everywhere, moves with base and level).

**9. Statuses** depend only on the mode; chart greys and heat on mode, level (tint) and base: see their sections above.
`--chart-cursor` is 22% of the text; `--chart-area` (the fill under a line) is 10% in Light and 8% in Dark.

**10. Code colours** (`app/kit.css`) are hand-set per mode, the same in every theme: Light uses `--syntax-keyword`
(hue 258), `--syntax-string` (154), `--syntax-number` (62), `--syntax-fn` (295); Dark shifts them off status hues
(245 / 168 / 84 / 312). Search matches `--search-match`, `--search-match-edge`, `--search-match-active` keep every
syntax token and `--muted-foreground` ≥ 4.5:1 in both editable and read-only blocks.

**What depends on what:**

| Colour | Mode | Level | Base | Accent |
|---|---|---|---|---|
| surfaces, outlines, texts, highlights, sidebar, ring | ✓ | ✓ | ✓ | |
| accent fill, text, edge, knob, mark | | | | ✓ |
| accent hover | ✓ | | | ✓ |
| statuses, code colours | ✓ | | | |
| chart greys, heat | ✓ | ✓ *(tint)* | ✓ | |

**Worked example**: Dusk, Balanced, Periwinkle.

| | Light | Dark |
|---|---|---|
| page / sidebar / card | `#eef0f8` / `#1c1e24` / `#ffffff` | `#0b0c11` / `#15161c` / `#1d1e24` |
| muted / border / control outline | `#f3f4f8` / `#d6d8e1` / `#aaacb7` | `#292b32` / `#363740` / `#53555f` |
| set outline / unticked box | `#9497a1` / `#8b8d98` | `#646670` / `#6c6e78` |
| text / muted text / placeholder | `#2b2c2e` / `#58585a` / `#757577` | `#ecedee` / `#b5b5b7` / `#8f9092` |
| on a card: row / hover / selected | `#f6f7fa` / `#e3e5ee` / `#d5d8e5` | `#25272d` / `#35373f` / `#3f414b` |
| on the page: hover / label / pressed | `#d5d9e8` / `#dfe1eb` / `#c9cde0` | `#27282f` / `#272830` / `#32343c` |
| the cards' ink | `#525d95` | `#b5b9cf` |
| sidebar item / action hover | `#343641` / `#3f414d` | `#30323a` / `#3b3d45` |
| button / hover / text | `#8598ff` / `#6d7eff` / near-black | `#8598ff` / `#95a7ff` / near-black |
| ring / edge / knob | `#58585a` / `#8598ff` / `#090b14` | `#b5b5b7` / `#8598ff` / `#090b14` |

---

## 2. Strict rules (never broken)

These are checked by `scripts/palette/rules.mjs` for every mode × level × base × accent, and
for 24 trial hues no base or accent uses, and by `tests/theme-colours.test.ts`. A failure names the rule id.

| Id | Rule | Why |
|---|---|---|
| **R1** | Body text ≥ **7:1** and secondary (muted) text ≥ **4.5:1** on every fill, highlights included (`--tooltip` ≥ **7:1**), plus primary-vs-muted hierarchy **`fg/mut` ≥ 1.55:1** on cards. What is on (the strong step) wears full text. Documented tight-surface relaxations in `rules.mjs`: `--label-hover` ≥ **6:1**, the strong step ≥ **6.5:1** (`primaryOnly` on `--segment-pill` and `--label-hover`), and `--label-fg` ≥ **7:1** on page/card/quiet/sidebar and ≥ **6.5:1** on elevated Soft popovers across `--label` and `--table-hover`; the text of a badge (`--foreground` on `--pill-bg`) ≥ **7:1**, in a status box ≥ **5.8:1** (≥ **4.5:1** where that lies on a quiet block), in a control ≥ **4.5:1**. Inside status boxes, interactive controls clear ≥ **4.5:1** AA. | WCAG AAA body, AA secondary, and clear primary-vs-muted separation. Tables and menus put text on hover fills; that is where palettes usually fail. |
| **R2** | Body text on a card or page ≤ **17:1**. | Glare. Pure white on pure black looks sharp at first, but after an hour text bleeds. |
| **R3** | Placeholder ≥ 2.8:1 on page and card; control outlines ≥ 1.45:1 on card/page/popover/quiet and against resting Dark/Night `--control` on a card and a popover; `--popup-line` > `--border` on popover and ≥ 1.8:1 on popover (plus Dark/Night `--tooltip-edge` ≥ 1.8:1 on `--tooltip`); Light unchecked switch track ≥ 2.05:1 on card; unticked box ≥ 2.3:1 on card/popover/quiet/row; a set control's outline stronger than an unset one's (≥ 1.05). | Empty fields, popups, and boxes must be findable without reading them. |
| **R4** | Separators (`--border`) between **1.2:1 and 1.75:1** on every surface (including Light's night active sidebar item). | Below that, borders vanish; above it, the page turns into a grid of boxes. Structure should be felt, not seen. |
| **R5** | Surfaces part by **lightness**: page ≥ 1.09 off the card, a hovered row never blends into the page, a menu's highlight ≥ 1.06 off the menu. | Lightness steps look like depth. |
| **R6** | Text is tinted ink, chroma ≤ 0.04; without a base hue nothing has a tint. | Above that, text reads as coloured. |
| **R7** | Accent ink ≥ **4.5:1** on the fill and on its hover; focus ring ≥ **3:1** on every surface and every highlight on it, in every mode. | The button label is text. The ring is a WCAG 1.4.11 indicator. |
| **R8** | *(Relaxed by decision.)* Accents may sit on status hues. | The accent curve covers red, orange, green and blue too. Use Ash, Periwinkle or Lavender where a button must not read as a state. |
| **R9** | Every colour inside **sRGB**. The generator lowers chroma to fit and never moves hue or lightness. | Out-of-gamut OKLCH is clipped per channel by the browser, and the hue shifts. |
| **R10** | Charts are neutral: `--chart-1..6` are greys of the base (chroma ≤ 0.03), the same for every accent; the first two ≥ 3:1 on a card, the first four clearly apart, all ≥ 0.08 from every status line; text ≥ 4.5:1 on every heat step; `--heat-empty` is anchored to `--card` (≥ 1.06 off card, ≥ 1.18 off `--heat-1`, never inverts past `--heat-1`), and `heat-(i)->heat-(i+1)` chroma jump stays ≤ 1.32×. | A colour in a chart must mean a state. |
| **R11** | Crisp → balanced → soft, text, muted text, placeholder, control outline and separator each lose at least 6% contrast, in every mode, for any hue (Dark's text 3%: crisp is at the glare limit, R2); Dark `popover`, `tooltip`, `popupLine`, and `tooltipEdge` descend monotonically without inverting and Dark `border` lightness steps ≥ 0.008 Balanced → Soft; the tint of the page and the lines rises. | A level that barely changes contrast or collapses between Balanced and Soft is not worth choosing. |
| **R12** | **Colour agnostic**: every role (including `popover`, `popupLine`, and Dark `tooltip`, `tooltipEdge`) stands as far off the card for any hue as with none, within 2%. | The offsets are the design. A hue that needs its own number means an offset is wrong. |
| **R13** | Selected stronger than hover (R24); a see-through highlight on the card lands on its opaque step (within 0.02). | A ghost button and a menu item under the pointer must match. |
| **R14** | Every base × accent pair has a rating (recommended / ok / avoid); Graphite and Ash pair with everything; every base has ≥ 2 recommended accents besides Ash; every accent is recommended on ≥ 1 tinted base. | A tint and an accent can fight. The table says which pairs to steer away from instead of pretending all 112 (8 × 14) are rated. |
| **R15** | Every accent button fill but Ash is ≥ 0.085 chroma, the word on it is ≥ 4.5:1 on the fill and its hover (Ash included, on every base and level and in the night sidebar), `--primary-edge` matches `--primary` directly (and stands ≥ 3:1 off every Dark surface it sits on), and `--primary-knob` matches `--primary-foreground` (≥ 4.5:1 off the fill and its hover). | An accent is the brand colour: never greyish, vivid on lines, and high-contrast on thumbs/dots. |
| **R16** | An accent is its degree on the accent curve: the fill is the curve at `ACCENT_STEP` for that degree; the text is near-white exactly where white clears 4.5:1; the hover is the curve's next step wherever the text still clears 4.5:1 on it; no two accents are under 12° apart. | One curve keeps every accent in one family; the degree is the only thing an accent chooses. |
| **R17** | Statuses are generated per mode: text ≥ `STATUS_TEXT` (5.6 Light / 9 Dark) on every card and ≥ 4.5:1 on its own wash (and on `--danger-bg-hover`); `--*-label` clears `STATUS_LABEL` (4.5 Light / 8.2 Dark) across card/row, page, and quiet grounds and `--*-icon` clears ≥ 3:1 across card/row, page, and quiet grounds, `--ok-pill-icon` on `--pill-bg` wherever a badge can stand; the wash stands `STATUS_WASH` (1.18 Light / 1.26 Dark) off the card and `--*-edge` uses relative `oklch(from pigment l c h / 25%|35%)`; `--danger-button-edge` clears `DANGER_BUTTON_EDGE` (2.5 Light / 2.65 Dark) off grounds; Dark solids and Light `--danger` solid ≥ 3:1 on every card and page (other Light dots ≥ 2:1); Dark `--chart-*` ≥ 3:1 and Light `--chart-*` ≥ 1.38:1 + OKLab ≥ 0.14 off cards and hovered rows, on a card ≥ 1.5:1 and `--chart-danger` ≥ 2.2:1; Critical ≥ 0.08 darker than Warning and > 0.15 apart; the four status lines distinct; in a Dark chart healthy and info have ≥ 0.01 less chroma than Warning and Critical, and are ≥ 0.065 from both as red-blind and green-blind readers see them (`blindDistance`). | A status must read clearly, look consistent across Light and Dark, and never be mistaken for another. |
| **R18** | Every highlight wears the base's hue, in every mode; without a base hue it is plain grey. | Another hue reads as another palette. Accent highlights fought most bases. |
| **R19** | The grounds keep their order. **Light**: `page` off `row` (≥ 1.025), `hover` off `page` (≥ 1.035). **Dark**: `card` off `page` (≥ 1.10), `popover` off `card` (≥ 1.025: its line and shadow do the rest). | A highlight never blends into the page, nor a popup into its card. |
| **R20** | A sidebar's own text ≥ 7:1 on it, the active item's text ≥ 7:1 on the lit item and the action hover (resting text ≥ 4.5:1 there, it only crosses them while colours change), muted text ≥ 4.5:1 on both, all in the base's hue; the item ≥ 1.12 off the sidebar; its focus ring, the open page's bar and icon and the pointer's bar ≥ 3:1; every actual Night CSS `color-mix` fill stays ≤ 0.045 chroma. | The night sidebar cannot use the page's text colours or oversaturate on big surfaces. |
| **R21** | **Every fill stands off everything it can sit on**: page, card, popover, quiet block (both card-laid and page-laid), Dark sidebar, and Light's night sidebar (including night popover & quiet). Hover ≥ 1.14, selected / `--control-on` ≥ 1.19, `--segment-pill` ≥ 1.125 off `--segment-track`, `--label-hover` ≥ 1.10 off `--label`, `--secondary-hover` ≥ 1.11 off `--secondary`, `--press` ≥ 1.11 off `--table-hover`, `--danger-bg-hover` ≥ 1.14 off `--danger-bg`, labels/meters' empty parts ≥ 1.10, a lit row (`--table-hover`) ≥ 1.055, `--pill-bg` ≥ 1.16 off every surface, ≥ 1.15 off a field it is held in (at rest, lit), ≥ 1.20 off a status box (its word ≥ 5.8:1 there); a status badge no weaker than a neutral one, quiet blocks / `--control-readonly` / skeleton / heat-empty ≥ 1.06, `--overlay-band` ≥ 1.055 (Light everywhere, Dark/Night on popover); card-laid `--label` ≥ 1.11, `--border` ≥ 1.20, `--inner-line` as clear on a lit card as at rest (± 0.02) and stronger than `--divider`, and status badges (`--{status}-pill`) OKLab ≥ 0.025 Light / 0.036 Dark off `--table-hover`; **on a lit row, in a table or a popover, a badge stands off by the step it has at rest (± 0.085, a coloured one ± 0.14; Light's status badges stay on their white), text ≥ 4.5 and the green icon ≥ 3**; a status wash parts by colour (OKLab ≥ 0.016 Light / 0.022 Dark); a label shows in a lit control (≥ 1.12). | A fill measured only on the card vanishes elsewhere. |
| **R22** | `app/kit.css` sets no fill, surface or ink that the generator lays (`ON_SURFACE`), reads none at a theme root (including attribute-qualified roots), never combines `[data-sidebar-surface]` with `.light`/`.dark` on the same element, and neither CSS nor components/libs/hooks reference `:root`-resolved `var(--color-*)` tokens. | A hand-mixed copy, or one finished at the root, is laid for the page and worn everywhere. |
| **R23** | A control at rest, lit, pressed and disabled are ≥ 1.035 apart on every surface (including inside status boxes; white and no fill on a white card excepted: `--disabled-opacity` tells them), and a lit control in a status box ≥ 1.1 off the box. | Disabled controls never read as lit or resting. |
| **R24** | **Every fill is one of three steps** (`STEPS`; only a badge stands halfway between two, `badgeStep`), and each stands ≥ **1.08** (Light) / **1.15** (Dark) off the one before it, the first off the card. | Steps closer than that look like one, and then outlines have to tell things apart. |

Also tested (`tests/theme-colours.test.ts`): status colours are generated once per mode and never
hand-set in `app/kit.css`; no accent block sets a status colour; Warning sits a clear lightness step
from Critical.

### Structural rules (not numeric, still strict)

1. **Semantic tokens only.** Components use `bg-card`, `text-muted-foreground`, `bg-primary`, never
   raw palette classes or hex. A new need gets a new semantic token.
2. **One accent per screen.** The accent marks the primary action and the selected/checked state
   (focus rings stay neutral `--ring`), never what you point at and never data. Nothing decorative is accent-coloured: no tinted headings, icons or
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
| `CONTRAST` | falling by level (R11) | How sharp texts and outlines are. |
| `STEPS` | R24, R1 | The three fills, by mode and level: the whole set at once. |
| `LADDER`, `FILLS` | keep R19's order | Where the grounds stand, and which of the three steps each role takes. |
| `FULL_TINT`, `HOLD` | 0.014–0.022 | All of the bases' tint at once; which hues take less. |
| `WEIGHT`, `OUTLINE` | outlines 1.4–2.6 | How much of the base outlines, text and shadows carry; the fixed outlines. |
| `DARK_CARD`, `NIGHT` | L 0.2–0.28; 0.18–0.27 | How deep Dark and Light's night sidebar are. |
| `ON_SURFACE`, `SURFACES`, `FILL_SURFACES`, `CONTROLS`, `FIELDS` | R21, R23 | Which role a fill takes, and what counts as a surface. |
| `STILL_ON_PAGE` | R19, R21 | How strong labels are on Light's page. |
| `CONTROL_REST` | 0.11–0.13 | A Dark button's resting fill, as a share of `--wash`: between quiet and clear. |
| `DIVIDER` | 0.5–1 | How quiet hairlines inside cards and tables are beside a separator. |
| A base's `hue` | any | Its character. The only per-base knob. |
| An accent's degree | 0–359, ≥ 12° from every other accent | Identity. The only per-accent knob. |
| `ACCENT_STEP` | 300–500 | The whole set at once: lower is lighter and softer, higher deeper. |
| `ACCENT_HOVER_STEP` | 40–100 | How far an accent's hover moves along the curve in Light. |
| `ACCENT_DARK_LIFT` | 0.02–0.05 | How much lighter an accent's hover is in Dark. More is paler. |
| `PAIRING_ANGLES` | recommended 45–60°; avoid inside 90–135° | Which accents the switcher recommends or warns about for a base. Note: several built-in base×accent pairs sit within 1–2° of the `55°`/`95°`/`130°` thresholds, so verify ratings when adjusting hues. |
| `CHART_INK`, `HEAT_INK` | R10 | How strong each chart grey and heat step is. |
| `STATUS_HUES`, `STATUS_STEP`, `STATUS_WASH_STEP`, `STATUS_FILL`, `STATUS_TEXT`, `STATUS_TEXT_STEP`, `STATUS_LABEL`, `STATUS_WASH`, `DANGER_BUTTON_EDGE`, `DANGER_HOVER`, `STATUS_BOX_STEPS` | per mode | Curve-derived status solids; the fills of charts and dots (`STATUS_FILL`); washes, texts, labels/icons, destructive button edges, danger hover, and status-box control steps. |

**What you do not choose by hand:** accent fills (the curve at the degree), rings,
edges, knobs and highlight strengths (solved against the rules), or anything for one hue. If one base looks
wrong, change its degree or an offset for all of them. If an accent looks wrong, the fix is its degree, or the
whole set's `ACCENT_STEP`, never a hard-coded colour or a nudged lightness.

---

## 4. Any hue

The engine takes any degree, not just the spec's:

```js
import { scheme } from "./scripts/palette/engine.mjs"
scheme("light", "balanced", 12) // mode, level, hue (null: none)
```

That is how R12 tests it, and how to try a new base in `/studio` before adding it.

---

## 5. Long-session comfort (the reasoning behind the rules)

- **Contrast has a ceiling as well as a floor.** Readability rises up to about 12–15:1. Beyond that,
  dark mode gets glare and halation. Hence R2 and the balanced default.
- **Darkness is not crispness.** Sharpness comes from bright text, bright secondary text and clear surface steps. A darker background adds only glare (§1).
- **Dark pages stay above black** (Crisp, the deepest, is `#070707`). Pure black makes every lighter
  element glow and smears on OLED when scrolling.
- **Desaturate as the area grows.** A colour's saturation should shrink with its area: big surfaces
  ≤ 0.045 chroma, buttons ~0.15–0.2, small marks can go higher. Large saturated areas fatigue the
  eye and tint everything around them.
- **Saturated colours on dark backgrounds get lighter, not more saturated.** In Dark, rings
  and statuses move up in lightness and hold less chroma, so they don't vibrate.
- **Two text greys (plus one R1-audited label ink).** Prose and UI copy use `foreground` and `muted-foreground` only, never an opacity of them; `placeholder` is for hints, line numbers and empty marks, not text. The one documented exception is `text-label-fg` (`--label-fg`, 76% Light / 90% Dark & Night), scoped exclusively to `bg-label` (`Button variant="label"`, an avatar's letters) and verified by R1 (≥ 7:1 AAA on page/card/quiet/sidebar, ≥ 6.5:1 on elevated Soft popovers).
- **Separation by lightness, not lines.** Each extra border is something to read. Prefer a surface
  step (R5) to a border; keep borders quiet (R4).
- **Text: weight over colour.** For hierarchy use size and weight (`docs/DESIGN_GUIDELINES.md`) and
  two prose text colours only (`foreground` and `muted-foreground`), plus `text-label-fg` strictly on `bg-label` and `text-segment-fg` strictly on `bg-segment-pill`. Never add another grey for text. Placeholder is not text.
- **Fonts on dark.** Under grayscale antialiasing, light text on dark renders thinner than the same
  text in Light, so Dark draws every weight a notch heavier (§1). Never use 300 or thinner for UI text.

---

## 6. Never

- Edit `app/themes.css` or `lib/palette.generated.ts` by hand.
- Set a colour in a component (hex, `oklch()`, Tailwind palette classes like `bg-blue-500`).
- Use the accent for decoration, or a status colour for emphasis.
- Add an undocumented text grey (an opacity of `foreground`/`muted-foreground` counts; `text-label-fg` is strictly for `bg-label`), an outline strength outside "Outlines", or text
  on a fill that has no R1 check.
- Use a pure `#000` background.
- Tune a number for one hue, or name a hue in the engine.
- Give a selected row a fill, or a hovered sidebar item its own shade.
- Add a fourth fill, or a fill or a line of its own for one component: a role takes one of the three steps (a badge is the one exception, and stays the only one).
- Put a badge, a card or a tinted block into a field, a button or a ticked option.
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
