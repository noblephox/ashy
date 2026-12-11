"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  BellDotIcon,
  BellIcon,
  CheckCheckIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleAlertIcon,
  InfoIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react"

import { FadeScroll } from "@/components/kit/capped-list"
import { RowLink } from "@/components/kit/row-link"
import type { Tone } from "@/components/kit/status-badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { ago, fullStamp } from "@/lib/format"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

export type Notification = {
  id: string | number
  /** One line, clamped to three. */
  title: string
  /** A detail line under the title, muted, clamped to two. */
  body?: string
  read: boolean
  /** ISO time, leading the detail line; shown as "4m ago" when the bell has `now`, else a UTC stamp. */
  at?: string
  tone?: Tone
  icon?: LucideIcon
  /** Where the change is: the whole row opens it. Same-origin paths only
   *  (`safeHref`); any other href leaves the row unlinked. */
  href?: string
  /** The verb in the link's name, "Open item: <title>"; default "Open". */
  hrefLabel?: string
}

const TONE_CHIP: Record<Exclude<Tone, "neutral">, string> = {
  danger: "bg-danger-bg text-danger-fg",
  warn: "bg-warn-bg text-warn-fg",
  ok: "bg-ok-bg text-ok-fg",
  info: "bg-info-bg text-info-fg",
}

const TONE_ICON: Record<Exclude<Tone, "neutral">, LucideIcon> = {
  danger: CircleAlertIcon,
  warn: TriangleAlertIcon,
  ok: CheckCircle2Icon,
  info: InfoIcon,
}

/**
 * The header bell: an unread dot on the icon, and a popover with the latest
 * notifications, unread first. A row with an `href` opens it as a whole
 * (RowLink). Read / unread is explicit (each row's tick, "Mark all read");
 * opening a row only navigates. Props-driven: the
 * panel fetches `items` (e.g. on `onOpenChange(true)`) and owns read state.
 */
export function NotificationsBell({
  items,
  unread,
  error,
  onRetry,
  onMarkRead,
  markUnread = true,
  onMarkAllRead,
  onOpenChange,
  allHref,
  allLabel = "All notifications",
  label = "Notifications",
  empty = "Nothing yet.",
  now,
}: {
  /** null while the first load runs. */
  items: readonly Notification[] | null
  unread: number
  error?: string | null
  onRetry?: () => void
  onMarkRead?: (item: Notification, read: boolean) => void
  /**
   * Offer "Mark unread" on read rows (default). False when the backend can
   * only mark read: read rows then show no button.
   */
  markUnread?: boolean
  onMarkAllRead?: () => void
  onOpenChange?: (open: boolean) => void
  /** The full list's page. */
  allHref?: string
  allLabel?: string
  /** The bell's noun ("Updates", "Alerts"). */
  label?: string
  empty?: React.ReactNode
  /** The wall clock (useLive / a poll's time) for relative times; never Date.now() in render. */
  now?: string | number | null
}) {
  const [open, setOpen] = useState(false)
  const change = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  // Unread first, then the caller's order (newest first) inside each.
  const sorted = items
    ? items.toSorted((a, b) => Number(a.read) - Number(b.read))
    : null
  const safeAllHref = safeHref(allHref)

  return (
    <Popover open={open} onOpenChange={change}>
      <Tooltip disabled={open}>
      <TooltipTrigger
        render={
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label={
                  unread
                    ? `${label}: ${unread} unread`
                    : `${label}: nothing unread`
                }
              />
            }
          />
        }
      >
        <BellIcon aria-hidden />
        {/* The unread dot (the accent), inside the button's edge; the count
            is in the label and the panel. */}
        {unread ? (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-background"
          />
        ) : null}
      </TooltipTrigger>
      {!open ? <TooltipContent side="bottom">{label}</TooltipContent> : null}
      </Tooltip>
      <PopoverContent
        align="end"
        collisionPadding={16}
        className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <p className="text-sm font-medium">
            {label}
            <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
              {unread
                ? `${unread} unread`
                : sorted && sorted.length === 0
                  ? "No notifications"
                  : sorted === null
                    ? ""
                    : "all read"}
            </span>
          </p>
          {onMarkAllRead ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onMarkAllRead}
              disabled={!unread}
            >
              <CheckCheckIcon data-icon="inline-start" aria-hidden />
              Mark all read
            </Button>
          ) : null}
        </div>
        {/* Bounded, focusable, named; fades the edge where more is hidden. */}
        <FadeScroll
          contain
          label={`Latest ${label.toLowerCase()}`}
          className={cn(
            "max-h-[min(26rem,60dvh)] min-w-0 rounded-none",
            sorted === null && "min-h-48"
          )}
        >
          {sorted === null ? (
            <div
              className="grid gap-2 p-3"
              role="status"
              aria-busy="true"
              aria-label={`Loading ${label.toLowerCase()}...`}
            >
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : error && !sorted.length ? (
            <div role="alert" className="grid justify-items-start gap-2 p-3">
              <p className="flex items-start gap-2 text-sm text-danger-fg">
                <CircleAlertIcon
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                {error}
              </p>
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCwIcon data-icon="inline-start" aria-hidden />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : !sorted.length ? (
            <div className="px-3 py-6 text-sm text-muted-foreground">
              {empty}
            </div>
          ) : (
            <ul
              className="divide-y"
              onClick={(event) => {
                // Following a row closes the panel; a new tab leaves it.
                if (event.metaKey || event.ctrlKey || event.shiftKey) return
                const target = event.target as HTMLElement
                if (target.closest("[data-row-link]")) change(false)
              }}
            >
              {sorted.map((item) => {
                const isUnread = !item.read
                const tone =
                  item.tone && item.tone !== "neutral" ? item.tone : null
                const Icon = item.icon ?? (tone ? TONE_ICON[tone] : BellIcon)
                const href = safeHref(item.href)
                const time = item.at ? (
                  <time
                    dateTime={item.at}
                    title={fullStamp(item.at)}
                    className="tabular-nums"
                  >
                    {now ? ago(item.at, now) : fullStamp(item.at, "minute")}
                  </time>
                ) : null
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "flex items-start gap-2.5 px-3 py-2.5",
                      href && "row-host"
                    )}
                  >
                    {href ? (
                      <RowLink
                        href={href}
                        label={`${item.hrefLabel ?? "Open"}: ${item.title}`}
                      />
                    ) : null}
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-md",
                        isUnread
                          ? tone
                            ? TONE_CHIP[tone]
                            : "bg-primary/15 text-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <div className="grid min-w-0 flex-1 justify-items-start gap-1">
                      <p
                        onPointerEnter={(e) => {
                          const el = e.currentTarget
                          el.title =
                            el.scrollHeight > el.clientHeight + 2
                              ? item.title
                              : ""
                        }}
                        className={cn(
                          "line-clamp-3 text-sm leading-snug [overflow-wrap:anywhere]",
                          isUnread && "font-medium"
                        )}
                      >
                        {isUnread ? (
                          <span className="sr-only">Unread: </span>
                        ) : null}
                        {item.title}
                      </p>
                      {time || item.body ? (
                        <p className="line-clamp-2 text-xs [overflow-wrap:anywhere] text-muted-foreground">
                          {time}
                          {time && item.body ? " · " : null}
                          {item.body}
                        </p>
                      ) : null}
                    </div>
                    {onMarkRead && (isUnread || markUnread) ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              // Level with the title's first line.
                              className="-my-0.5 shrink-0 text-muted-foreground"
                              data-mark-read={isUnread ? "" : undefined}
                              onClick={(event) => {
                                // A read row loses its button when unread can't
                                // be set back: hand focus to the next unread
                                // row's button, else the scrolling list.
                                if (isUnread && !markUnread) {
                                  const list = event.currentTarget.closest("ul")
                                  const others = Array.from(
                                    list?.querySelectorAll<HTMLElement>(
                                      "[data-mark-read]"
                                    ) ?? []
                                  ).filter((el) => el !== event.currentTarget)
                                  const next =
                                    others[0] ??
                                    list?.parentElement?.closest<HTMLElement>(
                                      "[tabindex]"
                                    )
                                  next?.focus()
                                }
                                onMarkRead(item, isUnread)
                              }}
                              aria-label={isUnread ? "Mark read" : "Mark unread"}
                            />
                          }
                        >
                          {isUnread ? (
                            <CheckIcon aria-hidden />
                          ) : (
                            <BellDotIcon aria-hidden />
                          )}
                        </TooltipTrigger>
                        <TooltipContent>
                          {isUnread ? "Mark read" : "Mark unread"}
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </FadeScroll>
        {safeAllHref ? (
          <div className="border-t px-3 py-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center"
              nativeButton={false}
              render={
                <Link href={safeAllHref} onClick={() => change(false)} />
              }
            >
              {allLabel}
              <ArrowRightIcon data-icon="inline-end" aria-hidden />
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
