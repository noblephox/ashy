# Ashy

A generic, self-contained Next.js 16 + Tailwind CSS v4 + Base UI admin UI kit and template with dynamic shadcn OKLCH themes, a live component showcase, and a multi-layer Operations Fleet demo.

## Highlights

- **12 distinct dynamic shadcn v4 OKLCH themes** (`neutral`, `taupe`, `amber`, `orange`, `rose`, `pink`, `violet`, `blue`, `sky`, `teal`, `emerald`, `olive`) with subtle shadcn-grade surface undertones and harmonized chart palettes, orthogonal to **Light / Dark / System** mode and persisted via zero-FOUC SSR cookie (`ashy_theme`) with strict CSP nonces.
- **Hardened server & API boundary**: per-request CSP nonces (`proxy.ts`), fail-closed `PROXY_SECRET` trust (`lib/proxy-trust.ts`), streaming 10 MiB body cap, same-origin `/api/*` proxy, multi-backend error parser, and standalone `nobody` Docker template.
- **Curated, accessible kit**: `AppShell`, `ListTable`, `DataTable`, `FilterBar`, `BulkBar`, `FormBar`, `ConfirmDialog`, `CommandPalette` (`⌘K`), `ThemeSwitcher`, `NotificationsBell`, `TimeSeries`, `CodeEditor`, and WCAG AA semantic status tones.
- **Live showcase & Operations Fleet demo**: interactive docs at `/`, live light/dark theme matrix at `/foundations/themes`, and a full multi-table, multi-layer demo at `/demo`.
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
