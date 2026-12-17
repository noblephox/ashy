import { Children, Fragment, isValidElement } from "react"

import { CutText } from "@/components/kit/cut-text"
import { DEFINITION_LABEL, DEFINITION_VALUE } from "@/components/kit/definition"
import { compact, isCompacted, num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * A count as a reader sees it (`compact`): full digits below 1,000,000,
 * "1.2M" / "4.5B" from there, with the exact number on hover (`title`) and
 * as the accessible text. `prefix`/`suffix` ride along ("/min", "$").
 * Strips, KPIs and Facts take a plain `number` value and do this for you;
 * use it directly in table cells and running text.
 *
 *   <BigNumber value={row.throughput} suffix="/min" />
 */
export function BigNumber({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number | null | undefined
  prefix?: string
  suffix?: string
  className?: string
}) {
  const shown = `${prefix}${compact(value)}${suffix}`
  if (!isCompacted(value))
    return <span className={cn("tabular-nums", className)}>{shown}</span>
  const exact = `${prefix}${num(value)}${suffix}`
  return (
    <span
      data-slot="big-number"
      title={exact}
      className={cn("tabular-nums", className)}
    >
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{exact}</span>
    </span>
  )
}

/**
 * How a headline figure is set, wherever one leads: a KpiCard, a live figure,
 * a timer. The figures of a strip are 14px (`FigureLine`).
 */
export const FIGURE = "text-2xl font-medium tracking-tight tabular-nums"

/** Starts with a digit, after a sign or a currency: "270 ms", "$1,240", "01:00". */
const NUMERIC = /^[^\p{L}\d]*\d/u

export type FigureTone = "default" | "ok" | "warn" | "info" | "danger" | "muted"

const FIGURE_TONE: Record<FigureTone, string> = {
  default: "",
  ok: "text-ok-label",
  warn: "text-warn-label",
  info: "text-info-label",
  danger: "text-danger-label",
  muted: "text-muted-foreground",
}

/**
 * The figure line of a strip's cell (Facts, Stat, KpiStripItem): the 14px
 * figure, then what is said about it at 12px on the same baseline. The note
 * drops under the figure only where the cell has no room for both. A value
 * that is a number or a time gets fixed-width digits; words don't (they widen
 * the dash in "AP-SOUTH" and "tier-3").
 */
export function FigureLine({
  as: Line = "div",
  value,
  tone = "default",
  change,
  note,
}: {
  as?: "div" | "dd"
  value: React.ReactNode
  /** Semantic color tone so colored strings keep primitive CutText + tabular-nums. */
  tone?: FigureTone
  /** Between the two: a Delta. */
  change?: React.ReactNode
  note?: React.ReactNode
}) {
  return (
    <Line
      data-slot="figure-line"
      className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5"
    >
      {/* Text truncates (its full text is a tooltip while it is cut); chips
          and other nodes wrap, so their focus rings are never clipped. A
          plain number is a count: compact from 1M, exact on hover. */}
      {typeof value === "number" ? (
        <span
          className={cn(
            DEFINITION_VALUE,
            "truncate font-medium",
            FIGURE_TONE[tone]
          )}
        >
          <BigNumber value={value} />
        </span>
      ) : typeof value === "string" ? (
        <CutText
          text={String(value)}
          className={cn(
            DEFINITION_VALUE,
            "font-medium",
            NUMERIC.test(String(value)) && "tabular-nums",
            FIGURE_TONE[tone]
          )}
        >
          {value}
        </CutText>
      ) : (
        <span
          className={cn(
            DEFINITION_VALUE,
            "flex max-w-full flex-wrap items-center gap-1 font-medium not-has-[a,button,[data-slot=overflow-wrap],[data-slot=entity-chip]]:overflow-hidden [&>:not([data-slot=overflow-wrap]):not([data-slot=entity-chip]):not([data-slot=status-text]):not(a):not(button)]:min-w-0 [&>:not([data-slot=overflow-wrap]):not([data-slot=entity-chip]):not([data-slot=status-text]):not(a):not(button)]:max-w-full [&>:not([data-slot=overflow-wrap]):not([data-slot=entity-chip]):not([data-slot=status-text]):not(a):not(button)]:truncate",
            !change && !note
              ? "w-full"
              : "has-[[data-slot=overflow-wrap]]:flex-1",
            FIGURE_TONE[tone]
          )}
        >
          {value}
        </span>
      )}
      {change}
      {note ? (
        <span
          data-slot="figure-note"
          className="min-w-0 text-xs text-muted-foreground"
        >
          {note}
        </span>
      ) : null}
    </Line>
  )
}

/** A labelled, read-only figure in two lines: the 12px label, then the figure
 *  with its note beside it. Use in a row of 2–6, inside a Card or a StatGrid. */
export function Stat({
  label,
  value,
  tone,
  hint,
  change,
  className,
  ...props
}: {
  label: string
  value: React.ReactNode
  tone?: FigureTone
  /** A few words beside the value: a unit, a comparison. */
  hint?: React.ReactNode
  /** Between the two: a Delta. */
  change?: React.ReactNode
  className?: string
  "data-slot"?: string
}) {
  return (
    <div
      {...props}
      data-badge-size="regular"
      className={cn(
        // gap-1: the same rhythm as the Facts strip. min-w-0: a long value
        // never widens its column past the strip's share.
        "grid min-w-0 content-start gap-1",
        className
      )}
    >
      {/* One line, so every value in a row starts at the same y. */}
      <CutText
        text={typeof label === "string" ? label : undefined}
        className={cn(DEFINITION_LABEL, "h-4 min-w-0")}
      >
        {label}
      </CutText>
      <FigureLine value={value} tone={tone} change={change} note={hint} />
    </div>
  )
}

/** Count rendered cells inside a `surface-divided` strip (flattening fragments, skipping empty nodes). */
export function countDividedCells(children: React.ReactNode): number {
  let count = 0
  Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === "boolean")
      return
    if (
      isValidElement<{ children?: React.ReactNode }>(child) &&
      child.type === Fragment
    ) {
      count += countDividedCells(child.props.children)
    } else {
      count += 1
    }
  })
  return count
}

/**
 * A strip of stats separated by hairlines rather than chopped into cards.
 * Children are <Stat>s; adapts to its own container (`@container/stats`):
 * two columns below 480px, two (for 2 or 4 items) or three from 480px, and
 * one horizontal row for up to 6 items or a 4-column grid for 7+ from 768px up.
 */
export function StatGrid({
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
      data-slot="stat-grid"
      className={cn("@container/stats min-w-0", className)}
    >
      <div
        data-slot="stat-grid-list"
        className={cn(
          "surface-divided grid-cols-2 *:px-(--strip-px) *:py-(--strip-py)",
          count % 2 === 1 && "[&>*:last-child]:col-span-2",
          midCols === 2
            ? "@[480px]/stats:grid-cols-2"
            : cn(
                "@[480px]/stats:grid-cols-3",
                count % 3 === 0 && "@[480px]/stats:[&>*:last-child]:col-span-1",
                count % 3 === 1 && "@[480px]/stats:[&>*:last-child]:col-span-3",
                count % 3 === 2 && "@[480px]/stats:[&>*:last-child]:col-span-2"
              ),
          singleRow
            ? "@[48rem]/stats:auto-cols-fr @[48rem]/stats:grid-flow-col @[48rem]/stats:grid-cols-none @[48rem]/stats:[&>*:last-child]:col-span-1"
            : cn(
                "@[48rem]/stats:grid-cols-4",
                count % 4 === 0 && "@[48rem]/stats:[&>*:last-child]:col-span-1",
                count % 4 === 1 && "@[48rem]/stats:[&>*:last-child]:col-span-4",
                count % 4 === 2 && "@[48rem]/stats:[&>*:last-child]:col-span-3",
                count % 4 === 3 && "@[48rem]/stats:[&>*:last-child]:col-span-2"
              )
        )}
      >
        {children}
      </div>
    </div>
  )
}
