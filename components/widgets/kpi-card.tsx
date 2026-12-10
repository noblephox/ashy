import type { LucideIcon } from "lucide-react"

import { RowLink } from "@/components/kit/row-link"
import { Delta } from "@/components/widgets/delta"
import { Sparkline } from "@/components/widgets/sparkline"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
 * One headline figure as a card: an icon tile, the label, the figure with
 * its change, a line of context, and optionally the trend behind it.
 * Use two to four in a `KpiCardGrid` at the top of a dashboard.
 */
export function KpiCard({
  label,
  value,
  icon: Icon,
  delta,
  caption,
  trend,
  href: rawHref,
  hrefLabel,
  className,
}: {
  label: string
  value: React.ReactNode
  icon?: LucideIcon
  delta?: KpiDelta
  /** One short line under the figure. */
  caption?: React.ReactNode
  /** The figure over time, oldest first: draws a sparkline. */
  trend?: readonly number[]
  /** Opens the list behind the figure: the whole card is the link
   *  (same-origin paths only, as for `Stat`). */
  href?: string
  /** The link's accessible name: "Open all items". */
  hrefLabel?: string
  className?: string
}) {
  const href = safeHref(rawHref)
  const good = delta
    ? delta.value === 0
      ? null
      : delta.value > 0 === ((delta.goodWhen ?? "up") === "up")
    : null
  return (
    <Card
      data-slot="kpi-card"
      className={cn(
        "bg-linear-to-t from-primary/5 to-card shadow-xs dark:bg-card dark:bg-none",
        href &&
          "relative cursor-pointer transition-shadow hover:ring-foreground/25 has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-ring",
        className
      )}
    >
      {href ? (
        <RowLink href={href} label={hrefLabel ?? `Open ${label}`} />
      ) : null}
      <CardHeader className="gap-2">
        {Icon ? (
          <div className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
            <Icon className="size-4" aria-hidden />
          </div>
        ) : null}
        <div className="text-sm text-muted-foreground">{label}</div>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-3xl leading-none font-medium tracking-tight tabular-nums">
            {value}
          </div>
          {delta ? <Delta {...delta} /> : null}
        </div>
        {caption ? (
          <p className="text-sm text-muted-foreground">{caption}</p>
        ) : null}
        {trend ? (
          <Sparkline
            data={trend}
            tone={good === null ? "neutral" : good ? "good" : "bad"}
            className="mt-2"
          />
        ) : null}
      </CardContent>
    </Card>
  )
}

/** KPI cards side by side: one column, then two, then four as its own width allows. */
export function KpiCardGrid({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div data-slot="kpi-card-grid" className={cn("@container/kpis", className)}>
      <div className="grid grid-cols-1 gap-4 @xl/kpis:grid-cols-2 @5xl/kpis:grid-cols-4">
        {children}
      </div>
    </div>
  )
}
