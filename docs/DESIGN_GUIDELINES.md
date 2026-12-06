# Design & Element Styling Guidelines

This guide defines how every element in `panel` is styled, sized, spaced, and interacted with. All rules are enforced through semantic tokens (`app/themes.css`, `app/kit.css`), shared kit primitives (`components/kit/*`), ESLint (`eslint.config.mjs`), and automated tests (`tests/`, `e2e/`).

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
| Page title (`PageHeader` `h1`) | `text-2xl font-semibold tracking-tight` (`font-heading` or `font-mono`) | Mono titles automatically set `translate="no"` |
| Section heading (`Section` `h2`) | `font-heading text-base font-semibold tracking-tight` | Paired with optional muted description and right-aligned actions |
| Card / Dialog title (`h3`) | `font-heading text-base font-medium leading-none` | Never use raw `<h1>` inside cards |
| Stat KPI value (`Stat`) | `text-2xl font-semibold leading-tight tracking-tight tabular-nums` | Aligned baselines across `StatGrid` |
| Body & controls | `text-sm` (`14px`) | Standard text inside forms, tables, menus, and dialogs |
| Secondary / helper / metadata | `text-xs text-muted-foreground` (`12px`) | `Definition` labels, `Stat` hints, timestamps, table headers |
| Compact tag (`Tag` inside table) | `11px` (`--tag-text: 0.6875rem`) | Scales automatically to `13px` outside tables |

### Numbers & Formatting
- **Never call `.toLocaleString()` in components.** Always use `lib/format.ts` (`formatNumber`, `compact`, `decimal`, `percent`, `bytes`, `dur`, `ago`, `fullStamp`, `slot`).
- Right-aligned table cells (`:is(td, th).text-right`) and badges (`[data-slot="badge"]`) automatically enable `font-variant-numeric: tabular-nums` via `app/kit.css`.
- Use real Unicode minus (`−`, `U+2212`) and em-dash (`—`) for empty/null values (handled automatically by `lib/format.ts`).

---

## 2. Layout, Surfaces & Spacing

### Shell Structure (`AppShell`)
- Full viewport height (`h-dvh overflow-clip`) with a single vertical scroller (`#main`, `data-slot="main-scroll"`, `scrollbar-gutter: stable`).
- Top header bar: `h-14` (`56px`), `border-b border-shell-line`, containing `SidebarTrigger`, vertical `Separator`, `ShellBreadcrumb`/`PanelBreadcrumb`, `CommandPalette` trigger (`⌘K`), optional page `actions`, and `ThemeSwitcher`.
- Content column: `PAGE_CONTAINER` (`mx-auto grid w-full max-w-[96rem] gap-8 px-4 pt-6 pb-6 sm:px-6 lg:px-8 [&>*]:min-w-0`).
- Pinned footer band (`#shell-foot`): hosts `FormBar` portaled out of forms so submit buttons stay visible while scrolling.
- Responsive sidebar & viewport floors (`VIEWPORT_FLOORS` in `components/kit/layout.tsx`):
  - **Minimum supported viewports:** `375px` mobile, `1024px` desktop; ultrawide scaling verified at `1920px`, `2560px`, and `3440px` (`PAGE_CONTAINER` caps at `96rem` / `1536px` centered so lines, `CardGrid`, `MainAside`, and tables keep balanced density).
  - `< 768px` (`< md`, mobile): off-canvas `Sheet` popover opened from the top bar.
  - `768px – 1279px` (`md` to `< xl`, tablet & narrow desktop): auto-collapses to the `48px` icon rail (`SidebarAutoCollapse`, configurable via `autoCollapseBelow`) so `TabsList`, `FilterBar`, `MainAside`, and tables never cramp or scroll tabs sideways.
  - `>= 1280px` (`xl+`, desktop → ultrawide): expanded `256px` sidebar, collapsible via `⌘B` / top-bar toggle, persisted in `sidebar_state` cookie (`SameSite=Lax`).
- **Dialogs & popups:** `DialogContent` supports `size="sm" | "default" | "lg" | "xl"` (default `"default"` = `sm:max-w-lg` / `512px`) so inspection and form popups fit within the minimum desktop viewport without vertical scrollbars; `KeyValueGrid` uses `minmax(0, 1fr)` + `[overflow-wrap:anywhere]` so unspaced tokens never bleed past dialog borders.

### Surfaces & Elevation
| Utility / Token | Definition | When to use |
|---|---|---|
| `surface` | `rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10` | Standalone framed panels, tables, lists |
| `surface-divided` | `grid gap-px overflow-clip rounded-xl bg-foreground/10 ring-1 ring-foreground/10` | Hairline-divided strips (`StatGrid`, `Facts`, `DefinitionList`) |
| `shadow-popup` | Deeper in dark mode (`--popup-shadow`) | All floating overlays: dialogs, sheets, popovers, menus, tooltips, bulk bar, chart tooltips |
| `shadow-toast` | Tight low-spread shadow (`--toast-shadow`) | Toasts floating over tables |
| `bg-backdrop` | `oklch(0 0 0 / 0.22)` light, `0.58` dark | Dialog, AlertDialog, and Sheet backdrops |

### Radii
Derived dynamically from `--radius` (`0.625rem` default) and clamped with `max(0px, ...)` so sharp (`0rem`) themes never produce negative radii:
- `rounded-sm` (`0.6×`), `rounded-md` (`0.8×`), `rounded-lg` (`1.0×`, controls & inputs), `rounded-xl` (`1.4×`, cards & surfaces).

### Layout Density & Container Wrapping
- **Never leave a left-aligned `max-w-*` form stranded inside `PAGE_CONTAINER` (`96rem`)** with a dead right-hand void. Use one of two layouts:
  - **Form + Sticky Aside (`<MainAside width="sm|md">`, preferred):** Pair the form column with a useful sticky right-hand summary/diff card (matching `/demo/items/new`, `/demo/items/[id]/edit`, and `/demo/settings`) and a full-width `<FormBar>`.
  - **Centered Single Column (minimal 2–4 field forms only):** Apply `mx-auto w-full max-w-3xl` to **both** the form wrapper and `<FormBar contentClassName="mx-auto w-full max-w-3xl">`.
- **Never use viewport breakpoints (`sm:grid-cols-*`, `lg:grid-cols-*`) for dense grids inside narrow containers** (`MainAside` asides, `CardGrid` cells, `Sheet`s, `Dialog`s). Use container queries (`@container`) or explicit `columns={1}` / `columns={2}` on `DefinitionList`.
- Use `span` on `Definition` items that hold tag lists, chips, or long notes so they occupy the full row instead of squeezing beside narrow key-value cells.
- **Keep short atomic tokens unbroken**: IDs (`item-010`), slugs, dates, `<Tag>`, and `<StatusBadge>` must not wrap mid-token (`DefinitionList` only injects `<wbr />` into long unbroken identifiers > 20 chars).
- Prefer `overflow-clip` over `overflow-hidden` on cards and framed surfaces so shadows/rings clip cleanly without creating accidental scroll containers.

---

## 3. Buttons & Navigation Links

### Core Rule: No Clickable Text
Enforced by `eslint.config.mjs` (`no-restricted-syntax`) and `app/kit.css` (`a { text-decoration: none }`):
- **Never** render bare `<a href>` or underlined text links.
- Use one of the 4 sanctioned interactive link patterns:
  1. **`LinkButton`** (`components/kit/link-button.tsx`) — `<Link>` styled as a `Button` (`variant`, `size`), guarded by `safeHref`.
  2. **`Button render={<Link href="…" />} nativeButton={false}`** — Base UI composition (no Radix `asChild`).
  3. **`RowLink` inside `.row-host`** — stretches across an entire table/list row or `Stat` cell with inset focus ring and `bg-table-tint` hover.
  4. **`EntityChip`** — pill-shaped inline entity link with leading icon and optional count badge.

### Button Variants & Sizes (`components/ui/button.tsx`)
| Variant | Usage |
|---|---|
| `default` | Single primary action per view or dialog (`bg-primary text-primary-foreground`) |
| `outline` | Secondary actions, Cancel/Discard, table toolbars, icon-button row triggers |
| `secondary` | Active/selected state toggles or lower-emphasis positive actions |
| `ghost` | Top bar icons (`ThemeSwitcher`, `NotificationsBell`, `SidebarTrigger`), close buttons, `RowMenu` `⋯` |
| `destructive` | Irreversible actions (`bg-danger-bg text-danger-fg` / destructive confirm button) |

| Size | Height | Typical Use |
|---|---|---|
| `xs` / `icon-xs` | `24px` (`h-6`) | Compact inline controls, code block copy button, table cell actions |
| `sm` / `icon-sm` | `28px`–`32px` | `PageHeader` actions, toolbar buttons, `RowMenu` trigger (`28px`), top-bar controls (`32px`) |
| `default` / `icon` | `32px`–`36px` | Primary form actions, `FormBar`, dialog footers |

### Icon Sizing
- Standard controls & buttons: `size-4` (`16px`), always `aria-hidden` when paired with visible text.
- Compact badges, tags & inline chips: `size-3`–`size-3.5` (`12px`–`14px`).
- Standalone icon-only buttons **must** have an accessible `aria-label` (or `<span className="sr-only">`).

---

## 4. Badges, Tags & Semantic Status Tones

### 5 Semantic Status Tones (`app/kit.css`)
Never use raw Tailwind palette classes (`bg-emerald-500/10`, `text-red-600`). Map domain states through `defineStatuses()` and render with `<StatusBadge look={statusOf(MAP, value)} />`:

| Tone | Tokens | Meaning |
|---|---|---|
| `ok` | `--ok`, `--ok-fg`, `--ok-bg` | Healthy, active, completed, verified |
| `info` | `--info`, `--info-fg`, `--info-bg` | Running, syncing, informational |
| `warn` | `--warn`, `--warn-fg`, `--warn-bg` | Degraded, slow, expiring, attention needed |
| `danger` | `--danger-fg`, `--danger-bg`, `--destructive` | Failed, error, destructive action (WCAG AA `text-danger-fg`) |
| `neutral` | `--muted`, `--muted-foreground` | Paused, archived, inactive, draft |

### Contextual Sizing
Badges and `<Tag>` size automatically by container context (no manual prop guessing):
- **Compact** (default & inside `[data-slot="table"]`): pill `20px` high (`12px` text), tag `20px` high (`11px` text).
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
  - `DateField` / `DateTimeField` — locale-aware strict calendar input + popover picker.
  - `NumberField` (`components/kit/number-field.tsx`) — numeric stepper over Base UI `NumberField` (replaces raw `<input type="number">` OS steppers).
  - `RadioGroup` (`components/ui/radio-group.tsx`) — 2–5 mutually exclusive options that should stay visible.
  - `Slider` (`components/ui/slider.tsx`) — continuous or stepped range selection.
  - `SearchInput` (`components/kit/search-input.tsx`) — search boxes (never raw `<Input type="search">`).
  - Native number spinners, WebKit search cancel buttons, and browser autofill fills are normalized globally in `app/kit.css`.
- **Field structure (`components/ui/field.tsx`)**: wrap every input in `<Field data-invalid={Boolean(err) || undefined}>` with `<FieldLabel>`, control (`aria-invalid`), optional `<FieldDescription>`, and `<FieldError>` (styled with WCAG AA `text-danger-fg`). When a field has a validation error, replace its hint with `<FieldError>` instead of showing both.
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
| `VirtualTable` | Very large client arrays (1,000–20,000+ rows) via TanStack Virtual |

### Row Rules
- Regular row height: `44px` (`--row-h: 2.75rem`); dense tables inside cards/sheets: add `table-dense` (`36px`).
- Mix badges/mono text inside cells using `<div className="cell-line">` (24px centered flex line).
- Interactive rows use `rowHref` + `rowLabel` (`row-host` + `RowLink`). Controls inside the row (`Checkbox`, `EntityChip`, `RowMenu`) automatically lift above `RowLink` (`z-index: 1`).
- Destructive row deletes use `ConfirmDialog` (when high risk) or immediate delete + `toastUndo()` (with `F6` keyboard jump to Undo).
- Bulk actions use `useRowSelection` + `useBulkRunner` + `BulkBar` (rendered automatically by `ListTable`/`DataTable`).

### Standalone Lists & Activity Feeds (`CappedList`, `Item`)
- Standalone lists and activity feeds must be visually bounded (`surface divide-y divide-border`, the default `variant="framed"` on `CappedList`) and aligned to their section heading — never bare floating paragraphs with orphan left padding.
- Compose rows with stock `Item` (`ItemMedia` + `Avatar` / `AvatarBadge`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`) and distinguish event severity with semantic tone dots (`bg-ok`, `bg-info`, `bg-warn`, `bg-destructive`).

---

## 7. Required Screen States & Motion

Every data-driven screen must handle all 5 states (`components/kit/states.tsx`):
1. **First load**: `PageSkeleton` or table skeleton rows (`loading` with empty rows).
2. **Background refresh**: keep existing rows visible, mark table `aria-busy`, indicate spinning state in `Freshness`.
3. **Empty**: `EmptyState` with Lucide `icon`, `title`, `description`, and primary `action`.
4. **No filter matches**: `NoMatches` paired with clear-filters affordance.
5. **Failure**: `ErrorState` with `describeError(err)` and `onRetry` (using `startTransition(() => { router.refresh(); reset() })` in `error.tsx`).

### Route Transition & Loading Thresholds
Split route loading into three explicit tiers so warm navigations never strobe skeletons and cold loads never jump:
1. **Fast / Warm Route (`< 150ms`) — No skeleton, crisp swap:** `PageSkeleton` defaults to a CSS-only `150ms` reveal delay (`animate-skeleton-in`: `animation: skeleton-reveal 150ms ease-out 150ms both`), keeping `opacity: 0` during the first `150ms`. Any navigation resolving under `150ms` never paints a skeleton frame, and `PageFrame` swaps resolved content crisply without replaying an `opacity: 0 → 1` fade blink.
2. **Cold / Slow Route (`≥ 150ms`) — Delayed, shape-matched `PageSkeleton`:** Past `150ms`, `PageSkeleton` fades in (`150ms ease-out`) without layout shift. Every route with a distinct layout must provide its own `loading.tsx` matched to the destination shape (`list` with `filters`, `detail` with `back`, `form` with form card + sticky aside, or dashboard `stats`) — never one shared mismatched skeleton across unrelated routes. Pass `delay={0}` only for static docs/showcase previews.
3. **In-Page Updates (filter / sort / poll) — Keep mounted data:** Never swap mounted rows back to `PageSkeleton`; keep existing rows on screen with `aria-busy` and the `Freshness` spinner.

### Motion Budget
- Unified easing: `cubic-bezier(0.22, 1, 0.36, 1)` across overlays, drawers, sidebars, and toasts.
- Route skeletons: `PageSkeleton` uses `animate-skeleton-in` (`150ms` delay, `150ms ease-out` opacity-only fade-in); resolved pages mount crisply inside `PageFrame` with zero layout shift.
- Popups, menus, selects, comboboxes, dialogs, alert dialogs, tooltips: Base UI `transition-[opacity,translate,scale]` (`120ms`–`150ms`) with symmetric `data-starting-style` / `data-ending-style` and `data-ending-style:pointer-events-none`. `TooltipProvider` defaults to a `300ms` hover-intent delay.
- Sheets & Sidebar: `200ms` off-edge slide / rail collapse (`ease-[cubic-bezier(0.22,1,0.36,1)]`).
- Reduced motion (`prefers-reduced-motion: reduce`): collapses all transitions/animations except `[data-slot="spinner"]` / `.animate-spin` so loading indicators remain legible while preserving the `150ms` skeleton reveal delay (warm routes still never flash).

---

## 8. Copy Restraint & Operator Density

Admin panels are built for **repeat operators**, not first-time onboarding tours:
- **Omit `description`, `CardDescription`, and `FieldDescription` by default.** Only include one when it communicates a non-obvious constraint, side effect, unit/format rule, or live count — never to restate the heading or summarize fields already visible on screen.
- **Never repeat metadata in prose subtitles.** If owner, category, status, or timestamps already appear in `PageHeader` `meta`, `Facts`, or `DefinitionList`, do not paraphrase them into a header subtitle.
- **No `"e.g. ..."` sample-data placeholders** inside inputs; use short structural labels or omit the placeholder.
- **No duplicate error + hint**: when a field is invalid, render `<FieldError>` in place of `<FieldDescription>`.
