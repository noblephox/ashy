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
                  Title, one line of context, <code>Freshness</code>, and the
                  one primary action (“New item”).
                </>
              ),
            },
            {
              state: "FilterBar",
              what: (
                <>
                  State chips with facet counts always visible; search, selects,
                  and toggles in one row from md, folding into a “Filters (n)”
                  sheet below it. Clear filters ends the row.
                </>
              ),
            },
            {
              state: "Table toolbar",
              what: (
                <>
                  The count line (“12 items match”) on the left, the Columns
                  menu on the right.
                </>
              ),
            },
            {
              state: "ListTable",
              what: (
                <>
                  Whole-row links, server sort, a checkbox column when there are
                  bulk actions, and a phone rendering (<code>mobileRow</code>).
                </>
              ),
            },
            {
              state: "Pager",
              what: (
                <>
                  “1–15 of 48”, Prev / Next (or Newer / Older with cursors) so a
                  page never shifts under you.
                </>
              ),
            },
            {
              state: "BulkBar",
              what: (
                <>
                  Sticky at the bottom while rows are selected: the count,
                  outline actions, destructive last, Clear.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="building-blocks"
        title="Table and filter building blocks"
        description="Each piece composes independently: a URL-backed FilterBar on top, ListTable with Pager for server-paged rows, and BulkBar for multi-row operations."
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
        <Source file="app/demo/(panel)/items/page.tsx" />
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
