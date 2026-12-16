# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- **Generated palette.** Every colour in `app/themes.css` and `lib/palette.generated.ts` is
  generated from `scripts/palette/spec.mjs` by `npm run palette`, which refuses to write a palette
  that breaks a rule (R1–R23, `npm run palette:check`, `docs/COLOR.md`). New axis
  `data-contrast` (`crisp`, `balanced` default, `soft`; cookie `ashy_contrast`). Old cookie values
  for removed accents and bases fall back to the defaults.
- **Accents are degrees on one curve.** Ash plus thirteen named hues (Flamingo 0, Coral 20,
  Papaya 34, Marigold 72, Citron 108, Kiwi 122, Mint 160, Lagoon 180, Glacier 200, Sky 228,
  Cornflower 252, Periwinkle 274, Lavender 290; Ash is the default), each one degree on Tailwind v4's hues at
  `ACCENT_STEP` 370 (`scripts/palette/tailwind.mjs`, MIT). The fill is the same in both modes;
  hover is 50 along the curve (darker in Light, lighter in Dark); text is near-black (white only
  where it clears 4.5:1). Ring, line markers (`--primary-edge`) and knobs (`--primary-knob`,
  switch thumb and radio dot) are solved against Ashy's surfaces. Filled accent controls have no
  outline of their own; ESLint bans `border-primary`, `ring-primary` and `inset-ring-primary`.
  Selected and hover states stay neutral: checked rows wear their checkbox, checked choice cards
  wear `border-primary-edge`, and pressed toggles / calendar ranges use the single neutral step.
- **Eight bases.** Graphite (default, no hue) plus Clay 56, Sand 82, Moss 139, Mist 185, Steel 228,
  Dusk 277 and Heather 326, spaced by how different their pages look. A base is only a hue.
- **One colour engine for any hue** (`scripts/palette/engine.mjs`). Every surface, text, outline and highlight
  is an offset from the card, a contrast and a share of the tint, the same for every hue; nothing is tuned
  for one colour. The rules run on every base and accent and on 24 degrees nobody picked (R12).
- **Three modes: Light, Dual, Dark.** Dual (default) is a coloured page beside a night sidebar in the base's deep
  colour; Light has a white one. "Device" is gone from the switcher, the toggle and the palette: a
  first visit follows a device set to dark, and otherwise starts in Dual. The mode is `data-mode` plus the
  `.light` / `.dark` class, kept in the `ashy_mode` cookie and painted by the server. `useColorTheme()`
  now has `mode`, `setMode`, `modes`, `scheme` and `toggleDark`, and `next-themes` is removed: replace
  `useTheme()` (`resolvedTheme` is `scheme`). A mode chosen before this version is asked for again once.
- **Contrast levels run crisp, balanced, soft**: contrast falls and tint rises, and text, muted text and outlines
  really change (text on a card 16.5 / 13.5 / 11). Balanced is the default; Crisp is
  close to neutral.
- **Every part follows what it stands on.** A fill is laid wherever its inks are handed down, also inside
  controls, read-only blocks and status boxes; a part laid over a field wears `on-control` (`ClearButton` does).
  Meter tracks, skeletons, empty heat cells and lines are laid on their surface too.
- **A control has four looks** (R23): white at rest, lit, pressed (outline `Button` with `aria-pressed` included),
  and no fill when disabled, filled buttons included. They share one disabled look.
- **An outline is for what does something when clicked.** Folded tags ("+3 more") look like the tags beside them.
- **Popups:** the head is the popup's own colour, the foot and side rail `bg-overlay-band` (quiet in Light, only a
  line in Dark). The backdrop takes the base's colour in Light and Dual.
- **Highlights.** A hovered menu item, button or sidebar item stands clearly off what it sits on; a hovered
  table row stays paler. Highlights always take the base's colour, never the accent's. Selected rows and checked choice cards wear
  no fill.
- **Outlines, text and popup shadows carry the base's tint**, so nothing grey sits on a tinted page. A set
  filter's fill no longer changes in Dark. Tag and chip outlines follow the
  control outline, so they change with the level. The sidebar is always the base's colour.
- **The numbered neutral steps (`--n-1`..`--n-12`) are gone.** Use the semantic tokens; fills are generated
  (next entry).
- **A fill is laid on what it sits on.** Every state fill, label, quiet block, separator and status wash is its surface
  with a share of one ink, so it shows on the page, a popover or a red box as on a card. Containers hand `--surface` down
  (`SURFACES` and `ON_SURFACE` in `spec.mjs`; a new opaque container needs a line there). `app/kit.css` may not set
  these tokens (R22), and R21 checks every fill on every surface. Removed: `--control-set`, `--control-set-hover`,
  `--sidebar-hover`, `--sidebar-selected` (the `bg-control-set*` classes stay). Fixes open filters fading into the page,
  hovered notifications and the bulk chip doing nothing in Dark, disabled buttons with no shape in Dark, tags vanishing in
  a lit field, and grey hovers on red.
- **Dual is the colourful mode.** Its page is the deepest surface and carries most of the base's colour; white cards
  stand out on it, and what is lit on the page goes toward white instead of away from it. Light keeps a pale page.
- **Status icons beside a plain word** (`text-ok-icon` and siblings: filter options, `StatusText`, the copied tick) are
  brighter than status words in Light and Dual: an icon is seen, not read. The word beside one is never
  coloured: `StatusText` loses its `figure` prop.
- **Status words without a pill** (`text-ok-label` and siblings: stats, deltas, meters, field errors) have their
  own cleaner colour; on badges keep `text-*-fg`.
- **Dual's sidebar is a whole dark surface**: controls, labels, lines and Ash's button inside it are its own.
- **An invalid field is a red line; focus adds a red ring.** Before, focusing it changed nothing.
- **One meaning per mark.** Unread and selection dots are ink, not the accent; the destructive button, "+N" and the bulk
  chip have a pressable's outline; dashed tags are plain grey text; a pressed toggle gets the stronger set edge; matching
  brackets and code selection wear the base.
- **Platform fixes**: focus and tracks show in Windows high contrast; the browser bar follows the mode picked; `.light`
  previews get light native controls; autofill wears the field's fill.
- **Ash is the default accent** (`defaultTheme`); new `defaultMode`.
- **Sidebars carry their own text and state tokens**, handed to everything inside
  `[data-slot="sidebar-inner"]`.
- **Cleaner details in Light.** Status badges are opaque, so lit rows no longer dirty them; off
  switches and empty bars are nearly neutral; a set control is white with a stronger edge
  (`--control-set-line`); focus rings keep the accent's full colour.
- **Badges and tags have no outline.** Status badges, tags and neutral badges are flat fills
  (`bg-label` is opaque and the same on a lit row), so they no longer look like the outlined buttons beside them.
  An `EntityChip` without a link is flat too. `inset-ring-label-line` is gone.
- **Charts are neutral, or show a status.** The accent no longer draws data. `--chart-1..6` and `--heat-1..4` are greys
  of the base, `--chart-value` is the first, and `--chart-ok/warn/info/danger` are for states. Removed: `--chart-7`,
  `--chart-grey`, `--chart-ink-2..4`.
- **Fresher statuses in Light**: brighter text (5.6:1, was 7:1), washes mixed from the bright line colour, and chart
  lines one step from the solids instead of neon.
- **The × of a pill or date field** is one hover step heavier (`bg-mark-hover`) while its control stays
  lit.
- **The focus halo is the accent** (`ring-halo`, replaces `ring-ring/50`), no longer a brown shade of
  the ring on yellows.
- **Clay is less pink** (hue 56, was 40).
- **Highlights are mixed from one ink.** See-through highlights (ghost buttons, key hints, skeletons) use a
  generated ink, `--wash`, instead of `--foreground`. New token `--track`. Custom CSS that mixes
  `var(--foreground)` with `var(--hover-a)` and its siblings must use `var(--wash)`.
- **Two highlight shades instead of six.** Hover and selected are the only neutral state fills.
  Open looks like hover, a selected thing does not change when hovered, menus mark the selected item
  with its tick alone. Removed: `bg-selected-hover`, `bg-control-open`, `bg-control-set-open`,
  `bg-secondary-open`, `bg-label-open`, `--table-selected-hover`, `--press-open`,
  `--selected-hover-a` and the `--set-*` / `--label-*` strengths. Use the `-hover` fill for open and
  `bg-selected` for selected.
- **One outline per job, two text greys.** Fourteen hand-picked outline strengths and six text
  opacities are gone: `border-box-line` (unticked boxes, now the same in menus), `ring-swatch-line`,
  `border-popup-line`, `border-kbd-line`, next to `border-border`, `border-input` and
  `border-action-line`. Tag text is `muted-foreground`. ESLint bans opacities on text and outlines.
- **The colour guide is complete.** `docs/COLOR.md` §1 "How every colour is made" gives the recipe of
  every colour token in both modes, what depends on what, and a worked example;
  `tests/color-docs.test.ts` fails when a token is missing from it or its values go stale.
- **Computed pairing.** Bases × accents (recommended / ok / avoid) is computed from the hue
  angle (`PAIRING_ANGLES`); the switcher marks "avoid" with a dashed outline.
- **Generated statuses.** Statuses own four degrees (danger 25, warn 62,
  ok 154, info 258) on the accent curve; solids, texts (5.6:1 Light, 9:1 Dark), washes and lines are
  generated per mode into `app/themes.css`, and the hand-set values in `app/kit.css` and the
  shadcn `--destructive` are gone (`--destructive` is the danger solid). Critical sits 0.08 darker
  than Warning.
  R10 rewritten, new rule R17.
- **Status colours cleaned up.** Danger had two names and nine opacities: it is now `danger` with
  generated strengths (`--danger-line`, `--danger-ring`, `--danger-bg-hover`, and a soft
  `--{status}-edge` for every status), and ESLint bans status opacities and `*-destructive`
  utilities. Sparklines draw in the status lines, not text tokens; progress bars, bar and ranked
  lists and meters share one main ink (`--chart-value`); the code editor has its own syntax and
  search tokens instead of status colours; a nav dot no longer fills with a text token; the
  schedules heatmap uses a generated `--heat-1..4` ramp; status badge and chart docs agree that ok
  is green.
- **One set of state fills.** Every neutral hover / highlight / selected / open / disabled fill
  comes from a small set of tokens (`bg-hover`, `bg-selected`, `bg-control-*`, `bg-control-set-*`,
  `bg-label-*`, `bg-table-*`, ...), so a hover moves every surface by the same amount. ESLint bans
  hard-coded neutral fills and Button className state fills (new Button variants `label`, `set`,
  `ghost-danger`, `outline-danger`); `e2e/hover-direction.spec.ts` checks every hover moves
  the right way.
- **Neutral review and verification fixes.** Selected tab pill, sidebar toggle, code editor
  states, pressed toggles, disabled buttons and controls, dialog footers, key caps, the
  notifications count, checkbox / radio / choice-card hover, set pills and the pager, calendar
  Apply, tree chevrons, table-cell outline buttons, menu sub-triggers, chart cursors, the table
  footer and the tooltip arrow; neutral transparent mixes moved to OKLab.
- `docs/COLOR.md`: the colour rulebook (R1–R23, layers, knobs, never-list, procedures), enforced
  by `npm run palette:check` (CI) and `tests/theme-colours.test.ts`.
- `.agents/skills/ashy-color/SKILL.md`: the colour designer skill. It decides and explains instead
  of offering options.

### Removed
- `app/themes.NOTICE.md` (no Radix Colors values remain).

## [1.0.0] - 2026-12-14

Initial public release of **Ashy** — a self-contained Next.js 16 + Tailwind CSS v4 + Base UI admin panel template and UI kit.

### Added
- **Curated Admin Kit (`components/kit/*`)**: `AppShell` (collapsible sidebar, optional custom `logo`, top bar, breadcrumbs, `CommandPalette` `⌘K` + live entity search, `NotificationsBell`, `ThemeSwitcher`), `PageHeader`, `MainAside`, `CardGrid`, `CardStack`, `ListTable` (server-paged), `DataTable` (client-paged, TanStack Table v9 with `urlState`), `TableCore`, `FilterBar`, `QueryFilters` (`lib/filter-engine.ts`), `BulkBar`, `FormGrid` / `FormCard` / `FormField` / `FormBar`, `useFormState`, `useFormErrors`, `useLeaveGuard` / `useCloseGuard`, `ConfirmDialog`, `ActionButton` / `LoadingGate` (3-tier anti-blink hysteresis), `SecretField`, `CodeEditor` (lazy JSON/Python CodeMirror 6), `DateField` / `DateRangeField` / `DateTimeField`, `SelectField` / `MultiSelect` / `SearchSelect`, `OverflowList` (with pre-paint SSR folding), `NameLine`, `CutText`, `TimeSeries`, and WCAG AA semantic status tones (`ok`, `info`, `warn`, `danger`, `neutral`).
- **Dashboard Widgets (`components/widgets/*`, gallery at `/widgets`)**: 17 theme-tokenized widgets adapted from Studio Admin (MIT, see `components/widgets/NOTICE.md`): `KpiCard`, `KpiCardGrid`, `KpiStrip`, `KpiStripItem`, `Delta`, `Sparkline`, `ChartCard`, `SeriesChart`, `DonutChart`, `GaugeChart`, `ChartKey`, `ShareBar`, `RankedList`, `ActivityFeed`, `ItemList`, `QuoteCarousel`, `TreeList`, `LiveDot`, `TickerNumber`, `PulseBars`, `Waveform`, and `Countdown`.
- **Dynamic OKLCH Theme Engine (`app/themes.css`, `lib/themes.ts`)**: 6 Radix neutral scales (`data-gray`) × 6 accents (`data-theme`) × Light/Dark mode (`next-themes`) + 6 curated looks (`LOOKS`, `setLook`), rendered SSR-first from cookies with zero FOUC and automated contrast proofs (`tests/theme-colours.test.ts`).
- **Zero-Shift SSR Table Column Reveal & Stationary Pager**: Container-query `@container` column breakpoints (`lib/table-column-budget.ts`), app-scoped SSR cookies for hidden columns and page sizes (`TablePrefsProvider`), keyboard/touch column menus, and stationary scroll-anchored pagination (`Pager`).
- **Interactive Showcase, Demo & Studio**:
  - `/` — Live component documentation, foundations, layouts, patterns, and copyable `components/examples/*` snippets.
  - `/demo` — Full multi-layer operations demo (Overview, Executions, Reports, Live stream, Items, Alert groups, Policies, Rules, Schedules, Activity, System, Settings) backed by an in-memory mock API.
  - `/studio` — Dev-only visual staging workbench (`Specimen`, `SpecimenGrid`, `useTweaks`), verified empty on every commit (`npm run studio:check`).
- **Hardened Server & Proxy Boundary**: Per-request `'strict-dynamic'` CSP nonces (`proxy.ts`), fail-closed `PROXY_SECRET` trust (`lib/proxy-trust.ts`), upstream `X-(*-)Auth-Username` identity parsing (defaulting to `"Anonymous"`), streaming 10 MiB body cap, same-origin `/api/*` proxy, `safeHref()` URL sanitization, and a non-root standalone Docker template (`deploy/`).
- **Agent-First Documentation, Guardrails & Release Tooling**:
  - `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` (parity-checked), `docs/DESIGN_GUIDELINES.md`, `docs/THEMES.md`, `docs/BUILDING_WITH_ASHY.md`, `docs/KIT_MAP.md`, `docs/AGENT_SETUP.md`, `IMPROVE.md`, and repo-owned `.agents/skills/ashy/` & `.agents/skills/ashy-fix/` skills.
  - Layer-enforcing ESLint rules, `scripts/ashy.mjs` (`ashy.manifest.json` SHA-256 verification), `scripts/kit-map.mjs` (`kit:check`), `scripts/studio.mjs` (`studio:check`), 787 Vitest unit tests, and Playwright + axe-core + cell-geometry E2E suites.
- **MIT License** (`LICENSE`).
