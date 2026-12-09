# Panel Kit — Planned Features & Enhancements

> Active feature roadmap for `noblephox/panel`.
> Kit bugs live in `REVIEW.md`; table stress-test matrix lives in `TODO-TABLES.md`; agentic instructions live on `feat/agentic-harness` (`.agents/skills/panel/SKILL.md`).

---

## Open Planned Features

### 1. Unified 2-Mode Calendar Widget (`mode="single" | "range"`) with Content-Sized Trigger
- **Goal:** Expose **one unified calendar picker widget** supporting both `mode="single"` and `mode="range"` (with the shared `UnifiedDateCalendar` popover, presets, limits, and `Apply`/`Clear`/`Cancel` rail), and align the trigger button width strictly to its content.
- **Scope:**
  - Consolidate `DateField` and `DateRangeField` into one coherent API (`mode="single" | "range"`, keeping thin backwards-compatible wrappers if desired).
  - Remove the reserved fixed/minimum widths (`w-36 min-w-36` on single date, `min-w-40` / `min-w-44` on range) so the trigger button sizes cleanly to its displayed date/range text + calendar icon + optional inline `×` reset.
  - Pair with the harness layout rule (`SKILL.md` §3): place content-sized date triggers where they can grow smoothly (e.g. right-aligned growing left) without shifting neighboring UI.

### 2. Unified Above-Table Controls Bar (Filters, Table Controls & Top-Only Pagination Overhaul)
- **Goal:** Rethink and unify **every control that sits above a table** into one cohesive, predictable, visually consistent system — replacing the current split/mixed filter row + toolbar + bottom pager.
- **Scope:**
  - **Clear structural split:** Separate **content filters & toggles** (search, selects, multi-selects, date picker, boolean toggles, overflow `More`) cleanly from **table/view controls** (pagination, `Select` mode toggle, `Columns` visibility menu, bulk actions).
  - **Top-only pagination:** Remove pagination buttons from the **bottom** of tables (`ListTable` / `DataTable`) — place all pagination controls strictly at the **top** above the table so operators never have to scroll to the bottom to page.
  - **Unified visual style across all controls:** Align trigger height, border, padding, placeholder/active states, typography, and hover/focus styling across `SearchInput`, `SelectField`, `SearchSelect`, `MultiSelect`, `FilterToggle`, date pickers, `More (+N)`, `Select`, `Columns`, and pager buttons so every control above the table belongs to one unified visual language.
  - **Per-filter individual reset (`×`) buttons:** Give **every active filter** its own inline reset (`×`) button (consistent across text search, single select, searchable select, multi-select, date picker, etc.) — not just a single global `Clear filters` button at the far right — while keeping global reset cleanly integrated.
  - **Clean overflow & popup behavior:** Keep single-row stability across viewport widths and sidebar collapse/expand transitions, and eliminate native `title` tooltip collisions over open filter popups (`REVIEW.md` `GEN-87`).

### 3. Ultrawide Scaling Audit (`1920px`, `2560px`, `3440px`)
- **Goal:** Complement the minimum viewport floor (implemented in `6c5af4c`) with an explicit audit of very large / ultrawide desktop displays.
- **Scope:**
  - Verify `PAGE_CONTAINER` (`max-w-[96rem]`), `MainAside`, `CardGrid`, `TimeSeries`, and tables at `1920px`, `2560px`, and `3440px` for balanced density, readable line lengths, and column proportions.

---

## Completed in `f80606c` / `c71a6ca` / `55c5678`–`f50360a`

- [x] Container-aware table column budget, `minWidth` floors & `e2e/tables-matrix.spec.ts` (`55c5678`–`1ca9e94`)
- [x] Earlier sidebar popover collapse, minimum viewport floors, dialog sizing, `KeyValueGrid` wrap & `VirtualTable` `onRowOpen`/`mobileRow` (`6c5af4c`)
- [x] Unified calendar popover with `Apply`/`Clear`/`Cancel` rail & date bounds (`f50360a`)
- [x] Dedicated Table Select Mode, `OverflowRow`, `DateField clearable`, `Meter variant="inline"` / `MeterStack`, `useLive keepPreviousData`, `orNotFound()` (`f80606c`–`c71a6ca`)
