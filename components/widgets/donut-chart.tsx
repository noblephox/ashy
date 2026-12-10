"use client"

import { useMemo } from "react"
import { Label, Pie, PieChart } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  chartColor,
  ChartKey,
  type ChartSeries,
  type ValueUnit,
} from "@/components/widgets/chart-card"
import { useReducedMotion } from "@/components/widgets/sparkline"
import { compact, percent } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * How a whole splits into parts: a ring with the total in its middle, and
 * the parts listed beside it with their figure and share. Two to six parts;
 * past that the slices stop being readable (use a `BarList`).
 */
export function DonutChart({
  parts,
  totalLabel = "Total",
  unit,
  summary,
  className,
}: {
  parts: readonly (ChartSeries & { value: number })[]
  /** Above the total in the ring's middle. */
  totalLabel?: string
  unit?: ValueUnit
  summary: string
  className?: string
}) {
  const reduced = useReducedMotion()
  const print = (value: number) =>
    `${unit?.prefix ?? ""}${compact(value)}${unit?.suffix ?? ""}`
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  const rows = useMemo(
    () =>
      parts.map((part, index) => ({
        ...part,
        fill: part.color ?? chartColor(index),
      })),
    [parts]
  )
  const config = useMemo<ChartConfig>(
    () =>
      Object.fromEntries(
        rows.map((row) => [row.key, { label: row.label, color: row.fill }])
      ),
    [rows]
  )
  return (
    <figure
      data-slot="donut-chart"
      className={cn(
        "@container/donut grid items-center gap-4 @sm/donut:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]",
        className
      )}
    >
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        aria-hidden
        config={config}
        className="mx-auto aspect-square h-50"
      >
        <PieChart accessibilityLayer={false}>
          <ChartTooltip
            cursor={false}
            content={({ active, payload }) => (
              <ChartTooltipContent
                active={active}
                hideLabel
                nameKey="key"
                className="min-w-40"
                payload={payload?.map((item) => ({
                  ...item,
                  value:
                    typeof item.value === "number"
                      ? print(item.value)
                      : item.value,
                }))}
              />
            )}
          />
          <Pie
            data={rows}
            dataKey="value"
            nameKey="key"
            innerRadius={65}
            outerRadius={90}
            paddingAngle={2}
            cornerRadius={6}
            stroke="var(--card)"
            strokeWidth={2}
            // The ring is decorative (the key beside it is the text): no tab stop.
            rootTabIndex={-1}
            isAnimationActive={!reduced}
            animationDuration={700}
          >
            <Label
              content={({ viewBox }) => {
                if (!(viewBox && "cx" in viewBox && "cy" in viewBox))
                  return null
                const cy = viewBox.cy ?? 0
                return (
                  <text
                    dominantBaseline="middle"
                    textAnchor="middle"
                    x={viewBox.cx}
                    y={cy}
                  >
                    <tspan
                      className="fill-muted-foreground text-xs"
                      x={viewBox.cx}
                      y={cy - 8}
                    >
                      {totalLabel}
                    </tspan>
                    <tspan
                      className="fill-foreground text-lg font-medium tabular-nums"
                      x={viewBox.cx}
                      y={cy + 14}
                    >
                      {print(total)}
                    </tspan>
                  </text>
                )
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>
      <ChartKey
        items={rows.map((row) => ({
          key: row.key,
          label: row.label,
          color: row.fill,
          value: print(row.value),
          share: total ? percent(row.value / total, 0) : undefined,
        }))}
      />
    </figure>
  )
}
