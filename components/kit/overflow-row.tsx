"use client"

import { Children, isValidElement, useCallback, useRef, useState } from "react"
import { MoreHorizontalIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { cn } from "@/lib/utils"

const MORE_TRIGGER_RESERVE_PX = 104

/**
 * Single-row, overflow-safe horizontal container for filter controls and action
 * button bars (`TODO #3`).
 *
 * Measures item widths with `ResizeObserver` and collapses trailing items into
 * a `More (+N)` popover before the row can wrap onto a second line — preventing
 * abrupt 44px+ vertical content shifts when viewport width tightens or during
 * sidebar expand/collapse transitions. Every control in the row shares uniform
 * `h-8` height.
 */
export function OverflowRow({
  children,
  trailing,
  align = "center",
  gap = 12,
  moreLabel = "More",
  minFirstWidth = 180,
  shrinkFirst = false,
  className,
  popoverClassName,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  children?: React.ReactNode
  /** Pinned trailing control (e.g. Clear filters), always kept at the end. */
  trailing?: React.ReactNode
  /** `"end"` aligns labeled FilterFields along their h-8 control baseline. */
  align?: "center" | "end"
  /** Gap in pixels between items (default 12 = `gap-3`). */
  gap?: number
  /** Label prefix for the overflow trigger (default `"More"` → `"More (+N)"`). */
  moreLabel?: string
  /** Minimum width in px for the first item when `shrinkFirst` is enabled. */
  minFirstWidth?: number
  /** Allow the first item (e.g. SearchInput) to shrink to `minFirstWidth` before collapsing trailing items. */
  shrinkFirst?: boolean
  popoverClassName?: string
}) {
  const items = Children.toArray(children)
  const itemCount = items.length
  const hostRef = useRef<HTMLDivElement>(null)
  const trailingRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const measuredWidths = useRef<number[]>([])
  const [visibleCount, setVisibleCount] = useState(itemCount)
  const [prevCount, setPrevCount] = useState(itemCount)
  const [open, setOpen] = useState(false)

  // Reset when item count changes so newly added items get measured.
  if (prevCount !== itemCount) {
    setPrevCount(itemCount)
    if (visibleCount !== itemCount) setVisibleCount(itemCount)
  }

  const recompute = useCallback(() => {
    const host = hostRef.current
    if (!host) return
    const avail = host.clientWidth
    // Hidden containers (e.g. display:none below md) report 0 width; don't collapse.
    if (avail <= 0) return

    if (measuredWidths.current.length > itemCount) {
      measuredWidths.current.length = itemCount
    }

    for (let i = 0; i < itemCount; i++) {
      const node = itemRefs.current[i]
      if (node) {
        const w = Math.ceil(node.getBoundingClientRect().width)
        if (w > 0) {
          measuredWidths.current[i] =
            i === 0 && shrinkFirst
              ? Math.min(w, minFirstWidth)
              : Math.max(w, measuredWidths.current[i] ?? 0)
        }
      }
    }

    const trailingW = trailingRef.current
      ? Math.ceil(trailingRef.current.getBoundingClientRect().width)
      : 0
    const budget = trailingW > 0 ? Math.max(0, avail - trailingW - gap) : avail

    let used = 0
    let fit = 0
    for (let i = 0; i < itemCount; i++) {
      const fallbackW = i === 0 && shrinkFirst ? minFirstWidth : 140
      const w =
        i === 0 && shrinkFirst
          ? Math.min(measuredWidths.current[i] ?? minFirstWidth, minFirstWidth)
          : (measuredWidths.current[i] ?? fallbackW)
      const nextUsed = used + (fit > 0 ? gap : 0) + w
      const remainingAfter = itemCount - 1 - i
      const needMore = remainingAfter > 0 ? gap + MORE_TRIGGER_RESERVE_PX : 0
      if (nextUsed + needMore <= budget) {
        used = nextUsed
        fit = i + 1
      } else {
        break
      }
    }

    // Keep at least the first item visible when shrinkFirst is on (e.g. Search).
    if (shrinkFirst && fit === 0 && itemCount > 0) fit = 1

    setVisibleCount((prev) => (prev === fit ? prev : fit))
    if (fit >= itemCount) setOpen(false)
  }, [gap, itemCount, minFirstWidth, shrinkFirst])

  useIsomorphicLayoutEffect(() => {
    recompute()
    const host = hostRef.current
    if (!host || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => recompute())
    ro.observe(host)
    if (trailingRef.current) ro.observe(trailingRef.current)
    return () => ro.disconnect()
  }, [recompute])

  const clampedVisible = Math.min(visibleCount, itemCount)
  const visibleItems = items.slice(0, clampedVisible)
  const hiddenItems = items.slice(clampedVisible)
  const hiddenCount = hiddenItems.length

  return (
    <div
      ref={hostRef}
      data-slot="overflow-row"
      data-overflow-count={hiddenCount}
      className={cn(
        "flex min-w-0 flex-nowrap",
        align === "end" ? "items-end" : "items-center",
        className
      )}
      style={{ gap: `${gap}px` }}
      {...rest}
    >
      {visibleItems.map((child, index) => {
        const key = isValidElement(child) && child.key != null ? child.key : index
        const isShrinkableFirst = index === 0 && shrinkFirst
        return (
          <div
            key={key}
            ref={(el) => {
              itemRefs.current[index] = el
            }}
            data-overflow-item={index}
            className={cn(
              isShrinkableFirst
                ? "min-w-[180px] flex-1 max-w-xs [&_[data-slot=search-input]]:w-full"
                : "shrink-0"
            )}
          >
            {child}
          </div>
        )
      })}

      {hiddenCount > 0 ? (
        <div className="flex h-8 shrink-0 items-center">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  data-slot="overflow-row-trigger"
                  aria-label={`${moreLabel} (${hiddenCount} more)`}
                  className="shrink-0 tabular-nums"
                />
              }
            >
              <MoreHorizontalIcon data-icon="inline-start" aria-hidden="true" />
              {moreLabel} (+{hiddenCount})
            </PopoverTrigger>
            <PopoverContent
              align="end"
              data-slot="overflow-row-popover"
              className={cn(
                "flex w-64 flex-col gap-3 p-3 [&_[data-slot=search-input]]:w-full [&_[data-slot=select-trigger]]:w-full",
                popoverClassName
              )}
            >
              {hiddenItems.map((child, i) => {
                const key =
                  isValidElement(child) && child.key != null
                    ? child.key
                    : `ov-${clampedVisible + i}`
                return (
                  <div key={key} className="grid min-w-0">
                    {child}
                  </div>
                )
              })}
            </PopoverContent>
          </Popover>
        </div>
      ) : null}

      {trailing ? (
        <div
          ref={trailingRef}
          data-slot="overflow-row-trailing"
          className="flex h-8 shrink-0 items-center"
        >
          {trailing}
        </div>
      ) : null}
    </div>
  )
}
