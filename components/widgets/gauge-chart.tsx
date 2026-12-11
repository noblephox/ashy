"use client"

import { useMemo } from "react"
import {
  Label,
  PolarAngleAxis,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart,
} from "recharts"

import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import {
  chartColor,
  ChartKey,
  type ChartSeries,
  type ValueUnit,
} from "@/components/widgets/chart-card"
import { ringFigure } from "@/components/widgets/donut-chart"
import { useReducedMotion } from "@/components/widgets/sparkline"
import { compact } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * A total split into a few states, as a half ring (the donut's chunks): the total in the middle,
 * what it counts under it, and the states listed below with their figures.
 * For two to four states (approved / pending / rejected).
 */
export function GaugeChart({
  parts,
  caption,
  unit,
  summary,
  className,
}: {
  parts: readonly (ChartSeries & { value: number })[]
  /** Under the total: what it counts. */
  caption: string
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
  const row = useMemo(
    () => [Object.fromEntries(rows.map((r) => [r.key, r.value]))],
    [rows]
  )
  return (
    <figure
      data-slot="gauge-chart"
      className={cn("m-auto flex w-full max-w-80 flex-col gap-4", className)}
    >
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        aria-hidden
        config={config}
        className="aspect-auto h-44 w-full"
      >
        <RadialBarChart
          data={row}
          startAngle={180}
          endAngle={0}
          cy="80%"
          innerRadius={84}
          outerRadius={111}
          // The donut's thickness: 24px and the stroke that cuts the chunks.
          barCategoryGap={0}
          accessibilityLayer={false}
        >
          <PolarAngleAxis
            type="number"
            domain={[0, total || 1]}
            tick={false}
            axisLine={false}
          />
          {rows.map((part) => (
            <RadialBar
              key={part.key}
              dataKey={part.key}
              stackId="gauge"
              fill={part.fill}
              cornerRadius={6}
              stroke="var(--card)"
              strokeWidth={3}
              isAnimationActive={!reduced}
              animationDuration={700}
            />
          ))}
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox))
                  return null
                const cy = viewBox.cy ?? 0
                return (
                  <text x={viewBox.cx} y={cy} textAnchor="middle">
                    <tspan
                      x={viewBox.cx}
                      y={cy - 32}
                      className={ringFigure(print(total))}
                    >
                      {print(total)}
                    </tspan>
                    <tspan
                      x={viewBox.cx}
                      y={cy - 8}
                      className="fill-muted-foreground text-xs"
                    >
                      {caption}
                    </tspan>
                  </text>
                )
              }}
            />
          </PolarRadiusAxis>
        </RadialBarChart>
      </ChartContainer>
      <ChartKey
        items={rows.map((part) => ({
          key: part.key,
          label: part.label,
          color: part.fill,
          value: print(part.value),
        }))}
      />
    </figure>
  )
}
