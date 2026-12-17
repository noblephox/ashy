# Building a Project Based on `ashy`

This repository is a **self-contained GitHub template**. Start a new admin panel by creating a repository from this template (or cloning it directly) — no external CLI bootstrap or file-sync machinery required.

---

## 1. Quick Start: New Panel Checklist

1. **Create from template & install**:
   ```bash
   git clone git@github.com:<org>/<my-panel>.git
   cd <my-panel>
   npm install
   ```
2. **Set product identity (`lib/ashy-meta.ts` + `kit.config.ts`)**:
   - Edit `lib/ashy-meta.ts` (server-safe metadata: `productName`, `description`, `defaultTheme`, `defaultGray`, `operatorHeader`, `stripTrailingSlash`, `numbers`, optional `brand: { tile, glyph }` for `/icon` & `/apple-icon`).
   - Edit `kit.config.ts` to pick your `icon` from `lucide-react` (or a custom SVG component matching `ProductIcon`).
   - Keep pure metadata in `lib/ashy-meta.ts` so server routes and `lib/utils.ts` (`cn`) never import React or `lucide-react`.
3. **Choose default theme & base (`lib/ashy-meta.ts`)**:
   - Set `defaultMode` (`light`, `dark`; default `light`) for first visits on a device not set to dark.
   - Set `defaultTheme` to any of the 14 built-in accents (`ash`, `flamingo`, `coral`, `papaya`, `marigold`, `citron`, `kiwi`, `mint`, `lagoon`, `glacier`, `sky`, `cornflower`, `periwinkle`, `lavender`) and `defaultGray` to any of the 8 bases (`graphite`, `clay`, `sand`, `moss`, `mist`, `steel`, `dusk`, `heather`), or add a custom accent (a degree) or base in `scripts/palette/spec.mjs` and run `npm run palette` (see [docs/COLOR.md](./COLOR.md)).
4. **Configure runtime environment**:
   - `BACKEND_URL` — upstream API origin reachable from the Next.js container (e.g. `http://api:8000`).
   - `BACKEND_TOKEN` *(optional)* — server-only Bearer token attached by `/api/*` and `lib/server-api.ts`.
   - `PROXY_SECRET` — **required in production** (fails closed if unset unless `ALLOW_UNAUTHENTICATED_PROXY=1` is explicitly set for local previews). Verifies requests came through your upstream proxy before trusting `X-(*-)Auth-Username` headers.
   - **Identity headers**: `ashy` does no auth itself and makes no assumption about what auth layer sits in front of it. By default `getOperator()` reads any header matching `X-(*-)Auth-Username` (e.g. `X-Auth-Username`, `X-mTLS-Auth-Username`, `X-stuff-Auth-Username`) and falls back to `"Anonymous"` via `getOperatorName()` / `<OperatorBadge />` when absent. Group headers are not checked by default (opt-in per project).
5. **Define your typed API client**:
   - Follow `app/demo/_lib/api.ts`: write `createApi(fetcher: Fetcher)` once over `request` (browser → `/api/*`) and `backend` (`lib/server-api.ts`, RSC → `BACKEND_URL`).
   - Define domain status badges once with `defineStatuses()` (see `app/demo/_lib/filters.ts`).
6. **Build your routes under `app/(your-app)/`**:
   - Copy `app/demo/(ashy)/layout.tsx`, `app/demo/(ashy)/loading.tsx`, `app/demo/(ashy)/error.tsx`, and `app/demo/(ashy)/not-found.tsx` as your starting shell.
   - Put section list pages in `(list)` route groups (`items/(list)/page.tsx` + `items/(list)/loading.tsx`) and overview in `(overview)/` so navigating to a detail/edit page never flashes the list or overview skeleton.
   - Once your real screens are wired up, clean out all template showcase/demo artifacts:
     - Delete `app/(docs)/`, `app/demo/` (includes isolated `app/demo/_lib/`), `app/mock-backend/`, `components/docs/`, `components/examples/`.
     - Delete demo/template-only tests (`tests/demo-store.test.ts`, `tests/demo-consistency.test.ts`, `tests/row-actions-rule.test.ts`, `tests/neutrality.test.ts`) — **keep** `tests/screen-rules.test.ts` (kit-owned, demo-free screen guardrails) — and replace the template Playwright specs (`e2e/routes.ts` and `e2e/*.spec.ts`, which target `/demo/*` and docs routes) with E2E tests for your own routes.
     - Keep `/studio` (`app/studio/`, `components/studio/`, `scripts/studio.mjs`): it is the kit's scratch page, not showcase.
     - Update `package.json` `dev` and `serve` scripts so `BACKEND_URL` points to your real backend (removing the `/mock-backend` fallback and `SHOWCASE_MOCK=1`), and remove `shiki` if unused.
     - Snapshot your kit version with `node scripts/ashy.mjs init-downstream` (creates `.ashy-version.json` so `npm run ashy:check` tracks upstream kit releases).
7. **Embedding Ashy inside a monorepo / subdirectory (e.g. `panel/web/`)**:
   - Keep `.agents/skills/ashy/SKILL.md`, `docs/DESIGN_GUIDELINES.md`, `eslint.config.mjs`, `tests/screen-rules.test.ts`, and `.ashy-version.json` inside the panel directory.
   - Add a pointer in the monorepo's root `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` directing agents editing `panel/web/` to read `panel/web/.agents/skills/ashy/SKILL.md` and `panel/web/docs/DESIGN_GUIDELINES.md` (agents opened at the repo root only auto-discover root-level skills unless pointed down into the subdirectory).
8. **Deploy with `deploy/Dockerfile` + `deploy/compose.yml`**:
   - Standalone Node 24 alpine image running as `nobody` (`65534:65534`), `read_only: true`, `cap_drop: [ALL]`, `/healthz` healthcheck decoupled from backend uptime.

---

## 2. What to Watch Out For

| Pitfall | How `ashy` handles it / what to do |
|---|---|
| **Next.js 16 breaking changes** | `params`, `searchParams`, `cookies()`, and `headers()` are **async** (`await` them). Middleware is **`proxy.ts`**, not `middleware.ts`. There is no `next lint` — run `npm run lint` (`eslint`). Read `node_modules/next/dist/docs/` before using new Next APIs. |
| **Base UI 1.9, NOT Radix** | There is **no `asChild`**. Compose links/elements with `render={<Link href="/items" />}` (and add `nativeButton={false}` on `<Button>`). Portals already wrap `<ViewTransition default="none">`. Note for Playwright/Testing Library: Base UI `Tooltip` popups render without `role="tooltip"` (target `[data-slot="tooltip-content"]`), and `RadioGroup`/`Checkbox`/`Switch` pair a styled role element with a visually hidden native `<input>` (prefer `getByRole("radio"|"checkbox"|"switch", { name })`). |
| **TanStack Table v9 (`9.2.8`)** | Uses `useTable({ features, ... })`, `table.state`, and `<table.FlexRender />` — v8 snippets from memory will not compile. Prefer `<ListTable>` for server-paged lists and `<DataTable>` for client lists. |
| **`PROXY_SECRET` fails closed in prod** | In `NODE_ENV=production`, `lib/proxy-trust.ts` rejects `/api/*` requests if `PROXY_SECRET` is missing. Set `PROXY_SECRET` in `secrets/ashy.env` (or `ALLOW_UNAUTHENTICATED_PROXY=1` only for isolated preview builds). |
| **Trailing slashes on upstream APIs** | `ashyMeta.stripTrailingSlash` defaults to `false` (preserving Django/DRF URLs). Set it to `true` only if your FastAPI backend returns 307 redirects on trailing slashes. |
| **SSR / hydration clock mismatches** | Never call `Date.now()` during render. Pass a server timestamp into `<AshyProvider now={...}>`; `useNow()` hydrates with that timestamp and then ticks live every minute on the client. |
| **Strict CSP nonces** | `proxy.ts` emits a per-request `'strict-dynamic'` script nonce. Never add raw `<script>` tags or `dangerouslySetInnerHTML` scripts; the first-paint scripts in `app/layout.tsx` and Base UI receive the nonce automatically in `app/layout.tsx`. |
| **ESLint design rules** | `eslint.config.mjs` enforces color/state tokens (bans raw Tailwind palettes, opacity modifiers on neutral/status/text/outline tokens, bare solid status text `text-ok`/`warn`/`info`/`danger`, `*-destructive`, momentary `active:` press states outside drag handles, `var(--color-*)` in TSX, resting danger rings, `.row-host` on `.surface`/`.bg-card`, `Button` hover overrides) alongside layout/semantic rules (raw `<a href>`, clickable `<div>`/`<span>`, underlined text, `asChild`, native `<select>`/date/time/color/range pickers, raw `type="search"`, `CopyButton` `"Copy "` double-prefix, `window.confirm`/`alert`/`prompt`, `.toLocaleString()` in screens, raw `<table>`/`<pre>`, arbitrary pixel classes, sized `ScrollArea`, `placeholder` in `<FilterField>`, mismatched `<Button>` sizes next to `<Input>`, raw `<div>` beside `<Switch>` in horizontal `<Field>`, and screen imports of `Sheet`/`ContextMenu`/`PageFrame`). |
| **Contrast on status & destructive text** | Use `text-danger-fg` on tinted `--danger-bg` washes, `text-danger-label` for bare words/figures on cards or pages, and `text-danger-icon` for icons beside plain text (never `text-destructive` or bare `text-ok`/`text-warn`/`text-info`/`text-danger`). |
| **Untrusted URLs from backend data** | Always sanitize data-driven `href`s through `safeHref()` (`lib/safe-href.ts`) — already built into `LinkButton`, `RowLink`, `EntityChip`, `Stat`, `RowMenu`, and `NotificationsBell`. |
| **Non-destructive builds while dev server runs** | Run `NEXT_DIST_DIR=.next-check npx next build` so type/build checks never clobber a running `.next` dev server. |

---

## 3. Where to Grab Ready-to-Use Snippets

In the template repository, every kit pattern has both a **short, copyable snippet** (`components/examples/*`, ~15–125 LOC) and a **full interactive screen** (`app/demo/(ashy)/_components/*`). Once you remove those showcase folders in a downstream project, inspect component props and JSDoc directly in `components/kit/*` and `components/widgets/*`.

### Copyable Component Snippets (`components/examples/`)
| Need | Files | Live Docs Route |
|---|---|---|
| Dynamic theme & mode switcher | `components/examples/theme-switcher.tsx` | `/foundations/themes` |
| Buttons, link buttons & toggles | `components/examples/buttons.tsx`, `components/examples/toggle-group.tsx` | `/components/buttons` |
| Status badges, tags & vocabulary | `components/examples/status-badges.tsx`, `components/examples/tag.tsx`, `components/examples/vocabulary.tsx` | `/components/badges` |
| Inputs, search, number stepper, radio & editor | `components/examples/form-controls.tsx`, `components/examples/search-input.tsx`, `components/examples/number-field.tsx`, `components/examples/radio-group.tsx`, `components/examples/access-token.tsx`, `components/examples/code-editor.tsx` | `/components/inputs` |
| Single, searchable, multi selects & dates | `components/examples/select-field.tsx`, `components/examples/search-select.tsx`, `components/examples/multi-select.tsx`, `components/examples/date-field.tsx` | `/components/selects` |
| Lists, framed items & disclosures | `components/examples/overflow-list.tsx`, `components/examples/capped-list.tsx`, `components/examples/item-group.tsx`, `components/examples/entity-row.tsx`, `components/examples/link-card.tsx`, `components/examples/tree-list.tsx`, `components/examples/disclosure.tsx` | `/components/lists` |
| Server-paged & client tables, filters, bulk & names | `components/examples/list-table.tsx`, `components/examples/data-table.tsx`, `components/examples/filter-bar.tsx`, `components/examples/bulk-actions.tsx`, `components/examples/column-visibility.tsx`, `components/examples/name-line.tsx` | `/components/tables` |
| Dialogs, drawer, menus & command palette | `components/examples/dialogs.tsx`, `components/examples/drawer.tsx`, `components/examples/menus.tsx`, `components/examples/row-menu.tsx`, `components/examples/context-menu.tsx`, `components/examples/command-palette.tsx` | `/components/overlays` |
| Toasts, undo, alerts, bell, freshness, status chip & states | `components/examples/toasts.tsx`, `components/examples/undo-toast.tsx`, `components/examples/alerts.tsx`, `components/examples/notifications-bell.tsx`, `components/examples/freshness.tsx`, `components/examples/page-freshness.tsx`, `components/examples/status-chip.tsx`, `components/examples/states.tsx`, `components/examples/error-output.tsx` | `/components/feedback` |
| Stats, facts, definitions, time, avatars, accordion, code & panes | `components/examples/stats.tsx`, `components/examples/facts.tsx`, `components/examples/definition.tsx`, `components/examples/key-value-grid.tsx`, `components/examples/time.tsx`, `components/examples/avatar.tsx`, `components/examples/accordion.tsx`, `components/examples/code-block.tsx`, `components/examples/resizable-scroll.tsx` | `/components/data-display` |
| Charts, bar lists & meters | `components/examples/time-series.tsx`, `components/examples/bar-list.tsx`, `components/examples/meters.tsx` | `/components/charts` |
| Dashboard widgets (KPIs, charts, feeds, live telemetry) | `components/examples/kpi-cards.tsx`, `components/examples/kpi-strip.tsx`, `components/examples/chart-cards.tsx`, `components/examples/chart-parts.tsx`, `components/examples/list-widgets.tsx`, `components/examples/item-widgets.tsx`, `components/examples/live-widgets.tsx` | `/widgets` |
| Navigation, tabs, crumbs, rail & operator badge | `components/examples/crumbs.tsx`, `components/examples/tabs.tsx`, `components/examples/entity-chip.tsx`, `components/examples/operator-badge.tsx`, `components/examples/sidebar-auto-collapse.tsx`, `components/examples/layout.tsx` | `/components/navigation` |
| Form grid, form bar & settings | `components/examples/form-grid.tsx`, `components/examples/form-bar.tsx`, `components/examples/settings-card.tsx` | `/patterns/create-edit`, `/patterns/settings` |

### Complete End-to-End Screen Templates (`app/demo/(ashy)/`)
| Screen Pattern | Reference File |
|---|---|
| Shell, nav badges, breadcrumbs, bell, ⌘K search | `app/demo/(ashy)/layout.tsx`, `app/demo/(ashy)/_components/demo-bell.tsx`, `app/demo/(ashy)/_components/item-search.tsx` |
| Overview dashboard (KPIs, chart, breakdown, attention list) | `app/demo/(ashy)/_components/overview-screen.tsx` |
| Filterable, sortable, bulk-action server-paged list (`FilterBar`) | `app/demo/(ashy)/_components/items-screen.tsx` |
| Structured query-rule server-paged list (`QueryFilters` + `OverflowList`) | `app/demo/(ashy)/_components/executions-screen.tsx` |
| Detail page (header, facts, activity, metadata aside, delete) | `app/demo/(ashy)/_components/item-detail-screen.tsx`, `app/demo/(ashy)/_components/execution-detail-screen.tsx` |
| Create / Edit form (leave guard, 422 field errors, FormBar) | `app/demo/(ashy)/_components/item-form-screen.tsx`, `app/demo/(ashy)/_components/group-form-screen.tsx` |
| Client-paged table with `RowMenu` & modal `Dialog` editor | `app/demo/(ashy)/_components/rules-screen.tsx` |
| Live telemetry stream + sticky `MainAside` payload inspector | `app/demo/(ashy)/_components/live-stream-screen.tsx` |
| Hierarchical `TreeList` & inheritance detail + JSON preview dialog | `app/demo/(ashy)/_components/policies-screen.tsx`, `app/demo/(ashy)/_components/policy-detail-screen.tsx` |
| Multi-layer reports hub, health strips & trend charts | `app/demo/(ashy)/_components/reports-hub-screen.tsx`, `app/demo/(ashy)/_components/report-group-screen.tsx`, `app/demo/(ashy)/_components/report-stream-screen.tsx` |
| Tabbed schedule heatmap + upcoming list + dual-table system logs | `app/demo/(ashy)/_components/schedules-screen.tsx`, `app/demo/(ashy)/_components/system-screen.tsx` |
| Settings screen (confirm dialog, switches, validation) | `app/demo/(ashy)/_components/settings-screen.tsx` |
| Typed client & SSR fetch pattern | `app/demo/_lib/api.ts`, `app/demo/_lib/fleet-api.ts`, `lib/api.ts`, `lib/server-api.ts` |
| Loading, error boundary & 404 | `app/demo/(ashy)/loading.tsx`, `app/demo/(ashy)/error.tsx`, `app/demo/(ashy)/not-found.tsx` |

---

## 4. Verification Commands

```bash
npm run dev                                  # Dev server on :3000 with mock backend
npm run typecheck                            # Strict TypeScript check
npm run lint                                 # ESLint + design-rule checks
npm test                                     # Vitest + Testing Library unit suite
npm run kit:check                            # Verify docs/KIT_MAP.md completeness
npm run studio:check                         # Verify /studio scratch page is empty
npm run ashy:verify                          # Verify ashy.manifest.json hashes
NEXT_DIST_DIR=.next-check npx next build     # Production build check
npm run serve                                # Standalone prod server on 127.0.0.1:3000
npm run e2e                                  # Playwright + axe-core + optical row centring
```
