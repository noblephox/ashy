---
name: panel
description: >-
  Build, modify, and verify admin screens and components in the panel template
  (Next.js 16 + Tailwind v4 + Base UI + TanStack Table v9). Routes between
  components/kit/* and components/ui/*, enforces panel visual, layout, table,
  view/edit parity, and anti-slop rules, and takes precedence over generic
  shadcn defaults where they overlap.
---

# Panel Development Skill

Use this skill whenever adding or modifying screens, forms, tables, dialogs, or kit primitives in a `panel`-based repo.

> **Precedence:** When the generic `shadcn` skill and this skill disagree, **this skill and `docs/DESIGN_GUIDELINES.md` win**. Always prefer `components/kit/*` over raw `components/ui/*`.

---

## 1. Component Routing (Kit First)

| Need | Use (from `components/kit/`) | Do NOT use |
|---|---|---|
| Page shell & header | `AppShell`, `PageHeader`, `Section`, `MainAside`, `CardGrid` | Hand-rolled headers or fixed `grid-cols-*` inside narrow asides |
| Navigation links | `LinkButton`, `RowLink`, `EntityChip` (via `defineEntities()`, label in `children`), `Button render={<Link />} nativeButton={false}` | Bare `<Link>` / `<a href>`, underlined text, clickable `<div>`/`<span>` |
| Status indicators | `StatusBadge` + `defineStatuses()` + `statusOf()`; `StatusChip` **only** in global topbar (`AppShell actions`) with real popover actions | Raw Tailwind colors (`bg-emerald-*`, `text-red-*`), plain `Badge` for domain states, or passive `StatusChip` without actions next to `<h1>` |
| Tables & lists | `ListTable` (server-paged, `selectionMode="toggle"`), `DataTable` (<200 client-paged rows), `CappedList` (framed with `surface divide-y`) | Inner-scrolling tables (`VirtualTable`) for standard large datasets (paginate instead!), bare unframed `<ul>` activity lists, raw `<table>` |
| Selects & filters | `SelectField`, `SearchSelect`, `MultiSelect` (pass `multiple` for multi-pick!), `FilterBar` (`OverflowRow`), `FilterToggle` (framed checkbox), `FilterChips`, `SearchInput` | Native `<select>`, raw `<Input type="search">`, `<Switch>` inside a bordered frame |
| Dates & numbers | `DateField` (`clearable`), `DateRangeField` (`clearable` + presets), `DateTimeField`, compact-width `NumberField`, `Slider` | Native `type="date\|time\|datetime-local\|range"`, full-width digit inputs |
| Forms & unsaved edits | `Field` + `FieldLabel` + `FieldError`, `FormBar`, `useLeaveGuard(dirty)` + `guard.done("/target")` + **`<LeaveGuardDialog guard={guard} />`** | Calling `useLeaveGuard` without `<LeaveGuardDialog />`, or skipping `guard.done()` on save |
| Destructive actions | `ConfirmDialog` (let `onConfirm` throw on failure!) or delete + `toastUndo()` (`F6` Undo) | `window.confirm`, swallowing errors inside `ConfirmDialog` `onConfirm` |
| Metadata & KPIs | `Facts`, `StatGrid`/`Stat`, `DefinitionList` (`columns={1\|2}` in asides + `span` on tag lists), `KeyValueGrid` | Default 4-column `DefinitionList` inside narrow `MainAside` / `Sheet` / `Dialog` |
| Formatting & time | `Time`, `useNow()`, `lib/format.ts` (`formatNumber`, `compact`, `ago`, `fullStamp`, `DASH`) | `Date.now()` or `.toLocaleString()` during render |
| Screen states | `PageSkeleton` (match `variant="form"\|"detail"`!), `EmptyState`, `NoMatches`, `ErrorState`, `Freshness` | Blank screens, default list skeleton on forms/details, or duplicate Clear buttons next to `<NoMatches />` |

---

## 2. Where `panel` Overrides Generic `shadcn`

1. **Destructive & status text contrast:** Use `text-danger-fg` (not `text-destructive`) on light/card/tinted surfaces; use `ok`/`info`/`warn`/`danger` tokens from `app/kit.css`.
2. **Base UI composition:** Never use Radix `asChild`. Use `render={<Link href="..." />}` + `nativeButton={false}` on non-button triggers.
3. **Pure server metadata:** Keep runtime config in `lib/panel-meta.ts` (never import React or `lucide-react` there).
4. **Upstream shadcn CLI:** Use `npx shadcn@latest info --json`, `docs`, `search`, `view`, and `add --dry-run` / `--diff`. Never run `--overwrite` blindly over `// Local edit:` hooks in `components/ui/*`.

---

## 3. Visual, Layout & View/Edit Rules

- **Strict View vs. Edit separation & layout parity:**
  - **Never put inline editors or saveable forms directly on a View/Detail page** (e.g., an editable `CodeEditor` + `Save` bar inside a View tab). View mode must stay strictly **read-only** (render the same inline code window read-only via `CodeBlock` or read-only viewer) with an explicit **Edit** button to enter Edit mode.
  - **View and Edit modes must share the same structure and content:** keep the same sections, field order, and layout logic in both modes — Edit mode simply turns read-only values and code blocks into editable inputs, selects, toggles, and editors rather than inventing a completely different layout.
- **Popups & drawers must stay compact and non-scrolling:**
  - Keep `Dialog` popups compact so they **always fit cleanly inside the viewport without vertical scrollbars**.
  - Reserve `Sheet`/Drawer overlays strictly for short, scannable, non-scrolling inspections or quick forms. If viewing or configuring an entity has enough telemetry, lists, or controls to make a popup or sideview scroll, build a **dedicated full page route** instead.
- **Date trigger growth space (zero UI shift):** Always place content-sized date pickers where they have breathing room to grow/shrink smoothly without shifting neighboring controls (for example, right-aligned at the end of a header/toolbar so widening expands cleanly to the left without shoving sibling buttons).
- **Copy restraint (repeat-operator density):** Omit `PageHeader` `description`, `CardDescription`, and `FieldDescription` by default. Only add prose when it conveys a non-obvious constraint, unit, side effect, or live count. Never repeat metadata already shown in `Facts`/`Metadata`, never use realistic sample-data placeholders (e.g. `"Production Edge SDK"` or `"e.g. ..."`), and never show duplicate helper + error text for the same field.
- **Uniform card & column spacing:** Keep vertical gaps between stacked cards/strips (`Facts`, `StatGrid`, `Card`, `CardGrid`, `MainAside`) equal to horizontal gaps between sibling cards/columns (`24px` / `gap-6`), never visibly larger vertically than horizontally.
- **2-column widget discipline:** Do **not** place unequal or variable-height widgets/lists side by side in 2 columns — they misalign and create empty vertical gaps. Use 2-column layouts only when sibling cards have matched/fixed heights, or when there is a single fixed/sticky aside column beside main content (detail/edit `MainAside`).
- **No stranded create-mode layouts:** Never leave an empty right column on create forms — either use a balanced single-column layout or fill `MainAside` with a live summary/preview card.
- **No switches inside bordered frames:** Never put a `<Switch>` inside a bordered pill or box (such as a filter control or header badge). Inside bordered frames, use a `<Checkbox>` (e.g. `<FilterToggle>` in `FilterBar`). Use `<Switch>` only as a standalone control without a surrounding frame.
- **Uniform button heights in every row:** Every button or control inside a horizontal row (`PageHeader` `actions`, toolbars, `FormBar`, card headers) must share the **exact same height/size** (`h-8` by default across `Button`, `LinkButton`, `Segmented`, and date triggers).
- **Responsive `CardHeader` with tabs:** When a `CardHeader` pairs a title with `TabsList`, stack them on narrow viewports (`flex-col sm:flex-row sm:items-center sm:justify-between`) so tabs never clip off the right edge on mobile.
- **Range-sized digit/number inputs:** Never stretch numeric fields (`NumberField`) across a full form column, and never blindly clamp them so narrow (`w-36`/`w-40`) that formatted `min`/`max` values + `unit` get clipped (e.g. `10,000 rows` → `10,0(`). Size each `NumberField` just wide enough to hold the widest formatted value in its `[min, max]` range (including sign, separators, decimals) plus its `unit` and `-`/`+` steppers.
- **Badge & `StatusChip` placement:** Status badges (`StatusBadge`) belong beside the `<h1>` (`PageHeader` `meta`) or inside a `Facts`/table cell — **never** underneath action buttons and never duplicated in both `PageHeader` and `Facts`. Never put `StatusChip` next to a page `<h1>` as a passive read-only popup without actions; reserve `StatusChip` strictly for global top-bar (`AppShell actions`) indicators whose popover provides actionable controls.
- **Container-aware density:** Inside `MainAside` asides, `Sheet`s, `Dialog`s, or narrow cards, use Tailwind `@container` queries (`@sm:grid-cols-2`, never viewport `sm:grid-cols-2`) and `DefinitionList` with `columns={1}` or `columns={2}` + `span` on tag/chip rows.
- **Framed lists:** Standalone activity/event lists must have visible framing (`surface divide-y divide-border` or `ItemGroup` + `ItemSeparator`) aligned with their section heading.
- **Spinners & reduced motion:** Any spinner icon must carry `data-slot="spinner"` (or use `<Spinner />`) so `prefers-reduced-motion: reduce` keeps loading states visible.

---

## 4. Table Composition & Interaction Rules

- **Paginate large tables — do not create inner-scrollable tables:** Whenever a dataset has too many rows to show at once, use a **paginated** `ListTable` (server-paged) or `DataTable` (client-paged). Do **not** put large tables inside an inner scrolling container (`VirtualTable`) unless explicitly requested for an infinite-scroll/streaming log view.
- **Non-scrollable desktop tables & column width budget:** Never overload tables with excessive columns — design every table to fit cleanly **without horizontal scroll** on a standard desktop viewport (`1440×900`) with the sidebar **expanded**. When placing a table inside a narrower container (like `MainAside`), keep visible columns minimal (3–5) and declare `priority`/`minWidth` so the primary column never crushes below readable width.
- **Row click vs. `RowMenu` vs. row buttons (strictly one pattern):**
  - **Complex entities (have a detail/edit view):** Make the row clickable (`rowHref`) to open the dedicated detail page where Edit, Delete, and state controls live. **Do not add a `RowMenu` (`...`)** that duplicates row click / detail-page actions.
  - **Simple rows (no separate detail/edit view):** Use `RowMenu` (`...`) for row-level actions, and wire whole-row right-click via `DataTable`/`ListTable` `rowEvents` + `rowMenuOpeners` (rather than wrapping only cell 1 in `<ContextMenu>`).
  - **Never put both a normal `<Button>` and a `RowMenu` on the same row** — rows may have at most a `RowMenu`, never `[Configure] [...]` side by side.
  - **Never add a standalone `Inspect` / `Configure` / `Open` button column** when the row itself should be clickable (`onRowOpen`).
- **No inline switches in tables & use dedicated Select Mode:**
  - Discourage putting on/off `<Switch>` toggles inside table rows (keep state mutations on the entity edit screen).
  - Use `ListTable` `selectionMode="toggle"` (dedicated Select Mode) instead of making rows simultaneously clickable and selectable via always-visible checkboxes.
- **Vertical centering & tight cell widget spacing:**
  - Keep table cell content **vertically centered** (`align-middle`), not stuck to the top edge of rows.
  - Use `<MeterStack>` + `<Meter variant="inline" />` (tight `gap-1`) when stacking paired micro-widgets (e.g. CPU + Mem) inside a table cell so row height stays compact.
- **Filter bar & row-menu hygiene:**
  - Rely on `FilterBar` (`OverflowRow`) + `FilterToggle` so controls stay on one row without jumping mid-animation, and **never** render a duplicate `"Clear filters"` button next to `<NoMatches />` (it already renders one).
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
5. Update `e2e/{a11y,layout,row-centring,themes}.spec.ts` (and remove `e2e/tables-matrix.spec.ts` if showcase routes were deleted) to target your real app routes.

---

## 7. Verification Loop

Before finishing any UI or code change:

```bash
npm run typecheck
npm run lint
npm test
cmp AGENTS.md CLAUDE.md && cmp AGENTS.md GEMINI.md
NEXT_DIST_DIR=.next-check npx next build && rm -rf .next-check
```

For UI/layout/theme changes, also run `npm run e2e` and inspect affected routes in a real browser across desktop (`1440×900`, sidebar expanded & collapsed), narrow desktop (`1200×800`, `1024×800`), mobile (`375×812` / `390×844`), and large/ultrawide screens in both Light and Dark mode.
