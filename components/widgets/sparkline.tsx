"use client"

import { useSyncExternalStore } from "react"
import { Line, LineChart, YAxis } from "recharts"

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
 * A trend with no axes: the shape of a figure over time, a thin grey line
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
  /** `good` and `bad` colour the line; `neutral` is grey. */
  tone?: "neutral" | "good" | "bad"
  className?: string
}) {
  const reduced = useReducedMotion()
  const color =
    tone === "good"
      ? "var(--ok-fg)"
      : tone === "bad"
        ? "var(--danger-fg)"
        : "var(--muted-foreground)"
  const points = data.map((value, index) => ({ index, value }))
  return (
    <ChartContainer
      aria-hidden
      data-slot="sparkline"
      config={{ value: { label: "Value", color } }}
      className={cn("aspect-auto h-10 w-full", className)}
    >
      <LineChart
        data={points}
        // Room for the line's own thickness at its highest and lowest.
        margin={{ top: 2, right: 0, bottom: 2, left: 0 }}
        // Decorative: no keyboard stop, no "application" role.
        accessibilityLayer={false}
      >
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Line
          dataKey="value"
          type="monotone"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          dot={false}
          isAnimationActive={!reduced}
          animationDuration={700}
        />
      </LineChart>
    </ChartContainer>
  )
}
