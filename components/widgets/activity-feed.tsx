import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const TONE = {
  neutral: "border-border bg-pill bg-clip-border text-label-fg",
  ok: "border-ok-edge bg-ok-bg bg-clip-border text-ok-fg",
  warn: "border-warn-edge bg-warn-bg bg-clip-border text-warn-fg",
  danger: "border-danger-edge bg-danger-bg bg-clip-border text-danger-fg",
  info: "border-info-edge bg-info-bg bg-clip-border text-info-fg",
} as const

/**
 * What happened, newest first: an icon on a line, the event, a 12px line of
 * detail, and when. Five to eight entries in a card; the full history is a
 * list page.
 */
export function ActivityFeed({
  label,
  items,
  empty,
  className,
}: {
  /** Names the list for assistive tech. */
  label: string
  items: readonly {
    key: string
    icon: LucideIcon
    title: React.ReactNode
    detail?: React.ReactNode
    /** Already formatted (a `<Time>` or "2h ago"). */
    when?: React.ReactNode
    tone?: keyof typeof TONE
  }[]
  /** Shown when there are no items. */
  empty?: React.ReactNode
  className?: string
}) {
  if (items.length === 0) return empty ? <>{empty}</> : null
  return (
    <ol
      aria-label={label}
      data-slot="activity-feed"
      className={cn("flex flex-col", className)}
    >
      {items.map((item, index) => (
        <li key={item.key} className="relative flex gap-3 pb-4 last:pb-0">
          {/* The line down to the next entry. */}
          {index < items.length - 1 ? (
            <span
              aria-hidden
              className="absolute top-7 bottom-0 left-3.5 w-px -translate-x-1/2 bg-border"
            />
          ) : null}
          <span
            data-slot="activity-badge"
            aria-hidden
            className={cn(
              "relative grid size-7 shrink-0 place-items-center rounded-full border",
              TONE[item.tone ?? "neutral"]
            )}
          >
            <item.icon className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0 text-sm font-medium break-words [overflow-wrap:anywhere]">
                {item.title}
              </div>
              {item.when ? (
                <div className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {item.when}
                </div>
              ) : null}
            </div>
            {item.detail ? (
              <div className="min-w-0 text-xs break-words text-muted-foreground [overflow-wrap:anywhere]">
                {item.detail}
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  )
}
