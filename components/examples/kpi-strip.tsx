import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"

export function KpiStripExample() {
  return (
    <div className="grid gap-6">
      <KpiStrip>
        <KpiStripItem
          label="Unique visitors"
          value={213100}
          delta={{ value: 2.8, text: "+2.8%" }}
          from="207,300"
          period="last 4 weeks"
        />
        <KpiStripItem
          label="Sessions"
          value={248600}
          delta={{ value: 2.1, text: "+2.1%" }}
          from="243,500"
          period="last 4 weeks"
        />
        <KpiStripItem
          label="Pageviews"
          value={547900}
          delta={{ value: -3.3, text: "−3.3%" }}
          from="566,800"
          period="last 4 weeks"
        />
        <KpiStripItem
          label="Engagement rate"
          value="61.4%"
          delta={{ value: 4.2, text: "+4.2%" }}
          from="58.9%"
          period="last 4 weeks"
        />
        <KpiStripItem
          label="Bounce rate"
          value="38.6%"
          delta={{ value: -5.6, text: "−5.6%", goodWhen: "down" }}
          from="40.9%"
          period="last 4 weeks"
        />
      </KpiStrip>

      <KpiStrip>
        <KpiStripItem
          label="Total orders"
          value="379"
          delta={{ value: 8.3, text: "+8.3%" }}
          period="vs last week"
        />
        <KpiStripItem
          label="Fulfilled"
          value="352"
          delta={{ value: 0, text: "0%" }}
          period="vs last week"
        />
        <KpiStripItem
          label="Refunds"
          value="12"
          delta={{ value: 3, text: "+3", goodWhen: "down" }}
          period="vs last week"
        />
      </KpiStrip>
    </div>
  )
}
