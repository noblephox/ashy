import type { Metadata } from "next"

import { DocPage, DocSection, Example, NextLink } from "@/components/docs/doc"
import { ChartCardsExample } from "@/components/examples/chart-cards"
import { ChartPartsExample } from "@/components/examples/chart-parts"
import { EntityRowExample } from "@/components/examples/entity-row"
import { ItemWidgetsExample } from "@/components/examples/item-widgets"
import { KpiCardsExample } from "@/components/examples/kpi-cards"
import { KpiStripExample } from "@/components/examples/kpi-strip"
import { ListWidgetsExample } from "@/components/examples/list-widgets"
import { LiveWidgetsExample } from "@/components/examples/live-widgets"
import { TreeListExample } from "@/components/examples/tree-list"
import { Delta } from "@/components/widgets/delta"
import { Sparkline } from "@/components/widgets/sparkline"

export const metadata: Metadata = { title: "Widgets" }

export default function WidgetsPage() {
  return (
    <DocPage
      title="Widgets"
      lead="Richer dashboard pieces: headline figures with their change and trend, chart cards, feeds, entity rows, and hierarchies. They live in components/widgets, are adapted from Studio Admin (MIT, see NOTICE.md there), and take data as props. Tables, filters and the shell stay the kit's own."
    >
      <DocSection
        id="kpi-cards"
        title="KPI cards"
        description="One headline figure per card: the label, the figure with its trend beside it, and one line with the change and a second fact. KpiCardGrid adapts desktop columns to 2, 3, or 4 cards so fewer than four cards never leave a right-side void. The trend draws in on load."
      >
        <Example file="components/examples/kpi-cards.tsx">
          <KpiCardsExample />
        </Example>
      </DocSection>

      <DocSection
        id="kpi-strip"
        title="KPI strip"
        description="Three to six figures that belong together, joined in one divided surface (sharing StatGrid's container-aware strip layout). Each cell says what the change is against."
      >
        <Example file="components/examples/kpi-strip.tsx">
          <KpiStripExample />
        </Example>
      </DocSection>

      <DocSection
        id="series"
        title="Series charts"
        description={
          <>
            <code>SeriesChart</code> mixes lines, dashed lines, areas, and bars
            on one axis inside a <code>ChartCard</code> (use{" "}
            <code>TimeSeries</code> from <code>components/kit</code> when you
            need a dedicated UTC time axis with round <code>timeTicks</code>). A
            control in the card&apos;s corner is a filter pill, as everywhere.
            Charts draw in on load.
          </>
        }
      >
        <Example file="components/examples/chart-cards.tsx">
          <ChartCardsExample />
        </Example>
      </DocSection>

      <DocSection
        id="parts"
        title="Donut, gauge, and share bar"
        description={
          <>
            Three part-to-whole tools with clear jobs: <code>DonutChart</code>{" "}
            draws a full ring of categorical shares with a centered total and
            bounded <code>FoldedBreakdown</code> popover;{" "}
            <code>GaugeChart</code> draws a half ring for a total across a few
            states (sharing <code>DonutChart</code>&apos;s exact formatting and
            folded breakdown); <code>ShareBar</code> draws a compact inline
            stacked bar (auto-folding past 5 active segments into
            &quot;Other&quot;) for tight cards and above{" "}
            <code>RankedList</code>.
          </>
        }
      >
        <Example file="components/examples/chart-parts.tsx">
          <ChartPartsExample />
        </Example>
      </DocSection>

      <DocSection
        id="live"
        title="Live and animated"
        description={
          <>
            Data that is arriving now: <code>TickerNumber</code> counts to its
            new value, <code>PulseBars</code> and <code>Waveform</code> move as
            readings come in, <code>LiveDot</code> pulses beside live headers,
            and <code>Countdown</code> counts down (supporting{" "}
            <code>hh:mm:ss</code> past 1 hour). All of it holds still under
            reduced motion.
          </>
        }
      >
        <Example file="components/examples/live-widgets.tsx">
          <LiveWidgetsExample />
        </Example>
      </DocSection>

      <DocSection
        id="lists"
        title="Ranked lists, feeds, and items"
        description={
          <>
            Short by design (5-8 rows for <code>RankedList</code> and{" "}
            <code>ActivityFeed</code>, 3-6 rows for <code>ItemList</code>); past
            that ceiling, promote to a table. Use <code>RankedList</code> for
            multi-column tabular top-N rows with badges, share bars, and{" "}
            <code>Delta</code>s (vs <code>BarList</code> in{" "}
            <code>components/kit</code> for compact single-value proportional
            bars). Pass <code>cap</code> and <code>moreHref</code> on{" "}
            <code>ActivityFeed</code> when a full history page exists, and use{" "}
            <code>ItemList</code> strictly for compact icon-and-value rows
            inside a card (vs <code>EntityRow</code> for full-width clickable
            entities and <code>Item</code>/<code>ItemGroup</code> for custom
            framed rows). <code>QuoteCarousel</code> cycles short operational
            callouts or notes with manual prev/next controls.
          </>
        }
      >
        <Example file="components/examples/list-widgets.tsx">
          <ListWidgetsExample />
        </Example>
        <Example file="components/examples/item-widgets.tsx">
          <ItemWidgetsExample />
        </Example>
      </DocSection>

      <DocSection
        id="entity-row"
        title="EntityRow"
        description={
          <>
            Two-line entity row (name, badges, dot-joined <code>facts</code>,
            trailing figure or timestamp) with a whole-row <code>RowLink</code>{" "}
            when a safe <code>href</code> is passed. Pair with{" "}
            <code>CappedList</code> (<code>moreHref</code> + <code>total</code>{" "}
            for route-backed previews, or inline expand up to{" "}
            <code>maxExpand = 30</code>).
          </>
        }
      >
        <Example file="components/examples/entity-row.tsx">
          <EntityRowExample />
        </Example>
      </DocSection>

      <DocSection
        id="tree-list"
        title="TreeList"
        description={
          <>
            Self-framed hairline hierarchy for inherited policies, folders, or
            org units — never wrap in a <code>Card</code>. Supports{" "}
            <code>defaultExpandDepth</code> / <code>defaultCollapsed</code>,
            live <code>query</code> filtering with ancestor preservation, and
            full keyboard navigation across linked and unlinked nodes.
          </>
        }
      >
        <Example file="components/examples/tree-list.tsx">
          <TreeListExample />
        </Example>
        <NextLink href="/components/lists" label="See all list and collection primitives" />
      </DocSection>

      <DocSection
        id="delta"
        title="Delta and Sparkline"
        description="The two small parts on their own. A Delta is green when the change is good and red when it is bad; set goodWhen to down for latency, errors or cost. A Sparkline is the shape of a figure over time, grey unless the direction itself is the news."
      >
        <Example>
          <div className="surface grid gap-6 p-(--surface-pad)">
            <div className="flex flex-wrap items-center gap-3">
              <Delta value={12.5} text="+12.5%" />
              <Delta value={-20} text="−20%" />
              <Delta value={-8.4} text="−8.4%" goodWhen="down" />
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
