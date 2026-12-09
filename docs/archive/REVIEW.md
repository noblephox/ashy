# Panel UI, Animation, Guidelines & Performance Review

> **Owner:** Read-only UI Reviewer (do not edit externally — fixed items are verified and pruned on each review pass).
> **Last reviewed:** 2026-12-07 (Pass #15 — full kit source + live browser review of working-tree changes on top of `79a2479`: Pass #14 fixes, unified table controls/footer pager/right-click Select & Columns, `FilterField` pills, `TablePrefsProvider` SSR cookies, and `UnifiedDateCalendar`)
> **Base commit:** `79a2479` (`main`) + uncommitted working tree (65 modified, 11 untracked files)
> **Baseline checks:** `tsc --noEmit` PASS · `eslint` PASS · `vitest run` **24/24 files, 226/226 tests PASS** · `AGENTS.md`/`CLAUDE.md`/`GEMINI.md` parity PASS
> **Method:** Live browser QA (`1440×900`, `1024×800`, `1920×1080`, `375×812`; Dark & Light modes; 0 console errors, 0 hydration warnings, 0 failed requests) on `http://127.0.0.1:4310` (`/demo/*`, `/components/*`) + full read-only source audit of all changed/new kit files.
> **Pass #15 cleanup:** Verified **FIXED** and pruned all 4 Pass #14 items (`GEN-90` `PanelBreadcrumb` path-scoped `hidden` precedence, `GEN-91` `Facts`/`StatGrid` `@container` reflow + single-line `<dt>`, `GEN-92` `FILTER_BARE` `py-0`, `GEN-93` `SearchSelect` closed `Escape` propagation & open-state input `title` suppression). Below are the **kit-only** regressions and new defects introduced in the current working tree.

## Summary

| Category | P0 (Broken / A11y Violation) | P1 (Bug / Regression) | P2 (Polish / Hygiene) | Total |
|---|---|---|---|---|
| **1. General Bugs & Alignment** | 3 | 9 | 8 | **20** |
| **2. Animations** | 0 | 0 | 1 | **1** |
| **3. Guidelines & Guardrails** | 0 | 0 | 2 | **2** |
| **4. Performance** | 0 | 0 | 0 | **0** |
| **Total Open** | **3** | **9** | **11** | **23** |

Severity key:
- **P0** — Broken core functionality, silent corruption, or WCAG Level A violation.
- **P1** — Concrete kit interaction, layout, persistence, or routing bug affecting downstream apps.
- **P2** — Minor kit visual polish, edge case, or hygiene note.

---

## 1. General Bugs & Alignment

#### `[GEN-94]` `[P0]` Select Mode and Columns visibility menu are unreachable by keyboard (WCAG 2.1.1) and unreliable on touch/iOS
- **Where:** `components/kit/list-table.tsx:429, 431-452, 475, 507-516`; `components/kit/data-table.tsx:559-580, 590, 618-627`; `components/kit/virtual-table.tsx:351, 396-405`; `components/kit/columns-menu.tsx:105-238`
- **Root cause:** Removing the `Select` toggle (`void selectToggleLabel`) and `ColumnsMenu` trigger from `TableStrip` leaves right-click (`onContextMenu`) on table rows and `<thead>` as the **only** way to enter Select Mode (`selectionMode="toggle"`, default) or open `ColumnsContextMenu`.
- **Impact:**
  1. **WCAG 2.1.1 (Keyboard, Level A) violation:** Keyboard-only users (especially on macOS, which has no ContextMenu key, and on non-sortable/non-focusable `<th>` cells) cannot enter Select Mode or toggle column visibility.
  2. **Touch/iOS breakage:** Long-pressing a row with a stretched `RowLink` (`<a href>`) triggers the OS link preview instead of reliably firing `contextmenu`.
  3. **Dialog focus leak (`columns-menu.tsx:180-233`):** `ColumnsContextMenu` renders `role="dialog"` with `tabIndex={-1}` in a fixed portal with no focus trap, no arrow-key navigation, and no focus-out dismissal (`window` `blur` only) — pressing `Tab` leaves the popup open while moving focus into the page behind it.
- **Fix:** Provide keyboard-accessible triggers or shortcuts (or restore compact Select / Columns entry points, e.g. in `TableFooter` / `TableStrip`, alongside right-click shortcuts) and use a real menu/popover primitive (with focus management and Tab/focus-out dismissal) for `ColumnsContextMenu`.

#### `[GEN-95]` `[P0]` `handleRowRightClick` silently swallows `rowEvents(row).onContextMenu` on every selectable `ListTable` & `DataTable`
- **Where:** `components/kit/list-table.tsx:431-452, 580-583`; `components/kit/data-table.tsx:559-580, 705-708`
- **Root cause:** Both tables spread `{...rowEvents?.(row)}` onto `<TableRow>` and then override `onContextMenu` with `handleRowRightClick`. Whenever `selection` is provided, `handleRowRightClick` calls `event.preventDefault()`, toggles Select Mode, and returns early — never invoking `rowEvents?.(row)?.onContextMenu?.(event)`.
- **Impact:** Any table combining `selection` with `rowEvents` (such as `rowMenuOpeners`) silently breaks right-click row context menus.
- **Fix:** Either keep right-click exclusively for `rowEvents` / `RowMenu` when `rowEvents` is supplied (using a dedicated Select trigger), or compose a unified context menu offering row actions + "Select row".

#### `[GEN-96]` `[P0]` Standalone `DateField`, `DateRangeField`, and `DateTimeField` cannot clear a picked value once set (`allowClear` is dead)
- **Where:** `components/kit/date-field.tsx:157-158, 199, 486-512`; `components/kit/date-range-field.tsx:104-105, 152`; `components/kit/unified-date-calendar.tsx:33-36, 163-176`
- **Root cause:** `UnifiedDateCalendar` dropped the `Clear` and `Cancel` buttons from the sidemenu rail (leaving `canClear`, `onClear`, `onCancel` unused in `SharedProps`), while `DateField` and `DateRangeField` stubbed `void allowClear` and default `clearable = false`.
- **Impact:** Any standalone `<DateField>` or `<DateRangeField>` using defaults has no way to clear a picked date on the trigger or inside the popover. Worse, `<DateTimeField>` renders `<DateField>` without `clearable={true}`, making its entire clear handler (`date-field.tsx:498-503`) unreachable.
- **Fix:** Either wire `allowClear` to render a `Clear` action in `UnifiedDateCalendar` (or enable inline `clearable` by default on optional standalone pickers and inside `DateTimeField`) and remove dead props.

#### `[GEN-97]` `[P1]` `Facts` & `StatGrid` `@container` wrappers broke `app/kit.css`'s 24px inter-surface spacing rule
- **Where:** `components/kit/facts.tsx:43-45`; `components/kit/stat.tsx:77-79`; `app/kit.css:603-616`
- **Root cause:** `app/kit.css:603-616` targets direct children `.gap-8 > :is([data-slot="card"], [data-slot="card-grid"], [data-slot="stat-grid"], [data-slot="facts"]) + :is(...)`. Wrapping `<dl data-slot="facts">` and `<div data-slot="stat-grid">` inside outer `<div className="@container/...">` elements without moving `data-slot` onto the root wrapper breaks the adjacent-sibling selector, regressing gutters between `Facts`/`StatGrid` and following cards/`MainAside` from `24px` to `32px`.
- **Fix:** Move `data-slot="facts"` / `data-slot="stat-grid"` to the outer `@container` root element (or update `app/kit.css:603-616` to match the outer wrapper).

#### `[GEN-98]` `[P1]` `UnifiedDateCalendar` popover (`471px` tall on `< 640px`) clips above viewport top (`y = -50.97px`) on mobile (`375×812`)
- **Where:** `components/kit/unified-date-calendar.tsx:124-134`; `components/kit/date-field.tsx:393-397`; `components/kit/date-range-field.tsx:394-398`; `components/ui/popover.tsx:32-47`
- **Observed live:** On `/components/selects` at `375×812`, opening the calendar popover rendered a `294×471` popup positioned at `y = -50.97px`, clipping its top header above the viewport.
- **Root cause:** Below `sm`, stacking the preset rail under the calendar grid makes the popup `471px` tall. When triggered near vertical mid-screen on `812px` height, neither above nor below has `471px` clearance, and `PopoverPrimitive.Positioner` has no `sticky` / vertical-shift collision clamping to keep the popup inside the viewport.
- **Fix:** Enable vertical shift/sticky clamping on `PopoverContent` (or `DateField`/`DateRangeField`'s `PopoverContent`) and tighten mobile stacked calendar spacing so the popover always fits cleanly inside `375×667`–`375×812` viewports without clipping or scrolling.

#### `[GEN-99]` `[P1]` SSR table preference cookies (`panel_cols`, `panel_page_sizes`) are unscoped across panels, lack a 4KB size guard, can wipe valid cookies when `localStorage` is unavailable/cleared, and index plain objects without `Object.hasOwn`
- **Where:** `lib/column-prefs.ts:21-23, 30-90`; `lib/page-size-prefs.ts:9-11, 13-79`; `hooks/use-column-visibility.ts:41-52`; `hooks/use-page-size-pref.ts:28-38`; `components/kit/table-prefs-provider.tsx:40-52`
- **Root causes:**
  1. **Origin collision:** `localStorage` uses `panelStorageKey(...)`, but `COLUMN_PREFS_COOKIE = "panel_cols"` and `PAGE_SIZE_PREFS_COOKIE = "panel_page_sizes"` are unscoped global `Path=/` cookies. Two panels on the same origin overwrite each other's cookies and flash mismatched columns/page sizes on reload.
  2. **Destructive backfill:** When `localStorage` throws (`SecurityError`) or is cleared while cookies remain, `useSyncExternalStore` hydrates with `initialServerRaw`, flips to `null`, and the `useEffect` (`use-column-visibility.ts:49-52`, `use-page-size-pref.ts:35-38`) immediately writes `null` to the cookie — destroying the valid cookie preference.
  3. **No 4096-byte cookie cap:** Only `MAX_COOKIE_TABLES = 20` is enforced; `encodeURIComponent(JSON.stringify(map))` can exceed 4KB with long table/column IDs, causing browsers to silently drop the cookie write.
  4. **Prototype key hazard:** `parseColumnPrefsCookie` / `parsePageSizePrefsCookie` return plain `{}` objects and `TablePrefsProvider` reads `columns[tableKey]` / `pageSizes[tableKey]` without `Object.hasOwn` (e.g. `tableKey="constructor"` throws `TypeError` inside `serializeHidden`).
- **Fix:** Scope cookie names with the panel slug (like `panelStorageKey`), avoid deleting a cookie when `localStorage` is empty/unavailable on mount (or seed `localStorage` from the cookie), evict oldest entries until encoded cookie size `<= 3800` bytes, and use `Object.create(null)` or `Object.hasOwn`.

#### `[GEN-100]` `[P1]` `buildTableBudgetCss` overrides Tailwind `hidden sm/md/lg/xl:table-cell` on SSR, causing a first-paint column flash
- **Where:** `components/kit/table-columns.ts:503-506, 571-588`; `components/kit/list-table.tsx:486`; `components/kit/data-table.tsx:598`
- **Root cause:** `computeColumnRevealBreakpoints` sets `ownMinPx = Math.max(PRIORITY_MIN_WIDTH[col.priority ?? 1], legacy.containerMinPx ?? 0)`, ignoring `legacy.viewportMinPx`. For a column with `className="hidden lg:table-cell"` (no `priority`), `ownMinPx` is `0` while `isLegacyResponsive` is `true`, so `buildTableBudgetCss` emits an **unlayered** `<style>` rule `@container table (min-width:<revealPx>px){...{display:table-cell}}`. Unlayered CSS beats Tailwind's `@layer utilities` (`hidden`), forcing the column visible on SSR at `< 1024px` viewports whenever the table container exceeds `revealPx`, then hiding it after client hydration.
- **Fix:** Skip emitting `@container` reveal overrides for legacy viewport-hidden columns (or wrap the rule in `@media (min-width: <viewportMinPx>px)` / `@layer components`).

#### `[GEN-101]` `[P1]` `ColumnsContextMenu` has no Reset action, and `TableFooter`'s Reset pill disappears when `defaultHidden` columns are shown
- **Where:** `components/kit/columns-menu.tsx:102, 180-233, 300-302`
- **Root cause:** Despite its docstring (`plus Reset when customised`), `ColumnsContextMenu` renders no Reset control, and `TableFooter` gates `columns-hidden-pill` on `visibility?.customised && hiddenCount > 0`. When a table defines `defaultHidden={["region"]}` and the user unhides `"region"`, `customised` is `true` while `hiddenCount === 0`, leaving no UI to reset columns back to defaults.
- **Fix:** Render a `Reset columns` action inside `ColumnsContextMenu` whenever `visibility.customised` is true (matching `ColumnsMenu`), and/or handle the `customised && hiddenCount === 0` case cleanly.

#### `[GEN-102]` `[P1]` `DateRangeField` with `minDays >= 2` disables the focused start-day button on pick, dropping keyboard focus to `<body>`
- **Where:** `components/kit/unified-date-calendar.tsx:97-106`; `components/kit/date-range-field.tsx:416-432`
- **Root cause:** Selecting the start date sets `pickingEnd = true` and `rangeFrom = clicked`. Immediately, `spanMatcher` disables every date where `diffDaysInclusive(rangeFrom, date) < minDays` — including `rangeFrom` itself (`span = 1 < minDays`). Disabling the currently focused `<button>` drops focus to `document.body`, stranding keyboard users mid-range pick.
- **Fix:** Keep `rangeFrom` itself focusable/enabled (or move focus to the nearest valid end-day button) when `pickingEnd && minDays >= 2`.

#### `[GEN-103]` `[P1]` Active `FilterField` triggers hide their selected value from screen readers
- **Where:** `components/kit/filter-bar.tsx:297-300`; `components/kit/select-field.tsx:190`; `components/kit/multi-select.tsx:283`; `components/kit/date-field.tsx:298`; `components/kit/date-range-field.tsx:294`
- **Root cause:** Each control inside `FilterField` sets `aria-labelledby={`${id}-label`}` pointing solely to `<label id={`${id}-label`} className="sr-only">{label}</label>`. Under ARIA accessible-name computation, `aria-labelledby` overrides the button's visible text (`"Degraded"`, `"Failed +1"`, `"Nov 18, 2026"`), so screen readers announce only `"Status, button"` with no selected value.
- **Fix:** Reference both the label and value span IDs in `aria-labelledby` (e.g. `${id}-label ${id}-value`) or compose `aria-label={`${field.label}: ${visibleText}`}` when active.

#### `[GEN-104]` `[P1]` `SelectField` inside `FilterField` drops `aria-selected` & checkmark on the unset default option
- **Where:** `components/kit/select-field.tsx:294`
- **Root cause:** `const selected = value === option.value && (!field || field.active)` marks an explicit default option (e.g. `value="all"` / `"All owners"` when `active={owner !== null}`) as `aria-selected="false"` with no checkmark, inconsistent with `MultiSelect(multiple={false})` (`multi-select.tsx:414-427`).
- **Fix:** Compute `const selected = value === option.value` so the currently active default option shows its checkmark and `aria-selected="true"`.

#### `[GEN-105]` `[P1]` `Pager` footer scroll-anchor is consumed prematurely during async `ListTable` page transitions (`loading=true`)
- **Where:** `components/kit/pager.tsx:244-308`
- **Root cause:** `Pager` deletes `pendingFooterAnchors.delete(host)` on the first `sliceKey` (`${offset}:${count}:${total}:${pageSize}`) change and disconnects its `ResizeObserver` after `250ms`. In URL-driven server-paged `ListTable`s, `offset` updates immediately while `loading=true` still renders the previous page's rows, spending the anchor before the async response arrives and changes table height.
- **Fix:** Pass `loading` (or check `aria-busy="true"` on the enclosing table) and hold the anchor until loading settles before compensating and starting the 250ms settle window.

#### `[GEN-106]` `[P2]` Standalone `SelectTrigger`, `SelectField`, and `MultiSelect` retain `py-2` (`16px`) inside `h-8`/`h-7` triggers
- **Where:** `components/ui/select.tsx:98`; `components/kit/select-field.tsx:205`; `components/kit/multi-select.tsx:296`
- **Root cause:** `GEN-92` added `py-0` to `FILTER_BARE`, but standalone triggers outside `FilterField` still carry `py-2` inside `h-8` (`30px` inner → `14px` content height) and `size="sm"` `h-7` (`26px` inner → `10px` content height for `20px` `text-sm`).
- **Fix:** Replace `py-2` with `py-0` on `SelectTrigger`, `SelectField`, and `MultiSelect` triggers (they already use `flex items-center` + fixed `h-8`/`h-7`).

#### `[GEN-107]` `[P2]` `SelectField` & `MultiSelect` popovers inside `FilterField` hardcode `w-52` instead of matching `--anchor-width`
- **Where:** `components/kit/select-field.tsx:254-255`; `components/kit/multi-select.tsx:371-373`
- **Root cause:** Hardcoded `w-52` (`208px`) makes popovers narrower than full-width mobile filter `Drawer` controls (`w-full`) and wider active desktop pills (`> 208px`).
- **Fix:** Use `min-w-[max(var(--anchor-width),13rem)]` (with `max-w-[calc(100vw-2rem)]`) inside `FilterField` as well.

#### `[GEN-108]` `[P2]` `FilterField`, `FilterToggle`, and desktop `Reset` omit `pointer-coarse:h-10`, mismatching `SearchInput` (`40px`) on touch tablets (`>= sm`)
- **Where:** `components/kit/filter-bar.tsx:39-40, 180, 288-295, 352-359` vs `components/kit/search-input.tsx:134`
- **Root cause:** On coarse-pointer viewports `>= 640px` (tablets), `SearchInput` scales to `h-10` (`40px`) while sibling filter pills and `Reset` remain `h-8` (`32px`).
- **Fix:** Add `pointer-coarse:h-10` to `PILL` and desktop `filter-reset` (and adjust `FilterField` clear button inset on `pointer-coarse`).

#### `[GEN-109]` `[P2]` `DateField` & `DateRangeField` omit `data-slot="date-field"` / `data-slot="date-range-field"` when `clearable={false}`, breaking `OverflowRow` full-width popover sizing
- **Where:** `components/kit/date-field.tsx:369-392`; `components/kit/date-range-field.tsx:369-393`; `components/kit/overflow-row.tsx:358`
- **Root cause:** `OverflowRow` stretches collapsed date pickers via `[&_[data-slot=date-field]]:w-full` and `[&_[data-slot=date-range-field]]:w-full`, but both components only emit those `data-slot` attributes on the optional `effectiveClearable` wrapper `<div>`.
- **Fix:** Emit `data-slot="date-field"` / `data-slot="date-range-field"` on the trigger `<Button>` when `!effectiveClearable` as well.

#### `[GEN-110]` `[P2]` `Pager` nests `aria-live="polite"` inside `<button data-pager-jump>` whose `aria-label` overrides its subtree
- **Where:** `components/kit/pager.tsx:365-370, 425-434`
- **Root cause:** Screen readers commonly suppress live-region announcements inside an interactive `<button>` whose accessible name is replaced by `aria-label`.
- **Fix:** Render a sibling `<span className="sr-only" aria-live="polite">` outside the button (or keep `aria-live` on a non-interactive status node).

#### `[GEN-111]` `[P2]` Select Mode blocks pointer clicks on inner row controls via CSS (`pointer-events: none`) but leaves them keyboard-focusable & activatable
- **Where:** `app/kit.css:299-315`; `components/kit/list-table.tsx:625-666`; `components/kit/data-table.tsx:742-789`
- **Root cause:** `pointer-events: none` in `kit.css` does not prevent `Tab` + `Enter` from activating inner links, chips, or row menus during Select Mode, navigating away and dropping selection. Additionally, each Select Mode row exposes both a `checkbox "Select row"` (`SelectCell`) and a `button "Select row"` (`RowAction`, `tabIndex={-1}` but still in the accessibility tree).
- **Fix:** Apply `inert` to non-select cell content wrappers while `inToggleSelectMode` / `inSelectMode` is true, and mark the stretched mouse-only `RowAction` overlay `aria-hidden="true"` when `SelectCell` already provides the keyboard/a11y checkbox.

#### `[GEN-112]` `[P2]` `MultiSelect` with pinned options (`separator: true`) displays `"No matches."` when search matches a pinned option
- **Where:** `components/kit/multi-select.tsx:131-135, 431-448`
- **Root cause:** `pinned` options are excluded from `shownRest` filtering, and the empty message checks only `shownRest.length === 0`.
- **Fix:** Filter `pinned` options by `query` (or gate `"No matches."` on `pinned.length + shownRest.length === 0`).

#### `[GEN-113]` `[P2]` Minor edge cases: `SearchSelect` option `title` tooltips, `VirtualTable` SSR budget parity, and `useRowSelection` reset notice
- **Where:** `components/kit/search-select.tsx:139-141`; `components/kit/virtual-table.tsx:236-247`; `hooks/use-row-selection.ts:66-67`
- **Details:**
  1. `SearchSelect` (`search-select.tsx:139-141`) still sets unconditional native `title` attributes on open `ComboboxItem` option rows, allowing native browser tooltips to overlap the open listbox (unlike `MultiSelect`, fixed in `GEN-87`).
  2. `VirtualTable` (`virtual-table.tsx:236-247`) omits the `buildTableBudgetCss` SSR `<style>` added to `ListTable` and `DataTable`, so width-shed columns can still flash on hard reload.
  3. `useRowSelection` (`hooks/use-row-selection.ts:66-67`) checks `prune(selected, rowIds).length > 0` before setting `clearedByReset`, suppressing the `"Selection cleared: filter changed"` notice if a caller passes already-filtered `rowIds` in the same render as `resetKey`.

---

## 2. Animations

#### `[ANIM-15]` `[P2]` `Drawer` swipe-gesture `transform` transition hygiene note
- **Where:** `components/ui/drawer.tsx:131`
- **Note:** Intentionally paired with `transform-[translate3d(...)]` for Base UI swipe math; keep verified on physical touch devices.

---

## 3. Guidelines & Guardrails

#### `[GUIDE-07]` `[P2]` *(Narrowed)* Remaining `app/demo/` widget coverage gaps
- **Now exercised in `app/demo/`:** `CodeEditor`, `DataTable`, `DateField`, `DateRangeField`, `Disclosure`, `EntityChip`, `KeyValueGrid`, `Meter`, `SearchSelect`, `Segmented`, `StatusChip`.
- **Not yet exercised in `app/demo/`:** `Accordion`, `CodeBlock`, `ContextMenu`, `DateTimeField`, `OverflowList`, `Resizable`, `ScrollArea`, `ThemeToggle`, `Toggle`/`ToggleGroup`, `VirtualTable`.

#### `[GUIDE-08]` `[P2]` Stale kit docstrings, dead `FilterSizer` export, and unused `selectToggleLabel` prop after table-controls redesign
- **Where:** `components/kit/filter-context.tsx:61-87`; `components/kit/filter-bar.tsx:79-80, 244-247`; `components/kit/list-table.tsx:124-135, 240-245, 429`; `components/kit/data-table.tsx:210-219, 302-304`; `components/kit/select-field.tsx`; `components/kit/multi-select.tsx:65`
- **Root cause:**
  1. `FilterSizer` is exported and promised in `FilterBar`/`FilterField` docs ("never changes width when its value does: nothing beside it moves"), yet never wired into `SelectField`/`MultiSelect`/`DateField`/`DateRangeField`, so filter pills still resize on selection.
  2. `ListTable` and `DataTable` JSDocs still describe top-row `Pager`, `Select` toggle (`void selectToggleLabel`), and `Columns` menu buttons, and `SelectField`/`MultiSelect` docs still mention removed footer actions.
- **Fix:** Either wire `FilterSizer` into filter controls (or remove it and update docs to match content-sized pills) and sync `ListTable`/`DataTable`/`SelectField`/`MultiSelect` JSDocs and props with the current implementation.

---

## 4. Performance

*(No open items — all Pass #5–#6 Performance findings remain clean.)*
