# Building a Project Based on `panel`

This repository is a **self-contained GitHub template**. Start a new admin panel by creating a repository from this template (or cloning it directly) — no external CLI bootstrap or file-sync machinery required.

---

## 1. Quick Start: New Panel Checklist

1. **Create from template & install**:
   ```bash
   git clone git@github.com:<org>/<my-panel>.git
   cd <my-panel>
   npm install
   ```
2. **Set product identity (`lib/panel-meta.ts` + `kit.config.ts`)**:
   - Edit `lib/panel-meta.ts` (server-safe metadata: `productName`, `description`, `defaultTheme`, `operatorHeader`, `stripTrailingSlash`, `numbers`, optional `brand: { tile, glyph }` for `/icon` & `/apple-icon`).
   - Edit `kit.config.ts` to pick your `icon` from `lucide-react` (or a custom SVG component matching `ProductIcon`).
   - Keep pure metadata in `lib/panel-meta.ts` so server routes and `lib/utils.ts` (`cn`) never import React or `lucide-react`.
3. **Choose default theme (`lib/panel-meta.ts`, `app/themes.css`)**:
   - Set `defaultTheme` to any of the 12 distinct built-in themes (`neutral`, `taupe`, `amber`, `orange`, `rose`, `pink`, `violet`, `blue`, `sky`, `teal`, `emerald`, `olive`), or paste a preset from `https://ui.shadcn.com/create` into `app/themes.css` + `lib/themes.ts` (see [docs/THEMES.md](./THEMES.md)).
4. **Configure runtime environment**:
   - `BACKEND_URL` — upstream API origin reachable from the Next.js container (e.g. `http://api:8000`).
   - `BACKEND_TOKEN` *(optional)* — server-only Bearer token attached by `/api/*` and `lib/server-api.ts`.
   - `PROXY_SECRET` — **required in production** (fails closed if unset unless `ALLOW_UNAUTHENTICATED_PROXY=1` is explicitly set for local previews). Verifies requests came through your upstream proxy before trusting `X-(*-)Auth-Username` headers.
   - **Identity headers**: `panel` does no auth itself and makes no assumption about what auth layer sits in front of it. By default `getOperator()` reads any header matching `X-(*-)Auth-Username` (e.g. `X-Auth-Username`, `X-mTLS-Auth-Username`, `X-stuff-Auth-Username`) and falls back to `"Anonymous"` via `getOperatorName()` / `<OperatorBadge />` when absent. Group headers are not checked by default (opt-in per project).
5. **Define your typed API client**:
   - Follow `lib/demo-api.ts`: write `createApi(fetcher: Fetcher)` once over `request` (browser → `/api/*`) and `backend` (`lib/server-api.ts`, RSC → `BACKEND_URL`).
   - Define domain status badges once with `defineStatuses()` (see `lib/demo-filters.ts`).
6. **Build your routes under `app/(panel)/`**:
   - Copy `app/demo/(panel)/layout.tsx`, `loading.tsx`, `error.tsx`, and `not-found.tsx` as your starting shell.
   - Once your real screens are wired up, clean out all template showcase/demo artifacts:
     - Delete `app/(docs)/`, `app/demo/`, `app/mock-backend/`, `components/docs/`, `components/examples/`, `lib/demo-*.ts`.
     - Delete demo/template-only tests (`tests/demo-store.test.ts`, `tests/neutrality.test.ts`) and replace the template Playwright specs (`e2e/*.spec.ts`, which target `/demo/*` and docs routes) with E2E tests for your own routes.
     - Update `package.json` `dev` and `serve` scripts so `BACKEND_URL` points to your real backend (removing the `/mock-backend` fallback and `SHOWCASE_MOCK=1`), and remove `shiki` if unused.
7. **Deploy with `deploy/Dockerfile` + `deploy/compose.yml`**:
   - Standalone Node 24 alpine image running as `nobody` (`65534:65534`), `read_only: true`, `cap_drop: [ALL]`, `/healthz` healthcheck decoupled from backend uptime.

---

## 2. What to Watch Out For

| Pitfall | How `panel` handles it / what to do |
|---|---|
| **Next.js 16 breaking changes** | `params`, `searchParams`, `cookies()`, and `headers()` are **async** (`await` them). Middleware is **`proxy.ts`**, not `middleware.ts`. There is no `next lint` — run `npm run lint` (`eslint`). Read `node_modules/next/dist/docs/` before using new Next APIs. |
| **Base UI 1.9, NOT Radix** | There is **no `asChild`**. Compose links/elements with `render={<Link href="/items" />}` (and add `nativeButton={false}` on `<Button>`). Portals already wrap `<ViewTransition default="none">`. Note for Playwright/Testing Library: Base UI `Tooltip` popups render without `role="tooltip"` (target `[data-slot="tooltip-content"]`), and `RadioGroup`/`Checkbox`/`Switch` pair a styled role element with a visually hidden native `<input>` (prefer `getByRole("radio"|"checkbox"|"switch", { name })`). |
| **TanStack Table v9 (`9.2.8`)** | Uses `useTable({ features, ... })`, `table.state`, and `<table.FlexRender />` — v8 snippets from memory will not compile. Prefer `<ListTable>` for server-paged lists and `<DataTable>` for client lists. |
| **`PROXY_SECRET` fails closed in prod** | In `NODE_ENV=production`, `lib/proxy-trust.ts` rejects `/api/*` requests if `PROXY_SECRET` is missing. Set `PROXY_SECRET` in `secrets/panel.env` (or `ALLOW_UNAUTHENTICATED_PROXY=1` only for isolated preview builds). |
| **Trailing slashes on upstream APIs** | `panelMeta.stripTrailingSlash` defaults to `false` (preserving Django/DRF URLs). Set it to `true` only if your FastAPI backend returns 307 redirects on trailing slashes. |
| **SSR / hydration clock mismatches** | Never call `Date.now()` during render. Pass a server timestamp into `<PanelProvider now={...}>`; `useNow()` hydrates with that timestamp and then ticks live every minute on the client. |
| **Strict CSP nonces** | `proxy.ts` emits a per-request `'strict-dynamic'` script nonce. Never add raw `<script>` tags or `dangerouslySetInnerHTML` scripts; `next-themes` and Base UI receive the nonce automatically in `app/layout.tsx`. |
| **ESLint design rules** | `eslint.config.mjs` blocks raw `<a href>`, clickable `<div>`/`<span>`, underlined text (including inside `components/ui/**`), native `<select>`, native date/time/color/range pickers, and raw `type="search"` inputs. Use `LinkButton`, `RowLink`, `EntityChip`, `SelectField`, `DateField`, `NumberField`, `Slider`, and `SearchInput`. |
| **Contrast on destructive text** | Use `text-danger-fg` (not `text-destructive`) for text on light/card/tinted backgrounds so destructive labels pass WCAG AA 4.5:1. |
| **Untrusted URLs from backend data** | Always sanitize data-driven `href`s through `safeHref()` (`lib/safe-href.ts`) — already built into `LinkButton`, `RowLink`, `EntityChip`, `Stat`, `RowMenu`, and `NotificationsBell`. |
| **Non-destructive builds while dev server runs** | Run `NEXT_DIST_DIR=.next-check npx next build` so type/build checks never clobber a running `.next` dev server. |

---

## 3. Where to Grab Ready-to-Use Snippets

Every kit pattern has both a **short, copyable snippet** (`components/examples/*`, all ≤ 118 LOC) and a **full interactive screen** (`app/demo/(panel)/_components/*`).

### Copyable Component Snippets (`components/examples/`)
| Need | File | Live Docs Route |
|---|---|---|
| Dynamic theme & mode switcher | `components/examples/theme-switcher.tsx` | `/foundations/themes` |
| Buttons, link buttons & toggles | `components/examples/buttons.tsx`, `toggle-group.tsx` | `/components/buttons` |
| Status badges, dots & tags | `components/examples/status-badges.tsx`, `tag.tsx`, `vocabulary.tsx` | `/components/badges` |
| Inputs, number stepper, radio & editor | `components/examples/form-controls.tsx`, `search-input.tsx`, `number-field.tsx`, `radio-group.tsx`, `access-token.tsx`, `code-editor.tsx` | `/components/inputs` |
| Single, searchable, multi selects & dates | `components/examples/select-field.tsx`, `search-select.tsx`, `multi-select.tsx`, `date-field.tsx`, `filter-bar.tsx` | `/components/selects` |
| Lists, framed items & disclosures | `components/examples/overflow-list.tsx`, `capped-list.tsx`, `item-list.tsx`, `disclosure.tsx` | `/components/lists` |
| Server-paged & client tables | `components/examples/list-table.tsx`, `data-table.tsx`, `virtual-table.tsx`, `bulk-actions.tsx`, `column-visibility.tsx` | `/components/tables` |
| Dialogs, drawer, menus & context menu | `components/examples/dialogs.tsx`, `drawer.tsx`, `menus.tsx`, `row-menu.tsx`, `context-menu.tsx`, `command-palette.tsx` | `/components/overlays` |
| Toasts, undo, alerts, bell & states | `components/examples/toasts.tsx`, `undo-toast.tsx`, `alerts.tsx`, `notifications-bell.tsx`, `freshness.tsx`, `states.tsx` | `/components/feedback` |
| Stats, facts, avatars, accordion, code & panes | `components/examples/stats.tsx`, `facts.tsx`, `definition.tsx`, `key-value-grid.tsx`, `time.tsx`, `avatar.tsx`, `accordion.tsx`, `code-block.tsx`, `resizable-scroll.tsx` | `/components/data-display` |
| Charts, bar lists & meters | `components/examples/time-series.tsx`, `bar-list.tsx`, `meters.tsx` | `/components/charts` |
| Navigation, tabs, crumbs & operator badge | `components/examples/crumbs.tsx`, `tabs.tsx`, `entity-chip.tsx`, `operator-badge.tsx`, `layout.tsx` | `/components/navigation` |
| Form bar & settings card | `components/examples/form-bar.tsx`, `settings-card.tsx` | `/patterns/create-edit` |

### Complete End-to-End Screen Templates (`app/demo/(panel)/`)
| Screen Pattern | Reference File |
|---|---|
| Shell, nav badges, breadcrumbs, bell, ⌘K search | `app/demo/(panel)/layout.tsx`, `_components/demo-bell.tsx`, `_components/item-search.tsx` |
| Overview dashboard (KPIs, chart, breakdown, attention list) | `app/demo/(panel)/_components/overview-screen.tsx` |
| Filterable, sortable, bulk-action list page | `app/demo/(panel)/_components/items-screen.tsx` |
| Detail page (header, facts, activity, metadata aside, delete) | `app/demo/(panel)/_components/item-detail-screen.tsx` |
| Create / Edit form (leave guard, 422 field errors, FormBar) | `app/demo/(panel)/_components/item-form-screen.tsx` |
| Settings screen (confirm dialog, switches, validation) | `app/demo/(panel)/_components/settings-screen.tsx` |
| Typed client & SSR fetch pattern | `lib/demo-api.ts`, `lib/api.ts`, `lib/server-api.ts` |
| Loading, error boundary & 404 | `app/demo/(panel)/{loading,error,not-found}.tsx` |

---

## 4. Verification Commands

```bash
npm run dev                                  # Dev server on :3000 with mock backend
npm run typecheck                            # Strict TypeScript check
npm run lint                                 # ESLint + design-rule checks
npm test                                     # Vitest + Testing Library unit suite
NEXT_DIST_DIR=.next-check npx next build     # Production build check
npm run serve                                # Standalone prod server on 127.0.0.1:3000
npm run e2e                                  # Playwright + axe-core + optical row centring
```
