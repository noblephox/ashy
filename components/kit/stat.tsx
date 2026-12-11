import { CutText } from "@/components/kit/cut-text"
import { DEFINITION_LABEL, DEFINITION_VALUE } from "@/components/kit/definition"
import { RowLink } from "@/components/kit/row-link"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/**
 * How a headline figure is set, wherever one leads: a KpiCard, a live figure,
 * a timer. The figures of a strip are 14px (`FigureLine`).
 */
export const FIGURE = "text-2xl font-medium tracking-tight tabular-nums"

/** Starts with a digit, after a sign or a currency: "270 ms", "$1,240", "01:00". */
const NUMERIC = /^[^\p{L}\d]*\d/u

export type FigureTone = "default" | "ok" | "warn" | "danger" | "muted"

const FIGURE_TONE: Record<FigureTone, string> = {
  default: "",
  ok: "text-ok-fg",
  warn: "text-warn-fg",
  danger: "text-danger-fg",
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
      className="flex min-w-0 flex-wrap items-baseline gap-x-2"
    >
      {/* Text truncates (its full text is a tooltip while it is cut); chips
          and other nodes wrap, so their focus rings are never clipped. */}
      {typeof value === "string" || typeof value === "number" ? (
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
            "flex max-w-full flex-wrap items-center gap-1 font-medium",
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

/** A labelled figure in two lines: the 12px label, then the figure with its
 *  note beside it. Use in a row of 2–5, inside a Card or a StatGrid. */
export function Stat({
  label,
  value,
  tone,
  hint,
  change,
  href: rawHref,
  hrefLabel,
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
  /** Opens the filtered list behind the number: the whole cell is the link
   *  (hover fill, pointer, inset focus ring; no chevron, docs/DESIGN_GUIDELINES.md › Rows
   *  that open). Same-origin paths only (`safeHref`); anything else
   *  renders the stat without a link. */
  href?: string
  /** The link's accessible name, e.g. "Open today's critical runs". */
  hrefLabel?: string
  className?: string
  "data-slot"?: string
}) {
  // Data-supplied: an off-site or malformed href renders as a plain stat.
  const href = safeHref(rawHref)
  return (
    <div
      {...props}
      data-badge-size="regular"
      className={cn(
        // gap-1: the same rhythm as the Facts strip. min-w-0: a long value
        // never widens its column past the strip's share.
        "grid min-w-0 content-start gap-1",
        // Opaque fill (the strip's hairlines show through a translucent one).
        href &&
          "relative cursor-pointer transition-colors hover:bg-table-tint has-[[data-row-link]:focus-visible]:bg-table-tint",
        className
      )}
    >
      {href ? (
        <RowLink href={href} label={hrefLabel ?? `Open ${label}`} />
      ) : null}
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

/**
 * A strip of stats separated by hairlines rather than chopped into cards.
 * Children are <Stat>s; adapts to its own container (`@container/stats`):
 * two columns below 768px, one horizontal row from 768px up.
 */
export function StatGrid({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="stat-grid"
      className={cn("@container/stats min-w-0", className)}
    >
      <div
        data-slot="stat-grid-list"
        className="surface-divided grid-cols-2 *:bg-card *:px-4 *:py-3 [&>*:last-child:nth-child(odd)]:col-span-2 @[48rem]/stats:auto-cols-fr @[48rem]/stats:grid-flow-col @[48rem]/stats:grid-cols-none @[48rem]/stats:[&>*:last-child:nth-child(odd)]:col-span-1"
      >
        {children}
      </div>
    </div>
  )
}
