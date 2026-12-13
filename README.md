# Ashy

A generic, self-contained Next.js 16 + Tailwind CSS v4 + Base UI admin UI kit and template with dynamic shadcn OKLCH themes, a live component showcase, and a multi-layer Operations Fleet demo.

## Highlights

- **6 Radix neutral scales × 6 curated OKLCH accents**: neutral scales (`gray` default, `slate`, `mauve`, `sage`, `olive`, `sand`; cookie `ashy_gray`) and accents (`ash` default, `gold`, `blue`, `teal`, `violet`, `rose`; cookie `ashy_theme`), orthogonal to **Light / Dark / System** mode and persisted with zero FOUC under strict CSP nonces.
- **Hardened server & API boundary**: per-request CSP nonces (`proxy.ts`), fail-closed `PROXY_SECRET` trust (`lib/proxy-trust.ts`), streaming 10 MiB body cap, same-origin `/api/*` proxy, multi-backend error parser, and standalone `nobody` Docker template.
- **Curated, accessible kit & widgets**: `AppShell`, `ListTable`, `DataTable`, `FilterBar`, `QueryFilters`, `BulkBar`, `FormGrid`/`FormBar`, `ActionButton`/`LoadingGate`, `ConfirmDialog`, `CommandPalette` (`⌘K`), `ThemeSwitcher`, `NotificationsBell`, `TimeSeries`, `CodeEditor`, dashboard widgets (`components/widgets/*`: `KpiCard`, `ChartCard`, `SeriesChart`, `DonutChart`, `GaugeChart`, `TreeList`), and WCAG AA semantic status tones.
- **Live showcase & Operations Fleet demo**: interactive docs at `/`, live light/dark theme matrix at `/foundations/themes`, widget gallery at `/widgets`, and a full multi-table, multi-layer demo at `/demo`.
- **Upstream versioning & improvement workflow**: `ashy.manifest.json` + `scripts/ashy.mjs` + `IMPROVE.md` track SemVer GitHub Releases and verify downstream kit integrity.

## Guidelines

- **[docs/DESIGN_GUIDELINES.md](./docs/DESIGN_GUIDELINES.md)** — Typography, fonts, sizes, buttons, labels, badges, tables, forms, states, motion, and accessibility rules.
- **[docs/THEMES.md](./docs/THEMES.md)** — Dynamic theme architecture, light vs. dark behavior, full 12-theme color matrix, and adding custom shadcn/tweakcn themes.
- **[docs/BUILDING_WITH_ASHY.md](./docs/BUILDING_WITH_ASHY.md)** — Quick-start checklist, Next.js 16 / Base UI / TanStack Table v9 gotchas, and snippet index.
- **[IMPROVE.md](./IMPROVE.md)** — Project-level vs. kit-level bug rules, upstream code & instruction contribution flows, and free GitHub release versioning.

## Commands

```bash
npm install
npm run dev                                  # http://localhost:3000 (with mock backend)
npm run typecheck                            # tsc --noEmit
npm run lint                                 # eslint
npm test                                     # vitest run
npm run kit:check                            # verify docs/KIT_MAP.md completeness
npm run studio:check                         # verify /studio scratch page is empty
npm run ashy:verify                          # verify ashy.manifest.json hashes
npm run ashy:check                           # check latest GitHub release & local drift
NEXT_DIST_DIR=.next-check npx next build     # standalone build check
npm run serve                                # build + run standalone server on :3000
npm run e2e                                  # Playwright + axe-core checks
```
