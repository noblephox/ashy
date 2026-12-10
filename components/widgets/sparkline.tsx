"use client"

import { useId, useSyncExternalStore } from "react"
import { Area, AreaChart, YAxis } from "recharts"

import { ChartContainer } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

const QUERY = "(prefers-reduced-motion: reduce)"
// Some environments (older webviews, test DOMs) have no matchMedia.
const media = () =>
  typeof window.matchMedia === "function" ? window.matchMedia(QUERY) : null
const subscribe = (notify: () => void) => {
  const query = media()
  query?.addEventListener("change", notify)
  return () => query?.removeEventListener("change", notify)
}

/** True when the reader asked for less motion: charts then draw at once. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false
  )
}

/**
 * A trend with no axes: the shape of a figure over time, drawn under or
 * beside the figure itself. It draws in on first paint (not when the reader
 * prefers reduced motion). Decorative: the figure and its Delta say the
 * same thing in words, so it is hidden from assistive tech.
 */
export function Sparkline({
  data,
  tone = "neutral",
  className,
}: {
  data: readonly number[]
  /** `good` and `bad` colour the line; `neutral` uses the text colour. */
  tone?: "neutral" | "good" | "bad"
  className?: string
}) {
  const id = useId().replace(/:/g, "")
  const reduced = useReducedMotion()
  const color =
    tone === "good"
      ? "var(--ok-fg)"
      : tone === "bad"
        ? "var(--danger-fg)"
        : "var(--chart-value)"
  const points = data.map((value, index) => ({ index, value }))
  return (
    <ChartContainer
      aria-hidden
      data-slot="sparkline"
      config={{ value: { label: "Value", color } }}
      className={cn("aspect-auto h-10 w-full", className)}
    >
      <AreaChart
        data={points}
        margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
        // Decorative: no keyboard stop, no "application" role.
        accessibilityLayer={false}
      >
        <defs>
          <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area
          dataKey="value"
          type="monotone"
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#spark-${id})`}
          isAnimationActive={!reduced}
          animationDuration={700}
        />
      </AreaChart>
    </ChartContainer>
  )
}
