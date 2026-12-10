import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** A value in a chart: its key in the data, its name, and its colour. */
export type ChartSeries = {
  key: string
  label: string
  /** A CSS colour, for a series that means something: `CHART_TONE.warn`.
   *  By default the series are shades of one ink (`chartColor`). */
  color?: string
}

/**
 * The nth series' colour. Charts here are drawn in one ink, like the kit's
 * own (`TimeSeries`, `BarList`, `Meter`): the first series is the theme's
 * `--chart-value`, the rest are steps of the text colour toward the card.
 * Colour is kept for meaning: pass `CHART_TONE` for a state.
 */
const INK = [100, 58, 36, 22, 13]
export function chartColor(index: number) {
  if (index % INK.length === 0) return "var(--chart-value)"
  return `color-mix(in oklch, var(--foreground) ${INK[index % INK.length]}%, var(--card))`
}

/** Status colours for a series that is a state (late, failed, approved). */
export const CHART_TONE = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  danger: "var(--destructive)",
  info: "var(--info)",
} as const

/** "$1.2K": the figure in compact form with its unit around it. */
export type ValueUnit = { prefix?: string; suffix?: string }

/**
 * The frame every chart widget sits in: a title, an optional line under it,
 * an optional control in the corner (a `FilterField` pill, as everywhere),
 * the chart, and an optional footer line.
 */
export function ChartCard({
  title,
  description,
  action,
  footer,
  children,
  className,
}: {
  title: string
  description?: React.ReactNode
  /** In the header's corner: a period or metric pill. */
  action?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card data-slot="chart-card" className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className="min-w-0">{children}</CardContent>
      {footer ? (
        <CardFooter className="text-sm text-muted-foreground">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  )
}

/** A chart's key as a list: a colour mark, the name, the figure, and a share. */
export function ChartKey({
  items,
  className,
}: {
  items: readonly {
    key: string
    label: string
    color: string
    value: React.ReactNode
    share?: string
  }[]
  className?: string
}) {
  return (
    <dl
      data-slot="chart-key"
      className={cn("flex min-w-0 flex-col gap-3", className)}
    >
      {items.map((item) => (
        <div
          key={item.key}
          className="flex items-center justify-between gap-3 text-sm"
        >
          <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-sm"
              style={{ backgroundColor: item.color }}
            />
            <span className="truncate">{item.label}</span>
          </dt>
          <dd className="flex shrink-0 items-baseline gap-2 font-medium tabular-nums">
            {item.value}
            {item.share ? (
              <span className="text-xs font-normal text-muted-foreground">
                {item.share}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
