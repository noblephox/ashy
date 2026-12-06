import { cn } from "@/lib/utils"

/**
 * Column visibility priority for responsive non-scrollable tables:
 * - `1`: always shown (primary name/title, status, row actions)
 * - `2`: shown from `md` (`>= 768px`)
 * - `3`: shown from `lg` (`>= 1024px`)
 * - `4`: shown from `xl` (`>= 1280px`)
 */
export type ColumnPriority = 1 | 2 | 3 | 4

/**
 * Cell text wrapping behavior in normal mode.
 * When Select Mode is active (`data-select-mode="true"`), `"clamp-2"` and
 * `"wrap"` automatically tighten to single-line truncation so revealing the
 * checkbox column shrinks text cleanly without increasing row height.
 */
export type ColumnWrap = "clamp-2" | "truncate" | "wrap"

const PRIORITY_CLASS: Record<ColumnPriority, string> = {
  1: "",
  2: "hidden md:table-cell",
  3: "hidden lg:table-cell",
  4: "hidden xl:table-cell",
}

export function columnPriorityClass(priority?: ColumnPriority): string {
  return priority ? PRIORITY_CLASS[priority] : ""
}

export function columnWrapClass(wrap?: ColumnWrap): string {
  if (wrap === "clamp-2") return "whitespace-normal break-words"
  if (wrap === "wrap") return "whitespace-normal break-words"
  if (wrap === "truncate") return "truncate"
  return ""
}

export function columnWrapContentClass(wrap?: ColumnWrap): string {
  if (wrap === "clamp-2") return "whitespace-normal break-words"
  if (wrap === "wrap") return "whitespace-normal break-words"
  if (wrap === "truncate") return "block truncate"
  return ""
}

/**
 * Composes responsive priority and width utility classes for a `<th>` header
 * (omits cell wrapping so single-line `h-9` headers stay `whitespace-nowrap`).
 */
export function tableHeadClass({
  priority,
  width,
  className,
}: {
  priority?: ColumnPriority
  width?: string
  className?: string
}): string {
  return cn(columnPriorityClass(priority), width, className)
}

/**
 * Composes responsive priority, wrapping, and width utility classes for a
 * `<td>` body cell in `ListColumn` or `DataTable` column `meta`.
 */
export function tableColumnClass({
  priority,
  wrap,
  width,
  className,
}: {
  priority?: ColumnPriority
  wrap?: ColumnWrap
  width?: string
  className?: string
}): string {
  return cn(
    columnPriorityClass(priority),
    columnWrapClass(wrap),
    width,
    className
  )
}
