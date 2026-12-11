import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"

export function KpiCardsExample() {
  return (
    <KpiCardGrid>
      <KpiCard
        label="Total revenue"
        value="$1,250.00"
        delta={{ value: 12.5, text: "+12.5%" }}
        caption="from $1,111.00 last month"
        trend={[31, 34, 33, 38, 41, 40, 46, 52, 50, 58, 61, 66]}
      />
      <KpiCard
        label="New customers"
        value="1,234"
        delta={{ value: -20, text: "-20%" }}
        caption="from 1,543 last month"
        trend={[62, 60, 61, 55, 52, 54, 48, 45, 46, 41, 38, 36]}
      />
      <KpiCard
        label="Active accounts"
        value="45,678"
        delta={{ value: 12.5, text: "+12.5%" }}
        caption="from 40,603 last month"
        trend={[40, 41, 43, 42, 45, 47, 46, 49, 52, 51, 54, 57]}
      />
      <KpiCard
        label="p95 latency"
        value="182 ms"
        delta={{ value: -8.4, text: "-8.4%", goodWhen: "down" }}
        caption="from 199 ms last month"
        trend={[240, 236, 229, 231, 220, 214, 209, 211, 198, 192, 187, 182]}
      />
    </KpiCardGrid>
  )
}
