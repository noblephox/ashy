import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { BarListExample } from "@/components/examples/bar-list"
import { MetersExample } from "@/components/examples/meters"
import { TimeSeriesExample } from "@/components/examples/time-series"

export const metadata: Metadata = { title: "Charts" }

export default function ChartsPage() {
  return (
    <DocPage
      title="Charts"
      lead="Compact, readable data visualizations wired directly to the active theme’s CSS variables. Recharts draws time series, while ranked breakdowns and capacity bars stay lightweight HTML."
    >
      <DocSection id="when" title="Which one">
        <UseWhen
          use={[
            <>
              One to three metrics over hours or days: <code>TimeSeries</code>.
            </>,
            <>
              A ranked breakdown (items per category, time per step):{" "}
              <code>BarList</code>.
            </>,
            <>
              Usage against a fixed ceiling or quota: <code>Meter</code>.
            </>,
          ]}
          avoid={[
            {
              when: "More than three series to compare.",
              instead: "a table",
              href: "/components/tables",
            },
            {
              when: "Headline counts on a dashboard.",
              instead: "StatGrid",
              href: "/components/data-display#stats",
            },
            {
              when: "Long-range ad-hoc exploration and deep analytics.",
              instead: "your metrics stack linked from the dashboard",
              href: "/patterns/dashboard",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="time-series"
        title="TimeSeries"
        description={
          <>
            Recharts wrapped with the kit’s chart tokens. The primary series
            uses <code>var(--chart-value)</code> and supporting series use the{" "}
            <code>--chart-1..6</code> greys. Charts are neutral, or they show a
            status; the accent never draws data.{" "}
            <code>summary</code> is required as the chart’s accessible text
            equivalent. Ticks are evenly spaced round times (
            <code>timeTicks</code>). For multi-shape dashboard cards mixing
            bars, areas, and dashed lines, use <code>SeriesChart</code> in{" "}
            <code>components/widgets</code>.
          </>
        }
      >
        <Example file="components/examples/time-series.tsx">
          <TimeSeriesExample />
        </Example>
      </DocSection>

      <DocSection
        id="bar-list"
        title="BarList"
        description={
          <>
            Horizontal bars on one shared grid (label, bar, value); the label
            and value carry the meaning, the bar shows proportion. Name it with{" "}
            <code>label</code> or <code>labelledBy</code>, and pass{" "}
            <code>empty</code> for a zero-item fallback. Any non-zero share is
            drawn at least 2% wide so small counts stay visible. Keep to 5-8
            rows; use <code>RankedList</code> (on Widgets) when you need
            multiple figure columns, badges, or deltas, and promote to{" "}
            <code>DataTable</code> when sorting or more rows are needed.
          </>
        }
      >
        <Example file="components/examples/bar-list.tsx">
          <BarListExample />
        </Example>
      </DocSection>

      <DocSection
        id="meters"
        title="Meter"
        description={
          <>
            Usage against a ceiling. At <code>warnAt</code> (a share of{" "}
            <code>max</code>) the fill and value shift to the warning tone
            together. Pass <code>format</code> for custom units and{" "}
            <code>note</code> for a short explanation underneath.
          </>
        }
      >
        <Example file="components/examples/meters.tsx">
          <MetersExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "No data",
              what: (
                <>
                  A null value in <code>TimeSeries</code> leaves a gap rather
                  than plotting zero.
                </>
              ),
            },
            {
              state: "Warning threshold",
              what: (
                <>
                  <code>Meter</code> switches bar and value text to the{" "}
                  <code>warn</code> token once usage crosses <code>warnAt</code>
                  .
                </>
              ),
            },
            {
              state: "Loading",
              what: (
                <>
                  Reserve the chart’s exact height with a <code>Skeleton</code>{" "}
                  inside its card so the page never jumps when data arrives.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Print the scale and units.",
              why: "Peaks, date ranges, and units appear as visible text, never only inside a hover tooltip.",
            },
            {
              rule: "Every chart has a text equivalent.",
              why: "The summary says what the chart is (\"Items by category.\"); the kit adds the figures after it from the chart's data, so the summary never repeats them.",
            },
            {
              rule: "Highlight one series; keep context muted.",
              why: "The primary series uses --chart-value while context uses the paler chart greys; a colour always means a state.",
            },
            {
              rule: "Deep analytics belong in a dedicated metrics tool.",
              why: "An admin panel shows what an operator needs to act right now and links out for long-range exploration.",
            },
          ]}
        />
        <NextLink href="/demo" label="See charts in the Workspace demo" />
        <DesignRef section="§1 Numbers & Formatting · §4 Badges, Tags & Semantic Status Tones" />
      </DocSection>
    </DocPage>
  )
}
