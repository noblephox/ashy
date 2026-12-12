import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { BulkActionsExample } from "@/components/examples/bulk-actions"
import { FilterBarExample } from "@/components/examples/filter-bar"
import { ListTableExample } from "@/components/examples/list-table"

export const metadata: Metadata = { title: "List page" }

export default function ListPagePattern() {
  return (
    <DocPage
      title="List page"
      lead="The most-built screen in any panel: a header with the main action, a filter bar whose state lives in the URL, a server-paged table with a Pager, and bulk actions on a selection."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open the Workspace demo’s <code>/demo/items</code> route to test
            URL-synced filters, facet counts, sorting, column visibility,
            selection, and bulk pause/resume/delete together against the mock
            API.
          </>
        }
      >
        <NextLink href="/demo/items" label="Open Items in the Workspace demo" />
      </DocSection>

      <DocSection
        id="anatomy"
        title="Anatomy, top to bottom"
        description="Every list page has these parts in this order. Leave one out only when it has nothing to do."
      >
        <StateList
          items={[
            {
              state: "PageHeader",
              what: (
                <>
                  One line: the title, <code>Freshness</code> beside it, and
                  the one primary action (“New item”). Filters never go here.
                </>
              ),
            },
            {
              state: "FilterBar",
              what: (
                <>
                  A search input, then the filter pills, every one always on
                  screen (they wrap onto a second row when needed). A set pill
                  shows its value and its own ×; a yes/no is a checkbox pill;
                  pills grow cleanly to fit their value without truncating.
                  Pass it to the table’s <code>filters</code>.
                </>
              ),
            },
            {
              state: "ListTable",
              what: (
                <>
                  One head, the column names (right-click header for Columns,
                  right-click any row for Select Mode). Whole-row links, server
                  sort, checkboxes in Select Mode when there are bulk actions,
                  and a phone rendering (<code>mobileRow</code>).
                </>
              ),
            },
            {
              state: "TableFooter",
              what: (
                <>
                  Tight 3-zone bottom row directly under the table: single-click
                  hidden-columns reset pill on the left, centered static-width{" "}
                  <code>Pager</code> (“‹ 1–20 of 48 ›”, jumpable, keyboard
                  arrows, scroll-anchored; <code>steady</code> on filtered
                  lists), and <code>PageSizeSelect</code> on the right.
                </>
              ),
            },
            {
              state: "BulkBar",
              what: (
                <>
                  Floats over the foot of the page during Select Mode: the
                  selection chip (Select this page, Select all, Clear), the
                  actions (destructive last), then Done.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="building-blocks"
        title="Table and filter building blocks"
        description="A URL-backed FilterBar above ListTable, a 3-zone TableFooter (hidden columns, Pager, PageSizeSelect) below it, and BulkBar for multi-row operations."
      >
        <Example file="components/examples/filter-bar.tsx">
          <FilterBarExample />
        </Example>
        <Example
          file="components/examples/list-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <ListTableExample />
        </Example>
        <Example
          file="components/examples/bulk-actions.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <BulkActionsExample />
        </Example>
      </DocSection>

      <DocSection
        id="server"
        title="The route and filters"
        description={
          <>
            The Server Component parses <code>searchParams</code>, fetches page
            one via <code>serverDemoApi</code>, and hands it to the client view
            as <code>initial</code>. Subsequent filter changes wait for their
            own answer while keeping the last good page on screen, marked busy.
          </>
        }
      >
        <Source file="app/demo/(ashy)/items/(list)/page.tsx" />
        <Source file="app/demo/_lib/filters.ts" />
      </DocSection>

      <DocSection
        id="filters"
        title="Filters in the URL"
        description={
          <>
            <code>useSearchState</code> writes with <code>replaceState</code>:
            no history entry per keystroke, no scroll jump, and defaults left
            out of the URL. Reset pagination when filters or sort change, and
            reset row selection when filters change so a bulk action never
            reaches hidden rows.
          </>
        }
      >
        <Code
          code={`const [params, setParams] = useSearchState({ ...ITEM_FILTER_DEFAULTS })
const pager = useCursorPager(\`\${params.q}|\${params.status}|\${params.sort}\`)
const live = useLive(
  (signal) => demoApi.items({ q: params.q, status: params.status }, signal),
  { every: 30_000, key: \`\${params.q}|\${params.status}\`, initial, initialKey }
)
const selection = useRowSelection({ resetKey: \`\${params.q}|\${params.status}\` })`}
        />
      </DocSection>

      <DocSection
        id="bulk"
        title="Bulk actions"
        description={
          <>
            The backend answers a bulk call with what succeeded and what failed
            (<code>{"{ succeeded, failed }"}</code>). Toast both, keep the
            failures selected so a retry is one click, and reload. Delete
            confirms by listing the names; past ten rows the operator types
            “delete 12 items”.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: "Filters live in the URL.",
              why: "Back, reload, and a shared link restore the exact view. Local state cannot.",
            },
            {
              rule: "Chips show facet counts; a zero chip stays.",
              why: "The filter doubles as a summary. Counting with every other filter applied tells the operator what a click will return.",
            },
            {
              rule: "Never blank the table on refresh.",
              why: "useLive keeps the rows and marks the table busy while Freshness spins. A skeleton is for the first load only.",
            },
            {
              rule: "An error sits above the last good data.",
              why: "ErrorState with Retry keeps the previous answer visible below it so the operator is never blinded.",
            },
            {
              rule: "A filter change clears the selection.",
              why: "So “Delete 3 items” never includes rows the operator filtered away.",
            },
            {
              rule: "One primary action in the header.",
              why: "Row actions belong on the detail page, in RowMenu, or in the bulk bar—not as buttons in every row.",
            },
          ]}
        />
        <DesignRef section="§6 Tables & Lists · §5 Forms, Labels & Selects" />
      </DocSection>
    </DocPage>
  )
}
