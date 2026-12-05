import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { CappedListExample } from "@/components/examples/capped-list"
import { OverflowListExample } from "@/components/examples/overflow-list"
import { VirtualTableExample } from "@/components/examples/virtual-table"

export const metadata: Metadata = { title: "Scale" }

const TIERS = [
  {
    size: "up to ~20",
    tool: "Show them all",
    note: "A list, chips, a card grid.",
  },
  {
    size: "20 to a few thousand",
    tool: "DataTable",
    note: "Pages and sorts in the browser; a search on top.",
  },
  {
    size: "10k+, one list to scroll",
    tool: "VirtualTable",
    note: "Only the rows in view are drawn; one-line rows.",
  },
  {
    size: "anything the server pages",
    tool: "ListTable + Pager",
    note: "Cursor or page navigation, server sort and filters, facet counts.",
  },
]

export default function ScalePage() {
  return (
    <DocPage
      title="Scale"
      lead="Screens are designed for the size the workspace will reach, not the size of today’s seed data. Hundreds of items, 20,000 log entries, or 40 tags on one record need a plan before they need a fix."
    >
      <DocSection
        id="tiers"
        title="How many, which tool"
        description="Choose by how many items there can be, not how many there are now."
      >
        <dl className="surface-divided">
          {TIERS.map((tier) => (
            <div
              key={tier.size}
              className="grid gap-1 bg-card p-4 sm:grid-cols-[14rem_10rem_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="text-sm tabular-nums">{tier.size}</dt>
              <dd className="font-mono text-xs leading-5">{tier.tool}</dd>
              <dd className="text-sm text-muted-foreground">{tier.note}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">
          The Workspace demo’s items list pages results on the server with facet
          counts on every filter chip and select.
        </p>
        <NextLink href="/demo/items" label="Open the Workspace items list" />
      </DocSection>

      <DocSection
        id="overflow"
        title="Many small things in a line: OverflowList"
        description="Tags, categories, or owners on one record. Two lines (one in a table cell), then “+N more” with the rest in a popover, which grows a search box past 20."
      >
        <Example file="components/examples/overflow-list.tsx">
          <OverflowListExample />
        </Example>
      </DocSection>

      <DocSection
        id="capped"
        title="A long list in a card: CappedList"
        description="History, recent events, members. Show the first few, then “Show all N”; the full list scrolls inside its own FadeScroll so the card never pushes the page down by a screen."
      >
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection
        id="virtual"
        title="One very long list: VirtualTable"
        description="20,000 rows drawn one viewport at a time. A sticky header inside its own scroller, ↑/↓ between rows, and the Columns menu. No selection: a bulk action over thousands of rows belongs on the server."
      >
        <Example
          file="components/examples/virtual-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <VirtualTableExample />
        </Example>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One scroller per band.",
              why: "A page has #main; a band may add one more (a VirtualTable, a FadeScroll). Two nested scrollers fighting for the wheel is the failure to avoid.",
            },
            {
              rule: "Past a few thousand rows, page on the server.",
              why: "Don’t ship 50,000 rows to filter them in the browser. Use ListTable + Pager with server-side filters and facet counts.",
            },
            {
              rule: "Counts are always true.",
              why: "“48 items”, “12 match”, “+7 more”: report the real number even when only a slice is drawn.",
            },
            {
              rule: "Two long lists side by side become one table.",
              why: "Comparing two scrolled lists by eye fails. A table with a column for each side lines them up.",
            },
            {
              rule: "Search before scroll.",
              why: "Any picker past 15 options gets a search box (MultiSelect, SearchSelect); any popover list past 20.",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing · §6 Tables & Lists" />
      </DocSection>
    </DocPage>
  )
}
