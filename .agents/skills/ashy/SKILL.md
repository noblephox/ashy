---
name: ashy
description: >-
  Build, modify, and verify admin screens and components in the Ashy UI kit
  (Next.js 16 + Tailwind v4 + Base UI + TanStack Table v9). Routes between
  components/kit/*, components/widgets/*, and components/ui/*, enforces Ashy
  visual, layout, table, view/edit parity, and anti-slop rules, and takes
  precedence over generic shadcn defaults where they overlap.
---

# Ashy Development Skill

Use when adding or modifying screens, forms, tables, dialogs, or kit primitives in an `ashy`-based repo. Full visual rationale: `docs/DESIGN_GUIDELINES.md`; setup & stack gotchas: `docs/BUILDING_WITH_ASHY.md`.

> **Precedence:** This skill and `docs/DESIGN_GUIDELINES.md` override the generic `shadcn` skill. Always prefer `components/kit/*` and `components/widgets/*` over raw `components/ui/*`.

---

## 1. Component Routing (Kit & Widgets First)

| Need | Use (`components/kit/` or `components/widgets/`) | Do NOT use |
|---|---|---|
| Shell & layout | `AppShell`, `PageHeader` (`freshness` under the title), `Section` (`note`), `MainAside`, `CardGrid` (`auto-fill`), `CardStack`, `LinkCard`, `SetCrumb`, `AshyBreadcrumb`, `useCommands`, `usePaletteSearch` | Hand-rolled headers, viewport `grid-cols-*` in narrow containers, sized `ScrollArea`, leaving raw IDs in breadcrumbs, React element nav badges |
| Links | `LinkButton`, `RowLink`, `EntityChip` (`defineEntities()`, label in `children`), `Button render={<Link />} nativeButton={false}` | Bare `<Link>` / `<a href>`, underlined text, clickable `<div>`/`<span>` |
| Status | `StatusBadge` + `defineStatuses()` + `statusOf()`, `StatusText`; `StatusChip` **only** in `AppShell actions` with popover actions | Raw Tailwind palette colors, plain `Badge` for states, passive `StatusChip` next to `<h1>` |
| Tables & lists | `ListTable` (server-paged: `filters`, `pager`, `rowsPerPage`, `selectAll`), `DataTable` (<200 rows, `urlState`, `activeRowId`, hides empty `<thead>`), `CappedList` (framed), `OverflowList`, `useRowSelection`, `useBulkRunner` + `BulkButton`, `usePageSizePref` | Self-scrolling or virtualized tables, unframed `<ul>` feeds, raw `<table>`, calling `selection.clear()` after bulk success |
| Name & meter cells | `NameLine` (`secondary`, `trailing`, `wrap`), `CutText`, `<MeterStack>` + `<Meter variant="inline" hideLabel />` | Hand-written `cell-line` spans, `shrink-0` on id, unstacked multi-meters |
| Selects & filters | `SelectField`, `SearchSelect`, `MultiSelect`, `FilterBar` (`search` + `FilterField`/`FilterToggle` pills), `QueryFilters` (structured `Field \| Operator \| Value` rules with `lib/filter-engine.ts`), `SearchInput` | Native `<select>`, raw `type="search"`, `<Switch>` in a border, switchers (`Tabs`/`ToggleGroup`/`Segmented`) in filters or card headers |
| Dates & numbers | `DateField` (day-first, 1-click presets, `clearable`), `DateRangeField` (`clearable`), `DateTimeField` (native `clearable`, `placeholder`, `onTimeErrorChange`), `NumberField`, `Slider` | Native date/time/range pickers, full-width digit inputs, manual clear buttons beside `DateTimeField` |
| Forms & guards | `FormGrid`, `FormCard` (`titleAs="h2"`), `FormField` (reserved 1-line note track incl. `layout="switch"`), `SecretField`, `CodeEditor`, `useFormState`, `useFormErrors`, `ChangeList`, `FormBar`, `useLeaveGuard` + `<LeaveGuardDialog />`, `useCloseGuard` | `useLeaveGuard` without `<LeaveGuardDialog />`, skipping `guard.done()`, side cards on form pages |
| Overlays & copy | `ConfirmDialog` (let `onConfirm` throw), `toastUndo()` (`F6`), `Dialog` (`size`) for previews and quick edits (no side sheets), `Disclosure`, `CopyButton` (icon-only auto `<Tooltip>`, fixed width), `onOpenChangeComplete` | `window.confirm`, `Sheet` in screens, swallowing `onConfirm` errors, resetting overlay state before exit completes |
| Metadata & KPIs | `Facts` (`tone`), `StatGrid`/`Stat`, `BigNumber`, `DefinitionList` (`columns={1\|2\|3}`, `span` for prose/5+ tags), `KeyValueGrid` (`mono` keys only) | 4-column `DefinitionList` inside narrow `MainAside` / `Dialog`, mono prose values |
| Dashboard widgets (`components/widgets/*`, `/widgets`) | `KpiCard`/`KpiCardGrid`, `KpiStrip`, `ChartCard` (`titleAs="h2"`), `SeriesChart`, `DonutChart`, `GaugeChart`, `Sparkline`, `ChartTooltip`/`useChartAnimateOnce`, `ShareBar`, `RankedList`, `TreeList`, `EntityRow`, `ActivityFeed`, `ItemList`, `QuoteCarousel`, `LiveDot`/`TickerNumber`/`PulseBars`/`Waveform`/`Countdown` | Hand-rolled Recharts or unstyled metric cards; tables/filters in `widgets/` |
| Async feedback & states | `ActionButton`, `useActionBusy`, `usePendingPhase`, `LoadingGate`, `withMinDuration`, `Time`, `useNow()`, `lib/format.ts` (`formatNumber`, `compact`, `ago`, `fullStamp`, `DASH`, `plural`, `withUnit`), `PageSkeleton` (`variant="form"\|"detail"\|"list"\|"title"`), `EmptyState`, `NoMatches`, `ErrorState` (`stale` for refresh failures), `Freshness` | `Date.now()` / `.toLocaleString()` in render, wrong skeleton variant, duplicate Clear beside `<NoMatches />`, flashing spinners < 150ms |

---

## 2. Overrides Over Generic `shadcn`

1. **Contrast, surfaces & states:**
   - Status ink: `text-*-fg` (`text-danger-fg`, etc.) on `bg-*-bg` washes, `FieldError`, and 12px prose on quiet surfaces like `DemoStatusChip`; `text-*-label` (`>= 4.5:1` AA) for bare KPI, delta, meter, and phone-row values; `text-*-icon` for icons beside plain text (never `text-destructive` or bare `text-ok`/`text-warn`/`text-info`/`text-danger`). Copy ticks use green `text-ok-icon` ONLY on neutral buttons over neutral surfaces; on colored/status buttons and inside status frames they inherit `text-current`.
   - **Surface Token Decision Matrix:**
     - Quiet fills: `bg-muted` (inset blocks, input addons), `bg-subtle` (card footers, muted `Item` rows), `bg-control-readonly` (read-only fields, `CodeBlock`, `SecretField`), `bg-overlay-band` (overlay footers/rails — quiet in Light, subtle `22%` recessed wash toward `--background` with `border-t` in Dark).
     - Containers: `.surface` / `bg-card` (grounded panels, standalone `Command`) vs `bg-popover` / `bg-floating-bar` (floating overlays — always declare explicit `border border-popup-line bg-clip-border` + `shadow-popup` + `outline-hidden`, or `border-tooltip-edge` / `border-sidebar-float-edge`).
     - Inline tokens: rounded bordered pills (`rounded-full border border-border bg-pill bg-clip-border text-label-fg` for passive `Tag`, neutral `StatusBadge`, `Badge variant="secondary"`, folded `OverflowList` labels with no stacked-card strips, arrow cursor + click-through in `.row-host`; `bg-label` for `ComboboxChip`; `border-{status}-edge bg-{status}-bg bg-clip-border text-{status}-fg` for status badges/pills/tiles; transparent `border-input text-foreground` for `Badge variant="outline"`) vs `bg-chip border border-action-line` (interactive `EntityChip`, fold buttons).
     - Propagation rules: direct `FILL_SURFACES` nesting works to depth 2 (`--within` / `--within-2`); variant-prefixed fills (`hover:bg-muted`, `in-data-[...]:bg-popover`) never update `--surface`; custom `bg-sidebar` blocks outside `<Sidebar>` must set `data-sidebar-surface=""` (never on the same element as `.light`/`.dark`); `bg-clip-padding` goes on `border`-edged controls and floating/mobile night `Sidebar`, while floating overlays use `border border-popup-line bg-clip-border`; never combine `.row-host` with `.surface`/`.bg-card`, `FILL_SURFACES`, or `.bg-popover`.
   - Table rows and clickable cards (`LinkCard`) share unified `bg-table-hover` hover (with `--press` for buttons inside lit rows). Buttons and controls have **no momentary `:active` press state** (ESLint-enforced; drag-handle exceptions: `Slider`, `Drawer`). Put charts/heatmaps inside a `Card` / `.surface`.
2. **Base UI (not Radix):** No `asChild`; use `render={<Link href="..." />}` + `nativeButton={false}`.
3. **Pure server metadata:** Edit `lib/ashy-meta.ts` for runtime config (never import React or `lucide-react`).
4. **shadcn CLI v4:** Use `npx shadcn@latest info --json`, `docs`, `search`, `view`, `add --dry-run`/`--diff`. Never `--overwrite` over `// Local edit:` hooks in `components/ui/*`.

---

## 3. Visual, Layout & View/Edit Rules

Full tokens, 4-tier outlines, and motion specs: `docs/DESIGN_GUIDELINES.md`.

- **View vs. Edit parity:** Multi-section operational entities (telemetry, status history, logs, related resources, dangerous actions) use a strictly read-only Detail screen (`/items/[id]`: `CodeBlock`, no inline editors or `Save` bar) with an explicit **Edit** action (`/items/[id]/edit`), preserving identical section titles, field labels, date formats, and field order across both modes. Simple CRUD configuration records (a handful of fields with no separate telemetry or history, such as API tokens or Basic Auth users) may open a direct edit screen (`/tokens/[id]`) instead, provided it still renders `<SetCrumb>`, `PageHeader` (`back`, `meta`, `actions`), `FormGrid` + `useFormState` + `FormField` + `FormBar` + `useLeaveGuard` (`guard.done(...)`) + `<LeaveGuardDialog>`, and pairs list `selection` + `bulkActions` whenever the record screen has action buttons. Never duplicate fields between the `Facts` strip and the cards directly below (`Facts` holds concise runtime/summary scalars, never long `EntityChip` links that truncate — put entity chips in `PageHeader meta` or a `DefinitionList`).
- **Theme-safe colours & dashboards:** Status colours are generated per mode into `app/themes.css` (never set in theme blocks or hand-set in `app/kit.css`); `--chart-value` is derived automatically (`tests/theme-colours.test.ts`). Use status colours only for states; draw everything else with `chartColor(i)` / `CHART_TONE` inside a `Card`/`.surface`. Never plot two series whose magnitudes differ by >10× on a single Y-axis (`TimeSeries`/`SeriesChart` will flatline the smaller series at 0 — split charts or normalize to a rate). On `ChartCard` with a date-range picker in `action`, label `FilterField` generically (`label="Date"` or `"Range"`, never `"Last 24h"`) and omit redundant `description` repeating the active range. Keep `KpiCard` `value` short/numeric (put units like `/min` in `label`, never a long suffix that wraps the sparkline on mobile); when `delta` is set, make `caption` the comparison baseline (`"vs 24h ago"`), and put secondary operational metrics (runtime status, unread alerts, averages) in a `<KpiStrip>` below `<KpiCardGrid>`.
- **Forms:** Use `FormGrid` (`left` and `right` props) + `FormCard` + `FormField` + `useFormState` (no side card). **Balance `left` and `right` column heights evenly** (e.g. 2 cards left + 2 cards right, or put a tall `CodeEditor` in its own card on the shorter side) so forms never leave an empty bottom-right quadrant. Use `useFormErrors` + `ChangeList`, validate before opening confirm dialogs, and use `useCloseGuard` in dialog forms. `SecretField` is read-only masked reveal/copy + `onRotate`/`onUndo` (not a free-text input — on Create forms use `<Input type="password" />` or a server-generated default, never `Math.random()` in render).
- **Content-sized cards & overlays:** Never set fixed heights on `Card`, `MainAside` asides, or `ScrollArea` (ESLint blocks sized `ScrollArea` in screens). Previews and quick edits are centred `Dialog`s (a long body, like code, scrolls inside; the dialog stays within the viewport); there are no side sheets (`eslint.config.mjs` blocks `@/components/ui/sheet` in screens). Build a dedicated route for complex multi-section entity views/editors.
- **Filter strip & reload-safe URLs:** Order every list page as `PageHeader` (title, `freshness`, real actions only) -> `FilterBar` (`search` + `FilterField`/`FilterToggle` pills — keep to 4–6 concise controls so toggles do not orphan onto row 2 at `1440px` — or `QueryFilters` for rich operator/negation/range queries; never `Tabs`/`ToggleGroup`/`Segmented` in filters or card headers, no labels above, no chip rows below, no "More" button) -> table `.surface` -> `TableFooter`. Omit `placeholder`/`active`/`clearable`/width classes on controls inside `FilterField`. Persist filters/search via `useSearchState`, pass `urlState` to screen `DataTable`s, and keep column/page-size prefs in SSR cookies (`ashy_cols_<slug>`, `ashy_page_sizes_<slug>`).
- **Route architecture, SSR handoff & skeletons:**
  - In `app/(your-app)/layout.tsx`, read `sidebar_state` cookie on the server, wrap children in `<AshyProvider now={...}>` + `<AppShell>` with `nav` (pass `badge: count > 0 ? count : undefined` as a plain `number`, never a client React element returning `null`, and call `router.refresh()` on writes), `commandPalette`, `breadcrumb={<AshyBreadcrumb ... />}`, `actions` (`NotificationsBell` / `StatusChip`), `footer={<OperatorBadge name={operator} />}`, and `effects` (a client component registering quick actions via `useCommands` AND live entity search via `usePaletteSearch({ id, name, icon, listHref, search })` returning `{ id, label, secondary, detail, href }`).
  - Write one typed API factory `createApi(fetcher: Fetcher)` used with `backend` (`lib/server-api.ts`) in Server Components for initial SSR data and with `request` (`lib/api.ts`) in client screens for interactive refetches/mutations through same-origin `/api/*`. Keep shared table keys, sort fields, and query-key builders in a pure `_lib/*.ts` file (never export them from a `"use client"` screen file into an RSC `page.tsx`, which triggers React error `#441`).
  - Isolate list skeletons in `(list)` route groups (`items/(list)/page.tsx` + `items/(list)/loading.tsx`) and overview in `(overview)/`, with a neutral `<PageSkeleton variant="title" />` at the root `loading.tsx`, plus `error.tsx` and `not-found.tsx` per section (`await orNotFound(...)` from `lib/server-api.ts`).
  - Render `<SetCrumb label={entity.name} />` on detail/edit screens so breadcrumbs show entity names rather than raw IDs.
  - On list SSR pages, read persisted page size from cookies with `readPageSizeFromCookie` (`lib/page-size-prefs.ts`) so SSR row count matches client hydration with zero flash.
- **Copy restraint & punctuation:** Omit `PageHeader` `description`, `CardDescription`, and `FieldDescription` by default unless adding a non-obvious rule/unit/count. Never repeat `Facts` in prose, never use `"e.g. ..."` placeholders, never show hint + error together, and always use ASCII `...` (never U+2026; `tests/no-ellipsis-char.test.ts`).
- **Spacing, density & controls:** Page blocks `gap-6` (24px), sibling cards `gap-2` (8px); never wrap a screen in `<PageFrame>` (`AppShell` already renders `<PageFrame contained>` — nesting a second `<PageFrame>` collapses vertical gaps to `0px` and shadows `RouteLoadingContext`; return `<div className="grid gap-6">` or a fragment, enforced by ESLint). Never pair unequal variable-height widgets in 2 columns. Avoid sparse wide cards (`CardGrid` uses `auto-fill`, wide `DefinitionList` uses `columns={3}`, narrow containers use `@container` + `columns={1|2}`, `span` only for prose/5+ tags). Put tabs `8px` above the content they switch, never in `PageHeader` (never in `CardHeader`/`FilterBar`). Match button heights (`h-8`, plus `max-sm:h-10 pointer-coarse:h-10` beside an `<Input>` inside a `<Field>`) within every row (ESLint blocks `size="sm"`/`"xs"` buttons beside `<Input>`); use `<FieldContent>` (never a raw `<div>`, enforced by ESLint) beside `<Switch>` inside `<Field orientation="horizontal">` so the switch pins flush-right, and never put `<Switch>` inside a bordered frame; use `CodeBlock` instead of raw `<pre>` (enforced by ESLint); pass only the noun to `CopyButton` `label` (it prepends `"Copy "`, enforced by ESLint); leave `Date*`/`NumberField` auto-sized (never clip formatted range+unit); place `StatusBadge` in `PageHeader meta` or `Facts`/tables (never under buttons or duplicated); frame standalone lists (`surface divide-y divide-border`); tag busy spinners with `data-slot="spinner"`.

---

## 4. Table Composition & Interaction

Cell geometry & cursor rules: `docs/DESIGN_GUIDELINES.md` §6.

- **No self-scrolling tables:** Paginate with `ListTable` (server) or `DataTable` (client), including logs and live feeds.
- **Fit desktop (`1440x900`, sidebar open) & mobile (`390px`) intentionally:** Keep desktop lists to 6–8 well-proportioned columns. Give bounded columns tight `width`s (`w-20`–`w-24` counts, `w-24`–`w-32` badges/regions/inline `<Meter variant="inline" hideLabel />`, `w-32`–`w-40` timestamps/durations, `w-44`–`w-52` single chips); leave only 1–2 genuinely variable columns flexible (`minWidth: 240+`, `grow: 1.5` on primary `NameLine` so short IDs stay visible at `1440px` without wrapping away). On sub-tables (like shard breakdowns), size bounded columns explicitly (e.g. `w-44` on host/node names, `w-24`–`w-28` on counts/durations/status, or `width: "fit"`) so no column balloons into a 400px empty void. Provide a concise `mobileRow` renderer on tables with long `EntityChip` pills, 2+ text/code columns, or dense numeric columns; return a fragment `<>...</>` inside `mobileRow` (`TableCore` already wraps rows in `grid grid-cols-[minmax(0,1fr)] gap-1`) and put `min-w-0` on any flex row holding `NameLine`/`CutText` (never wrap `mobileRow` in a bare `<div className="grid">` without `grid-cols-[minmax(0,1fr)]`, which clips on 390px phones). Keep `EntityRow` `facts` to 2–3 concise items so mobile cards never truncate mid-metric. Avoid 2-line stacking on desktop when room exists; keep narrow-container tables to 3–5 columns with `priority`/`minWidth`.
- **Stationary `Pager`:** Never call `afterPageChange`. Pass loaded `data.page`/`data.page_size` (not optimistic URL state) to `ListTable` `pager`.
- **One row-action pattern (`tests/screen-rules.test.ts` kept in every downstream app; `tests/row-actions-rule.test.ts` for demo detail parity):**
  - **Detail-page entities:** `rowHref` (no `RowMenu`); add `selection` + `bulkActions` iff the detail page has action buttons.
  - **Small rows with actions:** `RowMenu` (put it in a column with `meta: { cellKind: "menu", priority: 1, hideable: false }`) + `rowEvents={rowMenuOpeners(...)}` + `selection` + `bulkActions`.
  - **Passive rows:** Neither `RowMenu` nor selection.
  - Never pair `<Button>` + `RowMenu` on one row, add an Inspect/Open button column, or put inline `<Switch>` toggles in rows.
- **Select Mode & cells:** Keep default `selectionMode="toggle"` (row right-click opens Select Mode + `BulkBar`; header right-click opens `ColumnsContextMenu`). Pass `selectAll={{ count, ids }}` to `ListTable`. Preserve selection after bulk success (only delete drops removed IDs). Keep cells `align-middle`, mirror disabled states in `RowMenu`, and omit duplicate Clear buttons beside `<NoMatches />`.

---

## 5. Runtime Gotchas

1. **`ConfirmDialog` errors & focus:** Let `onConfirm` reject (never swallow or toast + rethrow) so inline `role="alert"` and `ApiError.outcomeUnknown` (`0`/`408`/`504`) lock work. Pass an element getter for `returnFocus` (`() => tableHome(document.getElementById("..."))`), not a string ID.
2. **`useLeaveGuard`:** Pass `useLeaveGuard(dirty)` (not `dirty && !saving`), track every control in `dirty`, navigate on save/delete via `guard.done("/target")` (URL string), and skip immediate `router.refresh()`.
3. **Skeletons:** Pass `variant="form"` or `variant="detail"` to `PageSkeleton` in `loading.tsx`.
4. **Refetches, anti-blink & React 19 sync:** Prefer `useLive({ keepPreviousData: true })` (returns `reload`, not `refresh`) or abortable fetches gated by `usePendingPhase(inFlight, { delayMs: 150, minVisibleMs: 300 })` so fast loads never flash spinners/dimming; use `ActionButton` + `useActionBusy()` (or `withMinDuration`) for click-triggered mutations; render `<ErrorState stale ... />` on refresh failure instead of wiping loaded data. Wrap `NotificationsBell` writes in `try/catch` + error toast. Sync derived props during render (never `useEffect`) and never clobber dirty drafts on `router.refresh()`.
5. **Multi-tab forms & `NumberField`:** Surface inactive-tab errors in `FormBar` `errors`, match backend bounds, and align `NumberField` `step` (or `<form noValidate>`) against `422` conflicts.
6. **Overlay lifecycle:** Keep a `<Dialog>` mounted while `open={false}` (never `if (!selected) return null` or `key={selected?.id}`), defer internal state resets to `onOpenChangeComplete`, and key fetch `useEffect` on `[open, selectedId]`.
7. **Props, React 19 & APIs:** Always destructure `const { formRef, errors, otherErrors, refuse, fail, clear, reset } = useFormErrors(FIELDS)` (reading `obj.errors` when `formRef` is on the same object triggers React 19 `react-hooks/refs`). In `ListTable`/`DataTable` `bulkActions`, `ctx.offPage` is `readonly string[]` — pass `ctx.offPage` directly to `offPageNote(ctx.offPage)` and `ctx.offPage.length` to `bulkNeedsConfirm`. `ListColumn`/`ColumnLayout` uses `align: "start" | "end"` (not `"right"`), tables use `selectionNoun` (not `bulkNoun`), `NoMatches` takes only `what` (no `onClear`), `useSearchState(defaults, { sortFields })` validates sort tokens, `useFormState` takes a plain `initial` object, and `DateRangePreset.range` returns `[Date, Date]`. For `QueryFilters` URL persistence, keep local `rules` state synced to the `filter` URL param (since `serializeFilterRules()` omits incomplete rules while picking operators/values). `DateTimeField` reads/emits `"YYYY-MM-DDTHH:MM"` (normalize ISO timestamps in form adapters so `useFormState` dirty checks stay accurate). Every kit form control (`NumberField`, `SearchSelect`, `MultiSelect`, `CodeEditor`, `DateField`, `DateTimeField`, `SelectField`) accepts `invalid={invalid}` from `FormField`. `EntityChip` uses `children` (not `label`); `DateField`, `DateRangeField`, and `DateTimeField` all support native `clearable`; `react-resizable-panels` v4 uses `orientation` and percentage strings (`"50%"`); RSC 404 uses `await orNotFound(...)` from `lib/server-api.ts` (no JSX returned inside `try/catch`).

---

## 6. Downstream Cleanup & Upstream Fixes

- **New product cleanup:** Follow `docs/BUILDING_WITH_ASHY.md` (§1 step 6) — remove showcase/demo files and demo-only tests (`tests/demo-store.test.ts`, `tests/demo-consistency.test.ts`, `tests/row-actions-rule.test.ts`, `tests/neutrality.test.ts`), keep `/studio` (`app/studio/`, `components/studio/`, `scripts/studio.mjs`), and replace `e2e/routes.ts` with your routes.
- **Kit-level bugs/rules:** Follow `IMPROVE.md` (Code Bug vs. Instructions Bug flows), bump SemVer, run `npm run ashy:manifest`, update `CHANGELOG.md`, and verify with `npm run ashy:verify`.

---

## 7. Verification Loop

```bash
npm run palette:check
npm run typecheck
npm run lint
npm test
npm run kit:check
npm run studio:check
npm run ashy:verify
cmp AGENTS.md CLAUDE.md && cmp AGENTS.md GEMINI.md
NEXT_DIST_DIR=.next-check npx next build && rm -rf .next-check
```

For UI/layout/theme edits, also run `npm run e2e` and inspect in a real browser across desktop (`1440x900` expanded & collapsed), narrow desktop (`1200x800`, `1024x800`), mobile (`375x812`/`390x844`), and ultrawide in Light and Dark mode.
