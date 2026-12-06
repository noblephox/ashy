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

/**
 * Single-row, overflow-safe horizontal container for filter controls and action
 * button bars (`TODO #3`).
 *
 * Measures item widths with `ResizeObserver` and collapses trailing items into
 * a `More (+N)` popover before the row can wrap onto a second line — preventing
 * abrupt 44px+ vertical content shifts when viewport width tightens or during
 * sidebar expand/collapse transitions. Every control in the row shares uniform
 * `h-8` height. Controls placed inside should be controlled so their values
 * persist seamlessly when moving between the inline row and the overflow popover.
 */
export function OverflowRow({
  children,
  trailing,
  align = "center",
  gap = 12,
  moreLabel = "More",
  activeCount = 0,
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
  /** Optional count of active filters/controls inside the row (highlights More when > 0). */
  activeCount?: number
  /** Minimum width in px for the first item when `shrinkFirst` is enabled. */
  minFirstWidth?: number
  /** Allow the first item (e.g. SearchInput) to shrink to `minFirstWidth` before collapsing trailing items. */
  shrinkFirst?: boolean
  popoverClassName?: string
}) {
  const items = Children.toArray(children)
  const itemCount = items.length
  const hasTrailing = Boolean(trailing)
  const hostRef = useRef<HTMLDivElement>(null)
  const trailingRef = useRef<HTMLDivElement>(null)
  const moreTriggerRef = useRef<HTMLButtonElement>(null)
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
            i === 0 && shrinkFirst ? Math.min(w, minFirstWidth) : w
        }
      }
    }

    const trailingW = trailingRef.current
      ? Math.ceil(trailingRef.current.getBoundingClientRect().width)
      : 0
    const measuredMoreW = moreTriggerRef.current
      ? Math.ceil(moreTriggerRef.current.getBoundingClientRect().width)
      : 0
    const moreReserve = Math.max(
      measuredMoreW,
      Math.max(104, moreLabel.length * 8 + 72)
    )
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
      const needMore = remainingAfter > 0 ? gap + moreReserve : 0
      if (nextUsed + needMore <= budget) {
        used = nextUsed
        fit = i + 1
      } else {
        break
      }
    }

    // Keep at least the first item visible when shrinkFirst is on (e.g. Search).
    if (shrinkFirst && fit === 0 && itemCount > 0) fit = 1

    setVisibleCount((prev) => {
      if (prev === fit) return prev
      // Preserve keyboard focus if a collapsing item currently holds focus.
      if (fit < prev && typeof document !== "undefined") {
        const active = document.activeElement
        const focusedCollapsing = itemRefs.current
          .slice(fit, prev)
          .some((node) => node?.contains(active))
        if (focusedCollapsing) {
          window.setTimeout(() => moreTriggerRef.current?.focus(), 0)
        }
      }
      return fit
    })
    if (fit >= itemCount) setOpen(false)
  }, [gap, itemCount, minFirstWidth, moreLabel, shrinkFirst])

  useIsomorphicLayoutEffect(() => {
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
  }, [recompute, visibleCount, hasTrailing])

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
        "flex min-w-0 flex-nowrap overflow-x-clip",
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
            style={
              isShrinkableFirst
                ? { minWidth: `${minFirstWidth}px` }
                : undefined
            }
            className={cn(
              isShrinkableFirst
                ? "max-w-xs flex-1 [&_[data-slot=search-input]]:w-full"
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
                  ref={moreTriggerRef}
                  type="button"
                  variant="outline"
                  data-slot="overflow-row-trigger"
                  data-active={activeCount > 0 ? "true" : undefined}
                  aria-label={
                    activeCount > 0
                      ? `${moreLabel} (${hiddenCount} more, ${activeCount} active)`
                      : `${moreLabel} (${hiddenCount} more)`
                  }
                  className={cn(
                    "shrink-0 tabular-nums",
                    activeCount > 0 &&
                      "border-foreground/30 bg-muted/60 text-foreground dark:border-foreground/30 dark:bg-input/55"
                  )}
                />
              }
            >
              <MoreHorizontalIcon data-icon="inline-start" aria-hidden="true" />
              {moreLabel} (+{hiddenCount})
              {activeCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="ml-0.5 size-1.5 rounded-full bg-primary"
                />
              ) : null}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              data-slot="overflow-row-popover"
              className={cn(
                "flex w-64 flex-col gap-3 p-3 [&_[data-slot=date-field]]:w-full [&_[data-slot=date-range-field]]:w-full [&_[data-slot=filter-toggle]]:w-full [&_[data-slot=search-input]]:w-full [&_[data-slot=select-trigger]]:w-full",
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
