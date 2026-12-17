"use client"

import { useMemo } from "react"
import { Line, LineChart, YAxis } from "recharts"

import {
  CHART_ANIMATION_DURATION,
  CHART_ANIMATION_EASING,
  ChartContainer,
  useChartAnimateOnce,
  usePrefersReducedMotion,
} from "@/components/ui/chart"
import { trendCaption } from "@/lib/chart-caption"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

const SPARKLINE_MARGIN = { top: 2, right: 2, bottom: 2, left: 2 }
const SPARKLINE_DOMAIN: [string, string] = ["dataMin", "dataMax"]

/** True when the reader asked for less motion: charts then draw at once. */
export function useReducedMotion() {
  return usePrefersReducedMotion()
}

/**
 * A trend with no axes: the shape of a figure over time, a thin grey line
 * beside the figure itself. It draws in on first paint (not when the reader
 * prefers reduced motion). The line is hidden from assistive tech; a screen
 * reader hears its shape in words instead (from, to, low and high), after
 * the figure beside it.
 */
export function Sparkline({
  data,
  tone = "neutral",
  height = 40,
  className,
}: {
  data: readonly number[]
  /** `good` and `bad` colour the line; `neutral` is grey. */
  tone?: "neutral" | "good" | "bad"
  /** Height in pixels (sets the wrapper height and SSR initial dimension). */
  height?: number
  className?: string
}) {
  const reduced = useReducedMotion()

  const color =
    tone === "good"
      ? "var(--chart-ok)"
      : tone === "bad"
        ? "var(--chart-danger)"
        : "var(--chart-value)"
  const dataKey = data.join(",")
  const shouldAnimate = useChartAnimateOnce(dataKey, reduced)
  const points = useMemo(
    () =>
      dataKey
        ? dataKey.split(",").map((v, index) => ({ index, value: Number(v) }))
        : [],
    [dataKey]
  )
  const config = useMemo(() => ({ value: { label: "Value", color } }), [color])
  const initialDimension = useMemo(() => ({ width: 112, height }), [height])

  return (
    <div
      data-slot="sparkline-wrap"
      className={cn("relative w-full min-w-0 overflow-hidden", className)}
      style={{ height }}
    >
      <span className="sr-only">{trendCaption(data, (v) => num(v))}</span>
      <ChartContainer
        aria-hidden
        data-slot="sparkline"
        config={config}
        initialDimension={initialDimension}
        className="pointer-events-none absolute inset-0 aspect-auto h-full w-full"
      >
        <LineChart
          data={points}
          // Room for the line's own thickness and round caps at all four edges.
          margin={SPARKLINE_MARGIN}
          // Decorative: no keyboard stop, no "application" role.
          accessibilityLayer={false}
        >
          <YAxis hide domain={SPARKLINE_DOMAIN} />
          <Line
            dataKey="value"
            type="monotone"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            dot={points.length === 1}
            activeDot={false}
            isAnimationActive={shouldAnimate}
            animationDuration={CHART_ANIMATION_DURATION}
            animationEasing={CHART_ANIMATION_EASING}
          />
        </LineChart>
      </ChartContainer>
    </div>
  )
}
