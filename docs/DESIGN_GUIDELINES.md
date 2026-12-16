# Design & Element Styling Guidelines

This guide defines how every element in `ashy` is styled, sized, spaced, and interacted with. All rules are enforced through semantic tokens (`app/themes.css`, `app/kit.css`), shared kit primitives (`components/kit/*`), ESLint (`eslint.config.mjs`), and automated tests (`tests/`, `e2e/`).

---

## 1. Typography & Fonts

### Font Stack
Loaded in `app/layout.tsx` via `next/font/google` with both `latin` and `cyrillic` subsets:

| Role | Default Font | CSS Variable | Tailwind Class | Usage |
|---|---|---|---|---|
| Body / UI | **Inter** | `--font-sans` (`--font-inter`) | `font-sans` | Default body, labels, descriptions, table text, buttons |
| Headings | **Inter** (overridable) | `--font-heading` (`--theme-font-heading`) | `font-heading` | `PageHeader` `h1` (non-mono), `Section` `h2`, `CardTitle`, `DialogTitle`, `AlertDialogTitle`, `SheetTitle`, `EmptyTitle` |
| Monospace | **JetBrains Mono** | `--font-mono` (`--font-jetbrains-mono`) | `font-mono` | Slugs, IDs, tokens, paths, timestamps, code blocks, CodeMirror |
| Serif | System serif (overridable) | `--font-serif` (`--theme-font-serif`) | `font-serif` | Available for editorial theme overrides |

### Type Scale
| Element | Classes | Notes |
|---|---|---|
| Page title (`PageHeader` `h1`) | `font-heading text-2xl font-semibold tracking-tight` (mono: `font-mono text-xl font-semibold tracking-normal`) | Mono titles automatically set `translate="no"` |
| Section heading (`Section` `h2`) | `font-heading text-base font-semibold tracking-tight` | Paired with optional title-line `note`, muted description, and right-aligned actions |
| Card / Dialog title (`h2` / `h3`) | `font-heading text-base font-medium leading-none` | `FormCard` and `ChartCard` default to `titleAs="h2"` for top-level landmark hierarchy; never use raw `<h1>` inside cards |
| Headline figure (`Stat`, `KpiCard`, `KpiStrip`) | one style, `FIGURE` in `components/kit/stat.tsx` (medium weight) | Aligned baselines across `StatGrid` |
| Body & controls | `text-sm` (`14px`) | Standard text inside forms, tables, menus, and dialogs |
| Secondary / helper / metadata | `text-xs text-muted-foreground` (`12px`) | `Definition` labels, `Stat` hints, timestamps, table headers |
| Compact tag (`Tag` inside table) | `12px` (`--tag-text: 0.75rem`), the compact badge's size | Scales automatically to `13px` outside tables |

### Numbers & Formatting
- **Never call `.toLocaleString()` in components.** Always use `lib/format.ts` (`formatNumber`, `compact`, `decimal`, `percent`, `bytes`, `dur`, `ago`, `fullStamp`, `slot`).
- Right-aligned table cells (`:is(td, th).text-right`) and badges (`[data-slot="badge"]`) automatically enable `font-variant-numeric: tabular-nums` via `app/kit.css`.
- Use real Unicode minus (`−`, `U+2212`) and em-dash (`—`) for empty/null values (handled automatically by `lib/format.ts`).

---

## 2. Layout, Surfaces & Spacing

### Shell Structure (`AppShell`)
- Full viewport height (`h-dvh overflow-clip`) with a single vertical scroller (`#main`, `data-slot="main-scroll"`, `scrollbar-gutter: stable`).
- Top header bar: `50px` (`--shell-bar-h: 3.125rem`), `border-b border-shell-line`, containing `SidebarTrigger`, vertical `Separator`, `ShellBreadcrumb`/`AshyBreadcrumb`, `CommandPalette` trigger (`⌘K`), optional page `actions`, and `ThemeSwitcher`.
- Content column: `PAGE_CONTAINER` (`mx-auto grid w-full max-w-[96rem] gap-6 p-4 sm:p-6 [&>*]:min-w-0`).
- Pinned footer band (`#shell-foot`, `56px`, `--shell-foot-h`): hosts `FormBar` portaled out of forms so submit buttons stay visible while scrolling. A table's `BulkBar` does not fill the band: it floats above it.
- Responsive sidebar & viewport floors (`VIEWPORT_FLOORS` in `components/kit/layout.tsx`):
  - **Minimum supported viewports:** `375px` mobile, `1024px` desktop; ultrawide scaling verified at `1920px`, `2560px`, and `3440px` (`PAGE_CONTAINER` caps at `96rem` / `1536px` centered so lines, `CardGrid`, `MainAside`, and tables keep balanced density).
  - `< 768px` (`< md`, mobile): off-canvas `Sheet` popover opened from the top bar.
  - `768px – 1279px` (`md` to `< xl`, tablet & narrow desktop): auto-collapses to the `48px` icon rail (`SidebarAutoCollapse`, configurable via `autoCollapseBelow`) so `TabsList`, `FilterBar`, `MainAside`, and tables never cramp or scroll tabs sideways.
  - `>= 1280px` (`xl+`, desktop → ultrawide): expanded `256px` sidebar, collapsible via `⌘B` / top-bar toggle, persisted in `sidebar_state` cookie (`SameSite=Lax`).
- **Dialogs, no side sheets:** previews and quick edits open in a centred `Dialog` (`size="sm" | "default" | "lg" | "xl"`, default `512px`); a long body such as code scrolls inside and the dialog stays within the viewport. A row that opens a dialog is a row that opens (`row-host`), and the dialog's id goes in the URL (`?inspect=<id>`) so reload and links reopen it. `KeyValueGrid` uses `minmax(0, 1fr)` + `[overflow-wrap:anywhere]` so unspaced tokens never bleed past dialog borders. `Sheet` is kept only for the phone sidebar.

### Surfaces & Elevation
| Utility / Token | Definition | When to use |
|---|---|---|
| `surface` | `rounded-xl bg-card text-card-foreground ring-1 ring-card-edge` | Standalone framed panels, tables, lists |
| `surface-divided` | `grid gap-px overflow-clip rounded-xl bg-surface-line ring-1 ring-card-edge` | Hairline-divided strips (`StatGrid`, `Facts`, `DefinitionList`) |
| `shadow-popup` | Crisp hairline edge (`--popup-edge`: `8%` light, `12%` dark) + deep shadow (`--popup-shadow`) lifts it cleanly over dark cards and tables | All floating overlays: dialogs, sheets, popovers, menus, tooltips, bulk bar, chart tooltips |
| `shadow-toast` | Tight low-spread shadow (`--toast-shadow`) | Toasts floating over tables |
| `bg-backdrop` | the shadow ink at 27% light, black 58% dark | Dialog, AlertDialog, and Sheet backdrops |

### 4-Tier Outline Policy
Every widget follows one consistent outline hierarchy:
1. **Grounded panels** (`.surface`, `Card`, `Table`, `Facts`, `KpiCard`, `LinkCard`, `CodeBlock`): subtle hairline (`ring-1 ring-card-edge`) separating static panels from the canvas in Light; in Dark `--card-edge` is transparent and the card fill, one neutral step above the canvas, separates them.
2. **Interactive controls** (`Input`, `Select`, `FilterField` pills, `Button outline`, `EntityChip`, `Checkbox`/`Radio`): stronger `border-input` (3 / 2.1 / 1.6:1 on the card at crisp / balanced / soft) or `border-action-line` (65% of it); unticked boxes `border-box-line` so editable/pressable controls stand out from static surfaces.
3. **Floating overlays** (`shadow-popup` — `Popover`, `DropdownMenu`, `Dialog`, `Sheet`, `BulkBar`, `ChartTooltip`): elevated `bg-popover` + deep `shadow-popup` + hairline `--popup-edge` (`8%` light, `12%` dark) for clean separation over dark cards/tables.
4. **Passive / nested elements** (`Tag`, neutral `StatusBadge`, `TabsList`/`Segmented` tracks, ghost buttons, `RowMenu`): no outline at all. An outline says "press me", so badges and tags are flat fills (`bg-label`, `bg-{status}-bg`).

### Radii
Derived dynamically from `--radius` (`0.625rem` default) and clamped with `max(0px, ...)` so sharp (`0rem`) themes never produce negative radii:
- `rounded-sm` (`0.6×`), `rounded-md` (`0.8×`), `rounded-lg` (`1.0×`, controls & inputs), `rounded-xl` (`1.4×`, cards & surfaces).

### Layout Density & Container Wrapping
- **Never leave a left-aligned `max-w-*` form stranded inside `PAGE_CONTAINER` (`96rem`)** with a dead right-hand void. Use one of two layouts:
  - **New, Edit and Settings pages (`FormGrid`):** cards in two columns, 8px apart, down to one column when the page is narrow (under `60rem` of content); no side card. Use `useFormState` for the draft, its changes, errors and undo, `FormField` for each field: a changed field says "Was ..." with an undo, a wrong one says why, both in the hint's place. Optional fields say `optional`; required ones say nothing. What the page needs to say about the record (status, ID, updated) stands beside its title. The pinned `FormBar` says "3 changes" or "2 fields to fix: Name, Timeout". A value has one field: never also in a JSON box. A form in a dialog or sheet uses `useCloseGuard`.
  - **Centered Single Column (minimal 2–4 field forms only):** Apply `mx-auto w-full max-w-3xl` to **both** the form wrapper and `<FormBar contentClassName="mx-auto w-full max-w-3xl">`.
- **Charts stay soft**: data is neutral, greys of the base (`--chart-value`, then `--chart-1..6`), never the accent, and a colour is always a state. A state in a chart (donut segment, bar, meter, day cell) uses the one chart tone set (`CHART_TONE`, or `CHART_TONE_BG` for HTML marks), never the status-dot colours. Bars are 6px, a share of 0 is not drawn, a card's note sits at the right of its title line. Donuts keep their thick, rounded chunks.
- **A timeline (`ActivityFeed`)** is for showing that things happened one after another. For a set of entities use rows (`EntityRow`), a table or `LinkCard`.
- **Tabs** never stand in the page header: a `TabsList` opens the content it switches and sits `8px` above it (filters sit between `TabsList` and `TabsContent` at `8px` gaps), the page's `24px` under the header. Never place tabs in a `FilterBar` or `CardHeader`, and never repeat the tab's name as a heading. One look app-wide, shared with `Segmented` and the appearance menu's mode switch: a muted track (`bg-segment-track`, `h-8`) with `28px` items `2px` inside it (`px-2.5`); only the selected one has a fill (`bg-segment-pill`, flat: no shadow, no border), and hover only brightens the text. Tabs switch with a colour fade, no sliding pill.
- **Type in statistics**: label 12px muted; figure 14px/500 in a strip, 24px in a `KpiCard`, `30px` (`text-3xl font-semibold`) for short totals inside `DonutChart`/`GaugeChart`; its note 12px muted, beside the figure in a strip and under it in a card; a state is its coloured icon and a plain word (`StatusText`), not a pill. Inter, never mono; fixed-width digits for numbers only.
- **Neighbouring cards are one block**: `8px` apart inside it, across and down (`CardGrid`, `KpiCardGrid`, a row of chart cards: `gap-2`; rows of them in a `CardStack`; `MainAside`'s columns), the page's `24px` around it. `CardGrid` uses `auto-fill` (never `auto-fit`) so 1–2 filtered cards keep card proportions instead of stretching across the whole page width.
- **Card height & density (no sparse voids):** a card is as tall as its content; nothing gives it a height. In a sticky `MainAside` aside the kit caps it at the page area less the gap above and below, and past that its content scrolls inside. Do not leave wide cards mostly empty: use `columns={3}` on `DefinitionList` inside wide main columns when values are short badges/tags/dates/owners, hide empty optional lists when appropriate, and pair detail metadata with operational content (e.g. matched streams or activity).
- **Never use viewport breakpoints (`sm:grid-cols-*`, `lg:grid-cols-*`) for dense grids inside narrow containers** (`MainAside` asides, `CardGrid` cells, `Dialog`s). Use container queries (`@container`) or explicit `columns={1}` / `columns={2}` / `columns={3}` on `DefinitionList`.
- Reserve `span` on `Definition` strictly for prose descriptions, long notes, or dense lists (5+ tags/chips) — never put `span` on 1–4 short tags or empty `—` values.
- **Keep short atomic tokens unbroken**: IDs (`item-010`), slugs, dates, `<Tag>`, and `<StatusBadge>` must not wrap mid-token (`DefinitionList` only injects `<wbr />` into long unbroken identifiers > 20 chars).
- Prefer `overflow-clip` over `overflow-hidden` on cards and framed surfaces so shadows/rings clip cleanly without creating accidental scroll containers.

---

## 3. Buttons & Navigation Links

### Core Rule: No Clickable Text
Enforced by `eslint.config.mjs` (`no-restricted-syntax`) and `app/kit.css` (`a { text-decoration: none }`):
- **Never** render bare `<a href>` or underlined text links.
- Use one of the 4 sanctioned interactive link patterns:
  1. **`LinkButton`** (`components/kit/link-button.tsx`) — `<Link>` styled as a `Button` (`variant`, `size`), guarded by `safeHref`.
  2. **`Button render={<Link href="..." />} nativeButton={false}`** — Base UI composition (no Radix `asChild`).
  3. **`RowLink` inside `.row-host`** — stretches across an entire table/list row or `Stat` cell with inset focus ring and `bg-table-hover` hover.
  4. **`EntityChip`** — pill-shaped inline entity link with leading icon and optional count badge.

### Button Variants & Sizes (`components/ui/button.tsx`)
| Variant | Usage |
|---|---|
| `default` | Single primary action per view or dialog (`bg-primary text-primary-foreground`) |
| `outline` | Secondary actions, Cancel/Discard, table toolbars, icon-button row triggers |
| `secondary` | Lower-emphasis positive actions (a selected toggle is a `Toggle`, not a secondary button) |
| `ghost` | Top bar icons (`ThemeSwitcher`, `NotificationsBell`, `SidebarTrigger`), close buttons, `RowMenu` `⋯` |
| `destructive` | Irreversible actions (`bg-danger-bg text-danger-fg` / destructive confirm button) |

| Size | Height | Typical Use |
|---|---|---|
| `xs` / `icon-xs` | `24px` (`h-6`) | Compact inline controls, code block copy button, table cell actions |
| `sm` / `icon-sm` | `28px` (`h-7`) | Compact toolbar/card actions, `RowMenu` trigger, `CopyButton` |
| `default` / `icon` | `32px` (`h-8`) | `PageHeader` actions, top-bar controls, primary form actions, `FormBar`, dialog footers |
| `lg` / `icon-lg` | `36px` (`h-9`) | Hero or prominent call-to-action buttons |

### Icon Sizing & Copy Buttons
- Standard controls & buttons: `size-4` (`16px`), always `aria-hidden` when paired with visible text.
- Compact badges, tags & inline chips: `size-3`–`size-3.5` (`12px`–`14px`).
- Standalone icon-only buttons **must** have an accessible `aria-label` (or `<span className="sr-only">`).
- `CopyButton` automatically wraps icon-only buttons in a `<Tooltip>`, locks its label width via `inline-grid` (zero horizontal shift on copy), and cross-scales a `text-ok` checkmark (`CopyButton` / `CodeBlockCopyButton`).

---

## 4. Badges, Tags & Semantic Status Tones

### 5 Semantic Status Tones (`app/kit.css`)
Never use raw Tailwind palette classes (`bg-emerald-500/10`, `text-red-600`). Map domain states through `defineStatuses()` and render with `<StatusBadge look={statusOf(MAP, value)} />`:

| Tone | Tokens | Meaning |
|---|---|---|
| `ok` | `--ok`, `--ok-fg`, `--ok-bg` | Healthy, active, completed, verified |
| `info` | `--info`, `--info-fg`, `--info-bg` | Running, syncing, informational |
| `warn` | `--warn`, `--warn-fg`, `--warn-bg` | Degraded, slow, expiring, attention needed |
| `danger` | `--danger-fg`, `--danger-bg`, `--destructive` | Failed, error, destructive action (`text-danger-fg` on its wash, `text-danger-label` for a word alone, `text-danger-icon` for an icon beside a plain word) |
| `neutral` | `--muted`, `--muted-foreground` | Paused, archived, inactive, draft |

### Contextual Sizing
Badges and `<Tag>` size automatically by container context (no manual prop guessing):
- **Compact** (default & inside `[data-slot="table"]`): pill `20px` high (`12px` text), tag `20px` high (`12px` text).
- **Regular** (inside `[data-badge-size="regular"]`: `PageHeader`, `CardHeader`, `DialogHeader`, `SheetHeader`, `Facts`, `Stat`): pill `24px` high (`13px` text), tag `24px` high (`13px` text).

### Status Badge Placement
- **Never place status badges beneath or inside action button rows.**
- Status badges belong beside the entity `<h1>` title (`PageHeader` `meta` slot) or inside a structured table/facts cell.
- **Never duplicate** the same status indicator in both `PageHeader` and the immediately adjacent `Facts` strip.

---

## 5. Forms, Labels & Selects

- **No native `<select>`, `<datalist>`, or OS picker/slider inputs (`date|time|datetime-local|month|week|color|range`)** (enforced by ESLint). Use:
  - `SelectField` — single select over small lists.
  - `SearchSelect` — searchable single select (Base UI `Combobox`).
  - `MultiSelect` — searchable multi-select with token chips and keyboard arrow navigation.
  - `DateField` / `DateRangeField` / `DateTimeField` — day-first triggers formatted via `lib/format.ts` (`05 Dec 2026`, `10–18 Nov 2026`), 1-click quick presets on `DateField`, and native `clearable` across all three (`DateTimeField` also supports `placeholder` and `onTimeErrorChange`).
  - `NumberField` (`components/kit/number-field.tsx`) — numeric stepper over Base UI `NumberField` (replaces raw `<input type="number">` OS steppers).
  - `RadioGroup` (`components/ui/radio-group.tsx`) — 2–5 mutually exclusive options that should stay visible.
  - `Slider` (`components/ui/slider.tsx`) — continuous or stepped range selection.
  - `SearchInput` (`components/kit/search-input.tsx`) — search boxes (never raw `<Input type="search">`).
  - All 12 text and picker controls unify on `text-sm` + `TOUCH_FIELD` (`max-sm` / `pointer-coarse` 40px touch height from `lib/touch-field.ts`), `in-data-[slot=field]:bg-transparent`, shared `read-only:` styling, and normalized native spinners / autofill fills in `app/kit.css`.
- **Field structure (`components/ui/field.tsx` & `FormField`)**: wrap every input in `<FormField>` (or `<Field data-invalid={Boolean(err) || undefined}>`) with `<FieldLabel>`, control (`aria-invalid`), optional `<FieldDescription>`, and `<FieldError>` (styled with WCAG AA `text-danger-label`). `FormField` reserves a 1-line note track (`min-h-[1.125rem]`, including `layout="switch"`) so showing an edit notice ("Was ...") or validation error causes 0px vertical shift; when invalid, `<FieldError>` replaces the hint instead of showing both.
- **Form submission & dirty state**:
  - End every create/edit/settings form with `<FormBar>` (portals into `#shell-foot`, binds `⌘S`, shows dirty status and form-level errors).
  - Guard unsaved edits with `const guard = useLeaveGuard(dirty, { onSave })` (pass `false` once saving succeeds) **and** render `<LeaveGuardDialog guard={guard} />` so in-app navigation shows the confirmation dialog instead of silently trapping the user.
  - Map server `422` responses with `fieldErrors(err, FIELD_LIST)` from `lib/api.ts`.

---

## 6. Tables & Lists

| Component | When to use |
|---|---|
| `ListTable` | Server-paged, server-sorted, server-filtered tables (default for production screens) |
| `DataTable` | Client-side small datasets (< 200 rows) using TanStack Table v9 |

A table never scrolls on its own. Long data is paged (`DataTable` in the browser, `ListTable` on the server), logs and live feeds included; no table gets a height, an inner scroller or a virtualized body.

### Above & Below the Table: Filters Above, 3-Zone Controls Below
- Every list screen has the same bands: the `PageHeader` line, the filters strip (`TableStrip`), the table card (`.surface`) with **one** head (its column names), and the tight 3-zone bottom controls row (`TableFooter`, `8px` below the table matching the `8px` filter-pill and filter-to-table gaps). No labels above filters, no summary row of chips below them, and no toolbar band inside the table surface.
- **Page header**: the title, `Freshness` on its own line under it (`freshness`), and real page actions on the right ("New item"). The title line is one 32px line on every screen; filters, tabs and view switches never go in the header.
- **Filters** (`filters`, a `FilterBar`): `search` first (`312px` on desktop), then `FilterField` / `FilterToggle` pills. **Every filter is always on screen**: when one row is not enough the pills wrap onto the next; nothing hides behind a "more" button. Below `sm` (a phone) the bar is the search and a `Filters` button that counts the set ones and opens them all in a bottom sheet with `Reset` / `Done` pinned to the sheet footer.
  - A `FilterField` pill shows its label while unset (`◎ Status ▾`) and its value, in the same pill, once set (`◎ Degraded +1 ×`): the pill *is* the applied-filter chip, its icon still says which filter it is, and its own × clears it. A `FilterToggle` is a checkbox pill for a yes/no.
  - A filter pill's option list is as wide as its longest option (label, `12px`, count): never narrower than the pill, `208px` at least when it holds a search box, `352px` at most. Don't pass it a width.
  - Filter pills start at `min-w-[104px]` and grow naturally to fit their applied value (no truncated dates/values), with uniform `14px` (`text-sm`) Inter typography and `h-8` (`32px`, `40px` on coarse touch) height. Reset (the circular arrow and the word, in the pills' frame) shows once any filter is set, pinned to the right end of the strip's first row; its place is kept, so a pill that would reach it wraps to the next row; Reset clears search and filters but keeps the column sort; dropdowns carry no redundant internal Clear / Select all footers. A filter is always a pill (or a `QueryFilters` chip): never place `Tabs`, `ToggleGroup`, `Segmented` or any other switcher in or beside the filter row — use a `SelectField` dropdown inside `FilterField` instead.
- **Two filters, one engine**: a list filters with `FilterBar` pills. Picks inside one filter mean *any of these*; different filters narrow together. There is no Any / All switch. A list where people ask precise questions ("records between 5,000 and 20,000", "group is not X", "no checks fired") uses `QueryFilters` instead, as `/demo/executions` does; its rules live in one URL param (`serializeFilterRules`). Both count and match through `filterRows` (`lib/filter-engine.ts`): an option's count is what picking it would give with the other filters applied.
  - Options that are states use `statusOptions` (the badge's own icon and colour).
- **State survives a reload**: search, filters, sort and page are in the URL (`useSearchState`; `urlState` on a `DataTable`), hidden columns and page size in cookies. Reload, Back and a shared link show the list as it was left.
- **3-zone bottom controls row** (`TableFooter`, drawn by `ListTable` / `DataTable`):
  - **Left**: single-click hidden-columns reset pill (`1 col hidden ↺`) when columns are hidden (or unpaged `summary`).
  - **Center**: `Pager` as `‹ 1–20 of 48 ›` (flanking arrows with `4px` gaps around a reserved max-width range so `<` / `>` never shift horizontally; clicking the range opens the "Go to page" popover; keyboard `ArrowLeft` / `ArrowRight` switch pages; scroll-anchored synchronously + via post-commit `ResizeObserver` so the footer stays stationary whenever the scroll range allows, even when the next page holds the same row count with taller/shorter wrapped rows). Pass `steady` on filtered lists so empty/single-page views keep their shape (`0 of 0`). Always feed `Pager` the loaded response's `page`/`pageSize` (never optimistic URL state) and never call `afterPageChange` on page switches.
  - **Right**: `PageSizeSelect` (`10, 20, 50, 100, 200` `/ page`, persisted per table via `ashy_page_sizes_<slug>` SSR cookie + `localStorage` for zero reload flash).
- **Columns & Selection**: right-clicking a table header opens `ColumnsContextMenu` (checkboxes only, persisted via `ashy_cols_<slug>` SSR cookie + `localStorage` for zero reload flash). Right-clicking any row enters Select Mode directly, revealing a checkbox on each row, turning row clicks into toggles, and opening the floating `BulkBar`: one content-sized bar centred on the page area, in three groups set apart by lines with equal space either side. First the selection chip ("3 items selected"), which opens `Select this page (N)`, `Select all N` (only when the table can name every row: `DataTable` always, `ListTable` with `selectAll`) and `Clear selection`; then the actions; then `Done` (`Esc` or `Done` exits). The table head has no select-all checkbox. `Select this page` adds the page, or narrows the selection to it when the page is all in. A bulk action leaves the selection as it is, so a second action needs no re-selecting; only a delete drops what it removed. `selectionMode="always"` keeps checkboxes visible for bulk-first tables.
- **Empty & active states**: `DataTable` automatically hides `<thead>` when empty (rendering a borderless `EmptyState`/`NoMatches` inside the table surface) and supports `activeRowId` for synced inspector views (no resting fill, a 2px `--primary-edge` inset bar on the leading edge, `font-medium` on the row's name, and normal `--table-hover` on pointer hover). Inline `Meter` cells support `hideLabel` for narrow columns.

### Column Sizing & Space Efficiency
- **The kit works out widths**: it estimates the widest head and cell while rendering, on the server and in the browser alike, so a column is never narrower than its head and spare room goes to the column that cuts text. Give a `width` only to a column whose cells the kit can't read (a custom component), `width: "fit"` to make one hug its content.
- Analyze every table's columns together under `table-fixed`: every column without an explicit `width` splits the leftover horizontal space equally, and `resolveTableColumnBudget` checks `flexCount * maxFlexFloor`. Leaving compact columns flexible leaves large empty voids next to badges/counts and causes the budget solver to shed other columns prematurely.
- Size bounded columns tightly to their header and widest cell (`w-20`–`w-24` for counts, `w-24`–`w-32` for status/tags/scope/region, `w-32`–`w-40` for formatted outputs/durations/timestamps, `w-44`–`w-52` for single-chip links), and leave only 1–2 genuinely variable columns (primary name/notes, multi-chip `OverflowList`) flexible so all remaining width goes where it is actually used.
- Flexible columns split the leftover width by `grow` (default `1`, so equally). Give the one column that needs more a small weight (`grow: 1.25`); it takes that width from the other flexible columns, and the table then needs room for every column's `minWidth` at its share, so keep weights small.
- Avoid stacking short secondary identifiers onto a second row when the table has horizontal room to display them cleanly on one line (inline or in a dedicated column); use 2-line cells only for real descriptions/notes, and ensure that column receives the flexible width so notes stay readable instead of truncating after a few words.

### What Sits in a Cell
Four kinds of thing, each one size inside a table (checked on every route by `e2e/cell-geometry.spec.ts`):

| Kind | Component | In a cell | Pressable |
|---|---|---|---|
| Text | plain text, `NameLine`, `Time` | no box | no |
| Badge | `StatusBadge` | tinted pill with no outline, `20px`, `12px` / 500; the neutral one is grey | no |
| Label | `Tag` | a flat grey fill with no outline (`bg-label`), `20px`, `12px` / 500 | no |
| Outlined action | `EntityChip`, fold button, outline `Button` | one hairline outline (`border-action-line`) on a clear fill, `24px`, `12px` / 500; a wash on hover | yes |
| Frameless action | `RowMenu`, a single row action, ghost buttons (`CopyButton`) | no frame; `RowMenu` is `28px` | yes |

- **A label never changes with its row** and never looks pressable: one flat, opaque fill (`bg-label`), a step past a hovered row, with no outline. Only what can be pressed (buttons, filter pills, `EntityChip` links) has one.
- **Frameless actions have three fills**: none at rest; the hovered row's colour when pointed at; one hover step more (`--color-press`) when pointed at inside a lit row, or open. In a row that lights up on hover the row already holds the hovered step, so pointing at the button goes straight to brighter.
- **One status form**: `StatusBadge`. There is no dot variant.
- **A folded list** ("+2 more", "3 checks") takes the shape of what it folds: a label like the ones beside it, no outline and no lit fill, with a small stack behind it over labels (opens on hover, click or Enter), an outlined button over links (opens on click). `OverflowList` decides; nothing is passed. Its popup is as wide as its content with `8px` padding; only a searchable one (20+ items) has a fixed width.
- **Hover and cursor in a row**: every data row lights up under the pointer. The hand shows over a row that opens (and everything in it) and over buttons and chips in any row; a row that does not open keeps the arrow, so a row with buttons mixes both, on purpose. Outside table rows cursors are unchanged.
- **Tooltips never repeat readable text**: a name's full text is a tooltip only while the name is cut off (`CutText`).
- **A name with an id** is a `NameLine`: when both do not fit, the id goes whole (never "run-0..."), then the name truncates.
- A row lights up while a menu or popup inside it is open, so what is open has a visible owner.
- **Resizing never flickers**: while the sidebar opens or closes no row changes height (`e2e/table-resize.spec.ts`).

### Row Rules
- Regular row height: `44px` (`--row-h: 2.75rem`); dense tables inside cards/dialogs: add `table-dense` (`36px`).
- Mix badges/mono text inside cells using `<div className="cell-line">` (24px centered flex line).
- Interactive rows use `rowHref` + `rowLabel` (`row-host` + `RowLink`). Controls inside the row (`Checkbox`, `EntityChip`, `RowMenu`) automatically lift above `RowLink` (`z-index: 1`).
- Destructive row deletes use `ConfirmDialog` (when high risk) or immediate delete + `toastUndo()` (with `F6` keyboard jump to Undo).
- **Row actions and selection**: a small row with something to do gets a `RowMenu` and is selectable, with bulk actions for what makes sense on many rows; the two come together. A large entity gets a detail page instead of a menu, and its list is selectable when that page has action buttons (Pause, Delete). Rows with nothing to do get neither.
- Bulk actions use `useRowSelection` + `useBulkRunner` + `BulkBar` (rendered automatically by `ListTable`/`DataTable`, floating over the page foot). Don't call `selection.clear()` when an action succeeds.

### Standalone Lists & Activity Feeds (`CappedList`, `Item`)
- Standalone lists and activity feeds must be visually bounded (`surface divide-y divide-border`, the default `variant="framed"` on `CappedList`) and aligned to their section heading — never bare floating paragraphs with orphan left padding.
- Compose rows with stock `Item` (`ItemMedia` + `Avatar` / `AvatarBadge`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`) and distinguish event severity with semantic tone dots (`bg-ok`, `bg-info`, `bg-warn`, `bg-danger`).

---

## 7. Required Screen States & Motion

Every data-driven screen must handle all 5 states (`components/kit/states.tsx`):
1. **First load**: `PageSkeleton` or table skeleton rows (`loading` with empty rows).
2. **Background refresh**: keep existing rows visible, mark table `aria-busy`, indicate spinning state in `Freshness`.
3. **Empty**: `EmptyState` with Lucide `icon`, `title`, `description`, and primary `action`.
4. **No filter matches**: `NoMatches` paired with clear-filters affordance.
5. **Failure**: `ErrorState` with `describeError(err)` and `onRetry` (using `startTransition(() => { router.refresh(); reset() })` in `error.tsx`).

### Loading & In-Progress Anti-Blink Rules (3-Tier Hysteresis)

No spinner, dimming overlay, or skeleton may ever flash for 1–3 frames (< 300ms visible). Every loading state obeys one of three tiers via `lib/min-duration.ts`, `hooks/use-pending-phase.ts`, `ActionButton`, `LoadingGate`, and `PageFrame`:

1. **Tier 1 — Click-Triggered Actions (`delay: 0ms`, `minDuration: 350ms`):**
   - Explicit clicks (`ActionButton`, `BulkButton`, `ConfirmDialog`, `Retry`, `Mark all read`, `Save` on error) acknowledge immediately (`delayMs = 0`) and settle atomically via `withMinDuration(task, 350)` so spinner, state update, toast, and dialog close land together (never fire a toast while the button still spins).
   - Action buttons lock their width across idle and busy labels (`inline-grid` in `ActionButton`) so neighboring controls never jump horizontally.
   - `ConfirmDialog` resets `busy` in `onOpenChangeComplete`, never mid-close.
   - `Freshness` manual clicks spin immediately for one full crisp `500ms` turn (`disabled` matched to the spin latch); passive background polls stay silent `< 150ms` and complete one `500ms` turn if `>= 150ms`.

2. **Tier 2 — Inline Refreshes, Popovers & Async Widgets (`delay: 150ms`, `minVisible: 300–350ms`, `fadeOut: 150ms`):**
   - Passive fetches, table refetches, search spinners (starting *after* typing debounce), `LoadingState`, `NotificationsBell` initial fetch, and `next/dynamic` fallbacks (`CodeEditor`, `DateField`) use `usePendingPhase` / `LoadingGate`.
   - Requests finishing `< 150ms` never paint a skeleton, spinner, or dim overlay.
   - Once visible (`>= 150ms`), table dimming holds `>= 300ms` and inline skeletons/spinners hold `>= 350ms` before cross-fading (`150ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) into resolved content. Keep `aria-busy` tied to the real request for `Pager` scroll-anchoring.

3. **Tier 3 — Route & Layout Loads (`delay: 150ms`, `minVisible: 250ms`, `crossFade: 150ms`):**
   - **Instant / cached (`loading.tsx` never mounted):** crisp swap with zero `opacity: 0` flash.
   - **Fast async (`< 150ms`, `loading.tsx` stayed hidden):** no skeleton painted; `PageFrame` plays a short `120ms` fade-in (`animate-page-enter`, `cubic-bezier(0.22, 1, 0.36, 1)`).
   - **Slow / cold (`>= 150ms`, `PageSkeleton` revealed):** `PageFrame` captures a sanitized static ghost on `PageSkeleton` unmount, holds it until `>= 250ms` visible dwell is met, then cross-fades (`150ms`) into the resolved page — eliminating the Suspense blink trap and hard cut across both contained panel pages and docs layouts. Every route with a distinct layout must provide a shape-matched `loading.tsx`.
   - Under `prefers-reduced-motion: reduce`, `delayMs` (`150ms`) and anti-strobe dwell remain intact while fade durations collapse to `0ms`.

### Motion Budget
- **Scale-separated easing & timing**: micro-overlays (`Popover`, `DropdownMenu`, `Select`, `Combobox`, `ContextMenu`) run at **`100ms`** (`cubic-bezier(0.22, 1, 0.36, 1)`) with `6px` directional travel from `origin-(--transform-origin)` so chained filter/menu clicks feel immediate; standard chrome/hover/tabs/toasts run at `150–200ms` (`cubic-bezier(0.22, 1, 0.36, 1)`); macro sliding panels (`Sheet`, `Drawer`) lock backdrop and panel at **`250ms`** with an ease-out decelerating tail (`cubic-bezier(0.32, 0.72, 0, 1)`).
- **Pre-paint & theme swaps**: pre-paint `data-sidebar-auto-fold` inline script prevents the narrow-desktop (`768–1279px`) hydration jump; atomic `[data-theme-switching]` (layout flush + double-rAF via `withInstantThemeSwitch`) swaps both color themes and Light/Dark modes in a single frame with zero muddy mid-frame blending.
- **Route skeletons**: `PageSkeleton` uses `animate-skeleton-in` (`150ms` delay, `150ms ease-out` opacity-only fade-in); resolved pages mount crisply inside `PageFrame` with zero layout shift.
- **Popups, menus, dialogs & tooltips**: Base UI `transition-[opacity,translate,scale]` (`100ms` on menus/popovers/selects, `120ms`–`150ms` on tooltips/dialogs) with symmetric `data-starting-style` / `data-ending-style` and `data-ending-style:pointer-events-none`. `PopoverContent` caps height at `max-h-(--available-height)`. `TooltipProvider` defaults to a `300ms` hover-intent delay and honors `data-instant` (`transition-none duration-0`) for warm-group skips. Defer internal state resets (`ConfirmDialog`, `CommandPalette`, `SearchSelect`, `OverflowList`, `QueryFilters`, and custom overlays) to `onOpenChangeComplete` so exiting content never blanks mid-animation.
- **Toasts**: `Toast` runs at `200ms` (`cubic-bezier(0.22, 1, 0.36, 1)`), `ToastContent` at `150ms`, with symmetric enter/exit and in-place `var(--offset-y)` preservation on `data-expanded` close. Below `sm` (phones), toasts anchor at the top of the screen below the top bar and safe-area inset so they never cover dialog footers; from `sm` up they stay bottom-right and lift above `FormBar`/`BulkBar`.
- **Sheets, Drawers & Sidebar**: `Sheet` and `Drawer` lock backdrop scrim and panel at `250ms` (`cubic-bezier(0.32, 0.72, 0, 1)`), with solid opaque `SheetContent`; `Sidebar` uses `200ms` rail collapse with asymmetric label/badge fade choreography and stamps `data-sidebar-transitioning="true"` so `useTableColumnBudget` defers column re-solves until the slide settles.
- **Tabs, Segmented & Tables**: `Segmented` and `Tabs` indicators animate with composited `translate` (no layout-thrashing `left`/`width` transitions); `TableBody` delays refresh dimming (`opacity-50`) by `100ms` so fast refetches never flash.
- **Charts & value bars**: all charts (`TimeSeries`, `SeriesChart`, `DonutChart`, `GaugeChart`, `Sparkline`) share `CHART_ANIMATION_EASING` (`cubic-bezier(0.22, 1, 0.36, 1)`, `400ms`) and `useChartAnimateOnce` (data-signature latch preventing parent re-render replays); `ChartTooltip` uses `120ms`; all value bars (`BarList`, `Meter`, `Progress`, `ShareBar`, `RankedList`) unify on `300ms` with the budget curve.
- **Interactive controls**: `Button` keeps hover steady on click (no `:active` brightness flash or scale) with `not-aria-disabled:` hover guards; text inputs and triggers share `150ms` color/border/ring transitions.
- **Reduced motion (`prefers-reduced-motion: reduce`)**: collapses all transitions/animations and sets `transition-delay: 0s`, excluding `[data-slot="spinner"]` / `.animate-spin` (loading indicators stay legible) and browser autofill animations, while preserving `animate-skeleton-in`'s `150ms` reveal delay (warm routes still never flash).

---

## 8. Copy Restraint & Operator Density

Admin panels are built for **repeat operators**, not first-time onboarding tours:
- **Omit `description`, `CardDescription`, and `FieldDescription` by default.** Only include one when it communicates a non-obvious constraint, side effect, unit/format rule, or live count — never to restate the heading or summarize fields already visible on screen.
- **Never repeat metadata in prose subtitles.** If owner, category, status, or timestamps already appear in `PageHeader` `meta`, `Facts`, or `DefinitionList`, do not paraphrase them into a header subtitle.
- **No `"e.g. ..."` sample-data placeholders** inside inputs; use short structural labels or omit the placeholder.
- **One set of levels**: Normal, Info, Warning, Critical, and the thing is called Level everywhere.
- **Dates**: `22 Nov`, with a time `22 Nov 12:00`, the year only when it isn't this one; the exact form is in the tooltip. Use `Time` or `slot()`.
- **Big numbers**: full digits with separators below 1,000,000; from there compact (`1.2M`, `4.5B`) with the exact figure on hover and to screen readers (`compact`, `BigNumber`). A share under 1% reads `<1%`. A donut shows four parts and folds the rest into "Other (n)".
- **Mono is for identifiers**: ids, codes, JSON, slugs. Names, Yes/No and figures are in the plain font, in tables, lists and dialogs alike (`KeyValueGrid mono`).
- **States**: a section's skeleton has its page's shape; a refresh that fails while data is on screen is a one-line strip, the big error only when nothing loaded; a failed action says so once ("Could not pause 3 items"); a busy button keeps its label and swaps its icon for a spinner.
- **Touch**: everything pressable has a 40px touch area on a coarse pointer (`touch-hit`, invisible, the look unchanged); rows in lists and menus grow to 40px. A table without `mobileRow` still becomes a phone list.
- **Keyboard and readers**: a field's hint, change and error describe it; every chart says its figures in words; a grid of many cells is one Tab stop with arrows inside; page-wide shortcuts never take keys another widget uses; `⌘K` and the other global shortcuts (`⌘B`, `⌘S`, `/`, `d`) do nothing while a modal dialog, alert dialog, sheet, or modal drawer is open (`lib/shortcuts.ts`).
- **Loading routes**: a section's list skeleton lives in a `(list)` route group with its page, so a record page shows only its own skeleton.
- **Three dots, never the ellipsis character**: write `...` ("Loading...", "Search..."); `tests/no-ellipsis-char.test.ts` fails on U+2026 in source. Cut-off text ends in three dots too (`app/kit.css`).
- **No duplicate error + hint**: when a field is invalid, render `<FieldError>` in place of `<FieldDescription>`.
