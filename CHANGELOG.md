# Changelog

All notable kit-level changes to **Ashy** (`noblephox/ashy`) are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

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
