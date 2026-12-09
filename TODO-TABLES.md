# TODO-TABLES — Comprehensive Table Layout, Wrapping & Stability Matrix

> Dedicated plan to stress-test **every table primitive** (`ListTable`, `DataTable`, `VirtualTable`) across cell sizes, content shapes, container contexts, and viewports so tables are rock-solid and consistent across ALL layouts.

---

## 1. Hard Invariants (Must Hold Everywhere)

1. **No vanished or crushed columns:** Every visible column respects its `minWidth` floor (primary column never shrinks below readable text; zero `0px` collapse).
2. **Zero header collision:** For every adjacent visible pair `th[i]` and `th[i+1]`, `th[i].right <= th[i+1].left` and single-line `h-9` headers never wrap or bleed onto neighbors.
3. **Zero unintended horizontal scroll on desktop:** Tables fit within their container (`scrollWidth <= clientWidth`) across standard desktop viewports with sidebar expanded and collapsed.
4. **No descender or glyph clipping:** Truncated or clamped text (`g`, `y`, `p`, `q`, `_`) is never sliced at the bottom or top under `text-box-trim` / `overflow: hidden`.
5. **Optical vertical centering:** Cell content (`text`, `StatusBadge`, `Tag`, `MeterStack`, `EntityChip`, `Checkbox`, `RowMenu`) stays vertically centered (`align-middle`) in both single-line and multiline rows.
6. **Select Mode stability:** Entering and exiting Select Mode never breaks column widths, wraps headers, clips the primary column, or shifts row vertical alignment.

---

## 2. Test Matrix

### A. Table Primitives
- [ ] `ListTable` (Normal clickable `rowHref`, Normal `onRowOpen`, Select Mode `selectionMode="toggle"`, `multiline`, `RowMenu`)
- [ ] `DataTable` (Client-sorted/paged, `rowHref`, `onRowOpen`, `RowMenu`, `ContextMenu`, `Columns` toggle)
- [ ] `VirtualTable` (1,000+ rows, `rowHref`, `onRowOpen`, sticky header alignment vs virtualized body columns, scroll performance)

### B. Container Contexts (Crucial — Viewport ≠ Container Width!)
- [ ] Full-width page inside `PAGE_CONTAINER` (sidebar **expanded** AND **collapsed**)
- [ ] Inside `MainAside` main column (`width="sm"`, `"md"`, `"lg"`) beside sticky `Metadata` aside
- [ ] Inside `Tabs` panel (nested inside `MainAside` and full-width `Card`)
- [ ] Inside a standalone `Card`

### C. Cell Content Stress Cases
- [ ] Very short values (`"ID"`, `"0"`, `"OK"`) next to very long values (`60`-char unspaced slugs, URLs `https://hooks.internal.example/v2/...`, UUIDs)
- [ ] Long multi-word titles (`wrap: "clamp-2"`, `"truncate"`, `"wrap"`)
- [ ] Descender-heavy strings (`"Catalog Search Indexer"`, `"Mobile Crash Symbolicator"`, `"pg_live_8a2f_query"`)
- [ ] `.cell-line` cells mixing text + `StatusBadge` / `Tag` / leading icons
- [ ] Compound cells: `MeterStack` (paired inline CPU/Mem meters), `OverflowList` tag clusters, `EntityChip` links, right-aligned tabular numbers (`align: "end"`), relative `<Time>` stamps
- [ ] Empty state (`<NoMatches />` / `<EmptyState />`), loading skeleton, and refreshing (`opacity-50`) states

### D. Viewport Width Matrix
- [ ] **Min mobile** (`375×812`, `390×844`) — mobile card mode (`mobileRow`) & overflow checks
- [ ] **Tablet / narrow desktop** (`768×1024`, `900×800`, `1024×800`, `1200×800`) — sidebar expanded, icon rail, and popover transitions
- [ ] **Standard desktop** (`1440×900`) — sidebar expanded & collapsed
- [ ] **Large / ultrawide** (`1920×1080`, `2560×1440`) — column proportion & readability checks

---

## 3. Automated Playwright Verification Suite

- [ ] Add a dedicated Playwright spec (`e2e/tables-matrix.spec.ts`) running against a comprehensive stress fixture covering Sections 2A–2D.
- [ ] Assert programmatically on every viewport × container × mode combination:
  - `table.scrollWidth <= container.clientWidth` (no horizontal overflow on desktop)
  - Every visible `th` and `td` meets minimum readable width and has zero horizontal overlap (`rect[i].right <= rect[i+1].left`)
  - Every visible cell's optical center aligns within `<= 1.5px` of row center
  - Truncated text elements have sufficient vertical clip clearance (`scrollHeight <= clientHeight` or safe `padding-block` buffer for descenders)
  - Toggling Select Mode on/off maintains zero header overlap, zero primary-column crush, and restores focus cleanly.
