import { CutText } from "@/components/kit/cut-text"
import { RowLink } from "@/components/kit/row-link"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/** A labelled figure. Use in a row of 2–5, inside a Card or a bordered grid. */
export function Stat({
  label,
  value,
  hint,
  href: rawHref,
  hrefLabel,
  className,
}: {
  label: string
  value: React.ReactNode
  /** One short line under the value: a delta, a unit, a comparison. */
  hint?: React.ReactNode
  /** Opens the filtered list behind the number: the whole cell is the link
   *  (hover fill, pointer, inset focus ring; no chevron, docs/DESIGN_GUIDELINES.md › Rows
   *  that open). Same-origin paths only (`safeHref`); anything else
   *  renders the stat without a link. */
  href?: string
  /** The link's accessible name, e.g. "Open today's critical runs". */
  hrefLabel?: string
  className?: string
}) {
  // Data-supplied: an off-site or malformed href renders as a plain stat.
  const href = safeHref(rawHref)
  return (
    <div
      data-badge-size="regular"
      className={cn(
        // gap-1: the one label → value gap (docs/DESIGN_GUIDELINES.md §7 Data display). min-w-0: a
        // long value never widens its column past the strip's share.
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
        className="h-4 min-w-0 text-xs leading-4 text-muted-foreground"
      >
        {label}
      </CutText>
      {/* A value too wide for its cell (a date in a five-stat row) wraps at its spaces,
          even a <Time>, instead of running into the cell's padding and edge. */}
      <span className="min-w-0 text-2xl leading-tight font-semibold tracking-tight text-balance tabular-nums [&_time]:whitespace-normal">
        {value}
      </span>
      {hint ? (
        <span className="text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </div>
  )
}

/**
 * A strip of stats separated by hairlines rather than chopped into cards.
 * Children are <Stat>s; adapts to its own container (`@container/stats`):
 * two columns below 540px, one horizontal row from 540px up.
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
        className="surface-divided grid-cols-2 *:bg-card *:p-4 [&>*:last-child:nth-child(odd)]:col-span-2 @[540px]/stats:auto-cols-fr @[540px]/stats:grid-flow-col @[540px]/stats:grid-cols-none @[540px]/stats:[&>*:last-child:nth-child(odd)]:col-span-1"
      >
        {children}
      </div>
    </div>
  )
}
