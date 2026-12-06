---
name: panel
description: >-
  Build, modify, and verify admin screens and components in the panel template
  (Next.js 16 + Tailwind v4 + Base UI + TanStack Table v9). Routes between
  components/kit/* and components/ui/*, enforces panel visual, layout, table,
  and anti-slop rules, and takes precedence over generic shadcn defaults where
  they overlap.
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
| Status indicators | `StatusBadge` + `defineStatuses()` + `statusOf()`, `StatusChip` | Raw Tailwind colors (`bg-emerald-*`, `text-red-*`), plain `Badge` for domain states |
| Tables & lists | `ListTable` (server-paged), `DataTable` (<200 client rows), `VirtualTable` (1k+ rows), `CappedList` (framed with `surface divide-y`) | Bare unframed `<ul>` activity lists, raw `<table>` |
| Selects & filters | `SelectField`, `SearchSelect`, `MultiSelect` (pass `multiple` for multi-pick!), `FilterBar`, `FilterToggle` (framed checkbox), `FilterChips`, `SearchInput` | Native `<select>`, raw `<Input type="search">`, `<Switch>` inside a bordered frame |
| Dates & numbers | `DateField` / `DateTimeField`, compact-width `NumberField`, `Slider` | Native `type="date\|time\|datetime-local\|range"`, full-width digit inputs |
| Forms & unsaved edits | `Field` + `FieldLabel` + `FieldError`, `FormBar`, `useLeaveGuard(dirty)` + `guard.done(...)` + **`<LeaveGuardDialog guard={guard} />`** | Calling `useLeaveGuard` without `<LeaveGuardDialog />`, or skipping `guard.done()` on save |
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

## 3. Visual, Layout & Anti-Slop Rules

- **Copy restraint (repeat-operator density):** Omit `PageHeader` `description`, `CardDescription`, and `FieldDescription` by default. Only add prose when it conveys a non-obvious constraint, unit, side effect, or live count. Never repeat metadata already shown in `Facts`/`Metadata`, never use realistic sample-data placeholders (e.g. `"Production Edge SDK"` or `"e.g. ..."`), and never show duplicate helper + error text for the same field.
- **Uniform card spacing:** Keep vertical gaps between stacked cards and `CardGrid` bands equal to horizontal gaps between sibling cards (`24px` / `gap-6`), never larger vertically than horizontally.
- **2-column widget discipline:** Do **not** place unequal or variable-height widgets/lists side by side in 2 columns — they misalign and create empty vertical gaps. Use 2-column layouts only when sibling cards have matched/fixed heights, or when there is a single fixed/sticky aside column beside main content (detail/edit `MainAside`).
- **No stranded create-mode layouts:** Never leave an empty right column on create forms — either use a balanced single-column layout or fill `MainAside` with a live summary/preview card.
- **No scrollable sideviews for complex configuration:** Keep `Sheet`/Drawer overlays strictly for short, scannable, non-scrolling inspections or quick forms. If configuring an entity has enough telemetry, lists, or controls to make a sideview scroll, build a **dedicated full page route** instead.
- **No switches inside bordered frames:** Never put a `<Switch>` inside a bordered pill or box (such as a filter control or header badge). Inside bordered frames, use a `<Checkbox>` (e.g. `<FilterToggle>` in `FilterBar`). Use `<Switch>` only as a standalone control without a surrounding frame.
- **Uniform button heights in every row:** Every button or control inside a horizontal row (`PageHeader` `actions`, toolbars, card headers) must share the **exact same height/size** — never mix an `h-9` pill next to `h-8` or `h-7` buttons.
- **Compact digit/number inputs:** Never stretch short numeric fields (`NumberField` for timeouts, retention days, counts, percentages) across a full form column — constrain their width (e.g. `w-36`–`max-w-44`) to match the expected digit count + unit.
- **Badge placement:** Status badges belong beside the `<h1>` (`PageHeader` `meta`) or inside a `Facts`/table cell — **never** underneath action buttons and never duplicated in both `PageHeader` and `Facts`.
- **Container-aware density:** Inside `MainAside` asides, `Sheet`s, `Dialog`s, or narrow cards, use Tailwind `@container` queries (`@sm:grid-cols-2`, never viewport `sm:grid-cols-2`) and `DefinitionList` with `columns={1}` or `columns={2}` + `span` on tag/chip rows.
- **Framed lists:** Standalone activity/event lists must have visible framing (`surface divide-y divide-border` or `ItemGroup` + `ItemSeparator`) aligned with their section heading.
- **Spinners & reduced motion:** Any spinner icon must carry `data-slot="spinner"` (or use `<Spinner />`) so `prefers-reduced-motion: reduce` keeps loading states visible.

---

## 4. Table Composition & Interaction Rules

- **Non-scrollable desktop tables:** Never overload tables with excessive columns — design every table to fit cleanly **without horizontal scroll** on a standard desktop viewport (`1440×900`) with the sidebar **expanded**.
- **Row click vs. `RowMenu` vs. row buttons (strictly one pattern):**
  - **Complex entities (have a detail/edit view):** Make the row clickable (`rowHref`) to open the dedicated detail page where Edit, Delete, and state controls live. **Do not add a `RowMenu` (`...`)** that duplicates row click / detail-page actions.
  - **Simple rows (no separate detail/edit view):** Use `RowMenu` (`...`) for row-level actions.
  - **Never put both a normal `<Button>` and a `RowMenu` on the same row** — rows may have at most a `RowMenu`, never `[Configure] [...]` side by side.
  - **Never add a standalone `Inspect` / `Configure` / `Open` button column** when the row itself should be clickable.
- **No inline switches in tables & no dual clickable+checkbox rows:**
  - Discourage putting on/off `<Switch>` toggles inside table rows (keep state mutations on the entity detail/edit screen).
  - Discourage making rows simultaneously clickable and selectable via always-visible checkboxes — prefer a dedicated select mode when bulk selection is needed.
- **Vertical centering & tight cell widget spacing:**
  - Keep table cell content **vertically centered** (`align-middle`), not stuck to the top edge of rows.
  - When stacking paired micro-widgets inside a table cell (e.g. CPU + Mem meters), keep vertical padding/gap tight (`gap-1`, compact line-height) so row height stays compact.
- **Filter bar & row-menu hygiene:**
  - Keep `FilterBar` controls concise so `Clear filters` does not wrap onto an orphaned second row, and **never** render a duplicate `"Clear filters"` button next to `<NoMatches />` (it already renders one).
  - Mirror disabled states consistently inside `RowMenu` actions (e.g. disable actions on archived or busy rows).

---

## 5. Implementation Patterns & Pitfalls

1. **`ConfirmDialog` owns error & `outcomeUnknown` state:** Never catch and swallow errors or call `setOpen(false)` manually inside `onConfirm` on failure. Let `onConfirm` reject/throw so `ConfirmDialog` stays open with an inline `role="alert"` and locks retries when `ApiError.outcomeUnknown` is true (`0`/`408`/`504`).
2. **`useLeaveGuard` post-save flow & complete dirty tracking:**
   - Pass `useLeaveGuard(dirty)` — **not** `dirty && !saving`.
   - On save success, navigate via `guard.done(() => router.push(...))` so the guard does not re-arm during async navigation and pops its spare history entry cleanly.
   - Include **every** editable control in `dirty` (selects, sliders, number fields, switches, date pickers — not just text inputs), and attach `useLeaveGuard` to code/JSON editor tabs as well.
3. **Shape-matched `loading.tsx` skeletons:** Always pass `variant="form"` on create/edit/settings `loading.tsx` routes and `variant="detail"` on detail `loading.tsx` routes (`PageSkeleton` defaults to a list-table layout).
4. **Abort-safe refetches & mutation sync:**
   - Track an `AbortController` or monotonic request counter across manual refreshes, retries, and post-mutation reloads so older in-flight responses can never overwrite newer filter/tab queries.
   - Always wrap `NotificationsBell` `onMarkRead` / `onMarkAllRead` writes in `try/catch` with error toast feedback.
   - Update local client state from mutation responses (or sync when `router.refresh()` updates initial props) instead of leaving stale `useState(initial)` snapshots.
5. **Multi-tab form validation & contract parity:**
   - When multiple tabs share one draft and `FormBar`, surface validation errors for fields on inactive tabs in `FormBar` `errors` (or switch/badge the offending tab) so clicking Save never fails silently.
   - Keep client input constraints (`min`/`max`, char limits, helper copy) strictly aligned with backend validation rules.
6. **Drawer / Sheet lifecycle & effect deps:**
   - Never conditionally return `null` around `<Sheet>` (`if (!selected) return null`) or key `<Sheet>` on `selected?.id` — keep the last-selected item mounted while `open={false}` so the 200ms exit transition finishes cleanly.
   - Key a drawer's detail-fetch `useEffect` on `[open, selectedId]` (primitive ID), never `[open, selectedObject]`, so saving does not trigger a redundant refetch that clobbers subsequent edits.
7. **Kit props & React 19 RSC 404 pattern:**
   - `EntityChip` uses `children` for its label (not `label`) and pairs with `defineEntities()`.
   - `DateField` shows `placeholder` when controlled `value === ""`; for optional dates that need clearing, add an adjacent accessible clear button (`aria-label="Clear <field>"`).
   - React 19's `react-hooks/error-boundaries` lint rule forbids returning JSX inside `try/catch` in Server Components: fetch inside `try`, call `notFound()` on 404 in `catch`, and return JSX **after** the `try/catch` block.

---

## 6. Downstream App Cleanup Checklist

When replacing the template showcase/demo with a real product at `/`, remove **all** template demo artifacts so tests, E2E, and scripts stay green:

1. Delete showcase & demo source: `app/(docs)/`, `app/demo/`, `app/mock-backend/`, `components/docs/`, `components/examples/`, `lib/demo-*.ts`.
2. Delete demo-coupled unit tests: `tests/demo-store.test.ts`, `tests/neutrality.test.ts`.
3. Remove unused `shiki` from `package.json` (and lockfile) if not used outside docs.
4. Update `package.json` `dev` and `serve` scripts away from the deleted `/mock-backend` default URL and `SHOWCASE_MOCK=1`.
5. Update `e2e/{a11y,layout,row-centring,themes}.spec.ts` to target your real app routes instead of `/demo/*` and docs routes.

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

For UI/layout/theme changes, also run `npm run e2e` and inspect affected routes in a real browser across desktop (`1440×900`, sidebar expanded & collapsed), narrow desktop (`1200×800`), and mobile (`390×844`) in both Light and Dark mode.
