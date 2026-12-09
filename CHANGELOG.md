# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-09

### Added
- **Kit map**: `docs/KIT_MAP.md` (layers, families, invariants and the check behind each) and `scripts/kit-map.mjs` (`npm run kit:map -- <name>` for a file's siblings, importers, routes and tests; `npm run kit:check` fails when a kit file is in no family or nothing imports it).
- **`NameLine`** (`components/kit/name-line.tsx`): a name with an id or chips beside it. The secondary text truncates before the name does.
- **`/studio`**: a scratch page in the real shell for judging a look before the kit changes, with `Specimen`, `SpecimenGrid` and `useTweaks` (knobs plus "Copy JSON") in `components/studio/`. Empty in every commit: `npm run studio:reset` clears it, `npm run studio:check` (and CI) fails when it holds work. Not served by a production build.
- **Column `grow`**: a flexible column's share of the leftover width in `ListTable`, `DataTable` and `VirtualTable` (default `1`; tables that set none are unchanged). The share is a container-relative length, so it is right on the server's first paint; the column budget accounts for it.
- **`OverflowList` fold control follows its items**: over labels (`Tag`, `StatusBadge`) "+N more" is drawn as a label and opens on hover, click, tap or Enter; over links and buttons (`EntityChip`) it stays an outline button. Worked out from the items; no prop.
- **All-routes guards**: `e2e/routes.ts` lists every route once (`tests/e2e-routes.test.ts` fails when a page is missing); `e2e/cell-geometry.spec.ts` checks on every route, across 15 desktop widths, that nothing in a table cell paints past its cell or its parent, or over a sibling; `e2e/a11y.spec.ts` now covers every route; `npm run visual:base` / `visual:diff` take before/after pictures of every route.
- **Layer lint rules**: `components/ui` cannot import the kit; the kit cannot import screens; screens cannot import Base UI or the bare table primitive, write raw `<table>` markup, or use hand-tuned pixel classes (`w-[113px]`).
- **CI** runs the Playwright suite and `kit:check`.

### Changed
- **Table cell styles, settled as one set** (`docs/DESIGN_GUIDELINES.md` §6, "What Sits in a Cell"): a `Tag`'s fill is a translucent wash (`bg-label`), distinct on resting, hovered and selected rows; the neutral `StatusBadge` is the same wash with no border; `EntityChip`, the fold button and outline buttons in a cell share one outline on a clear fill; `RowMenu`, row actions and ghost buttons in a cell have no frame and three fills; the label-shaped fold control carries a small stack; the fold popup has `8px` padding. New tokens: `--color-label`, `--color-label-fg`, `--color-action-line`, `--color-wash`, `--color-press`. `Button` exposes `data-variant`.
- **Cursor in table rows**: the hand only over buttons and chips; the row, labels and badges show the arrow.
- **`NameLine`**: when a name and its id do not both fit, the id is dropped whole instead of being truncated.
- **Three dots**: every ellipsis character in copy is now `...`, and truncated text ends in three dots.
- **Unchecked `Checkbox`** responds to hover.
- **Cell token sizes**: a compact `Tag` is `12px` (was `11px`), the size of the compact badge; `EntityChip` text is weight 500 (was 400); a `RowMenu` stays `28px`. `docs/DESIGN_GUIDELINES.md` §6 has the table of what sits in a cell.
- **Fold popup width**: `OverflowList`'s popup fits its content (it had a 224px minimum); the searchable one keeps its fixed width.

### Fixed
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
