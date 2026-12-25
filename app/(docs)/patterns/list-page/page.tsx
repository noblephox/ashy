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
      lead="The most-built screen in any panel: a header with the main action, a filter bar whose state lives in the URL, a server-paged table with numbered Pager and PageSizeSelect, and bulk actions on a selection."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open the Workspace demo&apos;s <code>/demo/items</code> route to test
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
                  Title on the left with the one primary action (&quot;New
                  item&quot;) on the right; <code>Freshness</code> sits on its
                  own subtle status line beneath the title so the heading line
                  never crowds. Filters never go here.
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
                  Pass it to the table&apos;s <code>filters</code>.
                </>
              ),
            },
            {
              state: "ListTable",
              what: (
                <>
                  One head, the column names (right-click header for Columns,
                  right-click any row for Select Mode). Whole-row links, server
                  sort, checkboxes in Select Mode when there are bulk actions,{" "}
                  <code>density=&quot;default&quot;</code> (44px) for primary
                  list screens, and a phone rendering (<code>mobileRow</code>).
                </>
              ),
            },
            {
              state: "TableFooter",
              what: (
                <>
                  Tight 3-zone bottom row directly under the table: single-click
                  hidden-columns reset pill on the left, centered static-width{" "}
                  <code>Pager</code> (&quot;‹ 1–20 of 48 ›&quot;, jumpable,
                  keyboard arrows, scroll-anchored; <code>steady</code> on
                  filtered lists), and <code>PageSizeSelect</code> (
                  <code>DEFAULT_PAGE_SIZE = 20</code>, options{" "}
                  <code>[10, 20, 50, 100, 200]</code>) on the right.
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
        description="A URL-backed FilterBar above ListTable, a 3-zone TableFooter (hidden columns, numbered Pager, PageSizeSelect) below it, and BulkBar for multi-row operations."
      >
        <Example file="components/examples/filter-bar.tsx">
          <FilterBarExample />
        </Example>
        <Example file="components/examples/list-table.tsx" compact>
          <ListTableExample />
        </Example>
        <Example file="components/examples/bulk-actions.tsx" compact>
          <BulkActionsExample />
        </Example>
      </DocSection>

      <DocSection
        id="server"
        title="The route and filters"
        description={
          <>
            The Server Component parses <code>searchParams</code> (clamping{" "}
            <code>pageSize</code> to <code>[MIN_PAGE_SIZE, MAX_PAGE_SIZE]</code>{" "}
            = <code>[10, 200]</code> with fallback{" "}
            <code>DEFAULT_PAGE_SIZE = 20</code>), fetches the requested page on
            the server, and hands it to the client view as <code>initial</code>.
            Subsequent filter or page changes wait for their own answer while
            keeping the last good page on screen, marked busy.
          </>
        }
      >
        <Source file="app/demo/(ashy)/items/(list)/page.tsx" />
        <Source file="app/demo/_lib/filters.ts" />
      </DocSection>

      <DocSection
        id="filters"
        title="Filters and pagination in the URL"
        description={
          <>
            <code>useSearchState</code> writes with <code>replaceState</code>:
            no history entry per keystroke, no scroll jump, and defaults left
            out of the URL. <code>useServerTable</code> does the loading: one
            request per change, the newest wins, a filter taken back ends its
            request and its error, the last good rows stay, and Back finds the
            rows that were left. It also keeps rows
            per page (cookie, localStorage, <code>?pageSize=</code>) and does the
            page math for <code>Pager</code>. Reset pagination to page 1 when
            filters or sort change, and reset row selection when filters change
            so a bulk action never reaches hidden rows. Reserve{" "}
            <code>useCursorPager</code> for unbounded cursor-only backends that
            do not support numbered page offsets.
          </>
        }
      >
        <Code
          code={`const [params, setParams] = useSearchState({ ...ITEM_FILTER_DEFAULTS })
const table = useServerTable({
  tableKey: "demo-items",
  key: \`\${params.q}|\${params.status}|\${params.sort}\`,
  page: params.page,
  onPageChange: (page) => setParams({ page: String(page) }),
  initial,
  initialKey: initialQueryKey,
  urlPageSize,
  load: (paging, signal) =>
    demoApi.items({ q: params.q, status: params.status, sort: params.sort, ...paging }, signal),
})
const selection = useRowSelection({ resetKey: \`\${params.q}|\${params.status}\` })

{table.error ? (
  <ErrorState what="items" stale message={table.error} retrying={table.loading} onRetry={table.reload} />
) : null}
<ListTable
  label="Items"
  columns={columns}
  rows={table.data.items}
  getRowId={(item) => item.id}
  empty={<NoMatches what="items" />}
  filters={filterBar}
  loading={table.loading}
  sort={params.sort}
  defaultSort={ITEM_FILTER_DEFAULTS.sort}
  onSortChange={(sort) => setParams({ sort, page: "1" })}
  pager={<Pager {...table.pager} count={table.data.items.length} />}
  rowsPerPage={<PageSizeSelect {...table.rowsPerPage} />}
/>`}
        />
      </DocSection>

      <DocSection
        id="bulk"
        title="Bulk actions and list-screen rules"
        description={
          <>
            The backend answers a bulk call with what succeeded and what failed
            (<code>{"{ succeeded, failed }"}</code>). Toast both, keep the
            failures selected so a retry is one click, and reload. Delete
            confirms with the first ten names and how many more, with nothing
            to type: its toast has an Undo that brings back exactly what was
            deleted, where it stood, and says so when it could restore only
            some.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: "Filters, sort, and page live in the URL.",
              why: "Back, reload, and a shared link restore the exact view. Local state cannot.",
            },
            {
              rule: "Use canonical page sizes and density.",
              why: "Primary list screens default to DEFAULT_PAGE_SIZE (20) with density=\"default\" (44px) and clamp [10, 200]. Embedded detail or card tables use density=\"compact\" (36px) with pageSize={10}.",
            },
            {
              rule: "Never duplicate a table with a flat-list tab or headerless CappedList grid.",
              why: "A subset or alternate sort order belongs in the table's filter and sort controls, not a second flat-list tab. Reserve view-mode tabs for genuinely different visualizations (such as a heatmap or calendar alongside a table).",
            },
            {
              rule: "Chips show facet counts; a zero chip stays.",
              why: "The filter doubles as a summary. Counting with every other filter applied tells the operator what a click will return.",
            },
            {
              rule: "Never blank the table on refresh.",
              why: "useServerTable (or useLive with keepPreviousData, for a list that polls) keeps the rows and marks the table busy; they dim when the reader asked, never for a poll. A skeleton is for the first load only.",
            },
            {
              rule: "An error leaves the last good data in place.",
              why: "A stale ErrorState floats at the page's foot with Retry; the previous answer stays and does not move, so the operator is never blinded.",
            },
            {
              rule: "A filter change clears the selection.",
              why: "So 'Delete 3 items' never includes rows the operator filtered away.",
            },
            {
              rule: "One primary action in the header.",
              why: "Row actions belong on the detail page, in RowMenu, or in the bulk bar — not as buttons in every row.",
            },
          ]}
        />
        <DesignRef section="§6 Tables & Lists · §5 Forms, Labels & Selects" />
      </DocSection>
    </DocPage>
  )
}
