# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Instructions
- **Stronger static ESLint screen guardrails (`eslint.config.mjs`, covered by `tests/screen-guardrails.test.ts`)**:
  - Forbid importing `@/components/kit/page-frame` (`AppShell` already renders `<PageFrame contained>`) and `@/components/ui/context-menu` in screens.
  - Require `<FieldContent>` (forbid raw `<div>`) beside `<Switch>` inside `<Field orientation="horizontal">` so switches pin flush-right.
  - Forbid `size="sm"`/`"xs"`/`"icon-sm"`/`"icon-xs"` `<Button>` siblings next to `<Input>`.
  - Forbid double `"Copy "` prefixes in `<CopyButton label="Copy ...">`.
  - Forbid `placeholder` on controls directly inside `<FilterField>`.
  - Forbid raw `<pre>` in screens (use `CodeBlock`).
- **Kit-owned, demo-free screen rules test (`tests/screen-rules.test.ts`, tracked in `ashy.manifest.json`)**: Scans `app/**/*.tsx` in both Ashy and downstream apps to enforce no `RowMenu` + `rowHref` mixing, `RowMenu` paired with `bulkActions` + `rowMenuOpeners` + `cellKind: "menu"`, `urlState` on screen `DataTable`s, `<NoMatches />` on filtered tables, and `<SetCrumb>` on dynamic `[param]` routes.
- **Documentation & skill updates**: Clarified View vs. Edit guidance in `.agents/skills/ashy/SKILL.md` (read-only Detail + `/edit` for rich operational entities; direct edit allowed for simple CRUD config records with full form/crumb/bulk-action invariants), and added a monorepo/subdirectory embedding checklist to `docs/BUILDING_WITH_ASHY.md` (keeping `tests/screen-rules.test.ts` downstream).

## [2.0.0] - 2026-12-16

Generated, rule-checked OKLCH palette engine with Light, Dual, and Dark modes, surface-relative state fills, stricter token/ESLint guardrails, and table Select Mode stability fixes.

### Breaking Changes & Migration
- **`next-themes` removed — use `useColorTheme()`**: Replace `useTheme()` with `useColorTheme()` (`mode`, `setMode`, `modes`, `scheme`, `toggleDark`; `resolvedTheme` is now `scheme`). Mode is stored as `data-mode` (`light` / `dual` default / `dark`, cookie `ashy_mode`) plus `.light` / `.dark`. A mode chosen on v1.x is re-selected once; a first visit follows dark OS preference or defaults to Dual.
- **New theme axes & defaults**: Default accent is now `ash` (`defaultTheme`); new `defaultMode` (`dual`) and `data-contrast` (`crisp`, `balanced` default, `soft`; cookie `ashy_contrast`). Bases are now 8 hues (`graphite` default, `clay`, `sand`, `moss`, `mist`, `steel`, `dusk`, `heather`) and accents are 14 (`ash` + 13 named hues). Old cookie values for removed bases/accents fall back to defaults.
- **`StatusText` `figure` prop removed**: Words beside a status icon stay plain (`text-ok-icon` and siblings colour the icon only).
- **Removed CSS tokens & utility classes**:
  - Numbered neutral steps `--n-1`..`--n-12` (use semantic tokens).
  - Surface-local state tokens `--control-set`, `--control-set-hover`, `--sidebar-hover`, `--sidebar-selected` (the `bg-control-set*` classes remain, now computed from `--surface`).
  - Redundant highlight states `bg-selected-hover`, `bg-control-open`, `bg-control-set-open`, `bg-secondary-open`, `bg-label-open`, `--table-selected-hover`, `--press-open`, `--selected-hover-a`, and `--set-*` / `--label-*` strengths (use `-hover` for open and `bg-selected` for selected).
  - Removed `inset-ring-label-line`, `--chart-7`, `--chart-grey`, `--chart-ink-2..4`, and 14 hand-picked outline / 6 text opacity utilities (`ring-ring/50` → `ring-halo`; use `border-border`, `border-input`, `border-action-line`, `border-box-line`, `ring-swatch-line`, `border-popup-line`, `border-kbd-line`).
  - Custom CSS mixing `var(--foreground)` with `var(--hover-a)` and siblings must switch to `var(--wash)`.
- **Stricter ESLint bans**: `border-primary`, `ring-primary`, `inset-ring-primary`, `*-destructive` utilities, status opacities, text/outline opacities, hard-coded neutral fills, and `Button` `className` state fills (use new `Button` variants `label`, `set`, `ghost-danger`, `outline-danger`).

### Added
- **Generated palette engine (`scripts/palette/`, `npm run palette`, `npm run palette:check`)**: Generates every colour in `app/themes.css` and `lib/palette.generated.ts` from `scripts/palette/spec.mjs` and `scripts/palette/engine.mjs`, refusing to write any palette that violates rules R1–R23 (including 24 unpicked test degrees in R12).
- **Three modes (`Light`, `Dual`, `Dark`) & three contrast levels (`crisp`, `balanced`, `soft`)**: Dual (default) pairs a base-tinted page with a deep night sidebar carrying its own surface tokens (`[data-slot="sidebar-inner"]`). Contrast levels adjust text/muted-text contrast (16.5 / 13.5 / 11 on cards) and tint share.
- **Colour documentation & skill**: Complete rulebook and token recipe in `docs/COLOR.md` (verified by `tests/color-docs.test.ts`), colour designer skill in `.agents/skills/ashy-color/SKILL.md`, and real-background highlight checks in `e2e/hover-direction.spec.ts`.
- **New `Button` variants & status tokens**: `label`, `set`, `ghost-danger`, `outline-danger` button variants; `--wash`, `--track`, `--primary-edge`, `--primary-knob`, `ring-halo`, `text-{status}-icon`, `text-{status}-label`, `--danger-line`, `--danger-ring`, `--danger-bg-hover`, and `--{status}-edge`.
- **Live showcase links in `README.md`**: Added Ashy Docs and Interactive Demo links.

### Changed
- **Accents & bases**: Eight hue-spaced bases (`graphite`, `clay` 56, `sand` 82, `moss` 139, `mist` 185, `steel` 228, `dusk` 277, `heather` 326) and fourteen accents (`ash` + 13 hues on Tailwind v4's curve at `ACCENT_STEP` 370) with computed base × accent pairing (`PAIRING_ANGLES`; "avoid" marked with a dashed outline in the switcher).
- **Surface-relative fills (`--surface`)**: Every state fill, label, quiet block, meter track, skeleton, empty heat cell, separator, and status wash is mixed against the surface it sits on (`SURFACES` / `ON_SURFACE` in `spec.mjs`; checked by R21–R22). Controls follow four distinct looks (R23: resting, lit, pressed, disabled).
- **Outlines, highlights & badges**: Outlines denote clickable controls; badges, tags, folded `+N` pills, and non-link `EntityChip`s are flat opaque fills; hover/selected stay neutral (two highlight shades instead of six); selected rows and checked choice cards wear no fill; popups use `bg-overlay-band` for footers/rails and base-tinted backdrops.
- **Generated statuses & neutral charts**: Statuses own four degrees (`danger` 25, `warn` 62, `ok` 154, `info` 258) with brighter Light text (5.6:1) and Critical 0.08 darker than Warning. Charts use neutral base ramps (`--chart-1..6`, `--chart-value`, `--heat-1..4`) or status lines rather than the accent.
- **Invalid fields & visual details**: Invalid fields show a red line and red focus ring; appearance swatches have 40px touch cells; calendar days share one radius; pill/date `×` buttons use `bg-mark-hover`; neutral transparent mixes use OKLab.

### Fixed
- **TableCore Select Mode row-height stability**: Snapshot pre-Select row heights in `TableCore` and preserve the Select Mode row-height lock across scrollbar jitter; refined `cell-width` and `table-columns` measurement.
- **Platform & accessibility fixes**: Focus rings and tracks visible in Windows high contrast, browser bar follows active mode, `.light` previews get light native controls, and autofill matches field fills.
- **CI & E2E reliability**: Parallelized Playwright E2E across `desktop`, `phone`, and `webkit` against a prebuilt standalone server and stabilized WebKit/Linux E2E waits and locators.

### Removed
- `next-themes` dependency (replaced by built-in `useColorTheme()`).
- `app/themes.NOTICE.md` (no Radix Colors values remain).
- `StatusText` `figure` prop and legacy neutral/state CSS tokens listed under Breaking Changes.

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
