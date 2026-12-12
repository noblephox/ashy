# UI/UX & Engineering Research: `shadcnuikit.com` Products Dashboard vs. Ashy

> **Reference inspected:** `https://shadcnuikit.com/dashboard/pages/products` (live DOM, CSS, interaction flows, Light & Dark modes, sidebar navigation, and Customize drawer)  
> **Audited target (read-only):** `ashy` (`Next.js 16.4.6`, `React 19.3.1`, `Tailwind CSS 4.3.3`, `@base-ui/react 1.9.0`, `@tanstack/react-table 9.2.8`)  
> **Goal:** Understand *why* `shadcnuikit.com` feels noticeably cleaner, smoother, and more refined across **(1) structured filters**, **(2) table/filter animations & tactile feel**, and **(3) switching between layouts/routes** — diagnose what `ashy` did wrong (and what `ashy` already does right), and specify concrete fixes for `ashy`.

---

## Executive Summary

The smoothness of `shadcnuikit.com/dashboard/pages/products` does **not** come from heavy spring physics or Framer Motion magic — in fact, adding/removing filter chips, sorting rows, and switching sidebar active items are **instant** (zero layout-animation JS). Instead, the superior feel comes from **four compounding architectural choices**:

1. **Progressive-disclosure structured query filters (ReUI `@reui/filters` + `@reui/cascader`)**: At rest, the toolbar is one quiet `Filters` button and one `Columns` button inside the table card. Active filters become compact 4-segment pills (`Field | Operator | Value | ⋮`) with an auto-advancing `Attribute → Operator → Value` flow, explicit operators (`is any of`, `is between`, `is empty`), `Negate`/`Duplicate`/`Remove`, and roving keyboard navigation. Crucially, ReUI ships a **Base UI flavor** that maps directly onto `ashy`'s `@base-ui/react` + TanStack Table v9 stack.
2. **Snappier micro-timings + unmistakable tactile feedback**: Popovers animate in **`100ms`** with **`8px`** directional travel from the exact anchor origin (vs. `ashy`'s slower `150ms` + `4px`), buttons have a subtle **`1px` press depression** suppressed on popup triggers (`active:not-aria-[haspopup]:translate-y-px`), every table row has soft hover feedback (`hover:bg-muted/50`), and key table chrome (`Filters`, `Columns`, checkboxes) is immediately visible instead of hidden behind right-click gestures.
3. **Zero mid-animation layout thrashing**: Collapsing the sidebar (`256px ↔ 66px`) glides effortlessly because the table uses pure CSS `overflow-x-auto`. By contrast, `ashy`'s `200ms` sidebar animation fires **4+ `ResizeObserver`s every frame**, including `useTableColumnBudget` calling `getComputedStyle(document.documentElement).fontSize` (synchronous style recalculation), rewriting an inline `<style>` tag, and mounting/unmounting table columns mid-slide.
4. **Cohesive `inset` shell & frictionless route switching**: `shadcnuikit.com` frames `<main>` inside a persistent `variant="inset"` rounded canvas with collapsible nested sidebar groups (`SidebarMenuSub`) and an immediate `2px` `#nprogress` bar on route clicks. `ashy` hardcodes flat `variant="sidebar"` (even though `components/ui/sidebar.tsx` already implements `inset` and `SidebarMenuSub`), disables viewport prefetching on sidebar links (`IntentLink`), penalizes `>= 150ms` loads with a `400ms` `PageFrame` skeleton ghost-hold (`160ms` load → `550ms` felt latency), and unmounts the entire `AppShell` when crossing between `/demo/*`, `/`, and `/studio`.

---

## 1. Filters: Logic, Anatomy, State Machine & How to Build Them

### 1.1 What `shadcnuikit.com` Actually Uses

Live DOM inspection (`data-slot="filters"`, `data-slot="filter-chip"`, `data-slot="cascader-panel"`, `data-slot="cascader-item"`, `data-slot="filter-editor"`, `data-rule-id`, `data-incomplete`, `Negate`/`Duplicate`/`Remove`) confirms the page uses **ReUI's Filters architecture** (`@reui/filters` + `@reui/cascader`) styled with Tailwind CSS v4.

- **Headless core separation**: Query model, operator registry, arity rules, draft state, and i18n live in headless modules (`filters-types`, `filters-query`, `filters-operators`, `filters-draft`, `filters-lib`, `filters-context`) decoupled from the popover/chip UI.
- **Query model**: A structured rule list / boolean query tree (`FilterQuery`) where each rule has `{ id, field, operator, values, negated? }` — trivially compilable into both TanStack Table v9 client filters and server API query parameters.
- **Stack alignment with Ashy**: `shadcnuikit.com` actually runs a hybrid (Base UI IDs/attributes on `cascader-*` + Radix UI on popovers/dropdowns). Because ReUI provides a full **Base UI** implementation (`@base-ui/react`), `ashy` can adopt the pattern natively without adding Radix UI.

### 1.2 Anatomy of the Filter Bar & Filter Chip

At rest (`data-empty="true"`), the toolbar renders a single `[Filters]` button on the left and `[Columns]` on the right inside the table card header (`min-h-14 border-b px-4 py-3`). Once rules are added, `gap-0` switches to `gap-2` (`8px`), chips wrap naturally, `[Filters]` follows the last chip, and a `[Clear]` button (`ms-auto`) appears before `[Columns]`.

Each active rule is a **4-segment joined `ButtonGroup`** (`data-slot="filter-chip"`, height `32px` / `h-8`, outer corners `rounded-lg`, zero internal gaps, shared `1px` vertical dividers via `[&>*:not(:first-child)]:border-l-0 [&>*:not(:first-child)]:rounded-l-none [&>*:not(:last-child)]:rounded-r-none`):

```text
┌──────────────┬───────────────┬──────────────────────┬───┐
│ ◎ Status     │  is any of    │  ● Out of stock      │ ⋮ │
│ (Segment 1)  │  (Segment 2)  │  (Segment 3)         │(4)│
└──────────────┴───────────────┴──────────────────────┴───┘
```

| Segment | Element & `data-slot` | Visual Role & Styling | Interaction |
|---|---|---|---|
| **1. Field** | `<div>` (`cursor-default`) | `16px` icon + field name, `text-sm font-medium`, `px-2.5`, `bg-background dark:bg-input/30` | Static anchor — **never disappears**, so the user always knows *which* attribute is filtered. |
| **2. Operator** | `<button data-slot="popover-trigger">` | `text-muted-foreground` (or `text-foreground` when `"Select condition"`), `hover:bg-accent` | Opens operator list for that field type. Changing operator coerces/preserves values cleanly. |
| **3. Value** | `<button data-slot="popover-trigger">` | `text-muted-foreground` placeholder (e.g. `any status`) → `text-foreground` when set; multi-select status shows overlapping `10px` dots (`ring-2 ring-background -ml-1`) + `tabular-nums` count | Opens type-specific `data-slot="filter-editor"` popover. **Omitted from DOM** when operator arity is `none` (`is empty` / `is not empty`). |
| **4. Actions** | `<button data-slot="dropdown-menu-trigger">` | `size-8` (`32×32px`), `⋮` (`EllipsisVertical`), `hover:bg-muted aria-expanded:bg-muted` | Opens compact menu: **Duplicate** (`Copy`), **Negate** (`ArrowLeftRight`), **Remove** (`Trash2`, `destructive`). |

### 1.3 The Auto-Advancing State Machine (Why It Feels Effortless)

Adding a filter requires **zero wasted clicks or manual popover hunting**:

1. **Pick Attribute**: Click `Filters` → searchable `224px` (`min-w-56`) cascader popover (`Search attributes...`) listing all 6 fields (`Search`, `Status`, `Category`, `Price`, `Stock`, `Rating`).
2. **Create Incomplete Chip & Auto-Open Operator**: Selecting `Status` inserts a chip with `data-incomplete="true"` showing `◎ Status | Select condition | ⋮` and **immediately opens the Operator popover** anchored to Segment 2.
3. **Select Operator & Auto-Open Value**: Picking `is any of` clears `data-incomplete`, renders Segment 3 (`any status`), and **immediately opens the Value popover** anchored to Segment 3.
4. **Apply Semantics by Editor Type**:
   - **Single-select (`is`, `is not`)**: Click option → applies immediately and **auto-closes** popover.
   - **Multi-select (`is any of`, `is none of`)**: Click option → applies immediately, shows trailing checkmark (`lucide-check`), and **stays open** for additional picks.
   - **Text / Single Number (`contains`, `equals`, `>`, `<`, etc.)**: Input (`h-8`) + inline `Apply` (`✓`) & `Discard` (`×`) icon buttons in a `ButtonGroup`. Typing does **not** thrash the table on every keystroke; commits on `Enter` or `Apply`.
   - **Numeric Range (`is between`, `is not between`)**: Two number inputs (`<Field> from` `to` `<Field> to`) + explicit `Discard` / primary `Apply` footer.
   - **Nullary (`is empty`, `is not empty`)**: Operator arity is `none` → removes Segment 3 immediately and filters right away.

### 1.4 Operator Matrix & Value Coercion Rules

| Field Type | Operators | Value Coercion on Operator Switch |
|---|---|---|
| **Select / Multi-select** (`Status`, `Category`) — *6 ops* | `is`, `is not`, `is any of`, `is none of`, `is empty`, `is not empty` | `is any of` (`["Active", "Out of stock"]`) → `is` keeps first item (`["Active"]`). `→ is empty` hides Value segment without losing rule identity. |
| **Text** (`Search`) — *8 ops* | `contains`, `does not contain`, `starts with`, `ends with`, `is`, `is not`, `is empty`, `is not empty` | Preserves string value across text operators; hides Value segment on empty/not-empty. |
| **Numeric** (`Price`, `Stock`, `Rating`) — *10 ops* | `equals`, `does not equal`, `is greater than`, `>=`, `is less than`, `<=`, `is between`, `is not between`, `is empty`, `is not empty` | `is between` (`[20, 100]`) → `equals` preserves lower bound (`[20]`). |
| **Negate action (`⋮`)** | Semantic inverse pairs: `is ↔ is not`, `is any of ↔ is none of`, `contains ↔ does not contain`, `equals ↔ does not equal`, `is between ↔ is not between`, `is empty ↔ is not empty` | Flips operator in 1 click while keeping all selected values intact. |

**Keyboard ergonomics:** The container uses `role="toolbar" aria-orientation="horizontal"`, and each `filter-chip` has `data-index` + `tabIndex={-1}` for **roving focus** (`ArrowLeft`/`ArrowRight`/`Home`/`End` between chips, `Delete`/`Backspace` to remove focused chip, `Escape` to dismiss popovers).

### 1.5 Diagnosis: What `ashy` Currently Does vs. What Went Wrong

| Aspect | `shadcnuikit.com` (ReUI Filters) | `ashy` (`components/kit/filter-bar.tsx`, `multi-select.tsx`, `select-field.tsx`, `date-range-field.tsx`) | Diagnosis in `ashy` |
|---|---|---|---|
| **Resting density** | 1 `Filters` button (progressive disclosure) | Search (`312px`) + **every** filter pill always visible (`items-screen.tsx:405-536` shows 7 controls at once) | **Visual noise & wrapping**: 5–6 filters wrap to 2 rows at `1024–1280px` even when 0 filters are active. |
| **Active pill identity** | Keeps `[Icon + Field Name | Operator | Value | ⋮]` | Replaces label with value (`◎ Degraded +1 ×` at `multi-select.tsx:532`, `select-field.tsx:275`) | **Ambiguous at a glance**: user must decode a `14px` icon to tell whether `"Compute"` is Category, Group, or Owner. |
| **Sibling reflow** | Adding a chip appends at the end; existing chips stay stable | Unset pills (`min-w-[104px]`) suddenly widen when set (`Updated` → `10–18 Nov 2026`), pushing sibling pills sideways or wrapping them | **Reflow jitter**: forced the `FrozenOnClosePositioner` workaround (`popover.tsx:35-72`) just to stop closing popovers from teleporting sideways. |
| **Reset button layout** | Inline `Clear` (`ms-auto`) beside `Columns` | `absolute top-0 right-0 w-20` with `sm:pr-22` on the entire bar (`filter-bar.tsx:215, 258-283`) | **88px dead right gutter** on row 2+ (`ISSUES.md` FIX-026 left-open). |
| **Operators & types** | Text, Select, Multi-select, Numeric/Range, Date, Boolean + 25 operators + Negate + Duplicate | Only Search, Select/Multi-select (`Any/All` only on multi-valued tags), DateRange, Boolean toggle. **No negation (`is not` / `is none of`), no numeric/range, no `is empty`** | **Under-powered for admin/ops querying**: operators cannot exclude noisy statuses (`Status is not Paused`) or filter numeric metrics (`Latency > 500`, `CPU between 70 and 95`). |
| **Screen boilerplate** | Declarative `fields: FilterFieldConfig[]` schema | Every screen manually wires `picksOf`, `activeFilters` sums, `id`, `labelledBy`, `onClear`, `page: "1"` (`items-screen.tsx:365-536` = 130+ lines) | **High boilerplate & fragile serialization**: comma-joined `next.join(",")` breaks if any option value contains a comma. |
| **Listbox & mobile UX** | Unified cascader listbox; multi-select stays open | `MultiSelect` and `SelectField` duplicate hand-rolled `Popover + <ul>` listboxes (`FIX-009`); inside mobile drawer (`FilterSheetContext`), picking 1 option **closes** `MultiSelect` (`multi-select.tsx:300`) | **Duplicated code + tedious mobile multi-select** (2 taps per option). |

### 1.6 How to Create Filters Like These in `ashy`

`ashy` already has the hardest infrastructure (`@base-ui/react`, `ButtonGroup` in `components/ui/button-group.tsx`, `useSearchState`, `lib/facets.ts` cross-facet counting, and semantic OKLCH tokens). Build a new **`components/kit/query-filters/`** family (or evolve `FilterBar` with an opt-in `fields` schema) combining ReUI's UX with `ashy`'s strengths:

1. **Core Schema & Headless Engine (`lib/filter-engine.ts`)**:
   ```ts
   export type FilterFieldKind = "text" | "select" | "multiselect" | "number" | "date" | "boolean"
   export type OperatorArity = "none" | "single" | "multi" | "range"

   export type FilterOperatorDef = {
     id: string                     // "is" | "is_not" | "any_of" | "none_of" | "gt" | "between" | "empty" ...
     label: string                  // "is any of"
     arity: OperatorArity
     negatesTo?: string             // "any_of" <-> "none_of"
   }

   export type FilterRule = {
     id: string
     field: string
     operator: string | null        // null => data-incomplete="true"
     values: unknown[]
   }
   ```
   - Implement `coerceValues(prevValues, nextArity)` (`multi → single` keeps `[v[0]]`; `range → single` keeps `[v[0]]`; `* → none` keeps `[]`), `negateRule(rule)`, `compileClientFilter(rules, row)` for `DataTable`, and compact URL serialization (e.g. `?f=status:any_of:degraded|failed;cpu:between:70..95` with URI-escaped tokens instead of raw commas) wired into `useSearchState`.
2. **Base UI `FilterChip` (`components/kit/query-filters/filter-chip.tsx`)**:
   - Compose on `ashy`'s existing `components/ui/button-group.tsx` (`h-8 rounded-lg`, `border-input`, `bg-card dark:bg-input/30`, semantic tokens only — zero raw Tailwind palette colors!).
   - Keep `ashy`'s **cross-facet counts** (`lib/facets.ts`) inside the Select/Multi-select `FilterEditor` — this makes `ashy`'s version *strictly better* than `shadcnuikit.com` (which shows no facet counts).
   - Wire `autoOpenStage: "operator" | "value" | null` via controlled Base UI `<Popover open={...}>` so adding an attribute glides `Filters → Operator → Value` seamlessly.
   - Keep `SearchInput` optionally pinned at the start of the bar for instant `/` global search (ops workflows still benefit from 1-keystroke search), while tucking secondary dimensions (`Status`, `Category`, `Owner`, `Tags`, `Updated`, `Latency`, `CPU`) behind `[+ Filters]` (or allowing 1–2 pinned primary filters + `[Filters]` for the rest).
3. **Unify Listboxes (`FIX-009`)**: Replace the duplicated hand-rolled `<ul role="listbox">` inside `MultiSelect` and `SelectField` with one shared Base UI `Combobox`/`List` primitive used by both form fields and `FilterEditor`.

---

## 2. Table & Filters: Why Animations & Feel Are So Smooth (And How to Match It in Ashy)

### 2.1 Dissecting the Actual Animations on `shadcnuikit.com`

A crucial discovery from live inspection: **`shadcnuikit.com` is NOT animating everything.** It is ruthlessly selective — animating **entry/exit of floating overlays and micro-hover/press states**, while keeping **data mutations and chip additions instant**:

| Interaction | `shadcnuikit.com` Exact Mechanics | `ashy` Current Mechanics | Perceived Difference |
|---|---|---|---|
| **Popover / Menu open & close** | **`100ms`** (`duration-100`), `origin-(--radix-popover-content-transform-origin)`, `fade-in-0 zoom-in-95` + **`8px` directional slide** (`slide-in-from-top-2`) | **`150ms`** (`duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]`), `origin-(--transform-origin)`, `scale-95 opacity-0` + **`4px` slide** (`-translate-y-1`) (`popover.tsx:117`) | `100ms` + `8px` feels crisp, springy, and immediate; `150ms` + `4px` reads noticeably softer/slower when chaining `Filters → Operator → Value` popovers rapidly. |
| **Button press feedback** | `transition-all` + **`active:not-aria-[haspopup]:translate-y-px`** (1px tactile dip on real action buttons; deliberately disabled on popover triggers so menus don't jitter) | `transition-[color,background-color,border-color,box-shadow,opacity] duration-150`, **deliberately zero `:active` press scale or translate** (`button.tsx:6`, `DESIGN_GUIDELINES.md:276`) | `shadcnuikit` buttons feel physical and responsive; `ashy` buttons feel static/flat on click. |
| **Table row hover & cursor** | **Every body row** has `transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted` | Plain rows have **no hover** (`table.tsx:111-125`). Even clickable `.row-host` rows **force `cursor: default`** (`kit.css:693-696`). | Scanning wide rows in `shadcnuikit` is effortless because hover tracks your eye across columns; in `ashy`, unhovered rows feel dead and clickable rows lack pointer affordance. |
| **Checkbox hit target** | `size-4 rounded-[4px]` with generous invisible hit-slop (`after:absolute after:-inset-x-3 after:-inset-y-2`) + `transition-colors` | Hidden until right-click Select Mode; animates column width via `@property --select-col` (`0.25rem → 2.5rem`, `150ms`, `kit.css:927-967`) and truncates wrapped cells (`kit.css:1051-1069`) | `shadcnuikit` checkboxes are 1-click discoverable with zero table jump; `ashy`'s right-click-only Select Mode is clever visually, but invisible to users and shifts every column sideways on entry. |
| **Row density & hierarchy** | **`61px` rows** (`td: px-2 py-3`), integrated `36px` thumbnail + **2-line primary cell** (`font-medium` title + `text-xs text-muted-foreground` SKU), bold price, star + `tabular-nums` rating, bordered dot Status pill | **`44px` rows** (`--row-h: 2.75rem`), single-line `NameLine` truncation, no thumbnail/subtitle rhythm, `StatusBadge` pill | `shadcnuikit` breathes; generous row padding + clear primary/secondary typographic contrast makes the table feel "pretty" before anything even moves. |
| **Toolbar framing** | Integrated inside the table card (`rounded-xl ring-1 ring-foreground/10`) with a hairline `border-b` (`min-h-14`), holding `Filters` (left) and `Columns` (right), plus `border-t` pagination footer | Floating `TableStrip` `8px` **above** the `.surface` card, `TableFooter` `8px` **below**, and **no visible `Columns` button** (`sr-only` unless keyboard/touch, `columns-menu.tsx:464-501`) | Framing toolbar + table + pagination inside one unified card gives strong visual containment and eliminates the "disconnected strips floating above/below a box" feeling. |
| **Filter chip addition/removal** | **Instant** mount/unmount (no JS layout spring, no shifting existing chips left/right) | **Instant** value swap inside an existing pill, which **changes the pill's width** and pushes/wraps every sibling pill to its right | Changing width of pill #1 in `ashy` shifts pills #2–#6 horizontally — the eye reads horizontal reflow of neighboring controls as jank! Appending a new chip at the end in `shadcnuikit` keeps existing chips anchored in place. |
| **Customize Drawer** | Vaul drawer `transition: transform 500ms cubic-bezier(0.32, 0.72, 0, 1)` (iOS-style long decelerating tail) | `Sheet`/`Drawer` locked at `200ms cubic-bezier(0.22, 1, 0.36, 1)` | The `0.32, 0.72, 0, 1` curve feels silky on large moving surfaces (drawers/sheets), while `100ms` feels snappy on tiny surfaces (popovers/menus). `ashy` uses one single curve and narrow `120–200ms` window for everything. |

### 2.2 Specific Things `ashy` Did Wrong (Table & Filter Feel)

1. **One-size-fits-all timing flattens motion hierarchy**: `ashy` runs popovers (`150ms`), row hovers (`150ms`), buttons (`150ms`), and drawers (`200ms`) on almost the same speed (`DESIGN_GUIDELINES.md:268-276`). Great UI motion separates **scales**:
   - Micro overlays (popovers, dropdowns, tooltips): **`100–120ms`** (snappy, never laggy during rapid chained clicks).
   - Surface hovers / focus / toggles: **`120–150ms`**.
   - Macro containers (sheets, drawers, sidebars): **`250–350ms`** with an iOS-like ease-out tail (`cubic-bezier(0.32, 0.72, 0, 1)`).
2. **Over-restrained tactile suppression**: Forcing `cursor: default` on clickable rows (`app/kit.css:693-696`), disabling hover on non-link rows (`components/ui/table.tsx:111-125`), and forbidding `:active` press feedback on buttons (`DESIGN_GUIDELINES.md:276`) make the UI feel sterile rather than responsive.
3. **Hidden core table affordances**: Hiding `Columns` behind header right-click and bulk selection behind row right-click (`columns-menu.tsx:464-501`) violates desktop muscle memory. Users expect a quiet `Columns` button in the table toolbar and discoverable row checkboxes when bulk actions exist.
4. **Heavy JS width-estimation & `<style>` injection on every table**: `DataTable` (`data-table.tsx:621-655`) and `ListTable` (`list-table.tsx:471-487`) duplicate ~2,424 lines (`FIX-006`), execute `column.cell(row)` up to 200 times inside `useMemo` to guess pixel widths, and inject a runtime `<style>` tag to enforce `table-fixed` + `@container/table` math. In `ListTable`, navigating to a page with a longer name still widens columns unexpectedly (`FIX-036`).
5. **Uncapped `PopoverContent` height & fragmented widths (`FIX-044`, `FIX-015`)**: `components/ui/popover.tsx:117` still omits `max-h-(--available-height)` and defaults to `w-72`, overridden 7 different ways across consumers.
6. **Dead `<ViewTransition default="none">` wrappers**: 10 overlay primitives wrap portals in React `<ViewTransition default="none">` (`popover.tsx:98`, `dropdown-menu.tsx`, `dialog.tsx`, etc.), adding wrapper overhead while `next.config.ts` does not enable `experimental.viewTransition`.

### 2.3 How to Create That Smooth, Pretty Feel in `ashy`

- **Tune motion by physical scale**:
  - Change `PopoverContent`, `DropdownMenuContent`, `SelectContent`, and `ComboboxContent` to **`duration-100`** (`100ms`) with **`6px`–`8px` directional travel** (`-translate-y-1.5` or `-translate-y-2`) and `origin-(--transform-origin)`.
  - Add subtle tactile press to `Button` (`components/ui/button.tsx:6`): `active:not-aria-[haspopup]:not-disabled:not-aria-disabled:translate-y-px` — instant physical confirmation without jittering menu triggers.
  - Upgrade `Sheet` / `Drawer` panel slide to `duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]` so large panels feel weighted and silky.
- **Restore table responsiveness & visual polish**:
  - Enable subtle row hover (`hover:bg-table-tint`) on **all** data table rows (aids horizontal eye-tracking across wide rows) and restore `cursor: pointer` on `.row-host` clickable rows.
  - Offer an **integrated card-toolbar table layout** (`Toolbar` with `Filters` left + `Columns` right separated by `border-b`, and `TableFooter` separated by `border-t` inside `.surface`) as the default or opt-in variant.
  - Give rows breathing room (`48px`–`56px` option for rich entity rows with icon/avatar + 2-line `title` / muted `id` hierarchy instead of cramming `NameLine` onto one `44px` line).
  - Surface a subtle `Columns` button in the toolbar (keeping right-click header menu as a power-user bonus) and allow visible checkboxes (`selectionMode="always"` as default on bulk-action tables, with generous hit-slop `after:-inset-x-3 after:-inset-y-2`).
- **Fix `PopoverContent` at the owner (`FIX-044` / `FIX-015`)**: Add `max-h-(--available-height) overflow-y-auto` (or inner scroll viewport) and standardize width variants (`fit`, `trigger`, `fixed`) instead of `w-72`.
- **Consolidate `DataTable` + `ListTable` (`FIX-006`)** and remove dead `<ViewTransition default="none">` wrappers until `viewTransition` is actually adopted.

---

## 3. Switching Between Layouts & Navigation: Why It Feels Effortless vs. Ashy

"Switching between layouts" shows up in **three distinct ways** on `shadcnuikit.com` — and all three directly contrast with pain points in `ashy`:

### 3.1 Dimension A: Switching Pages / Views in the Sidebar (e.g., `Product List` ↔ `Product Detail` ↔ `Order List`)

Looking closely at the sidebar transition between `Product List` and `Product Detail`:

- **What `shadcnuikit.com` does right**:
  1. **One persistent `inset` shell across all dashboards**: Switching between `Product List`, `Product Detail`, `Add Product`, `Order List`, and `Classic Dashboard` keeps the exact same `<SidebarProvider>`, sidebar DOM, and `<main data-slot="sidebar-inset">` mounted — zero shell flash, zero header height jump, zero sidebar reset.
  2. **Immediate visual feedback on both hover and click**: Hovering `Product Detail` while `Product List` is active immediately illuminates it with the warm `--sidebar-accent` pill (`hover:bg-sidebar-accent data-active:bg-sidebar-accent`), and clicking triggers a crisp **`2px` `#nprogress` bar** (`background: var(--primary)`) along the top edge. The eye sees instant acknowledgement without the page flickering white or flashing a skeleton.
  3. **Collapsible nested sidebar hierarchy**: `E-commerce` expands/collapses (`Collapsible` + `SidebarMenuSub` with a clean `border-l border-sidebar-border` guide line and `200ms` rotating chevron), letting dense multi-screen sections stay organized without crowding the rail.
  4. **Zero artificial dwell delay**: When the client route resolves, content swaps directly without holding an artificial `400ms` ghost skeleton over the new screen.

- **What `ashy` did wrong**:
  1. **Cross-section `AppShell` teardown**: `app/demo/(ashy)/layout.tsx`, `app/(docs)/layout.tsx`, and `app/studio/layout.tsx` each mount their own `<AppShell>`. Navigating from Demo → `"Kit docs"` (`/`) unmounts and remounts the entire shell (`SidebarProvider`, `PageFrame`, `NavTrailRecorder`, header, sidebar), visibly snapping the shell (`collapsible="icon"` → `"offcanvas"`, `contained={true}` → `false`).
  2. **Disabled viewport prefetching on sidebar nav (`IntentLink`)**: `ShellNav` (`components/kit/shell-nav.tsx:150`) uses `IntentLink` (`components/kit/row-link.tsx:16-41`), which sets `prefetch={false}` until mouseenter. Quick clicks from the sidebar frequently hit cold RSC fetches instead of warm prefetched routes! (Viewport prefetch suppression makes sense for 50 polled table row links, **not** for 10 static sidebar section links.)
  3. **Artificial `400ms` dwell penalty in `PageFrame` (`components/kit/page-frame.tsx:15, 156-223`)**:
     - If a route takes `160ms` (just past `SKELETON_REVEAL_MS = 150ms`), `PageFrame` clones `PageSkeleton` into `[data-slot="page-ghost"]`, **locks the already-loaded real page invisible for another `390ms`** (`MIN_SKELETON_DWELL_MS = 400ms`), and then fades for `150ms` — turning a `160ms` navigation into **`550ms` of perceived sluggishness**.
     - On `<150ms` loads, `page-frame.tsx:160` forces a synchronous layout reflow (`void body.offsetWidth`) to restart `.animate-page-enter`.
     - On `DocsLayout` (`contained={false}`), `page-frame.tsx:170` (`if (frame.dataset.slot !== "page") return`) silently skips the cross-fade completely.
     - On cached/slow transitions, there is **no top progress bar** (`#nprogress` equivalent) to signal in-flight navigation while the old page stays on screen.
  4. **Flat 1-level `ShellNav`**: `components/ui/sidebar.tsx:745-800` already implements `SidebarMenuSub` / `SidebarMenuSubButton`, but `ShellNav` (`shell-nav.tsx:32-50`) ignores it and only renders flat groups.

### 3.2 Dimension B: Switching Sidebar Layout State (`Expanded 256px` ↔ `Collapsed Icon Rail`) & Shell Framing (`inset` vs `sidebar`)

- **What `shadcnuikit.com` does right**:
  1. **`variant="inset"` visual depth**: The sidebar sits on the darker canvas (`bg-sidebar`), while `<main data-slot="sidebar-inset">` is a rounded elevated card (`rounded-xl`, `6px` margin, subtle ring) containing its own top bar. Collapsing the sidebar (`256px → 66px`) smoothly expands that rounded workspace card (`x: 256px → 72px`) in `200ms`.
  2. **Zero per-frame JS work during the `200ms` slide**: Because the Products table uses pure CSS `overflow-x-auto` (`data-slot="table-container"`), changing `<main>`'s width during the `200ms` sidebar animation does **not** run React state updates, style recalculations, or DOM column add/remove.

- **What `ashy` did wrong (Major Jank Root Cause!)**:
  1. **4+ simultaneous `ResizeObserver`s firing on EVERY frame of the `200ms` sidebar transition**:
     - `useTableColumnBudget` (`hooks/use-table-column-budget.ts:60-97`) observes the table container on every width change and calls **`getComputedStyle(document.documentElement).fontSize`** (forcing a synchronous style recalculation inside the animation frame!) + runs `resolveTableColumnBudget`. Worse, the moment the sliding width crosses a column priority threshold (`600px / 840px / 1080px` or `revealPx`), it triggers a React re-render, regenerates the inline `<style>` block, and **abruptly mounts/unmounts entire `<th>`/`<td>` columns mid-slide**!
     - Simultaneously, `Table` (`components/ui/table.tsx:20-36`) measures `scrollWidth`/`clientWidth` every frame, `ShellScrollReset` (`shell-nav.tsx:476-489`) measures `offsetWidth - clientWidth` on `#main`, and `TabsList` (`components/ui/tabs.tsx:103-121`) toggles `data-resizing="true"`.
  2. **`variant="inset"` and `variant="floating"` are built but locked away**: `components/ui/sidebar.tsx:256-278` already contains full styling for `inset` and `floating` sidebars, yet `AppShell` (`app-shell.tsx:141`) hardcodes `<Sidebar collapsible={collapsible}>` (defaulting to flat edge-to-edge `variant="sidebar"` with a stark `1px` seam).
  3. **Hard remount across the `768px` breakpoint (`components/ui/sidebar.tsx:209`)**: Switching between `<Sheet>` and desktop `<div>` unmounts and remounts `ProductMark`, `ShellNav`, and `SidebarFooter`.

### 3.3 Dimension C: Runtime Appearance & Layout Customization (`Customize` Drawer vs. `ThemeSwitcher`)

- **What `shadcnuikit.com` does right**:
  - A smooth right-hand Vaul drawer (`w-80`, `500ms cubic-bezier(.32,.72,0,1)`) lets operators customize not just colors, but **physical layout proportions**: **Scale** (`XS` / Default / `LG`), **Radius** (`SM` / `MD` / `LG` / `XL`), **Body Font** (7), **Display Font** (8), **Theme Color** (18), **Chart Colors** (18), and **Light/Dark Mode**, plus `Random` & `Reset to Default`.
- **What `ashy` does & where it falls short**:
  - `ashy`'s `ThemeSwitcher` (`components/kit/theme-switcher.tsx`) is remarkably deep on **color science** (12 OKLCH accents × 3 intensities × 28 bases × 7 contrast steps, WCAG-tested!), but offers **zero layout/geometry controls** — no shell variant (`sidebar` / `inset` / `floating`), no density/scale, no radius control, and no font pairing.
  - `withInstantThemeSwitch` (`components/theme-provider.tsx:79-96`, `kit.css:1071-1076`) strips all transitions (`* { transition: none !important }`) + forces a synchronous `getComputedStyle(root).opacity` flush so theme switches happen in 1 hard snap (good for avoiding muddy dark/light mid-frames, though it can feel abrupt when toggling small appearance tweaks if not intentional).

### 3.4 Concrete Fixes for `ashy` Layout & Navigation Switching

1. **Eliminate sidebar-collapse frame thrashing (Highest ROI smoothness win)**:
   - In `hooks/use-table-column-budget.ts`:
     - **Cache `rootFontPx`** inside the `MutationObserver` / `window.resize` listener instead of calling `getComputedStyle(document.documentElement).fontSize` inside the `ResizeObserver` callback on every animation frame.
     - **Gate column budget re-solves during sidebar transitions**: Stamp `data-sidebar-transitioning="true"` on `SidebarProvider` for the `200ms` collapse/expand window (`onTransitionStart` / `onTransitionEnd` on `sidebar-gap`), and defer `useTableColumnBudget`'s column mount/unmount until the transition settles (or debounce by `220ms` during sidebar toggle) so the sidebar glides at a locked 60fps and columns never pop in/out mid-slide.
2. **Make sidebar navigation feel instantaneous**:
   - In `components/kit/shell-nav.tsx:150`: Use standard Next.js `<Link prefetch={null}>` (default viewport prefetch) for the ~10 static sidebar links instead of `IntentLink` — keep `IntentLink` strictly for polled table rows (`RowLink` / `EntityChip`).
   - Add a **lightweight `2px` top route progress bar** (accent `--primary`, delayed `80ms` so instant routes stay silent, visible immediately for any real network hop) in `AppShell`.
   - Reduce `PageFrame`'s `MIN_SKELETON_DWELL_MS` from `400ms` → **`200–250ms`** (or skip ghost-hold when the skeleton was only visible `< 50ms` after `150ms` reveal) so a `160ms` route doesn't artificially stall for half a second; remove the `frame.dataset.slot !== "page"` skip so `DocsLayout` gets consistent transitions.
   - Where sections share the same app (e.g. Demo + Docs/Studio switcher), hoist persistent shell state or enable Next.js `experimental.viewTransition` so shell transitions don't hard-flash.
3. **Unlock `AppShell` layout richness already sitting in `sidebar.tsx`**:
   - Expose `variant?: "sidebar" | "inset" | "floating"` on `AppShell` (defaulting to or showcasing `"inset"` for the modern framed workspace look) and wire `SidebarMenuSub` + `Collapsible` into `ShellNav` for nested nav groups (with `200ms` chevron rotation and vertical `border-l` guide line).
   - Add **Radius** (`0`, `0.375rem`, `0.625rem`, `0.875rem`) and **Density / Scale** (`compact`, `default`, `comfortable`) tokens + optional **Shell Variant** (`sidebar` / `inset`) into `ThemeSwitcher` (optionally housed in a silky `Sheet`/`Drawer` on `300ms cubic-bezier(0.32, 0.72, 0, 1)`).

---

## 4. What `ashy` Actually Does *Better* (Keep These!)

Before copying `shadcnuikit.com` blindly, preserve the real engineering advantages `ashy` already has:

- **Single primitive stack (`@base-ui/react`)**: `shadcnuikit.com` mixes Base UI and Radix UI in the same page (two positioning/focus systems, larger bundle). `ashy` is 100% Base UI — adopt ReUI's **Base UI** filter flavor so `ashy` stays unified.
- **Semantic OKLCH token discipline & WCAG contrast proofs**: `shadcnuikit.com` hardcodes raw Tailwind colors (`bg-emerald-500`, `text-amber-600`, `fill-amber-400`). `ashy`'s semantic tones (`--ok`, `--warn`, `--info`, `--danger-fg`) and `tests/theme-colours.test.ts` guarantee AA contrast across all 12 accents × 28 bases × 7 contrast steps × 3 intensities.
- **Cross-facet option counts & `Any / All` engine (`lib/facets.ts`)**: `shadcnuikit.com`'s Status/Category editors show no hit counts (users can easily click into 0-result dead ends). Merging `ashy`'s self-excluding facet counts into ReUI-style `FilterEditor` popovers gives the best of both worlds.
- **URL-first state & reload resilience (`useSearchState` + SSR cookies)**: Filters, sort, page, hidden columns, page size, sidebar state, and theme survive reload and Back/Forward with scroll restoration (`nav-trail.tsx`, `SIDEBAR_AUTO_FOLD_SCRIPT`).
- **`FrozenOnClosePositioner` (`popover.tsx:35-72`) & `prefers-reduced-motion`**: Keeps exiting popovers anchored and respects reduced motion cleanly.

---

## 5. Prioritized Roadmap for `ashy`

| Priority | Initiative | Owner Files in `ashy` | Spec / Test Updates Required |
|---|---|---|---|
| **P0 (Quick Win)** | **Fix sidebar collapse 60fps jank**: cache `rootFontPx` outside `ResizeObserver`, pause/defer `useTableColumnBudget` column shedding during the `200ms` sidebar slide | `hooks/use-table-column-budget.ts`, `components/ui/sidebar.tsx` | Verify `e2e/table-resize.spec.ts` |
| **P0 (Quick Win)** | **Snappier micro-motion & tactility**: `100ms` + `6–8px` travel on popovers/menus/selects; `active:not-aria-[haspopup]:translate-y-px` on `Button`; `hover:bg-table-tint` on all table rows + `cursor: pointer` on clickable `.row-host`; `max-h-(--available-height)` on `PopoverContent` (`FIX-044`) | `components/ui/popover.tsx`, `dropdown-menu.tsx`, `select.tsx`, `combobox.tsx`, `button.tsx`, `table.tsx`, `app/kit.css` | Update `docs/DESIGN_GUIDELINES.md` §6/§7, remove dead `<ViewTransition default="none">` wrappers |
| **P1 (Core Nav)** | **Snappy route switching + `inset` shell + nested nav**: switch `ShellNav` from `IntentLink` to prefetching `<Link>`, add subtle `2px` top progress bar, trim `PageFrame` `400ms` dwell to `200ms`, expose `variant="inset"` and collapsible `SidebarMenuSub` in `AppShell`/`ShellNav` | `components/kit/app-shell.tsx`, `shell-nav.tsx`, `page-frame.tsx`, `components/ui/sidebar.tsx` | Verify `e2e/shell-navigation.spec.ts`, `e2e/shell-bars.spec.ts`, `tests/loading-anti-blink.test.tsx` |
| **P1 (Core Filters)** | **Structured progressive-disclosure `QueryFilters` (ReUI Base UI pattern)**: 4-segment `FilterChip` (`Field | Operator | Value | ⋮`), auto-advancing `Filters → Operator → Value` flow, text/select/multi-select/numeric-range/date/boolean operators + Negate/Duplicate/Remove + `lib/facets.ts` counts + safe URL encoding | New `lib/filter-engine.ts`, `components/kit/query-filters/*` (reusing `components/ui/button-group.tsx`), unify listboxes (`FIX-009`) | Update `DESIGN_GUIDELINES.md` §6, `e2e/filter-reset.spec.ts`, `e2e/filter-popups.spec.ts` |
| **P2 (Table Polish)** | **Unified table core (`FIX-006`) + discoverable toolbar**: merge `DataTable`/`ListTable` shared chrome, add integrated card toolbar (`Filters` left, visible `Columns` right, `border-b`) & optional breathable rich-row density (`52–60px` with 2-line title/subtitle) | `components/kit/data-table.tsx`, `list-table.tsx`, `columns-menu.tsx` | Update `e2e/table-rules.spec.ts`, `e2e/cell-geometry.spec.ts` |
| **P3 (Layout Customizer)** | **Extend `ThemeSwitcher` with geometry controls**: add `Radius`, `Density/Scale`, and `Shell Variant` (`sidebar` / `inset`) with silky `300ms cubic-bezier(0.32, 0.72, 0, 1)` drawer presentation | `components/kit/theme-switcher.tsx`, `components/theme-provider.tsx`, `app/themes.css` | Add persistence tests in `tests/themes.test.tsx` |
