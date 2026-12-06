"use client"

import { useMemo, useState } from "react"

import {
  resolveTableColumnBudget,
  type ColumnBudgetItem,
  type TableColumnBudgetResult,
} from "@/components/kit/table-columns"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"

type EnvMetrics = {
  containerWidth: number | null
  rootFontPx: number
  viewportWidth: number | null
}

/**
 * Measures the table's `@container/table` surface width (`clientWidth`),
 * document root font size (`rem` scale), and viewport width (for legacy
 * `hidden md:table-cell` classes), then resolves which columns fit above their
 * readability floors (including Select Mode's `w-10` / 2.5rem checkbox column).
 *
 * - Before client measurement (`clientWidth === 0` during SSR or while hidden
 *   via `max-sm:hidden`), returns `measured: false` with an empty `hiddenIds`
 *   set so CSS `@container/table` / media classes govern first paint cleanly.
 * - Once measured, returns the exact `hiddenIds` set (so primitives omit hidden
 *   columns from the DOM and `colSpan` always equals the exact visible count)
 *   and `minTableWidth` when remaining essential columns exceed the container.
 */
export function useTableColumnBudget(
  containerRef: React.RefObject<HTMLElement | null>,
  columns: readonly ColumnBudgetItem[],
  options?: {
    /** Extra fixed width in px reserved by non-data columns. */
    extraFixedPx?: number
    /** Reserve the Select Mode checkbox column (`w-10` = 2.5rem). */
    selectColumn?: boolean
    /** Disable dynamic budget calculation (e.g. when `fixedLayout={false}`). */
    enabled?: boolean
  }
): TableColumnBudgetResult {
  const extraFixedPx = options?.extraFixedPx ?? 0
  const selectColumn = options?.selectColumn ?? false
  const enabled = options?.enabled ?? true
  const [metrics, setMetrics] = useState<EnvMetrics>({
    containerWidth: null,
    rootFontPx: 16,
    viewportWidth: null,
  })

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return
    const el = containerRef.current
    if (!el) return

    const measure = () => {
      // clientWidth excludes the surface's border and any vertical scrollbar
      // (in VirtualTable), matching the exact inner width available to `<table>`.
      const cw = el.clientWidth
      const rf =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const vw = typeof window !== "undefined" ? window.innerWidth : null
      setMetrics((prev) =>
        prev.containerWidth === cw &&
        prev.rootFontPx === rf &&
        prev.viewportWidth === vw
          ? prev
          : { containerWidth: cw, rootFontPx: rf, viewportWidth: vw }
      )
    }

    measure()
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null
    resizeObserver?.observe(el)

    // Watch root font-size changes (e.g. accessibility text scaling or theme zoom).
    const mutationObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(measure)
        : null
    mutationObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    })

    window.addEventListener("resize", measure, { passive: true })
    return () => {
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [containerRef, enabled])

  return useMemo(() => {
    if (!enabled) {
      return {
        measured: false,
        containerWidth: null,
        rootFontPx: metrics.rootFontPx,
        hiddenIds: new Set<string>(),
        overflowFallback: false,
        minTableWidth: null,
      }
    }
    return resolveTableColumnBudget(columns, metrics.containerWidth, {
      extraFixedPx,
      selectColumn,
      rootFontPx: metrics.rootFontPx,
      viewportWidth: metrics.viewportWidth,
    })
  }, [
    columns,
    enabled,
    extraFixedPx,
    selectColumn,
    metrics.containerWidth,
    metrics.rootFontPx,
    metrics.viewportWidth,
  ])
}
