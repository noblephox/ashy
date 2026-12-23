import { CutText } from "@/components/kit/cut-text"
import {
  BigNumber,
  countDividedCells,
  FIGURE,
  FIGURE_BASE,
  FIGURE_TONE,
  type FigureTone,
} from "@/components/kit/stat"
import { Delta } from "@/components/widgets/delta"
import { Sparkline } from "@/components/widgets/sparkline"
import { Card, CardContent } from "@/components/ui/card"
import { isNumericValue } from "@/lib/format"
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
 * One headline figure as a quiet, read-only card: the label, the figure with
 * its trend as a grey line beside it, and one 12px line with the change and a
 * second fact. Without a trend, a card wide enough has the figure beside its
 * label. Content starts at the top, so the labels and figures of a row are level.
 * Use two to four in a `KpiCardGrid` at the top of a dashboard.
 */
export function KpiCard({
  label,
  value,
  tone = "default",
  delta,
  caption,
  trend,
  className,
}: {
  label: string
  /** The figure. A plain number is a count: compact from 1M ("143M"),
   *  exact on hover and for screen readers. */
  value: React.ReactNode
  /** Semantic tone for the headline figure (`"default"` neutral, or status tone). */
  tone?: FigureTone
  /** The change, coloured text before the caption. */
  delta?: KpiDelta
  /** A second fact under the figure ("4 failed · 8 degraded"), or what the
   *  change is against ("from 1,831 a day ago"). Nothing to add: leave it out. */
  caption?: React.ReactNode
  /** The figure over time, oldest first: draws a sparkline beside it. */
  trend?: readonly number[]
  className?: string
}) {
  const toneClass = FIGURE_TONE[tone]
  const hasTrend = Boolean(trend && trend.length >= 2)
  const hasSub = Boolean(delta || caption)
  const figureClass = cn(
    "text-(length:--kpi-figure) leading-7 font-semibold tracking-(--kpi-figure-ls)",
    toneClass
  )
  const figureNode =
    typeof value === "number" ? (
      <div className={cn(FIGURE, figureClass, "min-w-0 truncate")}>
        <BigNumber value={value} />
      </div>
    ) : typeof value === "string" ? (
      <CutText
        as="div"
        text={value}
        className={cn(
          FIGURE_BASE,
          isNumericValue(value) && "tabular-nums",
          figureClass
        )}
      >
        {value}
      </CutText>
    ) : (
      <div
        className={cn(
          FIGURE_BASE,
          figureClass,
          "min-w-0 not-has-[a,button,[data-slot=overflow-wrap],[data-slot=entity-chip]]:truncate"
        )}
      >
        {value}
      </div>
    )

  return (
    <Card
      data-widget="kpi-card"
      className={cn("@container/kpi min-w-0", className)}
    >
      <CardContent
        className={cn(
          "grid min-w-0 grid-cols-1 gap-2 @max-[11rem]/kpi:[--kpi-figure:1.5rem]",
          !hasTrend &&
            "@[15rem]/kpi:grid-cols-[auto_minmax(0,1fr)] @[15rem]/kpi:gap-x-3.5 @[15rem]/kpi:gap-y-0.75"
        )}
      >
        <CutText
          as="div"
          text={label}
          className={cn(
            "min-w-0 kicker",
            !hasTrend && "@[15rem]/kpi:col-start-2",
            // Beside its figure, level with the labels of cards that have a note.
            !hasTrend &&
              !hasSub &&
              "self-center group-has-[[data-slot=kpi-note]]/kpis:self-start"
          )}
        >
          {label}
        </CutText>
        {hasTrend ? (
          // A trend without room wraps under the figure, where it is clipped.
          <div className="flex h-7 min-w-0 flex-wrap items-center justify-between gap-x-2 overflow-y-clip @[12.5rem]/kpi:gap-x-3">
            {figureNode}
            <Sparkline
              data={trend!}
              height={24}
              className="w-auto max-w-28 min-w-6 flex-1"
            />
          </div>
        ) : (
          // Beside the label: centred on the label and the note's first line.
          <div
            className={cn(
              "grid min-h-7 min-w-0 content-center items-center border-(--divider) @[15rem]/kpi:col-start-1 @[15rem]/kpi:row-start-1 @[15rem]/kpi:auto-rows-[minmax(calc(1.1875rem+var(--card-note-lh)),auto)] @[15rem]/kpi:content-start @[15rem]/kpi:border-r @[15rem]/kpi:pr-3.5",
              hasSub && "@[15rem]/kpi:row-span-2"
            )}
          >
            {figureNode}
          </div>
        )}
        {hasSub ? (
          <p
            data-slot="kpi-note"
            className={cn(
              "min-w-0 text-xs leading-(--card-note-lh) text-pretty text-muted-foreground tabular-nums",
              !hasTrend && "@[15rem]/kpi:col-start-2"
            )}
          >
            {delta ? <Delta {...delta} look="text" /> : null}
            {delta && caption ? " " : null}
            {caption}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

/** KPI cards side by side: adapts desktop columns to card count (1, 2, 3, or 4)
 *  with two per row on narrow viewports. One block, like any CardGrid: 12px apart. */
export function KpiCardGrid({
  children,
  empty,
  className,
}: {
  children: React.ReactNode
  /** Shown when there are no cards to render. */
  empty?: React.ReactNode
  className?: string
}) {
  const count = countDividedCells(children)
  if (count === 0) return empty ?? null
  return (
    <div
      data-slot="kpi-card-grid"
      className={cn("group/kpis @container/kpis", className)}
    >
      <div
        className={cn(
          "grid gap-(--card-gap)",
          // One row, a card with a trend in it: without their container name the
          // others keep the figure under the label too.
          "@min-[56rem]/kpis:has-[[data-slot=sparkline]]:*:[container-name:none]",
          count === 1
            ? "grid-cols-1"
            : count === 2
              ? "grid-cols-2"
              : count === 3
                ? "grid-cols-2 @min-[56rem]/kpis:grid-cols-3"
                : "grid-cols-2 @min-[56rem]/kpis:grid-cols-4"
        )}
      >
        {children}
      </div>
    </div>
  )
}
