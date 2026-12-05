# panel

A generic, self-contained Next.js 16 + Tailwind CSS v4 + Base UI admin panel template and component kit with dynamic shadcn OKLCH themes, a live component showcase, and a domain-neutral Workspace demo.

## Highlights

- **16 dynamic shadcn v4 OKLCH themes** (8 Base: `neutral`, `zinc`, `slate`, `stone`, `taupe`, `mist`, `mauve`, `olive` + 8 Color: `amber`, `orange`, `rose`, `violet`, `indigo`, `blue`, `teal`, `emerald`) with **per-theme Background Tint (`none` / `subtle` / `medium` / `vivid`), Surface Contrast, and Radius controls**, orthogonal to **Light / Dark / System** mode and persisted via zero-FOUC SSR cookies (`panel_theme`, `panel_theme_prefs`) with strict CSP nonces.
- **Hardened server & API boundary**: per-request CSP nonces (`proxy.ts`), fail-closed `PROXY_SECRET` trust (`lib/proxy-trust.ts`), streaming 10 MiB body cap, same-origin `/api/*` proxy, multi-backend error parser, and standalone `nobody` Docker template.
- **Curated, accessible kit**: `AppShell`, `ListTable`, `DataTable`, `VirtualTable`, `FilterBar`, `BulkBar`, `FormBar`, `ConfirmDialog`, `CommandPalette` (`⌘K`), `ThemeSwitcher`, `NotificationsBell`, `TimeSeries`, `CodeEditor`, and WCAG AA semantic status tones.
- **Live showcase & generic demo**: interactive docs at `/`, live light/dark theme matrix at `/foundations/themes`, and a full CRUD Workspace demo at `/demo`.

## Guidelines

- **[docs/DESIGN_GUIDELINES.md](./docs/DESIGN_GUIDELINES.md)** — Typography, fonts, sizes, buttons, labels, badges, tables, forms, states, motion, and accessibility rules.
- **[docs/THEMES.md](./docs/THEMES.md)** — Dynamic theme architecture, light vs. dark behavior, full 8-theme color matrix, and adding custom shadcn/tweakcn themes.
- **[docs/BUILDING_WITH_PANEL.md](./docs/BUILDING_WITH_PANEL.md)** — Quick-start checklist, Next.js 16 / Base UI / TanStack Table v9 gotchas, and snippet index.

## Commands

```bash
npm install
npm run dev                                  # http://localhost:3000 (with mock backend)
npm run typecheck                            # tsc --noEmit
npm run lint                                 # eslint
npm test                                     # vitest run
NEXT_DIST_DIR=.next-check npx next build     # standalone build check
npm run serve                                # build + run standalone server on :3000
npm run e2e                                  # Playwright + axe-core checks
```
