"use client"

import { Children, isValidElement, useRef, useState } from "react"
import { MoreHorizontalIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { cn } from "@/lib/utils"

/** Room around the row for its controls' 3px focus rings (the row clips). */
const RING_ROOM = 4

export type OverflowState = {
  /** How many items are in the popover. */
  hidden: number
  /** How many of those are `isActive` items (FilterBar: set filters). */
  activeHidden: number
}

/**
 * Single-row, overflow-safe horizontal container for filter controls and action
 * button bars.
 *
 * Measures item widths with `ResizeObserver` and collapses items into a
 * `More (+N)` popover before the row can wrap onto a second line — preventing
 * abrupt 44px+ vertical content shifts when viewport width tightens or during
 * sidebar expand/collapse transitions. Every control in the row shares uniform
 * `h-8` height. Controls placed inside should be controlled so their values
 * persist seamlessly when moving between the inline row and the overflow popover.
 *
 * - The row is one line at every width. Items collapse from the end, in
 *   order, whatever their state: an item never trades places with another
 *   because its value changed. The trigger is marked `data-active` while an
 *   `isActive` item (FilterBar: a set filter) is in the popover.
 * - Nothing in the row changes size or place as it fills or empties: with
 *   `firstWidth` the first item (a search box) holds exactly that width, so
 *   every item sits where it will sit before the row is first measured too
 *   (no reflow when the page hydrates). It only shrinks, towards
 *   `minFirstWidth`, in a container too narrow for it and the trigger.
 * - While the popover is open nothing moves: a control picked inside it stays
 *   there until the popover closes.
 * - `trailing` never costs an item its place: it shows in the room left
 *   after the items, and moves to the foot of the popover when there is none.
 */
export function OverflowRow({
  children,
  trailing,
  afterFirst,
  align = "center",
  gap = 12,
  moreLabel = "More",
  more,
  moreClassName,
  moreReserve: moreReserveProp,
  activeCount = 0,
  minFirstWidth = 180,
  firstWidth,
  shrinkFirst = false,
  isActive,
  className,
  popoverClassName,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  children?: React.ReactNode
  /** Trailing control (e.g. Reset): at the end while there is spare room,
   *  else at the foot of the popover. */
  trailing?: React.ReactNode
  /** Rendered right after the first item and never measured (FilterBar's
   *  phone "Filters" button, hidden from `md` up). */
  afterFirst?: React.ReactNode
  /** `"end"` aligns labeled fields along their h-8 control baseline. */
  align?: "center" | "end"
  /** Gap in pixels between items (default 12 = `gap-3`). */
  gap?: number
  /** Label prefix for the overflow trigger (default `"More"` → `"More (+N)"`). */
  moreLabel?: string
  /** The overflow trigger's content, in place of `More (+N)`. */
  more?: React.ReactNode | ((state: OverflowState) => React.ReactNode)
  moreClassName?: string
  /** Width in px kept free for the overflow trigger before it is measured. */
  moreReserve?: number
  /** Optional count of active filters/controls inside the row (highlights More when > 0). */
  activeCount?: number
  /** Minimum width in px for the first item when `shrinkFirst` is enabled. */
  minFirstWidth?: number
  /** With `shrinkFirst`: the fixed width in px of the first item. Without it
   *  the first item fills the spare room (up to 20rem) and gives it back
   *  before anything collapses, so it changes width as the row does. */
  firstWidth?: number
  /** The first item (e.g. SearchInput) always stays and may shrink to `minFirstWidth`. */
  shrinkFirst?: boolean
  /** Items that count as active: the trigger is marked while one is hidden. */
  isActive?: (child: React.ReactNode, index: number) => boolean
  popoverClassName?: string
}) {
  const items = Children.toArray(children)
  const itemCount = items.length
  const hasTrailing = Boolean(trailing)
  const activeKey = items
    .map((child, index) => (isActive?.(child, index) ? "1" : "0"))
    .join("")
  const hostRef = useRef<HTMLDivElement>(null)
  const trailingRef = useRef<HTMLDivElement>(null)
  const moreTriggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const measuredWidths = useRef<number[]>([])
  const trailingWidth = useRef(0)
  // The collapsed indexes, as "3,4": a string compares cheaply.
  const [hidden, setHidden] = useState("")
  // "t": no room for `trailing`; "s": the first item must shrink to leave
  // room for the trigger; "w": even then they don't fit (wrap rather than
  // clip a control).
  const [tight, setTight] = useState("")
  const [prevCount, setPrevCount] = useState(itemCount)
  const [open, setOpen] = useState(false)

  // Reset when item count changes so newly added items get measured.
  if (prevCount !== itemCount) {
    setPrevCount(itemCount)
    if (hidden !== "") setHidden("")
  }

  useIsomorphicLayoutEffect(() => {
    const recompute = () => {
      const host = hostRef.current
      if (!host || open) return
      // Hidden containers (e.g. display:none) report 0 width; don't collapse.
      if (host.clientWidth <= 0) return
      const avail = host.clientWidth - RING_ROOM * 2

      if (measuredWidths.current.length > itemCount) {
        measuredWidths.current.length = itemCount
      }
      for (let i = 0; i < itemCount; i++) {
        const node = itemRefs.current[i]
        if (!node) continue
        const w = Math.ceil(node.getBoundingClientRect().width)
        if (w > 0) measuredWidths.current[i] = w
      }
      const widthOf = (i: number) => measuredWidths.current[i] ?? 140

      const liveTrailingW = trailingRef.current
        ? Math.ceil(trailingRef.current.getBoundingClientRect().width)
        : 0
      // Hidden (display: none) it measures 0: keep the last real width.
      if (liveTrailingW > 0) trailingWidth.current = liveTrailingW
      const trailingW = trailingRef.current ? trailingWidth.current : 0
      const measuredMoreW = moreTriggerRef.current
        ? Math.ceil(moreTriggerRef.current.getBoundingClientRect().width)
        : 0
      const moreReserve = Math.max(
        measuredMoreW,
        moreReserveProp ?? Math.max(104, moreLabel.length * 8 + 72)
      )

      // The first item always stays, at the width it holds.
      const first = shrinkFirst && itemCount > 0
      const firstHeld = first ? (firstWidth ?? minFirstWidth) : 0
      const order: number[] = []
      for (let i = first ? 1 : 0; i < itemCount; i++) order.push(i)
      const more = order.length ? (first ? gap : 0) + moreReserve : 0
      const floor = (first ? minFirstWidth : 0) + more

      let used = firstHeld
      let shown = first ? 1 : 0
      const collapsed: number[] = []
      let full = false
      order.forEach((i, at) => {
        const nextUsed = used + (shown > 0 ? gap : 0) + widthOf(i)
        const needMore = at < order.length - 1 ? gap + moreReserve : 0
        if (full || nextUsed + needMore > avail) {
          full = true
          collapsed.push(i)
        } else {
          used = nextUsed
          shown++
        }
      })
      const next = collapsed.join(",")
      // `trailing` takes what the items left, or nothing.
      const taken = used + (collapsed.length ? gap + moreReserve : 0)
      const trailingFits = trailingW > 0 && taken + gap + trailingW <= avail
      const nextTight =
        (trailingW > 0 && !trailingFits ? "t" : "") +
        (first && firstHeld + more > avail ? "s" : "") +
        (first && order.length && floor > avail ? "w" : "")
      setTight((prev) => (prev === nextTight ? prev : nextTight))

      setHidden((prev) => {
        if (prev === next) return prev
        // Preserve keyboard focus if a collapsing item currently holds focus.
        if (typeof document !== "undefined") {
          const before = new Set(prev ? prev.split(",") : [])
          const active = document.activeElement
          const focusedCollapsing = collapsed.some(
            (i) =>
              !before.has(String(i)) && itemRefs.current[i]?.contains(active)
          )
          if (focusedCollapsing) {
            window.setTimeout(() => moreTriggerRef.current?.focus(), 0)
          }
        }
        return next
      })
    }
    recompute()
    const host = hostRef.current
    if (!host || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => recompute())
    ro.observe(host)
    if (trailingRef.current) ro.observe(trailingRef.current)
    if (moreTriggerRef.current) ro.observe(moreTriggerRef.current)
    for (const node of itemRefs.current) {
      if (node) ro.observe(node)
    }
    return () => ro.disconnect()
  }, [
    firstWidth,
    gap,
    hasTrailing,
    hidden,
    itemCount,
    minFirstWidth,
    moreLabel,
    moreReserveProp,
    open,
    shrinkFirst,
  ])

  const hiddenSet = new Set(
    hidden
      ? hidden
          .split(",")
          .map(Number)
          .filter((i) => i < itemCount)
      : []
  )
  const hiddenCount = hiddenSet.size
  const activeHidden = [...hiddenSet].filter((i) => activeKey[i] === "1").length
  // Nothing left to show in it (the items changed under an open popover).
  if (open && hiddenCount === 0) setOpen(false)
  const keyOf = (child: React.ReactNode, index: number) =>
    isValidElement(child) && child.key != null ? child.key : index
  const marked = activeCount > 0 || activeHidden > 0

  return (
    <div
      ref={hostRef}
      data-slot="overflow-row"
      data-overflow-count={hiddenCount}
      className={cn(
        // Clipped (a transient overflow never scrolls the page), with room
        // left on both sides so a focus ring at either end is not cut.
        "-mx-1 flex min-w-0 overflow-x-clip px-1",
        tight.includes("w") ? "flex-wrap" : "flex-nowrap",
        align === "end" ? "items-end" : "items-center",
        className
      )}
      style={{ gap: `${gap}px` }}
      {...rest}
    >
      {items.map((child, index) => {
        if (hiddenSet.has(index)) return null
        const isShrinkableFirst = index === 0 && shrinkFirst
        return [
          <div
            key={keyOf(child, index)}
            ref={(el) => {
              itemRefs.current[index] = el
            }}
            data-overflow-item={index}
            style={
              isShrinkableFirst
                ? firstWidth
                  ? {
                      // Fixed, so the items after it don't move; it gives
                      // way only when the row measured too narrow for it.
                      flex: `0 ${tight.includes("s") ? 1 : 0} ${firstWidth}px`,
                      minWidth: `${Math.min(minFirstWidth, firstWidth)}px`,
                    }
                  : { minWidth: `${minFirstWidth}px` }
                : undefined
            }
            className={cn(
              isShrinkableFirst
                ? cn(
                    "[&_[data-slot=search-input]]:w-full",
                    !firstWidth && "max-w-xs flex-1"
                  )
                : "shrink-0"
            )}
          >
            {child}
          </div>,
          index === 0 && afterFirst ? (
            <div key="after-first" className="contents">
              {afterFirst}
            </div>
          ) : null,
        ]
      })}

      {hiddenCount > 0 ? (
        <div
          data-slot="overflow-row-more"
          className="flex h-8 shrink-0 items-center"
        >
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <Button
                  ref={moreTriggerRef}
                  type="button"
                  variant="outline"
                  data-slot="overflow-row-trigger"
                  data-active={marked ? "true" : undefined}
                  aria-label={
                    marked
                      ? `${moreLabel} (${hiddenCount} more, ${activeHidden || activeCount} active)`
                      : `${moreLabel} (${hiddenCount} more)`
                  }
                  className={cn(
                    "shrink-0 tabular-nums",
                    marked &&
                      "border-foreground/30 bg-muted/60 text-foreground dark:border-foreground/30 dark:bg-input/55",
                    moreClassName
                  )}
                />
              }
            >
              {typeof more === "function"
                ? more({ hidden: hiddenCount, activeHidden })
                : (more ?? (
                    <>
                      <MoreHorizontalIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      {moreLabel} (+{hiddenCount})
                      {activeCount > 0 ? (
                        <span
                          aria-hidden="true"
                          className="ml-0.5 size-1.5 rounded-full bg-primary"
                        />
                      ) : null}
                    </>
                  ))}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              data-slot="overflow-row-popover"
              className={cn(
                "flex w-64 flex-col gap-3 p-3 [&_[data-slot=date-field]]:w-full [&_[data-slot=date-range-field]]:w-full [&_[data-slot=filter-field]]:w-full [&_[data-slot=filter-toggle]]:w-full [&_[data-slot=search-input]]:w-full [&_[data-slot=select-trigger]]:w-full",
                popoverClassName
              )}
            >
              {items.map((child, index) =>
                hiddenSet.has(index) ? (
                  <div
                    key={`ov-${keyOf(child, index)}`}
                    className="grid min-w-0"
                  >
                    {child}
                  </div>
                ) : null
              )}
              {trailing && tight.includes("t") ? (
                <div
                  data-slot="overflow-row-popover-trailing"
                  className="-mx-3 -mb-3 flex justify-end border-t px-2 py-1.5"
                >
                  {trailing}
                </div>
              ) : null}
            </PopoverContent>
          </Popover>
        </div>
      ) : null}

      {trailing ? (
        <div
          ref={trailingRef}
          data-slot="overflow-row-trailing"
          className={cn(
            "flex h-8 shrink-0 items-center",
            tight.includes("t") && "hidden"
          )}
        >
          {trailing}
        </div>
      ) : null}
    </div>
  )
}
