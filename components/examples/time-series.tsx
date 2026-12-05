"use client"

import { TimeSeries } from "@/components/kit/time-series"
import { num } from "@/lib/format"

const SERIES = [
  { at: "2026-12-05T01:00:00Z", records: 1_240, webhooks: 310 },
  { at: "2026-12-05T02:00:00Z", records: 1_180, webhooks: 290 },
  { at: "2026-12-05T03:00:00Z", records: 1_410, webhooks: 355 },
  { at: "2026-12-05T04:00:00Z", records: 1_860, webhooks: 420 },
  { at: "2026-12-05T05:00:00Z", records: 2_310, webhooks: 510 },
  { at: "2026-12-05T06:00:00Z", records: 2_740, webhooks: 640 },
  { at: "2026-12-05T07:00:00Z", records: 3_120, webhooks: 780 },
  { at: "2026-12-05T08:00:00Z", records: 3_490, webhooks: 895 },
  { at: "2026-12-05T09:00:00Z", records: 3_280, webhooks: 830 },
  { at: "2026-12-05T10:00:00Z", records: 2_950, webhooks: 740 },
  { at: "2026-12-05T11:00:00Z", records: 3_340, webhooks: 860 },
  { at: "2026-12-05T12:00:00Z", records: 3_620, webhooks: 910 },
]

const peak = (key: "records" | "webhooks") =>
  num(Math.max(...SERIES.map((point) => point[key])))

export function TimeSeriesExample() {
  return (
    <TimeSeries
      data={SERIES}
      summary={`Hourly workspace throughput over 12 hours. Records peak at ${peak("records")}, webhooks at ${peak("webhooks")}.`}
      series={[
        { key: "records", label: "Records", color: "var(--chart-value)" },
        { key: "webhooks", label: "Webhooks", color: "var(--chart-2)" },
      ]}
    />
  )
}
