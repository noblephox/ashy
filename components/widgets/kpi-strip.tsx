import {
  countDividedCells,
  Stat,
  type FigureTone,
} from "@/components/kit/stat"
import { Delta } from "@/components/widgets/delta"
import type { KpiDelta } from "@/components/widgets/kpi-card"
import { cn } from "@/lib/utils"

/**
 * Figures joined in one surface with hairlines between them, for three to six
 * that belong together: a detail page's `Facts` strip, whose cells can also
 * show a change and say what it is against. Set like `Facts`:
 * a 12px label, then the 14px figure with its note beside it. For figures
 * that lead a page use `KpiCard`s. Two per row below 480px, two (for 2 or 4
 * items) or three from 480px, and one row for up to 6 items or a 4-column grid
 * for 7+ from 768px up.
 */
export function KpiStrip({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const count = countDividedCells(children)
  const singleRow = count <= 6
  const midCols = count === 2 || count === 4 ? 2 : 3
  return (
    <div
      data-slot="kpi-strip"
      className={cn("@container/strip min-w-0", className)}
    >
      <div
        className={cn(
          "surface-divided grid-cols-2 *:px-(--strip-px) *:py-(--strip-py)",
          count % 2 === 1 && "[&>*:last-child]:col-span-2",
          midCols === 2
            ? "@[480px]/strip:grid-cols-2"
            : cn(
                "@[480px]/strip:grid-cols-3",
                count % 3 === 0 && "@[480px]/strip:[&>*:last-child]:col-span-1",
                count % 3 === 1 && "@[480px]/strip:[&>*:last-child]:col-span-3",
                count % 3 === 2 && "@[480px]/strip:[&>*:last-child]:col-span-2"
              ),
          singleRow
            ? "@[48rem]/strip:auto-cols-fr @[48rem]/strip:grid-flow-col @[48rem]/strip:grid-cols-none @[48rem]/strip:[&>*:last-child]:col-span-1"
            : cn(
                "@[48rem]/strip:grid-cols-4",
                count % 4 === 0 && "@[48rem]/strip:[&>*:last-child]:col-span-1",
                count % 4 === 1 && "@[48rem]/strip:[&>*:last-child]:col-span-4",
                count % 4 === 2 && "@[48rem]/strip:[&>*:last-child]:col-span-3",
                count % 4 === 3 && "@[48rem]/strip:[&>*:last-child]:col-span-2"
              )
        )}
      >
        {/* In two columns an odd last cell takes the whole row: no empty cell. */}
        {children}
      </div>
    </div>
  )
}

export function KpiStripItem({
  label,
  value,
  tone,
  delta,
  from,
  period,
  className,
}: {
  label: string
  value: React.ReactNode
  /** Semantic color tone so colored strings keep primitive CutText + tabular-nums. */
  tone?: FigureTone
  delta?: KpiDelta
  /** The previous figure: "from 207.3k". */
  from?: React.ReactNode
  /** A second fact: what the change is against, "2 muted". */
  period?: React.ReactNode
  className?: string
}) {
  return (
    <Stat
      data-slot="kpi-strip-item"
      label={label}
      value={value}
      tone={tone}
      change={
        delta ? <Delta {...delta} look="text" className="text-xs" /> : null
      }
      hint={
        from ? (
          <>
            from {from}
            {period ? <> · {period}</> : null}
          </>
        ) : (
          period
        )
      }
      className={className}
    />
  )
}
