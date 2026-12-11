import { RowLink } from "@/components/kit/row-link"
import { FIGURE } from "@/components/kit/stat"
import { Delta } from "@/components/widgets/delta"
import { Sparkline } from "@/components/widgets/sparkline"
import { Card, CardContent } from "@/components/ui/card"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

export type KpiDelta = {
  /** Signed change; its sign picks the arrow. */
  value: number
  /** What to print: "+12.5%". */
  text: string
  /** A drop is good (latency, errors, cost). */
  goodWhen?: "up" | "down"
}

/**
 * One headline figure as a quiet card: the label, the figure with its trend
 * as a grey line beside it, and one 12px line with the change and a second
 * fact. A card with a trend is no taller than one without.
 * Use two to four in a `KpiCardGrid` at the top of a dashboard.
 */
export function KpiCard({
  label,
  value,
  delta,
  caption,
  trend,
  href: rawHref,
  hrefLabel,
  className,
}: {
  label: string
  value: React.ReactNode
  /** The change, coloured text before the caption. */
  delta?: KpiDelta
  /** A second fact under the figure ("4 failed · 8 degraded"), or what the
   *  change is against ("from 1,831 a day ago"). Nothing to add: leave it out. */
  caption?: React.ReactNode
  /** The figure over time, oldest first: draws a sparkline beside it. */
  trend?: readonly number[]
  /** Opens the list behind the figure: the whole card is the link
   *  (same-origin paths only, as for `Stat`). */
  href?: string
  /** The link's accessible name: "Open all items". */
  hrefLabel?: string
  className?: string
}) {
  const href = safeHref(rawHref)
  return (
    <Card
      data-slot="kpi-card"
      className={cn(
        href &&
          "relative cursor-pointer transition-colors hover:bg-table-tint has-[[data-row-link]:focus-visible]:bg-table-tint",
        className
      )}
    >
      {href ? (
        <RowLink href={href} label={hrefLabel ?? `Open ${label}`} />
      ) : null}
      <CardContent className="grid gap-2">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="flex min-h-6 items-center justify-between gap-4">
          <div className={cn(FIGURE, "min-w-0 truncate leading-none")}>
            {value}
          </div>
          {trend ? (
            <Sparkline
              data={trend}
              height={24}
              className="h-6 max-w-28 min-w-0 flex-1"
            />
          ) : null}
        </div>
        {delta || caption ? (
          <p className="text-xs text-muted-foreground">
            {delta ? <Delta {...delta} look="text" /> : null}
            {delta && caption ? " " : null}
            {caption}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

/** KPI cards side by side: two per row (a phone), then four as its own width allows.
 *  One block, like any CardGrid: 8px apart. */
export function KpiCardGrid({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div data-slot="kpi-card-grid" className={cn("@container/kpis", className)}>
      <div className="grid grid-cols-2 gap-2 @min-[56rem]/kpis:grid-cols-4">
        {children}
      </div>
    </div>
  )
}
