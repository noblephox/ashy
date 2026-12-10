import type { LucideIcon } from "lucide-react"

import { RowLink } from "@/components/kit/row-link"
import { Delta } from "@/components/widgets/delta"
import type { KpiDelta } from "@/components/widgets/kpi-card"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/**
 * Headline figures joined in one surface with hairlines between them, for
 * three to six figures that belong together. Each cell: the label, the
 * figure, its change, and what it is compared with.
 */
export function KpiStrip({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="kpi-strip"
      className={cn(
        "@container/strip overflow-clip rounded-xl bg-card shadow-xs ring-1 ring-foreground/10",
        className
      )}
    >
      <div className="grid grid-cols-1 gap-px bg-border @md/strip:grid-cols-2 @4xl/strip:auto-cols-fr @4xl/strip:grid-flow-col @4xl/strip:grid-cols-none @md/strip:[&>*:last-child:nth-child(odd)]:col-span-2 @4xl/strip:[&>*:last-child:nth-child(odd)]:col-span-1">
        {/* In two columns an odd last cell takes the whole row: no empty cell. */}
        {children}
      </div>
    </div>
  )
}

export function KpiStripItem({
  label,
  value,
  icon: Icon,
  delta,
  from,
  period,
  href: rawHref,
  hrefLabel,
  className,
}: {
  label: string
  value: React.ReactNode
  /** In the cell's corner. */
  icon?: LucideIcon
  delta?: KpiDelta
  /** The previous figure: "from 207.3k". */
  from?: React.ReactNode
  /** What the change is against: "last 4 weeks". */
  period?: string
  /** Opens the list behind the figure: the whole cell is the link. */
  href?: string
  hrefLabel?: string
  className?: string
}) {
  const href = safeHref(rawHref)
  return (
    <div
      data-slot="kpi-strip-item"
      className={cn(
        "flex min-w-0 flex-col gap-4 bg-card p-4",
        href &&
          "relative cursor-pointer transition-colors hover:bg-table-tint has-[[data-row-link]:focus-visible]:bg-table-tint",
        className
      )}
    >
      {href ? (
        <RowLink href={href} label={hrefLabel ?? `Open ${label}`} />
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <div className="truncate text-sm text-muted-foreground">{label}</div>
        {Icon ? (
          <div className="grid size-6 shrink-0 place-items-center rounded-sm bg-muted">
            <Icon className="size-3" aria-hidden />
          </div>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="text-2xl leading-none tracking-tight tabular-nums">
          {value}
        </div>
        {delta ? <Delta {...delta} /> : null}
      </div>
      {from || period ? (
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {from ? (
            <span>
              from <span className="text-foreground">{from}</span>
            </span>
          ) : null}
          {from && period ? <span aria-hidden>·</span> : null}
          {period ? <span>{period}</span> : null}
        </div>
      ) : null}
    </div>
  )
}
