import { chartColor } from "@/components/widgets/chart-card"
import { cn } from "@/lib/utils"

/**
 * One line cut into shares: how a total splits, at a glance, with the names
 * under it. Lighter than a donut; use it above a ranked list.
 * `summary` is read in place of the picture.
 */
export function ShareBar({
  parts,
  summary,
  className,
}: {
  parts: readonly {
    key: string
    label: string
    share: number
    color?: string
  }[]
  summary: string
  className?: string
}) {
  const total = parts.reduce((sum, part) => sum + part.share, 0) || 1
  return (
    <div data-slot="share-bar" className={cn("flex flex-col gap-2", className)}>
      <div role="img" aria-label={summary} className="flex h-2 gap-1">
        {parts.map((part, index) => (
          <div
            key={part.key}
            aria-hidden
            className="min-w-1 rounded-full"
            style={{
              backgroundColor: part.color ?? chartColor(index),
              width: `${(part.share / total) * 100}%`,
            }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((part, index) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: part.color ?? chartColor(index) }}
            />
            <span className="text-xs text-muted-foreground">{part.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
