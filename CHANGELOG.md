# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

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
