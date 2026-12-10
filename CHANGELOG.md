# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-09

### Added
- **`DataTable` `urlState`**: keeps the sort and the page in the URL (`?sort=-name&page=2`; a string is a key prefix), so reload, Back and a shared link restore them. A page past the end is clamped; a new filter, sort or page size goes back to page 1. Without it the table keeps its own state, as before. Every demo `DataTable` sets it, and the demo's Alert groups, Rules, Policies and Live stream filters moved from local state to `useSearchState`. `e2e/reload-state.spec.ts` customises and reloads every list screen; `tests/list-url-state.test.ts` fails on a screen whose `DataTable` lacks `urlState` or whose `FilterBar` is not fed by `useSearchState`.
- **Kit map**: `docs/KIT_MAP.md` (layers, families, invariants and the check behind each) and `scripts/kit-map.mjs` (`npm run kit:map -- <name>` for a file's siblings, importers, routes and tests; `npm run kit:check` fails when a kit file is in no family or nothing imports it).
- **`NameLine`** (`components/kit/name-line.tsx`): a name with an id or chips beside it. The secondary text truncates before the name does.
- **`/studio`**: a scratch page in the real shell for judging a look before the kit changes, with `Specimen`, `SpecimenGrid` and `useTweaks` (knobs plus "Copy JSON") in `components/studio/`. Empty in every commit: `npm run studio:reset` clears it, `npm run studio:check` (and CI) fails when it holds work. Not served by a production build.
- **Column `grow`**: a flexible column's share of the leftover width in `ListTable` and `DataTable` (default `1`; tables that set none are unchanged). The share is a container-relative length, so it is right on the server's first paint; the column budget accounts for it.
- **`OverflowList` fold control follows its items**: over labels (`Tag`, `StatusBadge`) "+N more" is drawn as a label and opens on hover, click, tap or Enter; over links and buttons (`EntityChip`) it stays an outline button. Worked out from the items; no prop.
- **All-routes guards**: `e2e/routes.ts` lists every route once (`tests/e2e-routes.test.ts` fails when a page is missing); `e2e/cell-geometry.spec.ts` checks on every route, across 15 desktop widths, that nothing in a table cell paints past its cell or its parent, or over a sibling; `e2e/a11y.spec.ts` now covers every route; `npm run visual:base` / `visual:diff` take before/after pictures of every route.
- **Layer lint rules**: `components/ui` cannot import the kit; the kit cannot import screens; screens cannot import Base UI or the bare table primitive, write raw `<table>` markup, or use hand-tuned pixel classes (`w-[113px]`).
- **CI** runs the Playwright suite and `kit:check`.

### Changed
- **Table cell styles, settled as one set** (`docs/DESIGN_GUIDELINES.md` §6, "What Sits in a Cell"): a `Tag`'s fill is a translucent wash (`bg-label`), distinct on resting, hovered and selected rows; the neutral `StatusBadge` is the same wash with no border; `EntityChip`, the fold button and outline buttons in a cell share one outline on a clear fill; `RowMenu`, row actions and ghost buttons in a cell have no frame and three fills; the label-shaped fold control carries a small stack; the fold popup has `8px` padding. New tokens: `--color-label`, `--color-label-fg`, `--color-action-line`, `--color-wash`, `--color-press`. `Button` exposes `data-variant`.
- **Sticky side columns** (`MainAside`): the sticky offset is `24px` (was `16px`), the same as the gap between the columns. A sticky aside is now capped at the page area less that gap above and below (`--page-area-h` in `app/kit.css`); a card that would pass the cap stops there and its content scrolls inside. A card is otherwise as tall as its content: the demo's payload inspector lost its fixed 468px scroll area, and ESLint rejects a sized `ScrollArea` in a screen.
- **Shell bars**: the top bar is `50px` (was `56px`, `--shell-bar-h`) and a form's footer band (`FormBar`) is `56px` (was `68px`, `--shell-foot-h`).
- **`BulkBar` is one floating bar** (`footer` and `sticky` variants): content-sized, centred on the page area, in three groups set apart by lines: the selection chip, the actions, `Done`. The chip opens `Select this page (N)`, `Select all N` and `Clear selection`; the separate Clear button is gone. New props `page` and `all`; `ListTable` takes `selectAll={{ count, ids }}` to offer `Select all N` (`ids` may fetch) (`DataTable` offers it by itself). The page gains room to scroll its last rows clear of the bar. The `inline` variant is unchanged.
- **Filter strip Reset** is an icon-and-label button in the pills' frame, pinned to the right end of the first row and shown once any filter is set (it was a frameless "Reset" after the last pill, from two filters). Its accessible name is "Reset filters". `FilterBar` is now always the full width of its row and keeps the button's place.
- **Filter option lists fit their options**: inside a filter pill, `MultiSelect` and `SelectField` open a list as wide as its longest option (it was a fixed 208px): never narrower than the pill, 208px at least with a search box, 352px at most.
- **Row menu and selection come together**: a table whose rows have a `RowMenu` is also selectable, with bulk actions (`tests/row-actions-rule.test.ts` checks every screen and example). The demo's policy checks table gained selection with bulk mode changes.
- **Filters are pills only**: the demo's Live stream filtered levels with a `ToggleGroup` beside the filter bar; it is a `Level` pill now. The overview chart's 24h / 7d / 30d `Segmented` is gone (its `Date` pill picks the range, presets included) and the report trend's metric (`ToggleGroup`) is a `FilterField` pill in its card header. `e2e/table-rules.spec.ts` fails on any route where a table's filter strip holds anything but a `FilterBar`, or a tab list, radio group or toggle group, and on any card header that holds one.
- **The demo follows the row-actions rule everywhere**: an execution's page has Acknowledge and Queue replay, and an alert group's page has Pause / Activate (the lists already did both in bulk); a report group's member streams are selectable with bulk Reset baseline (the stream page had the button); Rules opens its row menu on right-click; Live stream's two hand-built cell menus are gone (a row opens the inspector, which has the copy button). `tests/row-actions-rule.test.ts` now names every list with its detail screen and checks both sides.
- **A bulk action no longer ends the selection**: the demo screens and the example stopped calling `selection.clear()` on success, so a second action needs no re-selecting. A delete still drops what it removed.
- **`useRowSelection`**: `selectPage(pageIds)` (adds the page, or narrows the selection to it when the page is all in) and `isOnlyPage(pageIds)`.
- **Cursor in table rows**: the hand only over buttons and chips; the row, labels and badges show the arrow.
- **`NameLine`**: when a name and its id do not both fit, the id is dropped whole instead of being truncated.
- **Three dots**: every ellipsis character in copy is now `...`, and truncated text ends in three dots.
- **Unchecked `Checkbox`** responds to hover.
- **Cell token sizes**: a compact `Tag` is `12px` (was `11px`), the size of the compact badge; `EntityChip` text is weight 500 (was 400); a `RowMenu` stays `28px`. `docs/DESIGN_GUIDELINES.md` §6 has the table of what sits in a cell.
- **Fold popup width**: `OverflowList`'s popup fits its content (it had a 224px minimum); the searchable one keeps its fixed width.

### Removed
- **`VirtualTable`** (`components/kit/virtual-table.tsx`), its example and the `@tanstack/react-virtual` dependency: a table never scrolls on its own. Use a paged `DataTable` (browser) or `ListTable` (server), for logs and live feeds too. `e2e/table-rules.spec.ts` fails on any route where a table sits in its own vertical scroller. The demo's Live stream is now a paged `DataTable`.
- **The select-all checkbox in the table head** and the phone list's "Select all on page" line: the bulk bar's chip does both. `SelectAllCheckbox` is gone, `SelectHead` takes no selection, and `useRowSelection` no longer returns `pageState` / `togglePage` (`lib/selection.ts` lost `togglePage`).

### Fixed
- **Folded chip lists blinked on reload**: the server sends every chip, and `OverflowList` folded only once React had measured, so a cell showed a full chip and then collapsed to "2 checks". The root layout now carries a small inline script (`foldBeforePaintScript`, `lib/fold.ts`, with the request's CSP nonce) that folds server-rendered lists before their first paint, using the same measuring function as the component. **Downstream:** add the `<script>` from `app/layout.tsx` to your root layout; without it lists behave as before.
- **The pager pulled the page back**: for 250ms after a page or page-size change, a scroll made by anything but wheel, touch, pointer or key (a script, a #hash jump, "Skip to content") was undone. The pager now stops adjusting the moment something else scrolls.
- **Names dropped 4px in Select Mode**: `NameLine`'s name-and-id pair no longer takes the padding Select Mode gives cell lines.
- **Rows flickered while the sidebar opened**: chip lists wrapped for a few frames before re-folding, so rows jumped from 44px to 72px. `OverflowList` now re-folds in the frame the width changes and never wraps in a cell, and the column budget no longer re-renders the table on every resize frame.
- **Tooltips that repeated visible text**: `EntityChip`, `Stat` and `Facts` labels and values, `BarList` labels and breadcrumbs showed a native tooltip with the same words that were already on screen. The tooltip now appears only while the text is cut off (`CutText` / `titleWhenCut` in `components/kit/cut-text.tsx`); `Time` drops its tooltip when it already shows the full timestamp.
- **`Tag` painted under "+N more"** in a squeezed `OverflowList`: a tag now truncates when its parent is narrower than its text.
- **Inline `Meter`** no longer paints past a narrow column: the bar gives way first.
- **`components/ui/tabs.tsx` imported from the kit**: the segmented style now lives in the ui layer and `Segmented` reuses it.

### Removed
- **`StatusDot`**: one status form, `StatusBadge`. Replace `<StatusDot look={...} />` with `<StatusBadge look={...} />`.
- `components/kit/date-field-calendar.tsx` and `components/kit/date-range-calendar.tsx` (unused re-export shims).

## [1.0.0] - 2026-12-07

### Added
- **Ashy brand & identity**: renamed kit package, config (`lib/ashy-meta.ts`), shell context (`AshyProvider`, `useAshy`, `AshyBreadcrumb`), cookies (`ashy_theme`, `ashy_cols_<slug>`, `ashy_page_sizes_<slug>`), storage prefix (`ashy:<slug>:*`), stylesheet (`app/ashy.css`), and agent skill (`.agents/skills/ashy/SKILL.md`).
- **Upstream improvement & free GitHub versioning system**: added `IMPROVE.md` (project-level vs. kit-level boundaries, Code Bug Flow vs. Instructions Bug Flow), `scripts/ashy.mjs` (`manifest`, `verify`, `check`, `diff`, `init-downstream`), `ashy.manifest.json`, and `.github/workflows/release.yml`.
- **Zero-shift SSR table column reveal & prefs**: container-query `@container` column reveal CSS (`computeColumnRevealBreakpoints` + `buildTableBudgetCss`), app-scoped SSR cookies for hidden columns and page size (`TablePrefsProvider`), `Default columns` reset pill when customised with 0 hidden columns, and full keyboard/touch access (`Shift+F10`, `ColumnsContextMenu` arrow-key/Tab trap, `TableFooter` focusable triggers).
- **Stationary `Pager` scroll anchoring**: synchronous layout anchor + 250 ms post-commit `ResizeObserver` settling (cancelled on user scroll/input), deferred while `loading` / `aria-busy="true"`, with `aria-live` moved outside `<button data-pager-jump>`.
- **Operations Fleet multi-layer demo (`/demo`)**: domain-neutral multi-table, multi-layer showcase exercising every Ashy kit component, including `VirtualTable`, `Resizable`, `Accordion`, `CodeBlock`, `CodeEditor`, `ContextMenu`, `DateTimeField`, `DateRangeField`, `OverflowList`, `ScrollArea`, `Toggle`/`ToggleGroup`, and `ThemeToggle`.

### Fixed
- **Cell truncation & chip borders**: prevented `[data-cell-wrap="truncate"]` and `text-box: trim-both` from clipping `EntityChip` bottom borders or badge outlines inside table cells.
- **Filter controls & mobile calendar**: aligned bare/standalone `SelectField` vertical padding, fixed active `FilterField` screen-reader announcements, added `min-w-[max(var(--anchor-width),13rem)]` popover width, fixed `MultiSelect` pinned option search filtering, fixed `SearchSelect` closed `Escape` propagation and tooltip suppression, added `40px` coarse-pointer targets, and prevented mobile (`375×812`) `DateRangeField` popover clipping via sticky collision avoidance and compact mobile presets.
- **Facts, StatGrid, Breadcrumbs, Selection**: added `@container/facts` and `@container/stats` responsive reflow with single-line `<dt>` truncation, path-scoped breadcrumb `hidden` precedence over `labels`, `inert` on non-select cells during Select Mode, `rowEvents.onContextMenu` preservation, and `useRowSelection` `clearedByReset` accuracy.

### Instructions
- Added intentional **Table Column Sizing & Space Efficiency** guidance and **Stationary Paginator** rules to `.agents/skills/ashy/SKILL.md` and `docs/DESIGN_GUIDELINES.md`.
- Added strict **Project-Level vs. Kit-Level** contribution boundaries and **Code Bug vs. Instructions Bug** flows in `IMPROVE.md`.
