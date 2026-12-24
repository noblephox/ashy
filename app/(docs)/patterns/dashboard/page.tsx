import type { Metadata } from "next"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { BarListExample } from "@/components/examples/bar-list"
import { NotificationsBellExample } from "@/components/examples/notifications-bell"
import { PageFreshness } from "@/components/examples/page-freshness"
import { StatsExample } from "@/components/examples/stats"
import { StatusChipExample } from "@/components/examples/status-chip"
import { TimeSeriesExample } from "@/components/examples/time-series"

export const metadata: Metadata = { title: "Dashboard" }

export default function DashboardPattern() {
  return (
    <DocPage
      title="Dashboard"
      lead="An overview answers two questions at a glance: is the system healthy, and where to act next. It reads from the top in that order: read-only figures and the charts of how they develop, then a bounded list of what needs attention."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open the Workspace demo&apos;s overview (<code>/demo</code>),
            rendered from one <code>/overview</code> payload. KPI cards and stat
            strips stay read-only telemetry, the charts stand right under them
            as one block, and the attention list follows.
          </>
        }
      >
        <NextLink href="/demo" label="Open Overview in the Workspace demo" />
        <Example file="components/examples/stats.tsx">
          <StatsExample />
        </Example>
      </DocSection>

      <DocSection
        id="server"
        title="Server Component, client leaves"
        description={
          <>
            The route page awaits the overview payload on the server so the
            first paint arrives complete. Interactive pieces — such as the
            copyable <code>PageFreshness</code> pattern calling{" "}
            <code>router.refresh()</code>, time-series tooltips, and clickable
            breakdown links — live in small client leaves.
          </>
        }
      >
        <Source file="app/demo/(ashy)/(overview)/page.tsx" />
        <Example file="components/examples/page-freshness.tsx">
          <PageFreshness />
        </Example>
        <Example file="components/examples/time-series.tsx">
          <TimeSeriesExample />
        </Example>
        <Example file="components/examples/bar-list.tsx">
          <BarListExample />
        </Example>
      </DocSection>

      <DocSection
        id="header-widgets"
        title="Header widgets"
        description={
          <>
            A panel-wide status (sync health, upstream status) belongs in a{" "}
            <code>StatusChip</code> in the top bar; recent events needing review
            belong in <code>NotificationsBell</code>. Both pass into{" "}
            <code>AppShell actions</code>, right before the theme switcher.
          </>
        }
      >
        <Example file="components/examples/status-chip.tsx">
          <StatusChipExample />
        </Example>
        <Example file="components/examples/notifications-bell.tsx">
          <NotificationsBellExample />
        </Example>
        <Rules
          items={[
            {
              rule: "Figures and charts first, then what needs attention.",
              why: "Figures and charts are one block of cards, 12px apart, that shows the state of the whole; how many need attention is one of its figures. The list under it is a bounded preview (CappedList + EntityRow) linking out to the full filtered list, and a figure said in the strip is not drawn again below.",
            },
            {
              rule: "One 'all' affordance per preview section.",
              why: "When a dashboard preview is backed by a full list route, pre-slice to cap on the server and render a single 'View all N' link via CappedList moreHref (or one header LinkButton) — never pair inline 'Show all N' expansion with a header 'View all'.",
            },
            {
              rule: "A row of equal stats, no hero number.",
              why: "Two to four balanced figures read at a glance beat one oversized card; KpiCardGrid adapts desktop columns to 2, 3, or 4 cards without leaving a right-side void.",
            },
            {
              rule: "KPI tiles stay read-only.",
              why: "Infographic cards and stat strips are scannable readouts; keep navigation in the sidebar, explicit buttons, EntityRows, and LinkCards.",
            },
            {
              rule: "Print the scale and limits as text.",
              why: "Include peaks, ranges, and thresholds in the card description, never only inside a hover tooltip.",
            },
            {
              rule: "An all-clear attention section says so clearly.",
              why: "Render a calm EmptyState (such as 'All clear') or a quiet muted line via CappedList empty so zero exceptions reads as healthy rather than a blank box.",
            },
            {
              rule: "Long-range trends belong in a metrics tool.",
              why: "A panel shows what is needed to act today and links out for deep historical analysis.",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing · §4 Badges, Tags & Semantic Status Tones · §6 Tables & Lists" />
      </DocSection>
    </DocPage>
  )
}
