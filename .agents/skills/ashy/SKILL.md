---
name: ashy
description: >-
  Build, modify, and verify admin screens and components in the Ashy UI kit
  (Next.js 16 + Tailwind v4 + Base UI + TanStack Table v9). Routes between
  components/kit/* and components/ui/*, enforces Ashy visual, layout, table,
  view/edit parity, and anti-slop rules, and takes precedence over generic
  shadcn defaults where they overlap.
---

# Ashy Development Skill

Use this skill whenever adding or modifying screens, forms, tables, dialogs, or kit primitives in an `ashy`-based repo.

> **Precedence:** When the generic `shadcn` skill and this skill disagree, **this skill and `docs/DESIGN_GUIDELINES.md` win**. Always prefer `components/kit/*` over raw `components/ui/*`.

---

## 1. Component Routing (Kit First)

| Need | Use (from `components/kit/`) | Do NOT use |
|---|---|---|
| Page shell & header | `AppShell`, `PageHeader`, `Section`, `MainAside`, `CardGrid` | Hand-rolled headers or fixed `grid-cols-*` inside narrow asides |
| Navigation links | `LinkButton`, `RowLink`, `EntityChip` (via `defineEntities()`, label in `children`), `Button render={<Link />} nativeButton={false}` | Bare `<Link>` / `<a href>`, underlined text, clickable `<div>`/`<span>` |
| Status indicators | `StatusBadge` + `defineStatuses()` + `statusOf()`; `StatusChip` **only** in global topbar (`AppShell actions`) with real popover actions | Raw Tailwind colors (`bg-emerald-*`, `text-red-*`), plain `Badge` for domain states, or passive `StatusChip` without actions next to `<h1>` |
| Tables & lists | `ListTable` (server-paged; pass `filters`, `pager`, `rowsPerPage`; Select Mode for bulk actions), `DataTable` (<200 client-paged rows with built-in `Pager` + `PageSizeSelect`), `CappedList` (framed with `surface divide-y`) | Tables that scroll on their own (a height, a `ScrollArea`, a virtualized list: paginate instead), bare unframed `<ul>` activity lists, raw `<table>` |
| Selects & filters | `SelectField`, `SearchSelect`, `MultiSelect` (pass `multiple` for multi-pick!), `FilterBar` (`search` + `FilterField` / `FilterToggle` pills, handed to the table's `filters`), `SearchInput` | Native `<select>`, raw `<Input type="search">`, `<Switch>` inside a bordered frame |
| Dates & numbers | `DateField` (`clearable`), `DateRangeField` (`clearable` + presets), `DateTimeField`, compact-width `NumberField`, `Slider` | Native `type="date\|time\|datetime-local\|range"`, full-width digit inputs |
| Forms & unsaved edits | `Field` + `FieldLabel` + `FieldError`, `FormBar`, `useLeaveGuard(dirty)` + `guard.done("/target")` + **`<LeaveGuardDialog guard={guard} />`** | Calling `useLeaveGuard` without `<LeaveGuardDialog />`, or skipping `guard.done()` on save |
| Destructive actions | `ConfirmDialog` (let `onConfirm` throw on failure!) or delete + `toastUndo()` (`F6` Undo) | `window.confirm`, swallowing errors inside `ConfirmDialog` `onConfirm` |
| Name cells | `NameLine` (`secondary` for an id, `trailing` for a `Tag`; `wrap` in a `clamp-2` column) | Hand-written `cell-line` spans, `shrink-0` on the id |
| Metadata & KPIs | `Facts`, `StatGrid`/`Stat`, `DefinitionList` (`columns={1\|2}` in asides + `span` on tag lists), `KeyValueGrid` | Default 4-column `DefinitionList` inside narrow `MainAside` / `Sheet` / `Dialog` |
| Formatting & time | `Time`, `useNow()`, `lib/format.ts` (`formatNumber`, `compact`, `ago`, `fullStamp`, `DASH`) | `Date.now()` or `.toLocaleString()` during render |
| Screen states | `PageSkeleton` (match `variant="form"\|"detail"`!), `EmptyState`, `NoMatches`, `ErrorState`, `Freshness` | Blank screens, default list skeleton on forms/details, or duplicate Clear buttons next to `<NoMatches />` |

---

## 2. Where `ashy` Overrides Generic `shadcn`

1. **Destructive & status text contrast:** Use `text-danger-fg` (not `text-destructive`) on light/card/tinted surfaces; use `ok`/`info`/`warn`/`danger` tokens from `app/kit.css`.
2. **Base UI composition:** Never use Radix `asChild`. Use `render={<Link href="..." />}` + `nativeButton={false}` on non-button triggers.
3. **Pure server metadata:** Keep runtime config in `lib/ashy-meta.ts` (never import React or `lucide-react` there).
4. **Upstream shadcn CLI:** Use `npx shadcn@latest info --json`, `docs`, `search`, `view`, and `add --dry-run` / `--diff`. Never run `--overwrite` blindly over `// Local edit:` hooks in `components/ui/*`.

---

## 3. Visual, Layout & View/Edit Rules

- **Strict View vs. Edit separation & layout parity:**
  - **Never put inline editors or saveable forms directly on a View/Detail page** (e.g., an editable `CodeEditor` + `Save` bar inside a View tab). View mode must stay strictly **read-only** (render the same inline code window read-only via `CodeBlock` or read-only viewer) with an explicit **Edit** button to enter Edit mode.
  - **View and Edit modes must share the same structure and content:** keep the same sections, field order, and layout logic in both modes — Edit mode simply turns read-only values and code blocks into editable inputs, selects, toggles, and editors rather than inventing a completely different layout.
- **Colours must survive a theme change:** status colours (`ok` green, `warn` orange, `danger` red, `info` blue) are the same in every theme: no theme block sets them. Chart ink (`--chart-value`) is derived in `kit.css` from the theme's hue with its strength capped, so it can never read as a status. Draw a state in its status colour (OK included, when its siblings are states); draw everything else in ink or grey, never in the theme's button colour. `tests/theme-colours.test.ts` checks every theme.
- **Form errors:** use `useFormErrors` (`components/kit/form-errors.ts`): a refused save scrolls to the first wrong field and focuses it, editing a field clears its error, and the form bar lists only errors no field can show. Check the fields before asking for confirmation. Show pending edits with `ChangeList`.
- **A card is as tall as its content:** never give a `Card`, a `MainAside` aside or a `ScrollArea` inside them a height (`h-117`, `max-h-96`): ESLint rejects a sized `ScrollArea` in a screen. A sticky `MainAside` aside is capped by the kit at the page area less 24px above and below; a card that would pass the cap stops there and its content scrolls inside. Short content means a short card, with no empty room and no scrollbar.
- **Popups & drawers must stay compact and non-scrolling:**
  - Keep `Dialog` popups compact so they **always fit cleanly inside the viewport without vertical scrollbars**.
  - Reserve `Sheet`/Drawer overlays strictly for short, scannable, non-scrolling inspections or quick forms. If viewing or configuring an entity has enough telemetry, lists, or controls to make a popup or sideview scroll, build a **dedicated full page route** instead.
- **Filters above, 3-zone controls below (never filters in the page header):** A list screen is the one-line `PageHeader` (title, `freshness` beside it, real actions like "New item"), the filters-only strip (`FilterBar`), the table card, and the tight 3-zone `TableFooter` below it (left: single-click hidden-columns reset pill; center: `Pager` `‹ 1–20 of 48 ›` with jump popover, keyboard arrows, and scroll anchoring; right: `PageSizeSelect` `10/20/50/100/200 / page` persisted via SSR cookie). Pass `filters`, `pager` (`steady` on a filtered list), and `rowsPerPage` to `ListTable` (`DataTable` renders `Pager` and `PageSizeSelect` automatically). Never put a `Segmented`, date picker, pager, or any other control in `PageHeader` `actions`, never add labels above filters or applied-filter chip rows below them, never hide filters behind a "More" button, and never show a separate "N items" count beside the pager's range.
- **Filter pills grow cleanly without truncation:** Wrap each filter control in `<FilterField id label active onClear>` (`MultiSelect`, `SelectField`, `DateRangeField`, `DateField`) with an `icon`; use `<FilterToggle>` (a checkbox pill) for a yes/no. **A filter is always a pill**: never `Tabs`, `ToggleGroup`, `Segmented`, radio buttons or any other switcher in or beside the filter row, including "All / OK / Warn / Error" level switches. One choice is a `FilterField` + `SelectField`; several are a `FilterField` + `MultiSelect`. The same holds in a card header: a chart's window or metric is a `FilterField` pill (no `onClear` and `active` for a choice that is never empty), not a switcher. The pill shows its `label` while unset and the value, in the same pill, with its own × once set (min `104px`, growing to fit its value). Don't pass `placeholder`, `active`, `clearable`, or a width class to the control inside, and don't add internal Clear / Select all footers inside dropdowns. **A list keeps everything the reader set across a reload**: read every filter and the search from `useSearchState(defaults, { prefix })` (never `useState`), and give every `DataTable` on a screen `urlState` so its sort and page are in the URL too (`urlState="events"` when a page hosts several tables; a `ListTable` screen already keeps `sort` and `page` in `useSearchState`). `tests/list-url-state.test.ts` and `e2e/reload-state.spec.ts` check it; keep display prefs (hidden columns + page size) in SSR cookies (`ashy_cols_<slug>` / `ashy_page_sizes_<slug>`).
- **Copy restraint (repeat-operator density):** Omit `PageHeader` `description`, `CardDescription`, and `FieldDescription` by default. Only add prose when it conveys a non-obvious constraint, unit, side effect, or live count. Never repeat metadata already shown in `Facts`/`Metadata`, never use realistic sample-data placeholders (e.g. `"Production Edge SDK"` or `"e.g. ..."`), and never show duplicate helper + error text for the same field.
- **Uniform spacing:** blocks of a page are `24px` apart (`gap-6`, 16px on phones); neighbouring cards form one block and are `8px` apart inside it (`CardGrid`, `KpiCardGrid`, `CardStack`, `gap-2`).
- **2-column widget discipline:** Do **not** place unequal or variable-height widgets/lists side by side in 2 columns — they misalign and create empty vertical gaps. Use 2-column layouts only when sibling cards have matched/fixed heights, or when there is a single fixed/sticky aside column beside main content (detail/edit `MainAside`).
- **Form pages:** build New, Edit and Settings with `FormGrid`, `FormCard`, `FormField` (`components/kit/form-layout.tsx`) and `useFormState`: two columns of cards, no side card; see `components/examples/form-grid.tsx`. Forms in a dialog or sheet use `useCloseGuard` so nothing typed is lost by accident.
- **No switches inside bordered frames:** Never put a `<Switch>` inside a bordered pill or box (such as a filter control or header badge). Inside bordered frames, use a `<Checkbox>` (a yes/no filter is a `<FilterToggle>`, a checkbox pill, in `FilterBar`). Use `<Switch>` only as a standalone control without a surrounding frame.
- **Uniform button heights in every row:** Every button or control inside a horizontal row (`PageHeader` `actions`, toolbars, `FormBar`, card headers) must share the **exact same height/size** (`h-8` by default across `Button`, `LinkButton`, `Segmented`, and date triggers).
- **Responsive `CardHeader` with tabs:** When a `CardHeader` pairs a title with `TabsList`, stack them on narrow viewports (`flex-col sm:flex-row sm:items-center sm:justify-between`) so tabs never clip off the right edge on mobile.
- **Fields as wide as what they hold (dates, times, numbers):** a `DateField`, `DateRangeField`, `DateTimeField` or `NumberField` in a form sizes itself to its longest date or its `min`–`max` range plus `unit`: leave it alone, and put two short fields on one row. Wider is allowed for a reason (`max-w-none`, lining up with a neighbour), never a 700px picker for a 12-character date. On a phone they fill the width. Never stretch numeric fields (`NumberField`) across a full form column, and never blindly clamp them so narrow (`w-36`/`w-40`) that formatted `min`/`max` values + `unit` get clipped (e.g. `10,000 rows` → `10,0(`). Size each `NumberField` just wide enough to hold the widest formatted value in its `[min, max]` range (including sign, separators, decimals) plus its `unit` and `-`/`+` steppers.
- **Badge & `StatusChip` placement:** Status badges (`StatusBadge`) belong beside the `<h1>` (`PageHeader` `meta`) or inside a `Facts`/table cell — **never** underneath action buttons and never duplicated in both `PageHeader` and `Facts`. Never put `StatusChip` next to a page `<h1>` as a passive read-only popup without actions; reserve `StatusChip` strictly for global top-bar (`AppShell actions`) indicators whose popover provides actionable controls.
- **Container-aware density:** Inside `MainAside` asides, `Sheet`s, `Dialog`s, or narrow cards, use Tailwind `@container` queries (`@sm:grid-cols-2`, never viewport `sm:grid-cols-2`) and `DefinitionList` with `columns={1}` or `columns={2}` + `span` on tag/chip rows.
- **Framed lists:** Standalone activity/event lists must have visible framing (`surface divide-y divide-border` or `ItemGroup` + `ItemSeparator`) aligned with their section heading.
- **Spinners & reduced motion:** Any spinner icon must carry `data-slot="spinner"` (or use `<Spinner />`) so `prefers-reduced-motion: reduce` keeps loading states visible.

---

## 4. Table Composition & Interaction Rules

- **A table never scrolls on its own:** whenever a dataset has too many rows to show at once, use a **paginated** `ListTable` (server-paged) or `DataTable` (client-paged). Never give a table a height, wrap it in a scroller, or virtualize it; this holds for logs and live feeds too. The page is the only vertical scroller a table has.
- **Non-scrollable desktop tables & intentional column space allocation:** Never overload tables with excessive columns — design every table to fit cleanly **without horizontal scroll** on a standard desktop viewport (`1440×900`) with the sidebar **expanded**. **Analyze the whole column set before assigning widths** rather than leaving every column widthless or slapping arbitrary fixed widths everywhere:
  - Under `table-fixed`, every column **without** an explicit `width` splits remaining space **equally** — and `resolveTableColumnBudget` requires `flexCount * maxFlexFloor`, so leaving compact bounded columns flexible creates wide empty voids behind 1-digit numbers or short badges AND causes the budget solver to drop columns that easily fit.
  - **Give bounded, predictable columns tight explicit `width`s** matched to their header + widest cell + padding: single counts/numbers (`w-20`–`w-24`), compact status badges/regions/scopes/types (`w-24`–`w-32`), short formatted values or relative timestamps (`w-32`–`w-40`), single-chip references (`w-44`–`w-52`).
  - **Leave only the 1–2 genuinely variable / rich columns flexible** (no `width`, just `minWidth`) — e.g. the primary Name/Description/Summary column and/or a multi-chip `OverflowList` column — so 100% of leftover width flows to content that actually benefits from it.
  - **Weight, don't widen:** when one flexible column needs more than an equal split (a name beside chip columns), give it a small `grow` (`1.25`–`1.5`; default `1`). It takes width from the other flexible columns, so a heavy weight can hide the lowest-priority column sooner.
  - **Prefer single-line density when horizontal room is available:** Don't stack short secondary identifiers or metadata into a 2-line cell while neighboring columns sit mostly empty. Either place a short identifier inline or in its own compact column, and reserve 2-line cells for genuine prose notes — giving that column enough flexible width that notes don't truncate after a few words.
  - When placing a table inside a narrower container (like `MainAside`), keep visible columns minimal (3–5) and declare `priority`/`minWidth` so the primary column never crushes below readable width.
- **Stationary paginator on page changes:** Never call `afterPageChange` on `onPrev`/`onNext`/`onPageChange` (it scrolls the table top into view and fights `Pager`'s anchor). On server-paged tables, always derive `Pager`'s `offset`, `page`, and `pageSize` from the **loaded** response (`data.page`, `data.page_size`) — never the optimistic URL `requestedPage` — so `Pager`'s synchronous + post-commit `ResizeObserver` anchor keeps the footer in place even when the next page holds the same number of rows with different row heights.
- **Row click vs. `RowMenu` vs. row buttons (strictly one pattern):**
  - **Large entities (have a detail/edit view):** Make the row clickable (`rowHref`) to open the dedicated detail page where Edit, Delete, and state controls live. **Do not add a `RowMenu` (`...`)** that duplicates row click / detail-page actions. If that page has a row of action buttons (Pause, Delete), make the list selectable (`selection` + `bulkActions`) with those same actions.
  - **Small rows (no separate detail/edit view) with something to do:** Use `RowMenu` (`...`) for row-level actions, wire whole-row right-click via `DataTable`/`ListTable` `rowEvents` + `rowMenuOpeners` (the kit adds "Select" to that menu itself) (rather than wrapping only cell 1 in `<ContextMenu>`), **and make the rows selectable** (`selection` + `bulkActions`) with the menu's actions that make sense for many rows at once. A row menu and selection come together: a table with a `RowMenu` and no bulk actions fails `tests/row-actions-rule.test.ts`.
  - **Rows with nothing to do:** no `RowMenu`, no selection.
  - **Never put both a normal `<Button>` and a `RowMenu` on the same row** — rows may have at most a `RowMenu`, never `[Configure] [...]` side by side.
  - **Never add a standalone `Inspect` / `Configure` / `Open` button column** when the row itself should be clickable (`onRowOpen`).
- **No inline switches in tables & use Select Mode:**
  - Discourage putting on/off `<Switch>` toggles inside table rows (keep state mutations on the entity edit screen).
  - Pass `selection` + `bulkActions` and leave `selectionMode` at its default (`"toggle"`): rows stay plain click targets with no checkboxes until the operator right-clicks a row to enter Select Mode; Select Mode reveals row checkboxes and opens the floating `BulkBar` (selection chip with `Select this page` / `Select all N` / `Clear selection`, then your actions, then `Done`; `Esc` also exits). Pass `selectAll={{ count, ids }}` to `ListTable` (the filter's total, and a function that returns or fetches every matching id) so the chip offers `Select all N`. Don't clear the selection when a bulk action succeeds (the operator may run a second one; `Done` ends it); after a delete, drop only the deleted ids (`rowIds` on `useRowSelection` does it for client tables). Header right-click opens `ColumnsContextMenu`. Don't render your own bulk bar, select-all checkbox or selection footer.
- **Vertical centering & tight cell widget spacing:**
  - Keep table cell content **vertically centered** (`align-middle`), not stuck to the top edge of rows.
  - Use `<MeterStack>` + `<Meter variant="inline" />` (tight `gap-1`) when stacking paired micro-widgets (e.g. CPU + Mem) inside a table cell so row height stays compact.
- **Filter bar & row-menu hygiene:**
  - Rely on `FilterBar` so filters wrap cleanly and never resize when set, and **never** render a duplicate `"Clear filters"` button next to `<NoMatches />` (each set pill's own × is on screen).
  - Mirror disabled states consistently inside `RowMenu` actions (e.g. disable actions on archived or busy rows).

---

## 5. Implementation Patterns & Pitfalls

1. **`ConfirmDialog` owns error & `outcomeUnknown` state:** Never catch and swallow errors (or show a duplicate toast AND rethrow) inside `onConfirm`. Let `onConfirm` reject/throw cleanly so `ConfirmDialog` stays open with an inline `role="alert"` and locks retries when `ApiError.outcomeUnknown` is true (`0`/`408`/`504`). When passing `returnFocus` to a table, pass an element (`() => tableHome(document.getElementById("my-table"))`), not a string ID.
2. **`useLeaveGuard` post-save flow & complete dirty tracking:**
   - Pass `useLeaveGuard(dirty)` — **not** `dirty && !saving`.
   - On save/delete success, navigate via `guard.done("/target-path")` (**takes a URL string, not a callback**) and **do not** call `router.refresh()` immediately after `guard.done(...)` (calling refresh while `done()`'s popstate is pending can trigger a 404 on a deleted URL).
   - Include **every** editable control in `dirty` (selects, sliders, number fields, switches, date pickers — not just text inputs).
3. **Shape-matched `loading.tsx` skeletons:** Always pass `variant="form"` on create/edit/settings `loading.tsx` routes and `variant="detail"` on detail `loading.tsx` routes (`PageSkeleton` defaults to a list-table layout).
4. **Abort-safe refetches & React 19 prop sync:**
   - Prefer `useLive({ keepPreviousData: true })` (returns `{ data, loading, initial, error, reload }` — note **`reload`**, not `refresh`) for filtered lists/dashboards; track an `AbortController` or request counter on manual refreshes.
   - Always wrap `NotificationsBell` `onMarkRead` / `onMarkAllRead` writes in `try/catch` with error toast feedback.
   - Under React 19's `react-hooks/set-state-in-effect`, sync derived state from fresh server props during render (`if (initial !== prev) { setPrev(initial); ... }`), **never inside `useEffect`** — and **never overwrite dirty form drafts** when an unrelated action triggers `router.refresh()`.
5. **Multi-tab form validation & `NumberField` step parity:**
   - When multiple tabs share one draft and `FormBar`, surface validation errors for fields on inactive tabs in `FormBar` `errors` (or badge/switch to the offending tab) so Save never fails silently.
   - Keep client input bounds (`min`/`max`, char limits, helper copy) strictly aligned with backend validation rules.
   - For `NumberField`, prefer aligned `step` values (or `<form noValidate>`) so native HTML5 validation never conflicts with backend `422` errors.
6. **Drawer / Sheet lifecycle & effect deps:**
   - Never conditionally return `null` around `<Sheet>` (`if (!selected) return null`) or key `<Sheet>` on `selected?.id` — keep the last-selected item mounted while `open={false}` so the 200ms exit transition finishes cleanly.
   - Key a drawer/dialog detail-fetch `useEffect` on `[open, selectedId]` (primitive ID), never `[open, selectedObject]`.
7. **Kit props, `react-resizable-panels` v4 & React 19 RSC 404 pattern:**
   - `EntityChip` uses `children` for its label (not `label`) and pairs with `defineEntities()`.
   - `DateField` and `DateRangeField` support `clearable` natively; for `DateTimeField` (optional timestamps), add an adjacent accessible clear button (`aria-label="Clear <field>"`).
   - `react-resizable-panels` v4 (`^4.27.1`) uses `orientation="horizontal" | "vertical"` (not `direction`), and numeric `defaultSize`/`minSize` mean **pixels** — pass percentage strings (`"50%"`, `"25%"`) for relative splits.
   - React 19's `react-hooks/error-boundaries` lint rule forbids returning JSX inside `try/catch` in Server Components: use `await orNotFound(serverApi.item(id))` from `lib/server-api.ts` (or fetch inside `try`, call `notFound()` in `catch`, and return JSX **after** the `try/catch` block).

---

## 6. Downstream App Cleanup Checklist

When replacing the template showcase/demo with a real product at `/`, remove **all** template demo artifacts so tests, E2E, and scripts stay green:

1. Delete showcase & demo source: `app/(docs)/`, `app/demo/` (includes isolated `app/demo/_lib/`), `app/mock-backend/`, `components/docs/`, `components/examples/`. (`lib/`, `hooks/`, `components/kit/`, and `components/ui/` are 100% pure template kit with zero demo imports.)
2. Delete demo-coupled unit tests: `tests/demo-store.test.ts`, `tests/neutrality.test.ts`.
3. Remove unused `shiki` from `package.json` (and lockfile) if not used outside docs.
4. Update `package.json` `dev` and `serve` scripts away from the deleted `/mock-backend` default URL and `SHOWCASE_MOCK=1`.
5. Keep `/studio` (`app/studio/`, `components/studio/`, `scripts/studio.mjs`): it is the kit's scratch page, not showcase.
6. Replace the routes in `e2e/routes.ts` with your app's (the a11y, cell-geometry and visual specs read it; `tests/e2e-routes.test.ts` fails on a page it does not list), point `e2e/{layout,row-centring,themes}.spec.ts` at your routes, and remove `e2e/tables-matrix.spec.ts` and `e2e/fleet-demo.spec.ts` with the showcase.

---

## 7. Upstream Kit Improvements (`IMPROVE.md`)

When you discover a bug or repeated agent mistake while building a downstream project on Ashy, check **`IMPROVE.md`** first:
- Only upstream **kit-level** fixes (inside `ashy.manifest.json` owned paths) to `noblephox/ashy` — never leak project-specific logic upstream.
- Follow the **Code Bug Flow** for component/hook/CSS/proxy/ESLint fixes, and the **Instructions Bug Flow** for agentic-rule gaps in this skill or `docs/DESIGN_GUIDELINES.md`.
- Always bump SemVer, run `npm run ashy:manifest`, update `CHANGELOG.md`, and verify with `npm run ashy:verify`.

---

## 8. Verification Loop

Before finishing any UI or code change:

```bash
npm run typecheck
npm run lint
npm test
npm run kit:check
npm run studio:check
npm run ashy:verify
cmp AGENTS.md CLAUDE.md && cmp AGENTS.md GEMINI.md
NEXT_DIST_DIR=.next-check npx next build && rm -rf .next-check
```

For UI/layout/theme changes, also run `npm run e2e` and inspect affected routes in a real browser across desktop (`1440×900`, sidebar expanded & collapsed), narrow desktop (`1200×800`, `1024×800`), mobile (`375×812` / `390×844`), and large/ultrawide screens in both Light and Dark mode.
