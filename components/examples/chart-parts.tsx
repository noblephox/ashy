import { CardGrid } from "@/components/kit/layout"
import { CHART_TONE, ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { GaugeChart } from "@/components/widgets/gauge-chart"

export function ChartPartsExample() {
  return (
    <CardGrid cols={2}>
      <ChartCard title="Account allocation" description="4 accounts">
        <DonutChart
          summary="Balance by account."
          unit={{ prefix: "$" }}
          parts={[
            { key: "checking", label: "Checking", value: 53900 },
            { key: "savings", label: "Savings", value: 39800 },
            { key: "brokerage", label: "Brokerage", value: 24400 },
            { key: "cash", label: "Cash", value: 10300 },
          ]}
        />
      </ChartCard>

      <ChartCard title="Overtime" description="This month">
        <GaugeChart
          summary="Overtime hours submitted, by state."
          caption="Submitted overtime"
          unit={{ suffix: " h" }}
          parts={[
            {
              key: "approved",
              label: "Approved",
              value: 126,
              color: CHART_TONE.ok,
            },
            {
              key: "pending",
              label: "Pending",
              value: 38,
              color: CHART_TONE.warn,
            },
            {
              key: "rejected",
              label: "Rejected",
              value: 18,
              color: CHART_TONE.danger,
            },
          ]}
        />
      </ChartCard>
    </CardGrid>
  )
}
