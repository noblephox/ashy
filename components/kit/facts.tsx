import { CutText } from "@/components/kit/cut-text"
import { DEFINITION, DEFINITION_LABEL } from "@/components/kit/definition"
import { FigureLine } from "@/components/kit/stat"
import { cn } from "@/lib/utils"

export type Fact = {
  label: string
  value: React.ReactNode
  /** A few muted words beside the value (under it where there is no room). */
  hint?: React.ReactNode
}

/**
 * The facts strip of a detail page (fired · started · ended · runtime ·
 * items): hairline-divided cells, `surface-divided`. Adapts to its own
 * container (`@container/facts`): 2 columns below 480px, 2 or 3 from 480px,
 * and a single row from 768px — so a half-width card never crushes cells.
 *
 *   <Facts items={[{ label: "Fired", value: <Time iso={run.fired_at} /> }, ...]} />
 */
export function Facts({
  items,
  className,
}: {
  items: Fact[]
  className?: string
}) {
  const n = items.length
  // Never an empty slot (it would show the hairline colour as a slab): four
  // facts go 2 × 2 at medium container widths, and the last cell spans
  // whatever its row has left, resetting cleanly once the strip is one row.
  const midCols = n === 4 ? 2 : 3
  const lastSpan = cn(
    n % 2 === 1 && "col-span-2",
    midCols === 3 && n % 3 === 0 && "@[480px]/facts:col-span-1",
    midCols === 3 && n % 3 === 1 && "@[480px]/facts:col-span-3",
    midCols === 3 && n % 3 === 2 && "@[480px]/facts:col-span-2",
    "@[768px]/facts:col-span-1"
  )
  return (
    <div data-slot="facts" className={cn("@container/facts min-w-0", className)}>
      <dl
        data-slot="facts-list"
        data-badge-size="regular"
        className={cn(
          "surface-divided grid-cols-2 @[768px]/facts:auto-cols-fr @[768px]/facts:grid-flow-col @[768px]/facts:grid-cols-none",
          midCols === 2
            ? "@[480px]/facts:grid-cols-2"
            : "@[480px]/facts:grid-cols-3",
          "*:bg-card *:px-4 *:py-3"
        )}
      >
        {items.map((fact, index) => (
          <div
            key={fact.label}
            className={cn(
              DEFINITION,
              "self-stretch",
              index === n - 1 && lastSpan
            )}
          >
            {/* One line, matching Stat, so sibling values always align on the same y. */}
            <CutText
              as="dt"
              text={fact.label}
              className={cn(DEFINITION_LABEL, "h-4 min-w-0 leading-4")}
            >
              {fact.label}
            </CutText>
            <FigureLine as="dd" value={fact.value} note={fact.hint} />
          </div>
        ))}
      </dl>
    </div>
  )
}
