# Issues

The one log of what is wrong with the kit and what was done about it.
Every entry goes through `.agents/skills/ashy-fix/SKILL.md` and records where
the problem belonged, what it reached, how it was fixed and what guards it now.
Families and invariants: `docs/KIT_MAP.md`.

## Open

### FIX-034 · TODO: review date picker and add proper time / datetime pickers
- **Asked for (2026-12-10, expanded 2026-12-11):** review the date picker UX/ergonomics, add a good-looking standalone time picker (`DateTimeField` currently has a bare `HH:MM` text box beside the date), and evaluate a unified datetime picker.
- **Layer / family / owner:** kit · Dates · `date-field.tsx`, `date-range-field.tsx`, `unified-date-calendar.tsx`.

### FIX-035 · Left over from review round 1
- Accepted nowhere yet, seen while fixing: on a phone Overview drops 28px when "updated" wraps under the title; an unknown `/demo/...` address now answers 200 (with noindex) instead of 404.
- Resolved: `"1 fires"` on a stream report (`FIX-039`), `/demo/schedules` and `/demo/system` first-load skeletons (`FIX-039`), form `MultiSelect` screen-reader value announcement (`FIX-042`), and `PopoverContent` `max-h-(--available-height) overflow-y-auto` cap (`FIX-044`).
- Declined by the user: two-line rule rows on a phone; widening the top bar's side padding.

### FIX-007 · Status column width is a guess
- **Seen:** `w-24` status columns were 6px narrower than a "Degraded" badge on `/demo/items` and the tables matrix.
- **Layer / family / owner:** kit · Tables · column model
- **Scope:** every badge or meter column sized by a width class.
- **Done so far:** the four columns are `w-28`; `e2e/cell-geometry.spec.ts` now fails on any cell whose content is wider than it.
- **Proposed fix class:** fix the owner: a column sized from its content kind (its status map's widest label) instead of a class. Depends on FIX-006.

### FIX-011 · Tests that assert class names
- **Scope:** about 70 assertions across `tests/todo-features.test.tsx`, `tests/kit-components.test.tsx`, `tests/table-controls.test.tsx`, `tests/review-pass14-fixes.test.tsx`; two files are named after review passes, not behaviour.
- **Proposed fix class:** replace with behaviour or geometry checks as each family is touched; rename the files by what they cover.

### FIX-012 · WebKit table matrix tests are flaky in a full run
- **Seen:** two full `npm run e2e` runs each failed one `webkit` test in `e2e/tables-matrix.spec.ts` (test 5 before this log's changes, test 11 after). The same project passes 36 of 36 when run alone three times.
- **Layer:** guards · `e2e/tables-matrix.spec.ts`
- **Likely cause (not confirmed):** the spec waits on fixed timeouts (52 `waitForTimeout` calls) and loses the race when all projects run in parallel.
- **Proposed fix class:** fix the owner: wait on the settled state (`settle()` in `e2e/audit.ts`) instead of a timer. Retries would hide it.
- **Why it matters:** CI now runs e2e, so this can turn a run red at random.

### FIX-015 · Popup widths have no rule
- **Layer / family:** primitives and kit · every popover
- **Scope:** the base popover is a fixed 288px; the kit's ten popovers override it about seven ways (`w-52`, `w-64`, `w-80`, `w-auto`, `w-fit`, two formulas). Menus, selects and tooltips each have their own, sounder rule.
- **Proposed fix class:** fix the owner (`components/ui/popover.tsx`): three sizes chosen by content. Fit content with a cap (lists, menus); match the trigger (selects); fixed (popups you type into). Callers stop passing widths.
- **Done so far:** the fold popup fits its content (FIX-014); filter option lists fit their longest option (FIX-025). Still on their own rules: the same lists used as form fields (`MultiSelect` 208px, `SelectField` at least 208px), `SearchSelect` (at least 288px), the pager jump, date popups and the base popover's 288px.

### GUIDE-07 · Remaining UI primitive coverage in `/demo`
- **Scope:** four UI primitives (`ContextMenu`, `Resizable`, `ScrollArea`, `ToggleGroup`) are not yet exercised on a `/demo` screen (`GEN-94`..`GEN-113`, `ANIM-15`, and `GUIDE-08` from the 2026-12-07 review are fixed and pruned).

## Fixed

### FIX-054 · `contentWidth` did not measure `RowMenu` (`28px`) in `width: "fit"` columns
- **Seen (2026-12-13, blind panel benchmark R3):** Putting `<RowMenu />` in a column with `width: "fit"` (instead of `cellKind: "menu"`) returned `null` from `contentWidth()`, collapsing the empty-header column to cell padding and causing the `28px` `RowMenu` trigger to paint 10px past its cell border.
- **Layer / family / owner:** kit · Tables · `components/kit/cell-width.ts`.
- **Fix class:** fix the owner (`if (type === RowMenu) return 28`).
- **Guard:** `tests/table-widths.test.tsx`, `e2e/cell-geometry.spec.ts` (`auditCells`).

### FIX-053 · `KpiCard` mobile sparkline symmetry & `invalid` prop parity on `DateField`/`DateTimeField`/`SelectField`
- **Seen (2026-12-13, blind panel benchmark R2):** On 390px phones (`KpiCard` width ~175px < `12.5rem`), `flex-wrap` caused sibling `KpiCard`s with 5-digit numbers (`29,334`) to wrap their sparkline onto line 2 while short values (`0.2%`) stayed inline, misaligning the row; separately, `DateField`, `DateTimeField`, and `SelectField` accepted only `"aria-invalid"` while other kit controls accepted `invalid`.
- **Layer / family / owner:** widgets (`components/widgets/kpi-card.tsx`) & kit (`components/kit/date-field.tsx`, `components/kit/select-field.tsx`).
- **Fix class:** fix the owners (`flex-col @[12.5rem]/kpi:flex-row` on `KpiCard`; optional `invalid?: boolean` alias on `DateField`, `DateTimeField`, `SelectField`).
- **Guard:** `tests/widgets.test.tsx`, `e2e/dashboard-widgets.spec.ts`, `tests/calendar-date-field.test.tsx`.

### FIX-052 · `CutText` rendered inline `<span>` that failed to truncate inside `<td>`
- **Seen (2026-12-13, blind panel benchmark R1):** Using `<CutText>` directly inside a `DataTable`/`ListTable` cell (`display: table-cell`) rendered `<span className="truncate">` (`display: inline`), so CSS `text-overflow: ellipsis` never applied and long text painted 50–82px past the cell boundary over adjacent columns.
- **Layer / family / owner:** kit · Data display · `components/kit/cut-text.tsx`.
- **Fix class:** fix the owner (`cn("block min-w-0 truncate", className)`).
- **Guard:** `tests/cut-text.test.tsx` (block + min-w-0 + truncate assertion inside `<td>`), `e2e/cell-geometry.spec.ts` (`auditCells`).

### FIX-051 · Bug sweep: every screen clicked through (about 100 findings)
- **Kit:** `TableCore` derives a phone Sort from sortable columns when `sortOptions` is omitted and uses numeric labels on numeric columns even when left-aligned (replacing per-screen patches); `clamp-2` (`app/kit.css`, `cut-text.tsx`) uses a real two-line clamp with `...`; the command palette (`command-palette-body.tsx`) tracks new results and drops stale ones on Enter; `RouteProgress` no longer sticks on fast navigation during its fade; `NotificationsBell` keeps keyboard focus on Mark read / Mark all read and renders "Open Activity" as a real link via `LinkButton` (optional `onClick` and `data-*` props); `useCloseGuard` (`leave-guard.tsx`) catches browser Back on dirty dialogs; lists stay fresh after Back from a detail edit (`lib/api.ts`, `nav-trail.tsx`); `useFormState`, `DateTimeField` and `FormField` clear errors on empty time, check unblurred times on Save/Enter/Ctrl+S, place `aria-describedby` on the real control and tie labels to `Slider`; `QueryFilters` keeps focus when the last chip is removed and `parseFilterRules` (`lib/filter-engine.ts`) drops disallowed operators; `MultiSelect` stays open for several picks in the phone Filters drawer; `DonutChart` exposes its folded "Other (n)" slice via tooltip, keyboard and touch; `safeHref` (`lib/safe-href.ts`) allows same-page `#fragment` links while still rejecting unsafe schemes; `PageHeader` actions wrap only on overflow and `OverflowList` fills its cell; `FormBar` skeletons never double up (`app/kit.css`, `form-bar.tsx`); `PageSkeleton` / `SkeletonFilters` (`states.tsx`) accept a `filters` pill count and reserve Reset's lane; docs `NextLink` / `UseWhen` (`components/docs/doc.tsx`) wrap long labels on narrow screens and docs search matches titles and aliases.
- **Demo and docs:** Overview sorts Level by severity, keeps "Needs attention" names readable on phones (secondary tag chips hidden below `sm`, to confirm) and syncs Unread alerts with the bell; Items fixes BulkBar's off-page count; Executions keeps the copy button beside the key at 390px; Groups searches descriptions too and Policies refreshes counts after Back; Rules sets `?inspect=new`, names off-page rules on bulk delete, restores Activity's Target column width and renders deleted targets as plain text; Stream shows message, trace ID and latency on phones and sorts trace IDs as text; Schedules leaves paused CSV next-runs blank and clears the heatmap slot on filter change; Settings ties the slider label; Stream report tooltips show exact digits; docs align Tabs and CodeEditor keyboard notes, fix the "Use RadioGroup" anchor, give the tables matrix a real Updated spread and isolated row menus, stop `PageFreshness` refreshing on mount under StrictMode, remove sideways scroll on `/layouts` on phones, and keep typed digits in the Lab width input.
- **Guards:** `e2e/docs-s8`, `filter-query`, `page-margins`, `phone-lists`, `route-skeletons`, `dialog-forms`, `tables-matrix`, `table-fit`, `demo-screens`, `row-actions`, `shell-navigation`, `popups`, `dashboard-widgets`; `tests/safe-href`, `f1-fixes`, `demo-f3-fixes`, `fleet-s5-fixes`, `docs-s8-fixes`, `states`, `table-phone-rows`, `query-filters`, `multi-select-match`, `form-errors`, `keyboard-sr`, `leave-guard-nav`, `commands`, `notifications-bell`, `cut-text`, `details-numbers`.
- **Left open:** upstream Next.js 16 dev `Performance.measure` error on not-found detail routes; other many-pill list skeletons (`executions`, `groups`) may still differ in height at 1280px (only `items` was measured and fixed); `/studio` ideas deferred (Reset keeping sort, phone filter drawer buttons at the bottom, Overview date range in URL, Critical column on tablet, preview-only docs button feedback, TreeList chevron and Matched streams arrow keys, CodeEditor gutter jump while mono loads); full e2e suite still to run before tagging.

### FIX-050 · Round B: keyboard, screen reader, phone and tablet, top bar (24 findings)
- **Phone and touch:** a table with no `mobileRow` gets a phone row built from its columns, so no table scrolls sideways; every pressable control under 40px has an invisible 40px touch area (`touch-hit`), option and menu rows grow to 40px; Select sits in the phone's Sort row; a short landscape screen gets the phone filter strip; the health day strip opens a day by tap or keys; phone page tabs span the row; FormGrid has two columns from 52rem (tablet landscape).
- **Keyboard and screen reader:** QueryFilters' lists work with arrows, Enter and Tab; the pager's arrow keys never act while another widget uses arrows; a field's hint, change and error are its description (`FormField`, and `Field` for dialog forms); the slider shows its focus ring; charts get captions with their figures from the data (`lib/chart-caption.ts`, a chart's `summary` names it only); the week heatmap is one Tab stop with arrows inside; row checkboxes are named after their row; Tab never lands under the bulk bar.
- **Top bar:** the palette ranks page names first and an empty search row never takes the highlight (cmdk does not reorder groups; the palette does), finds executions, alert groups and policies by name and id, shows ids (`secondary`), has New actions (`useCommands`), and uses the menu's words (Mode / Look / Accent) with the D shortcut shown; opening a notice marks it read (`markReadOnOpen`) and notices appear in Activity.
- **Skeletons:** a section's list page and its skeleton moved into a `(list)` route group (items, groups, policies, reports, executions), so opening a record never flashes the list's skeleton; skeletons draw the phone list below `sm`.
- **Guards:** `e2e/touch-targets`, `phone-lists`, `keyboard-sr`, `route-skeletons`; `tests/keyboard-sr`, `table-phone-rows`, `notifications-bell`, `commands`.
- **Left open:** under heavy parallel load on the dev server some specs time out (they pass alone); real-device long-press was not checked.

### FIX-048 · Round A: details, states, data at scale (23 findings)
- **States:** the demo's root `loading.tsx` is a neutral title skeleton (the Overview's own moved to `(overview)/`), so a slow section never flashes the Overview; skeletons match their pages, phone lists included, row count from the page-size cookie (`e2e/route-skeletons.spec.ts`); a failed refresh with data on screen is a one-line "Could not refresh ..." strip (`ErrorState stale`); a failed bulk action says so once and keeps the selection (`useBulkRunner ... { failed }`); busy buttons show a spinner in place of their icon, `busyLabel` is gone; empty Groups and Policies show an EmptyState; the demo stamps changes with its own clock (`demoNow()`).
- **Tables at scale:** a cuttable `fit` column stops at 240px (`MAX_FIT_PX`) so the name keeps its room; the cell-width memo no longer re-runs on every live tick (`tests/table-widths.test.tsx`); time columns fit dates from other years and `ago` turns into a date after 30 days; cut text follows its own direction (RTL); a missing value reads "—"; counts in the bulk bar have separators.
- **Details:** `KeyValueGrid` values are plain, mono only for the keys in `mono`; numbers from 1M up are compact with the exact value on hover (`compact`, `BigNumber`); donuts fold to the top 4 plus "Other (n)", tiny shares read "<1%" (`share`); check modes are grey pills; health figures share one colour rule (`healthTone`); Reset baseline is an outline button with a plain confirm; the stream breadcrumb includes its group (`SetCrumb parents`); rows stop repeating their line's facts.
- **Kept by choice:** warm accents keep their filled primary (option A).
- **Left open:** on routes whose data arrives in one piece React renders without the section skeleton (only the neutral one can show); a cut target chip leaves a gap before its arrow; very long item names clamp to two lines without "..." (resolved by FIX-051).

### FIX-047 · Colours for everyday use (17 findings)
- **How:** three reviewers (dark, light, accents and states) measured every text role on every surface and drew options on real pages; the user picked in the studio: Graphite dark, Paper light, the grey pill for a healthy state, four named looks, a crisp light focus ring.
- **Owners:** `app/themes.css`, `app/kit.css` (tokens and derivations, so every accent, base and contrast step follows), `status-badge.tsx`, `meter.tsx`, `theme-switcher.tsx`, `lib/themes.ts`, `lib/ashy-meta.ts` (default intensity is Medium; it shipped Vivid).
- **Guards:** `tests/theme-colours.test.ts` (text, grey, warn and ring contrast on every base and step; warn lighter than critical; ash ink neutral), `tests/themes.test.tsx` (first look equals the defaults), `e2e/themes.spec.ts`.
- **Left open:** the 16% ash focus halo is one CSS rule over `ring-ring/50` written in about 30 components (a halo token would be cleaner); copper, moss, coral and garnet are only marked "not for status-heavy panels", their hues were not moved; the 3rd and 4th chart greys are hard to tell apart (fold into "Other").

### FIX-046 · Four browser tests had gone stale
- **Seen (2026-12-12):** each fails the same way on a fresh server at `2b98b63`, so none comes from the merge (FIX-045): `e2e/row-actions` "acknowledges it" (Acknowledge is disabled) and "pauses and activates it" (the button's name now includes its hidden pending label, "ActivateActivating..."), `e2e/popups` "a limit shows its own unit" (the cell reads "320 ms" but the `\d ms` pattern misses: likely a narrow space), `e2e/dialog-forms` check sheet (15px under the heading, 16 expected).
- **Likely cause:** `ActionButton`, the unit formatter and sheet padding changed in `2b98b63` without these specs.

- **Fix class:** the tests, not the app: each followed a deliberate change. Executions' unjudged filter is a `QueryFilters` rule now (`filter=unjudged:is:true`); a busy button's text includes its hidden label (read `innerText`); a number and its unit are joined by a no-break space (match `\s`); a sheet's heading is a band with a line, and content starts 16px below that line; error messages end without a full stop.
- **Checked:** the five specs these live in pass (27 tests).

### FIX-045 · Duplicates merged (tables, selects, filters)
- **Tables (was FIX-006):** `DataTable` and `ListTable` are thin wrappers over `TableCore` (`table-core.tsx`): one column model (`ColumnLayout`), one row interaction, one cell renderer, one width path, phone list, footer and bulk bar. `mobileRow`, `sortOptions`, `multiline` now work on both. 531 lines fewer. Guard: `tests/table-parity.test.tsx`.
- **Selects (was FIX-009):** `SelectField` and `MultiSelect` share `option-list.tsx`; one range formatter (`dayRange`). 250 lines fewer. `SearchSelect` stays on the combobox: focus stays in its input, a different keyboard model.
- **Filters:** the Any / All switch is gone (picks in a filter mean any). `QueryFilters` stays for precise queries and is the filter of `/demo/executions`, filtered and counted by the mock backend, rules in one URL param. `lib/facets.ts` is a thin wrapper over `filterRows` (`lib/filter-engine.ts`).
- **Checked:** every route before and after, 1440 dark, light and phone: only Executions' filters changed (other differences were demo data reset by a server restart).
- **Left open:** a `DataTable` cell that returns a bare string misses the 1px optical centring `ListTable` text gets; status columns still sized by class (FIX-007); form widths of the two lists (208px vs at least 208px, FIX-015).

### FIX-049 · Base brightness and tint were one control
- **Asked for (2026-12-12):** Monochrome's Flavour changed brightness while every family's Flavour changed tint; and families were not equally bright (dark canvas: Nord 0.185, Midnight 0.14, Flint 0.14, the rest 0.155).
- **Layer / family / owner:** tokens · themes · `app/themes.css`, `lib/themes.ts`, `components/theme-provider.tsx`, `components/kit/theme-switcher.tsx`, `app/layout.tsx`.
- **Fix class:** fix the owner. New `data-contrast` axis (low / standard / high; cookie `ashy_contrast`, `ashyMeta.defaultContrast`) owns the canvas lightness for every base (light 0.932 / 0.96 / 0.98, dark 0.19 / 0.155 / 0.12); bases set only hue and tint. The three neutrals became one `mono` base (28 bases). Switcher: Base, Tint (disabled on Monochrome; a family keeps the last tint), Contrast. Legacy `smoke` / `flint` / `carbon` read as `mono` at low / standard / high (`readBase`).
- **Five steps (2026-12-12, follow-up):** three levels jumped 0.035 in the dark; contrast is now 5 even steps over the same range (`"1"`..`"5"`, 3 standard; dark 0.19 / 0.1725 / 0.155 / 0.1375 / 0.12, light 0.932 / 0.946 / 0.96 / 0.97 / 0.98), shown as a stepped level-meter row between "Low" and "High".
- **Seven steps (2026-12-12, follow-up):** the top stays (dark 0.12, light 0.98) and the low end reaches further: `"1"`..`"7"`, 5 standard (unchanged canvas 0.155 / 0.96); dark 0.225 / 0.2075 / 0.19 / 0.1725 / 0.155 / 0.1375 / 0.12 (even 0.0175), light 0.912 / 0.922 / 0.932 / 0.946 / 0.96 / 0.97 / 0.98 (light step 1 is capped by muted-foreground AA on `--sidebar-accent`; 0.904 failed at 4.44:1). `readContrast` reads `low` / `standard` / `high` as 3 / 5 / 7 and legacy neutrals map to 3 / 5 / 7, the same canvases as before.
- **Guard:** `tests/theme-colours.test.ts` (every accent × 28 bases × 7 contrast steps × 3 intensities × 2 modes; equal canvas per step), `tests/themes.test.tsx` (no base sets `--base-l`, even steps, CSS matches `CONTRAST_CANVAS`, legacy ids and names, switcher), `e2e/themes.spec.ts` (contrast on first paint).

### FIX-043 · Calm dark surfaces, Carbon lift, accent intensity
- **Asked for (2026-12-12):** dark mode was tiring after a while (tinted canvas, bright card layer, saturated accents); judged in `/studio` against the shipped look on the real Overview screen.
- **Layer / family / owner:** tokens · themes · `app/themes.css` (dark ladder, intensity rules), `lib/themes.ts` (levels, swatches), `components/theme-provider.tsx` (`colorIntensity`), `components/kit/theme-switcher.tsx` (Soft / Medium / Vivid row).
- **Scope:** every screen in dark mode (surfaces); every screen at a non-default intensity (accent, ring, charts). Light surfaces unchanged.
- **Fix class:** fix the owner. Dark ladder: tint chroma ×0.4, canvas −0.02 (Carbon raised 0.085 → 0.12 instead: it read as pure black), cards +0.045 (was +0.072), popovers +0.097, sidebar +0.024; the Carbon sidebar special case is gone. New `data-intensity` axis (cookie `ashy_intensity`, `ashyMeta.defaultIntensity`, default `vivid` = the old look): themes set raw `--theme-primary`, `--theme-ring`, `--theme-chart-1..5`; one shared rule scales their chroma into `--primary`, `--ring`, `--chart-*` (accent ×0.6 / 0.8 / 1, charts ×0.75 / 0.875 / 1). Status colours are not scaled. Peony light primary L 0.58 → 0.57 so its white ink holds 4.5:1 at Soft.
- **Guard:** `tests/theme-colours.test.ts` now checks every accent on all 30 bases at all 3 intensities, and that intensity scales chroma only; `tests/themes.test.tsx` (switcher + persistence); `e2e/themes.spec.ts` (intensity on first paint).
- **Pairings (decided 2026-12-12):** reviewed every accent × base in `/studio` (all pass contrast; with the calm dark tint the family barely shows in dark, and in light it shows as the canvas rim). Every accent now offers all 30 bases (`basesForTheme`), its 3 suggested families listed first and the rest under "Other bases" (`familiesForTheme`); switching accent keeps the base.

### FIX-042 · Cleanup & alignment (governance, docs/skills, tracker & regression guards)
- **Governance (`scripts/ashy.mjs`, `scripts/kit-map.mjs`, `eslint.config.mjs`):** brought `components/widgets/` under the same kit-map and lint governance as `components/kit/`; relocated `lib/tokens.ts` out of runtime `lib/` into `components/docs/`.
- **Dead code & archive cleanup (`FIX-008`):** removed parked kit files (`components/kit/filter-chips.tsx`, `components/kit/overflow-row.tsx`) and their tests, plus `docs/archive/`.
- **Docs & skills alignment (`FIX-010`):** deduplicated and aligned `docs/` and `.agents/skills/ashy/` against the live tree; added `tests/docs-drift.test.ts` to fail on stale paths or identifiers.
- **Remaining fixes & tracker prune:** finished `GEN-105` by passing `loading` to `<Pager>` across all four `ListTable` demo screens (`items`, `executions`, `activity`, `system` events & audit); fixed `FIX-035` standalone/form `MultiSelect` screen-reader value announcement via `aria-describedby` on an `sr-only` selected-values span; pruned resolved `GEN-94`..`GEN-113`, `ANIM-15`, and `GUIDE-08` from `ISSUES.md` (retaining narrowed `GUIDE-07`).
- **Regression guards:** added `tests/round4-invariants.test.tsx` covering `BulkBar` exit snapshot & `body[data-has-bulk-bar]` timing, `DataTable` Select Mode non-remount + `inert`, `TreeList` collapsible keyboard navigation, `DateTimeField` invalid-time callback & undo reset, `FormField layout="switch"` reserved note track, `CopyButton` width-locked label grid, and standalone `MultiSelect` screen-reader description.

### FIX-041 · Review round 4 (iteration 3 — animations & motion audit): 37 findings
- **How:** six parallel animation & motion auditors (Load/Route, Shell/Disclosures, Tables/Bulk, Overlays/Toasts, Charts/Widgets, Controls/Reduced-Motion); 37 interactive Before/After specimens with Slow-Mo (3x) in `/studio`, all 37 picked.
- **Load & Route:** pre-paint `data-sidebar-auto-fold` inline script before `foldBeforePaintScript()` eliminates the 207px narrow-desktop hydration jump (`768–1279px`) + `sidebar_state` SSR cookie read in Docs/Studio layouts; atomic `[data-theme-switching]` + layout flush + double-rAF (`withInstantThemeSwitch`) shared for Light/Dark switches too; `ShellScrollReset` and `NavTrail` moved to `useIsomorphicLayoutEffect` with `hasPendingScrollRestore()` and `[data-slot="page-skeleton"]` wait; synchronized child skeleton pulse delay, `animate-skeleton-in` on table/calendar skeletons, 3-zone `SkeletonTable` footer, and aligned `loading.tsx` row counts; `Freshness` SSR width sizer eliminates ~89px header shift + `ThemeToggle` CSS `dark:hidden`/`hidden dark:block` pre-mount icon; `FormBar` bottom-anchored SSR fallback + 56px reserved footer band on `PageSkeleton variant="form"`.
- **Shell & Disclosures:** asymmetric sidebar rail collapse/expand timing (`duration-75` out / `duration-150 delay-75` in, `text-clip`), coordinated numeric badge vs rail dot timing, and smooth `SidebarGroupAction`/`SidebarMenuAction` fade; `Segmented` measures `top` & `height` (`translate3d`) fixing the 2px `FIX-040` indicator overhang; `Tabs` indicator switched to composited `translate` gated by `not-data-[activation-direction=none]:` + entry-only `TabsContent` fade; `CollapsibleContent` inner wrapper eliminates 8px `KeyValueGrid` border-box snap + Base UI `Collapsible` animated branches in `TreeList`; synced 200ms budget-curve chevrons across `Accordion`, `Disclosure`, `KeyValueGrid`, and `TreeList`.
- **Tables & Bulk:** `BulkBar` snapshots `trailing`/`children` during exit so `Done` & divider never vanish on frame 0 + `transition-opacity` on disabled actions; `body[data-has-bulk-bar]` keyed on `open` with composited `ToastViewport` `translate`, `padding-bottom` transition on `[data-slot="main-scroll"]`, and `overflow-hidden` on mobile `[data-select-box]`; Select Mode applies `inert` directly on `<TableCell>` (zero cell subtree remounts); 100ms delay before `TableBody` refresh dimming (`opacity-50`); `SortHead` single `ArrowUpIcon` 180deg flip, `activeRowId` `box-shadow` transition, mobile row open-menu tint & transition; `FilterBar` 150ms `Reset` exit + `CountBadge`/`ClearButton` entrance, `Pager` 1-page `navRef` scroll-anchor & `initialFocus={inputRef}`.
- **Overlays & Toasts:** `Toast` unified on `200ms cubic-bezier(0.22,1,0.36,1)` (`ToastContent` 150ms), symmetric enter/exit, and preserved `var(--offset-y)` on `data-expanded` close; `Tooltip` `data-instant:transition-none data-instant:duration-0` + inline-start/end offsets + unmounted while `NotificationsBell` is open; `Sheet` & `Drawer` 200ms locked backdrop/panel transitions, solid opaque `SheetContent`, scoped `Drawer` `will-change-transform` & handle curve; deferred state resets to `onOpenChangeComplete` in `ConfirmDialog`, `CommandPalette`, `SearchSelect`, and `OverflowList` (`delay={250}`/`closeDelay={180}`); `CommandPalette` `origin-top`, `AlertDialog` nested blur parity, and `Select`/`ContextMenu` `data-ending-style:overflow-hidden`.
- **Charts & Widgets:** shared `CHART_ANIMATION_EASING` (`cubic-bezier(0.22,1,0.36,1)`) + `useChartAnimateOnce` data-signature latch across `TimeSeries`, `SeriesChart` (hoisted static `Bar` `radius`), `DonutChart`, `GaugeChart`, and `Sparkline` (no parent re-render replays, reduced-motion-aware `TimeSeries` draw-in); `DonutChart` `INITIAL_DIMENSION = 200x200`, static empty track, and keyed `filled`/`empty` `Pie`; `ChartTooltip` default `120ms` budget curve; smooth `Waveform` rAF interpolation, `PulseBars` height+color transition, `TickerNumber` frame-1 clamp & live reduced-motion sync; unified `duration-300` budget curve across `BarList`, `Meter` (+ tone color), `Progress`, `ShareBar`, and `RankedList`; `Freshness` `onAnimationIteration` full-turn finish & `QuoteCarousel` clipped cross-fade with steady rating-row height.
- **Controls & Reduced Motion:** unified `transition-[color,background-color,border-color,box-shadow] duration-150` across all 14+ inputs/triggers including `CodeEditor` & `FieldLabel`; 150ms scale+opacity transitions on `Checkbox`, `RadioGroupItem`, and `MultiSelect` indicators; tonal-only `:active` press fills (`scale: none`) & `not-aria-disabled:` hover guards on `Button` + darkened `NumberField` stepper press; `CopyButton` & `CodeBlockCopyButton` cross-scale `text-ok` icon + `inline-grid` fixed label width; `FormField layout="switch"` reserved `min-h-[1.125rem]` note track + `FormBar`/`FieldNote` micro-fade; `Calendar` `focus-visible`-only day ring, instant range hover preview, and directional 150ms month switch; `prefers-reduced-motion: reduce` autofill exclusion, `transition-delay: 0s` (preserving `animate-skeleton-in` 150ms delay), paused demo live timers under reduced motion / hidden tabs, and `data-slot="spinner"` on all busy icons.

### FIX-040 · Design follow-up (6 visual items: cards, outlines, breadcrumbs, density, tabs, donuts)
- **Card proportions (`CardGrid`):** switched `auto-fit` → `auto-fill` (`components/kit/layout.tsx`) so 1–2 filtered cards keep card proportions instead of stretching across the full viewport width.
- **4-tier outline policy (`app/kit.css`, `DESIGN_GUIDELINES.md`, `SKILL.md`):** restored a crisp `12%` dark `--popup-edge` on `shadow-popup` so floating popovers/menus separate cleanly over dark cards and tables; documented the 4 outline tiers (grounded panels `10%`, interactive controls `15–18%`, floating overlays `6%`/`12%` + shadow, passive/tracks borderless).
- **Breadcrumb mid-flight title flip (`components/kit/shell-nav.tsx`, `tests/crumbs-ids.test.tsx`):** broadened `ID_SEGMENT` to hold prefixed record slugs (`run-0240`, `item-010`, `grp-*`, `pol-*`, `str-*`) pending until `<SetCrumb>` names them so navigating never flashes a raw ID before the entity title.
- **Card density & no sparse voids (`group-detail-screen.tsx`, `DESIGN_GUIDELINES.md`, `SKILL.md`):** switched `Scope & routing` to `columns={3}`, removed `span` from short 1–4 tag lists and empty dashes, omitted empty `Excluded carve-outs`, and added a `Matched streams` `EntityRow` section below; added explicit anti-sparse-card rules for agents.
- **Tabs pill padding & rules (`components/ui/tabs.tsx`, `DESIGN_GUIDELINES.md`, `SKILL.md`):** refined `SEGMENTED_TRACK` / `SEGMENTED_ITEM` to `h-8 p-[3px]` / `h-6.5 px-3` (keeping `32px` header alignment with roomier pill inset & horizontal padding); removed stale contradictory `CardHeader`-tabs rule from `SKILL.md`.
- **Donut / Gauge center digits (`components/widgets/donut-chart.tsx`):** scaled `ringFigure()` to `text-3xl font-semibold` (`30px`) for short totals (`<= 5` chars), stepping cleanly to `text-2xl` (`<= 8`) and `text-lg` (`> 8`).

### FIX-039 · Review round 4 (iteration 2 — cross-page visual & UI consistency): 27 findings
- **How:** six horizontal cross-page consistency auditors (Typography/Copy, Paddings/Surfaces, Buttons/Icons, Layouts/Breakpoints, Inputs/Forms, Badges/Tables); 27 before/after specimens in `/studio`, all 27 picked.
- **Typography & Copy:** unified `<Tag mono>` across all region/ID/HTTP codes (keeping `"All regions"` and service kinds in Inter); removed 12px overrides on `LiveStream` `<Time>`, `ExecutionDetail` shards, and `DefinitionList` mono values + `<NameLine mono>` on primary columns; standardized `/min`, `withUnit(..., "ms")`, `"s"`, `formatThreshold` (`num`/`ratio`/`withUnit`), `plural()`/`DASH`/en-dashes; added `tabular-nums` to `Part`, numeric `Definition`s, `LiveFigure`, `PolicyDetail` depth, and `EntityRow` numeric facts; added `tracking-tight` on `Section h2`, unified View-vs-Edit labels, `"Fleet & policies"`, Schedules `"Last level"`.
- **Paddings & Surfaces:** borderless `EmptyState` inside `[data-slot=card]`, `PageSkeleton variant="form"` `p-4 gap-3`, `LiveFigure` rhythm; unified `Dialog`/`AlertDialog`/`Sheet` headers (`gap-1`, `leading-6`, `DialogClose` `top-3.5 right-3`); `CardStack` mobile `mt-2 sm:mt-4`, `LiveStream` `<Filtered>`, `SheetBody` `gap-4` + `PolicyDetail` JSON `<SheetBody>`; `CARD_BLEED` in Schedules heatmap drill-down, borderless `StatusChip` inset, `NotificationsBell` footer `px-3 py-2`, `Pager` jump `p-3`; replaced `overflow-hidden` with `overflow-clip` on framed overlays (`Sheet`, `Command`, `Combobox`, `UnifiedDateCalendar`, `Drawer`).
- **Buttons & Icons:** canonical entity icons across Sidebar/Chips/EmptyState (`ListChecksIcon`, `PlayCircleIcon`, `BarChart3Icon`, `ActivityIcon`); automatic leading/trailing SVG optical padding on `Button`, `LinkButton` `data-variant`, icon-only `CopyButton` `<Tooltip>` + `"Copy JSON"` labels; consistent detail/sheet action order + primary emphasis + unified `<Spinner />` / `aria-busy` / `focusableWhenDisabled`; aligned `Reset baseline` destructive severity + `returnFocus` + `toastUndo`, icons on `PolicyDetail` `BulkButton`s, framed `outline` CTA on `error.tsx`, synced `DESIGN_GUIDELINES.md` §1/§3.
- **Layouts & Breakpoints:** aligned `StatGrid` & `KpiStrip` to `768px` (`@[48rem]`), lowered `KpiCardGrid` to `@min-[56rem]/kpis` (fixing 1280px open-sidebar collapse); migrated `MainAside`, `ReportsHub`, and `Overview` grids to `@container`/`CardGrid`; defaulted `ChartCard`/`FormCard` to `titleAs="h2"` (+ `as="h2"` on top-level detail cards) and wrapped report charts in `<ChartCard>`; added `Section note` slot; removed `PageHeader` `pl-1` mobile indent + added `<Freshness>` on `Items`/`Executions`/`System`, `Updated` on `GroupForm`, `CopyButton` on `ReportStream`, `MainAside label` on `ItemDetail`, and shape-matched `loading.tsx` skeletons.
- **Inputs & Forms:** unified `text-sm` + `TOUCH_FIELD` (`max-sm`/`pointer-coarse`) across all 12 controls (fixing `16px`/`14px` clash at `640–767px`, `InputGroupInput h-full`, `w-10` `NumberField` steppers, `Segmented` touch height, `DateField` `sm` clear/radius); unified `in-data-[slot=field]:bg-transparent`, dark `InputGroup` invalid border, `disabled` on `MultiSelect`/`SearchSelect`/`DateTimeField`, and `read-only:` fill matching `CodeEditor`; shared `ClearButton` (`×`) & clean trailing chevrons; upgraded `RadioGroupItem`/`Switch`/`Slider` to `Checkbox` parity + native `[role=switch]` in `Field`; overlay-form parity (`Rules`/`PolicyDetail`), 40px touch `DialogFooter`/`SheetFooter`, 1-col `FormField` cap on selects/input-groups, `ConfirmDialog` `typeToConfirm` inside `<Field>`/`<FieldError>`.
- **Badges & Tables:** `data-badge-size="regular"` on `Activity` dialog & `LiveStream` inspector; shared `RUNTIME_STATUS_MAP` across `DemoStatusChip`/`Overview`/`System` + `busy: true` spinning in `StatusText`; aligned `System` Engine Events & Audit Log columns with `Activity`; auto-muted `DASH` in `Definition` + `tone` on `KpiStripItem`; `KeyValueGrid` 12px sentence-case labels + `KpiCard` `focus-visible:bg-table-tint`.

### FIX-038 · Review round 4 (iteration 1): 29 findings across 6 scopes
- **How:** six parallel research agents across Shell/Nav, Tables/Filters, Widgets/Charts, Specialized Screens, Detail/Overlays, and Forms/Tokens; 32 atomic before/after specimens in `/studio`, 29 picked (`R4-01`, `R4-03`, `R4-17` declined).
- **Shell & Nav:** `NotificationsBell` semantic severity tones (`tone?: Tone`), clamp-only title tooltip, `<Tooltip>` on mark-read, compact height when loaded; `Sidebar` badge right-padding, active rail dot `ring-sidebar-accent`, `⌘B` modifier/repeat guard, `SidebarTrigger` `<Tooltip>` (`⌘B`) + `aria-expanded`; `CommandPalette` entity label priority over `detail`, viewport `max-h`, matching `ListChecksIcon`; `OperatorBadge` / `ProductMark` truncation + collapsed rail tooltip; single-line `BreadcrumbTrail` with tablet ellipsis.
- **Tables & Filters:** `BulkBar` (`footer`) symmetric 150ms exit animation synced with row checkboxes and `#main` clearance; selected-row hover/focus/open-popup `--color-selected-hover` tint; `SortHead` `cursor-pointer` + arrow fade and `not-aria-disabled:` hover gating on `Button`; open `FilterField` highlight, `RowMenu` content-fit width (`min-w-44 max-w-60`), `OverflowList` 12px header + iconed search; `DataTable` hides `<thead>` when empty, borderless `EmptyState` inside tables/surfaces, 0-filter `<EmptyState>` with CTAs; `Activity` 44px `NameLine` + `mobileRow`, inline `Meter` `hideLabel` (66px Items CPU bar).
- **Widgets & Live Stream:** `Sparkline` `initialDimension` + memoized mount-only draw-in; `PulseBars` clamped smooth height + Motion Budget easing, `TickerNumber` mount guard, `LiveStream` Pause/Resume + reduced-motion/visibility check + stable `Waveform` domain + `DataTable` `activeRowId` + filter-synced inspector + single Copy + 14px cells; `GaugeChart` hides 0-shares, draws empty half-ring at total 0, adds tooltip & `%` shares; `KpiCard` single inset focus ring + `bg-table-tint` hover, directional `QuoteCarousel`, pure `Countdown`, roving `DayStrip`.
- **Specialized Screens:** `TreeList` square mid-tree focus rings, `↑/↓/←/→` keyboard navigation, disabled chevrons while searching; `cutTextTitles` generalized to `.row-host` for `LinkCard` & `TreeList` cut-text and `<Time>` tooltips; `CodeBlock` `supports-[animation-timeline:scroll()]` fades & thin token scrollbars; Schedules Heatmap 0-match `<NoMatches>` + `"—"` peak + clickable cell drill-down + mobile hour ticks; `LinkCard` `@container/card overflow-clip` 2×2 narrow wrap, server-sorted `System` events & audit logs, mono region `Tag`s, `PolicyDetail` `Depth` + clickable group chips + 14px thresholds.
- **Detail, Overlays & Forms:** `MainAside` `ASIDE_CAP` flattens `<CardStack>` wrappers; shape-matched `loading.tsx` for `items/[id]`, `groups/[id]`, `executions/[region]/[key]`, `policies/[id]` and 2-col `FormGrid` fallback in `PageSkeleton`; scrollable `SheetBody` + pinned tinted `SheetFooter` + sticky opaque `AlertDialogFooter`; 4×2 `Facts` for >6 items + `tone` preserving `tabular-nums`, `ErrorState` `<CopyButton>` + mobile stack, `NotFoundScreen` `text-lg` `h1` + primary CTA, detail action `<Spinner />` + `router.replace` + `typeToConfirm`; `formBarPadding()` on `SelectField`, `MultiSelect`, `SearchSelect`; `DateTimeField` syncs stale invalid time on Undo/Discard & surfaces to `useFormState`; `CodeEditor` dark `readOnly` + red invalid focus ring + `aria-invalid`, dark invalid rings on `MultiSelect`/`NumberField`, muted `DateField` icon; 1-line reserved `FieldNote` track (0px edit/error jump); day-first `lib/format.ts` date triggers, 1-click `DateField` presets, `SearchSelect` Owner on `GroupForm`, plural/empty microcopy & `--radius`-derived `Calendar` tiles.

### FIX-037 · Review round 3: forms, paddings, statistics type, 26 findings
- **Forms:** one two-column layout for every New, Edit and Settings page (`form-layout.tsx`, `form-state.ts`); undo beside each field; one press marks every wrong field; the bar names them; dialogs and sheets ask before losing edits (`useCloseGuard`); Tab leaves the code editor; 40px fields on touch (`lib/touch-field.ts`).
- **Paddings:** Schedules' tabs on the title line (`PageHeader views`); the live stream's filters span its table and inspector; no empty footer under a one-page table; sheets 16px under their heading.
- **Statistics:** strips in two lines (`FigureLine`), one label size, state as a coloured word, counts in columns.
- **Guards:** `e2e/dialog-forms`, `form-fields`, `dashboard-widgets`, `tabs`, `aside-card`; `tests/form-errors`.
- **Left open:** a field without a hint moves what is below by one line on its first edit; on a phone, titles that wrap push the page past its skeleton; date inputs still read "Dec 15, 2026".

### FIX-036 · Review round 2: one style, 42 findings
- **How:** seven review agents, 45 findings, 42 picked from pictures in the studio. The theme: widgets and the older screens looked like two apps; the older, quieter one is the reference.
- **Kit fixes:** column widths estimated while rendering (`cell-width.ts`, `lib/text-width.ts`); Select Mode keeps every column; filter counts and Any/All (`lib/facets.ts`, `MultiSelect match`); plain popups with a deeper shadow (a brighter edge was tried and dropped); 24px page margins; tabs attached to their content; `LinkCard`, `EntityRow`; charts as one quiet family; one date format; one set of levels.
- **Data:** the demo's numbers agree with each other (group health is the average of its streams, an event's level follows its message).
- **Guards:** `e2e/table-fit`, `tabs`, `page-margins`; `tests/facets`, `multi-select-match`, `demo-consistency`, `table-column-budget`.
- **Decided:** the timeline stays; tab look stays, only its distance changes.
- **Left open:** `ListTable` sees one page, so a longer name on a later page can widen a column once; below 1280px the sidebar folds after scripts load, which moves the page; a single `DateField` still needs Apply; date inputs still read "Dec 15, 2026"; the tab fade needs scroll-timeline support.

### FIX-033 · Review round 1: 46 findings
- **How:** seven review agents covered what earlier rounds had not (forms, popups, detail pages, dashboards, phone, themes, navigation); the user picked 46 of 48 from before/after pictures in the studio.
- **Kit fixes that reach everywhere:** `DataTable` cells no longer remount when `columns` is rebuilt, so row menus fade and keep focus; the row menu of a selectable table gets "Select" from the kit (FIX-031 had removed the only mouse way to select); Back and Forward restore the list position (`nav-trail.tsx`); `useFormErrors` and `ChangeList` for forms; date and number fields size themselves to what they hold; chart ink derived once from the theme's hue with capped strength, status colours the same in every theme; chart axis labels, tooltip gap, donut layout; card titles on one line height; one headline-figure style; `NoMatches` draws its own panel outside a table; skeletons shaped like their pages; the columns menu built on the shared menu; a sheet's caller can set its width.
- **Screens:** the run and alert group detail pages, settings checks before it asks, a "not found" per section, phone layouts for the heatmap, upcoming starts and the policy tree.
- **Guards:** `tests/theme-colours.test.ts`, `form-errors`, `row-menu-in-table`, `live-widgets`, `share-bar`; `e2e/shell-navigation`, `demo-screens` (no sideways scroll on any demo page at 360 and 390px), `form-fields`, `popups`, `detail-pages`, `dashboard-widgets`.
- **Corrected:** earlier "no sideways overflow on a phone" claims measured `documentElement`, which never scrolls in this shell; the scroller is `[data-slot="main-scroll"]`.

### FIX-032 · A side card with a fixed height
- **Seen:** `/demo/stream`: the payload inspector was a 468px box with a scrollbar whatever its content, and dead space under it. The gap above it when stuck (16px) did not match the gap beside it (24px).
- **Layer / family / owner:** kit · Shell and layout · `layout.tsx` (`MainAside`). The screen had set the height by hand (a scroll area, `h-117`, sized to the old scrolling table) because the kit had no rule for how tall a card is and no cap for a sticky aside.
- **Fix class:** fix the owner, then guard. A sticky aside is a flex column capped at `--page-area-h` less 24px above and below; its children give way under the cap and a card's content scrolls inside. `STICKY_TOP` is 24px. The screen's scroll area and height are gone.
- **Guard:** `e2e/aside-card.spec.ts` (a card that fits has no inner scroll and no empty room; a capped one keeps 24px above and below and scrolls inside; the column gap is 24px on four pages); ESLint rejects a `ScrollArea` with a height in a screen.
- **Wrong turn, recorded:** the first attempt made the aside always reach the viewport bottom with a script. It forced a short card tall and was dropped.
- **Left open:** the cap is exact once the aside is stuck. Before the page scrolls, the aside starts lower, so a card at the cap ends under the fold by the height of the page header until the page has scrolled that far.

### FIX-031 · Five screens broke the row-actions rule
- **Seen (review):** Executions and Alert groups were selectable with bulk actions their detail pages did not have; a report stream's page had Reset baseline but the list of streams was not selectable; Rules had a row menu that right-click did not open; Live stream built its own right-click menu in two cells, with no row menu and no selection.
- **Layer / family / owner:** screens · Tables. The rule was written; the one check behind it only caught a row menu without bulk actions.
- **Fix class:** fix the screens, then guard. Execution page: Acknowledge and Queue replay. Group page: Pause / Activate (off for an expired group, as in bulk). Report group: selectable streams with bulk Reset baseline behind the same confirm. Rules: `rowEvents={rowMenuOpeners(...)}`. Live stream: the cell menus removed; the row opens the inspector and the inspector copies the trace ID.
- **Guard:** `tests/row-actions-rule.test.ts`: every list with `rowHref` must be named with its detail screen and say whether that page has actions; where it has, the list is selectable and every bulk button's label is on the detail page; where not, the list is not selectable; no screen imports the context-menu primitive; every row menu is wired to right-click. `e2e/row-actions.spec.ts` drives the new buttons.
- **Left open:** Policies is listed as "no actions": its page's one header button previews JSON and changes nothing. Bulk failures still toast inconsistently (review group 5).

### FIX-030 · Folded chip lists showed in full, then collapsed, on reload
- **Seen:** `/demo/executions`, Fired checks and Alert groups: a full chip on the first paint, then "2 checks" / "2 groups" once the scripts arrived. Clear on the dev server, a few frames in production.
- **Layer / family / owner:** kit · Chips and labels · `overflow-list.tsx`. The fold needs widths, which only the browser has; the component measured in a layout effect, so server HTML stayed unfolded (clipped to its lines) until hydration.
- **Scope:** every server-rendered `OverflowList` (27 on Executions, 9 on Policies, the docs lists page).
- **Fix class:** fix the owner. The measuring maths moved to `lib/fold.ts` (`measureFold`, no imports), used by the component and, stringified, by an inline script in the root layout that folds each list before its first paint: on every DOM change (the parser, and React revealing a streamed part, which happens in an animation frame) and every frame until `load`. It only does what the component does once measured (hide items past the fit, squeeze the first, show a hidden stand-in control with the right text), so hydration matches and then takes over. The probe now holds both shapes of the control, so the first measure is final.
- **Guard:** `e2e/fold-first-paint.spec.ts` holds the app's scripts back 600ms and samples what every frame paints: no list may change after its first paint. It failed on 13 lists per page.
- **Corrected:** the mark beside a label-shaped "2 checks" is its stack decoration (app/kit.css), not a clipped tag as the review said.
- **Left open:** a downstream root layout must include the script; without it the old behaviour remains. Lists rendered only on the client were never affected.

### FIX-029 · Lists forgot their state on reload
- **Seen:** after a reload, Rules, Alert groups and Live stream lost search, filters, sort and page; Policies lost search and sort; Schedules and Reports lost sort and page. Items, Executions and Activity kept everything.
- **Layer / family / owner:** kit · Tables · `data-table.tsx` (sort and page were the table's own state, with no way to put them in the URL); screens for the filters (local `useState` in four of them, against the written rule).
- **Scope:** every `DataTable` screen. `ListTable` screens were fine: they already hold `sort` and `page` in `useSearchState`.
- **Fix class:** fix the owner, then guard. `DataTable` got `urlState`: sort and page come from `useSearchState` in the same render, so the server's first paint is already right. The resets (new filter, new page size, page past the end) moved from set-state-in-render to a layout effect so they can write to the URL. The four screens read their filters from `useSearchState`.
- **Guard:** `e2e/reload-state.spec.ts` (search, filter, sort, next page, reload, compare, on ten list screens; it failed on six; plus clamp, reset-to-page-1 and Back) and `tests/list-url-state.test.ts` (static, every screen file).
- **Left open:** the docs pages' `DataTable` examples keep local state (static pages; `urlState` needs a per-request render or `<Suspense>`). System sorts only the loaded page in the browser (its own issue, not state loss).

### FIX-028 · A table that scrolled on its own, and a switcher used as a filter
- **Seen:** `/demo/stream`: 1,200 rows inside a 540px scroller, and an "All / OK / Info / Warn / Error" `ToggleGroup` beside the filter bar.
- **Layer / family / owner:** kit · Tables · `virtual-table.tsx` (the scroller); screen · `live-stream-screen.tsx` (the switcher). Both rules were already written (`.agents/skills/ashy/SKILL.md`, `filter-bar.tsx`), the first with an "unless it is a streaming log" exception, and nothing checked either.
- **Scope:** `VirtualTable` was used by one screen, its example, the tables and scale docs pages and the tables matrix. No other table had its own scroller; no other filter strip held a switcher.
- **Fix class:** delete, then guard. `VirtualTable`, its example, its tests and the `@tanstack/react-virtual` dependency are gone; the rule lost its exception. Live stream is a paged `DataTable` with a `Level` multi-select pill.
- **Guard:** `e2e/table-rules.spec.ts`, on every route: no table sits inside its own vertical scroller, and a table's filter strip holds a `FilterBar` and nothing else (no tab list, radio group, toggle group or switch). It failed on the four routes that drew `VirtualTable`.
- **Also moved:** the overview chart's 24h / 7d / 30d `Segmented` was removed, leaving its `Date` pill (no range means the last 24 hours), and the metric on the report trend chart (`ToggleGroup`) is a `FilterField` pill; the guard fails on a tab list, radio group or toggle group in any card header.
- **Left open:** the tables matrix page is exempt from the card-header check: its switches put the test fixture into each state. `Segmented` stays in the kit for values in forms (the check mode on a policy).

### FIX-027 · The pager pulled the page back after something else scrolled it
- **Seen:** `e2e/layout.spec.ts` ("Table chrome") failed in every full run from 2026-12-09 and never alone: after the page size went back to 20 on `/demo/items` and the page was scrolled to the top, a right-click on the table head opened no Columns menu.
- **Layer / family / owner:** kit · Tables · `components/kit/pager.tsx` (the scroll keeping after a page or page-size change)
- **Cause:** after new rows land, the pager keeps itself in place under the pointer and goes on adjusting the scroll for 250ms while rows settle. It stopped for a wheel, touch, pointer or key, but not for a scroll made any other way (a script, a #hash jump, "Skip to content"). A scroll to the top inside that window was undone by 250px, so the head was no longer where the click went. Whether the window was hit depended on how busy the machine was, hence "only in full runs".
- **First guess, wrong:** that the page-size list stayed mounted and swallowed the click. It always stays mounted after its first use; that is how the select works.
- **Fix class:** fix the owner: the pager remembers where it last left the scroller and stops the moment the scroller is anywhere else.
- **Guard:** `e2e/pager-anchor.spec.ts` (scrolls to the top the frame the new rows land, then resizes the table once more; the page must stay at the top). It failed 3 of 3 before the fix.
- **Scope:** every paged table (`Pager` and `PageSizeSelect`).

### FIX-026 · Reset in the filter strip moved around and came late
- **Seen:** `/demo/executions` with filters set: a text "Reset" after the last pill, so it sat wherever the pills ended (and alone on a second row at tight widths), and only once two filters were set.
- **Layer / family / owner:** kit · Filters · `components/kit/filter-bar.tsx`
- **Decided:** the circular arrow and "Reset" in the pills' own frame (a square icon-only button was tried first and dropped), shown once any filter is set, pinned to the right end of the strip's first row.
- **Fix class:** fix the owner. The strip keeps the button's place (80px and the 8px gap) whether it shows or not, so a pill that would reach it wraps to the next row and setting a filter never moves another. The strip is now always the full width of its row.
- **Scope:** every list screen with `onClear` on its `FilterBar`. The phone sheet's Reset is unchanged.
- **Guard:** `e2e/filter-reset.spec.ts` (shown from one filter, 80 by 32px with its content centred, level with the search, at the table's right edge, no pill under it, at five widths).
- **Left open:** the second and later rows also stop 88px short of the right edge, since the place is kept on every row, not only the first.

### FIX-025 · Filter option lists were a fixed 208px
- **Seen:** `/demo/executions`, the Level and Region filters: a short list in a box twice its width, with the counts far from their labels.
- **Layer / family / owner:** kit · Selects · `components/kit/multi-select.tsx`, and the same rule in its sibling `components/kit/select-field.tsx`
- **Cause:** inside a filter pill both lists were as wide as the pill with a 208px minimum, whatever the options were.
- **Scope:** every filter pill (12 routes render the two owners). The same lists used as form fields are unchanged.
- **Fix class:** fix the owner: in a filter the list is as wide as its longest option, never narrower than the pill, 208px at least when it holds a search box, 352px at most (a longer label then truncates). The count or hint keeps 12px clear of the label. The search input no longer contributes its default 20-character width.
- **Guard:** `e2e/filter-popups.spec.ts` (four list screens, every filter: no free space in the longest row, no label cut off, floor and cap).
- **Left open:** the rest of FIX-015; a single-select list is up to 22px wider when the selected row is its longest (the tick is drawn in the row).

### FIX-024 · The bulk bar read as page chrome, in three far-apart islands
- **Seen:** `/demo/executions` in Select Mode at 1900px: the count at the far left, the actions in the centre, Clear and Done at the far right of a full-width band; Clear sat next to Done, away from the count it clears.
- **Layer / family / owner:** kit · Tables · `components/kit/bulk-bar.tsx`, with `row-select.tsx`, `list-table.tsx`, `data-table.tsx`, `hooks/use-row-selection.ts`, `lib/selection.ts`
- **Decided in `/studio`:** one floating bar, content-sized, centred on the page area, in three groups set apart by lines with equal space either side: the selection chip, the actions, Done. The chip is one button that opens "Select this page (N)", "Select all N" and "Clear selection". No select-all checkbox in the table head. A bulk action leaves the selection in place.
- **Scope:** every table with `selection` (21 routes render the bar's owners); the four demo list screens, the bulk example and the tables matrix.
- **Fix class:** fix the owner, plus delete: the head checkbox, `SelectAllCheckbox`, the phone list's "Select all on page" line and `togglePage` are gone; the chip's menu replaces them.
- **Behaviour:** "Select this page" adds the page, or narrows the selection to it when the page is all in (the way back from Select all). "Select all N" shows only where every row id is known: `DataTable` always, `ListTable` when the screen passes `selectAll` (a count and a function that returns or fetches the ids). Screens no longer clear the selection when an action succeeds; a delete drops what it removed.
- **Guard:** `e2e/bulk-bar.spec.ts` (centred, 48px, evenly spaced groups, the chip's menu, no head checkbox, never over the pager); `tests/selection.test.tsx` (select page, narrow, select all, clear).
- **Rule added with it:** a table with a row menu is selectable, with bulk actions; a large entity gets a detail page instead of a menu, and its list is selectable when that page has action buttons. Guard: `tests/row-actions-rule.test.ts`. The policy checks table (`policy-detail-screen.tsx`) was the one screen that had a menu without selection.
- **Left open:** on a server-paged table, rows that leave the filter after an action stay selected as "N on other pages" until cleared; the bar's wrap between 640px and its one-line width is not guarded; the popup width rule is still FIX-015.

### FIX-001 · A tag painted under "+N more" in a table cell
- **Seen:** `/demo/executions`, Fired checks, viewport about 1441–1510px.
- **Layer / family / owner:** kit · Chips and badges · `components/kit/tag.tsx`
- **Cause:** `OverflowList` caps its first item's width and expects the chip to truncate. `EntityChip` did; `Tag` could not shrink.
- **Scope:** any `Tag` in an `OverflowList` (3 screens); `Tag` renders on 28 routes.
- **Fix class:** fix the owner. `Tag` keeps its width beside other content and truncates its text only when its parent is narrower than it.
- **Guard:** `e2e/cell-geometry.spec.ts`, invariant "nothing inside a cell paints past its parent", every route, 15 widths; `tests/name-line.test.tsx`.

### FIX-002 · A name truncated while the id beside it stayed whole
- **Seen:** `/demo/executions`, Service column.
- **Layer / family / owner:** kit · Data display · no owner: seven screens hand-wrote the cell.
- **Fix class:** promote. New `NameLine`; the seven copies now use it. The secondary text truncates first, the name last.
- **Guard:** `tests/name-line.test.tsx`; the hand-written form is listed as "do not use" in the `ashy` skill's routing table.
- **Then:** FIX-005 gave the column a larger share.

### FIX-003 · Inline meter painted past a narrow column
- **Seen by:** the new guard, `/demo/items` CPU column.
- **Layer / family / owner:** kit · Data display · `components/kit/meter.tsx`
- **Fix class:** fix the owner: the bar's minimum is 16px, so label, bar and value fit a `w-32` column.
- **Guard:** `e2e/cell-geometry.spec.ts`.

### FIX-004 · `components/ui/tabs.tsx` imported from the kit
- **Layer / owner:** primitives · `components/ui/tabs.tsx`
- **Fix class:** fix the owner (the segmented style moved down to the ui layer), then guard.
- **Guard:** ESLint: `components/ui` cannot import `components/kit`.

### FIX-005 · Flexible table columns split leftover width equally, whatever they hold
- **Seen:** `/demo/executions` at 1440: Service was 189px, the same as a chip column holding one short tag, and cut its run id.
- **Layer / family / owner:** kit · Tables · `components/kit/table-columns.ts`
- **Scope:** every table with two or more widthless columns, in all three table components.
- **Fix class:** fix the owner. New column option `grow` (default 1). The shares are computed once in `table-columns.ts` (`columnFlexShares`) as container-relative lengths, so they hold on first paint; `resolveTableColumnBudget` uses the same weights to decide what fits. Tables that set no `grow` render exactly as before.
- **Learned on the way:** a weight changes what the table needs. `grow: 2` on Service raised the requirement from 540px to 640px of flexible width and hid Alert groups at 1440. `grow: 1.25` gives Service 218px, keeps all eight columns, and needs less room than the equal split did. The option's doc comment and both rule files say to keep weights small.
- **Guard:** `tests/table-column-budget.test.ts` (shares, hidden columns, floors, no change when unweighted); `auditColumnShares` in `e2e/cell-geometry.spec.ts` on every route, Chromium and WebKit.
- **Left open:** nothing fails when a weight costs a column. A check that a list screen keeps all its columns at 1440 would catch it; not written.

### FIX-013 · "+N more" looked like a button even when it folded plain labels
- **Seen:** `/demo/executions`: "2 checks" (labels behind it) and "2 groups" (links behind it) were the same outline button.
- **Layer / family / owner:** kit · Chips and badges · `components/kit/overflow-list.tsx`
- **Scope:** all six uses of `OverflowList` (four hold tags, two hold entity chips), on 10 routes.
- **Fix class:** fix the owner. The list reads its own items: with nothing clickable in them the control is tag-shaped and opens on hover; with links or buttons it is the outline button as before. No new prop, so a screen cannot pick the wrong one.
- **Chosen on the way:** the label is still a real button element and opens the same popover (not a tooltip), so keyboard and touch reach the hidden items and long lists keep their search box.
- **Known edge:** a list that sets `max` and holds links is drawn as a label in the server's HTML and becomes a button on hydration. No current use does this.
- **Guard:** `auditFoldControls` in `e2e/cell-geometry.spec.ts` (kind matches the items, the label paints like the tag beside it, the button keeps its border; every route, Chromium and WebKit); hover test in `e2e/fleet-demo.spec.ts`; `tests/kit-components.test.tsx`.

### FIX-014 · No rule for what is a label, a badge and an action inside a table cell
- **Seen:** `/demo/executions`: tokens in cells had three heights, two text sizes and two weights, and nothing said which could be pressed.
- **Layer / family:** kit · Chips and badges, Tables · owners `app/kit.css` (tag size), `entity-chip.tsx`, `row-menu.tsx`, `overflow-list.tsx`, `components/ui/table.tsx`
- **Decided in `/studio`:** tag text 12px (was 11px), chip weight 500 (was 400), row menu 26px in a cell (was 28px), the fold over labels keeps the tag shape with a titled popup, and the popup fits its content (it had a 224px minimum).
- **Tried and reverted:** limiting the row's open-popup tint to the row menu. The tint is wanted; the real problem is that a label's fill is too close to the row's background and darker than its hover tint (see FIX-016).
- **Fix class:** fix the owners; `docs/DESIGN_GUIDELINES.md` §6 gained the table of what sits in a cell.
- **Guard:** `auditCellTokens` in `e2e/cell-geometry.spec.ts` (sizes, every route, Chromium and WebKit); `e2e/table-rows.spec.ts` (an open row menu lights its row).
- **Left open:** text in cells is still styled by hand in about ten ways (only `NameLine` exists); a filled tag-shaped fold control is pressable while a plain tag is not, by choice; popup widths elsewhere are FIX-015.

### FIX-017 · Tooltips repeated text that was already readable
- **Seen:** `/studio`, an entity chip reading "Data pipeline" showed a tooltip reading "Data pipeline".
- **Layer / family / owner:** kit · Chips and badges, Data display, Shell · `entity-chip.tsx`, and the same habit in `stat.tsx`, `facts.tsx`, `bar-list.tsx`, `shell-nav.tsx` (breadcrumbs), `time.tsx`
- **Cause:** each set `title` to its own text unconditionally, so the full text would be reachable when truncated. It showed when nothing was truncated too.
- **Scope:** every route (breadcrumbs are on all of them); the new check failed on all 54 before the fix.
- **Fix class:** promote. One shared piece, `components/kit/cut-text.tsx`: the tooltip is set when the pointer enters and only if the text is cut off. A `title` a caller passes on purpose is untouched.
- **Guard:** `auditRepeatedTitles` in `e2e/cell-geometry.spec.ts` (every route, Chromium and WebKit); `tests/cut-text.test.tsx`.
- **Left open:** the full text of a cut-off chip is now reachable by pointer only, as before (a native tooltip never showed on keyboard focus or touch).

### FIX-016 · Table cell styles settled as one composition
- **Seen:** a tag's opaque grey fill blended into the row, vanished on a selected row (the same grey) and nearly on a hovered one; a plain tag and the label-shaped fold control were identical; the fold popup had more padding than two labels need.
- **Layer / family:** tokens and kit · Chips and badges, Tables
- **How it was decided:** one page in `/studio` with every in-cell element in two real tables, three complete directions and tweaks, reviewed together. Direction "A Wash" was chosen and refined there, then moved into the kit; the studio is empty again.
- **What changed:** see `docs/DESIGN_GUIDELINES.md` §6, "What Sits in a Cell" and the 1.1.0 changelog: translucent label fill, one outline for outlined actions, frameless actions with three fills (rest, the hovered row's colour, 10 grey levels brighter), the stack cue on the label fold, 8px popup padding, 28px row menu, hand cursor only over buttons and chips inside a row, hover response on checkboxes.
- **Fix class:** fix the owners (`app/kit.css` tokens and cell rules, `tag.tsx`, `status-badge.tsx`, `entity-chip.tsx`, `overflow-list.tsx`, `row-menu.tsx`, `components/ui/button.tsx`, `components/ui/checkbox.tsx`).
- **Guard:** `e2e/cell-geometry.spec.ts` on every route (`auditCellTokens`, `auditFoldControls`, `auditRowCursors`); axe contrast in `e2e/a11y.spec.ts` and `e2e/layout.spec.ts`.
- **Left open:** only the neutral theme was looked at by eye; the brighter step is a fixed sRGB mix, tuned on neutral; at 12px a mono tag such as `AP-SOUTH` needed a wider column on `/demo/executions` (now `w-28`); other tag columns were not checked for truncation; text roles in cells are still styled by hand.

### FIX-018 · The ellipsis character
- **Seen:** `notification-dispatch...` in mono text: the font draws the character one cell wide.
- **Fix class:** delete and guard. Every U+2026 in source became `...` (65 files); truncation asks for a three-period marker, which Safari and Firefox honour; Chromium always draws the ellipsis glyph, so for it the glyph is taken from a system sans font ("Ashy Dots" in `app/globals.css`) and reads as three separate dots in mono text too.
- **Guard:** `tests/no-ellipsis-char.test.ts`.
- **Left open:** in Chromium the marker is still one glyph, not three typed periods; multi-line clamps cannot change their marker in any browser.

### FIX-019 · A sliver beside a truncated name
- **Seen:** a thin bar to the right of `notification-dispatch...`: the id beside the name, squeezed to a couple of pixels.
- **Layer / family / owner:** kit · Data display · `components/kit/name-line.tsx`
- **Fix class:** fix the owner. When the name and its id do not both fit, the id drops out whole; it is never truncated.
- **Guard:** `tests/name-line.test.tsx`.

### FIX-020 · Two status forms
- **Fix class:** delete. `StatusDot` is removed from the kit, its examples and the docs; `StatusBadge` is the one form. (The small dots inside filter option labels are not a status component and are unchanged.)

### FIX-021 · Rows flickered while the sidebar opened or closed
- **Seen:** recorded frame by frame on `/demo/executions`: as the sidebar opened, rows jumped from 44px to 72px for about 100ms (table height 916 to 1299px), and one frame took 50ms.
- **Layer / family / owner:** kit · Chips and badges, Tables · `components/kit/overflow-list.tsx`, `hooks/use-table-column-budget.ts`
- **Cause:** a chip list re-measured one animation frame after its width changed and wrapped in the meantime; the column budget re-rendered the whole table on every resize frame even when no column changed.
- **Fix class:** fix the owners. The list re-folds in the same frame and does not wrap in a one-line cell; the budget re-renders only when its answer changes.
- **After:** no frame with a row above 44px in either direction; worst frame 33ms (dev server).
- **Guard:** `e2e/table-resize.spec.ts` on three routes.
- **Left open:** frame time is not asserted (it would be flaky); it was measured on the dev server only.

### FIX-022 · Shell bar heights
- **Layer / family / owner:** kit · Shell and navigation · `app-shell.tsx`, `form-bar.tsx`, `bulk-bar.tsx`, `app/kit.css`
- **Decided:** top bar 50px (was 56px), with the sidebar's header row level with it (`--shell-bar-h`); footer band 56px (was 68px, `--shell-foot-h`). A 44px top bar and a footer equal to the top bar were both tried on the way.
- **Fix class:** fix the owner: the heights are two tokens instead of classes in three components.
- **Guard:** `e2e/shell-bars.spec.ts`.
- **Also:** the status chip left the demo's top bar; the `StatusChip` component stays, and `app/demo/(ashy)/_components/demo-status-chip.tsx` is unused until it is decided.

### FIX-023 · Names dropped in their rows when Select Mode opened
- **Seen:** `/demo/executions` with checkboxes showing: service names sat 4px low.
- **Layer / family / owner:** kit · Data display · `components/kit/name-line.tsx` (introduced by FIX-019)
- **Cause:** Select Mode pads every child of a cell line by 4px; the name-and-id pair had a fixed height, so the padding pushed its text down.
- **Fix class:** fix the owner: the pair's fixed-height box is now inside the padded element, not the padded element itself.
- **Guard:** `e2e/shell-bars.spec.ts` (the name's distance from its row's middle is the same before and in Select Mode).

