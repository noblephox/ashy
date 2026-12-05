---
name: panel
description: >-
  Build, modify, and verify admin screens and components in the panel template
  (Next.js 16 + Tailwind v4 + Base UI + TanStack Table v9). Routes between
  components/kit/* and components/ui/*, enforces panel visual and anti-slop
  rules, and takes precedence over generic shadcn defaults where they overlap.
---

# Panel Development Skill

Use this skill whenever adding or modifying screens, forms, tables, dialogs, or kit primitives in a `panel`-based repo.

> **Precedence:** When the generic `shadcn` skill and this skill disagree, **this skill and `docs/DESIGN_GUIDELINES.md` win**. Always prefer `components/kit/*` over raw `components/ui/*`.

---

## 1. Component Routing (Kit First)

| Need | Use (from `components/kit/`) | Do NOT use |
|---|---|---|
| Page shell & header | `AppShell`, `PageHeader`, `Section`, `MainAside`, `CardGrid` | Hand-rolled headers or fixed `grid-cols-*` inside narrow asides |
| Navigation links | `LinkButton`, `RowLink`, `EntityChip`, `Button render={<Link />} nativeButton={false}` | Bare `<Link>` / `<a href>`, underlined text, clickable `<div>`/`<span>` |
| Status indicators | `StatusBadge` + `defineStatuses()` + `statusOf()`, `StatusChip` | Raw Tailwind colors (`bg-emerald-*`, `text-red-*`), plain `Badge` for domain states |
| Tables & lists | `ListTable` (server-paged), `DataTable` (<200 client rows), `VirtualTable` (1k+ rows), `CappedList` (framed with `surface divide-y`) | Bare unframed `<ul>` activity lists, raw `<table>` |
| Selects & filters | `SelectField`, `SearchSelect`, `MultiSelect` (pass `multiple` for multi-pick!), `FilterBar`, `FilterChips`, `SearchInput` | Native `<select>`, raw `<Input type="search">` |
| Dates & numbers | `DateField` / `DateTimeField`, styled numeric input / `Slider` | Native `type="date|time|datetime-local|range"` |
| Forms & unsaved edits | `Field` + `FieldLabel` + `FieldError`, `FormBar`, `useLeaveGuard` + **`<LeaveGuardDialog guard={guard} />`** | Calling `useLeaveGuard` without rendering `<LeaveGuardDialog />` |
| Destructive actions | `ConfirmDialog` (high risk) or delete + `toastUndo()` (`F6` Undo) | `window.confirm`, inline `AlertDialog` boilerplate |
| Metadata & KPIs | `Facts`, `StatGrid`/`Stat`, `DefinitionList` (`columns={1\|2}` in asides + `span` on tag lists), `KeyValueGrid` | Default 4-column `DefinitionList` inside narrow `MainAside` / `Sheet` / `Dialog` |
| Formatting & time | `Time`, `useNow()`, `lib/format.ts` (`formatNumber`, `compact`, `ago`, `fullStamp`, `DASH`) | `Date.now()` or `.toLocaleString()` during render |
| Screen states | `PageSkeleton`, `EmptyState`, `NoMatches`, `ErrorState`, `Freshness` | Blank screens or custom empty `<div>`s |

---

## 2. Where `panel` Overrides Generic `shadcn`

1. **Destructive & status text contrast:** Use `text-danger-fg` (not `text-destructive`) on light/card/tinted surfaces; use `ok`/`info`/`warn`/`danger` tokens from `app/kit.css`.
2. **Base UI composition:** Never use Radix `asChild`. Use `render={<Link href="..." />}` + `nativeButton={false}` on non-button triggers.
3. **Pure server metadata:** Keep runtime config in `lib/panel-meta.ts` (never import React or `lucide-react` there).
4. **Upstream shadcn CLI:** Use `npx shadcn@latest info --json`, `docs`, `search`, `view`, and `add --dry-run` / `--diff`. Never run `--overwrite` blindly over `// Local edit:` hooks in `components/ui/*`.

---

## 3. Anti-Slop Visual & UX Rules

- **Copy restraint (repeat-operator density):** Omit `PageHeader` `description`, `CardDescription`, and `FieldDescription` by default. Only add prose when it conveys a non-obvious constraint, unit, side effect, or live count. Never repeat metadata already shown in `Facts`/`Metadata`, never use `"e.g. ..."` sample-data placeholders, and never show duplicate helper + error text for the same field.
- **Badge placement:** Status badges belong beside the `<h1>` (`PageHeader` `meta`) or inside a `Facts`/table cell — **never** underneath action buttons and never duplicated in both `PageHeader` and `Facts`.
- **Container-aware density:** Inside `MainAside` asides, `Sheet`s, `Dialog`s, or narrow cards, use `DefinitionList` with `columns={1}` or `columns={2}` and `span` on tag/chip rows so short IDs never split awkwardly and tags never clip.
- **Framed lists:** Standalone activity/event lists must have visible framing (`surface divide-y divide-border` or `ItemGroup` + `ItemSeparator`) aligned with their section heading.
- **Spinners & reduced motion:** Any spinner icon must carry `data-slot="spinner"` (or use `<Spinner />`) so `prefers-reduced-motion: reduce` keeps loading states visible.

---

## 4. Verification Loop

Before finishing any UI or code change:

```bash
npm run typecheck
npm run lint
npm test
cmp AGENTS.md CLAUDE.md && cmp AGENTS.md GEMINI.md
NEXT_DIST_DIR=.next-check npx next build && rm -rf .next-check
```

For UI/layout/theme changes, also run `npm run e2e` and inspect affected routes in a real browser across desktop (`1440×900`), narrow desktop (`1100×800`), and mobile (`390×844`) in both Light and Dark mode.
