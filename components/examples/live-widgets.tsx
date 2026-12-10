"use client"

import { useEffect, useState } from "react"

import { ChartCard } from "@/components/widgets/chart-card"
import { Countdown } from "@/components/widgets/countdown"
import {
  LiveDot,
  PulseBars,
  TickerNumber,
  Waveform,
} from "@/components/widgets/live"

// A fixed starting shape, so the server and the first client paint agree;
// new readings arrive only after mount.
const SEED = [
  6, 12, 20, 12, 0, 6, 6, 0, 4, 0, 20, 15, 4, 6, 0, 4, 12, 20, 0, 4, 20, 12, 0,
  6, 6, 0, 20, 0, 4, 9,
]
const WAVE = Array.from(
  { length: 48 },
  (_, i) => 50 + Math.round(Math.sin(i / 3) * 22)
)

export function LiveWidgetsExample() {
  const [visitors, setVisitors] = useState(SEED)
  const [signal, setSignal] = useState(WAVE)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      setVisitors((list) => [
        ...list.slice(1),
        Math.random() < 0.15 ? 0 : Math.round(Math.random() * 22),
      ])
      setSignal((list) => {
        const last = list[list.length - 1]
        const next = Math.max(
          8,
          Math.min(92, last + Math.round((Math.random() - 0.5) * 30))
        )
        return [...list.slice(1), next]
      })
    }, 1200)
    return () => clearInterval(timer)
  }, [paused])
  const now = visitors[visitors.length - 1]
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartCard title="Realtime visitors" description="Last 30 readings">
        <div className="flex flex-col gap-4">
          <div className="flex items-end justify-between">
            <div className="flex items-baseline gap-1">
              <TickerNumber
                value={now}
                className="text-2xl leading-none tracking-tight"
              />
              <span className="text-sm text-muted-foreground">per minute</span>
            </div>
            <LiveDot paused={paused} />
          </div>
          <PulseBars
            values={visitors}
            max={22}
            summary={`Visitors per minute over the last 30 readings; now ${now}.`}
          />
        </div>
      </ChartCard>

      <ChartCard title="Queue latency" description="p95, last 48 readings">
        <div className="flex flex-col gap-4">
          <div className="flex items-baseline gap-1">
            <TickerNumber
              value={signal[signal.length - 1] * 4}
              className="text-2xl leading-none tracking-tight"
            />
            <span className="text-sm text-muted-foreground">ms</span>
          </div>
          <Waveform
            values={signal}
            domain={[0, 100]}
            tone={signal[signal.length - 1] > 80 ? "warn" : "neutral"}
            summary="p95 queue latency over the last 48 readings."
            className="h-36"
          />
        </div>
      </ChartCard>

      <ChartCard
        title="Maintenance window"
        description="Readings pause while it runs"
        footer="Start it to pause the two cards beside it."
      >
        <Countdown
          label="Maintenance window"
          seconds={90}
          onRunningChange={setPaused}
        />
      </ChartCard>
    </div>
  )
}
