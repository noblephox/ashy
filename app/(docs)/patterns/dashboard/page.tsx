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
      lead="The overview answers two questions in order: is anything wrong, and where. Start with a stat strip whose cells open filtered lists, highlight what needs attention, then show charts that add context."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open the Workspace demo’s overview (<code>/demo</code>), rendered
            from one <code>/overview</code> payload. Stat cells link straight to
            filtered item lists (such as <code>?status=failed</code> or{" "}
            <code>?attention=1</code>). The attention list comes before the
            supporting charts.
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
            first paint arrives complete. Interactive pieces—such as{" "}
            <code>PageFreshness</code> calling <code>router.refresh()</code>,
            time-series tooltips, and clickable breakdown links—live in small
            client leaves.
          </>
        }
      >
        <Source file="app/demo/(panel)/page.tsx" />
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
              rule: "Attention first, figures second, charts last.",
              why: "The overview exists to send the operator somewhere actionable. Lead with where.",
            },
            {
              rule: "A row of equal stats, no hero number.",
              why: "Four figures read at a glance beat one oversized card; each explains what it counts in its hint.",
            },
            {
              rule: "A stat that has a list opens it.",
              why: "Make the whole cell a link (Stat href) directly to the matching filtered list.",
            },
            {
              rule: "Print the scale and limits as text.",
              why: "Include peaks, ranges, and thresholds in the card description, never only inside a hover tooltip.",
            },
            {
              rule: "Nothing wrong is a clear sentence, not an empty card.",
              why: "Say “Nothing needs attention: every item is healthy.” A green zero claims more than it knows.",
            },
            {
              rule: "Long-range trends belong in a metrics tool.",
              why: "A panel shows what is needed to act today and links out for deep historical analysis.",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing · §4 Badges, Tags & Semantic Status Tones" />
      </DocSection>
    </DocPage>
  )
}
