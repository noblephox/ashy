"use client"

import { useState } from "react"
import { CalendarIcon } from "lucide-react"

import { FilterField } from "@/components/kit/filter-bar"
import { CardGrid, CardStack } from "@/components/kit/layout"
import { SelectField } from "@/components/kit/select-field"
import { CHART_TONE, ChartCard } from "@/components/widgets/chart-card"
import { SeriesChart } from "@/components/widgets/series-chart"

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const SPEND = [
  [420, 610],
  [380, 540],
  [510, 720],
  [460, 480],
  [620, 830],
  [300, 260],
  [280, 310],
]
const ATTENDANCE = [
  [212, 18, 9],
  [220, 14, 6],
  [205, 22, 12],
  [226, 9, 5],
  [198, 26, 15],
]
const TRAFFIC = [3200, 3900, 3600, 4400, 5100, 4800, 5600, 6100]

const PERIODS = [
  { value: "week", label: "This week" },
  { value: "work", label: "Weekdays" },
]

export function ChartCardsExample() {
  const [period, setPeriod] = useState("week")
  const days = period === "work" ? DAYS.slice(0, 5) : DAYS
  return (
    <CardStack>
      <CardGrid cols={2}>
        <ChartCard
          title="Spending overview"
          action={
            <FilterField id="spend-period" label="Period" active>
              <SelectField
                id="spend-period"
                labelledBy="spend-period-label"
                icon={<CalendarIcon aria-hidden />}
                value={period}
                onValueChange={setPeriod}
                options={PERIODS}
              />
            </FilterField>
          }
        >
          <SeriesChart
            summary="Daily income and expense for the chosen period."
            xKey="day"
            unit={{ prefix: "$" }}
            data={days.map((day, i) => ({
              day,
              income: SPEND[i][0],
              expense: SPEND[i][1],
            }))}
            series={[
              { key: "expense", label: "Expense" },
              { key: "income", label: "Income", as: "dashed" },
            ]}
          />
        </ChartCard>

        <ChartCard title="Attendance" description="Per weekday">
          <SeriesChart
            summary="Employees present, late and absent on each weekday."
            xKey="day"
            stacked
            data={ATTENDANCE.map(([present, late, absent], i) => ({
              day: DAYS[i],
              present,
              late,
              absent,
            }))}
            series={[
              {
                key: "present",
                label: "Present",
                as: "bar",
                color: CHART_TONE.ok,
              },
              { key: "late", label: "Late", as: "bar", color: CHART_TONE.warn },
              {
                key: "absent",
                label: "Absent",
                as: "bar",
                color: CHART_TONE.danger,
              },
            ]}
          />
        </ChartCard>
      </CardGrid>

      <ChartCard
        title="Store traffic"
        description="Last 8 weeks"
        footer="Orders follow visits with about a week's lag."
      >
        <SeriesChart
          summary="Weekly store visits and orders over eight weeks."
          xKey="week"
          height={260}
          data={TRAFFIC.map((visits, i) => ({
            week: `W${i + 1}`,
            visits,
            orders: Math.round(visits * (0.08 + i * 0.004)),
          }))}
          series={[
            { key: "visits", label: "Visits", as: "area" },
            { key: "orders", label: "Orders", as: "bar" },
          ]}
        />
      </ChartCard>
    </CardStack>
  )
}
