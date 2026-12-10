import { Delta } from "@/components/widgets/delta"
import type { KpiDelta } from "@/components/widgets/kpi-card"
import { cn } from "@/lib/utils"

/**
 * The top few of something: a name with a line under it, then up to two
 * figures (a share, the amount) under small column names. Five to eight
 * rows; a longer or sortable list is a table (`DataTable`).
 */
export function RankedList({
  label,
  columns,
  rows,
  className,
}: {
  /** Names the list for assistive tech, and heads its first column. */
  label: string
  /** The figure columns' names, left to right (one or two). */
  columns: readonly string[]
  rows: readonly {
    key: string
    name: string
    detail?: string
    /** One per column. */
    values: readonly React.ReactNode[]
    delta?: KpiDelta
  }[]
  className?: string
}) {
  return (
    <div
      role="table"
      aria-label={label}
      data-slot="ranked-list"
      className={cn(
        "grid gap-x-4 gap-y-3",
        columns.length > 1
          ? "grid-cols-[minmax(0,1fr)_auto_auto]"
          : "grid-cols-[minmax(0,1fr)_auto]",
        className
      )}
    >
      <div role="row" className="contents text-xs text-muted-foreground">
        <div role="columnheader">{label}</div>
        {columns.map((column) => (
          <div key={column} role="columnheader" className="text-end">
            {column}
          </div>
        ))}
      </div>
      {rows.map((row) => (
        <div key={row.key} role="row" className="contents text-sm">
          <div role="cell" className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{row.name}</span>
              {row.delta ? <Delta {...row.delta} /> : null}
            </div>
            {row.detail ? (
              <div className="truncate text-xs text-muted-foreground">
                {row.detail}
              </div>
            ) : null}
          </div>
          {row.values.map((value, index) => (
            <div
              key={index}
              role="cell"
              className={cn(
                "self-center text-end tabular-nums",
                index === row.values.length - 1
                  ? "font-medium"
                  : "text-muted-foreground"
              )}
            >
              {value}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
