"use client"

import { useMemo, useState } from "react"

import {
  resolveTableColumnBudget,
  type ColumnBudgetItem,
  type TableColumnBudgetResult,
} from "@/components/kit/table-columns"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"

/**
 * Measures the table's `@container/table` surface width (`clientWidth`) and
 * resolves which columns fit above their readability floors (including Select
 * Mode's 40px checkbox column).
 *
 * - Before client measurement (`clientWidth === 0` during SSR or while hidden
 *   via `max-sm:hidden`), returns `measured: false` with an empty `hiddenIds`
 *   set so CSS `@container/table` priority classes govern first paint cleanly.
 * - Once measured, returns the exact `hiddenIds` set (so primitives omit hidden
 *   columns from the DOM and `colSpan` always equals the exact visible count)
 *   and `overflowMinWidth` when even priority-1 columns exceed the container.
 */
export function useTableColumnBudget(
  containerRef: React.RefObject<HTMLElement | null>,
  columns: readonly ColumnBudgetItem[],
  options?: {
    /** Extra fixed width reserved by non-data columns (e.g. 40px Select column). */
    extraFixedPx?: number
    /** Disable dynamic budget calculation (e.g. when `fixedLayout={false}`). */
    enabled?: boolean
  }
): TableColumnBudgetResult {
  const extraFixedPx = options?.extraFixedPx ?? 0
  const enabled = options?.enabled ?? true
  const [containerWidth, setContainerWidth] = useState<number | null>(null)

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return
    const el = containerRef.current
    if (!el) return

    const measure = () => {
      // clientWidth excludes the surface's 1px border on each side and any
      // vertical scrollbar (in VirtualTable), matching the exact inner width
      // available to `<table className="w-full">`.
      const w = el.clientWidth
      setContainerWidth((prev) => (prev === w ? prev : w))
    }

    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [containerRef, enabled])

  return useMemo(() => {
    if (!enabled) {
      return {
        measured: false,
        containerWidth: null,
        hiddenIds: new Set<string>(),
        overflowFallback: false,
        minTableWidth: null,
      }
    }
    return resolveTableColumnBudget(columns, containerWidth, extraFixedPx)
  }, [columns, containerWidth, extraFixedPx, enabled])
}
