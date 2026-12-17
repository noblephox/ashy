import type { Metadata } from "next"

import { DocPage, DocSection, Example } from "@/components/docs/doc"
import { ChartCardsExample } from "@/components/examples/chart-cards"
import { ChartPartsExample } from "@/components/examples/chart-parts"
import { ItemWidgetsExample } from "@/components/examples/item-widgets"
import { KpiCardsExample } from "@/components/examples/kpi-cards"
import { KpiStripExample } from "@/components/examples/kpi-strip"
import { LiveWidgetsExample } from "@/components/examples/live-widgets"
import { ListWidgetsExample } from "@/components/examples/list-widgets"
import { Delta } from "@/components/widgets/delta"
import { Sparkline } from "@/components/widgets/sparkline"

export const metadata: Metadata = { title: "Widgets" }

export default function WidgetsPage() {
  return (
    <DocPage
      title="Widgets"
      lead="Richer dashboard pieces: headline figures with their change and trend, chart cards, feeds and boards. They live in components/widgets, are adapted from Studio Admin (MIT, see NOTICE.md there), and take data as props. Tables, filters and the shell stay the kit's own."
    >
      <DocSection
        id="kpi-cards"
        title="KPI cards"
        description="One headline figure per card: the label, the figure with its trend beside it, and one line with the change and a second fact. The trend draws in on load."
      >
        <Example file="components/examples/kpi-cards.tsx">
          <KpiCardsExample />
        </Example>
      </DocSection>

      <DocSection
        id="kpi-strip"
        title="KPI strip"
        description="Three to six figures that belong together, joined in one surface and set like a Facts strip. Each cell says what the change is against."
      >
        <Example file="components/examples/kpi-strip.tsx">
          <KpiStripExample />
        </Example>
      </DocSection>

      <DocSection
        id="series"
        title="Series charts"
        description="Lines, dashed lines, areas and bars on one axis, in any mix, in a ChartCard. A control in the card's corner is a filter pill, as everywhere. Charts draw in on load."
      >
        <Example file="components/examples/chart-cards.tsx">
          <ChartCardsExample />
        </Example>
      </DocSection>

      <DocSection
        id="parts"
        title="Donut and gauge"
        description="How a whole splits: a ring of rounded chunks with the total in its middle and the parts listed beside it, or a half ring for a total in a few states."
      >
        <Example file="components/examples/chart-parts.tsx">
          <ChartPartsExample />
        </Example>
      </DocSection>

      <DocSection
        id="live"
        title="Live and animated"
        description="Data that is arriving now: a figure that counts to its new value, bars and a line that move as readings come in, a Live dot, and a countdown. All of it holds still under reduced motion."
      >
        <Example file="components/examples/live-widgets.tsx">
          <LiveWidgetsExample />
        </Example>
      </DocSection>

      <DocSection
        id="lists"
        title="Ranked lists, feeds and items"
        description="The top few of something with how the total splits, what happened lately, what is coming up, and reviews one at a time. Short by design: past six or eight rows it is a table."
      >
        <Example file="components/examples/list-widgets.tsx">
          <ListWidgetsExample />
        </Example>
        <Example file="components/examples/item-widgets.tsx">
          <ItemWidgetsExample />
        </Example>
      </DocSection>

      <DocSection
        id="delta"
        title="Delta and Sparkline"
        description="The two small parts on their own. A Delta is green when the change is good and red when it is bad; set goodWhen to down for latency, errors or cost. A Sparkline is the shape of a figure over time, grey unless the direction itself is the news."
      >
        <Example>
          <div className="surface grid gap-6 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Delta value={12.5} text="+12.5%" />
              <Delta value={-20} text="-20%" />
              <Delta value={-8.4} text="-8.4%" goodWhen="down" />
              <Delta value={0} text="0%" />
              <span className="text-sm text-muted-foreground">
                <Delta value={15.8} text="+15.8%" look="text" /> vs last week
              </span>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              <Sparkline data={[3, 5, 4, 7, 6, 9, 8, 12]} />
              <Sparkline data={[3, 5, 4, 7, 6, 9, 8, 12]} tone="good" />
              <Sparkline data={[12, 9, 10, 7, 8, 5, 6, 3]} tone="bad" />
            </div>
          </div>
        </Example>
      </DocSection>
    </DocPage>
  )
}
