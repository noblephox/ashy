import type { LucideIcon } from "lucide-react"
import { ChevronRightIcon } from "lucide-react"

import { RowLink } from "@/components/kit/row-link"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/**
 * A short list of things coming up or waiting: an icon tile, a title, a
 * line under it, and a figure or a chevron at the end. With `href` the
 * whole row opens that page. Three to six rows.
 */
export function ItemList({
  label,
  items,
  className,
}: {
  /** Names the list for assistive tech. */
  label: string
  items: readonly {
    key: string
    icon: LucideIcon
    title: string
    detail?: React.ReactNode
    /** At the row's end: an amount, a count. */
    value?: React.ReactNode
    /** Same-origin path; the whole row becomes the link. */
    href?: string
  }[]
  className?: string
}) {
  return (
    <ul
      aria-label={label}
      data-slot="item-list"
      className={cn("flex flex-col gap-2", className)}
    >
      {items.map((item) => {
        const href = safeHref(item.href)
        return (
          <li
            key={item.key}
            className={cn(
              "relative flex items-center gap-3 rounded-lg border px-3 py-2",
              href &&
                "cursor-pointer transition-colors hover:bg-table-tint has-[[data-row-link]:focus-visible]:bg-table-tint"
            )}
          >
            {href ? <RowLink href={href} label={`Open ${item.title}`} /> : null}
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-md border bg-background text-muted-foreground"
            >
              <item.icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{item.title}</div>
              {item.detail ? (
                <div className="truncate text-xs text-muted-foreground">
                  {item.detail}
                </div>
              ) : null}
            </div>
            {item.value ? (
              <div className="shrink-0 text-sm font-medium tabular-nums">
                {item.value}
              </div>
            ) : null}
            {href ? (
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
