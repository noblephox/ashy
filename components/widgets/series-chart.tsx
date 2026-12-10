"use client"

import { useMemo } from "react"
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  chartColor,
  type ChartSeries,
  type ValueUnit,
} from "@/components/widgets/chart-card"
import { useReducedMotion } from "@/components/widgets/sparkline"
import { compact } from "@/lib/format"

export type SeriesShape = "line" | "dashed" | "area" | "bar"

/**
 * Figures over categories or time: any mix of lines, dashed lines, areas and
 * bars on one axis (a `ComposedChart`). `data` is one row per x position;
 * each series reads its `key` from the row and `xKey` names the label.
 * Bars stack when `stacked`. It draws in on load (not under reduced motion).
 *
 * `summary` is what a screen reader hears instead of the picture.
 */
export function SeriesChart({
  data,
  xKey,
  series,
  stacked = false,
  height = 240,
  unit,
  legend,
  summary,
  className,
}: {
  data: readonly Record<string, string | number>[]
  xKey: string
  series: readonly (ChartSeries & { as?: SeriesShape })[]
  stacked?: boolean
  height?: number
  unit?: ValueUnit
  /** Shown by default when there is more than one series. */
  legend?: boolean
  summary: string
  className?: string
}) {
  const reduced = useReducedMotion()
  const config = useMemo<ChartConfig>(
    () =>
      Object.fromEntries(
        series.map((item, index) => [
          item.key,
          { label: item.label, color: item.color ?? chartColor(index) },
        ])
      ),
    [series]
  )
  const print = (value: unknown) =>
    typeof value === "number"
      ? `${unit?.prefix ?? ""}${compact(value)}${unit?.suffix ?? ""}`
      : String(value ?? "")
  const showLegend = legend ?? series.length > 1
  const motion = { isAnimationActive: !reduced, animationDuration: 700 }
  return (
    <figure data-slot="series-chart" className={className}>
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        aria-hidden
        config={config}
        className="aspect-auto w-full"
        style={{ height }}
      >
        <ComposedChart
          data={data as Record<string, string | number>[]}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            minTickGap={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(value: number) => print(value)}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", fillOpacity: 0.5 }}
            content={({ active, payload, label }) => (
              <ChartTooltipContent
                active={active}
                label={label}
                indicator="dot"
                className="min-w-40"
                payload={payload?.map((item) => ({
                  ...item,
                  value: print(item.value),
                }))}
              />
            )}
          />
          {showLegend ? (
            <ChartLegend
              verticalAlign="top"
              // In the order the series were given, not alphabetical.
              itemSorter={null}
              content={
                <ChartLegendContent
                  verticalAlign="top"
                  className="flex-wrap justify-start pb-4"
                />
              }
            />
          ) : null}
          {series.map((item) => {
            const color = `var(--color-${item.key})`
            const shape = item.as ?? "line"
            if (shape === "bar")
              return (
                <Bar
                  key={item.key}
                  dataKey={item.key}
                  stackId={stacked ? "stack" : undefined}
                  fill={color}
                  maxBarSize={32}
                  radius={stacked ? 0 : [4, 4, 0, 0]}
                  {...motion}
                />
              )
            if (shape === "area")
              return (
                <Area
                  key={item.key}
                  dataKey={item.key}
                  type="monotone"
                  stackId={stacked ? "stack" : undefined}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.12}
                  strokeWidth={1.5}
                  {...motion}
                />
              )
            return (
              <Line
                key={item.key}
                dataKey={item.key}
                type="monotone"
                dot={false}
                stroke={color}
                strokeLinecap="round"
                strokeWidth={shape === "dashed" ? 1.5 : 2}
                strokeDasharray={shape === "dashed" ? "5 5" : undefined}
                {...motion}
              />
            )
          })}
        </ComposedChart>
      </ChartContainer>
    </figure>
  )
}
