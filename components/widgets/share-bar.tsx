import { chartColor, KEY_MARK } from "@/components/widgets/chart-card"
import { cn } from "@/lib/utils"

/**
 * One line cut into shares: how a total splits, at a glance, with the names
 * under it. Lighter than a donut; use it above a ranked list, or with
 * `names={false}` at the end of a row that says the figures itself. As thick
 * as a `Meter`. A part worth 0 is left out: "0 warning" is no news.
 * `summary` is read in place of the picture.
 */
export function ShareBar({
  parts,
  summary,
  names = true,
  className,
}: {
  parts: readonly {
    key: string
    label: string
    share: number
    color?: string
  }[]
  summary: string
  /** List the parts under the bar. */
  names?: boolean
  className?: string
}) {
  const total = parts.reduce((sum, part) => sum + part.share, 0) || 1
  return (
    <div data-slot="share-bar" className={cn("flex flex-col gap-2", className)}>
      <div
        role="img"
        aria-label={summary}
        className={cn(
          "flex h-1.5 gap-0.5",
          // Nothing to split: the empty track.
          parts.every((part) => !(part.share > 0)) && "rounded-full bg-muted"
        )}
      >
        {parts.map((part, index) =>
          part.share > 0 ? (
            <div
              key={part.key}
              aria-hidden
              className="min-w-1 rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                backgroundColor: part.color ?? chartColor(index),
                width: `${(part.share / total) * 100}%`,
              }}
            />
          ) : null
        )}
      </div>
      {names && parts.some((part) => part.share > 0) ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {parts.map((part, index) =>
            part.share > 0 ? (
              <li key={part.key} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={KEY_MARK}
                  style={{ backgroundColor: part.color ?? chartColor(index) }}
                />
                <span className="text-xs text-muted-foreground">
                  {part.label}
                </span>
              </li>
            ) : null
          )}
        </ul>
      ) : null}
    </div>
  )
}
