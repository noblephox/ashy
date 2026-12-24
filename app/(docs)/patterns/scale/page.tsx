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

export const metadata: Metadata = { title: "Scale" }

const TIERS = [
  {
    size: "up to ~24 items",
    tool: "Bounded list or cards",
    note: "CappedList, ItemGroup, ItemList, ActivityFeed, RankedList/BarList, or CardList + LinkCard.",
  },
  {
    size: "up to 200 rows",
    tool: "DataTable",
    note: "Client-side sort, filter, column visibility, and pagination (DEFAULT_PAGE_SIZE = 20).",
  },
  {
    size: "over 200 rows or unbounded",
    tool: "ListTable + Pager",
    note: "Server-side sort, filters, facet counts, URL-synced numbered pages (or useCursorPager for cursor-only APIs).",
  },
]

const SURFACES = [
  {
    surface: "ListTable + Pager",
    ceiling: "Unbounded (> 200 rows)",
    when: "Primary server-paged catalogs, logs, and event streams with server sort, filters, and PageSizeSelect ([10, 20, 50, 100, 200]).",
  },
  {
    surface: "DataTable",
    ceiling: "<= 200 rows",
    when: "In-memory tables needing column headers, sort, search, or pagination. Use density=\"compact\" + pageSize={10} inside cards or dialogs.",
  },
  {
    surface: "CappedList + EntityRow",
    ceiling: "cap 5-10 (maxExpand = 30)",
    when: "Short unpaged entity previews on dashboards or detail pages. Pass moreHref + total when a full list route exists; never pair inline expand with a header \"View all\".",
  },
  {
    surface: "Item / ItemGroup",
    ceiling: "<= 10 rows (or cap with CappedList)",
    when: "Custom framed rows with avatars, multi-line descriptions, or trailing actions that do not need table columns.",
  },
  {
    surface: "ItemList",
    ceiling: "3-6 rows",
    when: "Compact card-bleed rows (icon, title, detail, trailing value) for upcoming or pending items inside a Card.",
  },
  {
    surface: "ActivityFeed",
    ceiling: "5-8 entries",
    when: "Chronological timeline (newest first) inside a card. Pass cap + moreHref when backed by a full history route.",
  },
  {
    surface: "RankedList / BarList",
    ceiling: "5-8 rows",
    when: "Top-N breakdowns. BarList draws inline proportional bars; RankedList adds multi-column figures, badges, and deltas.",
  },
  {
    surface: "TreeList",
    ceiling: "<= ~100 nodes",
    when: "Parent/child hierarchies (policies, folders, org units) with defaultExpandDepth / defaultCollapsed and live query filtering. Never wrap in a Card.",
  },
  {
    surface: "CardList + LinkCard",
    ceiling: "<= ~20 entities",
    when: "Browseable entity cards that read better side by side with 2-4 key facts each, with a table's filters, sort, count and pager. Promote to a table when sorting or scanning many columns matters.",
  },
]

export default function ScalePage() {
  return (
    <DocPage
      title="Scale"
      lead="Screens are designed for the size the workspace will reach, not the size of today's seed data. Hundreds of items, 20,000 log entries, or 40 tags on one record need a plan before they need a fix."
    >
      <DocSection
        id="tiers"
        title="How many, which tool"
        description="Choose by how many items a collection can reach in production, not how many exist in seed data."
      >
        <dl className="surface-divided">
          {TIERS.map((tier) => (
            <div
              key={tier.size}
              className="grid gap-1 bg-card p-(--surface-pad) @min-[44rem]/page:grid-cols-[11rem_9.5rem_minmax(0,1fr)] @min-[44rem]/page:gap-6 @min-[52rem]/page:grid-cols-[13rem_11rem_minmax(0,1fr)]"
            >
              <dt className="text-sm font-medium tabular-nums">{tier.size}</dt>
              <dd className="font-mono text-xs leading-5">{tier.tool}</dd>
              <dd className="text-sm break-words text-muted-foreground">
                {tier.note}
              </dd>
            </div>
          ))}
        </dl>
        <NextLink href="/demo/items" label="Open the server-paged list reference" />
      </DocSection>

      <DocSection
        id="matrix"
        title="Data representation decision matrix"
        description="Every collection surface in the kit has a distinct job and an explicit cardinality ceiling. Past the ceiling, promote to DataTable (<= 200 rows) or ListTable (> 200 rows)."
      >
        <dl className="surface-divided">
          {SURFACES.map((entry) => (
            <div
              key={entry.surface}
              className="grid gap-1 bg-card p-(--surface-pad) @min-[44rem]/page:grid-cols-[11rem_9.5rem_minmax(0,1fr)] @min-[44rem]/page:gap-6 @min-[52rem]/page:grid-cols-[13rem_11rem_minmax(0,1fr)]"
            >
              <dt className="font-mono text-xs leading-5 font-medium">
                {entry.surface}
              </dt>
              <dd className="text-xs leading-5 text-muted-foreground tabular-nums">
                {entry.ceiling}
              </dd>
              <dd className="text-sm break-words text-muted-foreground">
                {entry.when}
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="overflow"
        title="Many small things in a line: OverflowList"
        description="Tags, categories, or owners on one record. Two lines (one in a table cell), then '+N more' with the rest in a popover, which grows a search box past 20 items (searchAt = 20)."
      >
        <Example file="components/examples/overflow-list.tsx">
          <OverflowListExample />
        </Example>
      </DocSection>

      <DocSection
        id="capped"
        title="Short lists and previews: CappedList"
        description="CappedList caps a short secondary list at cap rows (default 10). When no dedicated list route exists, 'Show all N' expands inline up to maxExpand (default 30) so document flow never blows up. When a full list route exists, pass moreHref and total so one 'View all N' link navigates to the paged table instead of expanding inline. FadeScroll is separate and lives only inside a fixed frame (card body, popover, Drawer, or sticky aside)."
      >
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "A table never scrolls on its own.",
              why: "Long data is paged: DataTable in the browser up to 200 rows, ListTable on the server past 200 rows. The page is the only thing that scrolls a table, so the wheel never gets caught inside one.",
            },
            {
              rule: "Past 200 rows (or any growing dataset), page on the server.",
              why: "Never ship thousands of rows into a client DataTable. Use ListTable + Pager + PageSizeSelect with server-side sort, filters, and facet counts.",
            },
            {
              rule: "Never pair inline 'Show all N' with a header 'View all' link.",
              why: "Two competing 'all' controls over the same dataset confuse operators. When a full list route exists, pre-slice to cap and render one navigation link via CappedList moreHref (or one header LinkButton) without inline expansion.",
            },
            {
              rule: "Never imitate a table with a CSS grid inside CappedList.",
              why: "A multi-column collection that needs sorting, filtering, or more than ~30 rows belongs in DataTable or ListTable, never a headerless grid inside CappedList.",
            },
            {
              rule: "Counts are always true.",
              why: "'48 items', '12 match', '+7 more', 'View all 18 items': report the real total even when only a preview slice is rendered.",
            },
            {
              rule: "Two long lists side by side become one table.",
              why: "Comparing two scrolled lists by eye fails. A table with a column for each side lines them up.",
            },
            {
              rule: "Search before scroll.",
              why: "SelectField and MultiSelect automatically add a search input past 6 options (searchAt = 6); OverflowList popovers add search past 20 items (searchAt = 20).",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing · §6 Tables & Lists" />
      </DocSection>
    </DocPage>
  )
}
