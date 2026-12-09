import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react"

import { TableHead } from "@/components/ui/table"
import { cn } from "@/lib/utils"

/**
 * A table's column head, with the sort button when the column sorts
 * (`onSort`): the header text and an arrow for the direction, `aria-sort` on
 * the cell. One for ListTable, DataTable and VirtualTable, so their heads
 * look and read the same.
 */
export function SortHead({
  sorted,
  align,
  colId,
  colSpan,
  style,
  grow,
  className,
  onSort,
  children,
}: {
  /** The column's current direction; falsy when it isn't the sort. */
  sorted?: "asc" | "desc" | false | null
  align?: "start" | "end"
  /** Optional column identifier emitted as `data-col-id` on the `<th>`. */
  colId?: string
  colSpan?: number
  style?: React.CSSProperties
  /** The column's weight among the flexible columns (`data-grow`); set only in a weighted table. */
  grow?: number
  className?: string
  /** Makes the head a sort button; omit for a plain head. */
  onSort?: (event: React.MouseEvent<HTMLButtonElement>) => void
  children: React.ReactNode
}) {
  return (
    <TableHead
      data-col-id={colId}
      data-grow={grow}
      colSpan={colSpan}
      style={style}
      aria-sort={
        sorted === "asc"
          ? "ascending"
          : sorted === "desc"
            ? "descending"
            : undefined
      }
      className={cn(
        "overflow-hidden text-ellipsis",
        align === "end" && "text-right",
        className
      )}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            "-mx-1.5 inline-flex h-6 max-w-[calc(100%+0.75rem)] min-w-0 items-center gap-1 rounded-md px-1.5 transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            align === "end" && "flex-row-reverse",
            sorted && "text-foreground"
          )}
        >
          <span className="truncate">{children}</span>
          {sorted === "asc" ? (
            <ArrowUpIcon className="size-3 shrink-0" aria-hidden />
          ) : sorted === "desc" ? (
            <ArrowDownIcon className="size-3 shrink-0" aria-hidden />
          ) : (
            <ArrowUpDownIcon className="size-3 shrink-0 opacity-60" aria-hidden />
          )}
        </button>
      ) : (
        children
      )}
    </TableHead>
  )
}
